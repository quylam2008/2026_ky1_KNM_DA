import type { HistoryView, SessionRecord } from './supabase-api'

// Lịch sử phiên lưu thêm trên máy để khu rừng vẫn hiện khi mất mạng hoặc máy chủ chưa cập nhật.
export const HISTORY_CACHE = 'focust-history'
const emptyHistory: HistoryView = { sessions: [], claims: { badges: [], quests: {}, weekly: [] }, freezes: 0 }
export function readHistoryCache(): HistoryView {
  try {
    return { ...emptyHistory, ...(JSON.parse(localStorage.getItem(HISTORY_CACHE) ?? '{}') as Partial<HistoryView>) }
  } catch {
    return emptyHistory
  }
}
export function localSession(input: { minutes: number; taskId: string; plantId: string | null }, tasks: { id: string; name: string }[], status: 'done' | 'failed'): SessionRecord {
  return {
    id: `local-${crypto.randomUUID()}`,
    taskId: input.taskId,
    taskName: tasks.find((task) => task.id === input.taskId)?.name ?? 'Môn học',
    plantId: input.plantId,
    minutes: input.minutes,
    completedAt: new Date().toISOString(),
    status,
  }
}
// shortcut: phiên gửi bù lúc có mạng lại mang giờ gửi, nên có thể trùng một cây; thêm completedAt vào phiên gửi bù nếu thấy phiền.
// Giữ phiên chỉ có trên máy nếu máy chủ chưa có phiên tương ứng (cùng số phút, lệch dưới 5 phút).
export function mergeHistory(remote: HistoryView, local: HistoryView): HistoryView {
  const extra = local.sessions.filter(
    (session) =>
      session.id.startsWith('local-') &&
      !remote.sessions.some(
        (item) =>
          item.minutes === session.minutes &&
          Math.abs(new Date(item.completedAt).getTime() - new Date(session.completedAt).getTime()) < 5 * 60e3,
      ),
  )
  return { ...remote, sessions: [...remote.sessions, ...extra].sort((a, b) => a.completedAt.localeCompare(b.completedAt)) }
}

