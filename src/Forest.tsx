import { useMemo, useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { vnDate, type SessionRecord } from '../supabase/functions/make-server-23149b0b/rules'
import { spendCoins, updateSessionMeta, type GoalSettingsView, type WalletView } from './supabase-api'
import { PlantSvg } from './plants'
import { allPlants } from './catalog'
import { Card, Segmented, Sheet, TextField, btnPrimary, btnSoft } from './ui'
import { newId, updateUserData, useUserData } from './userdata'
import { fmtMinutes } from './Stats'

type Range = 'day' | 'week' | 'month' | 'year'

export const decorItems = [
  { item: 'flowers', emoji: '🌷', name: 'Luống hoa', price: 60 },
  { item: 'mushroom', emoji: '🍄', name: 'Nấm rừng', price: 50 },
  { item: 'rock', emoji: '🪨', name: 'Tảng đá', price: 80 },
  { item: 'fence', emoji: '🪵', name: 'Khúc gỗ', price: 80 },
  { item: 'bench', emoji: '🪑', name: 'Ghế đá', price: 150 },
  { item: 'lantern', emoji: '🏮', name: 'Đèn lồng', price: 200 },
  { item: 'pond', emoji: '🐟', name: 'Ao cá', price: 300 },
  { item: 'deer', emoji: '🦌', name: 'Chú nai', price: 500 },
] as const

const shift = (key: string, days: number) => {
  const d = new Date(`${key}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export default function ForestView({
  sessions,
  goals,
  wallet,
  onWallet,
  onSessionUpdated,
  onNotify,
}: {
  sessions: SessionRecord[]
  goals: GoalSettingsView
  wallet: WalletView
  onWallet: (wallet: WalletView) => void
  onSessionUpdated: (session: SessionRecord) => void
  onNotify: (message: string) => void
}) {
  const userData = useUserData()
  const [range, setRange] = useState<Range>('day')
  const [offset, setOffset] = useState(0)
  const [iso, setIso] = useState(false)
  const [rotation, setRotation] = useState(45)
  const [picked, setPicked] = useState<SessionRecord | null>(null)
  const [shopOpen, setShopOpen] = useState(false)
  const today = vnDate(Date.now())

  // Khoảng ngày đang xem.
  const [from, to, label] = useMemo(() => {
    if (range === 'day') {
      const day = shift(today, offset)
      return [day, day, offset === 0 ? 'Hôm nay' : offset === -1 ? 'Hôm qua' : new Date(day).toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric' })]
    }
    if (range === 'week') {
      const d = new Date(`${today}T00:00:00Z`)
      const monday = shift(today, -((d.getUTCDay() + 6) % 7) + offset * 7)
      return [monday, shift(monday, 6), `${new Date(monday).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' })} – ${new Date(shift(monday, 6)).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' })}`]
    }
    if (range === 'month') {
      const d = new Date(`${today.slice(0, 7)}-01T00:00:00Z`)
      d.setUTCMonth(d.getUTCMonth() + offset)
      const start = d.toISOString().slice(0, 10)
      d.setUTCMonth(d.getUTCMonth() + 1)
      d.setUTCDate(0)
      return [start, d.toISOString().slice(0, 10), `Tháng ${new Date(start).getUTCMonth() + 1}/${new Date(start).getUTCFullYear()}`]
    }
    const year = Number(today.slice(0, 4)) + offset
    return [`${year}-01-01`, `${year}-12-31`, `Năm ${year}`]
  }, [offset, range, today])

  const trees = sessions.filter((s) => {
    const day = vnDate(s.completedAt)
    return day >= from && day <= to
  })
  const alive = trees.filter((s) => s.status !== 'failed')
  const minutes = alive.reduce((a, s) => a + s.minutes, 0)

  // Giọt nước: mỗi ngày đạt mục tiêu được 1 giọt để tưới một cây cho tươi tốt.
  const byDay = new Map<string, number>()
  sessions.forEach((s) => s.status !== 'failed' && byDay.set(vnDate(s.completedAt), (byDay.get(vnDate(s.completedAt)) ?? 0) + s.minutes))
  const waterEarned = [...byDay.values()].filter((m) => m >= goals.dailyMinutes).length
  const water = Math.max(0, waterEarned - userData.watered.length)

  const cells = Math.max(16, Math.ceil((trees.length + userData.decor.length) / 4) * 4)
  const decorHere = range === 'day' && offset === 0 ? userData.decor : []

  const share = async () => {
    const size = 90
    const cols = Math.min(8, Math.max(4, Math.ceil(Math.sqrt(alive.length || 1))))
    const rows = Math.max(1, Math.ceil(alive.length / cols))
    const width = cols * size + 40
    const height = rows * size + 150
    const svg = renderToStaticMarkup(
      <svg xmlns="http://www.w3.org/2000/svg" width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <rect width={width} height={height} fill="#eef5ec" />
        <rect y={height - 40} width={width} height="40" fill="#cfe4c9" />
        <text x="20" y="40" fontFamily="sans-serif" fontSize="22" fontWeight="700" fill="#173e2f">Khu rừng Focust · {label}</text>
        <text x="20" y="68" fontFamily="sans-serif" fontSize="15" fill="#4c6156">{alive.length} cây · {fmtMinutes(minutes)} tập trung</text>
        {alive.map((s, i) => (
          <g key={s.id} transform={`translate(${20 + (i % cols) * size} ${88 + Math.floor(i / cols) * size})`}>
            <PlantSvg plantId={s.plantId} stage={2} size={size} animated={false} />
          </g>
        ))}
      </svg>,
    )
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = width * 2
    canvas.height = height * 2
    const ctx = canvas.getContext('2d')!
    ctx.scale(2, 2)
    ctx.drawImage(image, 0, 0)
    URL.revokeObjectURL(url)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!blob) return
    const file = new File([blob], 'khu-rung-focust.png', { type: 'image/png' })
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'Khu rừng Focust' }).catch(() => {})
    else {
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = file.name
      link.click()
    }
  }

  const buyDecor = async (item: (typeof decorItems)[number]) => {
    try {
      const result = await spendCoins(item.price)
      onWallet(result.wallet)
      updateUserData((c) => ({ decor: [...c.decor, { id: newId(), item: item.item, x: Math.random(), y: Math.random() }].slice(-40) }))
      onNotify(`Đã đặt ${item.name} vào khu rừng.`)
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Chưa mua được.')
    }
  }

  return (
    <div className="space-y-3">
      <Segmented value={range} onChange={(value) => { setRange(value); setOffset(0) }} options={[['day', 'Ngày'], ['week', 'Tuần'], ['month', 'Tháng'], ['year', 'Năm']]} />
      <Card className="overflow-hidden p-0">
        <div className="flex items-center justify-between px-4 pt-4">
          <button aria-label="Trước" onClick={() => setOffset(offset - 1)} className="grid h-9 w-9 place-items-center rounded-xl bg-[#f3f6f2] text-lg">‹</button>
          <div className="text-center">
            <b className="block text-sm capitalize text-[#173e2f]">{label}</b>
            <span className="text-[11px] text-[#7c8b82]">{alive.length} cây sống · {trees.length - alive.length} cây héo · {fmtMinutes(minutes)}</span>
          </div>
          <button aria-label="Sau" disabled={offset >= 0} onClick={() => setOffset(offset + 1)} className="grid h-9 w-9 place-items-center rounded-xl bg-[#f3f6f2] text-lg disabled:opacity-30">›</button>
        </div>
        <div className="mt-3 overflow-hidden bg-gradient-to-b from-[#e9f3e4] to-[#cfe4c9] px-3 pb-6 pt-4" style={{ perspective: 900 }}>
          <div
            className="mx-auto grid max-w-[520px] gap-1 transition-transform duration-500"
            style={{
              gridTemplateColumns: `repeat(${range === 'year' || trees.length > 40 ? 8 : 4}, minmax(0,1fr))`,
              transform: iso ? `rotateX(55deg) rotateZ(${rotation}deg)` : undefined,
              transformStyle: 'preserve-3d',
            }}
          >
            {Array.from({ length: cells }, (_, i) => {
              const tree = trees[i]
              const decor = !tree ? decorHere[i - trees.length] : undefined
              return (
                <button
                  key={i}
                  disabled={!tree}
                  onClick={() => tree && setPicked(tree)}
                  className={`relative grid aspect-square place-items-center rounded-lg ${iso ? 'bg-[#9fcb8f] shadow-[inset_0_-4px_0_#7fb06f]' : 'bg-white/35'}`}
                  style={iso ? { transformStyle: 'preserve-3d' } : undefined}
                >
                  <span style={iso ? { transform: `rotateZ(${-rotation}deg) rotateX(-55deg) translateY(-30%)`, display: 'block' } : undefined}>
                    {tree ? (
                      <span className={userData.watered.includes(tree.id) ? 'watered' : ''}>
                        <PlantSvg plantId={tree.plantId} stage={2} wilted={tree.status === 'failed'} size={range === 'year' ? 40 : 64} animated={false} label={userData.plantNames[tree.id]} />
                      </span>
                    ) : decor ? (
                      <span className="text-3xl">{decorItems.find((d) => d.item === decor.item)?.emoji}</span>
                    ) : null}
                  </span>
                </button>
              )
            })}
          </div>
          {trees.length === 0 && <p className="mt-3 text-center text-xs text-[#4c6156]">Chưa có cây nào trong khoảng này. Bắt đầu một phiên để trồng cây đầu tiên!</p>}
        </div>
        <div className="flex flex-wrap gap-2 p-4">
          <button onClick={() => setIso(!iso)} className={iso ? btnPrimary : btnSoft}>🧊 {iso ? 'Góc nhìn 3D' : 'Xem 3D'}</button>
          {iso && <button onClick={() => setRotation((r) => r + 90)} className={btnSoft}>⟳ Xoay</button>}
          <button onClick={() => void share()} disabled={!alive.length} className={btnSoft}>📤 Chia sẻ ảnh</button>
          <button onClick={() => setShopOpen(true)} className={btnSoft}>🪨 Trang trí</button>
          <span className="ml-auto self-center rounded-full bg-[#e3f1fb] px-3 py-1.5 text-xs font-bold text-[#2c6a95]">💧 {water} giọt nước</span>
        </div>
      </Card>
      {picked && (
        <TreeProfile
          session={picked}
          water={water}
          onClose={() => setPicked(null)}
          onUpdated={(session) => {
            onSessionUpdated(session)
            setPicked(session)
          }}
          onNotify={onNotify}
        />
      )}
      {shopOpen && (
        <Sheet title="Trang trí khu rừng" onClose={() => setShopOpen(false)}>
          <p className="mb-3 text-sm text-[#5d6f64]">Đồ trang trí xuất hiện trong khu rừng hôm nay. Bạn có {wallet.balance.toLocaleString('vi-VN')} Xu.</p>
          <div className="grid grid-cols-2 gap-2">
            {decorItems.map((item) => (
              <button key={item.item} disabled={wallet.balance < item.price} onClick={() => void buyDecor(item)} className="flex items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-sm disabled:opacity-45">
                <span className="text-3xl">{item.emoji}</span>
                <span>
                  <b className="block text-sm text-[#173e2f]">{item.name}</b>
                  <span className="text-xs font-semibold text-[#a3762e]">{item.price} Xu</span>
                </span>
              </button>
            ))}
          </div>
          {userData.decor.length > 0 && (
            <button onClick={() => updateUserData({ decor: [] })} className={`${btnSoft} mt-3 w-full`}>Dọn hết đồ trang trí</button>
          )}
        </Sheet>
      )}
    </div>
  )
}

function TreeProfile({ session, water, onClose, onUpdated, onNotify }: { session: SessionRecord; water: number; onClose: () => void; onUpdated: (session: SessionRecord) => void; onNotify: (message: string) => void }) {
  const userData = useUserData()
  const [name, setName] = useState(userData.plantNames[session.id] ?? '')
  const [note, setNote] = useState(session.note ?? '')
  const [saving, setSaving] = useState(false)
  const watered = userData.watered.includes(session.id)
  const species = allPlants.find((p) => p.id === (session.plantId ?? ''))?.name ?? 'Sồi'
  const start = new Date(new Date(session.completedAt).getTime() - session.minutes * 60e3)
  const save = async () => {
    setSaving(true)
    updateUserData((c) => ({ plantNames: { ...c.plantNames, [session.id]: name.trim() } }))
    try {
      if (note !== (session.note ?? '')) onUpdated((await updateSessionMeta(session.id, { note })).session)
      onNotify('Đã lưu hồ sơ cây.')
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Chưa lưu được ghi chú.')
    } finally {
      setSaving(false)
    }
  }
  return (
    <Sheet title={userData.plantNames[session.id] || species} onClose={onClose}>
      <div className="flex items-center gap-4">
        <div className={`grid h-28 w-28 shrink-0 place-items-center rounded-3xl bg-gradient-to-b from-[#e9f3e4] to-[#cfe4c9] ${watered ? 'watered' : ''}`}>
          <PlantSvg plantId={session.plantId} stage={2} wilted={session.status === 'failed'} size={100} />
        </div>
        <ul className="min-w-0 flex-1 space-y-1 text-sm text-[#315140]">
          <li>🌱 {species}{session.status === 'failed' ? ' · đã héo' : ''}</li>
          <li>📚 {session.taskName}{session.tag ? ` · ${session.tag}` : ''}</li>
          <li>⏱️ {fmtMinutes(session.minutes)}</li>
          <li>🕒 {start.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'numeric' })}</li>
          {session.rating ? <li>{'⭐'.repeat(session.rating)}</li> : null}
          {session.reason && <li>💬 Lý do dừng: {session.reason}</li>}
        </ul>
      </div>
      <div className="mt-4 space-y-3">
        <TextField label="Đặt tên cho cây" value={name} onChange={setName} maxLength={30} placeholder="Ví dụ: Cây ôn thi Toán" />
        <TextField multiline label="Ghi chú" value={note} onChange={setNote} maxLength={500} placeholder="Phiên này bạn học được gì?" />
        <button disabled={saving} onClick={() => void save()} className={`${btnPrimary} w-full`}>Lưu</button>
        {session.status !== 'failed' && !watered && (
          <button disabled={water < 1} onClick={() => updateUserData((c) => ({ watered: [...c.watered, session.id] }))} className={`${btnSoft} w-full`}>
            💧 Tưới cây ({water} giọt) {water < 1 ? '· đạt mục tiêu ngày để có nước' : ''}
          </button>
        )}
        {watered && <p className="text-center text-xs font-semibold text-[#2c6a95]">💧 Cây này đã được tưới, xanh tốt hơn hẳn!</p>}
      </div>
    </Sheet>
  )
}
