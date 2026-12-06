'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from 'react'
import {
  detectInstalledApps,
  getAppMonitoringPermissions,
  openAppNotificationSettings,
  openUsageAccessSettings,
  startFocusAppMonitoring,
  stopFocusAppMonitoring,
  consumeRedAppResetRequest,
  HOLO_DONE,
  HOLO_IDLE,
  HOLO_PAUSED,
  listenForUsbDeviceChanges,
  scanUsbDevices,
} from './installed-apps'
import {
  createStudyTask,
  claimDailyReward,
  getBootstrap,
  getNotifications,
  hasSupabaseSession,
  loginAppUser,
  logoutAppUser,
  purchasePlant,
  recordFocusSession,
  sharePost,
  requestPasswordReset,
  signupAppUser,
  syncDetectedApps,
  markAllNotificationsRead,
  markNotificationRead,
  updateFocusAppGroup,
  updateAccountProfile,
  updateFavoritePlants,
  updateGoalSettings,
  updateNotificationSettings,
  updateStudyTask,
  type AppUserView,
  type AppNotificationView,
  type FocusAppView as FocusApp,
  type FocusProgressView,
  type DemoAccountView,
  type GoalSettingsView,
  type NotificationSettingsView,
  type RankingView,
  type StudyTaskView as StudyTask,
  type WalletView,
} from './supabase-api'
import { supabase } from './supabaseClient'
import DemoAdminPanel from './DemoAdminPanel'
import { PlantSvg } from './plants'
import Social, { type ActiveGarden } from './Social'

type Page = 'home' | 'ranking' | 'social' | 'garden' | 'shop' | 'account'
type AuthPage = 'login' | 'signup' | 'forgot'
type AccountSection = 'profile' | 'goals' | 'devices' | 'notifications' | 'demo'
type NotificationContextValue = { unreadCount: number; streak: number; onOpen: () => void }
const NotificationContext = createContext<NotificationContextValue | null>(null)
const normalizeFocusProgress = (
  progress?: Partial<FocusProgressView> | null,
): FocusProgressView => ({
  dailyMinutes: progress?.dailyMinutes ?? 0,
  monthlyMinutes: progress?.monthlyMinutes ?? 0,
  weeklyMinutes: progress?.weeklyMinutes ?? 0,
  dailyHistory: progress?.dailyHistory ?? [],
})
type IconName =
  | 'home'
  | 'leaf'
  | 'store'
  | 'user'
  | 'bell'
  | 'flame'
  | 'star'
  | 'plus'
  | 'chevron'
  | 'clock'
  | 'target'
  | 'coin'
  | 'lock'
  | 'logout'
  | 'mail'
  | 'eye'
  | 'arrow'
  | 'shield'
  | 'check'
  | 'x'
  | 'trophy'
  | 'scan'
  | 'users'

const icons: Record<IconName, ReactNode> = {
  users: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 19c.6-3.3 3-5 6-5s5.4 1.7 6 5" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M16.5 14c2.3.1 4 1.5 4.5 4" />
    </>
  ),
  home: (
    <>
      <path d="m3 11 9-8 9 8" />
      <path d="M5 10v10h14V10M9 20v-6h6v6" />
    </>
  ),
  leaf: (
    <>
      <path d="M20 4C11 4 5 9 5 16c0 2 1 4 3 5" />
      <path d="M4 20c4-7 9-10 16-16M13 14c2 0 4 1 5 2" />
    </>
  ),
  store: (
    <>
      <path d="M4 9h16l-1-5H5L4 9Z" />
      <path d="M5 9v11h14V9M9 20v-6h6v6" />
      <path d="M4 9c0 2 3 3 4 0 0 2 3 3 4 0 0 2 3 3 4 0 0 2 3 3 4 0" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c.6-5 3.2-7 8-7s7.4 2 8 7" />
    </>
  ),
  bell: (
    <>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
    </>
  ),
  flame: (
    <path d="M13 22c4-1 7-4 7-9 0-3-2-7-5-9 0 3-2 5-3 6 0-3-2-6-4-7 0 4-4 7-4 12 0 4 3 7 7 7-2-1-3-3-2-5 1 1 2 1 3 1-1-3 1-5 2-7 1 3 4 5 3 11Z" />
  ),
  star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  chevron: <path d="m9 18 6-6-6-6" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v6l4 2" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1" />
    </>
  ),
  coin: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M14.5 8.5c-.6-.7-1.5-1-2.5-1-1.4 0-2.5.8-2.5 2 0 3 5 1 5 4 0 1.1-1 2-2.5 2-1.1 0-2.1-.4-2.8-1.2M12 5.5v13" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10" width="14" height="11" rx="3" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </>
  ),
  logout: (
    <>
      <path d="M10 4H5v16h5M14 8l4 4-4 4M8 12h10" />
    </>
  ),
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="m4 7 8 6 8-6" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s3-6 10-6 10 6 10 6-3 6-10 6S2 12 2 12Z" />
      <circle cx="12" cy="12" r="2.5" />
    </>
  ),
  arrow: (
    <>
      <path d="m15 18-6-6 6-6" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3 4 6v6c0 5 3 8 8 10 5-2 8-5 8-10V6l-8-3Z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  check: <path d="m5 12 4 4L19 6" />,
  x: <path d="m6 6 12 12M18 6 6 18" />,
  trophy: (
    <>
      <path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" />
      <path d="M8 6H4v2a4 4 0 0 0 4 4M16 6h4v2a4 4 0 0 1-4 4M12 13v4M8 21h8M9 17h6" />
    </>
  ),
  scan: (
    <>
      <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" />
      <rect x="8" y="8" width="8" height="8" rx="2" />
    </>
  ),
}

function Icon({
  name,
  size = 20,
  className = '',
}: {
  name: IconName
  size?: number
  className?: string
}) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {icons[name]}
    </svg>
  )
}

function Tree({
  variant = 0,
  size = 80,
  muted = false,
}: {
  variant?: number
  size?: number
  muted?: boolean
}) {
  const [dark, light, accent] = treePalettes[variant % treePalettes.length]
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={muted ? 'grayscale opacity-45' : ''}
      aria-hidden="true"
    >
      <ellipse cx="50" cy="91" rx="28" ry="5" fill="#113d2c" opacity=".1" />
      <path d="M48 82V44h5v38" fill="#815c3e" />
      <path
        d="M51 56c-6-8-14-9-20-11M51 63c7-8 14-8 20-10"
        stroke="#815c3e"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="50" cy="35" r="22" fill={dark} />
      <circle cx="33" cy="44" r="14" fill={light} />
      <circle cx="68" cy="45" r="16" fill={light} />
      <circle cx="63" cy="25" r="13" fill={accent} opacity=".9" />
      <circle cx="43" cy="22" r="12" fill={dark} />
      <circle cx="38" cy="42" r="2" fill="#fff" opacity=".55" />
      <circle cx="65" cy="41" r="2.5" fill="#fff" opacity=".5" />
    </svg>
  )
}

const treePalettes = [
  ['#1f6f4a', '#75ad73', '#e0a95b'],
  ['#356a55', '#b4d58b', '#d8a15e'],
  ['#235d4c', '#80b9a0', '#d69668'],
  ['#1c5741', '#d7b465', '#c07b51'],
]
function AppLogo({ light = false }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div
        className={`grid h-10 w-10 place-items-center rounded-2xl ${light ? 'bg-white/15 text-white' : 'bg-[#e6f0e6] text-[#174d38]'}`}
      >
        <Icon name="leaf" size={23} />
      </div>
      <span
        className={`font-serif text-[24px] font-semibold tracking-[-.04em] ${light ? 'text-white' : 'text-[#143f30]'}`}
      >
        Focust
      </span>
    </div>
  )
}

function AuthScreen({
  page,
  setPage,
  onAuthenticated,
}: {
  page: AuthPage
  setPage: (p: AuthPage) => void
  onAuthenticated: (user: AppUserView) => void
}) {
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [pending, setPending] = useState(false)
  // Đổi màn hình thì xóa thông báo cũ để lỗi đăng nhập không hiện ở màn Đăng ký.
  useEffect(() => {
    setError('')
    setInfo('')
  }, [page])
  const content = {
    login: {
      eyebrow: 'Chào mừng trở lại',
      title: 'Tập trung hôm nay,\ntrưởng thành ngày mai.',
      button: 'Đăng nhập',
    },
    signup: {
      eyebrow: 'Bắt đầu hành trình',
      title: 'Gieo một thói quen,\nươm cả tương lai.',
      button: 'Tạo tài khoản',
    },
    forgot: {
      eyebrow: 'Khôi phục tài khoản',
      title: 'Đừng lo, hành trình\nvẫn đang chờ bạn.',
      button: 'Gửi liên kết',
    },
  }[page]
  return (
    <main className="auth-shell min-h-[100dvh] bg-[#edf1ed] text-[#163d2f]">
      <section className="relative mx-auto flex min-h-[100dvh] w-full max-w-[460px] flex-col overflow-x-hidden overflow-y-auto bg-[#f8faf6] px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[calc(1.25rem+env(safe-area-inset-top))] shadow-2xl sm:px-7 sm:pb-8 sm:pt-7">
        <div className="absolute -right-24 -top-20 h-72 w-72 rounded-full bg-[#d9e9d8]" />
        <div className="absolute right-3 top-20 opacity-90">
          <Tree size={120} variant={1} />
        </div>
        <div className="relative z-10">
          {page !== 'login' ? (
            <button
              onClick={() => setPage('login')}
              className="mb-8 grid h-10 w-10 place-items-center rounded-full bg-white shadow-sm"
              aria-label="Quay lại"
            >
              <Icon name="arrow" />
            </button>
          ) : (
            <AppLogo />
          )}
        </div>
        <div className="relative z-10 mt-auto mb-7 pt-[clamp(4rem,14dvh,8rem)] sm:mb-9 sm:pt-52">
          <p className="mb-3 text-[11px] font-bold uppercase tracking-[.22em] text-[#79907f]">
            {content.eyebrow}
          </p>
          <h1 className="whitespace-pre-line font-serif text-3xl font-semibold leading-[1.08] tracking-[-.04em] sm:text-[38px]">
            {content.title}
          </h1>
        </div>
        <form
          className="relative z-10 space-y-3"
          onSubmit={async (e) => {
            e.preventDefault()
            if (page === 'forgot') {
              setPending(true)
              setError('')
              setInfo('')
              const result = await requestPasswordReset(email)
              setPending(false)
              if (result.success) setInfo('Nếu email tồn tại, hướng dẫn đặt lại mật khẩu đã được gửi.')
              else setError(result.error)
              return
            }
            if (page === 'signup' && password !== confirmPassword) {
              setError('Mật khẩu nhập lại chưa khớp.')
              return
            }
            setPending(true)
            setError('')
            const result =
              page === 'signup'
                ? await signupAppUser({ email, name, password, username })
                : await loginAppUser({ password, username })
            setPending(false)
            if (!result.success) {
              setError(result.error)
              return
            }
            onAuthenticated(result.data)
          }}
        >
          {page === 'signup' && (
            <Field
              icon="user"
              placeholder="Họ và tên"
              value={name}
              onChange={setName}
              autoComplete="name"
            />
          )}
          {page !== 'forgot' && (
            <Field
              icon="user"
              placeholder="Tên đăng nhập"
              value={username}
              onChange={setUsername}
              autoComplete="username"
            />
          )}
          {(page === 'signup' || page === 'forgot') && (
            <Field
              icon="mail"
              placeholder="Email của bạn"
              type="email"
              value={email}
              onChange={setEmail}
              autoComplete="email"
            />
          )}
          {page !== 'forgot' && (
            <Field
              icon="lock"
              placeholder="Mật khẩu"
              value={password}
              onChange={setPassword}
              autoComplete={page === 'signup' ? 'new-password' : 'current-password'}
              type={showPassword ? 'text' : 'password'}
              action={
                <button
                  type="button"
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[#738078] transition-colors hover:bg-[#edf3ed]"
                >
                  <Icon name="eye" size={18} />
                </button>
              }
            />
          )}
          {page === 'signup' && (
            <Field
              icon="lock"
              placeholder="Nhập lại mật khẩu"
              type="password"
              value={confirmPassword}
              onChange={setConfirmPassword}
              autoComplete="new-password"
            />
          )}
          {page === 'login' && (
            <div className="flex justify-end pb-2">
              <button
                type="button"
                onClick={() => setPage('forgot')}
                className="text-xs font-semibold text-[#285f49]"
              >
                Quên mật khẩu?
              </button>
            </div>
          )}
          {page === 'forgot' && (
            <p className="pb-2 text-sm leading-6 text-[#718078]">
              Chúng tôi sẽ gửi hướng dẫn đặt lại mật khẩu tới email đã đăng ký của bạn.
            </p>
          )}
          {error && (
            <p role="alert" className="rounded-xl bg-[#fff0ed] px-3 py-2 text-xs text-[#b3574a]">
              {error}
            </p>
          )}
          {info && (
            <p role="status" className="rounded-xl bg-[#e8f3ea] px-3 py-2 text-xs text-[#285f49]">
              {info}
            </p>
          )}
          <button
            disabled={pending}
            className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#174d38] text-sm font-bold text-white shadow-[0_12px_28px_rgba(23,77,56,.2)] disabled:cursor-not-allowed disabled:opacity-55"
          >
            {pending ? 'Đang xử lý...' : content.button}
            <Icon name="chevron" size={18} />
          </button>
        </form>
        <p className="relative z-10 mt-6 text-center text-sm text-[#738078]">
          {page === 'login'
            ? 'Chưa có tài khoản? '
            : page === 'signup'
              ? 'Đã có tài khoản? '
              : 'Bạn đã nhớ mật khẩu? '}
          <button
            onClick={() => setPage(page === 'login' ? 'signup' : 'login')}
            className="font-bold text-[#174d38]"
          >
            {page === 'login' ? 'Đăng ký' : 'Đăng nhập'}
          </button>
        </p>
      </section>
    </main>
  )
}

function Field({
  icon,
  placeholder,
  type = 'text',
  action,
  autoComplete,
  value,
  onChange,
}: {
  icon: IconName
  placeholder: string
  type?: string
  action?: ReactNode
  autoComplete?: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="flex h-14 items-center gap-3 rounded-2xl border border-[#dfe7df] bg-white px-4 text-[#8a978f] transition-colors focus-within:border-[#4f8068] focus-within:ring-4 focus-within:ring-[#e5efe5]">
      <Icon name={icon} size={19} />
      <input
        className="min-w-0 flex-1 bg-transparent text-sm text-[#173e2f] outline-none placeholder:text-[#9ba69f]"
        type={type}
        placeholder={placeholder}
        aria-label={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        required
      />
      {action}
    </div>
  )
}

function Header({ title, subtitle }: { title?: string; subtitle?: string }) {
  const notifications = useContext(NotificationContext)
  return (
    <header className="flex items-center justify-between px-5 pb-4 pt-5">
      <div>
        {title ? (
          <>
            <p className="text-xs font-medium text-[#819087]">{subtitle}</p>
            <h1 className="font-serif text-[28px] font-semibold tracking-[-.04em] text-[#173e2f]">
              {title}
            </h1>
          </>
        ) : (
          <div className="lg:hidden">
            <AppLogo />
          </div>
        )}
      </div>
      <div className="flex items-center gap-2">
        <div className="flex h-10 items-center gap-1.5 rounded-full bg-[#fff2dc] px-3 text-[#b36a2e]">
          <Icon name="flame" size={18} />
          <b className="text-xs">{notifications?.streak ?? 0}</b>
        </div>
        <button
          type="button"
          onClick={notifications?.onOpen}
          aria-label={
            notifications?.unreadCount
              ? `Thông báo, ${notifications.unreadCount} chưa đọc`
              : 'Thông báo'
          }
          className="relative grid h-10 w-10 place-items-center rounded-full border border-[#e2e9e2] bg-white text-[#315442]"
        >
          <Icon name="bell" size={19} />
          {Boolean(notifications?.unreadCount) && (
            <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-[#de6a55] px-1 text-[9px] font-bold text-white">
              {notifications!.unreadCount > 9 ? '9+' : notifications!.unreadCount}
            </span>
          )}
        </button>
      </div>
    </header>
  )
}

type AmbientKind = 'off' | 'rain' | 'wind'

// Âm thanh nền tự tạo bằng Web Audio (không cần file nhạc): mưa = nhiễu trắng lọc cao, gió rừng = nhiễu nâu.
function useAmbientSound(kind: AmbientKind, playing: boolean) {
  useEffect(() => {
    if (!playing || kind === 'off') return
    const context = new AudioContext()
    const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate)
    const data = buffer.getChannelData(0)
    let last = 0
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1
      last = (last + 0.02 * white) / 1.02
      data[i] = kind === 'rain' ? white : last * 3.5
    }
    const source = context.createBufferSource()
    source.buffer = buffer
    source.loop = true
    const filter = context.createBiquadFilter()
    filter.type = kind === 'rain' ? 'bandpass' : 'lowpass'
    filter.frequency.value = kind === 'rain' ? 2500 : 600
    const gain = context.createGain()
    gain.gain.value = kind === 'rain' ? 0.12 : 0.5
    source.connect(filter).connect(gain).connect(context.destination)
    source.start()
    return () => void context.close()
  }, [kind, playing])
}

const ringBackground = (fraction: number) =>
  `conic-gradient(#d8b666 0deg ${fraction * 360}deg, rgba(255,255,255,.12) ${fraction * 360}deg 360deg)`

const STOPWATCH_SECONDS = 4 * 60 * 60

function TimerCard({
  apps,
  tasks,
  ownedPlantIds,
  onSessionComplete,
  onTaskCreated,
  onTaskUpdated,
  resetTrigger,
}: {
  apps: FocusApp[]
  tasks: StudyTask[]
  ownedPlantIds: string[]
  resetTrigger: number
  onSessionComplete: (minutes: number, taskId: string, plantId: string | null) => void
  onTaskCreated: (task: StudyTask) => void
  onTaskUpdated: (task: StudyTask) => void
}) {
  const [minutes, setMinutes] = useState(tasks[0]?.durationMinutes ?? 45)
  const [running, setRunning] = useState(false)
  const [remaining, setRemaining] = useState(minutes * 60)
  const [taskId, setTaskId] = useState(tasks[0]?.id ?? '')
  const [showAdd, setShowAdd] = useState(false)
  const [showCustom, setShowCustom] = useState(false)
  const [customHours, setCustomHours] = useState(0)
  const [customMinutes, setCustomMinutes] = useState(45)
  const [plantId, setPlantId] = useState(ownedPlantIds[0] ?? '')
  const [newTaskName, setNewTaskName] = useState('')
  const [newTaskDuration, setNewTaskDuration] = useState('45')
  const [editingTaskId, setEditingTaskId] = useState('')
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)
  const [monitorMessage, setMonitorMessage] = useState('')
  // Tính giờ theo mốc kết thúc: WebView bị hãm setInterval khi ở nền nên đếm lùi từng giây sẽ chậm.
  const endsAtRef = useRef(0)
  const [wilted, setWilted] = useState(false)
  // Bấm giờ: đếm lên, tối đa STOPWATCH_SECONDS; cây lớn theo thời lượng môn học đã chọn.
  const [mode, setMode] = useState<'timer' | 'stopwatch'>('timer')
  const [ambient, setAmbient] = useState<AmbientKind>('off')
  const [throwing, setThrowing] = useState(false)
  const [pickingPlant, setPickingPlant] = useState(false)
  const stopThrowing = useCallback(() => setThrowing(false), [])
  useAmbientSound(ambient, running)
  const fullSeconds = mode === 'stopwatch' ? STOPWATCH_SECONDS : minutes * 60
  const pickDuration = (nextMinutes: number) => {
    setMinutes(nextMinutes)
    setRemaining(mode === 'stopwatch' ? STOPWATCH_SECONDS : nextMinutes * 60)
  }
  const ownedPlants = plantCatalog.filter((plant) => ownedPlantIds.includes(plant.id))
  useEffect(() => {
    if (taskId && tasks.some((task) => task.id === taskId)) return
    const firstTask = tasks[0]
    setTaskId(firstTask?.id ?? '')
    if (firstTask) {
      pickDuration(firstTask.durationMinutes)
    }
  }, [taskId, tasks])
  useEffect(() => {
    if (plantId && !ownedPlantIds.includes(plantId)) setPlantId(ownedPlantIds[0] ?? '')
  }, [ownedPlantIds, plantId])
  useEffect(() => {
    if (!running) return
    let checking = false
    const id = window.setInterval(() => {
      if (checking) return
      checking = true
      void consumeRedAppResetRequest()
        .then((appName) => {
          if (appName) {
            setRunning(false)
            setRemaining(fullSeconds)
            setWilted(true)
            setMonitorMessage(`Bạn rời phiên quá lâu (${appName}), cây đã héo.`)
            void stopFocusAppMonitoring().catch((error) =>
              setMonitorMessage(
                error instanceof Error ? error.message : 'Không thể dừng theo dõi app.',
              ),
            )
            return
          }
          setRemaining(Math.max(0, Math.ceil((endsAtRef.current - Date.now()) / 1000)))
        })
        .catch((error) => {
          setMonitorMessage(
            error instanceof Error ? error.message : 'Không thể kiểm tra ứng dụng vùng Đỏ.',
          )
          setRemaining(Math.max(0, Math.ceil((endsAtRef.current - Date.now()) / 1000)))
        })
        .finally(() => {
          checking = false
        })
    }, 1000)
    return () => window.clearInterval(id)
  }, [minutes, running])
  useEffect(() => {
    if (resetTrigger === 0) return
    setRunning(false)
    setRemaining(fullSeconds)
    setMonitorMessage('')
    void stopFocusAppMonitoring(HOLO_IDLE).catch((error) =>
      setMonitorMessage(error instanceof Error ? error.message : 'Không thể dừng theo dõi app.'),
    )
  }, [minutes, resetTrigger])
  useEffect(() => {
    if (running && remaining === 0) {
      setRunning(false)
      void stopFocusAppMonitoring(HOLO_DONE).catch((error) =>
        setMonitorMessage(error instanceof Error ? error.message : 'Không thể dừng theo dõi app.'),
      )
      onSessionComplete(fullSeconds / 60, taskId, plantId || null)
    }
  }, [fullSeconds, onSessionComplete, plantId, remaining, running, taskId])
  const elapsed = fullSeconds - remaining
  const finishStopwatch = async () => {
    setRunning(false)
    setRemaining(0)
    try {
      await stopFocusAppMonitoring(HOLO_DONE)
    } catch (error) {
      setMonitorMessage(error instanceof Error ? error.message : 'Không thể dừng theo dõi app.')
    }
    onSessionComplete(Math.floor(elapsed / 60), taskId, plantId || null)
  }
  const toggleTimer = async () => {
    setShowAdd(false)
    if (running) {
      setRunning(false)
      setMonitorMessage('')
      try {
        await stopFocusAppMonitoring(HOLO_PAUSED)
      } catch (error) {
        setMonitorMessage(error instanceof Error ? error.message : 'Không thể dừng theo dõi app.')
      }
      return
    }

    const durationSeconds = remaining === 0 ? fullSeconds : remaining
    if (remaining === 0) setRemaining(durationSeconds)
    setWilted(false)
    endsAtRef.current = Date.now() + durationSeconds * 1000
    setMonitorMessage('')
    setRunning(true)
    try {
      const result = await startFocusAppMonitoring(apps, durationSeconds, fullSeconds)
      setMonitorMessage(result.message ?? '')
    } catch (error) {
      setMonitorMessage(error instanceof Error ? error.message : 'Không thể bật theo dõi app.')
    }
  }
  const shown = mode === 'stopwatch' && remaining > 0 ? elapsed : remaining
  const display =
    shown >= 3600
      ? `${String(Math.floor(shown / 3600)).padStart(2, '0')}:${String(Math.floor((shown % 3600) / 60)).padStart(2, '0')}:${String(shown % 60).padStart(2, '0')}`
      : `${String(Math.floor(shown / 60)).padStart(2, '0')}:${String(shown % 60).padStart(2, '0')}`
  const timerProgress =
    remaining === 0 ? 1 : Math.max(0, Math.min(1, elapsed / (minutes * 60)))
  const ringRef = useRef<HTMLDivElement>(null)
  // Vòng tiến độ vẽ lại mỗi khung hình theo giờ thực nên chạy mượt, không nhảy từng giây.
  useEffect(() => {
    if (!running) return
    let raf = 0
    const draw = () => {
      const left = Math.max(0, (endsAtRef.current - Date.now()) / 1000)
      const fraction = Math.max(0, Math.min(1, (fullSeconds - left) / (minutes * 60)))
      if (ringRef.current) ringRef.current.style.background = ringBackground(fraction)
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [fullSeconds, minutes, running])
  const plantStage: 0 | 1 | 2 = timerProgress >= 1 ? 2 : timerProgress >= 0.5 ? 1 : 0
  const inSession = running || (remaining > 0 && remaining < fullSeconds)
  const giveUp = async () => {
    if (!window.confirm('Bỏ cuộc phiên này? Cây sẽ héo và bạn không nhận được Xu.')) return
    setRunning(false)
    setRemaining(fullSeconds)
    setWilted(true)
    setThrowing(true)
    setMonitorMessage('Bạn đã bỏ cuộc, cây đã héo. Bắt đầu lại khi sẵn sàng nhé.')
    try {
      await stopFocusAppMonitoring(HOLO_IDLE)
    } catch (error) {
      setMonitorMessage(error instanceof Error ? error.message : 'Không thể dừng theo dõi app.')
    }
  }
  const applyCustomTime = () => {
    const total = Math.max(1, Math.min(1439, customHours * 60 + customMinutes))
    pickDuration(total)
    setShowCustom(false)
  }
  const saveTask = async () => {
    setSaving(true)
    setSaveError('')
    const taskInput = {
      name: newTaskName,
      durationMinutes: Number(newTaskDuration),
    }
    const result = editingTaskId
      ? await updateStudyTask({ id: editingTaskId, ...taskInput })
      : await createStudyTask(taskInput)
    setSaving(false)
    if (!result.success) {
      setSaveError(result.error)
      return
    }
    if (editingTaskId) onTaskUpdated(result.data)
    else onTaskCreated(result.data)
    setTaskId(result.data.id)
    pickDuration(result.data.durationMinutes)
    setEditingTaskId('')
    setNewTaskName('')
    setNewTaskDuration('45')
    setShowAdd(false)
  }
  return (
    <section className="mx-5 overflow-hidden rounded-[30px] bg-[#174d38] px-5 pb-5 pt-5 text-white shadow-[0_16px_36px_rgba(21,69,50,.18)]">
      {throwing && <ThrowBurst onDone={stopThrowing} />}
      {pickingPlant && (
        <PlantPicker
          ownedPlantIds={ownedPlantIds}
          selectedId={plantId}
          onPick={(id) => {
            setPlantId(id)
            setPickingPlant(false)
          }}
          onClose={() => setPickingPlant(false)}
        />
      )}
      <div className="mb-2 flex items-start justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.19em] text-white/55">
            Phiên tập trung
          </p>
          <h2 className="mt-1 font-serif text-[22px] font-medium">
            {wilted
              ? 'Cây đã héo...'
              : running
                ? 'Đang lớn lên...'
                : inSession
                  ? 'Đang tạm dừng'
                  : remaining === 0
                    ? 'Cây đã trưởng thành!'
                    : 'Sẵn sàng gieo hạt?'}
          </h2>
        </div>
        <div className="rounded-xl bg-white/10 p-2">
          <Icon name="leaf" size={20} />
        </div>
      </div>
      <div className="flex items-center justify-center py-2">
        <div
          ref={ringRef}
          className="timer-ring relative grid h-[208px] w-[208px] place-items-center rounded-full"
          style={{ background: ringBackground(timerProgress) }}
        >
          <div className="absolute inset-[11px] rounded-full bg-[#174d38]" />
          <div className="relative z-10 flex flex-col items-center text-center">
            <PlantSvg plantId={plantId} stage={plantStage} wilted={wilted} size={104} />
            <div
              className={`${shown >= 3600 ? 'text-[26px]' : 'text-[32px]'} font-semibold leading-none tabular-nums tracking-[-.04em]`}
            >
              {display}
            </div>
            <p className="mt-1 text-[9px] uppercase tracking-[.16em] text-white/50">
              {shown >= 3600 ? 'giờ : phút : giây' : 'phút : giây'}
            </p>
          </div>
        </div>
      </div>
      {!inSession && (
        <div className="mb-2 grid grid-cols-2 rounded-xl bg-white/8 p-1 text-[11px] font-semibold">
          {(
            [
              ['timer', 'Đếm ngược'],
              ['stopwatch', 'Bấm giờ'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => {
                setMode(key)
                setRemaining(key === 'stopwatch' ? STOPWATCH_SECONDS : minutes * 60)
                setShowCustom(false)
              }}
              className={`rounded-lg py-1.5 transition ${mode === key ? 'bg-white text-[#174d38]' : 'text-white/70'}`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {!inSession && mode === 'timer' && (
        <div className="mb-4">
          <div className="grid grid-cols-4 gap-2">
            {[25, 45, 60].map((v) => (
              <button
                key={v}
                onClick={() => {
                  pickDuration(v)
                  setShowCustom(false)
                }}
                className={`rounded-xl py-2 text-[11px] font-semibold transition ${minutes === v && !showCustom ? 'bg-white text-[#174d38]' : 'bg-white/8 text-white/70'}`}
              >
                {v === 60 ? '1 giờ' : `${v} phút`}
              </button>
            ))}
            <button
              onClick={() => setShowCustom(!showCustom)}
              className={`rounded-xl py-2 text-[11px] font-semibold transition ${showCustom ? 'bg-white text-[#174d38]' : 'bg-white/8 text-white/70'}`}
            >
              Tùy chỉnh
            </button>
          </div>
          {showCustom && (
            <div className="mt-2 flex items-end gap-2 rounded-2xl bg-white/10 p-3">
              <label className="min-w-0 flex-1 text-[9px] font-semibold uppercase tracking-wider text-white/55">
                Giờ
                <input
                  value={customHours}
                  onChange={(e) =>
                    setCustomHours(Math.max(0, Math.min(23, Number(e.target.value))))
                  }
                  type="number"
                  min="0"
                  max="23"
                  className="mt-1.5 h-10 w-full rounded-xl bg-white/10 px-3 text-center text-sm font-bold text-white outline-none focus:bg-white/15"
                />
              </label>
              <span className="pb-3 text-white/40">:</span>
              <label className="min-w-0 flex-1 text-[9px] font-semibold uppercase tracking-wider text-white/55">
                Phút
                <input
                  value={customMinutes}
                  onChange={(e) =>
                    setCustomMinutes(Math.max(0, Math.min(59, Number(e.target.value))))
                  }
                  type="number"
                  min="0"
                  max="59"
                  className="mt-1.5 h-10 w-full rounded-xl bg-white/10 px-3 text-center text-sm font-bold text-white outline-none focus:bg-white/15"
                />
              </label>
              <button
                onClick={applyCustomTime}
                className="grid h-10 w-11 place-items-center rounded-xl bg-[#d7b565] text-[#173e2f]"
                aria-label="Áp dụng thời gian"
              >
                <Icon name="check" size={18} />
              </button>
            </div>
          )}
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={running}
          onClick={() => setPickingPlant(true)}
          className="flex min-w-0 items-center gap-2 rounded-2xl bg-white/10 px-2 py-1.5 text-left transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-60"
          aria-label="Chọn cây để nuôi"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10">
            <PlantSvg plantId={plantId} stage={2} size={36} animated={false} />
          </span>
          <span className="min-w-0">
            <span className="block text-[9px] font-bold uppercase tracking-wider text-white/50">Cây nuôi</span>
            <span className="block truncate text-[12px] font-semibold">
              {ownedPlants.find((plant) => plant.id === plantId)?.name ?? 'Sồi (mặc định)'}
            </span>
          </span>
          <Icon name="chevron" size={14} className="ml-auto shrink-0 text-white/50" />
        </button>
        <div className="flex min-w-0 items-stretch rounded-2xl bg-white/10">
          <label className="min-w-0 flex-1 px-3 py-2">
            <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-white/50">
              <span className="h-1.5 w-1.5 rounded-full bg-[#d7b565]" /> Môn học
            </span>
            <select
              disabled={running || tasks.length === 0}
              value={taskId}
              onChange={(e) => {
                const selectedTask = tasks.find((item) => item.id === e.target.value)
                setTaskId(e.target.value)
                if (selectedTask) {
                  pickDuration(selectedTask.durationMinutes)
                  setShowCustom(false)
                }
              }}
              className="mt-0.5 w-full truncate bg-transparent text-[12px] font-semibold outline-none disabled:cursor-not-allowed disabled:opacity-60"
            >
              {tasks.length === 0 && (
                <option className="text-[#173e2f]" value="">
                  Thêm môn học
                </option>
              )}
              {tasks.map((t) => (
                <option className="text-[#173e2f]" key={t.id} value={t.id}>
                  {t.name} · {t.durationMinutes}p
                </option>
              ))}
            </select>
          </label>
          <button
            disabled={running}
            onClick={() => {
              if (!showAdd) {
                setEditingTaskId('')
                setNewTaskName('')
                setNewTaskDuration('45')
                setSaveError('')
              }
              setShowAdd(!showAdd)
            }}
            className="grid w-10 shrink-0 place-items-center border-l border-white/10 disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Thêm môn học"
          >
            <Icon name={showAdd ? 'x' : 'plus'} size={16} />
          </button>
        </div>
      </div>
      <button
        disabled={!running && !taskId}
        onClick={() => void toggleTimer()}
        className={`mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-bold shadow-[0_10px_24px_rgba(0,0,0,.18)] transition active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-50 ${
          running ? 'bg-white/15 text-white' : 'bg-[#d7b565] text-[#173e2f]'
        }`}
      >
        {running ? 'Tạm dừng' : remaining === 0 ? 'Phiên mới' : inSession ? 'Tiếp tục' : 'Bắt đầu'}
      </button>
      <div className="mt-2 flex items-center justify-center gap-1 text-[10px] font-semibold">
        <span className="mr-1 text-white/50">Âm thanh:</span>
        {(
          [
            ['off', 'Tắt'],
            ['rain', 'Mưa'],
            ['wind', 'Gió rừng'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setAmbient(key)}
            aria-pressed={ambient === key}
            className={`rounded-full px-2.5 py-1 ${ambient === key ? 'bg-white text-[#174d38]' : 'bg-white/8 text-white/70'}`}
          >
            {label}
          </button>
        ))}
      </div>
      {inSession && mode === 'stopwatch' && elapsed >= 60 && (
        <button
          onClick={() => void finishStopwatch()}
          className="mt-2 w-full rounded-xl bg-white/10 py-2 text-[11px] font-bold text-white"
        >
          Hoàn thành ({Math.floor(elapsed / 60)} phút)
        </button>
      )}
      {inSession && (
        <button
          onClick={() => void giveUp()}
          className="mt-2 w-full rounded-xl py-2 text-[11px] font-semibold text-white/60 hover:text-white"
        >
          Bỏ cuộc
        </button>
      )}
      {monitorMessage && (
        <p role="status" className="mt-2 rounded-xl bg-white/10 px-3 py-2 text-[10px] leading-4 text-white/80">
          {monitorMessage}
        </p>
      )}
      {showAdd && !running && (
        <div className="mt-3 rounded-2xl bg-white/10 p-2">
          <p className="mb-2 px-1 text-[10px] font-bold text-white/75">
            {editingTaskId ? 'Chỉnh sửa task đã lưu' : 'Thêm task mới'}
          </p>
          <div className="grid grid-cols-[1fr_82px_44px] gap-2">
            <input
              value={newTaskName}
              onChange={(e) => setNewTaskName(e.target.value)}
              maxLength={50}
              className="min-w-0 rounded-xl bg-white/10 px-3 text-xs outline-none placeholder:text-white/45"
              placeholder="Tên môn học"
            />
            <label className="relative">
              <input
                value={newTaskDuration}
                onChange={(e) => setNewTaskDuration(e.target.value)}
                type="number"
                min="1"
                max="1440"
                className="h-10 w-full rounded-xl bg-white/10 px-2 pr-7 text-xs outline-none"
              />
              <span className="absolute right-2 top-3 text-[8px] text-white/45">ph</span>
            </label>
            <button
              disabled={saving}
              onClick={saveTask}
              className="grid h-10 place-items-center rounded-xl bg-[#d7b565] text-[#173e2f] disabled:opacity-50"
              aria-label={editingTaskId ? 'Lưu chỉnh sửa task' : 'Lưu task mới'}
            >
              <Icon name="check" size={17} />
            </button>
          </div>
          {saveError && <p className="px-1 pt-2 text-[10px] text-[#ffd0c7]">{saveError}</p>}
          {tasks.length > 0 && (
            <div className="mt-3 max-h-36 space-y-1 overflow-y-auto border-t border-white/10 pt-2">
              {tasks.map((savedTask) => (
                <div
                  key={savedTask.id}
                  className="flex items-center gap-2 rounded-xl bg-white/5 px-3 py-2"
                >
                  <span className="min-w-0 flex-1 truncate text-[10px]">
                    {savedTask.name} · {savedTask.durationMinutes} phút
                  </span>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      setEditingTaskId(savedTask.id)
                      setNewTaskName(savedTask.name)
                      setNewTaskDuration(String(savedTask.durationMinutes))
                      setSaveError('')
                    }}
                    className="rounded-lg bg-white/10 px-2 py-1 text-[9px] font-bold disabled:opacity-50"
                  >
                    Sửa
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  )
}

function AppGroups({
  apps,
  onChange,
  onDetected,
  onWarn,
}: {
  apps: FocusApp[]
  onChange: (app: FocusApp) => void
  onDetected: (apps: FocusApp[]) => void
  onWarn: (type: 'yellow' | 'red', name: string) => void
}) {
  const [managing, setManaging] = useState(false)
  const [selectedId, setSelectedId] = useState(String(apps[0]?.id ?? ''))
  const [group, setGroup] = useState<FocusApp['group']>(apps[0]?.group ?? 'green')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [scanNote, setScanNote] = useState('')
  const [monitorPermissions, setMonitorPermissions] = useState<
    Awaited<ReturnType<typeof getAppMonitoringPermissions>> | null
  >(null)
  const [monitorError, setMonitorError] = useState('')
  const groups = [
    { key: 'red', label: 'Đỏ', note: 'Cảnh báo khi mở', color: '#cf6757', bg: '#fff0ed' },
    { key: 'yellow', label: 'Vàng', note: 'Nhắc nhở', color: '#c89637', bg: '#fff7e6' },
    { key: 'green', label: 'Xanh', note: 'Được phép', color: '#4d8a69', bg: '#edf6ef' },
  ]
  // Danh sách app có thể đến sau (quét máy) nên chọn sẵn app đầu tiên khi lựa chọn cũ không còn.
  useEffect(() => {
    if (apps.some((app) => String(app.id) === selectedId)) return
    setSelectedId(String(apps[0]?.id ?? ''))
    setGroup(apps[0]?.group ?? 'green')
  }, [apps, selectedId])
  const moveApp = async () => {
    setSaving(true)
    setError('')
    const result = await updateFocusAppGroup({ id: selectedId, group })
    setSaving(false)
    if (!result.success) {
      setError(result.error)
      return
    }
    onChange(result.data)
  }
  const refreshMonitorPermissions = async () => {
    try {
      setMonitorPermissions(await getAppMonitoringPermissions())
      setMonitorError('')
    } catch (cause) {
      setMonitorError(
        cause instanceof Error ? cause.message : 'Chưa thể kiểm tra quyền theo dõi ứng dụng.',
      )
    }
  }
  useEffect(() => {
    void refreshMonitorPermissions()
  }, [])
  const scanApps = async () => {
    setSaving(true)
    setError('')
    try {
      const result = await detectInstalledApps()
      setScanNote(result.note ?? '')
      if (!result.supported) return
      const detected = await syncDetectedApps(result.apps)
      onDetected(detected)
    } catch {
      setError('Chưa thể quét ứng dụng trên thiết bị.')
    } finally {
      setSaving(false)
    }
  }
  return (
    <section className="px-5 pt-7">
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-xl font-semibold tracking-[-.02em] text-[#173e2f]">
          Vùng tập trung
        </h2>
        <div className="flex items-center gap-3">
          <button
            disabled={saving}
            onClick={scanApps}
            className="flex items-center gap-1 text-[11px] font-bold text-[#4d765f]"
          >
            <Icon name="scan" size={14} />
            Quét máy
          </button>
          <button
            onClick={() => setManaging(!managing)}
            className="text-[11px] font-bold text-[#4d765f]"
          >
            {managing ? 'Hoàn tất' : 'Tùy chỉnh'}
          </button>
        </div>
      </div>
      {scanNote && (
        <p className="mt-2 rounded-xl bg-[#edf3e9] px-3 py-2 text-[10px] leading-4 text-[#557163]">
          {scanNote}
        </p>
      )}
      {monitorError && !monitorPermissions && (
        <p role="alert" className="mt-2 rounded-xl bg-[#fff0ed] px-3 py-2 text-[10px] text-[#b3574a]">
          {monitorError}
        </p>
      )}
      {monitorPermissions?.platform === 'android' && (
        <div className="mt-3 rounded-2xl border border-[#dfe7df] bg-white p-3">
          <p className="text-[11px] font-bold text-[#315140]">Nhắc app trong phiên tập trung</p>
          <p className="mt-1 text-[10px] leading-4 text-[#718078]">
            Khi bấm Bắt đầu, Android theo dõi app Đỏ/Vàng trong thời lượng phiên và hiện thông báo.
            Dịch vụ chỉ chạy trong phiên đó.
          </p>
          <div className="mt-2 flex flex-wrap gap-2 text-[9px]">
            <span className="rounded-full bg-[#f0f4ef] px-2 py-1 text-[#557163]">
              Usage access: {monitorPermissions.usageAccess ? 'đã bật' : 'chưa bật'}
            </span>
            <span className="rounded-full bg-[#f0f4ef] px-2 py-1 text-[#557163]">
              Thông báo: {monitorPermissions.notificationsEnabled ? 'đã bật' : 'chưa bật'}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {!monitorPermissions.usageAccess && (
              <button
                onClick={() => void openUsageAccessSettings().catch((cause) =>
                  setMonitorError(cause instanceof Error ? cause.message : 'Không mở được cài đặt Usage access.'),
                )}
                className="rounded-lg bg-[#edf3e9] px-2.5 py-2 text-[10px] font-bold text-[#315140]"
              >
                Cấp quyền Usage access
              </button>
            )}
            {!monitorPermissions.notificationsEnabled && (
              <button
                onClick={() => void openAppNotificationSettings().catch((cause) =>
                  setMonitorError(cause instanceof Error ? cause.message : 'Không mở được cài đặt thông báo.'),
                )}
                className="rounded-lg bg-[#edf3e9] px-2.5 py-2 text-[10px] font-bold text-[#315140]"
              >
                Bật thông báo
              </button>
            )}
            <button
              onClick={() => void refreshMonitorPermissions()}
              className="rounded-lg px-2.5 py-2 text-[10px] font-bold text-[#557163]"
            >
              Kiểm tra lại
            </button>
          </div>
          {monitorError && <p role="alert" className="mt-2 text-[10px] text-[#b3574a]">{monitorError}</p>}
        </div>
      )}
      {monitorPermissions?.platform === 'ios' && (
        <div className="mt-3 rounded-2xl border border-[#dfe7df] bg-white p-3">
          <p className="text-[11px] font-bold text-[#315140]">Thiết lập nhắc app bằng Phím tắt</p>
          <ol className="mt-1 list-decimal space-y-1 pl-4 text-[10px] leading-4 text-[#718078]">
            <li>Mở Phím tắt → Tự động hóa → Tự động hóa mới → Ứng dụng.</li>
            <li>Chọn từng app Đỏ/Vàng, chọn “Được mở” và “Chạy ngay”.</li>
            <li>Thêm tác vụ “Hiển thị thông báo” với lời nhắc quay lại Focust.</li>
          </ol>
          <p className="mt-2 text-[9px] leading-4 text-[#8a6a2c]">
            Mỗi app cần một automation. iOS không cho Focust kiểm tra app foreground hoặc biết timer
            đang chạy; Shortcut sẽ tự nhắc mỗi lần app được mở.
          </p>
        </div>
      )}
      {managing && (
        <div className="mt-3 rounded-[20px] border border-[#dfe7df] bg-white p-3">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-[#7c8b82]">
            Chuyển ứng dụng
          </p>
          <div className="flex overflow-hidden rounded-xl bg-[#f0f4ef]">
            <select
              value={selectedId}
              onChange={(e) => {
                const id = e.target.value
                setSelectedId(id)
                setGroup(apps.find((app) => String(app.id) === id)?.group ?? 'green')
              }}
              className="min-w-0 flex-1 bg-transparent px-3 py-3 text-xs font-semibold outline-none"
            >
              {apps.map((app) => (
                <option key={app.id} value={String(app.id)}>
                  {app.name}
                </option>
              ))}
            </select>
            <select
              value={group}
              onChange={(e) => setGroup(e.target.value as FocusApp['group'])}
              className="border-l border-[#dce4dc] bg-transparent px-2 py-3 text-[10px] font-bold outline-none"
            >
              <option value="red">Đỏ</option>
              <option value="yellow">Vàng</option>
              <option value="green">Xanh</option>
            </select>
            <button
              disabled={saving || !selectedId}
              onClick={moveApp}
              className="grid w-11 place-items-center bg-[#174d38] text-white disabled:opacity-50"
            >
              <Icon name="check" size={16} />
            </button>
          </div>
          <p className="mt-2 text-[9px] leading-4 text-[#87938c]">
            Mỗi ứng dụng chỉ xuất hiện trong một vùng màu.
          </p>
          {error && <p className="mt-1 text-[10px] text-[#b3574a]">{error}</p>}
        </div>
      )}
      <div className="mt-3 grid grid-cols-3 gap-2">
        {groups.map((g, gi) => (
          <div
            key={g.label}
            className="rounded-[20px] border border-black/[.04] p-3"
            style={{ background: g.bg }}
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-bold" style={{ color: g.color }}>
                {g.label}
              </span>
              <span className="h-2 w-2 rounded-full" style={{ background: g.color }} />
            </div>
            <p className="mb-3 text-[9px] leading-tight text-[#7b857f]">{g.note}</p>
            <div className="space-y-1">
              {apps
                .filter((app) => app.group === g.key)
                .slice(0, 3)
                .map((app) => (
                  <button
                    key={app.id}
                    title={app.name}
                    onClick={() => gi < 2 && onWarn(gi === 0 ? 'red' : 'yellow', app.name)}
                    className="flex w-full items-center gap-1.5 rounded-lg bg-white/80 px-1.5 py-1 text-left"
                  >
                    <span
                      className="grid h-5 w-5 shrink-0 place-items-center rounded-md text-[9px] font-black text-white"
                      style={{ background: g.color }}
                    >
                      {app.name[0]?.toUpperCase()}
                    </span>
                    <span className="min-w-0 truncate text-[10px] font-semibold text-[#3d5347]">
                      {app.name}
                    </span>
                  </button>
                ))}
              {apps.filter((app) => app.group === g.key).length > 3 && (
                <p className="px-1 text-[9px] font-semibold text-[#7b857f]">
                  +{apps.filter((app) => app.group === g.key).length - 3} app khác
                </p>
              )}
              {apps.filter((app) => app.group === g.key).length === 0 && (
                <span className="text-[9px] text-[#8a968f]">Chưa có app</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

function SectionTitle({ title }: { title: string }) {
  return (
    <h2 className="font-serif text-xl font-semibold tracking-[-.02em] text-[#173e2f]">{title}</h2>
  )
}

function Goals({
  goals,
  progress,
  tasks,
}: {
  goals: GoalSettingsView
  progress: FocusProgressView
  tasks: StudyTask[]
}) {
  const dailyHours = Math.floor(progress.dailyMinutes / 60)
  const dailyRemainder = progress.dailyMinutes % 60
  const dailyGoalHours = Math.floor(goals.dailyMinutes / 60)
  const dailyGoalRemainder = goals.dailyMinutes % 60
  const dailyPercent = Math.min(100, Math.round((progress.dailyMinutes / goals.dailyMinutes) * 100))
  return (
    <section className="px-5 pt-7">
      <SectionTitle title="Mục tiêu" />
      <div className="mt-3 rounded-[24px] border border-[#e5ebe4] bg-white p-4 shadow-[0_8px_26px_rgba(37,68,51,.05)]">
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#e7f1e8] text-[#2e684d]">
            <Icon name="target" />
          </div>
          <div className="flex-1">
            <div className="flex justify-between text-xs">
              <b>Hôm nay</b>
              <span className="font-semibold text-[#557163]">
                {dailyHours}h {String(dailyRemainder).padStart(2, '0')} / {dailyGoalHours}h{' '}
                {dailyGoalRemainder ? String(dailyGoalRemainder).padStart(2, '0') : ''}
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#e8ede8]">
              <div
                className="h-full rounded-full bg-[#39785a]"
                style={{ width: `${dailyPercent}%` }}
              />
            </div>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#edf0ec] pt-4">
          <div>
            <p className="text-[10px] text-[#8a968f]">Mục tiêu tháng</p>
            <b className="mt-1 block text-sm">
              {(progress.monthlyMinutes / 60).toFixed(1)} / {goals.monthlyHours} giờ
            </b>
          </div>
          <div>
            <p className="text-[10px] text-[#8a968f]">Task nổi bật</p>
            <b className="mt-1 block truncate text-sm">
              {tasks[0]?.name ?? 'Chưa có môn học'}
            </b>
          </div>
        </div>
      </div>
    </section>
  )
}

function Progress({
  progress,
  dailyGoalMinutes,
  streak,
}: {
  progress: FocusProgressView
  dailyGoalMinutes: number
  streak: number
}) {
  const history = progress.dailyHistory ?? []
  const weeklyGoalMinutes = dailyGoalMinutes * 7
  const weeklyCompletion = weeklyGoalMinutes
    ? Math.min(100, Math.round((progress.weeklyMinutes / weeklyGoalMinutes) * 100))
    : 0
  const maxMinutes = Math.max(dailyGoalMinutes, ...history.map((entry) => entry.minutes), 1)
  return (
    <section className="px-5 pb-8 pt-7">
      <SectionTitle title="Tiến độ 7 ngày" />
      <div className="mt-3 rounded-[24px] bg-[#eef3ed] p-4">
        <div className="flex h-[112px] items-end justify-between gap-2">
          {history.map((entry) => {
            const date = new Date(`${entry.date}T12:00:00+07:00`)
            const dayLabel = new Intl.DateTimeFormat('vi-VN', {
              weekday: 'short',
              timeZone: 'Asia/Ho_Chi_Minh',
            })
              .format(date)
              .replace('.', '')
            const barHeight = entry.minutes
              ? Math.max(6, Math.round((entry.minutes / maxMinutes) * 100))
              : 3
            return (
              <div
                key={entry.date}
                className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
                aria-label={`${dayLabel}: ${entry.minutes} phút`}
                title={`${dayLabel}: ${entry.minutes} phút`}
              >
                <div className="flex h-[80px] w-full items-end rounded-t-lg bg-white/70">
                  <div
                    className={`w-full rounded-t-lg ${
                      entry.minutes >= dailyGoalMinutes ? 'bg-[#174d38]' : 'bg-[#80a889]'
                    }`}
                    style={{ height: `${barHeight}%` }}
                  />
                </div>
                <span className="text-[9px] capitalize text-[#819087]">{dayLabel}</span>
              </div>
            )
          })}
        </div>
        {!progress.weeklyMinutes && (
          <p className="mt-3 text-center text-[10px] text-[#819087]">
            Hoàn thành một phiên để bắt đầu biểu đồ.
          </p>
        )}
        <div className="mt-4 grid grid-cols-3 divide-x divide-[#d6dfd6] text-center">
          <div>
            <b className="font-serif text-lg">{(progress.weeklyMinutes / 60).toFixed(1)}h</b>
            <p className="mt-1 text-[9px] text-[#819087]">7 ngày qua</p>
          </div>
          <div>
            <b className="font-serif text-lg">{weeklyCompletion}%</b>
            <p className="mt-1 text-[9px] text-[#819087]">Mục tiêu tuần</p>
          </div>
          <div>
            <b className="font-serif text-lg">{streak}</b>
            <p className="mt-1 text-[9px] text-[#819087]">Ngày streak</p>
          </div>
        </div>
      </div>
    </section>
  )
}

function Home({
  apps,
  goals,
  focusProgress,
  name,
  streak,
  ownedPlantIds,
  onAppChanged,
  onAppsDetected,
  onSessionComplete,
  onTaskCreated,
  onTaskUpdated,
  tasks,
  onWarn,
  gardenName,
}: {
  gardenName: string | null
  apps: FocusApp[]
  goals: GoalSettingsView
  focusProgress: FocusProgressView
  name: string
  streak: number
  ownedPlantIds: string[]
  onAppChanged: (app: FocusApp) => void
  onAppsDetected: (apps: FocusApp[]) => void
  onSessionComplete: (minutes: number, taskId: string, plantId: string | null) => void
  onTaskCreated: (task: StudyTask) => void
  onTaskUpdated: (task: StudyTask) => void
  tasks: StudyTask[]
  onWarn: (type: 'yellow' | 'red', name: string) => void
}) {
  const [resetTrigger, setResetTrigger] = useState(0)
  const hour = new Date().getHours()
  const greeting =
    hour < 12 ? 'Chào buổi sáng,' : hour < 18 ? 'Chào buổi chiều,' : 'Chào buổi tối,'
  return (
    <>
      <Header />
      <div className="px-5 pb-3">
        <p className="text-xs text-[#829087]">{greeting}</p>
        <h1 className="font-serif text-[29px] font-semibold tracking-[-.04em] text-[#173e2f]">
          {name}
        </h1>
        {gardenName && (
          <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[#e2ede2] px-3 py-1 text-[11px] font-semibold text-[#174d38]">
            🌳 Đang trồng cho vườn chung “{gardenName}”
          </p>
        )}
      </div>
      <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-1">
      <div className="lg:sticky lg:top-6">
      <TimerCard
        apps={apps}
        tasks={tasks}
        ownedPlantIds={ownedPlantIds}
        resetTrigger={resetTrigger}
        onSessionComplete={onSessionComplete}
        onTaskCreated={onTaskCreated}
        onTaskUpdated={onTaskUpdated}
      />
      </div>
      <div className="lg:-mt-7">
      <AppGroups
        apps={apps}
        onChange={onAppChanged}
        onDetected={onAppsDetected}
        onWarn={(type, appName) => {
          if (type === 'red') setResetTrigger((current) => current + 1)
          onWarn(type, appName)
        }}
      />
      <Goals goals={goals} progress={focusProgress} tasks={tasks} />
      <Progress progress={focusProgress} dailyGoalMinutes={goals.dailyMinutes} streak={streak} />
      </div>
      </div>
    </>
  )
}

function Ranking({ ranking }: { ranking: RankingView }) {
  const current = ranking.current
  const medals = [
    'bg-[#f7df9b] text-[#76510c]',
    'bg-[#dce3e1] text-[#4f625b]',
    'bg-[#e7c2a2] text-[#794421]',
  ]
  return (
    <>
      <Header title="Bảng xếp hạng" subtitle="TOP 100 NGƯỜI GIEO RỪNG" />
      <section className="px-5 pb-10">
        {current && (
          <div className="overflow-hidden rounded-[28px] bg-[#174d38] p-5 text-white shadow-[0_16px_34px_rgba(23,77,56,.2)]">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[.18em] text-white/55">
                  Vị trí hiện tại
                </p>
                <div className="mt-1 flex items-end gap-2">
                  <b className="font-serif text-4xl">#{current.rank}</b>
                  <span className="mb-1 rounded-full bg-white/10 px-2 py-1 text-[9px] font-bold">
                    {current.tier}
                  </span>
                </div>
              </div>
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#d7b565] text-[#173e2f]">
                <Icon name="trophy" size={25} />
              </div>
            </div>
            <div className="mt-5 flex justify-between text-[10px]">
              <span>{current.focusMinutes.toLocaleString('vi-VN')} phút tập trung</span>
              <span>
                {current.nextTier
                  ? `Còn ${current.minutesToNext.toLocaleString('vi-VN')} phút đến ${current.nextTier}`
                  : 'Đã đạt cấp cao nhất'}
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-[#d7b565]"
                style={{ width: `${current.progress}%` }}
              />
            </div>
          </div>
        )}
        <div className="mt-5 rounded-[24px] bg-[#eef3ed] p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-bold">Lộ trình cấp bậc</h2>
            <span className="text-[9px] font-bold uppercase tracking-wider text-[#7d8b83]">
              Tổng thời gian
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {ranking.tiers.map((tier, index) => (
              <div
                key={tier.name}
                className={`flex items-center gap-2 rounded-2xl px-3 py-2.5 ${current?.tier === tier.name ? 'bg-[#174d38] text-white' : 'bg-white text-[#315140]'}`}
              >
                <span
                  className={`grid h-7 w-7 place-items-center rounded-full text-[10px] font-black ${current?.tier === tier.name ? 'bg-[#d7b565] text-[#173e2f]' : 'bg-[#e5eee4]'}`}
                >
                  {index + 1}
                </span>
                <div>
                  <b className="block text-[11px]">{tier.name}</b>
                  <span
                    className={`text-[8px] ${current?.tier === tier.name ? 'text-white/60' : 'text-[#8b968f]'}`}
                  >
                    {tier.minMinutes === 0
                      ? 'Khởi đầu'
                      : `${Math.round(tier.minMinutes / 60).toLocaleString('vi-VN')} giờ`}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-6 grid grid-cols-3 items-end gap-2">
          {[ranking.top[1], ranking.top[0], ranking.top[2]].map(
            (entry, index) =>
              entry && (
                <article
                  key={entry.id}
                  className={`rounded-[22px] border border-[#e3e9e2] bg-white px-2 pb-4 pt-3 text-center shadow-sm ${index === 1 ? 'min-h-[164px]' : 'min-h-[146px]'}`}
                >
                  <span
                    className={`mx-auto grid h-9 w-9 place-items-center rounded-full text-sm font-black ${medals[index === 1 ? 0 : index === 0 ? 1 : 2]}`}
                  >
                    {entry.rank}
                  </span>
                  <div className="mx-auto mt-3 grid h-11 w-11 place-items-center rounded-full bg-[#e5efe4] font-bold text-[#285b43]">
                    {entry.name
                      .split(/\s+/)
                      .slice(-2)
                      .map((part) => part[0])
                      .join('')}
                  </div>
                  <h3 className="mt-2 truncate text-xs font-bold">{entry.name}</h3>
                  <p className="mt-1 text-[9px] text-[#89958d]">
                    {entry.focusMinutes.toLocaleString('vi-VN')} phút
                  </p>
                </article>
              ),
          )}
        </div>
        <div className="mt-5 overflow-hidden rounded-[24px] border border-[#e5ebe4] bg-white">
          {ranking.top.slice(3).map((entry) => (
            <div
              key={entry.id}
              className={`flex items-center gap-3 border-b border-[#eef1ed] px-4 py-3 last:border-0 ${current?.id === entry.id ? 'bg-[#edf5ea]' : ''}`}
            >
              <span className="w-7 text-center text-xs font-black text-[#75847b]">
                {entry.rank}
              </span>
              <div className="grid h-9 w-9 place-items-center rounded-full bg-[#edf2ec] text-[10px] font-bold text-[#416650]">
                {entry.name
                  .split(/\s+/)
                  .slice(-2)
                  .map((part) => part[0])
                  .join('')}
              </div>
              <div className="min-w-0 flex-1">
                <b className="block truncate text-xs">{entry.name}</b>
                <span className="text-[9px] text-[#8b968f]">
                  {entry.tier} · {entry.streak} ngày
                </span>
              </div>
              <b className="text-[10px] text-[#315f49]">
                {entry.focusMinutes.toLocaleString('vi-VN')}p
              </b>
            </div>
          ))}
        </div>
      </section>
    </>
  )
}

const plantCatalog = [
  { id: 'morning_sprout', name: 'Mầm ban mai', price: 250, variant: 1, vip: false, rare: false },
  { id: 'green_pine', name: 'Tùng xanh', price: 480, variant: 0, vip: false, rare: false },
  { id: 'silver_leaf', name: 'Lá bạc', price: 700, variant: 2, vip: false, rare: false },
  { id: 'night_sakura', name: 'Sakura đêm', price: 0, variant: 3, vip: true, rare: true },
  { id: 'golden_ancient', name: 'Cổ thụ vàng', price: 0, variant: 1, vip: true, rare: true },
  { id: 'aurora_forest', name: 'Rừng cực quang', price: 0, variant: 2, vip: true, rare: true },
] as const

function PlantArtwork({
  plant,
  imageUrl,
  size,
}: {
  plant: (typeof plantCatalog)[number]
  imageUrl?: string
  size: number
}) {
  const [imageError, setImageError] = useState(false)

  if (!imageUrl) return <PlantSvg plantId={plant.id} stage={2} size={size} animated={false} />
  if (imageError) {
    return (
      <div
        role="img"
        aria-label={`Không tải được ảnh ${plant.name}`}
        className="grid place-items-center text-[10px] font-semibold text-[#b3574a]"
        style={{ width: size, height: size }}
      >
        Lỗi ảnh
      </div>
    )
  }

  return (
    <img
      src={imageUrl}
      alt={plant.name}
      onError={() => setImageError(true)}
      className="object-contain"
      style={{ width: size, height: size }}
    />
  )
}

function Garden({
  ownedPlantIds,
  favoritePlantIds,
  plantImages,
  onToggleFavorite,
}: {
  ownedPlantIds: string[]
  favoritePlantIds: string[]
  plantImages: Record<string, string>
  onToggleFavorite: (plantId: string) => Promise<void>
}) {
  const [filter, setFilter] = useState('Tất cả')
  const [pendingPlantId, setPendingPlantId] = useState('')
  const ownedPlants = plantCatalog.filter((plant) => ownedPlantIds.includes(plant.id))
  const visiblePlants =
    filter === 'Hiếm'
      ? ownedPlants.filter((plant) => plant.rare)
      : filter === 'Yêu thích'
        ? ownedPlants.filter((plant) => favoritePlantIds.includes(plant.id))
        : ownedPlants
  return (
    <>
      <Header title="Khu vườn" subtitle="BỘ SƯU TẬP CỦA BẠN" />
      <section className="px-5 pb-8">
        <div className="relative mt-1 overflow-hidden rounded-[28px] bg-[#174d38] p-5 text-white">
          <div className="relative z-10">
            <p className="text-[10px] uppercase tracking-[.18em] text-white/55">Khu rừng của bạn</p>
            <div className="mt-2 font-serif text-3xl">{ownedPlants.length} cây</div>
            <p className="mt-1 text-xs text-white/60">Cây đã mua sẽ được lưu trong tài khoản</p>
          </div>
          <div className="absolute -bottom-6 right-1">
            <Tree size={125} variant={1} />
          </div>
        </div>
        <div className="mt-5 flex gap-2">
          {['Tất cả', 'Hiếm', 'Yêu thích'].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded-full px-4 py-2 text-xs font-semibold ${filter === f ? 'bg-[#174d38] text-white' : 'bg-[#edf1ec] text-[#6b7b72]'}`}
            >
              {f}
            </button>
          ))}
        </div>
        {visiblePlants.length > 0 ? (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {visiblePlants.map((plant) => (
            <article
              key={plant.id}
              className="relative overflow-hidden rounded-[24px] border border-[#e5ebe4] bg-white p-3 text-center shadow-[0_5px_18px_rgba(38,67,51,.04)]"
            >
              <button
                type="button"
                aria-label={
                  favoritePlantIds.includes(plant.id)
                    ? `Bỏ ${plant.name} khỏi yêu thích`
                    : `Đánh dấu ${plant.name} yêu thích`
                }
                aria-pressed={favoritePlantIds.includes(plant.id)}
                disabled={Boolean(pendingPlantId)}
                onClick={async () => {
                  setPendingPlantId(plant.id)
                  try {
                    await onToggleFavorite(plant.id)
                  } finally {
                    setPendingPlantId('')
                  }
                }}
                className={`absolute left-2 top-2 z-10 grid h-8 w-8 place-items-center rounded-full bg-white/95 shadow-sm disabled:opacity-60 ${
                  favoritePlantIds.includes(plant.id) ? 'text-[#d06a56]' : 'text-[#8b978f]'
                }`}
              >
                <Icon
                  name="star"
                  size={17}
                  className={favoritePlantIds.includes(plant.id) ? 'fill-current' : ''}
                />
              </button>
              {plant.rare && (
                <span className="absolute right-2 top-2 rounded-full bg-[#f7e8c6] px-2 py-1 text-[8px] font-bold text-[#9a6b25]">
                  HIẾM
                </span>
              )}
              <div className="mx-auto grid h-28 place-items-center rounded-[18px] bg-[#f0f4ed]">
                <PlantArtwork
                  key={`${plant.id}:${plantImages[plant.id] ?? ''}`}
                  plant={plant}
                  imageUrl={plantImages[plant.id]}
                  size={95}
                />
              </div>
              <h3 className="mt-3 text-sm font-bold text-[#214b39]">{plant.name}</h3>
              <p className="mt-1 text-[10px] text-[#8a968f]">Đã sở hữu</p>
            </article>
          ))}
          </div>
        ) : (
          <p className="mt-4 rounded-2xl bg-white px-4 py-6 text-center text-sm text-[#819087]">
            {filter === 'Yêu thích'
              ? 'Bạn chưa đánh dấu cây yêu thích.'
              : filter === 'Hiếm' && ownedPlants.length > 0
                ? 'Khu vườn chưa có cây hiếm.'
                : 'Chưa có cây trong bộ sưu tập. Ghé cửa hàng để mua cây đầu tiên nhé.'}
          </p>
        )}
      </section>
    </>
  )
}

function Shop({
  onVip,
  isVip,
  wallet,
  plantImages,
  onWalletChange,
  onNotify,
  onNotificationsChanged,
}: {
  onVip: () => void
  isVip: boolean
  wallet: WalletView
  plantImages: Record<string, string>
  onWalletChange: (wallet: WalletView) => void
  onNotify: (message: string) => void
  onNotificationsChanged: () => void
}) {
  const [tab, setTab] = useState<'coin' | 'vip'>('coin')
  const [pendingId, setPendingId] = useState('')
  const [claiming, setClaiming] = useState(false)
  const [error, setError] = useState('')
  const buyPlant = async (plantId: string) => {
    setPendingId(plantId)
    setError('')
    const result = await purchasePlant(plantId)
    setPendingId('')
    if (!result.success) {
      setError(result.error)
      return
    }
    onWalletChange(result.data.wallet)
    onNotificationsChanged()
    onNotify(`Đã mua ${result.data.plant.name}! Cây đã được thêm vào khu vườn.`)
  }
  const claimReward = async () => {
    setClaiming(true)
    setError('')
    const result = await claimDailyReward()
    setClaiming(false)
    if (!result.success) {
      setError(result.error)
      return
    }
    onWalletChange(result.data.wallet)
    onNotificationsChanged()
    onNotify(`Đã nhận ${result.data.reward} Xu điểm danh hôm nay!`)
  }
  return (
    <>
      <Header title="Cửa hàng" subtitle="ƯƠM MẦM MỚI" />
      <section className="px-5 pb-8">
        <div className="flex items-center justify-between rounded-[24px] bg-[#eaf1e8] p-4">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-[#75877c]">Số dư hiện tại</p>
            <div className="mt-1 flex items-center gap-2 text-xl font-bold text-[#214b39]">
              <Icon name="coin" size={20} className="text-[#c68f35]" />{' '}
              {wallet.balance.toLocaleString('vi-VN')} Xu
            </div>
          </div>
          <button
            disabled={claiming || wallet.dailyRewardClaimed}
            onClick={claimReward}
            className="rounded-xl bg-white px-3 py-2 text-[10px] font-bold text-[#315f49] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {wallet.dailyRewardClaimed ? 'Đã nhận hôm nay' : claiming ? 'Đang nhận...' : 'Nhận 200 Xu'}
          </button>
        </div>
        <div className="my-5 grid grid-cols-2 rounded-2xl bg-[#edf1ec] p-1">
          {[
            ['coin', 'Bằng Xu'],
            ['vip', 'Đặc biệt VIP'],
          ].map(([k, l]) => (
            <button
              key={k}
              onClick={() => setTab(k as 'coin' | 'vip')}
              className={`rounded-xl py-2.5 text-xs font-bold ${tab === k ? 'bg-white text-[#174d38] shadow-sm' : 'text-[#7c8981]'}`}
            >
              {l}
            </button>
          ))}
        </div>
        {tab === 'vip' && (
          <div className="relative mb-4 overflow-hidden rounded-[24px] bg-[#173f31] p-5 text-white">
            <div className="relative z-10 max-w-[220px]">
              <span className="text-[9px] font-bold tracking-[.18em] text-[#dbc274]">
                FOCUST VIP
              </span>
              <h3 className="mt-2 font-serif text-2xl">Mở khóa khu rừng diệu kỳ</h3>
              <button
                onClick={onVip}
                disabled={isVip}
                className="mt-4 rounded-xl bg-[#dbc274] px-4 py-2.5 text-[10px] font-bold text-[#173f31]"
              >
                {isVip ? 'VIP đã kích hoạt' : 'Khám phá gói VIP'}
              </button>
            </div>
            <div className="absolute -bottom-5 -right-1">
              <Tree size={115} variant={3} />
            </div>
          </div>
        )}
        {error && (
          <p role="alert" className="mb-4 rounded-xl bg-[#fff0ed] px-3 py-2 text-xs text-[#b3574a]">
            {error}
          </p>
        )}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {plantCatalog
            .filter((plant) => (tab === 'vip' ? plant.vip : !plant.vip))
            .map((plant) => {
              const owned = wallet.ownedPlantIds.includes(plant.id) || (plant.vip && isVip)
              return (
              <article key={plant.id} className="rounded-[23px] border border-[#e4eae3] bg-white p-3">
                <div className="relative grid h-28 place-items-center rounded-[17px] bg-[#f1f4ee]">
                  <PlantArtwork
                    key={`${plant.id}:${plantImages[plant.id] ?? ''}`}
                    plant={plant}
                    imageUrl={plantImages[plant.id]}
                    size={90}
                  />
                  {plant.vip && !isVip && (
                    <span className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-white/90 text-[#a3762e]">
                      <Icon name="lock" size={13} />
                    </span>
                  )}
                </div>
                <h3 className="mt-3 text-sm font-bold text-[#214b39]">{plant.name}</h3>
                <button
                  disabled={pendingId === plant.id || owned}
                  onClick={() =>
                    plant.vip ? (!isVip && onVip()) : void buyPlant(plant.id)
                  }
                  className="mt-2 flex w-full items-center justify-center gap-1 rounded-xl bg-[#eef3ed] py-2 text-[10px] font-bold text-[#37634d] disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {plant.vip ? (
                    isVip ? 'Đã mở khóa' : 'Mở bằng VIP'
                  ) : owned ? (
                    'Đã sở hữu'
                  ) : pendingId === plant.id ? (
                    'Đang mua...'
                  ) : (
                    <>
                      <Icon name="coin" size={13} className="text-[#bd8936]" />
                      {plant.price} Xu
                    </>
                  )}
                </button>
              </article>
              )
            })}
        </div>
      </section>
    </>
  )
}

function Account({
  onLogout,
  onVip,
  user,
  wallet,
  goals,
  demoMode,
  notificationSettings,
  onProfileUpdated,
  onGoalsUpdated,
  onDemoAccountUpdated,
  onNotificationSettingsUpdated,
}: {
  onLogout: () => void
  onVip: () => void
  user: AppUserView
  wallet: WalletView
  goals: GoalSettingsView
  demoMode: boolean
  notificationSettings: NotificationSettingsView
  onProfileUpdated: (user: AppUserView) => void
  onGoalsUpdated: (goals: GoalSettingsView) => void
  onDemoAccountUpdated: (data: {
    account: DemoAccountView
    ranking: RankingView
  }) => void
  onNotificationSettingsUpdated: (settings: NotificationSettingsView) => void
}) {
  const [activeSection, setActiveSection] = useState<AccountSection | null>(null)
  const initials = user.name
    .split(/\s+/)
    .slice(-2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
  if (activeSection) {
    return (
      <AccountDetail
        section={activeSection}
        user={user}
        goals={goals}
        notificationSettings={notificationSettings}
        onBack={() => setActiveSection(null)}
        onProfileUpdated={onProfileUpdated}
        onGoalsUpdated={onGoalsUpdated}
        onDemoAccountUpdated={onDemoAccountUpdated}
        onNotificationSettingsUpdated={onNotificationSettingsUpdated}
      />
    )
  }
  return (
    <>
      <Header title="Tài khoản" subtitle="KHÔNG GIAN CỦA BẠN" />
      <section className="px-5 pb-10">
        <div className="flex items-center gap-4 rounded-[26px] bg-white p-4 shadow-[0_8px_28px_rgba(35,66,49,.06)]">
          <div className="grid h-16 w-16 place-items-center rounded-full bg-[#dcebdd] font-serif text-2xl font-bold text-[#275a43]">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-serif text-xl font-semibold">{user.name}</h2>
            <p className="truncate text-xs text-[#839087]">
              @{user.username} · {user.email}
            </p>
            <span className="mt-2 inline-block rounded-full bg-[#edf3e9] px-2 py-1 text-[9px] font-bold text-[#4e745f]">
              THÀNH VIÊN XANH
            </span>
            {user.isVip && (
              <span className="ml-2 mt-2 inline-block rounded-full bg-[#fff3ce] px-2 py-1 text-[9px] font-bold text-[#96712a]">
                VIP
              </span>
            )}
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="rounded-[22px] bg-[#fff6e7] p-4">
            <Icon name="coin" className="text-[#b9812e]" />
            <b className="mt-3 block text-lg">{wallet.balance.toLocaleString('vi-VN')}</b>
            <p className="text-[9px] text-[#8c816d]">Số dư Xu</p>
          </div>
          <div className="rounded-[22px] bg-[#eaf2e8] p-4">
            <Icon name="clock" className="text-[#3f7258]" />
            <b className="mt-3 block text-lg">{Math.floor(user.focusMinutes / 60)}h</b>
            <p className="text-[9px] text-[#748279]">Tập trung</p>
          </div>
          <div className="rounded-[22px] bg-[#fff2dc] p-4">
            <Icon name="flame" className="text-[#b36a2e]" />
            <b className="mt-3 block text-lg">{user.streak}</b>
            <p className="text-[9px] text-[#8c694d]">Ngày liên tục</p>
          </div>
        </div>
        <button
          onClick={() => !user.isVip && onVip()}
          disabled={user.isVip}
          className="relative mt-4 flex w-full items-center overflow-hidden rounded-[24px] bg-[#173f31] p-5 text-left text-white disabled:cursor-default"
        >
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#d4b663] text-[#173f31]">
            <Icon name="shield" />
          </div>
          <div className="ml-3 flex-1">
            <b className="font-serif text-lg">
              {user.isVip ? 'Focust VIP đã kích hoạt' : 'Nâng cấp Focust VIP'}
            </b>
            <p className="text-[10px] text-white/55">
              {user.isVip ? 'Đã mở khóa các cây VIP' : 'Mở khóa cây hiếm và báo cáo sâu'}
            </p>
          </div>
          {!user.isVip && <Icon name="chevron" size={18} />}
        </button>
        <div className="mt-5 overflow-hidden rounded-[22px] border border-[#e5ebe4] bg-white">
          {[
            ['profile', 'Hồ sơ cá nhân', 'user'],
            ['goals', 'Mục tiêu học tập', 'target'],
            ['devices', 'Thiết bị IoT', 'shield'],
            ['notifications', 'Cài đặt thông báo', 'bell'],
          ].map(([section, title, icon]) => (
              <button
                key={section}
                onClick={() => setActiveSection(section as AccountSection)}
                className="flex w-full items-center border-b border-[#eef1ed] px-4 py-4 text-left text-sm last:border-0"
              >
                <span className="mr-3 grid h-8 w-8 place-items-center rounded-xl bg-[#f0f4ef] text-[#4d715e]">
                  <Icon name={icon as IconName} size={16} />
                </span>
                <span className="flex-1 font-semibold text-[#315140]">{title}</span>
                <Icon name="chevron" size={16} className="text-[#9aa49e]" />
              </button>
            ))}
          {demoMode && (
            <button
              onClick={() => setActiveSection('demo')}
              className="flex w-full items-center border-t border-[#eef1ed] px-4 py-4 text-left text-sm"
            >
              <span className="mr-3 grid h-8 w-8 place-items-center rounded-xl bg-[#fff2dc] text-[#a56a2e]">
                <Icon name="flame" size={16} />
              </span>
              <span className="flex-1 font-semibold text-[#315140]">Dữ liệu demo</span>
              <Icon name="chevron" size={16} className="text-[#9aa49e]" />
            </button>
          )}
        </div>
        <button
          onClick={onLogout}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl border border-[#efd9d5] py-4 text-sm font-bold text-[#b3574a]"
        >
          <Icon name="logout" size={18} />
          Đăng xuất
        </button>
        <p className="mt-5 text-center text-[9px] text-[#a0aaa4]">
          Focust v1.0.0 · Đồng bộ với Forest Pot
        </p>
      </section>
    </>
  )
}

function AccountDetail({
  section,
  user,
  goals,
  notificationSettings,
  onBack,
  onProfileUpdated,
  onGoalsUpdated,
  onDemoAccountUpdated,
  onNotificationSettingsUpdated,
}: {
  section: AccountSection
  user: AppUserView
  goals: GoalSettingsView
  notificationSettings: NotificationSettingsView
  onBack: () => void
  onProfileUpdated: (user: AppUserView) => void
  onGoalsUpdated: (goals: GoalSettingsView) => void
  onDemoAccountUpdated: (data: {
    account: DemoAccountView
    ranking: RankingView
  }) => void
  onNotificationSettingsUpdated: (settings: NotificationSettingsView) => void
}) {
  const [name, setName] = useState(user.name)
  const [username, setUsername] = useState(user.username)
  const [dailyMinutes, setDailyMinutes] = useState(String(goals.dailyMinutes))
  const [monthlyHours, setMonthlyHours] = useState(String(goals.monthlyHours))
  const [settings, setSettings] = useState(notificationSettings)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [usbScan, setUsbScan] =
    useState<Awaited<ReturnType<typeof scanUsbDevices>> | null>(null)
  const [usbScanning, setUsbScanning] = useState(false)
  const [usbError, setUsbError] = useState('')
  const applyUsbScan = useCallback((result: Awaited<ReturnType<typeof scanUsbDevices>>) => {
    setUsbScan(result)
  }, [])
  const refreshUsbDevices = useCallback(async () => {
    setUsbScanning(true)
    setUsbError('')
    try {
      applyUsbScan(await scanUsbDevices())
    } catch (scanError) {
      setUsbError(scanError instanceof Error ? scanError.message : 'Chưa thể quét USB.')
    } finally {
      setUsbScanning(false)
    }
  }, [applyUsbScan])
  useEffect(() => {
    if (section !== 'devices') return
    let active = true
    let removeListener: (() => void) | undefined
    const initializeUsbScan = async () => {
      try {
        await refreshUsbDevices()
        if (!active) return
        const listener = await listenForUsbDeviceChanges((result) => {
          if (!active) return
          applyUsbScan({
            ...result,
            supported: result.usbHostSupported,
            note: result.usbHostSupported
              ? 'Thiết bị USB-C/OTG được cập nhật theo trạng thái cắm/rút.'
              : 'Điện thoại này không hỗ trợ USB Host/OTG.',
          })
        })
        if (!active) {
          if (listener) void listener.remove()
          return
        }
        if (listener) removeListener = () => void listener.remove()
        const currentScan = await scanUsbDevices()
        if (active) applyUsbScan(currentScan)
      } catch (scanError) {
        if (active) {
          setUsbError(scanError instanceof Error ? scanError.message : 'Chưa thể quét USB.')
        }
      }
    }
    void initializeUsbScan()
    return () => {
      active = false
      removeListener?.()
    }
  }, [applyUsbScan, refreshUsbDevices, section])
  const title = {
    profile: 'Hồ sơ cá nhân',
    goals: 'Mục tiêu học tập',
    devices: 'Thiết bị IoT',
    notifications: 'Cài đặt thông báo',
    demo: 'Dữ liệu demo',
  }[section]

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setPending(true)
    setError('')
    if (section === 'profile') {
      const result = await updateAccountProfile({ name, username })
      setPending(false)
      if (!result.success) {
        setError(result.error)
        return
      }
      onProfileUpdated(result.data)
      onBack()
      return
    }
    if (section === 'goals') {
      const result = await updateGoalSettings({
        dailyMinutes: Number(dailyMinutes),
        monthlyHours: Number(monthlyHours),
      })
      setPending(false)
      if (!result.success) {
        setError(result.error)
        return
      }
      onGoalsUpdated(result.data)
      onBack()
      return
    }
    if (section === 'notifications') {
      const result = await updateNotificationSettings(settings)
      setPending(false)
      if (!result.success) {
        setError(result.error)
        return
      }
      onNotificationSettingsUpdated(result.data)
      onBack()
      return
    }
  }

  return (
    <>
      <Header title={title} subtitle="TÀI KHOẢN" />
      <section className="px-5 pb-10">
        <button
          type="button"
          onClick={onBack}
          className="mb-4 flex items-center gap-2 text-xs font-bold text-[#557163]"
        >
          <Icon name="arrow" size={16} />
          Quay lại tài khoản
        </button>
        {section === 'demo' ? (
          <DemoAdminPanel onUpdated={onDemoAccountUpdated} />
        ) : section === 'devices' ? (
          <div className="rounded-[24px] border border-[#e5ebe4] bg-white p-5">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#edf3e9] text-[#3d7055]">
              <Icon name="shield" size={22} />
            </div>
            <h2 className="mt-4 font-serif text-lg font-semibold">Quét thiết bị qua cổng sạc</h2>
            <p className="mt-2 text-sm leading-6 text-[#748279]">
              Cắm thiết bị bằng cáp dữ liệu USB-C/OTG. Android sẽ tự quét thiết bị khi mở mục này;
              bạn cũng có thể quét lại bên dưới.
            </p>
            <button
              type="button"
              onClick={() => void refreshUsbDevices()}
              disabled={usbScanning}
              className="mt-4 h-11 w-full rounded-xl bg-[#174d38] text-sm font-bold text-white disabled:opacity-55"
            >
              {usbScanning ? 'Đang quét...' : 'Quét lại cổng USB'}
            </button>
            {usbError && (
              <p role="alert" className="mt-3 rounded-xl bg-[#fff0ed] p-3 text-xs text-[#b3574a]">
                {usbError}
              </p>
            )}
            {usbScan && (
              <>
                <p className="mt-3 rounded-xl bg-[#f2f5ef] p-3 text-xs leading-5 text-[#6d7f73]">
                  {usbScan.note}
                </p>
                {usbScan.supported && usbScan.devices.length === 0 && (
                  <p className="mt-3 text-center text-xs text-[#839087]">
                    Chưa phát hiện thiết bị USB nào.
                  </p>
                )}
                {usbScan.devices.map((device) => (
                  <div
                    key={device.deviceName}
                    className="mt-3 rounded-xl border border-[#e5ebe4] bg-[#fbfcfa] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <b className="block text-sm text-[#315140]">
                        {device.productName || device.manufacturerName || 'Thiết bị'}
                      </b>
                      <span className="shrink-0 rounded-full bg-[#eaf2e8] px-2 py-1 text-[9px] font-bold text-[#3d7055]">
                        Đang kết nối
                      </span>
                    </div>
                    <span className="mt-1 block text-[10px] text-[#839087]">
                      {device.productName
                        ? `Model: ${device.productName} · `
                        : 'Model không được thiết bị cung cấp · '}
                      VID:PID {device.vendorId.toString(16).padStart(4, '0')}:
                      {device.productId.toString(16).padStart(4, '0')}
                      {' · '}
                      {device.interfaceCount} giao diện
                    </span>
                    <span className="mt-1 block text-[10px] text-[#839087]">
                      {device.permissionGranted
                        ? 'Quyền truy cập USB đã được cấp.'
                        : 'Chưa cấp quyền truy cập USB cho Focust.'}
                    </span>
                  </div>
                ))}
                <p className="mt-3 text-[10px] leading-5 text-[#839087]">
                  Danh sách tự cập nhật khi cắm/rút trong lúc màn hình này mở. Tên model chỉ hiện
                  khi thiết bị cung cấp qua USB; đọc/điều khiển cần biết giao thức thiết bị.
                </p>
              </>
            )}
            <p className="mt-3 text-[10px] leading-5 text-[#839087]">
              Quét USB hiện chỉ hỗ trợ bản Android native; iPhone và trình duyệt chưa hỗ trợ.
            </p>
          </div>
        ) : (
          <form
            onSubmit={save}
            className="space-y-4 rounded-[24px] border border-[#e5ebe4] bg-white p-5"
          >
            {section === 'profile' && (
              <>
                <label className="block text-xs font-semibold text-[#557163]">
                  Họ và tên
                  <input
                    className="mt-2 h-12 w-full rounded-xl border border-[#dfe7df] px-3 text-sm text-[#173e2f] outline-none focus:border-[#4f8068] focus:ring-4 focus:ring-[#e5efe5]"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    minLength={2}
                    maxLength={50}
                    required
                  />
                </label>
                <label className="block text-xs font-semibold text-[#557163]">
                  Tên đăng nhập
                  <input
                    className="mt-2 h-12 w-full rounded-xl border border-[#dfe7df] px-3 text-sm text-[#173e2f] outline-none focus:border-[#4f8068] focus:ring-4 focus:ring-[#e5efe5]"
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    minLength={3}
                    maxLength={24}
                    pattern="[A-Za-z0-9._\\-]+"
                    required
                  />
                </label>
                <div className="text-xs text-[#8a968f]">
                  Email đăng nhập: <span className="font-semibold">{user.email}</span>
                </div>
              </>
            )}
            {section === 'goals' && (
              <>
                <label className="block text-xs font-semibold text-[#557163]">
                  Mục tiêu mỗi ngày (phút)
                  <input
                    className="mt-2 h-12 w-full rounded-xl border border-[#dfe7df] px-3 text-sm text-[#173e2f] outline-none focus:border-[#4f8068] focus:ring-4 focus:ring-[#e5efe5]"
                    type="number"
                    min={15}
                    max={1440}
                    step={15}
                    value={dailyMinutes}
                    onChange={(event) => setDailyMinutes(event.target.value)}
                    required
                  />
                </label>
                <label className="block text-xs font-semibold text-[#557163]">
                  Mục tiêu mỗi tháng (giờ)
                  <input
                    className="mt-2 h-12 w-full rounded-xl border border-[#dfe7df] px-3 text-sm text-[#173e2f] outline-none focus:border-[#4f8068] focus:ring-4 focus:ring-[#e5efe5]"
                    type="number"
                    min={1}
                    max={744}
                    value={monthlyHours}
                    onChange={(event) => setMonthlyHours(event.target.value)}
                    required
                  />
                </label>
              </>
            )}
            {section === 'notifications' && (
              <>
                {([
                  ['focusRewards', 'Phiên tập trung và Xu thưởng'],
                  ['dailyRewards', 'Quà điểm danh hằng ngày'],
                  ['shopUpdates', 'Mua cây và cập nhật cửa hàng'],
                ] as const).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center justify-between gap-3 rounded-xl bg-[#f5f7f3] px-3 py-3 text-sm text-[#315140]"
                  >
                    {label}
                    <input
                      type="checkbox"
                      checked={settings[key]}
                      onChange={(event) =>
                        setSettings((current) => ({ ...current, [key]: event.target.checked }))
                      }
                      className="h-5 w-5 accent-[#174d38]"
                    />
                  </label>
                ))}
                <p className="rounded-xl bg-[#fff7e6] p-3 text-xs leading-5 text-[#8a6a2c]">
                  Đây là thông báo trong ứng dụng. Push khi ứng dụng đóng cần cấu hình FCM/APNs và
                  Web Push; Supabase hiện chỉ lưu dữ liệu.
                </p>
              </>
            )}
            {error && (
              <p role="alert" className="rounded-xl bg-[#fff0ed] px-3 py-2 text-xs text-[#b3574a]">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={pending}
              className="h-12 w-full rounded-xl bg-[#174d38] text-sm font-bold text-white disabled:opacity-55"
            >
              {pending ? 'Đang lưu...' : 'Lưu thay đổi'}
            </button>
          </form>
        )}
      </section>
    </>
  )
}

function BottomNav({ page, setPage }: { page: Page; setPage: (p: Page) => void }) {
  const items: [Page, IconName, string][] = [
    ['home', 'home', 'Trang chủ'],
    ['ranking', 'trophy', 'Xếp hạng'],
    ['social', 'users', 'Bạn bè'],
    ['garden', 'leaf', 'Khu vườn'],
    ['shop', 'store', 'Cửa hàng'],
    ['account', 'user', 'Tài khoản'],
  ]
  return (
    <nav className="sticky bottom-0 z-30 grid grid-cols-6 border-t border-[#e8ece7] bg-white/95 px-1 pb-[max(10px,env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl lg:order-first lg:top-0 lg:flex lg:h-[100dvh] lg:flex-col lg:gap-1 lg:border-r lg:border-t-0 lg:px-4 lg:pt-7">
      <div className="mb-6 hidden px-2 lg:block">
        <AppLogo />
      </div>
      {items.map(([p, i, l]) => (
        <button
          key={p}
          onClick={() => setPage(p)}
          aria-current={page === p ? 'page' : undefined}
          className={`flex flex-col items-center gap-1 py-1 text-[8px] font-semibold transition lg:flex-row lg:gap-3 lg:rounded-2xl lg:px-2 lg:py-1.5 lg:text-sm ${page === p ? 'text-[#174d38] lg:bg-[#e2ede2]' : 'text-[#94a099] lg:hover:bg-[#f0f4ef]'}`}
        >
          <span
            className={`grid h-8 w-11 place-items-center rounded-full ${page === p ? 'bg-[#e2ede2]' : ''}`}
          >
            <Icon name={i} size={18} />
          </span>
          {l}
        </button>
      ))}
    </nav>
  )
}

function AppNotice({ message, onClose }: { message: string; onClose: () => void }) {
  useEffect(() => {
    const timer = window.setTimeout(onClose, 3500)
    return () => window.clearTimeout(timer)
  }, [message, onClose])
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-4 top-[calc(1rem+env(safe-area-inset-top))] z-[70] mx-auto flex max-w-[420px] items-center gap-3 rounded-2xl bg-[#174d38] px-4 py-3 text-sm font-semibold text-white shadow-xl"
    >
      <Icon name="check" size={18} className="shrink-0 text-[#d8bb64]" />
      <span className="min-w-0 flex-1">{message}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Đóng thông báo"
        className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/10"
      >
        <Icon name="x" size={14} />
      </button>
    </div>
  )
}

function WarningModal({
  type,
  app,
  onClose,
}: {
  type: 'yellow' | 'red'
  app: string
  onClose: () => void
}) {
  const red = type === 'red'
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#112d23]/55 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[420px] rounded-[30px] bg-[#fbfcf9] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`mx-auto grid h-16 w-16 place-items-center rounded-full ${red ? 'bg-[#fde9e5] text-[#bc574a]' : 'bg-[#fff3da] text-[#b37a24]'}`}
        >
          {red ? <Tree size={58} variant={0} muted /> : <Icon name="clock" size={28} />}
        </div>
        <div className="mt-4 text-center">
          <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#9aa39d]">
            {red ? 'Vùng đỏ' : 'Vùng vàng'}
          </p>
          <h2 className="mt-2 font-serif text-[26px] font-semibold text-[#173e2f]">
            {red ? 'Cây đang héo dần' : 'Bạn thật sự muốn rời đi?'}
          </h2>
          <p className="mx-auto mt-2 max-w-[310px] text-sm leading-6 text-[#758079]">
            {red
              ? `Bạn vừa mở ${app}. Quay lại tập trung ngay để bảo vệ cây non của mình.`
              : `${app} có thể làm gián đoạn phiên học. Hãy dành một nhịp để nhớ lại mục tiêu hôm nay.`}
          </p>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button
            onClick={onClose}
            className="rounded-2xl bg-[#174d38] py-3.5 text-xs font-bold text-white"
          >
            Dừng lại
          </button>
          <button
            onClick={onClose}
            className="rounded-2xl border border-[#e0e5df] bg-white py-3.5 text-xs font-bold text-[#6f7b74]"
          >
            Tiếp tục
          </button>
        </div>
      </div>
    </div>
  )
}

// Bỏ cuộc: ném dislike, cà chua, trứng từ hai bên màn hình vào giữa.
function ThrowBurst({ onDone }: { onDone: () => void }) {
  const items = useMemo(
    () =>
      Array.from({ length: 26 }, (_, i) => {
        const fromLeft = i % 2 === 0
        return {
          emoji: ['👎', '🍅', '🥚', '👎', '🍅', '🥚', '😖'][i % 7],
          top: 10 + Math.random() * 70,
          fromLeft,
          dx: (fromLeft ? 1 : -1) * (35 + Math.random() * 30),
          rot: (Math.random() - 0.5) * 720,
          delay: Math.random() * 0.9,
          size: 26 + Math.random() * 22,
        }
      }),
    [],
  )
  useEffect(() => {
    const id = window.setTimeout(onDone, 2600)
    return () => window.clearTimeout(id)
  }, [onDone])
  return (
    <div className="pointer-events-none fixed inset-0 z-[60] overflow-hidden" aria-hidden="true">
      {items.map((item, i) => (
        <span
          key={i}
          className="throw-item absolute"
          style={
            {
              top: `${item.top}%`,
              [item.fromLeft ? 'left' : 'right']: '-60px',
              fontSize: item.size,
              animationDelay: `${item.delay}s`,
              '--dx': `${item.dx}vw`,
              '--rot': `${item.rot}deg`,
            } as CSSProperties
          }
        >
          {item.emoji}
        </span>
      ))}
    </div>
  )
}

// Hoàn thành: pháo hoa vẽ bằng canvas, tự tắt sau vài giây.
function Fireworks({ onDone }: { onDone: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const resize = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
    }
    resize()
    const colors = ['#d8bb64', '#ff7a59', '#7fd1a0', '#ffffff', '#ffb3c7', '#8ec5ff']
    type Spark = { x: number; y: number; vx: number; vy: number; life: number; color: string }
    const sparks: Spark[] = []
    const burst = () => {
      const x = canvas.width * (0.15 + Math.random() * 0.7)
      const y = canvas.height * (0.12 + Math.random() * 0.4)
      const color = colors[Math.floor(Math.random() * colors.length)]
      for (let i = 0; i < 70; i++) {
        const angle = (Math.PI * 2 * i) / 70
        const speed = 2 + Math.random() * 4
        sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1, color })
      }
    }
    let frame = 0
    let raf = 0
    const tick = () => {
      frame++
      if (frame < 170 && frame % 22 === 1) burst()
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]
        s.x += s.vx
        s.y += s.vy
        s.vy += 0.06
        s.vx *= 0.985
        s.life -= 0.012
        if (s.life <= 0) {
          sparks.splice(i, 1)
          continue
        }
        ctx.globalAlpha = s.life
        ctx.fillStyle = s.color
        ctx.beginPath()
        ctx.arc(s.x, s.y, 2.6, 0, Math.PI * 2)
        ctx.fill()
      }
      if (frame < 170 || sparks.length) raf = requestAnimationFrame(tick)
      else onDone()
    }
    raf = requestAnimationFrame(tick)
    window.addEventListener('resize', resize)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [onDone])
  return <canvas ref={canvasRef} className="pointer-events-none fixed inset-0 z-[60]" aria-hidden="true" />
}

// Bảng chọn cây để nuôi trong phiên: cây đã có thì chọn được, cây chưa có thì khóa.
function PlantPicker({
  ownedPlantIds,
  selectedId,
  onPick,
  onClose,
}: {
  ownedPlantIds: string[]
  selectedId: string
  onPick: (plantId: string) => void
  onClose: () => void
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#112d23]/60 p-3 backdrop-blur-[2px] sm:items-center"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Chọn cây để nuôi"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[440px] rounded-[28px] bg-[#f8faf6] p-5 text-[#173e2f]"
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#79907f]">Phiên tập trung</p>
            <h2 className="font-serif text-xl font-semibold">Chọn cây để nuôi</h2>
          </div>
          <button
            onClick={onClose}
            className="grid h-9 w-9 place-items-center rounded-full bg-[#edf1ec]"
            aria-label="Đóng"
          >
            <Icon name="x" size={16} />
          </button>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {[{ id: '', name: 'Sồi (mặc định)' }, ...plantCatalog].map((plant) => {
            const owned = plant.id === '' || ownedPlantIds.includes(plant.id)
            const selected = plant.id === selectedId
            return (
              <button
                key={plant.id || 'default'}
                disabled={!owned}
                onClick={() => onPick(plant.id)}
                aria-pressed={selected}
                className={`relative flex flex-col items-center rounded-2xl border-2 p-2 transition ${
                  selected ? 'border-[#174d38] bg-[#e7f1e8]' : 'border-transparent bg-white hover:bg-[#f0f4ef]'
                } disabled:cursor-not-allowed`}
              >
                <span className={owned ? '' : 'opacity-35 grayscale'}>
                  <PlantSvg plantId={plant.id} stage={2} size={72} animated={selected} />
                </span>
                <span className="mt-1 line-clamp-1 text-[11px] font-bold">{plant.name}</span>
                {!owned && (
                  <span className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-white text-[#a3762e] shadow-sm">
                    <Icon name="lock" size={12} />
                  </span>
                )}
                {selected && (
                  <span className="absolute left-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-[#174d38] text-white">
                    <Icon name="check" size={12} />
                  </span>
                )}
              </button>
            )
          })}
        </div>
        <p className="mt-3 text-center text-[11px] text-[#7d8c83]">Cây có ổ khóa: mua ở Cửa hàng để mở.</p>
      </div>
    </div>
  )
}

function CelebrationModal({
  minutes,
  coins,
  plantId,
  gardenName,
  onClose,
  onShare,
}: {
  minutes: number
  coins: number
  plantId: string | null
  gardenName: string | null
  onClose: () => void
  onShare: () => Promise<boolean>
}) {
  const [shared, setShared] = useState(false)
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#112d23]/60 p-6 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Hoàn thành phiên học"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[340px] rounded-[30px] bg-[#173f31] p-6 text-center text-white"
      >
        <div className="mx-auto grid h-36 w-36 place-items-center rounded-full bg-white/10">
          <PlantSvg plantId={plantId} stage={2} size={124} />
        </div>
        <p className="mt-5 text-[10px] font-bold tracking-[.2em] text-[#d8bb64]">HOÀN THÀNH</p>
        <h2 className="mt-2 font-serif text-2xl">Cây đã trưởng thành!</h2>
        <p className="mt-2 text-sm text-white/70">Bạn vừa tập trung {minutes} phút.</p>
        <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-bold">
          <Icon name="coin" size={16} className="text-[#d8bb64]" />
          {coins > 0 ? `+${coins} Xu` : 'Học đủ 25 phút để nhận Xu'}
        </div>
        {gardenName && (
          <p className="mt-3 text-xs text-white/70">Đã trồng vào vườn chung “{gardenName}”.</p>
        )}
        <button
          disabled={shared}
          onClick={async () => setShared(await onShare())}
          className="mt-6 w-full rounded-2xl bg-white/10 py-3 text-sm font-bold text-white disabled:opacity-60"
        >
          {shared ? '✓ Đã chia sẻ lên bảng tin' : 'Chia sẻ với bạn bè'}
        </button>
        <button
          onClick={onClose}
          className="mt-2 w-full rounded-2xl bg-[#d8bb64] py-3.5 text-sm font-bold text-[#173f31]"
        >
          Tiếp tục
        </button>
      </div>
    </div>
  )
}

function VipModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#112d23]/60 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[420px] overflow-hidden rounded-[30px] bg-[#173f31] p-6 text-white"
      >
        <button
          onClick={onClose}
          className="absolute right-4 top-4 z-10 grid h-9 w-9 place-items-center rounded-full bg-white/10"
        >
          <Icon name="x" size={17} />
        </button>
        <div className="absolute -right-5 top-2 opacity-80">
          <Tree size={150} variant={3} />
        </div>
        <p className="text-[10px] font-bold tracking-[.2em] text-[#d8bb64]">FOCUST VIP</p>
        <h2 className="relative mt-3 max-w-[230px] font-serif text-3xl leading-tight">
          Khu rừng không giới hạn
        </h2>
        <div className="relative mt-7 space-y-3">
          {['Mở toàn bộ cây hiếm', 'Thống kê học tập chuyên sâu', 'Đồng bộ nhiều thiết bị IoT'].map(
            (x) => (
              <div key={x} className="flex items-center gap-3 text-xs">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-white/10 text-[#d8bb64]">
                  <Icon name="check" size={14} />
                </span>
                {x}
              </div>
            ),
          )}
        </div>
        <button className="relative mt-6 w-full rounded-2xl bg-[#d8bb64] py-4 text-sm font-bold text-[#173f31]">
          Nâng cấp · 59.000đ / tháng
        </button>
      </div>
    </div>
  )
}

function NotificationCenter({
  notifications,
  onClose,
  onRead,
  onReadAll,
}: {
  notifications: AppNotificationView[]
  onClose: () => void
  onRead: (id: string) => void
  onReadAll: () => void
}) {
  const unreadCount = notifications.filter((notification) => !notification.read).length
  return (
    <div
      className="fixed inset-0 z-[80] bg-black/35"
      role="presentation"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="notifications-title"
        className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[85dvh] w-full max-w-[460px] flex-col rounded-t-[28px] bg-[#f8faf6] pb-[max(16px,env(safe-area-inset-bottom))] shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#e6ebe5] px-5 py-4">
          <div>
            <p className="text-[10px] font-bold tracking-[.18em] text-[#839087]">CẬP NHẬT</p>
            <h2 id="notifications-title" className="mt-1 text-lg font-bold text-[#173e2f]">
              Thông báo
            </h2>
          </div>
          <button
            type="button"
            disabled={!unreadCount}
            onClick={onReadAll}
            className="text-xs font-semibold text-[#4f8068] disabled:text-[#aeb8b0]"
          >
            Đánh dấu đã đọc
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {notifications.length ? (
            <div className="space-y-2">
              {notifications.map((notification) => (
                <button
                  type="button"
                  key={notification.id}
                  onClick={() => !notification.read && onRead(notification.id)}
                  className={`w-full rounded-2xl border p-4 text-left ${
                    notification.read
                      ? 'border-[#e8ece7] bg-white'
                      : 'border-[#d7e5d7] bg-[#eff6ed]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        notification.read ? 'bg-transparent' : 'bg-[#4f8068]'
                      }`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold text-[#244b38]">
                        {notification.title}
                      </span>
                      <span className="mt-1 block text-xs leading-5 text-[#6f7e74]">
                        {notification.message}
                      </span>
                      <time
                        className="mt-2 block text-[10px] text-[#9aa59d]"
                        dateTime={notification.createdAt}
                      >
                        {new Date(notification.createdAt).toLocaleString('vi-VN')}
                      </time>
                    </span>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="grid min-h-40 place-items-center text-center text-sm text-[#839087]">
              Bạn chưa có thông báo nào.
            </div>
          )}
        </div>
      </section>
    </div>
  )
}

export default function FocustApp() {
  const [authed, setAuthed] = useState(false)
  const [loading, setLoading] = useState(true)
  const [demoMode, setDemoMode] = useState(false)
  const [user, setUser] = useState<AppUserView | null>(null)
  const [wallet, setWallet] = useState<WalletView | null>(null)
  const [authPage, setAuthPage] = useState<AuthPage>('login')
  const [page, setPage] = useState<Page>('home')
  const [warning, setWarning] = useState<{ type: 'yellow' | 'red'; app: string } | null>(null)
  const [vip, setVip] = useState(false)
  const [notice, setNotice] = useState('')
  const [tasks, setTasks] = useState<StudyTask[]>([])
  const [apps, setApps] = useState<FocusApp[]>([])
  const [ranking, setRanking] = useState<RankingView | null>(null)
  const [goals, setGoals] = useState<GoalSettingsView>({ dailyMinutes: 180, monthlyHours: 60 })
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettingsView>({
    focusRewards: true,
    dailyRewards: true,
    shopUpdates: true,
  })
  const [notifications, setNotifications] = useState<AppNotificationView[]>([])
  const [plantImages, setPlantImages] = useState<Record<string, string>>({})
  const [favoritePlantIds, setFavoritePlantIds] = useState<string[]>([])
  const [focusProgress, setFocusProgress] =
    useState<FocusProgressView>(normalizeFocusProgress())
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [fireworks, setFireworks] = useState(false)
  const stopFireworks = useCallback(() => setFireworks(false), [])
  const [celebration, setCelebration] = useState<{
    minutes: number
    coins: number
    plantId: string | null
    gardenName: string | null
  } | null>(null)
  const [activeGarden, setActiveGardenState] = useState<ActiveGarden>(() => {
    try {
      return JSON.parse(localStorage.getItem('focust-active-garden') ?? 'null') as ActiveGarden
    } catch {
      return null
    }
  })
  const setActiveGarden = useCallback((garden: ActiveGarden) => {
    setActiveGardenState(garden)
    if (garden) localStorage.setItem('focust-active-garden', JSON.stringify(garden))
    else localStorage.removeItem('focust-active-garden')
  }, [])
  const loadData = useCallback(async () => {
    try {
      const data = await getBootstrap()
      setUser(data.user)
      setDemoMode(data.demoMode)
      setWallet(data.wallet)
      setTasks(data.tasks)
      setApps(data.apps)
      setRanking(data.ranking)
      setGoals(data.goals ?? { dailyMinutes: 180, monthlyHours: 60 })
      setNotificationSettings(
        data.notificationSettings ?? { focusRewards: true, dailyRewards: true, shopUpdates: true },
      )
      setNotifications(data.notifications ?? [])
      setFocusProgress(normalizeFocusProgress(data.focusProgress))
      setFavoritePlantIds(data.favoritePlantIds ?? [])
      setAuthed(true)
    } catch {
      await logoutAppUser()
      setAuthed(false)
      setUser(null)
      setDemoMode(false)
      setWallet(null)
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => {
    if (hasSupabaseSession()) void loadData()
    else setLoading(false)
  }, [loadData])
  useEffect(() => {
    if (!authed || !user) return
    let active = true
    let removeListener: (() => void) | undefined
    let listenerEventVersion = 0
    let previousKeys: Set<string> | null = null
    const getDeviceKeys = (
      devices: Awaited<ReturnType<typeof scanUsbDevices>>['devices'],
    ) => new Set(devices.map((device) => `${device.deviceName}:${device.vendorId}:${device.productId}`))
    const updateUsbSnapshot = (
      devices: Awaited<ReturnType<typeof scanUsbDevices>>['devices'],
      notifyChanges: boolean,
    ) => {
      const currentKeys = getDeviceKeys(devices)
      if (notifyChanges && previousKeys) {
        const connected = devices.filter(
          (device) =>
            !previousKeys?.has(`${device.deviceName}:${device.vendorId}:${device.productId}`),
        )
        const disconnected = [...previousKeys].filter((key) => !currentKeys.has(key))
        if (connected.length) {
          const names = connected.map(
            (device) => device.productName || device.manufacturerName || 'thiết bị USB',
          )
          setNotice(
            connected.length === 1
              ? `Đã kết nối ${names[0]} qua USB-C/OTG.`
              : `Đã kết nối ${connected.length} thiết bị qua USB-C/OTG.`,
          )
        } else if (disconnected.length) {
          setNotice(
            disconnected.length === 1
              ? 'Thiết bị USB đã ngắt kết nối.'
              : `${disconnected.length} thiết bị USB đã ngắt kết nối.`,
          )
        }
      }
      previousKeys = currentKeys
    }
    const initializeUsbNotifications = async () => {
      try {
        const initialScan = await scanUsbDevices()
        if (!active) return
        previousKeys = getDeviceKeys(initialScan.devices)
        const listener = await listenForUsbDeviceChanges((result) => {
          if (active) {
            listenerEventVersion += 1
            updateUsbSnapshot(result.devices, true)
          }
        })
        if (!active) {
          if (listener) void listener.remove()
          return
        }
        if (listener) removeListener = () => void listener.remove()
        const eventVersionBeforeScan = listenerEventVersion
        const currentScan = await scanUsbDevices()
        if (active && listenerEventVersion === eventVersionBeforeScan) {
          updateUsbSnapshot(currentScan.devices, true)
        }
      } catch (error) {
        if (active) {
          setNotice(
            error instanceof Error ? error.message : 'Không thể theo dõi kết nối thiết bị USB.',
          )
        }
      }
    }
    void initializeUsbNotifications()
    return () => {
      active = false
      removeListener?.()
    }
  }, [authed, user?.id])
  useEffect(() => {
    if (page !== 'garden' && page !== 'shop') return
    let cancelled = false
    const loadPlantImages = async () => {
      try {
        const entries = await Promise.all(
          plantCatalog.map(async (plant) => {
            const { data, error } = await supabase.storage
              .from('focust-plant-images')
              .list(plant.id, { limit: 100, sortBy: { column: 'updated_at', order: 'desc' } })
            if (error) throw new Error(`Không thể tải ảnh cây ${plant.name}: ${error.message}`)
            const file = (data ?? []).find((item) => /\.(png|jpe?g|webp)$/i.test(item.name))
            if (!file) return null
            const { data: publicUrl } = supabase.storage
              .from('focust-plant-images')
              .getPublicUrl(`${plant.id}/${file.name}`)
            const version = file.updated_at ?? file.created_at
            const imageUrl = version
              ? `${publicUrl.publicUrl}?v=${encodeURIComponent(version)}`
              : publicUrl.publicUrl
            return [plant.id, imageUrl] as const
          }),
        )
        if (cancelled) return
        setPlantImages(Object.fromEntries(entries.filter((entry) => entry !== null)))
      } catch (error) {
        if (cancelled) return
        setNotice(
          `Không thể tải ảnh cây từ Supabase: ${
            error instanceof Error ? error.message : 'Lỗi kết nối không xác định.'
          }`,
        )
      }
    }
    const refreshWhenActive = () => {
      if (document.visibilityState === 'visible') void loadPlantImages()
    }
    void loadPlantImages()
    window.addEventListener('focus', refreshWhenActive)
    document.addEventListener('visibilitychange', refreshWhenActive)
    return () => {
      cancelled = true
      window.removeEventListener('focus', refreshWhenActive)
      document.removeEventListener('visibilitychange', refreshWhenActive)
    }
  }, [page])
  const refreshNotifications = useCallback(async () => {
    try {
      setNotifications(await getNotifications())
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Chưa thể tải thông báo.')
    }
  }, [])
  const completeSession = useCallback(
    async (minutes: number, taskId: string, plantId: string | null) => {
      try {
        const result = await recordFocusSession({
          minutes,
          taskId,
          plantId,
          gardenId: activeGarden?.id ?? null,
        })
        setUser(result.profile)
        setRanking(result.ranking)
        setWallet(result.wallet)
        setFocusProgress(normalizeFocusProgress(result.focusProgress))
        void refreshNotifications()
        setFireworks(true)
        setCelebration({
          minutes,
          coins: result.coinsAdded,
          plantId,
          gardenName: result.garden?.name ?? null,
        })
      } catch (error) {
        setNotice(error instanceof Error ? error.message : 'Chưa thể lưu phiên học.')
      }
    },
    [activeGarden?.id, refreshNotifications],
  )
  const markRead = useCallback(async (id: string) => {
    try {
      setNotifications(await markNotificationRead(id))
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Chưa thể cập nhật thông báo.')
    }
  }, [])
  const markReadAll = useCallback(async () => {
    try {
      setNotifications(await markAllNotificationsRead())
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Chưa thể cập nhật thông báo.')
    }
  }, [])
  const toggleFavoritePlant = useCallback(
    async (plantId: string) => {
      const nextFavoriteIds = favoritePlantIds.includes(plantId)
        ? favoritePlantIds.filter((id) => id !== plantId)
        : [...favoritePlantIds, plantId]
      const result = await updateFavoritePlants(nextFavoriteIds)
      if (!result.success) {
        setNotice(result.error)
        return
      }
      setFavoritePlantIds(result.data)
      setNotice(
        result.data.includes(plantId)
          ? 'Đã thêm cây vào danh sách yêu thích.'
          : 'Đã bỏ cây khỏi danh sách yêu thích.',
      )
    },
    [favoritePlantIds],
  )
  const accessiblePlantIds = useMemo(
    () =>
      user?.isVip
        ? [
            ...new Set([
              ...(wallet?.ownedPlantIds ?? []),
              ...plantCatalog.filter((plant) => plant.vip).map((plant) => plant.id),
            ]),
          ]
        : wallet?.ownedPlantIds ?? [],
    [user?.isVip, wallet?.ownedPlantIds],
  )
  const body = useMemo(
    () =>
      page === 'home' ? null : page === 'ranking' && ranking ? (
        <Ranking ranking={ranking} />
      ) : page === 'social' && user ? (
        <>
          <Header title="Bạn bè" subtitle="CÙNG HỌC, CÙNG TRỒNG RỪNG" />
          <Social
            currentUserId={user.id}
            activeGarden={activeGarden}
            onActiveGardenChange={setActiveGarden}
            onNotify={setNotice}
          />
        </>
      ) : page === 'garden' ? (
        <Garden
          ownedPlantIds={accessiblePlantIds}
          favoritePlantIds={favoritePlantIds}
          plantImages={plantImages}
          onToggleFavorite={toggleFavoritePlant}
        />
      ) : page === 'shop' ? (
        wallet ? (
          <Shop
            wallet={wallet}
            isVip={user?.isVip === true}
            plantImages={plantImages}
            onWalletChange={setWallet}
            onNotify={setNotice}
            onNotificationsChanged={refreshNotifications}
            onVip={() => setVip(true)}
          />
        ) : (
          <>
            <Header title="Cửa hàng" subtitle="ƯƠM MẦM MỚI" />
            <section className="px-5">
              <p role="alert" className="rounded-2xl bg-[#fff0ed] p-4 text-sm text-[#9e4c42]">
                Cửa hàng cần cập nhật database và Edge Function Supabase trước khi sử dụng.
              </p>
            </section>
          </>
        )
      ) : user ? (
        <Account
          user={user}
          wallet={wallet ?? { balance: 0, ownedPlantIds: [], dailyRewardClaimed: false }}
          goals={goals}
          demoMode={demoMode}
          notificationSettings={notificationSettings}
          onProfileUpdated={(profile) => {
            setUser(profile)
            setNotice('Hồ sơ đã được cập nhật.')
          }}
          onGoalsUpdated={(nextGoals) => {
            setGoals(nextGoals)
            setNotice('Mục tiêu học tập đã được cập nhật.')
          }}
          onDemoAccountUpdated={(data) => {
            setRanking(data.ranking)
            if (data.account.user.id === user.id) {
              setUser({ ...data.account.user, email: user.email })
              setWallet(data.account.wallet)
              setTasks(data.account.tasks)
              setApps(data.account.apps)
              setGoals(data.account.goals)
              setNotificationSettings(data.account.notificationSettings)
              setNotifications(data.account.notifications)
              setFocusProgress(normalizeFocusProgress(data.account.focusProgress))
              setFavoritePlantIds(data.account.favoritePlantIds)
            }
            setNotice('Dữ liệu demo đã được đồng bộ.')
          }}
          onNotificationSettingsUpdated={(settings) => {
            setNotificationSettings(settings)
            setNotice('Cài đặt thông báo đã được cập nhật.')
          }}
          onLogout={async () => {
            await logoutAppUser()
            setUser(null)
            setDemoMode(false)
            setWallet(null)
            setAuthed(false)
          }}
          onVip={() => setVip(true)}
        />
      ) : null,
    [
      accessiblePlantIds,
      activeGarden,
      demoMode,
      favoritePlantIds,
      goals,
      notificationSettings,
      page,
      plantImages,
      ranking,
      refreshNotifications,
      setActiveGarden,
      toggleFavoritePlant,
      user,
      wallet,
    ],
  )
  // Home luôn được giữ trong cây React để phiên đang chạy không mất khi chuyển tab.
  const home = useMemo(
    () => (
        <Home
          apps={apps}
          goals={goals}
          focusProgress={focusProgress}
          name={user?.name ?? ''}
          streak={user?.streak ?? 0}
          ownedPlantIds={accessiblePlantIds}
          tasks={tasks}
          onAppChanged={(changed) =>
            setApps((current) => current.map((app) => (app.id === changed.id ? changed : app)))
          }
          onAppsDetected={setApps}
          onSessionComplete={completeSession}
          onTaskCreated={(task) => setTasks((current) => [...current, task])}
          onTaskUpdated={(updatedTask) =>
            setTasks((current) =>
              current.map((task) => (task.id === updatedTask.id ? updatedTask : task)),
            )
          }
          onWarn={(type, app) => setWarning({ type, app })}
          gardenName={activeGarden?.name ?? null}
        />
    ),
    [activeGarden?.name, accessiblePlantIds, apps, completeSession, focusProgress, goals, tasks, user?.name, user?.streak],
  )
  const notificationContext = useMemo(
    () => ({
      unreadCount: notifications.filter((notification) => !notification.read).length,
      streak: user?.streak ?? 0,
      onOpen: () => setNotificationsOpen(true),
    }),
    [notifications, user?.streak],
  )
  if (loading)
    return (
      <main className="grid min-h-[100dvh] place-items-center bg-[#edf1ed] text-[#174d38]">
        <div className="text-center">
          <AppLogo />
          <p className="mt-4 text-xs text-[#7d8c83]">Đang kết nối Supabase...</p>
        </div>
      </main>
    )
  if (!authed || !user)
    return (
      <AuthScreen
        page={authPage}
        setPage={setAuthPage}
        onAuthenticated={() => {
          setLoading(true)
          void loadData()
          setPage('home')
        }}
      />
    )
  return (
    <NotificationContext.Provider value={notificationContext}>
      <main className="min-h-[100dvh] bg-[#edf1ed] text-[#173e2f]">
        <div className="app-shell mx-auto min-h-[100dvh] max-w-[460px] bg-[#f8faf6] shadow-2xl lg:grid lg:max-w-[1240px] lg:grid-cols-[232px_minmax(0,1fr)]">
          <div className="min-h-[calc(100dvh-70px)] lg:min-h-0 lg:pb-8">
            <div hidden={page !== 'home'}>{home}</div>
            <div className="lg:mx-auto lg:max-w-[980px]">{body}</div>
          </div>
          <BottomNav page={page} setPage={setPage} />
        </div>
        {notice && <AppNotice message={notice} onClose={() => setNotice('')} />}
        {warning && <WarningModal {...warning} onClose={() => setWarning(null)} />}
        {vip && <VipModal onClose={() => setVip(false)} />}
        {fireworks && <Fireworks onDone={stopFireworks} />}
        {celebration && (
          <CelebrationModal
            {...celebration}
            onClose={() => setCelebration(null)}
            onShare={async () => {
              try {
                await sharePost({ text: '', shareLastSession: true })
                return true
              } catch (error) {
                setNotice(error instanceof Error ? error.message : 'Chưa thể chia sẻ.')
                return false
              }
            }}
          />
        )}
        {notificationsOpen && (
          <NotificationCenter
            notifications={notifications}
            onClose={() => setNotificationsOpen(false)}
            onRead={(id) => void markRead(id)}
            onReadAll={() => void markReadAll()}
          />
        )}
      </main>
    </NotificationContext.Provider>
  )
}
