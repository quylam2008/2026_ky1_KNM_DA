import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import {
  consumeRedAppResetRequest,
  HOLO_DONE,
  HOLO_IDLE,
  HOLO_PAUSED,
  HOLO_WILTED,
  startFocusAppMonitoring,
  stopFocusAppMonitoring,
} from './installed-apps'
import {
  createStudyTask,
  updateStudyTask,
  type FocusAppView as FocusApp,
  type StudyTaskView as StudyTask,
} from './supabase-api'
import { Icon } from './icons'
import { PlantSvg } from './plants'
import { allPlants } from './catalog'
import { setPrefs, scenes, soundNames, themes, usePrefs, type SoundId } from './prefs'
import { chime, useSoundMix } from './sound'
import { ChoiceList, Segmented, Sheet, Stepper, TextField, Toggle, btnPrimary, btnSoft } from './ui'
import { colorOfTask, subjectPalette, updateUserData, useUserData } from './userdata'
import { SubjectBadge, SubjectGlyph, iconOfTask, subjectIconIds, subjectIconNames, type SubjectIconId } from './subjects'
import { notifyAt, cancelNotification } from './notify'

type Phase = 'focus' | 'short' | 'long'
type Status = 'idle' | 'running' | 'paused' | 'done'
type Mode = 'timer' | 'stopwatch'
type Saved = {
  phase: Phase
  status: Status
  mode: Mode
  endsAt: number
  remaining: number
  fullSeconds: number
  taskId: string
  plantId: string
  round: number
  pausesUsed: number
  pausedAt: number
  startedAt: number
}

const STOPWATCH_SECONDS = 4 * 60 * 60
const SAVE_KEY = 'focust-running-session'
const MAX_PAUSES = 2
const PAUSE_LIMIT_SECONDS = 5 * 60
const BREAK_NOTIFY_ID = 4201

const breakTips = [
  ['🧘', 'Đứng dậy vươn vai, xoay cổ và vai 30 giây.'],
  ['💧', 'Uống một cốc nước.'],
  ['👀', 'Nhìn ra xa 6 mét trong 20 giây cho mắt nghỉ.'],
  ['🚶', 'Đi lại vài bước, hít thở sâu 5 lần.'],
  ['🍎', 'Ăn nhẹ trái cây hoặc hạt nếu thấy đói.'],
]

const giveUpReasons = ['Mệt, buồn ngủ', 'Có việc gấp', 'Bị điện thoại lôi kéo', 'Chán, mất tập trung', 'Bài khó quá', 'Lý do khác']

const fmt = (seconds: number) => {
  const s = Math.max(0, Math.round(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = String(s % 60).padStart(2, '0')
  return h ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${ss}` : `${String(m).padStart(2, '0')}:${ss}`
}

const ringBackground = (fraction: number, accent: string) =>
  `conic-gradient(${accent} 0deg ${fraction * 360}deg, rgba(255,255,255,.12) ${fraction * 360}deg 360deg)`

const loadSaved = (): Saved | null => {
  try {
    return JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null') as Saved | null
  } catch {
    return null
  }
}

// Giữ màn hình sáng khi đang học (trình duyệt/WebView hỗ trợ Wake Lock).
function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let cancelled = false
    const acquire = () =>
      navigator.wakeLock
        .request('screen')
        .then((sentinel) => {
          if (cancelled) void sentinel.release()
          else lock = sentinel
        })
        .catch(() => {})
    void acquire()
    const onVisible = () => document.visibilityState === 'visible' && void acquire()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
      void lock?.release()
    }
  }, [active])
}

// Úp điện thoại: chỉ coi là "đang úp" khi trục z hướng xuống đất.
function useFaceDown(enabled: boolean) {
  const [faceDown, setFaceDown] = useState(false)
  useEffect(() => {
    if (!enabled) return
    const onMotion = (event: DeviceMotionEvent) => {
      const z = event.accelerationIncludingGravity?.z
      if (typeof z === 'number') setFaceDown(z < -7)
    }
    window.addEventListener('devicemotion', onMotion)
    return () => window.removeEventListener('devicemotion', onMotion)
  }, [enabled])
  return faceDown
}

export type SessionResult = { minutes: number; taskId: string; plantId: string | null }

export default function TimerCard({
  apps,
  tasks,
  availablePlantIds,
  quotes,
  onSessionComplete,
  onSessionFailed,
  onTaskCreated,
  onTaskUpdated,
  resetTrigger,
}: {
  apps: FocusApp[]
  tasks: StudyTask[]
  availablePlantIds: string[]
  quotes: string[]
  resetTrigger: number
  onSessionComplete: (result: SessionResult) => void
  onSessionFailed: (result: SessionResult & { reason: string }) => void
  onTaskCreated: (task: StudyTask) => void
  onTaskUpdated: (task: StudyTask) => void
}) {
  const prefs = usePrefs()
  const userData = useUserData()
  const theme = themes[prefs.theme]
  const pomo = prefs.pomodoro
  const activeTasks = tasks.filter((task) => !userData.archivedTaskIds.includes(task.id))
  const saved = useMemo(loadSaved, [])

  const [mode, setMode] = useState<Mode>(saved?.mode ?? 'timer')
  const [phase, setPhase] = useState<Phase>(saved?.phase ?? 'focus')
  const [status, setStatus] = useState<Status>(saved?.status ?? 'idle')
  const [taskId, setTaskId] = useState(saved?.taskId ?? activeTasks[0]?.id ?? '')
  const [plantId, setPlantId] = useState(saved?.plantId ?? '')
  const [round, setRound] = useState(saved?.round ?? 0)
  const [pausesUsed, setPausesUsed] = useState(saved?.pausesUsed ?? 0)
  const [pausedAt, setPausedAt] = useState(saved?.pausedAt ?? 0)
  const [startedAt, setStartedAt] = useState(saved?.startedAt ?? 0)
  const task = tasks.find((item) => item.id === taskId)
  const [minutes, setMinutes] = useState(task?.durationMinutes ?? 45)
  const focusSeconds = mode === 'stopwatch' ? STOPWATCH_SECONDS : (pomo.enabled ? pomo.focus : minutes) * 60
  const phaseSeconds = phase === 'focus' ? focusSeconds : (phase === 'short' ? pomo.short : pomo.long) * 60
  const [fullSeconds, setFullSeconds] = useState(saved?.fullSeconds ?? phaseSeconds)
  const [remaining, setRemaining] = useState(saved?.remaining ?? phaseSeconds)
  const endsAtRef = useRef(saved?.endsAt ?? 0)
  const [wilted, setWilted] = useState(false)
  const [wiltedStage, setWiltedStage] = useState<0 | 1 | 2>(0)
  // Phiên vừa bỏ cuộc, chờ người dùng chọn lý do rồi mới ghi nhận.
  const pendingFail = useRef<{ minutes: number; taskId: string; plantId: string | null } | null>(null)
  const [waterKey, setWaterKey] = useState(0)
  const lastWaterStep = useRef(-1)
  const [message, setMessage] = useState('')
  const [sheet, setSheet] = useState<'' | 'plant' | 'subject' | 'settings' | 'sound' | 'giveup' | 'schedule' | 'custom'>('')
  const [fullscreen, setFullscreen] = useState(false)
  const [throwing, setThrowing] = useState(false)
  const [faceDownMode, setFaceDownMode] = useState(false)
  const [scheduledAt, setScheduledAt] = useState(() => localStorage.getItem('focust-scheduled-start') ?? '')
  const running = status === 'running'
  const inFocus = phase === 'focus'
  const inSession = inFocus && (status === 'running' || status === 'paused')
  const quote = useMemo(() => quotes[Math.floor(Math.random() * quotes.length)] ?? '', [quotes])

  useSoundMix(prefs.sounds, running)
  useWakeLock(running && prefs.keepAwake)
  const faceDown = useFaceDown(faceDownMode && inSession)

  // Lưu phiên đang chạy để mở lại app vẫn tiếp tục được.
  useEffect(() => {
    if (status === 'idle' && phase === 'focus') localStorage.removeItem(SAVE_KEY)
    else
      localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({ phase, status, mode, endsAt: endsAtRef.current, remaining, fullSeconds, taskId, plantId, round, pausesUsed, pausedAt, startedAt } satisfies Saved),
      )
  }, [fullSeconds, mode, pausedAt, pausesUsed, phase, plantId, remaining, round, startedAt, status, taskId])

  useEffect(() => {
    if (taskId && tasks.some((item) => item.id === taskId)) return
    const first = activeTasks[0]
    setTaskId(first?.id ?? '')
    if (first && status === 'idle') setMinutes(first.durationMinutes)
  }, [activeTasks, status, taskId, tasks])
  useEffect(() => {
    if (plantId && !availablePlantIds.includes(plantId)) setPlantId('')
  }, [availablePlantIds, plantId])
  // Đổi thời lượng khi chưa chạy thì đồng hồ cập nhật theo.
  useEffect(() => {
    if (status !== 'idle') return
    setFullSeconds(phaseSeconds)
    setRemaining(phaseSeconds)
  }, [phaseSeconds, status])

  const stopMonitor = useCallback((holo: number) => {
    void stopFocusAppMonitoring(holo).catch((error) =>
      setMessage(error instanceof Error ? error.message : 'Không thể dừng theo dõi app.'),
    )
  }, [])

  const startPhase = useCallback(
    async (nextPhase: Phase, seconds: number) => {
      endsAtRef.current = Date.now() + seconds * 1000
      setPhase(nextPhase)
      setFullSeconds(seconds)
      setRemaining(seconds)
      setStatus('running')
      setWilted(false)
      setMessage('')
      if (nextPhase === 'focus') {
        setStartedAt(Date.now())
        setPausesUsed(0)
        try {
          const result = await startFocusAppMonitoring(apps, seconds, seconds, plantId)
          setMessage(result.message ?? '')
        } catch (error) {
          setMessage(error instanceof Error ? error.message : 'Không thể bật theo dõi app.')
        }
      } else {
        void notifyAt(BREAK_NOTIFY_ID, 'Hết giờ nghỉ', 'Quay lại trồng cây tiếp nào!', endsAtRef.current)
      }
    },
    [apps, plantId],
  )

  const finishFocus = useCallback(
    (elapsedSeconds: number) => {
      const doneMinutes = Math.max(1, Math.floor(elapsedSeconds / 60))
      stopMonitor(HOLO_DONE)
      chime()
      onSessionComplete({ minutes: doneMinutes, taskId, plantId: plantId || null })
      const nextRound = round + 1
      setRound(pomo.enabled ? nextRound % pomo.rounds : 0)
      if (pomo.enabled && pomo.autoBreak && mode === 'timer') {
        const isLong = nextRound % pomo.rounds === 0
        void startPhase(isLong ? 'long' : 'short', (isLong ? pomo.long : pomo.short) * 60)
      } else {
        setStatus('done')
        setRemaining(0)
      }
    },
    [mode, onSessionComplete, plantId, pomo, round, startPhase, stopMonitor, taskId],
  )

  // Nhịp chính: tính theo mốc kết thúc nên WebView bị hãm ở nền vẫn đúng giờ.
  useEffect(() => {
    if (!running) return
    let checking = false
    const tick = () => {
      if (checking) return
      checking = true
      const left = Math.max(0, Math.ceil((endsAtRef.current - Date.now()) / 1000))
      const check = inFocus ? consumeRedAppResetRequest() : Promise.resolve('')
      void check
        .then((appName) => {
          if (appName) {
            setWiltedStage(stageAt(fullSeconds - left))
            setStatus('idle')
            setWilted(true)
            setRemaining(fullSeconds)
            setMessage(`Bạn rời phiên quá lâu (${appName}), cây đã héo.`)
            stopMonitor(HOLO_WILTED)
            onSessionFailed({ minutes: Math.floor((fullSeconds - left) / 60), taskId, plantId: plantId || null, reason: `Mở ${appName}` })
            return
          }
          setRemaining(left)
        })
        .catch(() => setRemaining(left))
        .finally(() => {
          checking = false
        })
    }
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [fullSeconds, inFocus, onSessionFailed, plantId, running, stopMonitor, taskId])

  useEffect(() => {
    if (!running || remaining > 0) return
    if (inFocus) {
      if (mode === 'stopwatch') finishFocus(fullSeconds)
      else finishFocus(fullSeconds)
    } else {
      chime()
      cancelNotification(BREAK_NOTIFY_ID)
      setPhase('focus')
      setStatus('idle')
      setMessage('Hết giờ nghỉ. Sẵn sàng cho vòng tiếp theo!')
    }
  }, [finishFocus, fullSeconds, inFocus, mode, remaining, running])

  // Tạm dừng có giới hạn: quá 5 phút thì tự chạy tiếp.
  useEffect(() => {
    if (status !== 'paused' || !prefs.limitPauses || !inFocus) return
    const id = window.setInterval(() => {
      if (Date.now() - pausedAt >= PAUSE_LIMIT_SECONDS * 1000) void resume()
    }, 1000)
    return () => window.clearInterval(id)
  })

  // Úp máy: nhấc máy lên thì tạm dừng, úp xuống thì chạy tiếp.
  useEffect(() => {
    if (!faceDownMode || !inSession) return
    if (!faceDown && running) void pause(true)
    if (faceDown && status === 'paused') void resume()
  }, [faceDown])

  // Khôi phục: phiên đã hết giờ trong lúc app đóng thì ghi nhận luôn.
  useEffect(() => {
    if (saved?.status === 'running' && saved.endsAt <= Date.now()) setRemaining(0)
    if (saved?.status === 'running' && saved.endsAt > Date.now() && saved.phase === 'focus')
      setMessage('Đã khôi phục phiên học đang chạy.')
  }, [saved])

  useEffect(() => {
    if (resetTrigger === 0) return
    setStatus('idle')
    setRemaining(fullSeconds)
    stopMonitor(HOLO_IDLE)
  }, [resetTrigger])

  // Hẹn giờ học sẵn: tới giờ thì tự bắt đầu nếu app đang mở.
  useEffect(() => {
    if (!scheduledAt) return
    const id = window.setInterval(() => {
      const [h, m] = scheduledAt.split(':').map(Number)
      const now = new Date()
      if (now.getHours() === h && now.getMinutes() === m && status === 'idle' && taskId) {
        setScheduledAt('')
        localStorage.removeItem('focust-scheduled-start')
        void startPhase('focus', focusSeconds)
      }
    }, 10000)
    return () => window.clearInterval(id)
  }, [focusSeconds, scheduledAt, startPhase, status, taskId])

  const pause = async (auto = false) => {
    if (!auto && prefs.limitPauses && inFocus && pausesUsed >= MAX_PAUSES) {
      setMessage(`Bạn đã dùng hết ${MAX_PAUSES} lần tạm dừng của phiên này.`)
      return
    }
    setStatus('paused')
    setPausedAt(Date.now())
    if (!auto) setPausesUsed((count) => count + 1)
    if (inFocus) stopMonitor(HOLO_PAUSED)
    if (prefs.limitPauses && inFocus && !auto) setMessage('Tạm dừng tối đa 5 phút, sau đó phiên tự chạy tiếp.')
    if (auto) setMessage('Úp điện thoại xuống bàn để tiếp tục.')
  }
  const resume = async () => {
    endsAtRef.current = Date.now() + remaining * 1000
    setStatus('running')
    setMessage('')
    if (inFocus) {
      try {
        await startFocusAppMonitoring(apps, remaining, fullSeconds, plantId)
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'Không thể bật theo dõi app.')
      }
    }
  }
  const mainAction = () => {
    if (running) return void pause()
    if (status === 'paused') return void resume()
    if (prefs.minimal) setFullscreen(true)
    void startPhase('focus', focusSeconds)
  }
  const extend = () => {
    endsAtRef.current += 5 * 60 * 1000
    setFullSeconds((value) => value + 5 * 60)
    setRemaining((value) => value + 5 * 60)
  }
  const skipBreak = () => {
    cancelNotification(BREAK_NOTIFY_ID)
    setPhase('focus')
    setStatus('idle')
    setMessage('')
  }
  // Bỏ cuộc: cây héo ngay ở đúng giai đoạn đang lớn, sau đó mới hỏi lý do (không bắt buộc).
  const giveUp = () => {
    pendingFail.current = { minutes: Math.floor((fullSeconds - remaining) / 60), taskId, plantId: plantId || null }
    setWiltedStage(plantStage)
    setStatus('idle')
    setRemaining(fullSeconds)
    setWilted(true)
    setThrowing(true)
    setFullscreen(false)
    setMessage('Bạn đã bỏ cuộc, cây đã héo. Bắt đầu lại khi sẵn sàng nhé.')
    stopMonitor(HOLO_WILTED)
    setSheet('giveup')
  }
  const recordGiveUp = (reason: string) => {
    setSheet('')
    if (pendingFail.current) onSessionFailed({ ...pendingFail.current, reason })
    pendingFail.current = null
  }

  const elapsed = fullSeconds - remaining
  const shown = mode === 'stopwatch' && inFocus ? elapsed : remaining
  const focusLength = mode === 'stopwatch' ? (task?.durationMinutes ?? 45) * 60 : fullSeconds
  const progress = inFocus ? (status === 'done' ? 1 : Math.min(1, elapsed / focusLength)) : elapsed / fullSeconds
  const plantStage: 0 | 1 | 2 = status === 'done' || progress >= 1 ? 2 : progress >= 0.5 ? 1 : 0
  function stageAt(elapsedSeconds: number): 0 | 1 | 2 {
    const fraction = elapsedSeconds / focusLength
    return fraction >= 1 ? 2 : fraction >= 0.5 ? 1 : 0
  }

  // Tưới cây mỗi khi phiên đi thêm 10%.
  const waterStep = running && inFocus ? Math.floor(progress * 10) : -1
  useEffect(() => {
    if (waterStep > lastWaterStep.current && lastWaterStep.current >= 0 && waterStep < 10) setWaterKey((key) => key + 1)
    lastWaterStep.current = waterStep
  }, [waterStep])

  const ringRef = useRef<HTMLDivElement>(null)
  // Vòng tiến độ vẽ theo giờ thực mỗi khung hình nên chạy mượt.
  useEffect(() => {
    if (!running) return
    let raf = 0
    const draw = () => {
      const left = Math.max(0, (endsAtRef.current - Date.now()) / 1000)
      const total = inFocus ? focusLength : fullSeconds
      const fraction = Math.max(0, Math.min(1, (fullSeconds - left) / total))
      if (ringRef.current) ringRef.current.style.setProperty('--p', String(fraction))
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [focusLength, fullSeconds, inFocus, running])

  const title = wilted
    ? 'Cây đã héo...'
    : !inFocus
      ? phase === 'long'
        ? 'Nghỉ dài, thư giãn nhé'
        : 'Giải lao một chút'
      : running
        ? 'Đang lớn lên...'
        : status === 'paused'
          ? 'Đang tạm dừng'
          : status === 'done'
            ? 'Cây đã trưởng thành!'
            : 'Sẵn sàng gieo hạt?'
  const plantName = allPlants.find((plant) => plant.id === plantId)?.name ?? 'Sồi'
  const activeSounds = (Object.entries(prefs.sounds) as [SoundId, number][]).filter(([, v]) => v > 0)
  const sceneCss = scenes[prefs.scene].css

  const clock = (
    <Clock
      style={prefs.clock}
      ringRef={ringRef}
      progress={progress}
      accent={theme.accent}
      card={theme.card}
      display={fmt(shown)}
      long={shown >= 3600}
      big={fullscreen}
      plant={
        <span className="relative inline-block">
          <PlantSvg
            plantId={plantId}
            stage={wilted ? wiltedStage : inFocus ? plantStage : 2}
            wilted={wilted}
            size={fullscreen ? 170 : 104}
          />
          {waterKey > 0 && running && <WaterBurst key={waterKey} percent={waterStep * 10} />}
        </span>
      }
    />
  )

  if (fullscreen) {
    return (
      <div
        className="fixed inset-0 z-40 flex flex-col items-center justify-center px-6 text-white"
        style={{ background: sceneCss || theme.card }}
      >
        <p className="text-xs font-bold uppercase tracking-[.2em] text-white/55">{task?.name ?? 'Phiên tập trung'}</p>
        <h2 className="mb-6 mt-1 font-serif text-2xl">{title}</h2>
        {clock}
        {quote && <p className="mt-8 max-w-xs text-center text-sm italic text-white/65">“{quote}”</p>}
        <div className="mt-8 flex gap-2">
          <button onClick={mainAction} className="rounded-2xl px-6 py-3 text-sm font-bold text-[#173e2f]" style={{ background: theme.accent }}>
            {running ? 'Tạm dừng' : status === 'paused' ? 'Tiếp tục' : 'Bắt đầu'}
          </button>
          <button onClick={() => setFullscreen(false)} className="rounded-2xl bg-white/12 px-5 py-3 text-sm font-bold">
            Thu nhỏ
          </button>
        </div>
      </div>
    )
  }

  return (
    <section
      className="relative mx-5 overflow-hidden rounded-[30px] px-5 pb-5 pt-5 text-white shadow-[0_18px_40px_rgba(21,69,50,.22)]"
      style={{ background: sceneCss || theme.card }}
    >
      {throwing && <ThrowBurst onDone={() => setThrowing(false)} />}
      <div className="mb-1 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.19em] text-white/55">
            {inFocus ? 'Phiên tập trung' : phase === 'long' ? 'Nghỉ dài' : 'Nghỉ ngắn'}
            {pomo.enabled && (
              <span className="rounded-full bg-white/12 px-2 py-0.5 tracking-normal text-white/80">
                Vòng {Math.min(round + (inFocus ? 1 : 0), pomo.rounds) || pomo.rounds}/{pomo.rounds}
              </span>
            )}
          </p>
          <h2 className="mt-1 font-serif text-[20px] font-medium leading-tight">{title}</h2>
        </div>
        <div className="flex shrink-0 gap-1.5">
          <IconBtn label="Âm thanh nền" active={activeSounds.length > 0} onClick={() => setSheet('sound')}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M9 18V6l10-2v12" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="16.5" cy="16" r="2.5" /></svg>
          </IconBtn>
          <IconBtn label="Toàn màn hình" onClick={() => setFullscreen(true)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
          </IconBtn>
          <IconBtn label="Cài đặt phiên" onClick={() => setSheet('settings')}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></svg>
          </IconBtn>
        </div>
      </div>

      <div className="flex justify-center py-3">{clock}</div>

      {!inFocus ? (
        <BreakPanel
          socialMinutes={prefs.socialBreakMinutes}
          onSkip={skipBreak}
          running={running}
          onToggle={() => (running ? void pause() : void resume())}
        />
      ) : (
        <>
          {status === 'idle' && (
            <div className="mb-3 space-y-2">
              <Segmented
                dark
                value={mode}
                onChange={(value) => setMode(value)}
                options={[
                  ['timer', pomo.enabled ? `Pomodoro ${pomo.focus}′` : 'Đếm ngược'],
                  ['stopwatch', 'Bấm giờ'],
                ]}
              />
              {mode === 'timer' && !pomo.enabled && (
                <div className="grid grid-cols-4 gap-1.5">
                  {[25, 45, 60].map((value) => (
                    <Chip key={value} on={minutes === value} onClick={() => setMinutes(value)}>
                      {value === 60 ? '1 giờ' : `${value} phút`}
                    </Chip>
                  ))}
                  <Chip on={![25, 45, 60].includes(minutes)} onClick={() => setSheet('custom')}>
                    {[25, 45, 60].includes(minutes) ? 'Khác…' : `${minutes} phút`}
                  </Chip>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <PickerButton
              disabled={inSession}
              onClick={() => setSheet('plant')}
              label="Cây nuôi"
              value={plantName}
              leading={<PlantSvg plantId={plantId} stage={2} size={34} animated={false} />}
            />
            <PickerButton
              disabled={inSession}
              onClick={() => setSheet('subject')}
              label="Môn học"
              value={task ? `${task.name}` : 'Chọn môn học'}
              hint={task && !pomo.enabled && mode === 'timer' ? `${task.durationMinutes} phút` : undefined}
              leading={task ? <SubjectBadge task={task} index={tasks.indexOf(task)} size={34} /> : <span className="grid h-[34px] w-[34px] place-items-center rounded-[11px] bg-white/10 text-white/60"><SubjectGlyph icon="idea" /></span>}
            />
          </div>

          <button
            disabled={!taskId && !inSession}
            onClick={mainAction}
            className="mt-3 flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl text-[15px] font-bold shadow-[0_10px_24px_rgba(0,0,0,.18)] transition active:scale-[.98] disabled:opacity-50"
            style={running ? { background: 'rgba(255,255,255,.15)' } : { background: theme.accent, color: '#173e2f' }}
          >
            {running ? '❚❚  Tạm dừng' : status === 'paused' ? '▶  Tiếp tục' : status === 'done' ? '▶  Phiên mới' : '▶  Bắt đầu'}
          </button>

          {inSession && (
            <div className="mt-2 grid grid-cols-2 gap-2">
              {mode === 'timer' && remaining <= 5 * 60 ? (
                <button onClick={extend} className="rounded-xl bg-white/10 py-2.5 text-xs font-bold">
                  +5 phút
                </button>
              ) : mode === 'stopwatch' && elapsed >= 60 ? (
                <button onClick={() => finishFocus(elapsed)} className="rounded-xl bg-white/10 py-2.5 text-xs font-bold">
                  Hoàn thành ({Math.floor(elapsed / 60)}′)
                </button>
              ) : (
                <span className="grid place-items-center rounded-xl bg-white/5 px-2 py-2.5 text-center text-[11px] leading-4 text-white/60">
                  {status === 'paused'
                    ? 'Đang tạm dừng, cây vẫn được giữ'
                    : prefs.limitPauses
                      ? `Có việc gấp? Còn ${MAX_PAUSES - pausesUsed} lần tạm dừng`
                      : 'Có việc gấp? Bấm Tạm dừng'}
                </span>
              )}
              <button onClick={giveUp} className="rounded-xl bg-white/5 py-2.5 text-xs font-semibold text-white/70 hover:text-white">
                Bỏ cuộc
              </button>
            </div>
          )}

          {status === 'idle' && (
            <div className="mt-2 flex items-center justify-center gap-4 text-[11px] font-semibold text-white/60">
              <button onClick={() => setSheet('schedule')} className="hover:text-white">
                ⏰ {scheduledAt ? `Tự bắt đầu lúc ${scheduledAt}` : 'Hẹn giờ học'}
              </button>
              <button onClick={() => setFaceDownMode((value) => !value)} className={faceDownMode ? 'text-white' : 'hover:text-white'}>
                📱 {faceDownMode ? 'Úp máy: bật' : 'Úp máy để học'}
              </button>
            </div>
          )}
        </>
      )}

      {message && (
        <p role="status" className="mt-3 rounded-xl bg-black/15 px-3 py-2 text-[11px] leading-4 text-white/85">
          {message}
        </p>
      )}

      {sheet === 'plant' && (
        <PlantPicker
          availablePlantIds={availablePlantIds}
          selectedId={plantId}
          onPick={(id) => {
            setPlantId(id)
            setSheet('')
          }}
          onClose={() => setSheet('')}
        />
      )}
      {sheet === 'subject' && (
        <SubjectSheet
          tasks={tasks}
          selectedId={taskId}
          onPick={(picked) => {
            setTaskId(picked.id)
            setMinutes(picked.durationMinutes)
            setSheet('')
          }}
          onCreated={onTaskCreated}
          onUpdated={onTaskUpdated}
          onClose={() => setSheet('')}
        />
      )}
      {sheet === 'custom' && (
        <Sheet title="Thời lượng phiên" onClose={() => setSheet('')}>
          <CustomDuration
            initial={minutes}
            onApply={(value) => {
              setMinutes(value)
              setSheet('')
            }}
          />
        </Sheet>
      )}
      {sheet === 'settings' && <SessionSettings onClose={() => setSheet('')} />}
      {sheet === 'sound' && <SoundSheet onClose={() => setSheet('')} />}
      {sheet === 'schedule' && (
        <Sheet title="Hẹn giờ học" onClose={() => setSheet('')}>
          <ScheduleStart
            value={scheduledAt}
            onSave={(time) => {
              setScheduledAt(time)
              if (time) {
                localStorage.setItem('focust-scheduled-start', time)
                const [h, m] = time.split(':').map(Number)
                const at = new Date()
                at.setHours(h, m, 0, 0)
                if (at.getTime() < Date.now()) at.setDate(at.getDate() + 1)
                void notifyAt(4202, 'Tới giờ học rồi!', `Mở Focust để bắt đầu ${task?.name ?? 'phiên học'}.`, at.getTime())
              } else {
                localStorage.removeItem('focust-scheduled-start')
                cancelNotification(4202)
              }
              setSheet('')
            }}
          />
        </Sheet>
      )}
      {sheet === 'giveup' && (
        <Sheet title="Cây đã héo 🥀" onClose={() => recordGiveUp('Không ghi lý do')}>
          <p className="mb-3 text-sm text-[#5d6f64]">Lần sau dùng nút Tạm dừng khi có việc gấp để giữ cây nhé. Vì sao bạn dừng? (để thống kê, có thể bỏ qua)</p>
          <div className="grid grid-cols-2 gap-2">
            {giveUpReasons.map((reason) => (
              <button key={reason} onClick={() => recordGiveUp(reason)} className="rounded-2xl bg-white px-3 py-3 text-left text-sm font-semibold text-[#173e2f] shadow-sm hover:bg-[#fff0ed]">
                {reason}
              </button>
            ))}
          </div>
          <button onClick={() => recordGiveUp('Không ghi lý do')} className={`${btnPrimary} mt-4 w-full`}>
            Bỏ qua
          </button>
        </Sheet>
      )}
    </section>
  )
}

function WaterBurst({ percent }: { percent: number }) {
  return (
    <span className="water-burst pointer-events-none absolute inset-0" aria-hidden="true">
      <svg viewBox="0 0 120 120" className="h-full w-full overflow-visible">
        <g className="water-can">
          <path d="M80 14 h18 a3 3 0 0 1 3 3 v14 a3 3 0 0 1 -3 3 h-18 a3 3 0 0 1 -3 -3 v-14 a3 3 0 0 1 3 -3Z" fill="#7fc3e8" stroke="#3f8fbf" strokeWidth="1.2" />
          <path d="M77 22 L62 14 L60 17 L76 28Z" fill="#7fc3e8" stroke="#3f8fbf" strokeWidth="1.2" />
          <path d="M101 18 q8 6 0 13" stroke="#3f8fbf" strokeWidth="2.2" fill="none" />
          <ellipse cx="60.5" cy="15.5" rx="2.6" ry="1.6" fill="#3f8fbf" />
        </g>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <path
            key={i}
            className="water-drop"
            style={{ animationDelay: `${0.45 + i * 0.16}s` }}
            d={`M${52 + (i % 4) * 3} 22 q-2 3 0 4 q2 -1 0 -4Z`}
            fill="#9fd8f5"
          />
        ))}
      </svg>
      <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#1f6a95]/80 px-2 py-0.5 text-[10px] font-bold text-white">
        💧 {percent}%
      </span>
    </span>
  )
}

function IconBtn({ label, onClick, active, children }: { label: string; onClick: () => void; active?: boolean; children: React.ReactNode }) {
  return (
    <button aria-label={label} title={label} onClick={onClick} className={`grid h-9 w-9 place-items-center rounded-xl transition ${active ? 'bg-white text-[#174d38]' : 'bg-white/10 hover:bg-white/18'}`}>
      {children}
    </button>
  )
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={`rounded-xl py-2 text-[11px] font-semibold transition ${on ? 'bg-white text-[#174d38] shadow-sm' : 'bg-white/8 text-white/75 hover:bg-white/12'}`}>
      {children}
    </button>
  )
}

function PickerButton({ label, value, hint, leading, onClick, disabled }: { label: string; value: string; hint?: string; leading: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex min-w-0 items-center gap-2.5 rounded-2xl bg-white/10 px-2.5 py-2 text-left transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-60"
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10">{leading}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[9px] font-bold uppercase tracking-wider text-white/50">{label}</span>
        <span className="line-clamp-2 block text-[13px] font-semibold leading-tight">{value}</span>
        {hint && <span className="block text-[10px] text-white/50">{hint}</span>}
      </span>
      <Icon name="chevron" size={14} className="shrink-0 text-white/45" />
    </button>
  )
}

function Clock({
  style,
  ringRef,
  progress,
  accent,
  card,
  display,
  long,
  big,
  plant,
}: {
  style: 'ring' | 'hourglass' | 'digits'
  ringRef: React.RefObject<HTMLDivElement | null>
  progress: number
  accent: string
  card: string
  display: string
  long: boolean
  big: boolean
  plant: React.ReactNode
}) {
  const size = big ? 300 : 212
  const digits = <div className={`${big ? 'text-5xl' : long ? 'text-[26px]' : 'text-[32px]'} font-semibold leading-none tabular-nums tracking-[-.04em]`}>{display}</div>
  if (style === 'digits')
    return (
      <div className="flex w-full flex-col items-center" ref={ringRef} style={{ '--p': progress } as CSSProperties}>
        {plant}
        <div className={big ? 'text-7xl font-semibold tabular-nums' : 'text-6xl font-semibold tabular-nums tracking-[-.04em]'}>{display}</div>
        <div className="mt-3 h-1.5 w-full max-w-[260px] overflow-hidden rounded-full bg-white/12">
          <div className="h-full rounded-full" style={{ width: 'calc(var(--p) * 100%)', background: accent }} />
        </div>
      </div>
    )
  if (style === 'hourglass')
    return (
      <div ref={ringRef} className="flex items-center gap-5" style={{ '--p': progress } as CSSProperties}>
        <svg width={big ? 110 : 80} height={big ? 180 : 130} viewBox="0 0 80 130" aria-hidden="true">
          <defs>
            <clipPath id="hg-top"><path d="M12 10h56c0 22-18 34-26 55h-4C30 44 12 32 12 10Z" /></clipPath>
            <clipPath id="hg-bottom"><path d="M38 65h4c8 21 26 33 26 55H12c0-22 18-34 26-55Z" /></clipPath>
          </defs>
          <rect x="6" y="4" width="68" height="6" rx="3" fill="rgba(255,255,255,.5)" />
          <rect x="6" y="120" width="68" height="6" rx="3" fill="rgba(255,255,255,.5)" />
          <path d="M12 10h56c0 22-18 34-26 55 8 21 26 33 26 55H12c0-22 18-34 26-55C30 44 12 32 12 10Z" fill="rgba(255,255,255,.08)" stroke="rgba(255,255,255,.35)" strokeWidth="2" />
          <g clipPath="url(#hg-top)"><rect x="0" y="10" width="80" height="55" fill={accent} className="hourglass-top" /></g>
          <g clipPath="url(#hg-bottom)"><rect x="0" y="65" width="80" height="55" fill={accent} className="hourglass-bottom" /></g>
          <rect x="39" y="62" width="2" height="40" fill={accent} opacity=".8" />
        </svg>
        <div className="flex flex-col items-start">
          {plant}
          {digits}
        </div>
      </div>
    )
  return (
    <div
      ref={ringRef}
      className="timer-ring relative grid place-items-center rounded-full"
      style={{ width: size, height: size, background: ringBackground(progress, accent), '--p': progress, '--accent': accent } as CSSProperties}
    >
      <div className="absolute inset-[11px] rounded-full" style={{ background: card }} />
      <div className="relative z-10 flex flex-col items-center text-center">
        {plant}
        {digits}
      </div>
    </div>
  )
}

function BreakPanel({ socialMinutes, onSkip, running, onToggle }: { socialMinutes: number; onSkip: () => void; running: boolean; onToggle: () => void }) {
  const tips = useMemo(() => [...breakTips].sort(() => Math.random() - 0.5).slice(0, 3), [])
  return (
    <div className="space-y-2">
      <ul className="space-y-1.5 rounded-2xl bg-white/8 p-3">
        {tips.map(([icon, text]) => (
          <li key={text} className="flex items-center gap-2.5 text-[12px] text-white/85">
            <span className="text-base">{icon}</span>
            {text}
          </li>
        ))}
      </ul>
      {socialMinutes > 0 && (
        <p className="rounded-2xl bg-white/8 px-3 py-2 text-[11px] text-white/75">
          🎉 Phần thưởng: bạn được dùng mạng xã hội {socialMinutes} phút trong giờ nghỉ này.
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button onClick={onToggle} className="rounded-2xl bg-white/12 py-3 text-sm font-bold">
          {running ? 'Tạm dừng nghỉ' : 'Tiếp tục nghỉ'}
        </button>
        <button onClick={onSkip} className="rounded-2xl bg-white py-3 text-sm font-bold text-[#174d38]">
          Học tiếp luôn
        </button>
      </div>
    </div>
  )
}

function CustomDuration({ initial, onApply }: { initial: number; onApply: (minutes: number) => void }) {
  const [hours, setHours] = useState(Math.floor(initial / 60))
  const [mins, setMins] = useState(initial % 60)
  const total = Math.max(1, hours * 60 + mins)
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-4 gap-2">
        {[15, 30, 50, 90, 120, 150, 180, 240].map((value) => (
          <button key={value} onClick={() => onApply(value)} className={`rounded-xl py-2.5 text-xs font-bold ${total === value ? 'bg-[#174d38] text-white' : 'bg-white text-[#315140] shadow-sm'}`}>
            {value >= 60 ? `${value / 60} giờ`.replace('.5', ',5') : `${value}′`}
          </button>
        ))}
      </div>
      <Stepper label="Giờ" value={hours} onChange={setHours} min={0} max={23} unit="giờ" />
      <Stepper label="Phút" value={mins} onChange={setMins} min={0} max={55} step={5} unit="phút" />
      <button onClick={() => onApply(Math.min(1439, total))} className={`${btnPrimary} w-full`}>
        Dùng {total >= 60 ? `${Math.floor(total / 60)} giờ ${total % 60 ? `${total % 60} phút` : ''}` : `${total} phút`}
      </button>
    </div>
  )
}

function ScheduleStart({ value, onSave }: { value: string; onSave: (time: string) => void }) {
  const [h, m] = (value || '20:00').split(':').map(Number)
  const [hour, setHour] = useState(h)
  const [minute, setMinute] = useState(m)
  const time = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
  return (
    <div className="space-y-3">
      <p className="text-sm text-[#5d6f64]">Tới giờ, Focust gửi thông báo và tự bắt đầu phiên nếu app đang mở.</p>
      <div className="grid grid-cols-2 gap-2">
        <Stepper label="Giờ" value={hour} onChange={setHour} min={0} max={23} />
        <Stepper label="Phút" value={minute} onChange={setMinute} min={0} max={55} step={5} />
      </div>
      <button onClick={() => onSave(time)} className={`${btnPrimary} w-full`}>
        Hẹn lúc {time}
      </button>
      {value && (
        <button onClick={() => onSave('')} className={`${btnSoft} w-full`}>
          Huỷ hẹn giờ
        </button>
      )}
    </div>
  )
}

function SessionSettings({ onClose }: { onClose: () => void }) {
  const prefs = usePrefs()
  const pomo = prefs.pomodoro
  const setPomo = (patch: Partial<typeof pomo>) => setPrefs({ pomodoro: { ...pomo, ...patch } })
  return (
    <Sheet title="Cài đặt phiên học" onClose={onClose}>
      <div className="space-y-3">
        <Toggle checked={pomo.enabled} onChange={(enabled) => setPomo({ enabled })} label="Chế độ Pomodoro" hint="Học rồi tự nghỉ ngắn, sau vài vòng thì nghỉ dài." />
        {pomo.enabled && (
          <div className="space-y-2 rounded-[22px] bg-[#eef3ed] p-3">
            <div className="grid grid-cols-3 gap-2">
              {([[25, 5, 15], [50, 10, 20], [90, 15, 30]] as const).map(([f, s, l]) => (
                <button key={f} onClick={() => setPomo({ focus: f, short: s, long: l })} className={`rounded-xl py-2 text-xs font-bold ${pomo.focus === f && pomo.short === s ? 'bg-[#174d38] text-white' : 'bg-white text-[#315140]'}`}>
                  {f}/{s}
                </button>
              ))}
            </div>
            <Stepper label="Học" value={pomo.focus} onChange={(focus) => setPomo({ focus })} min={5} max={180} step={5} unit="phút" />
            <Stepper label="Nghỉ ngắn" value={pomo.short} onChange={(short) => setPomo({ short })} min={1} max={30} unit="phút" />
            <Stepper label="Nghỉ dài" value={pomo.long} onChange={(long) => setPomo({ long })} min={5} max={60} step={5} unit="phút" />
            <Stepper label="Số vòng trước nghỉ dài" value={pomo.rounds} onChange={(rounds) => setPomo({ rounds })} min={2} max={8} unit="vòng" />
            <Toggle checked={pomo.autoBreak} onChange={(autoBreak) => setPomo({ autoBreak })} label="Tự bắt đầu giờ nghỉ" />
          </div>
        )}
        <Toggle checked={prefs.keepAwake} onChange={(keepAwake) => setPrefs({ keepAwake })} label="Giữ màn hình sáng" hint="Màn hình không tự tắt khi đang học." />
        <Toggle checked={prefs.limitPauses} onChange={(limitPauses) => setPrefs({ limitPauses })} label="Giới hạn tạm dừng" hint="Tối đa 2 lần mỗi phiên, mỗi lần 5 phút." />
        <Toggle checked={prefs.minimal} onChange={(minimal) => setPrefs({ minimal })} label="Chế độ tối giản" hint="Bắt đầu là vào toàn màn hình, chỉ còn cây và đồng hồ." />
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#7c8b82]">Kiểu đồng hồ</p>
          <Segmented value={prefs.clock} onChange={(clock) => setPrefs({ clock })} options={[['ring', 'Vòng tròn'], ['hourglass', 'Đồng hồ cát'], ['digits', 'Số lớn']]} />
        </div>
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#7c8b82]">Thưởng mạng xã hội sau mỗi phiên</p>
          <Stepper value={prefs.socialBreakMinutes} onChange={(socialBreakMinutes) => setPrefs({ socialBreakMinutes })} min={0} max={30} step={5} unit="phút" />
        </div>
      </div>
    </Sheet>
  )
}

function SoundSheet({ onClose }: { onClose: () => void }) {
  const prefs = usePrefs()
  return (
    <Sheet title="Âm thanh nền" onClose={onClose}>
      <p className="mb-3 text-sm text-[#5d6f64]">Bật nhiều âm cùng lúc và chỉnh âm lượng từng loại. Âm thanh phát khi phiên đang chạy.</p>
      <div className="space-y-2">
        {(Object.keys(soundNames) as SoundId[]).map((id) => {
          const volume = prefs.sounds[id] ?? 0
          return (
            <div key={id} className={`flex items-center gap-3 rounded-2xl px-4 py-3 ${volume > 0 ? 'bg-[#174d38] text-white' : 'bg-white text-[#173e2f]'}`}>
              <button
                onClick={() => setPrefs({ sounds: { ...prefs.sounds, [id]: volume > 0 ? 0 : 0.6 } })}
                className="w-28 shrink-0 text-left text-sm font-semibold"
              >
                {soundNames[id]}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                aria-label={`Âm lượng ${soundNames[id]}`}
                onChange={(e) => setPrefs({ sounds: { ...prefs.sounds, [id]: Number(e.target.value) } })}
                className="range flex-1"
              />
            </div>
          )
        })}
      </div>
      <button onClick={() => setPrefs({ sounds: {} })} className={`${btnSoft} mt-3 w-full`}>
        Tắt tất cả
      </button>
    </Sheet>
  )
}

function SubjectSheet({
  tasks,
  selectedId,
  onPick,
  onCreated,
  onUpdated,
  onClose,
}: {
  tasks: StudyTask[]
  selectedId: string
  onPick: (task: StudyTask) => void
  onCreated: (task: StudyTask) => void
  onUpdated: (task: StudyTask) => void
  onClose: () => void
}) {
  const userData = useUserData()
  const [editing, setEditing] = useState<StudyTask | 'new' | null>(null)
  const [showArchived, setShowArchived] = useState(false)
  const visible = tasks.filter((task) => showArchived || !userData.archivedTaskIds.includes(task.id))
  if (editing)
    return (
      <Sheet title={editing === 'new' ? 'Thêm môn học' : 'Sửa môn học'} onClose={() => setEditing(null)}>
        <SubjectForm
          task={editing === 'new' ? null : editing}
          index={editing === 'new' ? tasks.length : tasks.indexOf(editing)}
          onSaved={(task, created) => {
            if (created) onCreated(task)
            else onUpdated(task)
            setEditing(null)
          }}
        />
      </Sheet>
    )
  return (
    <Sheet title="Chọn môn học" onClose={onClose}>
      <ChoiceList
        value={selectedId}
        onPick={(id) => onPick(tasks.find((task) => task.id === id)!)}
        options={visible.map((task) => ({
          value: task.id,
          label: task.name,
          hint: `${task.durationMinutes} phút${userData.archivedTaskIds.includes(task.id) ? ' · đã lưu trữ' : ''}`,
          icon: <SubjectBadge task={task} index={tasks.indexOf(task)} size={34} />,
        }))}
      />
      {visible.length === 0 && <p className="py-4 text-center text-sm text-[#7c8b82]">Chưa có môn học nào.</p>}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button onClick={() => setEditing('new')} className={btnPrimary}>
          + Thêm môn
        </button>
        <button disabled={!selectedId} onClick={() => setEditing(tasks.find((task) => task.id === selectedId) ?? null)} className={btnSoft}>
          Sửa môn đang chọn
        </button>
      </div>
      {userData.archivedTaskIds.length > 0 && (
        <button onClick={() => setShowArchived((value) => !value)} className="mt-3 w-full text-center text-xs font-semibold text-[#7c8b82]">
          {showArchived ? 'Ẩn môn đã lưu trữ' : `Xem ${userData.archivedTaskIds.length} môn đã lưu trữ`}
        </button>
      )}
    </Sheet>
  )
}

function SubjectForm({ task, index, onSaved }: { task: StudyTask | null; index: number; onSaved: (task: StudyTask, created: boolean) => void }) {
  const userData = useUserData()
  const [name, setName] = useState(task?.name ?? '')
  const [duration, setDuration] = useState(task?.durationMinutes ?? 45)
  const [color, setColor] = useState(task ? colorOfTask(userData, task.id, index) : subjectPalette[index % subjectPalette.length])
  const [icon, setIcon] = useState<SubjectIconId | null>(task ? iconOfTask(userData, task) : null)
  // Môn mới: icon tự đoán theo tên cho tới khi người dùng tự chọn.
  const shownIcon = icon ?? iconOfTask(userData, { id: '', name })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const archived = task ? userData.archivedTaskIds.includes(task.id) : false
  const save = async () => {
    setSaving(true)
    setError('')
    const input = { name, durationMinutes: duration }
    const result = task ? await updateStudyTask({ id: task.id, ...input }) : await createStudyTask(input)
    setSaving(false)
    if (!result.success) return setError(result.error)
    updateUserData((current) => ({
      subjectColors: { ...current.subjectColors, [result.data.id]: color },
      subjectIcons: { ...current.subjectIcons, [result.data.id]: shownIcon },
    }))
    onSaved(result.data, !task)
  }
  return (
    <div className="space-y-4">
      <div className="flex items-end gap-3">
        <SubjectBadge icon={shownIcon} color={color} size={52} />
        <div className="min-w-0 flex-1">
          <TextField label="Tên môn" value={name} onChange={setName} maxLength={50} placeholder="Ví dụ: Vật lý" />
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-xs font-semibold text-[#557163]">Icon môn</p>
        <div className="grid grid-cols-5 gap-2">
          {subjectIconIds.map((id) => (
            <button
              key={id}
              type="button"
              title={subjectIconNames[id]}
              aria-label={subjectIconNames[id]}
              aria-pressed={shownIcon === id}
              onClick={() => setIcon(id)}
              className={`grid h-12 place-items-center rounded-2xl transition ${shownIcon === id ? 'text-white' : 'bg-white text-[#4c6156] shadow-sm hover:bg-[#f3f7f2]'}`}
              style={shownIcon === id ? { background: color } : undefined}
            >
              <SubjectGlyph icon={id} size={22} />
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-xs font-semibold text-[#557163]">Thời lượng mặc định</p>
        <Stepper value={duration} onChange={setDuration} min={5} max={240} step={5} unit="phút" />
      </div>
      <div>
        <p className="mb-1.5 text-xs font-semibold text-[#557163]">Màu môn</p>
        <div className="flex flex-wrap gap-2">
          {subjectPalette.map((swatch) => (
            <button
              key={swatch}
              aria-label={`Màu ${swatch}`}
              aria-pressed={color === swatch}
              onClick={() => setColor(swatch)}
              className={`h-9 w-9 rounded-full transition ${color === swatch ? 'scale-110 ring-4 ring-[#174d38]/25' : ''}`}
              style={{ background: swatch }}
            />
          ))}
        </div>
      </div>
      {error && <p className="rounded-xl bg-[#fff0ed] px-3 py-2 text-xs text-[#b3574a]">{error}</p>}
      <button disabled={saving || name.trim().length < 2} onClick={() => void save()} className={`${btnPrimary} w-full`}>
        {saving ? 'Đang lưu…' : 'Lưu môn học'}
      </button>
      {task && (
        <button
          onClick={() =>
            updateUserData((current) => ({
              archivedTaskIds: archived ? current.archivedTaskIds.filter((id) => id !== task.id) : [...current.archivedTaskIds, task.id],
            }))
          }
          className={`${btnSoft} w-full`}
        >
          {archived ? 'Bỏ lưu trữ môn này' : 'Lưu trữ môn (ẩn đi, vẫn giữ lịch sử)'}
        </button>
      )}
    </div>
  )
}

export function PlantPicker({
  availablePlantIds,
  selectedId,
  onPick,
  onClose,
}: {
  availablePlantIds: string[]
  selectedId: string
  onPick: (plantId: string) => void
  onClose: () => void
}) {
  return (
    <Sheet title="Chọn cây để nuôi" onClose={onClose} wide>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {allPlants.map((plant) => {
          const owned = plant.id === '' || availablePlantIds.includes(plant.id)
          const selected = plant.id === selectedId
          return (
            <button
              key={plant.id || 'default'}
              disabled={!owned}
              onClick={() => onPick(plant.id)}
              aria-pressed={selected}
              className={`relative flex flex-col items-center rounded-2xl border-2 p-2 transition ${selected ? 'border-[#174d38] bg-[#e7f1e8]' : 'border-transparent bg-white hover:bg-[#f0f4ef]'} disabled:cursor-not-allowed`}
            >
              <span className={owned ? '' : 'opacity-35 grayscale'}>
                <PlantSvg plantId={plant.id} stage={2} size={72} animated={selected} />
              </span>
              <span className="mt-1 line-clamp-1 text-[11px] font-bold">{plant.name}</span>
              {!owned && <span className="text-[9px] font-semibold text-[#a3762e]">{plant.unlock}</span>}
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
    </Sheet>
  )
}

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
