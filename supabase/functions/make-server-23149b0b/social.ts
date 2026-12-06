// Bạn bè, bảng tin thành tựu và vườn chung. Không phụ thuộc Deno để test được bằng Node.
// shortcut: đọc-sửa-ghi trên kv không khóa, hai người bấm cùng lúc có thể ghi đè nhau; chuyển sang bảng SQL riêng khi đông người dùng.

export type Store = {
  get: (key: string) => Promise<unknown>
  set: (key: string, value: unknown) => Promise<void>
  del: (key: string) => Promise<void>
  mget: (keys: string[]) => Promise<unknown[]>
}

export type SocialProfile = { id: string; name: string; username: string; focusMinutes: number; streak: number }
export type FriendState = { friends: string[]; incoming: string[]; outgoing: string[] }
export type FeedPost = {
  id: string
  userId: string
  kind: 'post' | 'session' | 'tier'
  text: string
  minutes?: number
  plantId?: string | null
  taskName?: string
  createdAt: string
  likes: string[]
}
export type GardenTree = { id: string; userId: string; plantId: string | null; minutes: number; completedAt: string }
export type SharedGarden = { id: string; name: string; ownerId: string; memberIds: string[]; trees: GardenTree[]; createdAt: string; code?: string }
export type Challenge = { id: string; fromId: string; toId: string; start: string; end: string }

export class SocialError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}

const MAX_GARDEN_MEMBERS = 10
const without = (list: string[], id: string) => list.filter((item) => item !== id)
const withId = (list: string[], id: string) => (list.includes(id) ? list : [...list, id])

export const getFriendState = async (store: Store, userId: string): Promise<FriendState> => {
  const saved = (await store.get(`friends:${userId}`)) as Partial<FriendState> | undefined
  return {
    friends: Array.isArray(saved?.friends) ? saved.friends : [],
    incoming: Array.isArray(saved?.incoming) ? saved.incoming : [],
    outgoing: Array.isArray(saved?.outgoing) ? saved.outgoing : [],
  }
}

export const getProfiles = async (store: Store, ids: string[]) => {
  if (!ids.length) return new Map<string, SocialProfile>()
  const rows = (await store.mget(ids.map((id) => `profile:${id}`))) as SocialProfile[]
  return new Map(rows.filter((row) => typeof row?.id === 'string').map((row) => [row.id, row]))
}

const requireProfile = async (store: Store, userId: string) => {
  const profile = (await store.get(`profile:${userId}`)) as SocialProfile | undefined
  if (!profile) throw new SocialError('Không tìm thấy người dùng.', 404)
  return profile
}

export const relationOf = (state: FriendState, otherId: string) =>
  state.friends.includes(otherId)
    ? 'friend'
    : state.incoming.includes(otherId)
      ? 'incoming'
      : state.outgoing.includes(otherId)
        ? 'outgoing'
        : 'none'

// Trả về 'requested' hoặc 'accepted' (khi người kia đã mời mình trước).
export const requestFriend = async (store: Store, userId: string, targetId: string) => {
  if (userId === targetId) throw new SocialError('Không thể tự kết bạn với chính mình.')
  await requireProfile(store, targetId)
  const mine = await getFriendState(store, userId)
  if (mine.friends.includes(targetId)) throw new SocialError('Hai bạn đã là bạn bè.', 409)
  if (mine.incoming.includes(targetId)) {
    await acceptFriend(store, userId, targetId)
    return 'accepted' as const
  }
  const theirs = await getFriendState(store, targetId)
  await store.set(`friends:${userId}`, { ...mine, outgoing: withId(mine.outgoing, targetId) })
  await store.set(`friends:${targetId}`, { ...theirs, incoming: withId(theirs.incoming, userId) })
  return 'requested' as const
}

export const acceptFriend = async (store: Store, userId: string, requesterId: string) => {
  const mine = await getFriendState(store, userId)
  if (!mine.incoming.includes(requesterId)) throw new SocialError('Không có lời mời kết bạn này.', 404)
  const theirs = await getFriendState(store, requesterId)
  await store.set(`friends:${userId}`, {
    friends: withId(mine.friends, requesterId),
    incoming: without(mine.incoming, requesterId),
    outgoing: without(mine.outgoing, requesterId),
  })
  await store.set(`friends:${requesterId}`, {
    friends: withId(theirs.friends, userId),
    incoming: without(theirs.incoming, userId),
    outgoing: without(theirs.outgoing, userId),
  })
}

// Dùng chung cho hủy kết bạn, từ chối và rút lại lời mời.
export const removeFriend = async (store: Store, userId: string, otherId: string) => {
  const [mine, theirs] = await Promise.all([getFriendState(store, userId), getFriendState(store, otherId)])
  const strip = (state: FriendState, id: string): FriendState => ({
    friends: without(state.friends, id),
    incoming: without(state.incoming, id),
    outgoing: without(state.outgoing, id),
  })
  await store.set(`friends:${userId}`, strip(mine, otherId))
  await store.set(`friends:${otherId}`, strip(theirs, userId))
}

const getPosts = async (store: Store, userId: string) => {
  const saved = await store.get(`feed:${userId}`)
  return Array.isArray(saved) ? (saved as FeedPost[]) : []
}

export const addPost = async (store: Store, userId: string, post: Omit<FeedPost, 'id' | 'userId' | 'createdAt' | 'likes'>) => {
  const entry: FeedPost = { ...post, id: crypto.randomUUID(), userId, createdAt: new Date().toISOString(), likes: [] }
  await store.set(`feed:${userId}`, [entry, ...(await getPosts(store, userId))].slice(0, 50))
  return entry
}

export const cleanPostText = (value: unknown) => {
  const text = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : ''
  if (text.length > 280) throw new SocialError('Bài chia sẻ tối đa 280 ký tự.')
  return text
}

export const getFeed = async (store: Store, userId: string, limit = 50) => {
  const { friends } = await getFriendState(store, userId)
  const authorIds = [userId, ...friends]
  const lists = await Promise.all(authorIds.map((id) => getPosts(store, id)))
  return lists.flat().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit)
}

export const toggleLike = async (store: Store, userId: string, authorId: string, postId: string) => {
  if (authorId !== userId) {
    const { friends } = await getFriendState(store, userId)
    if (!friends.includes(authorId)) throw new SocialError('Chỉ thả tim được bài của bạn bè.', 403)
  }
  const posts = await getPosts(store, authorId)
  const post = posts.find((item) => item.id === postId)
  if (!post) throw new SocialError('Không tìm thấy bài chia sẻ.', 404)
  post.likes = post.likes.includes(userId) ? without(post.likes, userId) : [...post.likes, userId]
  await store.set(`feed:${authorId}`, posts)
  return post
}

export const deletePost = async (store: Store, userId: string, postId: string) => {
  const posts = await getPosts(store, userId)
  if (!posts.some((item) => item.id === postId)) throw new SocialError('Không tìm thấy bài chia sẻ.', 404)
  await store.set(`feed:${userId}`, posts.filter((item) => item.id !== postId))
}

const getGardenIds = async (store: Store, userId: string) => {
  const saved = await store.get(`garden-rooms:${userId}`)
  return Array.isArray(saved) ? (saved as string[]) : []
}

export const getGarden = async (store: Store, gardenId: string) =>
  (await store.get(`garden-room:${gardenId}`)) as SharedGarden | undefined

const requireMemberGarden = async (store: Store, userId: string, gardenId: string) => {
  const garden = await getGarden(store, gardenId)
  if (!garden || !garden.memberIds.includes(userId)) throw new SocialError('Không tìm thấy vườn chung.', 404)
  return garden
}

export const getGardens = async (store: Store, userId: string) => {
  const ids = await getGardenIds(store, userId)
  const rows = (await store.mget(ids.map((id) => `garden-room:${id}`))) as SharedGarden[]
  return rows
    .filter((garden) => garden?.memberIds?.includes(userId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

const requireFriends = async (store: Store, userId: string, ids: string[]) => {
  const { friends } = await getFriendState(store, userId)
  if (ids.some((id) => !friends.includes(id))) throw new SocialError('Chỉ mời được người đã là bạn bè.')
}

export const createGarden = async (store: Store, userId: string, nameInput: unknown, memberInput: unknown) => {
  const name = typeof nameInput === 'string' ? nameInput.trim().replace(/\s+/g, ' ') : ''
  if (name.length < 2 || name.length > 40) throw new SocialError('Tên vườn cần 2 đến 40 ký tự.')
  if (!Array.isArray(memberInput) || memberInput.some((id) => typeof id !== 'string'))
    throw new SocialError('Danh sách bạn mời không hợp lệ.')
  const invited = [...new Set(memberInput as string[])].filter((id) => id !== userId)
  if (invited.length + 1 > MAX_GARDEN_MEMBERS) throw new SocialError(`Vườn chung tối đa ${MAX_GARDEN_MEMBERS} người.`)
  await requireFriends(store, userId, invited)
  const garden: SharedGarden = {
    id: crypto.randomUUID(),
    name,
    ownerId: userId,
    memberIds: [userId, ...invited],
    trees: [],
    createdAt: new Date().toISOString(),
    code: Math.random().toString(36).slice(2, 8).toUpperCase(),
  }
  await store.set(`garden-room:${garden.id}`, garden)
  await store.set(`garden-code:${garden.code}`, garden.id)
  for (const memberId of garden.memberIds)
    await store.set(`garden-rooms:${memberId}`, withId(await getGardenIds(store, memberId), garden.id))
  return garden
}

export const inviteToGarden = async (store: Store, userId: string, gardenId: string, friendId: string) => {
  const garden = await requireMemberGarden(store, userId, gardenId)
  if (garden.memberIds.includes(friendId)) throw new SocialError('Bạn này đã ở trong vườn.', 409)
  if (garden.memberIds.length >= MAX_GARDEN_MEMBERS) throw new SocialError(`Vườn chung tối đa ${MAX_GARDEN_MEMBERS} người.`)
  await requireFriends(store, userId, [friendId])
  garden.memberIds = [...garden.memberIds, friendId]
  await store.set(`garden-room:${gardenId}`, garden)
  await store.set(`garden-rooms:${friendId}`, withId(await getGardenIds(store, friendId), gardenId))
  return garden
}

export const leaveGarden = async (store: Store, userId: string, gardenId: string) => {
  const garden = await requireMemberGarden(store, userId, gardenId)
  garden.memberIds = without(garden.memberIds, userId)
  await store.set(`garden-rooms:${userId}`, without(await getGardenIds(store, userId), gardenId))
  if (!garden.memberIds.length) await store.del(`garden-room:${gardenId}`)
  else await store.set(`garden-room:${gardenId}`, { ...garden, ownerId: garden.memberIds.includes(garden.ownerId) ? garden.ownerId : garden.memberIds[0] })
}

// Gọi khi xong phiên học; bỏ qua lặng lẽ nếu người dùng không còn trong vườn.
export const plantInGarden = async (store: Store, userId: string, gardenId: string, plantId: string | null, minutes: number) => {
  const garden = await getGarden(store, gardenId)
  if (!garden || !garden.memberIds.includes(userId)) return null
  garden.trees = [
    ...garden.trees,
    { id: crypto.randomUUID(), userId, plantId, minutes, completedAt: new Date().toISOString() },
  ].slice(-200)
  await store.set(`garden-room:${gardenId}`, garden)
  return garden
}

// Vào vườn bằng mã mời (dùng cho lớp học, không cần kết bạn trước).
export const joinGardenByCode = async (store: Store, userId: string, codeInput: unknown) => {
  const code = typeof codeInput === 'string' ? codeInput.trim().toUpperCase() : ''
  const gardenId = code ? ((await store.get(`garden-code:${code}`)) as string | undefined) : undefined
  const garden = gardenId ? await getGarden(store, gardenId) : undefined
  if (!garden) throw new SocialError('Mã vườn không đúng.', 404)
  if (garden.memberIds.includes(userId)) throw new SocialError('Bạn đã ở trong vườn này.', 409)
  if (garden.memberIds.length >= 50) throw new SocialError('Vườn đã đủ 50 người.')
  garden.memberIds = [...garden.memberIds, userId]
  await store.set(`garden-room:${garden.id}`, garden)
  await store.set(`garden-rooms:${userId}`, withId(await getGardenIds(store, userId), garden.id))
  return garden
}

export const getChallenges = async (store: Store, userId: string) => {
  const saved = await store.get(`challenges:${userId}`)
  return Array.isArray(saved) ? (saved as Challenge[]) : []
}

export const createChallenge = async (store: Store, userId: string, friendId: string, today: string, end: string) => {
  const { friends } = await getFriendState(store, userId)
  if (!friends.includes(friendId)) throw new SocialError('Chỉ thách đấu được bạn bè.')
  const mine = await getChallenges(store, userId)
  if (mine.some((item) => item.end >= today && (item.fromId === friendId || item.toId === friendId)))
    throw new SocialError('Hai bạn đang có một thử thách chưa kết thúc.', 409)
  const challenge: Challenge = { id: crypto.randomUUID(), fromId: userId, toId: friendId, start: today, end }
  await store.set(`challenges:${userId}`, [...mine, challenge].slice(-20))
  await store.set(`challenges:${friendId}`, [...(await getChallenges(store, friendId)), challenge].slice(-20))
  return challenge
}
