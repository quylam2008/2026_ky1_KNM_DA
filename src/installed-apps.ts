'use client'

import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { getUserData } from './userdata'

export type DetectedApp = {
  identifier: string
  name: string
  platform: 'android' | 'ios'
}

type TrackedApp = {
  identifier: string
  name: string
  group: 'red' | 'yellow' | 'green'
}

export type UsbDeviceView = {
  deviceName: string
  manufacturerName: string
  productName: string
  vendorId: number
  productId: number
  deviceClass: number
  interfaceCount: number
  permissionGranted: boolean
}

type UsbDevicesResult = {
  usbHostSupported: boolean
  devices: UsbDeviceView[]
}

type NativeDetector = {
  getInstalledApps: () => Promise<{ apps: DetectedApp[] }>
  getUsbDevices?: () => Promise<UsbDevicesResult>
  addListener?: (
    eventName: 'usbDevicesChanged',
    listener: (result: UsbDevicesResult) => void,
  ) => Promise<PluginListenerHandle>
  getMonitoringPermissions?: () => Promise<{
    usageAccess: boolean
    notificationsEnabled: boolean
    webAccess?: boolean
  }>
  openAccessibilitySettings?: () => Promise<void>
  openUsageAccessSettings?: () => Promise<void>
  openNotificationSettings?: () => Promise<void>
  startFocusAppMonitoring?: (options: {
    apps: TrackedApp[]
    durationSeconds: number
    totalSeconds: number
    plant: string
  }) => Promise<{ started: boolean; message?: string }>
  stopFocusAppMonitoring?: (options: { holoState: number }) => Promise<void>
  consumeRedAppResetRequest?: () => Promise<{ appName: string }>
}

declare global {
  interface Window {
    FocustNative?: NativeDetector
    Capacitor?: {
      Plugins?: {
        InstalledApps?: NativeDetector
      }
      getPlatform?: () => string
    }
  }
}

const getNativeDetector = () => {
  if (!Capacitor.isNativePlatform()) return undefined
  return registerPlugin<NativeDetector>('InstalledApps')
}

export async function detectInstalledApps(): Promise<
  | { supported: true; apps: DetectedApp[]; note?: string }
  | { supported: false; apps: []; note: string }
> {
  const detector =
    window.FocustNative ?? getNativeDetector() ?? window.Capacitor?.Plugins?.InstalledApps
  if (!detector) {
    return {
      supported: false,
      apps: [],
      note: 'Tính năng quét chỉ hoạt động trong bản Focust native. Trình duyệt không được phép đọc danh sách ứng dụng trên điện thoại.',
    }
  }

  const result = await detector.getInstalledApps()
  const platform = Capacitor.getPlatform()
  return {
    supported: true,
    apps: result.apps,
    note:
      platform === 'ios'
        ? 'iOS chỉ trả về các ứng dụng thuộc danh mục URL scheme được khai báo trước.'
        : undefined,
  }
}

export async function scanUsbDevices() {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
    return {
      supported: false,
      usbHostSupported: false,
      devices: [] as UsbDeviceView[],
      note: 'Quét USB chỉ được hỗ trợ trong bản Android native; iPhone và trình duyệt chưa hỗ trợ.',
    }
  }

  const detector = getNativeDetector()
  if (!detector?.getUsbDevices) {
    throw new Error('Hãy cập nhật bản Android để quét thiết bị USB.')
  }
  const result = await detector.getUsbDevices()
  return {
    supported: result.usbHostSupported,
    ...result,
    note: result.usbHostSupported
      ? 'Cắm thiết bị bằng cáp truyền dữ liệu và bật USB OTG/USB Host nếu điện thoại yêu cầu.'
      : 'Điện thoại này không hỗ trợ USB Host/OTG.',
  }
}

export async function listenForUsbDeviceChanges(
  listener: (result: UsbDevicesResult) => void,
) {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return undefined
  const detector = getNativeDetector()
  if (!detector?.addListener) return undefined
  return detector.addListener('usbDevicesChanged', listener)
}

export async function getAppMonitoringPermissions() {
  const platform = Capacitor.getPlatform()
  if (platform === 'ios') {
    return {
      supported: true,
      platform,
      usageAccess: false,
      notificationsEnabled: false,
      note: 'iOS cần automation riêng trong Phím tắt cho từng ứng dụng.',
    }
  }
  if (platform !== 'android' || !Capacitor.isNativePlatform()) {
    return {
      supported: false,
      platform,
      usageAccess: false,
      notificationsEnabled: false,
      note: 'Theo dõi ứng dụng chỉ hoạt động trong bản Android native.',
    }
  }

  const detector = getNativeDetector()
  if (!detector?.getMonitoringPermissions) {
    throw new Error('Bản Android cần được cập nhật để theo dõi ứng dụng.')
  }
  return {
    supported: true,
    platform,
    ...(await detector.getMonitoringPermissions()),
  }
}

export async function openUsageAccessSettings() {
  const detector = getNativeDetector()
  if (!detector?.openUsageAccessSettings) {
    throw new Error('Bản Android cần được cập nhật để mở quyền Usage access.')
  }
  await detector.openUsageAccessSettings()
}

export async function openAppNotificationSettings() {
  const detector = getNativeDetector()
  if (!detector?.openNotificationSettings) {
    throw new Error('Bản Android cần được cập nhật để mở cài đặt thông báo.')
  }
  await detector.openNotificationSettings()
}

export async function openAccessibilitySettings() {
  const detector = getNativeDetector()
  if (!detector?.openAccessibilitySettings) throw new Error('Hãy cập nhật bản Android để theo dõi trang web.')
  await detector.openAccessibilitySettings()
}

export async function startFocusAppMonitoring(
  apps: { identifier: string; name: string; group: 'red' | 'yellow' | 'green' }[],
  durationSeconds: number,
  totalSeconds: number,
  plant = '',
) {
  const platform = Capacitor.isNativePlatform() ? Capacitor.getPlatform() : 'web'
  if (platform === 'ios') {
    return {
      started: false,
      message: 'iOS dùng automation Phím tắt riêng cho từng ứng dụng.',
    }
  }
  if (platform !== 'android' || !Capacitor.isNativePlatform()) {
    return { started: false, message: 'Theo dõi tự động chỉ hoạt động trên Android native.' }
  }

  const detector = getNativeDetector()
  if (!detector?.startFocusAppMonitoring) {
    throw new Error('Hãy cập nhật bản Android để bật theo dõi ứng dụng.')
  }
  // Gửi cả app Xanh: dùng app học tập không bị tính là rời phiên. Trang web đi kèm với tiền tố web:.
  const trackedApps = [
    ...apps.map(({ identifier, name, group }) => ({ identifier, name, group })),
    ...getUserData().sites.map(({ domain, group }) => ({ identifier: `web:${domain}`, name: domain, group })),
  ]
  return detector.startFocusAppMonitoring({ apps: trackedApps, durationSeconds, totalSeconds, plant })
}

// Trạng thái gửi sang mô hình HoloPlant khi dừng phiên; -1 = giữ nguyên hình đang hiện.
export const HOLO_IDLE = 0
export const HOLO_PAUSED = 2
export const HOLO_DONE = 3
// Dừng phiên và để cây trên mô hình héo hẳn ở giai đoạn đang lớn (bỏ cuộc / rời quá lâu).
export const HOLO_WILTED = 4

export async function stopFocusAppMonitoring(holoState = -1) {
  if (Capacitor.getPlatform() !== 'android' || !Capacitor.isNativePlatform()) return
  const detector = getNativeDetector()
  if (!detector?.stopFocusAppMonitoring) {
    throw new Error('Hãy cập nhật bản Android để dừng theo dõi ứng dụng.')
  }
  await detector.stopFocusAppMonitoring({ holoState })
}

export async function consumeRedAppResetRequest() {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return null
  const detector = getNativeDetector()
  if (!detector?.consumeRedAppResetRequest) {
    throw new Error('Hãy cập nhật bản Android để xử lý lựa chọn với app Đỏ.')
  }
  const result = await detector.consumeRedAppResetRequest()
  return result.appName || null
}
