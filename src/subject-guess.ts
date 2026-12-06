// Đoán icon môn học từ tên môn (tách riêng để chạy thử bằng node).

export type SubjectIconId =
  | 'math'
  | 'language'
  | 'code'
  | 'book'
  | 'atom'
  | 'flask'
  | 'dna'
  | 'globe'
  | 'history'
  | 'art'
  | 'music'
  | 'sport'
  | 'money'
  | 'pen'
  | 'idea'

// Từ khoá viết không dấu, so khớp theo từng từ trong tên môn.
const keywords: [SubjectIconId, string[]][] = [
  ['math', ['toan', 'math', 'dai so', 'hinh hoc', 'giai tich', 'xac suat', 'thong ke', 'calculus']],
  ['code', ['lap trinh', 'code', 'tin hoc', 'tin', 'python', 'web', 'java', 'may tinh', 'cntt', 'it', 'ai']],
  ['language', ['tieng', 'anh', 'english', 'ielts', 'toeic', 'ngoai ngu', 'nhat', 'han', 'trung', 'phap', 'duc', 'japanese', 'korean']],
  ['book', ['van', 'ngu van', 'van hoc', 'doc', 'doc sach', 'literature']],
  ['atom', ['ly', 'vat ly', 'physics']],
  ['flask', ['hoa', 'hoa hoc', 'chemistry']],
  ['dna', ['sinh', 'sinh hoc', 'biology', 'y', 'duoc']],
  ['globe', ['dia', 'dia ly', 'geography']],
  ['history', ['su', 'lich su', 'history', 'gdcd', 'chinh tri', 'triet']],
  ['art', ['ve', 'my thuat', 'art', 'thiet ke', 'design']],
  ['music', ['nhac', 'am nhac', 'music', 'dan', 'piano', 'guitar']],
  ['sport', ['the duc', 'the thao', 'gym', 'bong', 'chay', 'yoga', 'boi']],
  ['money', ['kinh te', 'tai chinh', 'ke toan', 'marketing', 'kinh doanh', 'economics']],
  ['pen', ['viet', 'essay', 'luan']],
]

// Từ dài khớp trước, để "địa lý" không bị nhận nhầm là "lý".
const byLength = keywords
  .flatMap(([icon, words]) => words.map((word) => [icon, word] as const))
  .sort((a, b) => b[1].length - a[1].length)

export function guessSubjectIcon(name: string): SubjectIconId {
  const text = ` ${name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()} `
  return byLength.find(([, word]) => text.includes(` ${word} `))?.[0] ?? 'idea'
}

