'use client'

import type { SessionRecord } from '../supabase/functions/make-server-23149b0b/rules'
import type { UserData } from './userdata'

export type { SessionRecord }

import { supabaseApiKey, supabaseUrl } from './supabase-info'

export type AppUserView = {
  id: string
  email: string
  name: string
  username: string
  focusMinutes: number
  streak: number
  isVip?: boolean
}

export type WalletView = {
  balance: number
  ownedPlantIds: string[]
  dailyRewardClaimed: boolean
}

export type GoalSettingsView = {
  dailyMinutes: number
  monthlyHours: number
}

export type NotificationSettingsView = {
  focusRewards: boolean
  dailyRewards: boolean
  shopUpdates: boolean
}

export type AppNotificationView = {
  id: string
  category: 'focus' | 'daily' | 'shop' | 'system'
  title: string
  message: string
  createdAt: string
  read: boolean
}

export type FocusProgressView = {
  dailyMinutes: number
  monthlyMinutes: number
  weeklyMinutes: number
  dailyHistory: { date: string; minutes: number }[]
}

export type StudyTaskView = {
  id: string
  name: string
  durationMinutes: number
}

export type FocusAppView = {
  id: string
  identifier: string
  name: string
  platform: 'android' | 'ios'
  group: 'red' | 'yellow' | 'green'
}

export type RankingEntry = {
  id: string
  name: string
  username: string
  focusMinutes: number
  streak: number
  rank: number
  tier: string
  nextTier: string | null
  minutesToNext: number
  progress: number
}

export type RankingView = {
  top: RankingEntry[]
  current: RankingEntry | null
  tiers: { name: string; minMinutes: number }[]
}

export type DemoAccountSummaryView = {
  id: string
  name: string
  username: string
}

export type DemoAccountView = {
  user: Omit<AppUserView, 'email'>
  tasks: StudyTaskView[]
  apps: FocusAppView[]
  wallet: WalletView
  goals: GoalSettingsView
  notificationSettings: NotificationSettingsView
  notifications: AppNotificationView[]
  focusProgress: FocusProgressView
  favoritePlantIds: string[]
}

type Session = {
  access_token: string
  refresh_token: string
  expires_at?: number
}

const endpoint = `${supabaseUrl}/functions/v1/make-server-23149b0b`
const sessionKey = 'focust-supabase-session'

const readSession = (): Session | null => {
  if (typeof window === 'undefined') return null
  try {
    return JSON.parse(window.localStorage.getItem(sessionKey) ?? 'null') as Session | null
  } catch {
    return null
  }
}

const saveSession = (session: Session | null) => {
  if (session) window.localStorage.setItem(sessionKey, JSON.stringify(session))
  else window.localStorage.removeItem(sessionKey)
}

async function request<T>(path: string, init?: RequestInit, authenticated = true): Promise<T> {
  const session = readSession()
  if (!supabaseApiKey) {
    throw new Error('Thiếu cấu hình NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY trong file .env.')
  }
  const response = await fetch(`${endpoint}/${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${
        authenticated && session?.access_token ? session.access_token : supabaseApiKey
      }`,
      ...init?.headers,
    },
  })
  const body = await response.text()
  let payload: unknown
  try {
    payload = JSON.parse(body)
  } catch {
    if (!response.ok) {
      throw new Error(
        body
          ? `${body} (HTTP ${response.status})`
          : `Supabase trả về lỗi HTTP ${response.status}.`,
      )
    }
    throw new Error(`Supabase trả về phản hồi không hợp lệ (HTTP ${response.status}).`)
  }
  if (!response.ok) {
    const errorMessage =
      typeof payload === 'object' && payload !== null && 'error' in payload &&
      typeof payload.error === 'string'
        ? payload.error
        : typeof payload === 'object' && payload !== null && 'message' in payload &&
            typeof payload.message === 'string'
          ? payload.message
          : `Supabase trả về lỗi HTTP ${response.status}.`
    throw new Error(errorMessage)
  }
  return payload as T
}

export const hasSupabaseSession = () => Boolean(readSession()?.access_token)

export async function signupAppUser(input: {
  email: string
  name: string
  password: string
  username: string
}) {
  try {
    const result = await request<{ user: AppUserView; session: Session }>(
      'auth/signup',
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
      false,
    )
    saveSession(result.session)
    return { success: true as const, data: result.user }
  } catch (error) {
    return {
      success: false as const,
      error: error instanceof Error ? error.message : 'Không thể tạo tài khoản.',
    }
  }
}

export async function loginAppUser(input: { password: string; username: string }) {
  try {
    const result = await request<{ user: AppUserView; session: Session }>(
      'auth/login',
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
      false,
    )
    saveSession(result.session)
    return { success: true as const, data: result.user }
  } catch (error) {
    return {
      success: false as const,
      error: error instanceof Error ? error.message : 'Không thể đăng nhập.',
    }
  }
}

export const logoutAppUser = async () => {
  saveSession(null)
  return { success: true as const }
}

export async function requestPasswordReset(email: string) {
  try {
    await request('auth/forgot', { method: 'POST', body: JSON.stringify({ email }) }, false)
    return { success: true as const }
  } catch (error) {
    return {
      success: false as const,
      error: error instanceof Error ? error.message : 'Không thể gửi email.',
    }
  }
}

export const getBootstrap = () =>
  request<{
    user: AppUserView
    tasks: StudyTaskView[]
    apps: FocusAppView[]
    ranking: RankingView
    wallet: WalletView
    goals: GoalSettingsView
    notificationSettings: NotificationSettingsView
    notifications: AppNotificationView[]
    focusProgress: FocusProgressView
    favoritePlantIds: string[]
    demoMode: boolean
  }>('bootstrap')

export const getDemoAccounts = () =>
  request<{ accounts: DemoAccountSummaryView[] }>('demo/accounts')

export const getDemoAccount = (id: string) =>
  request<{ account: DemoAccountView }>(`demo/accounts/${encodeURIComponent(id)}`)

export async function updateDemoAccount(id: string, input: DemoAccountView) {
  try {
    const result = await request<{
      account: DemoAccountView
      ranking: RankingView
    }>(`demo/accounts/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    })
    return { success: true as const, data: result }
  } catch (error) {
    return {
      success: false as const,
      error: error instanceof Error ? error.message : 'Chưa thể cập nhật dữ liệu demo.',
    }
  }
}

export const getNotifications = async () => {
  const result = await request<{ notifications: AppNotificationView[] }>('notifications')
  return result.notifications
}

export async function updateFavoritePlants(plantIds: string[]) {
  try {
    const result = await request<{ favoritePlantIds: string[] }>('garden/favorites', {
      method: 'PUT',
      body: JSON.stringify({ plantIds }),
    })
    return { success: true as const, data: result.favoritePlantIds }
  } catch (error) {
    return {
      success: false as const,
      error: error instanceof Error ? error.message : 'Chưa thể cập nhật cây yêu thích.',
    }
  }
}

export async function updateAccountProfile(input: { name: string; username: string }) {
  try {
    const result = await request<{ user: AppUserView }>('account/profile', {
      method: 'PUT',
      body: JSON.stringify(input),
    })
    return { success: true as const, data: result.user }
  } catch (error) {
    return {
      success: false as const,
      error: error instanceof Error ? error.message : 'Chưa thể cập nhật hồ sơ.',
    }
  }
}

export async function updateGoalSettings(input: GoalSettingsView) {
  try {
    const result = await request<{ goals: GoalSettingsView }>('account/goals', {
      method: 'PUT',
      body: JSON.stringify(input),
    })
    return { success: true as const, data: result.goals }
  } catch (error) {
    return {
      success: false as const,
      error: error instanceof Error ? error.message : 'Chưa thể lưu mục tiêu.',
    }
  }
}

export async function updateNotificationSettings(input: NotificationSettingsView) {
  try {
    const result = await request<{ settings: NotificationSettingsView }>(
      'account/notification-settings',
      { method: 'PUT', body: JSON.stringify(input) },
    )
    return { success: true as const, data: result.settings }
  } catch (error) {
    return {
      success: false as const,
      error: error instanceof Error ? error.message : 'Chưa thể lưu cài đặt thông báo.',
    }
  }
}

export async function markNotificationRead(id: string) {
  const result = await request<{ notifications: AppNotificationView[] }>(
    `notifications/${encodeURIComponent(id)}/read`,
    { method: 'PUT' },
  )
  return result.notifications
}

export async function markAllNotificationsRead() {
  const result = await request<{ notifications: AppNotificationView[] }>(
    'notifications/read-all',
    { method: 'POST' },
  )
  return result.notifications
}

export async function purchasePlant(plantId: string) {
  try {
    const result = await request<{ wallet: WalletView; plant: { id: string; name: string; price: number } }>(
      'shop/purchase',
      { method: 'POST', body: JSON.stringify({ plantId }) },
    )
    return { success: true as const, data: result }
  } catch (error) {
    return {
      success: false as const,
      error: error instanceof Error ? error.message : 'Chưa thể mua cây.',
    }
  }
}

export async function claimDailyReward() {
  try {
    const result = await request<{ wallet: WalletView; reward: number }>(
      'rewards/daily',
      { method: 'POST' },
    )
    return { success: true as const, data: result }
  } catch (error) {
    return {
      success: false as const,
      error: error instanceof Error ? error.message : 'Chưa thể nhận quà hằng ngày.',
    }
  }
}

export async function createStudyTask(input: { name: string; durationMinutes: number }) {
  try {
    const result = await request<{ task: StudyTaskView }>('tasks', {
      method: 'POST',
      body: JSON.stringify(input),
    })
    return { success: true as const, data: result.task }
  } catch (error) {
    return {
      success: false as const,
      error: error instanceof Error ? error.message : 'Chưa thể lưu môn học.',
    }
  }
}

export async function updateStudyTask(input: {
  id: string
  name: string
  durationMinutes: number
}) {
  try {
    const result = await request<{ task: StudyTaskView }>(`tasks/${encodeURIComponent(input.id)}`, {
      method: 'PUT',
      body: JSON.stringify({ name: input.name, durationMinutes: input.durationMinutes }),
    })
    return { success: true as const, data: result.task }
  } catch (error) {
    return {
      success: false as const,
      error: error instanceof Error ? error.message : 'Chưa thể cập nhật môn học.',
    }
  }
}

export async function updateFocusAppGroup(input: { id: string; group: FocusAppView['group'] }) {
  try {
    const result = await request<{ app: FocusAppView }>(
      `apps/${encodeURIComponent(input.id)}/group`,
      {
        method: 'PUT',
        body: JSON.stringify({ group: input.group }),
      },
    )
    return { success: true as const, data: result.app }
  } catch (error) {
    return {
      success: false as const,
      error: error instanceof Error ? error.message : 'Chưa thể chuyển nhóm ứng dụng.',
    }
  }
}

export async function syncDetectedApps(
  apps: { identifier: string; name: string; platform: 'android' | 'ios' }[],
) {
  const result = await request<{ apps: FocusAppView[] }>('apps/detected', {
    method: 'POST',
    body: JSON.stringify({ apps }),
  })
  return result.apps
}

export const recordFocusSession = (input: {
  minutes: number
  taskId: string
  plantId: string | null
  gardenId?: string | null
}) =>
  request<{
    session: SessionRecord
    multiplier: number
    gift: number
    rarePlant: string | null
    newTier: string | null
    garden: { id: string; name: string } | null
    profile: AppUserView
    ranking: RankingView
    wallet: WalletView
    coinsAdded: number
    focusProgress: FocusProgressView
  }>(
    'focus-sessions',
    {
    method: 'POST',
    body: JSON.stringify(input),
    },
  )

export type PublicUserView = {
  id: string
  name: string
  username: string
  focusMinutes: number
  streak: number
  tier: string
  weeklyMinutes: number
}

export type ChallengeView = {
  id: string
  fromId: string
  toId: string
  start: string
  end: string
  scores: Record<string, number>
  finished: boolean
}

export type FeedPostView = {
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

export type SharedGardenView = {
  id: string
  name: string
  ownerId: string
  memberIds: string[]
  trees: { id: string; userId: string; plantId: string | null; minutes: number; completedAt: string }[]
  createdAt: string
  code?: string
}

export type SocialView = {
  friends: PublicUserView[]
  incoming: PublicUserView[]
  outgoing: PublicUserView[]
  users: PublicUserView[]
  feed: FeedPostView[]
  gardens: SharedGardenView[]
  challenges: ChallengeView[]
}

export type UserSearchResult = PublicUserView & {
  relation: 'friend' | 'incoming' | 'outgoing' | 'none'
}

const post = (path: string, body: unknown = {}) =>
  request<{ social: SocialView }>(path, { method: 'POST', body: JSON.stringify(body) }).then(
    (result) => result.social,
  )

export const getSocial = () => request<SocialView>('social')
export const searchUsers = (query: string) =>
  request<{ users: UserSearchResult[] }>(`users/search?q=${encodeURIComponent(query)}`).then(
    (result) => result.users,
  )
export const sendFriendRequest = (userId: string) => post('friends/request', { userId })
export const acceptFriendRequest = (userId: string) => post('friends/accept', { userId })
export const removeFriendship = (userId: string) => post('friends/remove', { userId })
export const sharePost = (input: { text: string; shareLastSession?: boolean }) => post('feed', input)
export const togglePostLike = (authorId: string, postId: string) =>
  post(`feed/${encodeURIComponent(authorId)}/${encodeURIComponent(postId)}/like`)
export const deleteFeedPost = (postId: string) =>
  request<{ social: SocialView }>(`feed/${encodeURIComponent(postId)}`, { method: 'DELETE' }).then(
    (result) => result.social,
  )
export const createSharedGarden = (input: { name: string; memberIds: string[] }) =>
  post('gardens', input)
export const inviteToSharedGarden = (gardenId: string, userId: string) =>
  post(`gardens/${encodeURIComponent(gardenId)}/invite`, { userId })
export const leaveSharedGarden = (gardenId: string) =>
  post(`gardens/${encodeURIComponent(gardenId)}/leave`)

export const nudgeFriend = (userId: string) =>
  request<{ ok: true }>(`friends/${encodeURIComponent(userId)}/nudge`, { method: 'POST', body: '{}' })
export const cheerFriend = (userId: string) =>
  request<{ ok: true }>(`friends/${encodeURIComponent(userId)}/cheer`, { method: 'POST', body: '{}' })
export const startChallenge = (friendId: string) => post('challenges', { friendId })
export const joinGardenByCode = (code: string) => post('gardens/join', { code })
export type PublicProfileView = {
  user: PublicUserView
  relation: 'self' | 'friend' | 'incoming' | 'outgoing' | 'none'
  badges: string[]
  treeCount: number
  recentTrees: { id: string; plantId: string | null; minutes: number; completedAt: string }[]
}
export const getPublicProfile = (userId: string) =>
  request<PublicProfileView>(`users/${encodeURIComponent(userId)}/profile`)

export type ClaimsView = { badges: string[]; quests: Record<string, string[]>; weekly: string[] }
export type HistoryView = { sessions: SessionRecord[]; claims: ClaimsView; freezes: number }
export const getHistory = () => request<HistoryView>('history')
export const recordFailedSession = (input: { minutes: number; taskId: string; plantId: string | null; reason: string }) =>
  request<{ session: SessionRecord }>('focus-sessions/failed', { method: 'POST', body: JSON.stringify(input) })
export const updateSessionMeta = (id: string, input: { note?: string; rating?: number; tag?: string }) =>
  request<{ session: SessionRecord }>(`focus-sessions/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(input) })
export const claimReward = (kind: 'badge' | 'quest' | 'weekly', id: string) =>
  request<{ claims: ClaimsView; reward: number; wallet: WalletView }>(`claims/${kind}`, { method: 'POST', body: JSON.stringify({ id }) })
export const buyStreakFreeze = () =>
  request<{ profile: AppUserView & { freezes?: number }; wallet: WalletView }>('streak/freeze', { method: 'POST', body: '{}' })
export const spendCoins = (amount: number) =>
  request<{ wallet: WalletView }>('wallet/spend', { method: 'POST', body: JSON.stringify({ amount }) })
export const loadUserData = () => request<{ data: Partial<UserData> }>('user-data').then((result) => result.data)
export const saveUserData = (data: UserData) =>
  request<{ ok: true }>('user-data', { method: 'PUT', body: JSON.stringify({ data }) })
export const deleteAccount = (confirm: string) =>
  request<{ ok: true }>('account', { method: 'DELETE', body: JSON.stringify({ confirm }) })

// Đăng nhập Google: Supabase chuyển hướng sang Google rồi quay lại app kèm phiên đăng nhập.
// Cần bật nhà cung cấp Google trong Supabase (Authentication > Providers).
export async function signInWithGoogle() {
  const { supabase } = await import('./supabaseClient')
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin + window.location.pathname },
  })
  if (error) throw new Error(error.message)
}

export async function consumeOAuthSession() {
  if (!/access_token=|code=/.test(window.location.hash + window.location.search)) return false
  const { supabase } = await import('./supabaseClient')
  const { data } = await supabase.auth.getSession()
  if (!data.session) return false
  saveSession({ access_token: data.session.access_token, refresh_token: data.session.refresh_token, expires_at: data.session.expires_at })
  window.history.replaceState(null, '', window.location.pathname)
  return true
}
