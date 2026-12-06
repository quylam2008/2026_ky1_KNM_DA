import { useSyncExternalStore } from 'react'

// Cài đặt cá nhân lưu trên máy (không cần máy chủ), mọi component cùng đọc một nguồn.

export type ThemeId = 'forest' | 'night' | 'ocean' | 'sakura' | 'autumn'
export type SceneId = 'none' | 'forest' | 'sea' | 'stars' | 'sunset'
export type DarkMode = 'auto' | 'light' | 'dark'
export type ClockStyle = 'ring' | 'hourglass' | 'digits'
export type SoundId = 'rain' | 'wind' | 'cafe' | 'fire' | 'waves' | 'birds' | 'white'

export type Prefs = {
  pomodoro: { enabled: boolean; focus: number; short: number; long: number; rounds: number; autoBreak: boolean }
  theme: ThemeId
  dark: DarkMode
  scene: SceneId
  clock: ClockStyle
  minimal: boolean
  keepAwake: boolean
  limitPauses: boolean
  sounds: Partial<Record<SoundId, number>>
  reminder: { enabled: boolean; time: string }
  quotes: string[]
  onboarded: boolean
  socialBreakMinutes: number
}

export const defaultPrefs: Prefs = {
  pomodoro: { enabled: false, focus: 25, short: 5, long: 15, rounds: 4, autoBreak: true },
  theme: 'forest',
  dark: 'auto',
  scene: 'none',
  clock: 'ring',
  minimal: false,
  keepAwake: true,
  limitPauses: false,
  sounds: {},
  reminder: { enabled: false, time: '20:00' },
  quotes: [],
  onboarded: false,
  socialBreakMinutes: 0,
}

const KEY = 'focust-prefs'
const listeners = new Set<() => void>()

const read = (): Prefs => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Prefs>
    return {
      ...defaultPrefs,
      ...saved,
      pomodoro: { ...defaultPrefs.pomodoro, ...saved.pomodoro },
      reminder: { ...defaultPrefs.reminder, ...saved.reminder },
    }
  } catch {
    return defaultPrefs
  }
}

let current = typeof localStorage === 'undefined' ? defaultPrefs : read()

export const getPrefs = () => current

export function setPrefs(patch: Partial<Prefs> | ((prefs: Prefs) => Partial<Prefs>)) {
  const next = { ...current, ...(typeof patch === 'function' ? patch(current) : patch) }
  current = next
  localStorage.setItem(KEY, JSON.stringify(next))
  listeners.forEach((listener) => listener())
}

// Chế độ tối: theo lựa chọn, hoặc theo máy khi để Tự động. Chủ đề Đêm tối luôn là tối.
const systemDark = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches
export const isDarkMode = (prefs: Prefs) =>
  prefs.theme === 'night' || prefs.dark === 'dark' || (prefs.dark === 'auto' && systemDark())
if (typeof matchMedia !== 'undefined')
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    current = { ...current }
    listeners.forEach((listener) => listener())
  })

export function usePrefs() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
  )
}

export const themes: Record<ThemeId, { name: string; card: string; accent: string; page: string; shell: string; ink: string }> = {
  forest: { name: 'Rừng xanh', card: '#174d38', accent: '#d7b565', page: '#edf1ed', shell: '#f8faf6', ink: '#173e2f' },
  night: { name: 'Đêm tối', card: '#1b2331', accent: '#8fb8ff', page: '#0f141c', shell: '#151b25', ink: '#e7edf6' },
  ocean: { name: 'Biển sâu', card: '#14506b', accent: '#7fd6d0', page: '#e9f1f4', shell: '#f6fafb', ink: '#123b4d' },
  sakura: { name: 'Hoa anh đào', card: '#7a3b55', accent: '#f6b8cc', page: '#f6eef1', shell: '#fdf8fa', ink: '#4f2537' },
  autumn: { name: 'Mùa thu', card: '#6b3b1f', accent: '#f0b35a', page: '#f3ede6', shell: '#fbf8f4', ink: '#4a2a17' },
}

export const scenes: Record<SceneId, { name: string; css: string }> = {
  none: { name: 'Mặc định', css: '' },
  forest: { name: 'Rừng sương', css: 'linear-gradient(180deg,#2f6b4f 0%,#174d38 55%,#0f3526 100%)' },
  sea: { name: 'Biển đêm', css: 'linear-gradient(180deg,#1f5e86 0%,#123f5d 60%,#0b2a40 100%)' },
  stars: { name: 'Trời sao', css: 'radial-gradient(1px 1px at 20% 30%,#fff8 50%,transparent 51%),radial-gradient(1px 1px at 70% 20%,#fff9 50%,transparent 51%),radial-gradient(1.5px 1.5px at 40% 70%,#fffa 50%,transparent 51%),radial-gradient(1px 1px at 85% 60%,#fff8 50%,transparent 51%),linear-gradient(180deg,#141b3a,#0b1024)' },
  sunset: { name: 'Hoàng hôn', css: 'linear-gradient(180deg,#e0865b 0%,#a4486a 55%,#3b2350 100%)' },
}

export const soundNames: Record<SoundId, string> = {
  rain: 'Mưa',
  wind: 'Gió rừng',
  cafe: 'Quán cà phê',
  fire: 'Lửa trại',
  waves: 'Sóng biển',
  birds: 'Chim hót',
  white: 'Tiếng ồn trắng',
}

export const builtInQuotes = [
  'Một cây lớn bắt đầu từ một hạt mầm nhỏ.',
  'Hôm nay học một chút, mai sẽ nhẹ hơn nhiều.',
  'Tập trung 25 phút, thế giới chờ được.',
  'Kỷ luật là chọn điều bạn muốn nhất thay vì điều bạn muốn ngay.',
  'Không cần nhanh, chỉ cần không dừng lại.',
  'Rừng không mọc trong một ngày, kiến thức cũng vậy.',
  'Điện thoại có thể chờ, ước mơ thì không.',
  'Bạn của tương lai sẽ cảm ơn bạn của hôm nay.',
]
