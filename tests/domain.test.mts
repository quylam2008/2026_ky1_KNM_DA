// Chạy: node tests/domain.test.mts
import assert from 'node:assert/strict'
import { normalizeDomain } from '../src/domain.ts'

assert.equal(normalizeDomain('https://www.youtube.com/watch?v=1'), 'youtube.com')
assert.equal(normalizeDomain('m.facebook.com'), 'facebook.com')
assert.equal(normalizeDomain(' TikTok.com/@a '), 'tiktok.com')
assert.equal(normalizeDomain('youtube'), '')
assert.equal(normalizeDomain(''), '')
console.log('domain ok')
