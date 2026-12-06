// Luật thống kê, huy hiệu, nhiệm vụ: dùng chung cho app và máy chủ (máy chủ kiểm tra lại trước khi thưởng Xu).

export type SessionRecord = {
  id: string
  taskId: string
  taskName: string
  plantId: string | null
  minutes: number
  completedAt: string
  status?: 'done' | 'failed'
  reason?: string
  note?: string
  rating?: number
  tag?: string
  gardenId?: string | null
}

const VN_OFFSET = 7 * 3600e3
export const vnDate = (iso: string | number) => new Date(new Date(iso).getTime() + VN_OFFSET).toISOString().slice(0, 10)
export const vnHour = (iso: string | number) => new Date(new Date(iso).getTime() + VN_OFFSET).getUTCHours()
export const startHour = (s: SessionRecord) => vnHour(new Date(s.completedAt).getTime() - s.minutes * 60e3)

// Tuần bắt đầu từ thứ Hai, khóa là ngày thứ Hai đó.
export const weekKey = (dateKey: string) => {
  const d = new Date(`${dateKey}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d.toISOString().slice(0, 10)
}

export type Stats = ReturnType<typeof computeStats>

export function computeStats(sessions: SessionRecord[], streak = 0) {
  const done = sessions.filter((s) => s.status !== 'failed')
  const failed = sessions.filter((s) => s.status === 'failed')
  const byDay = new Map<string, number>()
  const byHour = Array(24).fill(0) as number[]
  const byTask = new Map<string, { name: string; minutes: number; count: number }>()
  for (const s of done) {
    const day = vnDate(s.completedAt)
    byDay.set(day, (byDay.get(day) ?? 0) + s.minutes)
    byHour[startHour(s)] += s.minutes
    const entry = byTask.get(s.taskId) ?? { name: s.taskName, minutes: 0, count: 0 }
    entry.minutes += s.minutes
    entry.count += 1
    byTask.set(s.taskId, entry)
  }
  let maxDay = { date: '', minutes: 0 }
  for (const [date, minutes] of byDay) if (minutes > maxDay.minutes) maxDay = { date, minutes }
  const longest = done.reduce<SessionRecord | null>((best, s) => (!best || s.minutes > best.minutes ? s : best), null)
  return {
    totalMinutes: done.reduce((sum, s) => sum + s.minutes, 0),
    doneCount: done.length,
    failedCount: failed.length,
    successRate: sessions.length ? done.length / sessions.length : 0,
    byDay,
    byHour,
    byTask,
    maxDay,
    longest,
    nightOwl: done.filter((s) => { const h = vnHour(s.completedAt); return h >= 22 || h < 3 }).length,
    earlyBird: done.filter((s) => startHour(s) >= 4 && startHour(s) < 7).length,
    marathon: done.filter((s) => s.minutes >= 120).length,
    subjects: byTask.size,
    daysStudied: byDay.size,
    streak,
  }
}

export type Badge = { id: string; name: string; desc: string; icon: string; reward: number; progress: (s: Stats) => [number, number] }

export const badges: Badge[] = [
  { id: 'first_tree', name: 'Hạt mầm đầu tiên', desc: 'Hoàn thành phiên học đầu tiên', icon: '🌱', reward: 50, progress: (s) => [s.doneCount, 1] },
  { id: 'trees_10', name: 'Vườn nhỏ', desc: 'Trồng 10 cây', icon: '🌿', reward: 100, progress: (s) => [s.doneCount, 10] },
  { id: 'trees_50', name: 'Khu rừng non', desc: 'Trồng 50 cây', icon: '🌳', reward: 200, progress: (s) => [s.doneCount, 50] },
  { id: 'trees_200', name: 'Người gieo rừng', desc: 'Trồng 200 cây', icon: '🏞️', reward: 500, progress: (s) => [s.doneCount, 200] },
  { id: 'hours_10', name: '10 giờ vàng', desc: 'Tổng 10 giờ tập trung', icon: '⏱️', reward: 100, progress: (s) => [s.totalMinutes, 600] },
  { id: 'hours_100', name: 'Trăm giờ bền bỉ', desc: 'Tổng 100 giờ tập trung', icon: '🏅', reward: 400, progress: (s) => [s.totalMinutes, 6000] },
  { id: 'hours_500', name: 'Bậc thầy tập trung', desc: 'Tổng 500 giờ tập trung', icon: '👑', reward: 600, progress: (s) => [s.totalMinutes, 30000] },
  { id: 'streak_7', name: 'Một tuần không nghỉ', desc: 'Chuỗi 7 ngày liên tục', icon: '🔥', reward: 150, progress: (s) => [s.streak, 7] },
  { id: 'streak_30', name: 'Tháng kỷ luật', desc: 'Chuỗi 30 ngày liên tục', icon: '💎', reward: 500, progress: (s) => [s.streak, 30] },
  { id: 'night_owl', name: 'Cú đêm', desc: '5 phiên hoàn thành sau 22 giờ', icon: '🦉', reward: 80, progress: (s) => [s.nightOwl, 5] },
  { id: 'early_bird', name: 'Chim sớm', desc: '5 phiên bắt đầu trước 7 giờ sáng', icon: '🐦', reward: 80, progress: (s) => [s.earlyBird, 5] },
  { id: 'marathon', name: 'Chạy marathon', desc: 'Một phiên dài từ 2 giờ', icon: '🏃', reward: 120, progress: (s) => [s.marathon, 1] },
  { id: 'big_day', name: 'Ngày bùng nổ', desc: 'Học 6 giờ trong một ngày', icon: '🚀', reward: 150, progress: (s) => [s.maxDay.minutes, 360] },
  { id: 'polymath', name: 'Đa tài', desc: 'Học 5 môn khác nhau', icon: '📚', reward: 100, progress: (s) => [s.subjects, 5] },
  { id: 'regular', name: 'Chăm chỉ', desc: 'Học vào 30 ngày khác nhau', icon: '📅', reward: 200, progress: (s) => [s.daysStudied, 30] },
]

export type Quest = { id: string; text: string; reward: number; progress: (today: SessionRecord[]) => [number, number] }

const questPool: Quest[] = [
  { id: 'two_sessions', text: 'Hoàn thành 2 phiên học', reward: 40, progress: (t) => [t.filter((s) => s.status !== 'failed').length, 2] },
  { id: 'three_sessions', text: 'Hoàn thành 3 phiên học', reward: 60, progress: (t) => [t.filter((s) => s.status !== 'failed').length, 3] },
  { id: 'study_60', text: 'Học đủ 60 phút', reward: 40, progress: (t) => [t.filter((s) => s.status !== 'failed').reduce((a, s) => a + s.minutes, 0), 60] },
  { id: 'study_120', text: 'Học đủ 2 giờ', reward: 60, progress: (t) => [t.filter((s) => s.status !== 'failed').reduce((a, s) => a + s.minutes, 0), 120] },
  { id: 'morning', text: 'Xong 1 phiên trước 9 giờ sáng', reward: 50, progress: (t) => [t.filter((s) => s.status !== 'failed' && vnHour(s.completedAt) < 9).length, 1] },
  { id: 'long_45', text: 'Một phiên dài từ 45 phút', reward: 40, progress: (t) => [t.filter((s) => s.status !== 'failed' && s.minutes >= 45).length, 1] },
  { id: 'two_subjects', text: 'Học 2 môn khác nhau', reward: 40, progress: (t) => [new Set(t.filter((s) => s.status !== 'failed').map((s) => s.taskId)).size, 2] },
  { id: 'with_note', text: 'Ghi chú sau một phiên học', reward: 30, progress: (t) => [t.filter((s) => s.note).length, 1] },
]

export function dailyQuests(dateKey: string): Quest[] {
  let seed = [...dateKey].reduce((sum, ch) => sum * 31 + ch.charCodeAt(0), 7) >>> 0
  const pool = [...questPool]
  const picked: Quest[] = []
  while (picked.length < 3) {
    seed = (seed * 1103515245 + 12345) >>> 0
    picked.push(pool.splice(seed % pool.length, 1)[0])
  }
  return picked
}

export const weeklyChallenge = {
  id: 'weekly_10h',
  text: 'Học tổng 10 giờ trong tuần này',
  reward: 500,
  progress: (week: SessionRecord[]): [number, number] => [week.filter((s) => s.status !== 'failed').reduce((a, s) => a + s.minutes, 0), 600],
}

// Hệ số Xu theo chuỗi ngày học liên tục.
export const coinMultiplier = (streak: number) => (streak >= 14 ? 1.5 : streak >= 7 ? 1.3 : streak >= 3 ? 1.2 : 1)
