import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'

// Thông báo hẹn giờ: trên điện thoại dùng thông báo hệ thống (đến cả khi app đóng),
// trên web dùng Notification + setTimeout (chỉ khi tab còn mở).

const native = Capacitor.isNativePlatform()
const webTimers = new Map<number, number>()

async function allowed() {
  if (native) {
    const status = await LocalNotifications.checkPermissions()
    if (status.display === 'granted') return true
    return (await LocalNotifications.requestPermissions()).display === 'granted'
  }
  if (!('Notification' in window)) return false
  if (Notification.permission === 'granted') return true
  return (await Notification.requestPermission()) === 'granted'
}

export async function notifyAt(id: number, title: string, body: string, at: number) {
  try {
    if (!(await allowed())) return false
    cancelNotification(id)
    if (native) {
      await LocalNotifications.schedule({ notifications: [{ id, title, body, schedule: { at: new Date(at), allowWhileIdle: true } }] })
    } else {
      webTimers.set(id, window.setTimeout(() => new Notification(title, { body }), Math.max(0, at - Date.now())))
    }
    return true
  } catch {
    return false
  }
}

// Lặp mỗi tuần (weekday: 1 = Chủ nhật ... 7 = Thứ bảy, theo Capacitor) hoặc mỗi ngày khi không truyền weekday.
export async function notifyRepeating(id: number, title: string, body: string, hour: number, minute: number, weekday?: number) {
  try {
    if (!(await allowed())) return false
    cancelNotification(id)
    if (native) {
      await LocalNotifications.schedule({
        notifications: [{ id, title, body, schedule: { on: { hour, minute, ...(weekday ? { weekday } : {}) }, allowWhileIdle: true } }],
      })
      return true
    }
    // Web: hẹn lần kế tiếp, tới giờ thì hẹn lại.
    const schedule = () => {
      const next = new Date()
      next.setHours(hour, minute, 0, 0)
      while (next.getTime() <= Date.now() || (weekday && next.getDay() + 1 !== weekday)) next.setDate(next.getDate() + 1)
      webTimers.set(
        id,
        window.setTimeout(() => {
          new Notification(title, { body })
          schedule()
        }, next.getTime() - Date.now()),
      )
    }
    schedule()
    return true
  } catch {
    return false
  }
}

export function cancelNotification(id: number) {
  const timer = webTimers.get(id)
  if (timer) window.clearTimeout(timer)
  webTimers.delete(id)
  if (native) void LocalNotifications.cancel({ notifications: [{ id }] }).catch(() => {})
}
