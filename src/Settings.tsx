import { useEffect, useRef, useState } from 'react'
import { deleteAccount } from './supabase-api'
import { builtInQuotes, scenes, setPrefs, themes, usePrefs, type DarkMode, type SceneId, type ThemeId } from './prefs'
import { Card, Segmented, Sheet, Stepper, TextField, Toggle, btnPrimary, btnSoft } from './ui'
import { cancelNotification, notifyRepeating } from './notify'
import { PlantSvg } from './plants'

const REMINDER_ID = 4100
const WEEKLY_REPORT_ID = 4101

export function applyReminders(enabled: boolean, time: string) {
  if (!enabled) {
    cancelNotification(REMINDER_ID)
    cancelNotification(WEEKLY_REPORT_ID)
    return
  }
  const [h, m] = time.split(':').map(Number)
  void notifyRepeating(REMINDER_ID, 'Tới giờ trồng cây rồi 🌱', 'Một phiên 25 phút thôi, khu rừng của bạn đang chờ.', h, m)
  void notifyRepeating(WEEKLY_REPORT_ID, 'Báo cáo tuần của bạn đã sẵn sàng', 'Mở Focust xem tuần này bạn đã học bao nhiêu.', 20, 0, 1)
}

export function Appearance() {
  const prefs = usePrefs()
  return (
    <div className="space-y-4">
      <Card>
        <h3 className="mb-3 font-serif text-base font-bold text-[#173e2f]">Chế độ tối</h3>
        <Segmented<DarkMode>
          value={prefs.dark}
          onChange={(dark) => setPrefs({ dark })}
          options={[['auto', 'Theo máy'], ['light', '☀️ Sáng'], ['dark', '🌙 Tối']]}
        />
        {prefs.theme === 'night' && <p className="mt-2 text-[11px] text-[#7c8b82]">Chủ đề Đêm tối luôn dùng nền tối.</p>}
      </Card>
      <Card>
        <h3 className="mb-3 font-serif text-base font-bold text-[#173e2f]">Chủ đề màu</h3>
        <div className="grid grid-cols-5 gap-2">
          {(Object.keys(themes) as ThemeId[]).map((id) => (
            <button key={id} onClick={() => setPrefs({ theme: id })} aria-pressed={prefs.theme === id} className={`flex flex-col items-center gap-1.5 rounded-2xl p-2 transition ${prefs.theme === id ? 'bg-[#eaf0e9] ring-2 ring-[#174d38]' : ''}`}>
              <span className="grid h-11 w-11 place-items-center rounded-full shadow-inner" style={{ background: `linear-gradient(135deg, ${themes[id].card} 55%, ${themes[id].accent} 55%)` }} />
              <span className="text-center text-[10px] font-semibold leading-tight text-[#315140]">{themes[id].name}</span>
            </button>
          ))}
        </div>
      </Card>
      <Card>
        <h3 className="mb-3 font-serif text-base font-bold text-[#173e2f]">Ảnh nền đồng hồ</h3>
        <div className="grid grid-cols-5 gap-2">
          {(Object.keys(scenes) as SceneId[]).map((id) => (
            <button key={id} onClick={() => setPrefs({ scene: id })} aria-pressed={prefs.scene === id} className={`flex flex-col items-center gap-1.5 rounded-2xl p-1.5 ${prefs.scene === id ? 'bg-[#eaf0e9] ring-2 ring-[#174d38]' : ''}`}>
              <span className="h-14 w-full rounded-xl" style={{ background: scenes[id].css || themes[prefs.theme].card }} />
              <span className="text-[10px] font-semibold text-[#315140]">{scenes[id].name}</span>
            </button>
          ))}
        </div>
      </Card>
      <Card>
        <h3 className="mb-3 font-serif text-base font-bold text-[#173e2f]">Kiểu đồng hồ</h3>
        <Segmented value={prefs.clock} onChange={(clock) => setPrefs({ clock })} options={[['ring', 'Vòng tròn'], ['hourglass', 'Đồng hồ cát'], ['digits', 'Số lớn']]} />
      </Card>
      <Toggle checked={prefs.minimal} onChange={(minimal) => setPrefs({ minimal })} label="Chế độ tối giản" hint="Bắt đầu phiên là vào màn hình chỉ có cây và đồng hồ." />
      <MusicPlayer />
      <QuotesEditor />
    </div>
  )
}

// Nghe nhạc riêng: mở danh sách nhạc online hoặc phát file nhạc trong máy.
function MusicPlayer() {
  const [link, setLink] = useState(() => localStorage.getItem('focust-music-link') ?? '')
  const [file, setFile] = useState<{ name: string; url: string } | null>(null)
  const audio = useRef<HTMLAudioElement>(null)
  useEffect(() => () => {
    if (file) URL.revokeObjectURL(file.url)
  }, [file])
  const valid = /^https:\/\/(open\.spotify\.com|(www\.|music\.)?youtube\.com|youtu\.be|soundcloud\.com|zingmp3\.vn)\//.test(link)
  return (
    <Card>
      <h3 className="mb-1 font-serif text-base font-bold text-[#173e2f]">Nhạc của riêng bạn</h3>
      <p className="mb-3 text-xs text-[#5d6f64]">Dán đường dẫn danh sách nhạc Spotify, YouTube, SoundCloud hoặc Zing MP3, hoặc chọn file nhạc trong máy.</p>
      <TextField value={link} onChange={(value) => { setLink(value); localStorage.setItem('focust-music-link', value) }} placeholder="https://open.spotify.com/playlist/…" />
      <div className="mt-2 grid grid-cols-2 gap-2">
        <a href={valid ? link : undefined} target="_blank" rel="noreferrer" className={`${btnSoft} ${valid ? '' : 'pointer-events-none opacity-45'}`}>▶ Mở danh sách</a>
        <label className={`${btnSoft} cursor-pointer`}>
          🎵 Chọn file nhạc
          <input type="file" accept="audio/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) setFile({ name: f.name, url: URL.createObjectURL(f) }) }} />
        </label>
      </div>
      {file && (
        <div className="mt-3 rounded-2xl bg-[#f3f7f2] p-3">
          <p className="mb-2 truncate text-xs font-semibold text-[#315140]">{file.name}</p>
          <audio ref={audio} src={file.url} controls loop className="w-full" />
        </div>
      )}
    </Card>
  )
}

function QuotesEditor() {
  const prefs = usePrefs()
  const [text, setText] = useState('')
  return (
    <Card>
      <h3 className="mb-1 font-serif text-base font-bold text-[#173e2f]">Câu nói động lực</h3>
      <p className="mb-3 text-xs text-[#5d6f64]">Hiện ở Trang chủ, màn toàn màn hình và trong thông báo khi bạn mở app vùng Đỏ.</p>
      <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) { setPrefs({ quotes: [...prefs.quotes, text.trim()].slice(-30) }); setText('') } }} className="flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={120} placeholder="Thêm câu của bạn" className="min-w-0 flex-1 rounded-2xl bg-[#f3f6f2] px-4 py-2.5 text-sm outline-none" />
        <button disabled={!text.trim()} className="rounded-2xl bg-[#174d38] px-4 font-bold text-white disabled:opacity-40">+</button>
      </form>
      <ul className="mt-3 space-y-1.5">
        {prefs.quotes.map((quote, i) => (
          <li key={i} className="flex items-center gap-2 rounded-xl bg-[#fff6e3] px-3 py-2 text-sm text-[#5b430c]">
            <span className="flex-1">“{quote}”</span>
            <button aria-label="Xoá câu" onClick={() => setPrefs({ quotes: prefs.quotes.filter((_, j) => j !== i) })} className="text-[#b9a27a]">✕</button>
          </li>
        ))}
        {builtInQuotes.slice(0, prefs.quotes.length ? 0 : 3).map((quote) => (
          <li key={quote} className="rounded-xl bg-[#f3f6f2] px-3 py-2 text-sm italic text-[#7c8b82]">“{quote}”</li>
        ))}
      </ul>
    </Card>
  )
}

export function Reminders() {
  const prefs = usePrefs()
  const [h, m] = prefs.reminder.time.split(':').map(Number)
  const update = (enabled: boolean, hour = h, minute = m) => {
    const time = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
    setPrefs({ reminder: { enabled, time } })
    applyReminders(enabled, time)
  }
  return (
    <div className="space-y-3">
      <Toggle checked={prefs.reminder.enabled} onChange={(enabled) => update(enabled)} label="Nhắc học mỗi ngày" hint="Kèm báo cáo tuần vào tối Chủ nhật." />
      {prefs.reminder.enabled && (
        <div className="grid grid-cols-2 gap-2">
          <Stepper label="Giờ" value={h} onChange={(hour) => update(true, hour, m)} min={0} max={23} />
          <Stepper label="Phút" value={m} onChange={(minute) => update(true, h, minute)} min={0} max={55} step={5} />
        </div>
      )}
      <Card className="bg-[#eef3ed] shadow-none">
        <ul className="space-y-1.5 text-xs text-[#4c6156]">
          <li>⏰ Hết giờ nghỉ Pomodoro: luôn có thông báo.</li>
          <li>🗓️ Lịch học trong mục Kế hoạch: nhắc đúng giờ mỗi tuần.</li>
          <li>📱 Khi đang học, thanh thông báo hiện cây và thời gian còn lại; mở app vùng Đỏ sẽ có lời nhắc.</li>
        </ul>
      </Card>
    </div>
  )
}

export function HoloPlantPanel() {
  return (
    <div className="space-y-3">
      <Card className="flex items-center gap-4">
        <div className="grid h-24 w-24 shrink-0 place-items-center rounded-3xl bg-[#13261f]">
          <PlantSvg plantId="aurora_forest" stage={2} size={84} />
        </div>
        <div>
          <h3 className="font-serif text-lg font-bold text-[#173e2f]">HoloPlant</h3>
          <p className="text-xs text-[#5d6f64]">Mô hình cây 3D nối Bluetooth với Focust. Cây trên mô hình lớn lên cùng phiên học của bạn.</p>
        </div>
      </Card>
      <Card>
        <ul className="space-y-2 text-sm text-[#315140]">
          <li>🌱 Bắt đầu học: cây mọc từ mầm, lớn dần theo thời gian.</li>
          <li>⏸️ Tạm dừng: cây đứng yên, không thay đổi.</li>
          <li>📵 Rời app quá 2 phút: cây héo dần.</li>
          <li>🌳 Hoàn thành: cây thành cây lớn và phát sáng.</li>
        </ul>
        <p className="mt-3 rounded-xl bg-[#fff6e3] px-3 py-2 text-xs text-[#7a5a1f]">Bật Bluetooth và cho phép “Thiết bị ở gần” trên điện thoại. Focust tự tìm thiết bị tên “HoloPlant” khi bắt đầu phiên.</p>
      </Card>
    </div>
  )
}

export function DangerZone({ username, onDeleted, onOnboarding }: { username: string; onDeleted: () => void; onOnboarding: () => void }) {
  const [open, setOpen] = useState(false)
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <div className="space-y-3">
      <button onClick={onOnboarding} className={`${btnSoft} w-full`}>📖 Xem lại hướng dẫn sử dụng</button>
      <Card>
        <h3 className="font-serif text-base font-bold text-[#b3574a]">Xoá tài khoản</h3>
        <p className="mt-1 text-xs text-[#5d6f64]">Xoá vĩnh viễn hồ sơ, lịch sử học, khu rừng, bạn bè và Xu. Không thể khôi phục.</p>
        <button onClick={() => setOpen(true)} className="mt-3 w-full rounded-2xl border border-[#efd9d5] py-3 text-sm font-bold text-[#b3574a]">Xoá tài khoản của tôi</button>
      </Card>
      {open && (
        <Sheet title="Xoá vĩnh viễn tài khoản?" onClose={() => setOpen(false)}>
          <p className="mb-3 text-sm text-[#5d6f64]">Nhập <b>{username}</b> để xác nhận. Mọi dữ liệu sẽ mất và không thể khôi phục.</p>
          <TextField value={confirm} onChange={setConfirm} placeholder={username} />
          {error && <p className="mt-2 text-xs text-[#b3574a]">{error}</p>}
          <button
            disabled={confirm !== username || busy}
            onClick={async () => {
              setBusy(true)
              try {
                await deleteAccount(confirm)
                onDeleted()
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Chưa xoá được.')
                setBusy(false)
              }
            }}
            className="mt-3 w-full rounded-2xl bg-[#b3574a] py-3 text-sm font-bold text-white disabled:opacity-40"
          >
            Xoá vĩnh viễn
          </button>
        </Sheet>
      )}
    </div>
  )
}

const steps = [
  { icon: <PlantSvg plantId="" stage={0} size={110} />, title: 'Chào mừng tới Focust', text: 'Mỗi lần bạn tập trung học, một cái cây sẽ lớn lên. Học càng đều, khu rừng của bạn càng xanh.' },
  { icon: <PlantSvg plantId="green_pine" stage={1} size={110} />, title: 'Đừng rời app', text: 'Đang học mà mở app vùng Đỏ quá 2 phút thì cây héo. Bỏ cuộc cũng làm cây héo, nhớ kiên trì nhé.' },
  { icon: <span className="text-6xl">🔴🟡🟢</span>, title: 'Ba vùng ứng dụng', text: 'Đỏ: mạng xã hội, game. Vàng: chỉ nhắc nhở. Xanh: app học tập, dùng thoải mái trong phiên.' },
  { icon: <span className="text-6xl">🪙🏆</span>, title: 'Xu và cấp bậc', text: 'Học 25 phút được 10 Xu, mua cây mới, mở huy hiệu. Tích giờ để đi từ Cố nông lên Vua chúa.' },
  { icon: <PlantSvg plantId="aurora_forest" stage={2} size={110} />, title: 'HoloPlant', text: 'Nối mô hình HoloPlant qua Bluetooth để thấy cây thật lớn lên trên bàn học của bạn.' },
]

export function Onboarding({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0)
  const current = steps[step]
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0f2a20]/70 p-5 backdrop-blur-sm">
      <div className="w-full max-w-[400px] rounded-[32px] bg-[#f8faf6] p-6 text-center shadow-2xl">
        <div className="mx-auto grid h-36 w-36 place-items-center rounded-full bg-gradient-to-b from-[#e9f3e4] to-[#cfe4c9]">{current.icon}</div>
        <h2 className="mt-5 font-serif text-2xl font-bold text-[#173e2f]">{current.title}</h2>
        <p className="mt-2 text-sm leading-6 text-[#5d6f64]">{current.text}</p>
        <div className="my-5 flex justify-center gap-1.5">
          {steps.map((_, i) => <span key={i} className={`h-2 rounded-full transition-all ${i === step ? 'w-6 bg-[#174d38]' : 'w-2 bg-[#cdd8cc]'}`} />)}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={onDone} className={btnSoft}>Bỏ qua</button>
          <button onClick={() => (step === steps.length - 1 ? onDone() : setStep(step + 1))} className={btnPrimary}>
            {step === steps.length - 1 ? 'Bắt đầu thôi' : 'Tiếp'}
          </button>
        </div>
      </div>
    </div>
  )
}
