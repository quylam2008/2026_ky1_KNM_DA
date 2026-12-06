import type { ReactNode } from 'react'
import { colorOfTask, useUserData, type UserData } from './userdata'
import { guessSubjectIcon, type SubjectIconId } from './subject-guess'

export { guessSubjectIcon, type SubjectIconId }

// Icon cho từng môn học, cùng nét vẽ với bộ icon của app. Người dùng chọn được; chưa chọn thì đoán theo tên môn.

const paths: Record<SubjectIconId, ReactNode> = {
  math: <path d="M7 4v6M4 7h6M14 7h6M5 15l4 4M9 15l-4 4M14 15.5h6M14 18.5h6" />,
  language: (
    <>
      <path d="M4 5h10v7H8.5L5 15v-3H4z" />
      <path d="M17 9h3v7h-1v3l-3-3h-4v-2" />
      <path d="m7 10 2-4 2 4M7.7 8.6h2.6" />
    </>
  ),
  code: <path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14" />,
  book: <path d="M12 6.5C9.5 4.8 6.5 4.5 4 5.2v13.3c2.5-.7 5.5-.4 8 1.3 2.5-1.7 5.5-2 8-1.3V5.2c-2.5-.7-5.5-.4-8 1.3zM12 6.5v13.3" />,
  atom: (
    <>
      <ellipse cx="12" cy="12" rx="9" ry="3.6" />
      <ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(60 12 12)" />
      <ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(120 12 12)" />
      <circle cx="12" cy="12" r="1" fill="currentColor" />
    </>
  ),
  flask: <path d="M9 3h6M10 3v6.5L5 18a2 2 0 0 0 1.8 3h10.4A2 2 0 0 0 19 18l-5-8.5V3M7.2 15h9.6" />,
  dna: <path d="M7 3c0 5 10 6 10 11 0 3-2 5-2 7M17 3c0 5-10 6-10 11 0 3 2 5 2 7M8.5 7h7M8 17h8" />,
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c3.2 3.3 3.2 14.7 0 18M12 3c-3.2 3.3-3.2 14.7 0 18" />
    </>
  ),
  history: <path d="M3 21h18M5 18h14M6 18v-7M10 18v-7M14 18v-7M18 18v-7M3.5 11h17L12 4z" />,
  art: (
    <>
      <path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-.9 2-1.8 0-1.4-1.2-1.8-.3-2.9.9-1 4.2.1 5.6-1.8A8.5 8.5 0 0 0 12 3z" />
      <circle cx="7.5" cy="11" r="1.1" fill="currentColor" />
      <circle cx="10.5" cy="7" r="1.1" fill="currentColor" />
      <circle cx="15.5" cy="8" r="1.1" fill="currentColor" />
    </>
  ),
  music: (
    <>
      <path d="M9 18V5.5l11-2.3v12.5" />
      <circle cx="6.5" cy="18" r="2.5" />
      <circle cx="17.5" cy="15.7" r="2.5" />
    </>
  ),
  sport: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M5.6 5.6c3.6 3.3 3.6 9.5 0 12.8M18.4 5.6c-3.6 3.3-3.6 9.5 0 12.8" />
    </>
  ),
  money: (
    <>
      <rect x="3" y="6.5" width="18" height="11" rx="2" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M6.5 10v4M17.5 10v4" />
    </>
  ),
  pen: <path d="m4 20 4.5-1L19 8.5 15.5 5 5 15.5zM13.5 7l3.5 3.5" />,
  idea: <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z" />,
}

export const subjectIconNames: Record<SubjectIconId, string> = {
  math: 'Toán',
  language: 'Ngoại ngữ',
  code: 'Lập trình',
  book: 'Văn, đọc',
  atom: 'Vật lý',
  flask: 'Hoá học',
  dna: 'Sinh học',
  globe: 'Địa lý',
  history: 'Lịch sử',
  art: 'Mỹ thuật',
  music: 'Âm nhạc',
  sport: 'Thể thao',
  money: 'Kinh tế',
  pen: 'Viết',
  idea: 'Khác',
}
export const subjectIconIds = Object.keys(paths) as SubjectIconId[]

export const iconOfTask = (userData: UserData, task: { id: string; name: string }) =>
  (userData.subjectIcons?.[task.id] as SubjectIconId | undefined) ?? guessSubjectIcon(task.name)

export function SubjectGlyph({ icon, size = 18, className }: { icon: SubjectIconId; size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {paths[icon]}
    </svg>
  )
}

/** Ô vuông bo góc màu của môn, icon trắng ở giữa. */
export function SubjectBadge({
  task,
  index = 0,
  size = 28,
  icon,
  color,
}: {
  task?: { id: string; name: string } | null
  index?: number
  size?: number
  icon?: SubjectIconId
  color?: string
}) {
  const userData = useUserData()
  const glyph = icon ?? (task ? iconOfTask(userData, task) : 'idea')
  const background = color ?? (task ? colorOfTask(userData, task.id, index) : '#8b968f')
  return (
    <span
      className="grid shrink-0 place-items-center text-white shadow-[inset_0_-2px_0_rgba(0,0,0,.12)]"
      style={{ width: size, height: size, borderRadius: size * 0.32, background }}
    >
      <SubjectGlyph icon={glyph} size={Math.round(size * 0.62)} />
    </span>
  )
}
