// Chạy: node tests/subject-guess.test.mts
import assert from 'node:assert/strict'
import { guessSubjectIcon } from '../src/subject-guess.ts'

assert.equal(guessSubjectIcon('Toán cao cấp'), 'math')
assert.equal(guessSubjectIcon('Tiếng Anh'), 'language')
assert.equal(guessSubjectIcon('Lập trình Web'), 'code')
assert.equal(guessSubjectIcon('Vật lý 12'), 'atom')
assert.equal(guessSubjectIcon('Hoá học'), 'flask')
assert.equal(guessSubjectIcon('Lịch sử Đảng'), 'history')
assert.equal(guessSubjectIcon('Địa lý'), 'globe')
assert.equal(guessSubjectIcon('Ngữ văn'), 'book')
assert.equal(guessSubjectIcon('Kinh tế vĩ mô'), 'money')
assert.equal(guessSubjectIcon('Linh tinh'), 'idea')
console.log('subject-guess ok')
