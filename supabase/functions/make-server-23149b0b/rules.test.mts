// Chạy: node supabase/functions/make-server-23149b0b/rules.test.mts
import assert from 'node:assert/strict'
import { coinMultiplier, computeStats, dailyQuests, vnDate, weekKey, type SessionRecord } from './rules.ts'

const s = (id: string, minutes: number, completedAt: string, status?: 'done' | 'failed'): SessionRecord =>
  ({ id, taskId: 't1', taskName: 'Toán', plantId: null, minutes, completedAt, status }) as SessionRecord

// 23:30 UTC là 6:30 sáng hôm sau giờ Việt Nam.
assert.equal(vnDate('2026-12-05T23:30:00Z'), '2026-12-06')
assert.equal(weekKey('2026-12-06'), '2026-11-30') // Chủ nhật thuộc tuần bắt đầu thứ Hai 30/11

const stats = computeStats([
  s('a', 25, '2026-12-01T03:00:00Z'),
  s('b', 120, '2026-12-02T03:00:00Z'),
  s('c', 30, '2026-12-02T05:00:00Z', 'failed'),
])
assert.equal(stats.doneCount, 2)
assert.equal(stats.failedCount, 1)
assert.equal(stats.totalMinutes, 145)
assert.equal(stats.longest?.minutes, 120)

assert.deepEqual(dailyQuests('2026-12-06').map((q) => q.id), dailyQuests('2026-12-06').map((q) => q.id))
assert.equal(dailyQuests('2026-12-06').length, 3)
assert.equal(coinMultiplier(2), 1)
assert.equal(coinMultiplier(7), 1.3)
assert.equal(coinMultiplier(30), 1.5)
console.log('rules ok')
