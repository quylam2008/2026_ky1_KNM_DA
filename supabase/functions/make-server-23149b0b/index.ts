import { createClient } from 'jsr:@supabase/supabase-js@2.49.8'
import { Hono } from 'npm:hono'
import { cors } from 'npm:hono/cors'
import { logger } from 'npm:hono/logger'
import * as kv from './kv_store.ts'
import * as social from './social.ts'
import * as rules from './rules.ts'

type Group = 'red' | 'yellow' | 'green'
type Profile = {
  id: string
  email: string
  name: string
  username: string
  focusMinutes: number
  streak: number
  isVip?: boolean
  lastFocusDay?: string
  freezes?: number
}
type StudyTask = { id: string; name: string; durationMinutes: number }
type FocusApp = {
  id: string
  identifier: string
  name: string
  platform: 'android' | 'ios'
  group: Group
}
type Wallet = { balance: number; ownedPlantIds: string[]; dailyRewardClaimed: boolean }
type DemoAccountData = {
  user: Omit<Profile, 'email'>
  tasks: StudyTask[]
  apps: FocusApp[]
  wallet: Wallet
  goals: GoalSettings
  notificationSettings: NotificationSettings
  notifications: AppNotification[]
  focusProgress: FocusProgress
  favoritePlantIds: string[]
}

const app = new Hono()
const prefix = '/make-server-23149b0b'
const starterTasks = [
  { id: 'task-advanced-math', name: 'Toán cao cấp', durationMinutes: 45 },
  { id: 'task-english', name: 'Tiếng Anh', durationMinutes: 30 },
  { id: 'task-web', name: 'Lập trình Web', durationMinutes: 60 },
]
// Mốc tính theo người học khoảng 2 giờ/ngày: 3 ngày, 1 tuần, 3 tuần, 2 tháng, 4 tháng, 6 tháng, 1 năm.
const tiers = [
  { name: 'Cố nông', minMinutes: 0 },
  { name: 'Bần nông', minMinutes: 6 * 60 },
  { name: 'Trung nông', minMinutes: 15 * 60 },
  { name: 'Phú nông', minMinutes: 40 * 60 },
  { name: 'Địa chủ', minMinutes: 120 * 60 },
  { name: 'Quý tộc', minMinutes: 240 * 60 },
  { name: 'Hoàng tộc', minMinutes: 360 * 60 },
  { name: 'Vua chúa', minMinutes: 730 * 60 },
] as const

const shopPlants = [
  { id: 'morning_sprout', name: 'Mầm ban mai', price: 250 },
  { id: 'green_pine', name: 'Tùng xanh', price: 480 },
  { id: 'silver_leaf', name: 'Lá bạc', price: 700 },
] as const
const vipPlantIds = ['night_sakura', 'golden_ancient', 'aurora_forest'] as const
const hasVipPlantAccess = (isVip: boolean | undefined, plantId: string) =>
  isVip === true && vipPlantIds.some((vipPlantId) => vipPlantId === plantId)
type GoalSettings = { dailyMinutes: number; monthlyHours: number }
type NotificationSettings = { focusRewards: boolean; dailyRewards: boolean; shopUpdates: boolean }
type AppNotification = {
  id: string
  category: 'focus' | 'daily' | 'shop' | 'system'
  title: string
  message: string
  createdAt: string
  read: boolean
}
type DailyFocusSummary = { date: string; minutes: number }
type FocusProgress = {
  dailyMinutes: number
  monthlyMinutes: number
  weeklyMinutes: number
  dailyHistory: DailyFocusSummary[]
}

const getTodayDateKey = () => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const part = (type: string) => parts.find((item) => item.type === type)?.value
  return `${part('year')}-${part('month')}-${part('day')}`
}

const shiftDateKey = (dateKey: string, offset: number) => {
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + offset)).toISOString().slice(0, 10)
}

const getPreviousDateKey = (dateKey: string) => shiftDateKey(dateKey, -1)

const defaultGoals: GoalSettings = { dailyMinutes: 180, monthlyHours: 60 }
const defaultNotificationSettings: NotificationSettings = {
  focusRewards: true,
  dailyRewards: true,
  shopUpdates: true,
}

const parseUserIdList = (value: string | undefined) =>
  [...new Set((value ?? '').split(',').map((id) => id.trim()).filter(Boolean))]

const getDemoTargetIds = () => {
  const configuredIds = Deno.env.get('DEMO_USER_IDS')
  return parseUserIdList(configuredIds ?? Deno.env.get('DEMO_USER_ID'))
}

const getDemoAdminIds = () => {
  const configuredIds = Deno.env.get('DEMO_ADMIN_USER_IDS')
  return parseUserIdList(configuredIds ?? Deno.env.get('DEMO_USER_ID'))
}

const isDemoAdmin = (userId: string) => getDemoAdminIds().includes(userId)

const getGoals = async (userId: string): Promise<GoalSettings> =>
  ((await kv.get(`goals:${userId}`)) as GoalSettings | undefined) ?? defaultGoals

const getNotificationSettings = async (userId: string): Promise<NotificationSettings> =>
  ((await kv.get(`notification-settings:${userId}`)) as NotificationSettings | undefined) ??
  defaultNotificationSettings

const getNotifications = async (userId: string): Promise<AppNotification[]> =>
  ((await kv.get(`notifications:${userId}`)) as AppNotification[] | undefined) ?? []

const getFavoritePlantIds = async (userId: string): Promise<string[]> => {
  const saved = await kv.get(`favorite-plants:${userId}`)
  return Array.isArray(saved)
    ? saved.filter((plantId): plantId is string => typeof plantId === 'string')
    : []
}

const addNotification = async (
  userId: string,
  category: AppNotification['category'],
  title: string,
  message: string,
) => {
  const settings = await getNotificationSettings(userId)
  const enabled =
    category === 'focus'
      ? settings.focusRewards
      : category === 'daily'
        ? settings.dailyRewards
        : category === 'shop'
          ? settings.shopUpdates
          : true
  if (!enabled) return
  const previous = await getNotifications(userId)
  const notification: AppNotification = {
    id: crypto.randomUUID(),
    category,
    title,
    message,
    createdAt: new Date().toISOString(),
    read: false,
  }
  await kv.set(`notifications:${userId}`, [notification, ...previous].slice(0, 50))
}

const getFocusHistory = async (userId: string): Promise<DailyFocusSummary[]> => {
  const saved = await kv.get(`focus-history:${userId}`)
  if (!Array.isArray(saved)) return []
  return saved.filter(
    (entry): entry is DailyFocusSummary =>
      typeof entry === 'object' &&
      entry !== null &&
      typeof entry.date === 'string' &&
      typeof entry.minutes === 'number' &&
      Number.isFinite(entry.minutes),
  )
}

const getFocusProgress = async (userId: string): Promise<FocusProgress> => {
  const today = getTodayDateKey()
  const month = today.slice(0, 7)
  const [saved, history] = await Promise.all([
    kv.get(`focus-progress:${userId}`) as Promise<
      { day: string; month: string; dailyMinutes: number; monthlyMinutes: number } | undefined
    >,
    getFocusHistory(userId),
  ])
  const minutesByDate = new Map(history.map((entry) => [entry.date, entry.minutes]))
  const dailyHistory = Array.from({ length: 7 }, (_, index) => {
    const date = shiftDateKey(today, index - 6)
    return { date, minutes: minutesByDate.get(date) ?? 0 }
  })
  return {
    dailyMinutes: saved?.day === today ? saved.dailyMinutes : 0,
    monthlyMinutes: saved?.month === month ? saved.monthlyMinutes : 0,
    weeklyMinutes: dailyHistory.reduce((total, entry) => total + entry.minutes, 0),
    dailyHistory,
  }
}

app.use('*', logger(console.log))
app.use(
  '/*',
  cors({
    origin: '*',
    allowHeaders: ['Content-Type', 'Authorization'],
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    exposeHeaders: ['Content-Length'],
    maxAge: 600,
  }),
)

const adminClient = () =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

const publicClient = () =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!)

const normalizeUsername = (value: unknown) => {
  if (typeof value !== 'string') return null
  const username = value.trim().toLowerCase()
  return /^[a-z0-9._-]{3,24}$/.test(username) ? username : null
}

const getWallet = async (userId: string): Promise<Wallet> => {
  const client = adminClient()
  const { error: insertError } = await client
    .from('focust_wallets')
    .upsert({ user_id: userId, balance: 1280 }, { onConflict: 'user_id', ignoreDuplicates: true })
  if (insertError) throw insertError

  const claimDate = getTodayDateKey()
  const [
    { data: wallet, error: walletError },
    { data: plants, error: plantsError },
    { data: claim, error: claimError },
  ] =
    await Promise.all([
      client.from('focust_wallets').select('balance').eq('user_id', userId).single(),
      client.from('focust_user_plants').select('plant_id').eq('user_id', userId),
      client
        .from('focust_daily_claims')
        .select('claim_date')
        .eq('user_id', userId)
        .eq('claim_date', claimDate)
        .maybeSingle(),
    ])
  if (walletError) throw walletError
  if (plantsError) throw plantsError
  if (claimError) throw claimError
  return {
    balance: wallet.balance as number,
    ownedPlantIds: (plants ?? []).map((plant) => plant.plant_id as string),
    dailyRewardClaimed: Boolean(claim),
  }
}

// Cây mở theo cấp bậc (khớp src/catalog.ts).
const tierPlants: Record<string, string> = {
  desert_cactus: 'Bần nông',
  lucky_bamboo: 'Trung nông',
  river_willow: 'Phú nông',
  zen_bonsai: 'Địa chủ',
  island_coconut: 'Quý tộc',
  pond_lotus: 'Hoàng tộc',
  focust_crown: 'Vua chúa',
}

const canUsePlant = async (userId: string, plantId: string) => {
  const wallet = await getWallet(userId)
  if (wallet.ownedPlantIds.includes(plantId)) return true
  const profile = (await kv.get(`profile:${userId}`)) as Profile | undefined
  const needed = tierPlants[plantId]
  if (needed && profile) {
    const order = tiers.map((tier) => tier.name as string)
    return order.indexOf(tierProgress(profile.focusMinutes).tier) >= order.indexOf(needed)
  }
  return hasVipPlantAccess(profile?.isVip, plantId)
}

const currentUser = async (c: any) => {
  const authorization = c.req.header('Authorization') ?? ''
  const token = authorization.replace(/^Bearer\s+/i, '')
  if (!token) return null
  const { data, error } = await publicClient().auth.getUser(token)
  if (error || !data.user) return null
  return data.user
}

const requireUser = async (c: any) => {
  const user = await currentUser(c)
  if (!user) return { response: c.json({ error: 'Phiên đăng nhập đã hết hạn.' }, 401) }
  let profile = (await kv.get(`profile:${user.id}`)) as Profile | undefined
  // Đăng nhập Google lần đầu: tạo hồ sơ từ thông tin tài khoản Google.
  if (!profile && user.app_metadata?.provider && user.app_metadata.provider !== 'email') {
    const base = (user.email ?? 'ban').split('@')[0].toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 18) || 'ban'
    let username = base.length >= 3 ? base : `${base}user`
    while (await kv.get(`username:${username}`)) username = `${base}${Math.floor(Math.random() * 9000 + 1000)}`
    const name = String(user.user_metadata?.full_name ?? user.user_metadata?.name ?? username).slice(0, 50)
    profile = { id: user.id, email: user.email ?? '', name, username, focusMinutes: 0, streak: 0, isVip: false }
    await kv.mset(
      [`profile:${user.id}`, `username:${username}`, `tasks:${user.id}`, `apps:${user.id}`],
      [profile, { email: user.email, userId: user.id }, starterTasks, []],
    )
  }
  if (!profile) return { response: c.json({ error: 'Không tìm thấy hồ sơ.' }, 404) }
  return { user, profile }
}

const getDemoAccountData = async (userId: string): Promise<DemoAccountData | null> => {
  const profile = (await kv.get(`profile:${userId}`)) as Profile | undefined
  if (!profile) return null
  const [tasks, apps, wallet, goals, notificationSettings, notifications, focusProgress, favoritePlantIds] =
    await Promise.all([
      kv.get(`tasks:${userId}`),
      kv.get(`apps:${userId}`),
      getWallet(userId),
      getGoals(userId),
      getNotificationSettings(userId),
      getNotifications(userId),
      getFocusProgress(userId),
      getFavoritePlantIds(userId),
    ])
  return {
      user: {
        id: profile.id,
        name: profile.name,
        username: profile.username,
        focusMinutes: profile.focusMinutes,
        streak: profile.streak,
        isVip: profile.isVip === true,
        ...(profile.lastFocusDay ? { lastFocusDay: profile.lastFocusDay } : {}),
      },
    tasks: Array.isArray(tasks) ? tasks as StudyTask[] : starterTasks,
    apps: Array.isArray(apps) ? apps as FocusApp[] : [],
    wallet,
    goals,
    notificationSettings,
    notifications,
    focusProgress,
    favoritePlantIds,
  }
}

const tierProgress = (minutes: number) => {
  let currentIndex = 0
  for (let index = tiers.length - 1; index >= 0; index -= 1) {
    if (minutes >= tiers[index].minMinutes) {
      currentIndex = index
      break
    }
  }
  const tier = tiers[Math.max(0, currentIndex)]
  const nextTier = tiers[currentIndex + 1] ?? null
  return {
    tier: tier.name,
    nextTier: nextTier?.name ?? null,
    minutesToNext: nextTier ? Math.max(0, nextTier.minMinutes - minutes) : 0,
    progress: nextTier
      ? Math.round(((minutes - tier.minMinutes) / (nextTier.minMinutes - tier.minMinutes)) * 100)
      : 100,
  }
}

const buildRanking = async (currentProfile?: Profile) => {
  const profiles = (await kv.getByPrefix('profile:')) as Profile[]
  const entries = profiles
    .filter(
      (profile) =>
        typeof profile?.id === 'string' &&
        typeof profile.name === 'string' &&
        typeof profile.username === 'string' &&
        Number.isFinite(profile.focusMinutes),
    )
    .sort((a, b) => b.focusMinutes - a.focusMinutes)
    .map((entry, index) => ({
      id: entry.id,
      name: entry.name,
      username: entry.username,
      focusMinutes: entry.focusMinutes,
      streak: entry.streak,
      rank: index + 1,
      ...tierProgress(entry.focusMinutes),
    }))
  const current = currentProfile ? entries.find((entry) => entry.id === currentProfile.id) : null
  return { top: entries.slice(0, 100), current, tiers }
}

app.get(`${prefix}/health`, (c) => c.json({ status: 'ok' }))

app.post(`${prefix}/auth/signup`, async (c) => {
  const body = await c.req.json()
  const username = normalizeUsername(body.username)
  const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : ''
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  if (
    !username ||
    name.length < 2 ||
    name.length > 50 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    typeof body.password !== 'string' ||
    body.password.length < 8
  ) {
    return c.json({ error: 'Thông tin đăng ký chưa hợp lệ.' }, 400)
  }
  if (await kv.get(`username:${username}`)) {
    return c.json({ error: 'Tên đăng nhập đã được sử dụng.' }, 409)
  }
  const { data, error } = await adminClient().auth.admin.createUser({
    email,
    password: body.password,
    email_confirm: true,
    user_metadata: { name, username },
  })
  if (error || !data.user) return c.json({ error: 'Email đã được sử dụng.' }, 409)
  const profile: Profile = {
    id: data.user.id,
    email,
    name,
    username,
    focusMinutes: 0,
    streak: 0,
    isVip: false,
  }
  await kv.mset(
    [`profile:${profile.id}`, `username:${username}`, `tasks:${profile.id}`, `apps:${profile.id}`],
    [profile, { email, userId: profile.id }, starterTasks, []],
  )
  const login = await publicClient().auth.signInWithPassword({ email, password: body.password })
  if (login.error || !login.data.session)
    return c.json({ error: 'Tài khoản đã tạo nhưng chưa thể đăng nhập.' }, 500)
  return c.json({ user: profile, session: login.data.session })
})

app.post(`${prefix}/auth/login`, async (c) => {
  const body = await c.req.json()
  const username = normalizeUsername(body.username)
  const mapping = username
    ? ((await kv.get(`username:${username}`)) as { email: string; userId: string } | undefined)
    : undefined
  if (!mapping || typeof body.password !== 'string') {
    return c.json({ error: 'Tên đăng nhập hoặc mật khẩu không đúng.' }, 401)
  }
  const { data, error } = await publicClient().auth.signInWithPassword({
    email: mapping.email,
    password: body.password,
  })
  if (error || !data.session)
    return c.json({ error: 'Tên đăng nhập hoặc mật khẩu không đúng.' }, 401)
  const profile = await kv.get(`profile:${data.user.id}`)
  return c.json({ user: profile, session: data.session })
})

app.post(`${prefix}/auth/forgot`, async (c) => {
  const body = await c.req.json()
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    await publicClient().auth.resetPasswordForEmail(email)
  }
  return c.json({ success: true })
})

app.get(`${prefix}/bootstrap`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  let tasks = await kv.get(`tasks:${auth.user.id}`)
  if (!Array.isArray(tasks)) {
    tasks = starterTasks
    await kv.set(`tasks:${auth.user.id}`, tasks)
  }
  const [
    apps,
    ranking,
    wallet,
    goals,
    notificationSettings,
    notifications,
    focusProgress,
    favoritePlantIds,
  ] =
    await Promise.all([
      kv.get(`apps:${auth.user.id}`),
      buildRanking(auth.profile),
      getWallet(auth.user.id),
      getGoals(auth.user.id),
      getNotificationSettings(auth.user.id),
      getNotifications(auth.user.id),
      getFocusProgress(auth.user.id),
      getFavoritePlantIds(auth.user.id),
    ])
  return c.json({
    user: { ...auth.profile, isVip: auth.profile.isVip === true },
    tasks,
    apps: apps ?? [],
    ranking,
    wallet,
    goals,
    notificationSettings,
    notifications,
    focusProgress,
    favoritePlantIds,
    demoMode: isDemoAdmin(auth.user.id),
  })
})

app.get(`${prefix}/demo/accounts`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  if (!isDemoAdmin(auth.user.id))
    return c.json({ error: 'Chức năng này chỉ dành cho quản trị viên demo.' }, 403)

  const accounts = await Promise.all(
    getDemoTargetIds().map(async (id) => {
      const profile = (await kv.get(`profile:${id}`)) as Profile | undefined
      return profile
        ? { id: profile.id, name: profile.name, username: profile.username }
        : null
    }),
  )
  return c.json({ accounts: accounts.filter((account) => account !== null) })
})

app.get(`${prefix}/demo/accounts/:id`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  if (!isDemoAdmin(auth.user.id))
    return c.json({ error: 'Chức năng này chỉ dành cho quản trị viên demo.' }, 403)
  const targetId = c.req.param('id')
  if (!getDemoTargetIds().includes(targetId))
    return c.json({ error: 'Tài khoản này không nằm trong danh sách demo được quản lý.' }, 403)
  const account = await getDemoAccountData(targetId)
  if (!account) return c.json({ error: 'Không tìm thấy tài khoản demo.' }, 404)
  return c.json({ account })
})

app.put(`${prefix}/demo/accounts/:id`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  if (!isDemoAdmin(auth.user.id))
    return c.json({ error: 'Chức năng này chỉ dành cho quản trị viên demo.' }, 403)
  const targetId = c.req.param('id')
  if (!getDemoTargetIds().includes(targetId))
    return c.json({ error: 'Tài khoản này không nằm trong danh sách demo được quản lý.' }, 403)

  const existingProfile = (await kv.get(`profile:${targetId}`)) as Profile | undefined
  if (!existingProfile) return c.json({ error: 'Không tìm thấy tài khoản demo.' }, 404)
  const body = await c.req.json()
  if (typeof body !== 'object' || body === null || Array.isArray(body))
    return c.json({ error: 'Dữ liệu demo không hợp lệ.' }, 400)

  const userInput = body.user
  const name =
    typeof userInput?.name === 'string' ? userInput.name.trim().replace(/\s+/g, ' ') : ''
  const username = normalizeUsername(userInput?.username)
  const focusMinutes = userInput?.focusMinutes
  const streak = userInput?.streak
  if (
    name.length < 2 ||
    name.length > 50 ||
    !username ||
    !Number.isInteger(focusMinutes) ||
    focusMinutes < 0 ||
    focusMinutes > 2_000_000_000 ||
    !Number.isInteger(streak) ||
    streak < 0 ||
    streak > 36500 ||
    typeof userInput?.isVip !== 'boolean'
  ) {
    return c.json({ error: 'Tên, tên đăng nhập hoặc thống kê tài khoản không hợp lệ.' }, 400)
  }

  const goalsInput = body.goals
  const dailyMinutes = goalsInput?.dailyMinutes
  const monthlyHours = goalsInput?.monthlyHours
  if (
    !Number.isInteger(dailyMinutes) ||
    dailyMinutes < 15 ||
    dailyMinutes > 1440 ||
    !Number.isInteger(monthlyHours) ||
    monthlyHours < 1 ||
    monthlyHours > 744
  ) {
    return c.json({ error: 'Mục tiêu học tập không hợp lệ.' }, 400)
  }

  const walletInput = body.wallet
  if (
    !Number.isInteger(walletInput?.balance) ||
    walletInput.balance < 0 ||
    walletInput.balance > 2_000_000_000 ||
    typeof walletInput.dailyRewardClaimed !== 'boolean' ||
    !Array.isArray(walletInput.ownedPlantIds) ||
    walletInput.ownedPlantIds.some(
      (id: unknown) => typeof id !== 'string' || !shopPlants.some((plant) => plant.id === id),
    )
  ) {
    return c.json({ error: 'Ví hoặc danh sách cây đã mua không hợp lệ.' }, 400)
  }
  const ownedPlantIds = [...new Set(walletInput.ownedPlantIds as string[])]

  const notificationSettings = body.notificationSettings
  if (
    typeof notificationSettings?.focusRewards !== 'boolean' ||
    typeof notificationSettings?.dailyRewards !== 'boolean' ||
    typeof notificationSettings?.shopUpdates !== 'boolean'
  ) {
    return c.json({ error: 'Cài đặt thông báo không hợp lệ.' }, 400)
  }

  const dailyHistoryInput = body.focusProgress?.dailyHistory
  if (!Array.isArray(dailyHistoryInput) || dailyHistoryInput.length !== 7)
    return c.json({ error: 'Cần nhập đủ dữ liệu cho 7 ngày gần nhất.' }, 400)
  const today = getTodayDateKey()
  const expectedDates = Array.from({ length: 7 }, (_, index) =>
    shiftDateKey(today, index - 6),
  )
  const dailyHistory: DailyFocusSummary[] = []
  for (const [index, item] of dailyHistoryInput.entries()) {
    if (
      typeof item !== 'object' ||
      item === null ||
      Array.isArray(item) ||
      item.date !== expectedDates[index] ||
      !Number.isInteger(item.minutes) ||
      item.minutes < 0 ||
      item.minutes > 1440
    ) {
      return c.json({ error: 'Ngày hoặc số phút trong lịch sử không hợp lệ.' }, 400)
    }
    dailyHistory.push({ date: item.date, minutes: item.minutes })
  }

  const tasks = body.tasks
  if (
    !Array.isArray(tasks) ||
    tasks.length > 100 ||
    tasks.some(
      (task: any) =>
        !task ||
        typeof task.id !== 'string' ||
        task.id.length < 1 ||
        task.id.length > 100 ||
        typeof task.name !== 'string' ||
        task.name.trim().length < 2 ||
        task.name.trim().length > 50 ||
        !Number.isInteger(task.durationMinutes) ||
        task.durationMinutes < 1 ||
        task.durationMinutes > 1440,
    ) ||
    new Set(tasks.map((task: StudyTask) => task.id)).size !== tasks.length
  ) {
    return c.json({ error: 'Danh sách môn học không hợp lệ.' }, 400)
  }

  const apps = body.apps
  if (
    !Array.isArray(apps) ||
    apps.length > 250 ||
    apps.some(
      (item: any) =>
        !item ||
        typeof item.id !== 'string' ||
        item.id.length < 1 ||
        item.id.length > 180 ||
        typeof item.identifier !== 'string' ||
        item.identifier.length < 1 ||
        item.identifier.length > 180 ||
        typeof item.name !== 'string' ||
        item.name.trim().length < 1 ||
        item.name.trim().length > 80 ||
        !['android', 'ios'].includes(item.platform) ||
        !['red', 'yellow', 'green'].includes(item.group),
    ) ||
    new Set(apps.map((item: FocusApp) => item.id)).size !== apps.length
  ) {
    return c.json({ error: 'Danh sách ứng dụng không hợp lệ.' }, 400)
  }

  const notifications = body.notifications
  if (
    !Array.isArray(notifications) ||
    notifications.length > 50 ||
    notifications.some(
      (item: any) =>
        !item ||
        typeof item.id !== 'string' ||
        item.id.length < 1 ||
        item.id.length > 100 ||
        !['focus', 'daily', 'shop', 'system'].includes(item.category) ||
        typeof item.title !== 'string' ||
        item.title.trim().length < 1 ||
        item.title.length > 120 ||
        typeof item.message !== 'string' ||
        item.message.trim().length < 1 ||
        item.message.length > 500 ||
        typeof item.createdAt !== 'string' ||
        !Number.isFinite(Date.parse(item.createdAt)) ||
        typeof item.read !== 'boolean',
    ) ||
    new Set(notifications.map((item: AppNotification) => item.id)).size !== notifications.length
  ) {
    return c.json({ error: 'Danh sách thông báo không hợp lệ.' }, 400)
  }

  const isVip = userInput.isVip
  const favoritePlantIds = body.favoritePlantIds
  if (
    !Array.isArray(favoritePlantIds) ||
    favoritePlantIds.some(
      (id: unknown) =>
        typeof id !== 'string' ||
        (!ownedPlantIds.includes(id) && !hasVipPlantAccess(isVip, id)),
    )
  ) {
    return c.json({ error: 'Cây yêu thích phải thuộc danh sách cây đã mua.' }, 400)
  }

  const usernameMapping = (await kv.get(`username:${username}`)) as
    | { userId: string; email: string }
    | undefined
  if (usernameMapping && usernameMapping.userId !== targetId)
    return c.json({ error: 'Tên đăng nhập đã được tài khoản khác sử dụng.' }, 409)

  const history = await getFocusHistory(targetId)
  const editedDates = new Set(expectedDates)
  const updatedHistory = [
    ...history.filter((entry) => !editedDates.has(entry.date)),
    ...dailyHistory,
  ]
    .sort((left, right) => left.date.localeCompare(right.date))
    .slice(-365)
  const month = today.slice(0, 7)
  const profile: Profile = {
    ...existingProfile,
    name,
    username,
    focusMinutes,
    streak,
    isVip,
    ...(streak > 0 ? { lastFocusDay: today } : { lastFocusDay: undefined }),
  }
  const focusProgress = {
    day: today,
    month,
    dailyMinutes: dailyHistory.find((entry) => entry.date === today)?.minutes ?? 0,
    monthlyMinutes: updatedHistory
      .filter((entry) => entry.date.startsWith(month))
      .reduce((total, entry) => total + entry.minutes, 0),
  }
  const entries = [
    { key: `profile:${targetId}`, value: profile },
    { key: `tasks:${targetId}`, value: tasks },
    { key: `apps:${targetId}`, value: apps },
    { key: `goals:${targetId}`, value: { dailyMinutes, monthlyHours } },
    { key: `notification-settings:${targetId}`, value: notificationSettings },
    { key: `notifications:${targetId}`, value: notifications },
    { key: `favorite-plants:${targetId}`, value: [...new Set(favoritePlantIds)] },
    { key: `focus-history:${targetId}`, value: updatedHistory },
    { key: `focus-progress:${targetId}`, value: focusProgress },
  ]
  const { error: saveError } = await adminClient().rpc('focust_update_demo_account', {
    p_user_id: targetId,
    p_email: existingProfile.email,
    p_old_username: existingProfile.username,
    p_new_username: username,
    p_entries: entries,
    p_wallet_balance: walletInput.balance,
    p_owned_plant_ids: ownedPlantIds,
    p_daily_reward_claimed: walletInput.dailyRewardClaimed,
    p_claim_date: today,
  })
  if (saveError) {
    console.error('Demo account update failed:', saveError.message)
    return c.json({ error: 'Không thể lưu dữ liệu demo. Hãy kiểm tra migration mới nhất đã được áp dụng.' }, 500)
  }

  const account = await getDemoAccountData(targetId)
  if (!account) return c.json({ error: 'Đã lưu nhưng không thể tải lại tài khoản demo.' }, 500)
  return c.json({ account, ranking: await buildRanking(profile) })
})

app.put(`${prefix}/account/profile`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  const body = await c.req.json()
  const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : ''
  const username = normalizeUsername(body.username)
  if (name.length < 2 || name.length > 50 || !username)
    return c.json({ error: 'Tên hoặc tên đăng nhập không hợp lệ.' }, 400)

  const existing = (await kv.get(`username:${username}`)) as
    | { userId: string; email: string }
    | undefined
  if (existing && existing.userId !== auth.user.id)
    return c.json({ error: 'Tên đăng nhập đã được sử dụng.' }, 409)

  const profile: Profile = { ...auth.profile, name, username }
  await kv.mset(
    [`profile:${auth.user.id}`, `username:${username}`],
    [profile, { email: profile.email, userId: profile.id }],
  )
  if (username !== auth.profile.username) await kv.del(`username:${auth.profile.username}`)
  return c.json({ user: profile })
})

app.put(`${prefix}/account/demo-stats`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  if (!isDemoAdmin(auth.user.id) || !getDemoTargetIds().includes(auth.user.id))
    return c.json({ error: 'Chức năng này chỉ dành cho tài khoản demo được cấu hình.' }, 403)

  const body = await c.req.json()
  if (typeof body !== 'object' || body === null || Array.isArray(body))
    return c.json({ error: 'Dữ liệu demo không hợp lệ.' }, 400)
  const streak = body.streak
  if (typeof streak !== 'number' || !Number.isInteger(streak) || streak < 0 || streak > 36500)
    return c.json({ error: 'Streak phải là số nguyên từ 0 đến 36500.' }, 400)
  if (!Array.isArray(body.dailyHistory) || body.dailyHistory.length !== 7)
    return c.json({ error: 'Cần nhập đủ dữ liệu cho 7 ngày gần nhất.' }, 400)

  const today = getTodayDateKey()
  const expectedDates = Array.from({ length: 7 }, (_, index) =>
    shiftDateKey(today, index - 6),
  )
  const dailyHistory: DailyFocusSummary[] = []
  for (const [index, item] of body.dailyHistory.entries()) {
    if (
      typeof item !== 'object' ||
      item === null ||
      Array.isArray(item) ||
      item.date !== expectedDates[index] ||
      typeof item.minutes !== 'number' ||
      !Number.isInteger(item.minutes) ||
      item.minutes < 0 ||
      item.minutes > 1440
    ) {
      return c.json({ error: 'Ngày hoặc số phút trong lịch sử không hợp lệ.' }, 400)
    }
    dailyHistory.push({ date: item.date, minutes: item.minutes })
  }

  const history = await getFocusHistory(auth.user.id)
  const editedDates = new Set(expectedDates)
  const oldWindowMinutes = history
    .filter((entry) => editedDates.has(entry.date))
    .reduce((total, entry) => total + entry.minutes, 0)
  const newWindowMinutes = dailyHistory.reduce((total, entry) => total + entry.minutes, 0)
  const focusMinutes = auth.profile.focusMinutes + newWindowMinutes - oldWindowMinutes
  if (focusMinutes < 0)
    return c.json({ error: 'Tổng thời gian tập trung không thể nhỏ hơn 0.' }, 400)

  const updatedHistory = [
    ...history.filter((entry) => !editedDates.has(entry.date)),
    ...dailyHistory,
  ]
    .sort((left, right) => left.date.localeCompare(right.date))
    .slice(-365)
  const profile: Profile = {
    ...auth.profile,
    focusMinutes,
    streak,
    ...(streak > 0 ? { lastFocusDay: today } : { lastFocusDay: undefined }),
  }
  const month = today.slice(0, 7)
  const focusProgress = {
    day: today,
    month,
    dailyMinutes: dailyHistory.find((entry) => entry.date === today)?.minutes ?? 0,
    monthlyMinutes: updatedHistory
      .filter((entry) => entry.date.startsWith(month))
      .reduce((total, entry) => total + entry.minutes, 0),
  }
  await kv.mset(
    [
      `profile:${auth.user.id}`,
      `focus-history:${auth.user.id}`,
      `focus-progress:${auth.user.id}`,
    ],
    [profile, updatedHistory, focusProgress],
  )

  return c.json({
    profile,
    ranking: await buildRanking(profile),
    focusProgress: await getFocusProgress(auth.user.id),
  })
})

app.get(`${prefix}/account/goals`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  return c.json({ goals: await getGoals(auth.user.id) })
})

app.put(`${prefix}/account/goals`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  const body = await c.req.json()
  const dailyMinutes = Number(body.dailyMinutes)
  const monthlyHours = Number(body.monthlyHours)
  if (
    !Number.isInteger(dailyMinutes) ||
    dailyMinutes < 15 ||
    dailyMinutes > 1440 ||
    !Number.isInteger(monthlyHours) ||
    monthlyHours < 1 ||
    monthlyHours > 744
  ) {
    return c.json({ error: 'Mục tiêu học tập không hợp lệ.' }, 400)
  }
  const goals = { dailyMinutes, monthlyHours }
  await kv.set(`goals:${auth.user.id}`, goals)
  return c.json({ goals })
})

app.get(`${prefix}/account/notification-settings`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  return c.json({ settings: await getNotificationSettings(auth.user.id) })
})

app.put(`${prefix}/account/notification-settings`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  const body = await c.req.json()
  if (
    typeof body.focusRewards !== 'boolean' ||
    typeof body.dailyRewards !== 'boolean' ||
    typeof body.shopUpdates !== 'boolean'
  ) {
    return c.json({ error: 'Cài đặt thông báo không hợp lệ.' }, 400)
  }
  const settings: NotificationSettings = {
    focusRewards: body.focusRewards,
    dailyRewards: body.dailyRewards,
    shopUpdates: body.shopUpdates,
  }
  await kv.set(`notification-settings:${auth.user.id}`, settings)
  return c.json({ settings })
})

app.put(`${prefix}/garden/favorites`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  const body = await c.req.json()
  const requestedPlantIds: unknown = body?.plantIds
  if (!Array.isArray(requestedPlantIds)) {
    return c.json({ error: 'Danh sách cây yêu thích không hợp lệ.' }, 400)
  }
  const plantIds: string[] = []
  for (const plantId of requestedPlantIds) {
    if (typeof plantId !== 'string')
      return c.json({ error: 'Danh sách cây yêu thích không hợp lệ.' }, 400)
    if (!plantIds.includes(plantId)) plantIds.push(plantId)
  }
  const wallet = await getWallet(auth.user.id)
  if (
    plantIds.some(
      (plantId) =>
        !wallet.ownedPlantIds.includes(plantId) &&
        !hasVipPlantAccess(auth.profile.isVip, plantId),
    )
  ) {
    return c.json({ error: 'Chỉ có thể đánh dấu cây đã sở hữu.' }, 400)
  }
  await kv.set(`favorite-plants:${auth.user.id}`, plantIds)
  return c.json({ favoritePlantIds: plantIds })
})

app.get(`${prefix}/notifications`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  return c.json({ notifications: await getNotifications(auth.user.id) })
})

app.post(`${prefix}/notifications/read-all`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  const notifications = (await getNotifications(auth.user.id)).map((item) => ({
    ...item,
    read: true,
  }))
  await kv.set(`notifications:${auth.user.id}`, notifications)
  return c.json({ notifications })
})

app.put(`${prefix}/notifications/:id/read`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  const id = c.req.param('id')
  const notifications = await getNotifications(auth.user.id)
  const index = notifications.findIndex((item) => item.id === id)
  if (index < 0) return c.json({ error: 'Không tìm thấy thông báo.' }, 404)
  notifications[index] = { ...notifications[index], read: true }
  await kv.set(`notifications:${auth.user.id}`, notifications)
  return c.json({ notifications })
})

app.post(`${prefix}/shop/purchase`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  const body = await c.req.json()
  const plant = shopPlants.find((item) => item.id === body.plantId)
  if (!plant) return c.json({ error: 'Cây không hợp lệ.' }, 400)

  const { data, error } = await adminClient().rpc('focust_purchase_plant', {
    p_user_id: auth.user.id,
    p_plant_id: plant.id,
  })
  if (error) throw error
  if (!data?.ok) {
    if (data?.reason === 'already_owned') return c.json({ error: 'Bạn đã sở hữu cây này.' }, 409)
    if (data?.reason === 'insufficient_funds')
      return c.json({ error: 'Bạn không đủ Xu để mua cây này.' }, 400)
    return c.json({ error: 'Không thể mua cây này.' }, 400)
  }
  await addNotification(
    auth.user.id,
    'shop',
    'Mua cây thành công',
    `${plant.name} đã được thêm vào khu vườn của bạn.`,
  )
  return c.json({ wallet: await getWallet(auth.user.id), plant })
})

app.post(`${prefix}/rewards/daily`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  const { data, error } = await adminClient().rpc('focust_claim_daily_reward', {
    p_user_id: auth.user.id,
  })
  if (error) throw error
  if (!data?.ok) {
    return c.json(
      { error: 'Bạn đã nhận quà hôm nay.', wallet: await getWallet(auth.user.id) },
      409,
    )
  }
  await addNotification(auth.user.id, 'daily', 'Quà điểm danh', 'Bạn vừa nhận 200 Xu điểm danh.')
  return c.json({ wallet: await getWallet(auth.user.id), reward: data.reward })
})

app.post(`${prefix}/tasks`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  const body = await c.req.json()
  const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : ''
  const durationMinutes = Number(body.durationMinutes)
  if (
    name.length < 2 ||
    name.length > 50 ||
    !Number.isInteger(durationMinutes) ||
    durationMinutes < 1 ||
    durationMinutes > 1440
  ) {
    return c.json({ error: 'Môn học hoặc thời lượng không hợp lệ.' }, 400)
  }
  const tasks = ((await kv.get(`tasks:${auth.user.id}`)) ?? []) as StudyTask[]
  const task: StudyTask = { id: crypto.randomUUID(), name, durationMinutes }
  await kv.set(`tasks:${auth.user.id}`, [...tasks, task])
  return c.json({ task })
})

app.put(`${prefix}/tasks/:id`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  const body = await c.req.json()
  const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : ''
  const durationMinutes = Number(body.durationMinutes)
  if (
    name.length < 2 ||
    name.length > 50 ||
    !Number.isInteger(durationMinutes) ||
    durationMinutes < 1 ||
    durationMinutes > 1440
  ) {
    return c.json({ error: 'Môn học hoặc thời lượng không hợp lệ.' }, 400)
  }
  const tasks = ((await kv.get(`tasks:${auth.user.id}`)) ?? []) as StudyTask[]
  const index = tasks.findIndex((task) => task.id === c.req.param('id'))
  if (index < 0) return c.json({ error: 'Không tìm thấy môn học.' }, 404)
  const task = { ...tasks[index], name, durationMinutes }
  tasks[index] = task
  await kv.set(`tasks:${auth.user.id}`, tasks)
  return c.json({ task })
})

app.post(`${prefix}/apps/detected`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  const body = await c.req.json()
  const incoming = Array.isArray(body.apps) ? body.apps.slice(0, 250) : []
  const previous = ((await kv.get(`apps:${auth.user.id}`)) ?? []) as any[]
  const previousGroups = new Map(previous.map((item) => [item.identifier, item.group]))
  const apps = incoming
    .filter((item: any) => typeof item?.identifier === 'string' && typeof item?.name === 'string')
    .map((item: any) => ({
      id: item.identifier.slice(0, 180),
      identifier: item.identifier.slice(0, 180),
      name: item.name.trim().slice(0, 80),
      platform: item.platform === 'ios' ? 'ios' : 'android',
      group: (previousGroups.get(item.identifier) ?? 'green') as Group,
    }))
  await kv.set(`apps:${auth.user.id}`, apps)
  return c.json({ apps })
})

app.put(`${prefix}/apps/:id/group`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  const body = await c.req.json()
  if (!['red', 'yellow', 'green'].includes(body.group))
    return c.json({ error: 'Nhóm không hợp lệ.' }, 400)
  const apps = ((await kv.get(`apps:${auth.user.id}`)) ?? []) as any[]
  const index = apps.findIndex((item) => item.id === c.req.param('id'))
  if (index < 0) return c.json({ error: 'Không tìm thấy ứng dụng.' }, 404)
  apps[index] = { ...apps[index], group: body.group }
  await kv.set(`apps:${auth.user.id}`, apps)
  return c.json({ app: apps[index] })
})

app.post(`${prefix}/focus-sessions`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  const body = await c.req.json()
  const requestedMinutes = Number(body.minutes)
  if (!Number.isInteger(requestedMinutes) || requestedMinutes < 1 || requestedMinutes > 1440)
    return c.json({ error: 'Thời lượng không hợp lệ.' }, 400)
  const minutes = requestedMinutes
  const taskId = typeof body.taskId === 'string' ? body.taskId : ''
  const tasks = ((await kv.get(`tasks:${auth.user.id}`)) ?? []) as StudyTask[]
  const task = tasks.find((item) => item.id === taskId)
  if (!task) return c.json({ error: 'Vui lòng chọn môn học đã lưu.' }, 400)
  if (body.plantId != null && typeof body.plantId !== 'string')
    return c.json({ error: 'Cây đã chọn không hợp lệ.' }, 400)
  const plantId = typeof body.plantId === 'string' ? body.plantId : null
  if (plantId && !(await canUsePlant(auth.user.id, plantId)))
    return c.json({ error: 'Cây đã chọn không thuộc khu vườn của bạn.' }, 400)
  const gardenId = typeof body.gardenId === 'string' ? body.gardenId : null

  const today = getTodayDateKey()
  const { streak, freezes } = await nextStreak(auth.user.id, auth.profile, today)
  const totalFocusMinutes = auth.profile.focusMinutes + minutes
  const profile: Profile = {
    ...auth.profile,
    focusMinutes: totalFocusMinutes,
    streak,
    freezes,
    lastFocusDay: today,
  }
  await kv.set(`profile:${profile.id}`, profile)
  const sessions = await getSessions(auth.user.id)
  const session: rules.SessionRecord = {
    id: crypto.randomUUID(),
    taskId: task.id,
    taskName: task.name,
    plantId,
    minutes,
    completedAt: new Date().toISOString(),
    status: 'done',
    gardenId,
  }
  await kv.set(`focus-sessions:${auth.user.id}`, [...sessions, session].slice(-1000))
  const day = today
  const month = day.slice(0, 7)
  const previousProgress = (await kv.get(`focus-progress:${auth.user.id}`)) as
    | { day: string; month: string; dailyMinutes: number; monthlyMinutes: number }
    | undefined
  await kv.set(`focus-progress:${auth.user.id}`, {
    day,
    month,
    dailyMinutes: (previousProgress?.day === day ? previousProgress.dailyMinutes : 0) + minutes,
    monthlyMinutes:
      (previousProgress?.month === month ? previousProgress.monthlyMinutes : 0) + minutes,
  })
  const previousHistory = await getFocusHistory(auth.user.id)
  const todayMinutes =
    (previousHistory.find((entry) => entry.date === day)?.minutes ?? 0) + minutes
  const focusHistory = [
    ...previousHistory.filter((entry) => entry.date !== day),
    { date: day, minutes: todayMinutes },
  ]
    .sort((left, right) => left.date.localeCompare(right.date))
    .slice(-365)
  await kv.set(`focus-history:${auth.user.id}`, focusHistory)
  const baseCoins =
    (Math.floor(totalFocusMinutes / 25) - Math.floor(auth.profile.focusMinutes / 25)) * 10
  const multiplier = rules.coinMultiplier(streak)
  // Hộp quà: cứ mỗi 5 phiên hoàn thành được thêm 50–150 Xu.
  const doneCount = sessions.filter((item) => item.status !== 'failed').length + 1
  const gift = doneCount % 5 === 0 ? 50 + Math.floor(Math.random() * 11) * 10 : 0
  const coinsAdded = Math.min(600, Math.round(baseCoins * multiplier) + gift)
  const { error: rewardError } = await adminClient().rpc('focust_add_focus_coins', {
    p_user_id: auth.user.id,
    p_amount: coinsAdded,
  })
  if (rewardError) throw rewardError
  // Cây hiếm: phiên từ 90 phút có 15% cơ hội nhận một cây VIP chưa có.
  let rarePlant: string | null = null
  if (minutes >= 90 && Math.random() < 0.15) {
    const owned = (await getWallet(auth.user.id)).ownedPlantIds
    const candidates = vipPlantIds.filter((id) => !owned.includes(id))
    if (candidates.length) {
      rarePlant = candidates[Math.floor(Math.random() * candidates.length)]
      await adminClient().from('focust_user_plants').insert({ user_id: auth.user.id, plant_id: rarePlant })
    }
  }
  await addNotification(
    auth.user.id,
    'focus',
    'Hoàn thành phiên tập trung',
    `${task.name}: ${minutes} phút. ${coinsAdded > 0 ? `Bạn đã nhận thêm ${coinsAdded} Xu. ` : ''}Chuỗi hiện tại: ${streak} ngày.`,
  )
  const focusProgress = await getFocusProgress(auth.user.id)
  const garden = gardenId
    ? await social.plantInGarden(kv, auth.user.id, gardenId, plantId, minutes)
    : null
  const previousTier = tierProgress(auth.profile.focusMinutes).tier
  const newTier = tierProgress(totalFocusMinutes).tier
  if (newTier !== previousTier)
    await social.addPost(kv, auth.user.id, { kind: 'tier', text: `Đã lên cấp ${newTier}!` })

  return c.json({
    session,
    multiplier,
    gift,
    rarePlant,
    newTier: newTier !== previousTier ? newTier : null,
    garden: garden ? { id: garden.id, name: garden.name } : null,
    profile,
    ranking: await buildRanking(profile),
    wallet: await getWallet(auth.user.id),
    coinsAdded,
    focusProgress,
  })
})

const getSessions = async (userId: string): Promise<rules.SessionRecord[]> => {
  const saved = await kv.get(`focus-sessions:${userId}`)
  return Array.isArray(saved) ? (saved as rules.SessionRecord[]) : []
}

const getUserData = async (userId: string): Promise<Record<string, unknown>> => {
  const saved = await kv.get(`user-data:${userId}`)
  return saved && typeof saved === 'object' ? (saved as Record<string, unknown>) : {}
}

// Chuỗi ngày: ngày nghỉ đã đánh dấu không làm mất chuỗi; ngày lỡ khác thì dùng thẻ đóng băng nếu còn.
const nextStreak = async (userId: string, profile: Profile, today: string) => {
  const freezes = profile.freezes ?? 0
  if (profile.lastFocusDay === today) return { streak: profile.streak, freezes }
  if (!profile.lastFocusDay) return { streak: 1, freezes }
  const restDays = (await getUserData(userId)).restDays
  const rest = new Set(Array.isArray(restDays) ? restDays.filter((d) => typeof d === 'string') : [])
  let missed = 0
  for (let day = shiftDateKey(profile.lastFocusDay, 1); day < today; day = shiftDateKey(day, 1)) {
    if (!rest.has(day)) missed += 1
    if (missed > 30) break
  }
  if (missed === 0) return { streak: profile.streak + 1, freezes }
  if (missed <= freezes) return { streak: profile.streak + 1, freezes: freezes - missed }
  return { streak: 1, freezes }
}

const getClaims = async (userId: string) =>
  ((await kv.get(`claims:${userId}`)) as { badges: string[]; quests: Record<string, string[]>; weekly: string[] } | undefined) ?? {
    badges: [],
    quests: {},
    weekly: [],
  }

const addCoins = async (userId: string, amount: number) => {
  const { error } = await adminClient().rpc('focust_add_focus_coins', { p_user_id: userId, p_amount: amount })
  if (error) throw error
}

const spendCoins = async (userId: string, amount: number) => {
  const { data, error } = await adminClient().rpc('focust_spend_coins', { p_user_id: userId, p_amount: amount })
  if (error) throw error
  return data?.ok === true
}

app.get(`${prefix}/history`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  const [sessions, claims] = await Promise.all([getSessions(auth.user.id), getClaims(auth.user.id)])
  return c.json({ sessions, claims, freezes: auth.profile.freezes ?? 0 })
})

app.post(`${prefix}/focus-sessions/failed`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  const body = await c.req.json()
  const minutes = Number(body.minutes)
  if (!Number.isInteger(minutes) || minutes < 0 || minutes > 1440) return c.json({ error: 'Thời lượng không hợp lệ.' }, 400)
  const tasks = ((await kv.get(`tasks:${auth.user.id}`)) ?? []) as StudyTask[]
  const task = tasks.find((item) => item.id === body.taskId)
  const session: rules.SessionRecord = {
    id: crypto.randomUUID(),
    taskId: task?.id ?? '',
    taskName: task?.name ?? 'Không rõ',
    plantId: typeof body.plantId === 'string' ? body.plantId.slice(0, 40) : null,
    minutes,
    completedAt: new Date().toISOString(),
    status: 'failed',
    reason: typeof body.reason === 'string' ? body.reason.slice(0, 80) : undefined,
  }
  await kv.set(`focus-sessions:${auth.user.id}`, [...(await getSessions(auth.user.id)), session].slice(-1000))
  return c.json({ session })
})

app.put(`${prefix}/focus-sessions/:id`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  const body = await c.req.json()
  const sessions = await getSessions(auth.user.id)
  const index = sessions.findIndex((item) => item.id === c.req.param('id'))
  if (index < 0) return c.json({ error: 'Không tìm thấy phiên học.' }, 404)
  const rating = Number(body.rating)
  sessions[index] = {
    ...sessions[index],
    ...(typeof body.note === 'string' ? { note: body.note.trim().slice(0, 500) } : {}),
    ...(typeof body.tag === 'string' ? { tag: body.tag.trim().slice(0, 30) } : {}),
    ...(Number.isInteger(rating) && rating >= 1 && rating <= 5 ? { rating } : {}),
  }
  await kv.set(`focus-sessions:${auth.user.id}`, sessions)
  return c.json({ session: sessions[index] })
})

app.post(`${prefix}/claims/:kind`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  const kind = c.req.param('kind')
  const { id } = await c.req.json()
  const [sessions, claims] = await Promise.all([getSessions(auth.user.id), getClaims(auth.user.id)])
  const today = getTodayDateKey()
  let reward = 0
  if (kind === 'badge') {
    const badge = rules.badges.find((item) => item.id === id)
    if (!badge) return c.json({ error: 'Huy hiệu không tồn tại.' }, 400)
    if (claims.badges.includes(badge.id)) return c.json({ error: 'Bạn đã nhận huy hiệu này.' }, 409)
    const [value, target] = badge.progress(rules.computeStats(sessions, auth.profile.streak))
    if (value < target) return c.json({ error: 'Chưa đạt điều kiện.' }, 400)
    claims.badges.push(badge.id)
    reward = badge.reward
  } else if (kind === 'quest') {
    const quest = rules.dailyQuests(today).find((item) => item.id === id)
    if (!quest) return c.json({ error: 'Nhiệm vụ không thuộc hôm nay.' }, 400)
    const claimed = claims.quests[today] ?? []
    if (claimed.includes(quest.id)) return c.json({ error: 'Bạn đã nhận thưởng nhiệm vụ này.' }, 409)
    const [value, target] = quest.progress(sessions.filter((item) => rules.vnDate(item.completedAt) === today))
    if (value < target) return c.json({ error: 'Chưa hoàn thành nhiệm vụ.' }, 400)
    claims.quests = { [today]: [...claimed, quest.id] }
    reward = quest.reward
  } else if (kind === 'weekly') {
    const week = rules.weekKey(today)
    if (claims.weekly.includes(week)) return c.json({ error: 'Bạn đã nhận thưởng tuần này.' }, 409)
    const [value, target] = rules.weeklyChallenge.progress(sessions.filter((item) => rules.weekKey(rules.vnDate(item.completedAt)) === week))
    if (value < target) return c.json({ error: 'Chưa hoàn thành thử thách tuần.' }, 400)
    claims.weekly = [...claims.weekly, week].slice(-20)
    reward = rules.weeklyChallenge.reward
  } else return c.json({ error: 'Loại phần thưởng không hợp lệ.' }, 400)
  await addCoins(auth.user.id, reward)
  await kv.set(`claims:${auth.user.id}`, claims)
  return c.json({ claims, reward, wallet: await getWallet(auth.user.id) })
})

app.post(`${prefix}/streak/freeze`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  const freezes = auth.profile.freezes ?? 0
  if (freezes >= 3) return c.json({ error: 'Bạn chỉ giữ được tối đa 3 thẻ đóng băng.' }, 400)
  if (!(await spendCoins(auth.user.id, 300))) return c.json({ error: 'Bạn không đủ 300 Xu.' }, 400)
  const profile = { ...auth.profile, freezes: freezes + 1 }
  await kv.set(`profile:${auth.user.id}`, profile)
  return c.json({ profile, wallet: await getWallet(auth.user.id) })
})

app.post(`${prefix}/wallet/spend`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  const { amount } = await c.req.json()
  if (!Number.isInteger(amount) || amount < 1 || amount > 100000) return c.json({ error: 'Số Xu không hợp lệ.' }, 400)
  if (!(await spendCoins(auth.user.id, amount))) return c.json({ error: 'Bạn không đủ Xu.' }, 400)
  return c.json({ wallet: await getWallet(auth.user.id) })
})

app.get(`${prefix}/user-data`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  return c.json({ data: await getUserData(auth.user.id) })
})

app.put(`${prefix}/user-data`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  const text = await c.req.text()
  if (text.length > 200_000) return c.json({ error: 'Dữ liệu kế hoạch quá lớn.' }, 413)
  const body = JSON.parse(text)
  if (!body?.data || typeof body.data !== 'object' || Array.isArray(body.data))
    return c.json({ error: 'Dữ liệu kế hoạch không hợp lệ.' }, 400)
  await kv.set(`user-data:${auth.user.id}`, body.data)
  return c.json({ ok: true })
})

app.delete(`${prefix}/account`, async (c) => {
  const auth = await requireUser(c)
  if ('response' in auth) return auth.response
  const { confirm } = await c.req.json()
  if (confirm !== auth.profile.username) return c.json({ error: 'Nhập đúng tên đăng nhập để xác nhận.' }, 400)
  const id = auth.user.id
  const friendState = await social.getFriendState(kv, id)
  for (const other of [...friendState.friends, ...friendState.incoming, ...friendState.outgoing])
    await social.removeFriend(kv, id, other)
  for (const garden of await social.getGardens(kv, id)) await social.leaveGarden(kv, id, garden.id)
  await kv.mdel(
    ['profile', 'tasks', 'apps', 'goals', 'notification-settings', 'notifications', 'focus-progress', 'focus-history', 'focus-sessions', 'favorite-plants', 'friends', 'feed', 'garden-rooms', 'user-data', 'claims', 'challenges'].map((key) => `${key}:${id}`).concat(`username:${auth.profile.username}`),
  )
  const { error } = await adminClient().auth.admin.deleteUser(id)
  if (error) throw error
  return c.json({ ok: true })
})

app.get(`${prefix}/ranking`, async (c) => {
  const user = await currentUser(c)
  const profile = user
    ? ((await kv.get(`profile:${user.id}`)) as Profile | undefined)
    : undefined
  return c.json(await buildRanking(profile))
})

const publicUser = (profile: social.SocialProfile, weeklyMinutes = 0) => ({
  id: profile.id,
  name: profile.name,
  username: profile.username,
  focusMinutes: profile.focusMinutes,
  streak: profile.streak,
  tier: tierProgress(profile.focusMinutes).tier,
  weeklyMinutes,
})

// Phút học trong khoảng ngày [from, to] của nhiều người, đọc từ lịch sử theo ngày.
const minutesBetween = async (ids: string[], from: string, to: string) => {
  const result = new Map<string, number>()
  await Promise.all(
    ids.map(async (id) => {
      const history = await getFocusHistory(id)
      result.set(id, history.filter((entry) => entry.date >= from && entry.date <= to).reduce((sum, entry) => sum + entry.minutes, 0))
    }),
  )
  return result
}

const socialRoute = (handler: (c: any, auth: { user: { id: string }; profile: Profile }) => Promise<Response>) =>
  async (c: any) => {
    const auth = await requireUser(c)
    if ('response' in auth) return auth.response
    try {
      return await handler(c, auth)
    } catch (error) {
      if (error instanceof social.SocialError) return c.json({ error: error.message }, error.status)
      throw error
    }
  }

const buildSocial = async (userId: string) => {
  const [state, feed, gardens] = await Promise.all([
    social.getFriendState(kv, userId),
    social.getFeed(kv, userId),
    social.getGardens(kv, userId),
  ])
  const ids = [
    ...new Set([
      userId,
      ...state.friends,
      ...state.incoming,
      ...state.outgoing,
      ...gardens.flatMap((garden) => garden.memberIds),
    ]),
  ]
  const today = getTodayDateKey()
  const challenges = (await social.getChallenges(kv, userId)).filter((item) => item.end >= shiftDateKey(today, -7))
  const profiles = await social.getProfiles(kv, ids)
  const weekly = await minutesBetween([userId, ...state.friends], shiftDateKey(today, -6), today)
  const users = (list: string[]) =>
    list.flatMap((id) => (profiles.has(id) ? [publicUser(profiles.get(id)!, weekly.get(id) ?? 0)] : []))
  const challengeViews = await Promise.all(
    challenges.map(async (item) => {
      const scores = await minutesBetween([item.fromId, item.toId], item.start, item.end)
      return { ...item, scores: Object.fromEntries(scores), finished: item.end < today }
    }),
  )
  return {
    friends: users(state.friends),
    incoming: users(state.incoming),
    outgoing: users(state.outgoing),
    users: users(ids),
    feed,
    gardens,
    challenges: challengeViews,
  }
}

app.get(`${prefix}/social`, socialRoute(async (c, auth) => c.json(await buildSocial(auth.user.id))))

app.get(
  `${prefix}/users/search`,
  socialRoute(async (c, auth) => {
    const query = (c.req.query('q') ?? '').trim().toLowerCase().replace(/^@/, '')
    if (query.length < 2) return c.json({ users: [] })
    const [profiles, state] = await Promise.all([
      kv.getByPrefix('profile:') as Promise<Profile[]>,
      social.getFriendState(kv, auth.user.id),
    ])
    const users = profiles
      .filter(
        (profile) =>
          typeof profile?.id === 'string' &&
          profile.id !== auth.user.id &&
          (profile.username?.toLowerCase().includes(query) ||
            profile.name?.toLowerCase().includes(query)),
      )
      .slice(0, 20)
      .map((profile) => ({ ...publicUser(profile), relation: social.relationOf(state, profile.id) }))
    return c.json({ users })
  }),
)

app.post(
  `${prefix}/friends/request`,
  socialRoute(async (c, auth) => {
    const { userId } = await c.req.json()
    if (typeof userId !== 'string') return c.json({ error: 'Người dùng không hợp lệ.' }, 400)
    const result = await social.requestFriend(kv, auth.user.id, userId)
    await addNotification(
      userId,
      'system',
      result === 'accepted' ? 'Đã thành bạn bè' : 'Lời mời kết bạn',
      result === 'accepted'
        ? `${auth.profile.name} đã chấp nhận kết bạn.`
        : `${auth.profile.name} (@${auth.profile.username}) muốn kết bạn với bạn.`,
    )
    return c.json({ result, social: await buildSocial(auth.user.id) })
  }),
)

app.post(
  `${prefix}/friends/accept`,
  socialRoute(async (c, auth) => {
    const { userId } = await c.req.json()
    if (typeof userId !== 'string') return c.json({ error: 'Người dùng không hợp lệ.' }, 400)
    await social.acceptFriend(kv, auth.user.id, userId)
    await addNotification(userId, 'system', 'Đã thành bạn bè', `${auth.profile.name} đã chấp nhận kết bạn.`)
    return c.json({ social: await buildSocial(auth.user.id) })
  }),
)

app.post(
  `${prefix}/friends/remove`,
  socialRoute(async (c, auth) => {
    const { userId } = await c.req.json()
    if (typeof userId !== 'string') return c.json({ error: 'Người dùng không hợp lệ.' }, 400)
    await social.removeFriend(kv, auth.user.id, userId)
    return c.json({ social: await buildSocial(auth.user.id) })
  }),
)

app.post(
  `${prefix}/feed`,
  socialRoute(async (c, auth) => {
    const body = await c.req.json()
    const text = social.cleanPostText(body.text)
    if (body.shareLastSession === true) {
      const sessions = await kv.get(`focus-sessions:${auth.user.id}`)
      const last = Array.isArray(sessions) ? sessions[sessions.length - 1] : null
      if (!last) return c.json({ error: 'Bạn chưa có phiên học nào để chia sẻ.' }, 400)
      await social.addPost(kv, auth.user.id, {
        kind: 'session',
        text,
        minutes: last.minutes,
        plantId: last.plantId ?? null,
        taskName: last.taskName,
      })
    } else {
      if (!text) return c.json({ error: 'Hãy viết vài chữ trước khi chia sẻ.' }, 400)
      await social.addPost(kv, auth.user.id, { kind: 'post', text })
    }
    return c.json({ social: await buildSocial(auth.user.id) })
  }),
)

app.post(
  `${prefix}/feed/:authorId/:postId/like`,
  socialRoute(async (c, auth) => {
    await social.toggleLike(kv, auth.user.id, c.req.param('authorId'), c.req.param('postId'))
    return c.json({ social: await buildSocial(auth.user.id) })
  }),
)

app.delete(
  `${prefix}/feed/:postId`,
  socialRoute(async (c, auth) => {
    await social.deletePost(kv, auth.user.id, c.req.param('postId'))
    return c.json({ social: await buildSocial(auth.user.id) })
  }),
)

app.post(
  `${prefix}/gardens`,
  socialRoute(async (c, auth) => {
    const body = await c.req.json()
    const garden = await social.createGarden(kv, auth.user.id, body.name, body.memberIds ?? [])
    for (const memberId of garden.memberIds.filter((id) => id !== auth.user.id))
      await addNotification(memberId, 'system', 'Vườn chung mới', `${auth.profile.name} đã mời bạn vào vườn "${garden.name}".`)
    return c.json({ garden, social: await buildSocial(auth.user.id) })
  }),
)

app.post(
  `${prefix}/gardens/:id/invite`,
  socialRoute(async (c, auth) => {
    const { userId } = await c.req.json()
    if (typeof userId !== 'string') return c.json({ error: 'Người dùng không hợp lệ.' }, 400)
    const garden = await social.inviteToGarden(kv, auth.user.id, c.req.param('id'), userId)
    await addNotification(userId, 'system', 'Vườn chung mới', `${auth.profile.name} đã mời bạn vào vườn "${garden.name}".`)
    return c.json({ social: await buildSocial(auth.user.id) })
  }),
)

app.post(
  `${prefix}/gardens/:id/leave`,
  socialRoute(async (c, auth) => {
    await social.leaveGarden(kv, auth.user.id, c.req.param('id'))
    return c.json({ social: await buildSocial(auth.user.id) })
  }),
)

app.post(
  `${prefix}/friends/:id/nudge`,
  socialRoute(async (c, auth) => {
    const friendId = c.req.param('id')
    const { friends } = await social.getFriendState(kv, auth.user.id)
    if (!friends.includes(friendId)) return c.json({ error: 'Chỉ nhắc được bạn bè.' }, 403)
    const key = `nudge:${auth.user.id}:${friendId}`
    if ((await kv.get(key)) === getTodayDateKey()) return c.json({ error: 'Hôm nay bạn đã nhắc người này rồi.' }, 429)
    await kv.set(key, getTodayDateKey())
    await addNotification(friendId, 'system', 'Bạn bè nhắc bạn đi học', `${auth.profile.name} đang chờ bạn vào trồng cây cùng đấy!`)
    return c.json({ ok: true })
  }),
)

app.post(
  `${prefix}/friends/:id/cheer`,
  socialRoute(async (c, auth) => {
    const friendId = c.req.param('id')
    const { friends } = await social.getFriendState(kv, auth.user.id)
    if (!friends.includes(friendId)) return c.json({ error: 'Chỉ cổ vũ được bạn bè.' }, 403)
    await addNotification(friendId, 'system', 'Có người cổ vũ bạn', `${auth.profile.name} gửi bạn một tràng pháo tay 👏`)
    return c.json({ ok: true })
  }),
)

app.post(
  `${prefix}/challenges`,
  socialRoute(async (c, auth) => {
    const { friendId } = await c.req.json()
    if (typeof friendId !== 'string') return c.json({ error: 'Người dùng không hợp lệ.' }, 400)
    const today = getTodayDateKey()
    await social.createChallenge(kv, auth.user.id, friendId, today, shiftDateKey(today, 6))
    await addNotification(friendId, 'system', 'Lời thách đấu 7 ngày', `${auth.profile.name} thách bạn xem ai học nhiều hơn trong 7 ngày tới!`)
    return c.json({ social: await buildSocial(auth.user.id) })
  }),
)

app.post(
  `${prefix}/gardens/join`,
  socialRoute(async (c, auth) => {
    const { code } = await c.req.json()
    await social.joinGardenByCode(kv, auth.user.id, code)
    return c.json({ social: await buildSocial(auth.user.id) })
  }),
)

app.get(
  `${prefix}/users/:id/profile`,
  socialRoute(async (c, auth) => {
    const id = c.req.param('id')
    const profile = (await kv.get(`profile:${id}`)) as Profile | undefined
    if (!profile) return c.json({ error: 'Không tìm thấy người dùng.' }, 404)
    const [sessions, claims, state] = await Promise.all([getSessions(id), getClaims(id), social.getFriendState(kv, auth.user.id)])
    const done = sessions.filter((item) => item.status !== 'failed')
    const today = getTodayDateKey()
    const weekly = await minutesBetween([id], shiftDateKey(today, -6), today)
    return c.json({
      user: publicUser(profile, weekly.get(id) ?? 0),
      relation: id === auth.user.id ? 'self' : social.relationOf(state, id),
      badges: claims.badges,
      treeCount: done.length,
      recentTrees: done.slice(-30).map((item) => ({ id: item.id, plantId: item.plantId, minutes: item.minutes, completedAt: item.completedAt })),
    })
  }),
)

Deno.serve(app.fetch)
