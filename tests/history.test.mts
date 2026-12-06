// Chạy: node tests/history.test.mts
import assert from 'node:assert/strict'
import { mergeHistory } from '../src/history.ts'

const base = { claims: { badges: [], quests: {}, weekly: [] }, freezes: 0 }
const s = (id: string, minutes: number, at: string) => ({ id, taskId: 't', taskName: 'T', plantId: null, minutes, completedAt: at, status: 'done' as const })

const local = { ...base, sessions: [s('local-a', 25, '2026-12-06T10:00:00Z'), s('local-b', 45, '2026-12-06T11:00:00Z'), s('old', 30, '2026-12-05T09:00:00Z')] }
const remote = { ...base, sessions: [s('r1', 25, '2026-12-06T10:01:00Z')] }
const merged = mergeHistory(remote, local)
// local-a đã có trên máy chủ (r1), local-b chưa có nên giữ lại, phiên cũ không có tiền tố local- thì theo máy chủ.
assert.deepEqual(merged.sessions.map((x) => x.id), ['r1', 'local-b'])
console.log('history ok')
