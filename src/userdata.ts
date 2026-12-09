import { useSyncExternalStore } from 'react'
import { loadUserData, saveUserData } from './supabase-api'

// Dữ liệu kế hoạch cá nhân (việc cần làm, ngày thi, lịch học, mục tiêu môn...) lưu trên máy chủ.
// Giữ bản sao trên máy để mở app không mạng vẫn xem được, và gộp nhiều lần sửa thành một lần lưu.

export type Todo = { id: string; text: string; taskId?: string; done: boolean; createdAt: string }
export type Exam = { id: string; name: string; date: string; taskId?: string; chapters?: number; doneChapters?: number }
export type ScheduleItem = { id: string; day: number; time: string; taskId: string; minutes: number }
export type DailyReview = { rating: number; text: string; tomorrow: string }
export type RewardItem = { id: string; name: string; cost: number; redeemedAt?: string[] }
export type Letter = { id: string; text: string; unlockTier: string; createdAt: string; openedAt?: string }
export type GardenDecor = { id: string; item: string; x: number; y: number }

export type UserData = {
  subjectColors: Record<string, string>
  subjectIcons: Record<string, string>
  archivedTaskIds: string[]
  weeklyGoalHours: number
  subjectGoals: Record<string, number>
  todos: Todo[]
  exams: Exam[]
  schedule: ScheduleItem[]
  restDays: string[]
  reviews: Record<string, DailyReview>
  rewards: RewardItem[]
  letters: Letter[]
  plantNames: Record<string, string>
  tags: string[]
  decor: GardenDecor[]
  watered: string[]
  /** Trang web xếp vùng màu, theo dõi trên Android qua quyền Trợ năng. */
  sites: FocusSite[]
}

export type FocusSite = { domain: string; group: 'red' | 'yellow' | 'green' }

export const emptyUserData: UserData = {
  subjectColors: {},
  subjectIcons: {},
  archivedTaskIds: [],
  weeklyGoalHours: 14,
  subjectGoals: {},
  todos: [],
  exams: [],
  schedule: [],
  restDays: [],
  reviews: {},
  rewards: [],
  letters: [],
  plantNames: {},
  tags: ['Ôn thi', 'Bài tập', 'Đọc sách', 'Học từ mới'],
  decor: [],
  watered: [],
  sites: [
    { domain: 'facebook.com', group: 'red' },
    { domain: 'tiktok.com', group: 'red' },
    { domain: 'youtube.com', group: 'yellow' },
    { domain: 'wikipedia.org', group: 'green' },
  ],
}

const CACHE = 'focust-user-data'
const listeners = new Set<() => void>()
let data: UserData = (() => {
  try {
    return { ...emptyUserData, ...(JSON.parse(localStorage.getItem(CACHE) ?? '{}') as Partial<UserData>) }
  } catch {
    return emptyUserData
  }
})()
let saveTimer = 0
let onError: (message: string) => void = () => {}

const emit = () => listeners.forEach((listener) => listener())

export const setUserDataErrorHandler = (handler: (message: string) => void) => {
  onError = handler
}

export async function syncUserData() {
  try {
    const remote = await loadUserData()
    data = { ...emptyUserData, ...remote }
    localStorage.setItem(CACHE, JSON.stringify(data))
    emit()
  } catch {
    // Không có mạng hoặc máy chủ chưa cập nhật: dùng bản trên máy.
  }
}

export function updateUserData(patch: Partial<UserData> | ((current: UserData) => Partial<UserData>)) {
  data = { ...data, ...(typeof patch === 'function' ? patch(data) : patch) }
  localStorage.setItem(CACHE, JSON.stringify(data))
  emit()
  window.clearTimeout(saveTimer)
  saveTimer = window.setTimeout(() => {
    saveUserData(data).catch((error) =>
      onError(error instanceof Error ? `Chưa lưu được kế hoạch: ${error.message}` : 'Chưa lưu được kế hoạch.'),
    )
  }, 800)
}

export const getUserData = () => data

export function useUserData() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => data,
  )
}

export const newId = () => crypto.randomUUID()

export const subjectPalette = ['#2f7d57', '#4b6cb7', '#c2893a', '#a8487a', '#2c8c8c', '#d9604c', '#6a5acd', '#7a8a2e']
export const colorOfTask = (userData: UserData, taskId: string, index = 0) =>
  userData.subjectColors[taskId] ?? subjectPalette[index % subjectPalette.length]
