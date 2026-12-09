import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import {
  acceptFriendRequest,
  cheerFriend,
  getPublicProfile,
  joinGardenByCode,
  nudgeFriend,
  startChallenge,
  type ChallengeView,
  type PublicProfileView,
  createSharedGarden,
  deleteFeedPost,
  getSocial,
  inviteToSharedGarden,
  leaveSharedGarden,
  removeFriendship,
  searchUsers,
  sendFriendRequest,
  sharePost,
  togglePostLike,
  type FeedPostView,
  type PublicUserView,
  type SharedGardenView,
  type SocialView,
  type UserSearchResult,
} from './supabase-api'
import { PlantSvg } from './plants'
import { Sheet } from './ui'
import { badges } from '../supabase/functions/make-server-23149b0b/rules'

export type ActiveGarden = { id: string; name: string } | null
type Tab = 'feed' | 'gardens' | 'friends'
type OpenProfile = (userId: string) => void

const avatarColors = ['#2f7d57', '#b0703c', '#4b6cb7', '#a8487a', '#6a5acd', '#c2893a', '#2c8c8c']
const colorOf = (id: string) =>
  avatarColors[[...id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % avatarColors.length]
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
const hours = (minutes: number) =>
  minutes >= 60 ? `${Math.round((minutes / 60) * 10) / 10} giờ` : `${minutes} phút`

function timeAgo(iso: string) {
  const seconds = (Date.now() - new Date(iso).getTime()) / 1000
  if (seconds < 60) return 'vừa xong'
  if (seconds < 3600) return `${Math.floor(seconds / 60)} phút trước`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} giờ trước`
  if (seconds < 86400 * 7) return `${Math.floor(seconds / 86400)} ngày trước`
  return new Date(iso).toLocaleDateString('vi-VN')
}

function Avatar({ user, size = 40 }: { user: { id: string; name: string }; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="grid shrink-0 place-items-center rounded-full font-bold text-white"
      style={{ width: size, height: size, background: colorOf(user.id), fontSize: size * 0.36 }}
    >
      {initials(user.name) || '?'}
    </span>
  )
}

const card = 'rounded-[24px] bg-white p-4 shadow-[0_8px_24px_rgba(23,62,47,.06)]'
const primaryBtn =
  'rounded-xl bg-[#174d38] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#1d5c43] disabled:opacity-50'
const ghostBtn =
  'rounded-xl bg-[#eef3ed] px-3 py-2 text-xs font-bold text-[#315140] transition hover:bg-[#e2ede2] disabled:opacity-50'

export default function Social({
  currentUserId,
  activeGarden,
  onActiveGardenChange,
  onNotify,
}: {
  currentUserId: string
  activeGarden: ActiveGarden
  onActiveGardenChange: (garden: ActiveGarden) => void
  onNotify: (message: string) => void
}) {
  const [tab, setTab] = useState<Tab>('feed')
  const [data, setData] = useState<SocialView | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [profileId, setProfileId] = useState<string | null>(null)
  // Link mời kết bạn dạng ?add=tên_người_dùng: mở tab bạn bè và tìm sẵn.
  const [addQuery] = useState(() => new URLSearchParams(window.location.search).get('add') ?? '')
  useEffect(() => {
    if (addQuery) {
      setTab('friends')
      window.history.replaceState(null, '', window.location.pathname)
    }
  }, [addQuery])

  const load = useCallback(async () => {
    try {
      setData(await getSocial())
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chưa thể tải dữ liệu bạn bè.')
    }
  }, [])
  useEffect(() => {
    void load()
  }, [load])

  // Mọi thao tác đều trả về dữ liệu mới, nên chỉ cần một chỗ xử lý lỗi và cập nhật.
  const run = useCallback(
    async (action: () => Promise<SocialView>, success?: string) => {
      setBusy(true)
      try {
        setData(await action())
        if (success) onNotify(success)
        return true
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Có lỗi xảy ra, thử lại sau nhé.')
        return false
      } finally {
        setBusy(false)
      }
    },
    [onNotify],
  )

  const users = useMemo(
    () => new Map((data?.users ?? []).map((user) => [user.id, user])),
    [data?.users],
  )

  // Vườn đang chọn đã bị rời hoặc xoá thì bỏ chọn.
  useEffect(() => {
    if (data && activeGarden && !data.gardens.some((garden) => garden.id === activeGarden.id))
      onActiveGardenChange(null)
  }, [activeGarden, data, onActiveGardenChange])

  const tabs: [Tab, string, number][] = [
    ['feed', 'Bảng tin', 0],
    ['gardens', 'Vườn chung', data?.gardens.length ?? 0],
    ['friends', 'Bạn bè', data?.incoming.length ?? 0],
  ]

  return (
    <section className="px-5 pb-10">
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-[#e6ede5] p-1" role="tablist">
        {tabs.map(([id, label, badge]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`relative rounded-xl py-2.5 text-xs font-bold transition ${tab === id ? 'bg-white text-[#174d38] shadow-sm' : 'text-[#6f8277]'}`}
          >
            {label}
            {badge > 0 && id === 'friends' && (
              <span className="ml-1.5 rounded-full bg-[#d9604c] px-1.5 py-0.5 text-[9px] text-white">
                {badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="mt-4 rounded-2xl bg-[#fff0ed] p-4 text-sm text-[#9e4c42]">
          {error}
          <button onClick={() => void load()} className="ml-2 font-bold underline">
            Thử lại
          </button>
        </div>
      )}
      {!data && !error && <p className="mt-6 text-center text-xs text-[#7d8c83]">Đang tải...</p>}

      {data && tab === 'feed' && (
        <Feed
          data={data}
          users={users}
          currentUserId={currentUserId}
          busy={busy}
          run={run}
          onFindFriends={() => setTab('friends')}
          onOpenProfile={setProfileId}
        />
      )}
      {data && tab === 'gardens' && (
        <Gardens
          data={data}
          users={users}
          busy={busy}
          run={run}
          activeGarden={activeGarden}
          onActiveGardenChange={onActiveGardenChange}
          onFindFriends={() => setTab('friends')}
        />
      )}
      {data && tab === 'friends' && (
        <Friends
          data={data}
          busy={busy}
          run={run}
          currentUserId={currentUserId}
          initialQuery={addQuery}
          onNotify={onNotify}
          onOpenProfile={setProfileId}
        />
      )}
      {profileId && (
        <ProfileSheet
          userId={profileId}
          onClose={() => setProfileId(null)}
          busy={busy}
          run={run}
        />
      )}
    </section>
  )
}

type Run = (action: () => Promise<SocialView>, success?: string) => Promise<boolean>

function Feed({
  data,
  users,
  currentUserId,
  busy,
  run,
  onFindFriends,
  onOpenProfile,
}: {
  data: SocialView
  users: Map<string, PublicUserView>
  currentUserId: string
  busy: boolean
  run: Run
  onFindFriends: () => void
  onOpenProfile: OpenProfile
}) {
  const [text, setText] = useState('')
  const [withSession, setWithSession] = useState(true)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (await run(() => sharePost({ text, shareLastSession: withSession }), 'Đã chia sẻ lên bảng tin.'))
      setText('')
  }
  return (
    <div className="mt-4 lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start lg:gap-5">
      <div className="space-y-3">
        <form onSubmit={submit} className={card}>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={280}
            rows={2}
            placeholder="Chia sẻ thành tựu hôm nay của bạn..."
            className="w-full resize-none rounded-xl bg-[#f3f6f2] p-3 text-sm outline-none focus:ring-2 focus:ring-[#174d38]/25"
          />
          <div className="mt-2 flex items-center justify-between gap-2">
            <button
              type="button"
              aria-pressed={withSession}
              onClick={() => setWithSession(!withSession)}
              className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${withSession ? 'bg-[#e2ede2] text-[#174d38]' : 'bg-[#f3f6f2] text-[#8a978f]'}`}
            >
              {withSession ? '✓ ' : ''}Kèm phiên học gần nhất
            </button>
            <button disabled={busy || (!withSession && !text.trim())} className={primaryBtn}>
              Chia sẻ
            </button>
          </div>
        </form>
        {data.feed.length === 0 && (
          <div className={`${card} text-center`}>
            <p className="text-sm text-[#5d6f64]">Bảng tin còn trống.</p>
            <p className="mt-1 text-xs text-[#8b968f]">
              Kết bạn để thấy thành tựu của nhau, hoặc chia sẻ phiên học đầu tiên của bạn.
            </p>
            <button onClick={onFindFriends} className={`${ghostBtn} mt-3`}>
              Tìm bạn
            </button>
          </div>
        )}
        {data.feed.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            author={users.get(post.userId)}
            mine={post.userId === currentUserId}
            liked={post.likes.includes(currentUserId)}
            busy={busy}
            run={run}
            onOpenProfile={onOpenProfile}
          />
        ))}
      </div>
      <aside className="mt-3 space-y-3 lg:mt-0">
        <WeeklyRanking data={data} currentUserId={currentUserId} onOpenProfile={onOpenProfile} />
        {data.challenges.length > 0 && (
          <Challenges data={data} users={users} currentUserId={currentUserId} />
        )}
      </aside>
    </div>
  )
}

function PostCard({
  post,
  author,
  mine,
  liked,
  busy,
  run,
  onOpenProfile,
}: {
  post: FeedPostView
  author: PublicUserView | undefined
  mine: boolean
  liked: boolean
  busy: boolean
  run: Run
  onOpenProfile: OpenProfile
}) {
  const name = author?.name ?? 'Người dùng'
  return (
    <article className={card}>
      <header className="flex items-center gap-3">
        <button type="button" onClick={() => onOpenProfile(post.userId)} aria-label={`Xem hồ sơ ${name}`}>
          <Avatar user={{ id: post.userId, name }} />
        </button>
        <div className="min-w-0 flex-1">
          <b className="block truncate text-sm text-[#173e2f]">{mine ? `${name} (bạn)` : name}</b>
          <span className="text-[10px] text-[#8b968f]">
            {author ? `${author.tier} · ` : ''}
            {timeAgo(post.createdAt)}
          </span>
        </div>
        {mine && (
          <button
            disabled={busy}
            onClick={() => {
              if (window.confirm('Xoá bài chia sẻ này?'))
                void run(() => deleteFeedPost(post.id), 'Đã xoá bài.')
            }}
            className="rounded-lg px-2 py-1 text-[10px] font-semibold text-[#8b968f] hover:bg-[#f3f6f2]"
          >
            Xoá
          </button>
        )}
      </header>
      {post.kind === 'tier' && (
        <div className="mt-3 flex items-center gap-3 rounded-2xl bg-gradient-to-r from-[#f7e7b4] to-[#f3d98b] p-3 text-[#5b430c]">
          <span className="text-2xl" aria-hidden="true">
            🏆
          </span>
          <b className="text-sm">{post.text}</b>
        </div>
      )}
      {post.kind === 'session' && (
        <div className="mt-3 flex items-center gap-3 rounded-2xl bg-[#174d38] p-3 text-white">
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-white/10">
            <PlantSvg plantId={post.plantId ?? null} stage={2} size={56} />
          </span>
          <div>
            <p className="text-[10px] font-bold tracking-[.16em] text-[#d8bb64]">HOÀN THÀNH PHIÊN HỌC</p>
            <b className="block font-serif text-xl">{post.minutes} phút</b>
            {post.taskName && <span className="text-xs text-white/70">{post.taskName}</span>}
          </div>
        </div>
      )}
      {post.kind !== 'tier' && post.text && (
        <p className="mt-3 whitespace-pre-wrap break-words text-sm text-[#2b4a3c]">{post.text}</p>
      )}
      <footer className="mt-3 flex items-center gap-2">
        <button
          disabled={busy}
          onClick={() => void run(() => togglePostLike(post.userId, post.id))}
          aria-pressed={liked}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${liked ? 'bg-[#fde8e4] text-[#d9604c]' : 'bg-[#f3f6f2] text-[#6f8277] hover:bg-[#eaf0e9]'}`}
        >
          <span aria-hidden="true">{liked ? '♥' : '♡'}</span>
          {post.likes.length > 0 ? post.likes.length : 'Cổ vũ'}
        </button>
      </footer>
    </article>
  )
}

function Gardens({
  data,
  users,
  busy,
  run,
  activeGarden,
  onActiveGardenChange,
  onFindFriends,
}: {
  data: SocialView
  users: Map<string, PublicUserView>
  busy: boolean
  run: Run
  activeGarden: ActiveGarden
  onActiveGardenChange: (garden: ActiveGarden) => void
  onFindFriends: () => void
}) {
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [memberIds, setMemberIds] = useState<string[]>([])
  const [code, setCode] = useState('')
  const create = async (event: FormEvent) => {
    event.preventDefault()
    if (await run(() => createSharedGarden({ name, memberIds }), 'Đã tạo vườn chung.')) {
      setCreating(false)
      setName('')
      setMemberIds([])
    }
  }
  return (
    <div className="mt-4 space-y-3">
      <div className={`${card} bg-[#eef3ed] shadow-none`}>
        <p className="text-xs leading-relaxed text-[#4c6156]">
          Mỗi phiên học xong sẽ trồng một cây vào vườn bạn đang chọn. Cả nhóm cùng nhìn khu rừng
          lớn dần.
        </p>
        {!creating ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button onClick={() => setCreating(true)} className={primaryBtn}>
              + Tạo vườn chung
            </button>
            <form
              onSubmit={async (event) => {
                event.preventDefault()
                if (await run(() => joinGardenByCode(code.trim().toUpperCase()), 'Đã vào vườn chung.')) setCode('')
              }}
              className="flex min-w-0 flex-1 gap-1.5"
            >
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                maxLength={8}
                placeholder="Nhập mã vườn"
                aria-label="Mã vườn chung"
                className="min-w-0 flex-1 rounded-xl bg-white px-3 py-2 text-xs font-semibold uppercase tracking-wider outline-none focus:ring-2 focus:ring-[#174d38]/25"
              />
              <button disabled={busy || code.trim().length < 4} className={ghostBtn}>
                Vào
              </button>
            </form>
          </div>
        ) : (
          <form onSubmit={create} className="mt-3 space-y-3">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              placeholder="Tên vườn, ví dụ: Nhóm ôn thi"
              className="w-full rounded-xl bg-white p-3 text-sm outline-none focus:ring-2 focus:ring-[#174d38]/25"
            />
            {data.friends.length === 0 ? (
              <p className="text-xs text-[#8b968f]">
                Bạn chưa có bạn bè để mời.{' '}
                <button type="button" onClick={onFindFriends} className="font-bold underline">
                  Tìm bạn
                </button>
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {data.friends.map((friend) => {
                  const on = memberIds.includes(friend.id)
                  return (
                    <button
                      type="button"
                      key={friend.id}
                      aria-pressed={on}
                      onClick={() =>
                        setMemberIds((ids) =>
                          on ? ids.filter((id) => id !== friend.id) : [...ids, friend.id],
                        )
                      }
                      className={`flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-xs font-semibold ${on ? 'bg-[#174d38] text-white' : 'bg-white text-[#315140]'}`}
                    >
                      <Avatar user={friend} size={24} />
                      {friend.name}
                    </button>
                  )
                })}
              </div>
            )}
            <div className="flex gap-2">
              <button disabled={busy || name.trim().length < 2} className={primaryBtn}>
                Tạo vườn
              </button>
              <button type="button" onClick={() => setCreating(false)} className={ghostBtn}>
                Huỷ
              </button>
            </div>
          </form>
        )}
      </div>
      {data.gardens.length === 0 && (
        <p className="py-6 text-center text-xs text-[#8b968f]">Bạn chưa tham gia vườn chung nào.</p>
      )}
      <div className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
        {data.gardens.map((garden) => (
          <GardenCard
            key={garden.id}
            garden={garden}
            users={users}
            friends={data.friends}
            busy={busy}
            run={run}
            active={activeGarden?.id === garden.id}
            onToggleActive={() =>
              onActiveGardenChange(
                activeGarden?.id === garden.id ? null : { id: garden.id, name: garden.name },
              )
            }
          />
        ))}
      </div>
    </div>
  )
}

function GardenCard({
  garden,
  users,
  friends,
  busy,
  run,
  active,
  onToggleActive,
}: {
  garden: SharedGardenView
  users: Map<string, PublicUserView>
  friends: PublicUserView[]
  busy: boolean
  run: Run
  active: boolean
  onToggleActive: () => void
}) {
  const totalMinutes = garden.trees.reduce((sum, tree) => sum + tree.minutes, 0)
  const byMember = garden.memberIds
    .map((id) => ({
      id,
      name: users.get(id)?.name ?? 'Người dùng',
      minutes: garden.trees.filter((tree) => tree.userId === id).reduce((s, t) => s + t.minutes, 0),
    }))
    .sort((a, b) => b.minutes - a.minutes)
  const invitable = friends.filter((friend) => !garden.memberIds.includes(friend.id))
  const [inviting, setInviting] = useState(false)
  return (
    <article className={`${card} ${active ? 'ring-2 ring-[#d8bb64]' : ''}`}>
      <header className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-serif text-lg font-bold text-[#173e2f]">{garden.name}</h3>
          <p className="text-[11px] text-[#8b968f]">
            {garden.trees.length} cây · {hours(totalMinutes)} · {garden.memberIds.length} người
          </p>
          {garden.code && (
            <button
              type="button"
              onClick={() => void navigator.clipboard?.writeText(garden.code ?? '')}
              className="mt-1 rounded-lg bg-[#f3f6f2] px-2 py-0.5 text-[10px] font-bold tracking-[.16em] text-[#4c6156]"
              title="Bấm để sao chép mã"
            >
              MÃ: {garden.code}
            </button>
          )}
        </div>
        <div className="flex -space-x-2">
          {garden.memberIds.slice(0, 5).map((id) => (
            <span key={id} className="rounded-full ring-2 ring-white">
              <Avatar user={{ id, name: users.get(id)?.name ?? '?' }} size={28} />
            </span>
          ))}
        </div>
      </header>
      <div className="mt-3 rounded-2xl bg-gradient-to-b from-[#dcebd6] to-[#c5dcb9] p-2">
        {garden.trees.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#4c6156]">
            Chưa có cây nào. Hoàn thành một phiên học để trồng cây đầu tiên.
          </p>
        ) : (
          <div className="grid grid-cols-6 gap-1 sm:grid-cols-8">
            {garden.trees.slice(-48).map((tree) => (
              <span
                key={tree.id}
                title={`${users.get(tree.userId)?.name ?? 'Người dùng'} · ${tree.minutes} phút`}
                className="grid place-items-center"
              >
                <PlantSvg plantId={tree.plantId} stage={2} size={40} />
              </span>
            ))}
          </div>
        )}
      </div>
      <ul className="mt-3 space-y-1">
        {byMember.map((member) => (
          <li key={member.id} className="flex items-center gap-2 text-xs">
            <Avatar user={member} size={22} />
            <span className="flex-1 truncate">{member.name}</span>
            <b className="text-[#315140]">{hours(member.minutes)}</b>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <button onClick={onToggleActive} className={active ? primaryBtn : ghostBtn}>
          {active ? '✓ Đang trồng ở vườn này' : 'Trồng vào vườn này'}
        </button>
        {invitable.length > 0 && (
          <button disabled={busy} onClick={() => setInviting(true)} className={ghostBtn}>
            + Mời bạn
          </button>
        )}
        {inviting && (
          <Sheet title="Mời bạn vào vườn" onClose={() => setInviting(false)}>
            <ul className="space-y-2">
              {invitable.map((friend) => (
                <li key={friend.id}>
                  <button
                    disabled={busy}
                    onClick={async () => {
                      if (await run(() => inviteToSharedGarden(garden.id, friend.id), `Đã mời ${friend.name}.`))
                        setInviting(false)
                    }}
                    className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left text-sm font-semibold text-[#173e2f] shadow-sm"
                  >
                    <Avatar user={friend} size={32} />
                    <span className="flex-1 truncate">{friend.name}</span>
                    <span className="text-xs text-[#2f7d57]">Mời</span>
                  </button>
                </li>
              ))}
            </ul>
          </Sheet>
        )}
        <button
          disabled={busy}
          onClick={() => {
            if (window.confirm(`Rời vườn "${garden.name}"?`))
              void run(() => leaveSharedGarden(garden.id), 'Đã rời vườn.')
          }}
          className="rounded-xl px-3 py-2 text-xs font-semibold text-[#b3574a] hover:bg-[#fff0ed]"
        >
          Rời vườn
        </button>
      </div>
    </article>
  )
}

function Friends({
  data,
  busy,
  run,
  currentUserId,
  initialQuery,
  onNotify,
  onOpenProfile,
}: {
  data: SocialView
  busy: boolean
  run: Run
  currentUserId: string
  initialQuery: string
  onNotify: (message: string) => void
  onOpenProfile: OpenProfile
}) {
  const [query, setQuery] = useState(initialQuery)
  const me = data.users.find((user) => user.id === currentUserId)
  const inviteLink = me ? `${window.location.origin}/?add=${encodeURIComponent(me.username)}` : ''
  const ping = async (action: () => Promise<unknown>, success: string) => {
    try {
      await action()
      onNotify(success)
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Có lỗi xảy ra, thử lại sau nhé.')
    }
  }
  useEffect(() => {
    if (initialQuery.trim().length >= 2) void search()
    // Chỉ tìm một lần khi mở từ link mời.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery])
  const [results, setResults] = useState<UserSearchResult[] | null>(null)
  const [searching, setSearching] = useState(false)
  const search = async (event?: FormEvent) => {
    event?.preventDefault()
    if (query.trim().length < 2) return
    setSearching(true)
    try {
      setResults(await searchUsers(query.trim()))
    } catch {
      setResults([])
    } finally {
      setSearching(false)
    }
  }
  const act = async (action: () => Promise<SocialView>, success: string) => {
    if (await run(action, success) && results) void search()
  }
  const row = (user: PublicUserView, actions: ReactNode) => (
    <li key={user.id} className="flex items-center gap-3 py-2">
      <button type="button" onClick={() => onOpenProfile(user.id)} aria-label={`Xem hồ sơ ${user.name}`}>
        <Avatar user={user} />
      </button>
      <div className="min-w-0 flex-1">
        <b className="block truncate text-sm text-[#173e2f]">{user.name}</b>
        <span className="block truncate text-[10px] text-[#8b968f]">
          @{user.username} · {user.tier} · {hours(user.focusMinutes)}
          {user.streak > 0 ? ` · 🔥${user.streak}` : ''}
        </span>
      </div>
      <div className="flex shrink-0 gap-1.5">{actions}</div>
    </li>
  )
  return (
    <div className="mt-4 space-y-3 lg:grid lg:grid-cols-2 lg:items-start lg:gap-3 lg:space-y-0">
      <div className="space-y-3">
        <form onSubmit={search} className={card}>
          <h3 className="font-serif text-base font-bold text-[#173e2f]">Tìm bạn</h3>
          <div className="mt-2 flex gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tên hoặc @tên người dùng"
              className="min-w-0 flex-1 rounded-xl bg-[#f3f6f2] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#174d38]/25"
            />
            <button disabled={searching || query.trim().length < 2} className={primaryBtn}>
              {searching ? '...' : 'Tìm'}
            </button>
          </div>
          {results && (
            <ul className="mt-2 divide-y divide-[#eef1ed]">
              {results.length === 0 && (
                <li className="py-3 text-xs text-[#8b968f]">Không tìm thấy ai.</li>
              )}
              {results.map((user) =>
                row(
                  user,
                  user.relation === 'friend' ? (
                    <span className="text-[11px] font-bold text-[#2f7d57]">Bạn bè ✓</span>
                  ) : user.relation === 'outgoing' ? (
                    <span className="text-[11px] text-[#8b968f]">Đã gửi lời mời</span>
                  ) : user.relation === 'incoming' ? (
                    <button
                      disabled={busy}
                      className={primaryBtn}
                      onClick={() => void act(() => acceptFriendRequest(user.id), 'Đã thành bạn bè.')}
                    >
                      Chấp nhận
                    </button>
                  ) : (
                    <button
                      disabled={busy}
                      className={primaryBtn}
                      onClick={() => void act(() => sendFriendRequest(user.id), 'Đã gửi lời mời kết bạn.')}
                    >
                      Kết bạn
                    </button>
                  ),
                ),
              )}
            </ul>
          )}
          {inviteLink && (
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-[#f3f6f2] p-2">
              <span className="min-w-0 flex-1 truncate text-[11px] text-[#5d6f64]">{inviteLink}</span>
              <button
                type="button"
                className={ghostBtn}
                onClick={async () => {
                  if (navigator.share) await navigator.share({ title: 'Học cùng mình trên Focust', url: inviteLink }).catch(() => {})
                  else {
                    await navigator.clipboard?.writeText(inviteLink)
                    onNotify('Đã sao chép link mời.')
                  }
                }}
              >
                Gửi link mời
              </button>
            </div>
          )}
        </form>
        {data.incoming.length > 0 && (
          <div className={card}>
            <h3 className="font-serif text-base font-bold text-[#173e2f]">
              Lời mời kết bạn ({data.incoming.length})
            </h3>
            <ul className="mt-1 divide-y divide-[#eef1ed]">
              {data.incoming.map((user) =>
                row(
                  user,
                  <>
                    <button
                      disabled={busy}
                      className={primaryBtn}
                      onClick={() => void act(() => acceptFriendRequest(user.id), 'Đã thành bạn bè.')}
                    >
                      Chấp nhận
                    </button>
                    <button
                      disabled={busy}
                      className={ghostBtn}
                      onClick={() => void act(() => removeFriendship(user.id), 'Đã từ chối.')}
                    >
                      Từ chối
                    </button>
                  </>,
                ),
              )}
            </ul>
          </div>
        )}
        {data.outgoing.length > 0 && (
          <div className={card}>
            <h3 className="font-serif text-base font-bold text-[#173e2f]">Đang chờ chấp nhận</h3>
            <ul className="mt-1 divide-y divide-[#eef1ed]">
              {data.outgoing.map((user) =>
                row(
                  user,
                  <button
                    disabled={busy}
                    className={ghostBtn}
                    onClick={() => void act(() => removeFriendship(user.id), 'Đã huỷ lời mời.')}
                  >
                    Huỷ
                  </button>,
                ),
              )}
            </ul>
          </div>
        )}
      </div>
      <div className={card}>
        <h3 className="font-serif text-base font-bold text-[#173e2f]">
          Bạn bè ({data.friends.length})
        </h3>
        {data.friends.length === 0 ? (
          <p className="mt-2 text-xs text-[#8b968f]">
            Tìm bạn bằng tên hoặc tên người dùng để cùng học và làm vườn chung.
          </p>
        ) : (
          <ul className="mt-1 divide-y divide-[#eef1ed]">
            {data.friends.map((user) =>
                row(
                user,
                <>
                  <button
                    disabled={busy}
                    title="Nhắc bạn vào học"
                    aria-label={`Nhắc ${user.name} vào học`}
                    className="grid h-9 w-9 place-items-center rounded-xl bg-[#f3f6f2] text-base"
                    onClick={() => void ping(() => nudgeFriend(user.id), `Đã nhắc ${user.name} vào học.`)}
                  >
                    👋
                  </button>
                  <button
                    disabled={busy}
                    title="Cổ vũ"
                    aria-label={`Cổ vũ ${user.name}`}
                    className="grid h-9 w-9 place-items-center rounded-xl bg-[#f3f6f2] text-base"
                    onClick={() => void ping(() => cheerFriend(user.id), `Đã gửi lời cổ vũ tới ${user.name}.`)}
                  >
                    💪
                  </button>
                  <button
                    disabled={busy}
                    title="Thách đấu 7 ngày"
                    aria-label={`Thách đấu ${user.name}`}
                    className="grid h-9 w-9 place-items-center rounded-xl bg-[#f3f6f2] text-base"
                    onClick={() => void run(() => startChallenge(user.id), `Đã thách đấu ${user.name} trong 7 ngày.`)}
                  >
                    ⚔️
                  </button>
                </>,
              ),
            )}
          </ul>
        )}
      </div>
    </div>
  )
}

function WeeklyRanking({
  data,
  currentUserId,
  onOpenProfile,
}: {
  data: SocialView
  currentUserId: string
  onOpenProfile: OpenProfile
}) {
  const people = [...data.friends, ...data.users.filter((u) => u.id === currentUserId)].sort(
    (a, b) => b.weeklyMinutes - a.weeklyMinutes,
  )
  return (
    <div className={card}>
      <h3 className="font-serif text-base font-bold text-[#173e2f]">Xếp hạng tuần này</h3>
      <p className="text-[10px] text-[#8b968f]">Tính từ thứ Hai, chỉ trong nhóm bạn</p>
      {data.friends.length === 0 ? (
        <p className="mt-2 text-xs text-[#8b968f]">Kết bạn để cùng đua thời gian học.</p>
      ) : (
        <ol className="mt-3 space-y-1">
          {people.map((user, index) => (
            <li key={user.id}>
              <button
                type="button"
                onClick={() => onOpenProfile(user.id)}
                className={`flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-xs ${user.id === currentUserId ? 'bg-[#eef3ed]' : ''}`}
              >
                <b className="w-5 text-center text-[#8b968f]">{['🥇', '🥈', '🥉'][index] ?? index + 1}</b>
                <Avatar user={user} size={28} />
                <span className="flex-1 truncate font-semibold">
                  {user.id === currentUserId ? 'Bạn' : user.name}
                </span>
                <span className="font-bold text-[#315140]">{hours(user.weeklyMinutes)}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

function Challenges({
  data,
  users,
  currentUserId,
}: {
  data: SocialView
  users: Map<string, PublicUserView>
  currentUserId: string
}) {
  const nameOf = (id: string) => (id === currentUserId ? 'Bạn' : users.get(id)?.name ?? 'Bạn bè')
  return (
    <div className={card}>
      <h3 className="font-serif text-base font-bold text-[#173e2f]">Thách đấu 7 ngày</h3>
      <ul className="mt-2 space-y-3">
        {data.challenges.map((challenge: ChallengeView) => {
          const a = challenge.fromId
          const b = challenge.toId
          const sa = challenge.scores[a] ?? 0
          const sb = challenge.scores[b] ?? 0
          const total = Math.max(1, sa + sb)
          const daysLeft = Math.max(0, Math.ceil((new Date(challenge.end).getTime() - Date.now()) / 86400000))
          const winner = sa === sb ? null : sa > sb ? a : b
          return (
            <li key={challenge.id}>
              <div className="flex justify-between text-[11px] font-semibold text-[#315140]">
                <span>{nameOf(a)} · {hours(sa)}</span>
                <span>{hours(sb)} · {nameOf(b)}</span>
              </div>
              <div className="mt-1 flex h-2.5 overflow-hidden rounded-full bg-[#e8eee7]">
                <span className="bg-[#2f7d57]" style={{ width: `${(sa / total) * 100}%` }} />
                <span className="bg-[#c2893a]" style={{ width: `${(sb / total) * 100}%` }} />
              </div>
              <p className="mt-1 text-[10px] text-[#8b968f]">
                {challenge.finished
                  ? winner
                    ? `Kết thúc: ${nameOf(winner)} thắng 🏆`
                    : 'Kết thúc: hoà'
                  : `Còn ${daysLeft} ngày`}
              </p>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function ProfileSheet({
  userId,
  onClose,
  busy,
  run,
}: {
  userId: string
  onClose: () => void
  busy: boolean
  run: Run
}) {
  const [profile, setProfile] = useState<PublicProfileView | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    getPublicProfile(userId)
      .then(setProfile)
      .catch((err) => setError(err instanceof Error ? err.message : 'Chưa thể tải hồ sơ.'))
  }, [userId])
  const user = profile?.user
  return (
    <Sheet title={user?.name ?? 'Hồ sơ'} onClose={onClose}>
      {error && <p className="text-sm text-[#9e4c42]">{error}</p>}
      {!profile && !error && <p className="text-center text-xs text-[#7d8c83]">Đang tải...</p>}
      {profile && user && (
        <div>
          <div className="flex items-center gap-4">
            <Avatar user={user} size={64} />
            <div className="min-w-0">
              <p className="truncate text-xs text-[#8b968f]">@{user.username}</p>
              <p className="mt-1 inline-block rounded-full bg-[#fff3ce] px-2 py-0.5 text-[10px] font-bold text-[#96712a]">
                {user.tier}
              </p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            {[
              ['Tổng giờ', hours(user.focusMinutes)],
              ['Tuần này', hours(user.weeklyMinutes)],
              ['Chuỗi ngày', `🔥 ${user.streak}`],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl bg-white p-3 shadow-sm">
                <b className="block text-sm text-[#173e2f]">{value}</b>
                <span className="text-[10px] text-[#8b968f]">{label}</span>
              </div>
            ))}
          </div>
          {profile.badges.length > 0 && (
            <div className="mt-4">
              <p className="text-[10px] font-bold tracking-[.14em] text-[#7c8b82]">HUY HIỆU</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {profile.badges.map((id) => {
                  const badge = badges.find((item) => item.id === id)
                  return badge ? (
                    <span key={id} title={badge.desc} className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#315140] shadow-sm">
                      {badge.icon} {badge.name}
                    </span>
                  ) : null
                })}
              </div>
            </div>
          )}
          <p className="mt-4 text-[10px] font-bold tracking-[.14em] text-[#7c8b82]">
            KHU RỪNG · {profile.treeCount} CÂY
          </p>
          <div className="mt-2 grid grid-cols-6 gap-1 rounded-2xl bg-gradient-to-b from-[#dcebd6] to-[#c5dcb9] p-2">
            {profile.recentTrees.length === 0 ? (
              <p className="col-span-6 py-4 text-center text-xs text-[#4c6156]">Chưa có cây nào.</p>
            ) : (
              profile.recentTrees.map((tree) => (
                <span key={tree.id} className="grid place-items-center" title={`${tree.minutes} phút`}>
                  <PlantSvg plantId={tree.plantId} stage={2} size={40} />
                </span>
              ))
            )}
          </div>
          {profile.relation === 'none' && (
            <button
              disabled={busy}
              onClick={async () => {
                if (await run(() => sendFriendRequest(user.id), 'Đã gửi lời mời kết bạn.')) onClose()
              }}
              className={`${primaryBtn} mt-4 w-full py-3`}
            >
              Kết bạn
            </button>
          )}
        </div>
      )}
    </Sheet>
  )
}
