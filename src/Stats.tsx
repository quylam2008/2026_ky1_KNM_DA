import { useMemo, useState, type ReactNode } from 'react'
import {
  badges,
  computeStats,
  dailyQuests,
  startHour,
  vnDate,
  weekKey,
  weeklyChallenge,
  coinMultiplier,
  type SessionRecord,
} from '../supabase/functions/make-server-23149b0b/rules'
import {
  buyStreakFreeze,
  claimReward,
  spendCoins,
  type AppUserView,
  type GoalSettingsView,
  type HistoryView,
  type StudyTaskView,
  type WalletView,
} from './supabase-api'
import { Card, Segmented, Sheet, Stepper, TextField, btnPrimary, btnSoft } from './ui'
import { SubjectBadge } from './subjects'
import { colorOfTask, newId, updateUserData, useUserData } from './userdata'
import { tierOrder } from './catalog'

type Period = 'week' | 'month' | 'year'
const todayKey = () => vnDate(Date.now())
const shift = (dateKey: string, days: number) => {
  const d = new Date(`${dateKey}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}
export const fmtMinutes = (m: number) => {
  const minutes = Math.round(m)
  if (minutes < 60) return `${minutes} phút`
  const h = Math.floor(minutes / 60)
  return minutes % 60 ? `${h} giờ ${minutes % 60} phút` : `${h} giờ`
}
const shortH = (m: number) => (m >= 60 ? `${Math.round((m / 60) * 10) / 10}h` : `${Math.round(m)}′`)
const weekdays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

function BarChart({ bars, goal, highlight }: { bars: { label: string; value: number; color?: string }[]; goal?: number; highlight?: number }) {
  const max = Math.max(goal ?? 0, ...bars.map((bar) => bar.value), 1)
  return (
    <div className="relative">
      {goal ? (
        <div className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-dashed border-[#d8a54a]" style={{ bottom: `calc(${(goal / max) * 100}% * 0.82 + 20px)` }}>
          <span className="absolute -top-5 right-0 rounded bg-[#fff6e3] px-1.5 text-[9px] font-bold text-[#a3762e]">Mục tiêu {shortH(goal)}</span>
        </div>
      ) : null}
      <div className="flex h-44 items-end gap-[3px]">
        {bars.map((bar, i) => (
          <div key={i} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end">
            <span className="mb-1 hidden text-[9px] font-bold text-[#315140] group-hover:block">{shortH(bar.value)}</span>
            <div
              className="w-full rounded-t-md transition-all"
              style={{
                height: `${(bar.value / max) * 82}%`,
                minHeight: bar.value > 0 ? 3 : 0,
                background: bar.color ?? (highlight === i ? '#174d38' : '#9cc4a6'),
              }}
              title={`${bar.label}: ${fmtMinutes(bar.value)}`}
            />
            <span className="mt-1 h-4 truncate text-[9px] text-[#8b968f]">{bar.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function Donut({ parts }: { parts: { label: string; value: number; color: string; taskId?: string }[] }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0)
  let angle = 0
  const stops = parts.map((part) => {
    const start = angle
    angle += (part.value / (total || 1)) * 360
    return `${part.color} ${start}deg ${angle}deg`
  })
  return (
    <div className="flex items-center gap-4">
      <div className="relative h-32 w-32 shrink-0 rounded-full" style={{ background: total ? `conic-gradient(${stops.join(',')})` : '#e6ede5' }}>
        <div className="absolute inset-5 grid place-items-center rounded-full bg-white text-center">
          <span>
            <b className="block text-base text-[#173e2f]">{shortH(total)}</b>
            <span className="text-[9px] text-[#8b968f]">tổng</span>
          </span>
        </div>
      </div>
      <ul className="min-w-0 flex-1 space-y-1.5">
        {parts.slice(0, 6).map((part) => (
          <li key={part.label} className="flex items-center gap-2 text-xs">
            <SubjectBadge task={part.taskId ? { id: part.taskId, name: part.label } : null} color={part.color} size={22} />
            <span className="min-w-0 flex-1 truncate text-[#315140]">{part.label}</span>
            <b className="text-[#173e2f]">{Math.round((part.value / (total || 1)) * 100)}%</b>
          </li>
        ))}
        {parts.length === 0 && <li className="text-xs text-[#8b968f]">Chưa có dữ liệu.</li>}
      </ul>
    </div>
  )
}

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <Card>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="font-serif text-base font-bold text-[#173e2f]">{title}</h3>
        {action}
      </div>
      {children}
    </Card>
  )
}

export function StatsOverview({ history, tasks, goals }: { history: HistoryView; tasks: StudyTaskView[]; goals: GoalSettingsView }) {
  const userData = useUserData()
  const [period, setPeriod] = useState<Period>('week')
  const sessions = history.sessions
  const stats = useMemo(() => computeStats(sessions), [sessions])
  const today = todayKey()
  const done = sessions.filter((s) => s.status !== 'failed')

  const range = period === 'week' ? 7 : period === 'month' ? 30 : 365
  const from = shift(today, -(range - 1))
  const inRange = done.filter((s) => vnDate(s.completedAt) >= from)
  const prevFrom = shift(from, -range)
  const prevMinutes = done.filter((s) => vnDate(s.completedAt) >= prevFrom && vnDate(s.completedAt) < from).reduce((a, s) => a + s.minutes, 0)
  const rangeMinutes = inRange.reduce((a, s) => a + s.minutes, 0)

  const bars =
    period === 'year'
      ? Array.from({ length: 12 }, (_, i) => {
          const d = new Date(`${today}T00:00:00Z`)
          d.setUTCMonth(d.getUTCMonth() - (11 - i), 1)
          const key = d.toISOString().slice(0, 7)
          return { label: `T${d.getUTCMonth() + 1}`, value: done.filter((s) => vnDate(s.completedAt).startsWith(key)).reduce((a, s) => a + s.minutes, 0) }
        })
      : Array.from({ length: range }, (_, i) => {
          const key = shift(from, i)
          const d = new Date(`${key}T00:00:00Z`)
          return {
            label: period === 'week' ? weekdays[(d.getUTCDay() + 6) % 7] : i % 5 === 4 ? String(d.getUTCDate()) : '',
            value: stats.byDay.get(key) ?? 0,
          }
        })
  const goal = period === 'year' ? goals.monthlyHours * 60 : goals.dailyMinutes

  const subjectParts = [...computeStats(inRange).byTask.entries()]
    .map(([taskId, entry]) => ({ taskId, label: entry.name, value: entry.minutes, color: colorOfTask(userData, taskId, Math.max(0, tasks.findIndex((t) => t.id === taskId))) }))
    .sort((a, b) => b.value - a.value)

  const bestHour = stats.byHour.indexOf(Math.max(...stats.byHour))
  const failed = sessions.filter((s) => s.status === 'failed')
  const reasons = new Map<string, number>()
  failed.forEach((s) => reasons.set(s.reason ?? 'Không rõ', (reasons.get(s.reason ?? 'Không rõ') ?? 0) + 1))
  const topReasons = [...reasons.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4)
  const distractApps = [...reasons.entries()].filter(([reason]) => reason.startsWith('Mở ')).sort((a, b) => b[1] - a[1])

  // Báo cáo tuần: tuần này so với tuần trước.
  const thisWeek = weekKey(today)
  const lastWeek = shift(thisWeek, -7)
  const weekMinutes = (key: string) => done.filter((s) => weekKey(vnDate(s.completedAt)) === key).reduce((a, s) => a + s.minutes, 0)
  const thisWeekMinutes = weekMinutes(thisWeek)
  const lastWeekMinutes = weekMinutes(lastWeek)
  const topThisWeek = [...computeStats(done.filter((s) => weekKey(vnDate(s.completedAt)) === thisWeek)).byTask.values()].sort((a, b) => b.minutes - a.minutes)[0]

  const exportCsv = () => {
    const rows = [['Ngày giờ', 'Môn', 'Số phút', 'Kết quả', 'Lý do', 'Nhãn', 'Đánh giá', 'Ghi chú']]
    sessions.forEach((s) =>
      rows.push([
        new Date(s.completedAt).toLocaleString('vi-VN'),
        s.taskName,
        String(s.minutes),
        s.status === 'failed' ? 'Bỏ cuộc' : 'Hoàn thành',
        s.reason ?? '',
        s.tag ?? '',
        s.rating ? String(s.rating) : '',
        s.note ?? '',
      ]),
    )
    const csv = '﻿' + rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `focust-lich-su-${today}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
      <div className="lg:col-span-2">
        <Segmented value={period} onChange={setPeriod} options={[['week', '7 ngày'], ['month', '30 ngày'], ['year', '12 tháng']]} />
      </div>
      <div className="grid grid-cols-3 gap-2 lg:col-span-2">
        <Kpi label="Tổng thời gian" value={shortH(rangeMinutes)} hint={prevMinutes ? `${rangeMinutes >= prevMinutes ? '▲' : '▼'} ${Math.abs(Math.round(((rangeMinutes - prevMinutes) / prevMinutes) * 100))}% kỳ trước` : 'kỳ này'} />
        <Kpi label="Số cây trồng" value={String(inRange.length)} hint={`${stats.doneCount} cây từ trước tới nay`} />
        <Kpi label="Trung bình / ngày" value={shortH(rangeMinutes / (period === 'year' ? 365 : range))} hint={`mục tiêu ${shortH(goals.dailyMinutes)}`} />
      </div>
      <Section title="Thời gian học" action={<span className="text-[10px] text-[#8b968f]">đường vàng là mục tiêu</span>}>
        <BarChart bars={bars} goal={goal} highlight={bars.length - 1} />
      </Section>
      <Section title="Theo môn học">
        <Donut parts={subjectParts} />
      </Section>
      <Section title="Giờ vàng của bạn" action={stats.doneCount > 0 ? <span className="rounded-full bg-[#fff6e3] px-2 py-1 text-[10px] font-bold text-[#a3762e]">{bestHour}:00 – {bestHour + 1}:00</span> : undefined}>
        <BarChart bars={stats.byHour.map((value, hour) => ({ label: hour % 3 === 0 ? String(hour) : '', value, color: hour === bestHour && value > 0 ? '#d7b565' : '#b9d3bf' }))} />
        <p className="mt-2 text-xs text-[#5d6f64]">{stats.doneCount ? `Bạn tập trung nhiều nhất vào khoảng ${bestHour} giờ. Hãy xếp môn khó vào khung giờ này.` : 'Học vài phiên để tìm ra khung giờ tốt nhất của bạn.'}</p>
      </Section>
      <Section title="Tỉ lệ thành công">
        <div className="flex items-center gap-4">
          <div className="relative grid h-24 w-24 shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(#2f7d57 0deg ${stats.successRate * 360}deg, #f0c9c1 ${stats.successRate * 360}deg 360deg)` }}>
            <div className="absolute inset-3 grid place-items-center rounded-full bg-white">
              <b className="text-lg text-[#173e2f]">{Math.round(stats.successRate * 100)}%</b>
            </div>
          </div>
          <div className="min-w-0 flex-1 text-xs text-[#5d6f64]">
            <p>
              <b className="text-[#2f7d57]">{stats.doneCount}</b> cây sống · <b className="text-[#b3574a]">{stats.failedCount}</b> cây héo
            </p>
            {topReasons.length > 0 && (
              <ul className="mt-2 space-y-1">
                {topReasons.map(([reason, count]) => (
                  <li key={reason} className="flex justify-between gap-2">
                    <span className="truncate">{reason}</span>
                    <b>{count}</b>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Section>
      <Section title="Lịch học cả năm">
        <Heatmap byDay={stats.byDay} today={today} />
      </Section>
      <Section title="Báo cáo tuần này">
        <ul className="space-y-2 text-sm text-[#315140]">
          <li className="flex justify-between"><span>Tổng thời gian</span><b>{fmtMinutes(thisWeekMinutes)}</b></li>
          <li className="flex justify-between"><span>So với tuần trước</span><b className={thisWeekMinutes >= lastWeekMinutes ? 'text-[#2f7d57]' : 'text-[#b3574a]'}>{thisWeekMinutes >= lastWeekMinutes ? '+' : '−'}{fmtMinutes(Math.abs(thisWeekMinutes - lastWeekMinutes))}</b></li>
          <li className="flex justify-between"><span>Môn học nhiều nhất</span><b>{topThisWeek?.name ?? '—'}</b></li>
          <li className="flex justify-between"><span>Mục tiêu tuần</span><b>{Math.round((thisWeekMinutes / (userData.weeklyGoalHours * 60 || 1)) * 100)}% của {userData.weeklyGoalHours} giờ</b></li>
        </ul>
      </Section>
      <Section title="Kỷ lục cá nhân">
        <div className="grid grid-cols-2 gap-2">
          <Record icon="⏱️" label="Phiên dài nhất" value={stats.longest ? fmtMinutes(stats.longest.minutes) : '—'} hint={stats.longest?.taskName} />
          <Record icon="📅" label="Ngày học nhiều nhất" value={stats.maxDay.minutes ? fmtMinutes(stats.maxDay.minutes) : '—'} hint={stats.maxDay.date ? new Date(stats.maxDay.date).toLocaleDateString('vi-VN') : undefined} />
          <Record icon="🌳" label="Tổng số cây" value={String(stats.doneCount)} hint={`${stats.daysStudied} ngày có học`} />
          <Record icon="📚" label="Số môn đã học" value={String(stats.subjects)} />
        </div>
      </Section>
      <Section title="Điều làm bạn xao nhãng">
        {distractApps.length ? (
          <ul className="space-y-2">
            {distractApps.slice(0, 5).map(([reason, count]) => (
              <li key={reason} className="flex items-center gap-2 text-sm">
                <span className="flex-1 truncate">{reason.replace('Mở ', '')}</span>
                <span className="h-2 rounded-full bg-[#e7a497]" style={{ width: `${Math.min(100, count * 20)}px` }} />
                <b className="w-6 text-right">{count}</b>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-[#5d6f64]">Chưa có app nào làm cây héo. Tuyệt vời!</p>
        )}
      </Section>
      <div className="lg:col-span-2">
        <button onClick={exportCsv} disabled={!sessions.length} className={`${btnSoft} w-full`}>
          ⬇ Tải lịch sử học (Excel / CSV)
        </button>
      </div>
    </div>
  )
}

function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-[20px] bg-white p-3 shadow-[0_6px_18px_rgba(23,62,47,.05)]">
      <p className="text-[10px] font-semibold text-[#7c8b82]">{label}</p>
      <b className="mt-1 block font-serif text-xl text-[#173e2f]">{value}</b>
      {hint && <p className="mt-0.5 truncate text-[9px] text-[#8b968f]">{hint}</p>}
    </div>
  )
}

function Record({ icon, label, value, hint }: { icon: string; label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl bg-[#f3f7f2] p-3">
      <span className="text-lg">{icon}</span>
      <p className="mt-1 text-[10px] text-[#7c8b82]">{label}</p>
      <b className="block text-sm text-[#173e2f]">{value}</b>
      {hint && <p className="truncate text-[10px] text-[#8b968f]">{hint}</p>}
    </div>
  )
}

function Heatmap({ byDay, today }: { byDay: Map<string, number>; today: string }) {
  const end = new Date(`${today}T00:00:00Z`)
  const start = new Date(end)
  start.setUTCDate(start.getUTCDate() - 7 * 52 - ((end.getUTCDay() + 6) % 7))
  const days: { key: string; value: number }[] = []
  for (const d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const key = d.toISOString().slice(0, 10)
    days.push({ key, value: byDay.get(key) ?? 0 })
  }
  const color = (m: number) => (m === 0 ? 'rgba(120,145,130,.16)' : m < 30 ? '#c3dfc6' : m < 90 ? '#86c294' : m < 180 ? '#3f9a62' : '#174d38')
  return (
    <div>
      <div className="overflow-x-auto" ref={(el) => { if (el) el.scrollLeft = el.scrollWidth }}>
        <div className="grid w-max grid-flow-col grid-rows-7 gap-[3px]">
          {days.map((day) => (
            <span key={day.key} title={`${new Date(day.key).toLocaleDateString('vi-VN')}: ${fmtMinutes(day.value)}`} className="h-[11px] w-[11px] rounded-[3px]" style={{ background: color(day.value) }} />
          ))}
        </div>
      </div>
      <div className="mt-2 flex items-center justify-end gap-1 text-[9px] text-[#8b968f]">
        Ít {[0, 20, 60, 120, 200].map((m) => <span key={m} className="h-2.5 w-2.5 rounded-[3px]" style={{ background: color(m) }} />)} Nhiều
      </div>
    </div>
  )
}

export function Achievements({
  history,
  user,
  wallet,
  onHistory,
  onWallet,
  onUser,
  onNotify,
}: {
  history: HistoryView
  user: AppUserView & { freezes?: number }
  wallet: WalletView
  onHistory: (history: HistoryView) => void
  onWallet: (wallet: WalletView) => void
  onUser: (user: AppUserView) => void
  onNotify: (message: string) => void
}) {
  const userData = useUserData()
  const [busy, setBusy] = useState('')
  const [sheet, setSheet] = useState<'' | 'reward' | 'letter'>('')
  const stats = useMemo(() => computeStats(history.sessions, user.streak), [history.sessions, user.streak])
  const today = todayKey()
  const todaySessions = history.sessions.filter((s) => vnDate(s.completedAt) === today)
  const weekSessions = history.sessions.filter((s) => weekKey(vnDate(s.completedAt)) === weekKey(today))
  const claimedToday = history.claims.quests[today] ?? []
  const claim = async (kind: 'badge' | 'quest' | 'weekly', id: string) => {
    setBusy(`${kind}:${id}`)
    try {
      const result = await claimReward(kind, id)
      onHistory({ ...history, claims: result.claims })
      onWallet(result.wallet)
      onNotify(`+${result.reward} Xu!`)
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Chưa nhận được thưởng.')
    } finally {
      setBusy('')
    }
  }
  const buyFreeze = async () => {
    setBusy('freeze')
    try {
      const result = await buyStreakFreeze()
      onUser(result.profile)
      onHistory({ ...history, freezes: result.profile.freezes ?? 0 })
      onWallet(result.wallet)
      onNotify('Đã mua 1 thẻ đóng băng chuỗi.')
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Chưa mua được.')
    } finally {
      setBusy('')
    }
  }
  const redeem = async (rewardId: string, cost: number) => {
    setBusy(rewardId)
    try {
      const result = await spendCoins(cost)
      onWallet(result.wallet)
      updateUserData((current) => ({
        rewards: current.rewards.map((r) => (r.id === rewardId ? { ...r, redeemedAt: [...(r.redeemedAt ?? []), new Date().toISOString()] } : r)),
      }))
      onNotify('Đã đổi phần thưởng. Tận hưởng nhé! 🎉')
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Chưa đổi được.')
    } finally {
      setBusy('')
    }
  }
  const currentTier = tierOrder.findIndex((t) => t === (userTier(user.focusMinutes)))
  const multiplier = coinMultiplier(user.streak)
  const [weekValue, weekTarget] = weeklyChallenge.progress(weekSessions)

  return (
    <div className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
      <Section title="Nhiệm vụ hôm nay" action={<span className="text-[10px] text-[#8b968f]">làm mới lúc 0 giờ</span>}>
        <div className="space-y-2">
          {dailyQuests(today).map((quest) => {
            const [value, target] = quest.progress(todaySessions)
            const claimed = claimedToday.includes(quest.id)
            return (
              <ProgressRow
                key={quest.id}
                title={quest.text}
                value={value}
                target={target}
                reward={quest.reward}
                claimed={claimed}
                busy={busy === `quest:${quest.id}`}
                onClaim={() => void claim('quest', quest.id)}
              />
            )
          })}
        </div>
      </Section>
      <Section title="Thử thách tuần">
        <ProgressRow
          title={weeklyChallenge.text}
          value={weekValue}
          target={weekTarget}
          format={shortH}
          reward={weeklyChallenge.reward}
          claimed={history.claims.weekly.includes(weekKey(today))}
          busy={busy === 'weekly:weekly_10h'}
          onClaim={() => void claim('weekly', weeklyChallenge.id)}
        />
        <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-2xl bg-[#fff6e3] p-3 text-[#7a5a1f]">
            <b className="block text-lg">×{multiplier}</b>
            Hệ số Xu theo chuỗi {user.streak} ngày
            <p className="mt-1 text-[10px] opacity-75">3 ngày ×1,2 · 7 ngày ×1,3 · 14 ngày ×1,5</p>
          </div>
          <div className="rounded-2xl bg-[#eaf2fb] p-3 text-[#2c4f73]">
            <b className="block text-lg">🧊 {history.freezes}</b>
            Thẻ đóng băng chuỗi
            <button disabled={busy === 'freeze' || wallet.balance < 300} onClick={() => void buyFreeze()} className="mt-2 w-full rounded-xl bg-white py-1.5 text-[11px] font-bold text-[#2c4f73] disabled:opacity-50">
              Mua (300 Xu)
            </button>
          </div>
        </div>
        <p className="mt-2 text-[10px] text-[#8b968f]">Cứ 5 phiên hoàn thành bạn mở một hộp quà Xu. Phiên từ 90 phút có cơ hội nhận cây hiếm.</p>
      </Section>
      <div className="lg:col-span-2">
        <Section title={`Huy hiệu (${history.claims.badges.length}/${badges.length})`}>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {badges.map((badge) => {
              const [value, target] = badge.progress(stats)
              const claimed = history.claims.badges.includes(badge.id)
              const ready = value >= target && !claimed
              return (
                <div key={badge.id} className={`relative flex flex-col items-center rounded-2xl p-3 text-center ${claimed ? 'bg-[#fff6e3]' : ready ? 'bg-[#e7f1e8] ring-2 ring-[#2f7d57]' : 'bg-[#f3f6f2]'}`}>
                  <span className={`text-3xl ${claimed || ready ? '' : 'opacity-35 grayscale'}`}>{badge.icon}</span>
                  <b className="mt-1 text-[11px] leading-tight text-[#173e2f]">{badge.name}</b>
                  <span className="mt-0.5 text-[9px] leading-tight text-[#7c8b82]">{badge.desc}</span>
                  {!claimed && !ready && (
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white">
                      <div className="h-full rounded-full bg-[#9cc4a6]" style={{ width: `${Math.min(100, (value / target) * 100)}%` }} />
                    </div>
                  )}
                  {ready && (
                    <button disabled={busy === `badge:${badge.id}`} onClick={() => void claim('badge', badge.id)} className="mt-2 whitespace-nowrap rounded-full bg-[#174d38] px-2.5 py-1 text-[10px] font-bold text-white">
                      +{badge.reward} Xu
                    </button>
                  )}
                  {claimed && <span className="mt-1 text-[9px] font-bold text-[#a3762e]">Đã đạt</span>}
                </div>
              )
            })}
          </div>
        </Section>
      </div>
      <Section title="Phần thưởng của riêng bạn" action={<button onClick={() => setSheet('reward')} className="text-xs font-bold text-[#174d38]">+ Thêm</button>}>
        <p className="mb-2 text-xs text-[#5d6f64]">Tự đặt phần thưởng ngoài đời và đổi bằng Xu khi xứng đáng.</p>
        <div className="space-y-2">
          {userData.rewards.map((reward) => (
            <div key={reward.id} className="flex items-center gap-3 rounded-2xl bg-[#f3f7f2] px-3 py-2.5">
              <span className="text-xl">🎁</span>
              <span className="min-w-0 flex-1">
                <b className="block truncate text-sm text-[#173e2f]">{reward.name}</b>
                <span className="text-[10px] text-[#8b968f]">Đã đổi {reward.redeemedAt?.length ?? 0} lần</span>
              </span>
              <button disabled={busy === reward.id || wallet.balance < reward.cost} onClick={() => void redeem(reward.id, reward.cost)} className="rounded-xl bg-[#174d38] px-3 py-1.5 text-[11px] font-bold text-white disabled:opacity-40">
                {reward.cost} Xu
              </button>
              <button aria-label="Xoá" onClick={() => updateUserData((c) => ({ rewards: c.rewards.filter((r) => r.id !== reward.id) }))} className="text-[#a1ada6]">
                ✕
              </button>
            </div>
          ))}
          {!userData.rewards.length && <p className="text-xs text-[#8b968f]">Ví dụ: “Trà sữa” 500 Xu, “Xem 1 tập phim” 300 Xu.</p>}
        </div>
      </Section>
      <Section title="Thư gửi bản thân tương lai" action={<button onClick={() => setSheet('letter')} className="text-xs font-bold text-[#174d38]">+ Viết thư</button>}>
        <div className="space-y-2">
          {userData.letters.map((letter) => {
            const unlocked = tierOrder.indexOf(letter.unlockTier) <= currentTier
            return (
              <details key={letter.id} className={`rounded-2xl p-3 ${unlocked ? 'bg-[#fff6e3]' : 'bg-[#f3f6f2]'}`}>
                <summary className="cursor-pointer list-none text-sm font-semibold text-[#173e2f]">
                  {unlocked ? '💌 Thư đã mở' : '🔒 Thư niêm phong'} · mở khi đạt {letter.unlockTier}
                </summary>
                <p className="mt-2 whitespace-pre-wrap text-sm text-[#4c6156]">{unlocked ? letter.text : 'Học tiếp để mở bức thư này nhé.'}</p>
                <p className="mt-1 text-[10px] text-[#8b968f]">Viết ngày {new Date(letter.createdAt).toLocaleDateString('vi-VN')}</p>
              </details>
            )
          })}
          {!userData.letters.length && <p className="text-xs text-[#8b968f]">Viết vài lời cho chính bạn, thư sẽ mở khi bạn lên cấp bậc đã chọn.</p>}
        </div>
      </Section>
      {sheet === 'reward' && <RewardForm onClose={() => setSheet('')} />}
      {sheet === 'letter' && <LetterForm currentTier={currentTier} onClose={() => setSheet('')} />}
    </div>
  )
}

const userTier = (minutes: number) => {
  const hours = [0, 6, 15, 40, 120, 240, 360, 730]
  let index = 0
  hours.forEach((h, i) => minutes >= h * 60 && (index = i))
  return tierOrder[index]
}

function ProgressRow({ title, value, target, reward, claimed, busy, onClaim, format = (n: number) => String(n) }: { title: string; value: number; target: number; reward: number; claimed: boolean; busy: boolean; onClaim: () => void; format?: (n: number) => string }) {
  const done = value >= target
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-[#f3f7f2] px-3 py-2.5">
      <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm ${claimed ? 'bg-[#d7b565] text-white' : done ? 'bg-[#2f7d57] text-white' : 'bg-white text-[#8b968f]'}`}>{claimed || done ? '✓' : '•'}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-[#173e2f]">{title}</p>
        <div className="mt-1 flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white">
            <div className="h-full rounded-full bg-[#2f7d57]" style={{ width: `${Math.min(100, (value / target) * 100)}%` }} />
          </div>
          <span className="text-[10px] text-[#7c8b82]">{format(Math.min(value, target))}/{format(target)}</span>
        </div>
      </div>
      {claimed ? (
        <span className="text-[10px] font-bold text-[#a3762e]">Đã nhận</span>
      ) : (
        <button disabled={!done || busy} onClick={onClaim} className="rounded-xl bg-[#174d38] px-2.5 py-1.5 text-[10px] font-bold text-white disabled:bg-[#e2e8e1] disabled:text-[#8b968f]">
          +{reward} Xu
        </button>
      )}
    </div>
  )
}

function RewardForm({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('')
  const [cost, setCost] = useState(300)
  return (
    <Sheet title="Phần thưởng mới" onClose={onClose}>
      <div className="space-y-3">
        <TextField label="Phần thưởng" value={name} onChange={setName} maxLength={40} placeholder="Ví dụ: Trà sữa trân châu" />
        <div>
          <p className="mb-1.5 text-xs font-semibold text-[#557163]">Giá</p>
          <Stepper value={cost} onChange={setCost} min={50} max={20000} step={50} unit="Xu" />
        </div>
        <button
          disabled={name.trim().length < 2}
          onClick={() => {
            updateUserData((c) => ({ rewards: [...c.rewards, { id: newId(), name: name.trim(), cost }] }))
            onClose()
          }}
          className={`${btnPrimary} w-full`}
        >
          Thêm phần thưởng
        </button>
      </div>
    </Sheet>
  )
}

function LetterForm({ currentTier, onClose }: { currentTier: number; onClose: () => void }) {
  const options = tierOrder.slice(currentTier + 1)
  const [text, setText] = useState('')
  const [tier, setTier] = useState(options[0] ?? tierOrder[tierOrder.length - 1])
  return (
    <Sheet title="Thư cho bản thân tương lai" onClose={onClose}>
      <div className="space-y-3">
        <TextField multiline label="Lời nhắn" value={text} onChange={setText} maxLength={1000} placeholder="Gửi mình của tương lai…" />
        <div>
          <p className="mb-1.5 text-xs font-semibold text-[#557163]">Mở khi đạt cấp</p>
          <div className="flex flex-wrap gap-2">
            {(options.length ? options : [tier]).map((option) => (
              <button key={option} onClick={() => setTier(option)} className={`rounded-full px-3 py-1.5 text-xs font-bold ${tier === option ? 'bg-[#174d38] text-white' : 'bg-white text-[#315140] shadow-sm'}`}>
                {option}
              </button>
            ))}
          </div>
        </div>
        <button
          disabled={text.trim().length < 2}
          onClick={() => {
            updateUserData((c) => ({ letters: [...c.letters, { id: newId(), text: text.trim(), unlockTier: tier, createdAt: new Date().toISOString() }] }))
            onClose()
          }}
          className={`${btnPrimary} w-full`}
        >
          Niêm phong thư
        </button>
      </div>
    </Sheet>
  )
}

export type { SessionRecord }
export { startHour }
