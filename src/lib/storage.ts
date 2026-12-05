export type PersistResult = 'granted' | 'denied' | 'unsupported'

export async function requestPersistentStorage(): Promise<PersistResult> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return 'unsupported'
  try {
    if (navigator.storage.persisted && (await navigator.storage.persisted())) return 'granted'
    return (await navigator.storage.persist()) ? 'granted' : 'denied'
  } catch {
    return 'denied'
  }
}

export interface StorageInfo {
  usage: number
  quota: number
  percent: number
  persisted: boolean
  supported: boolean
}

export async function getStorageInfo(): Promise<StorageInfo> {
  const supported = typeof navigator !== 'undefined' && Boolean(navigator.storage?.estimate)
  if (!supported) return { usage: 0, quota: 0, percent: 0, persisted: false, supported: false }
  try {
    const estimate = await navigator.storage.estimate()
    const usage = estimate.usage ?? 0
    const quota = estimate.quota ?? 0
    const persisted = Boolean(navigator.storage.persisted && (await navigator.storage.persisted()))
    return { usage, quota, percent: quota > 0 ? Math.min(100, Math.round((usage / quota) * 100)) : 0, persisted, supported: true }
  } catch {
    return { usage: 0, quota: 0, percent: 0, persisted: false, supported: true }
  }
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 Б'
  const units = ['Б', 'КБ', 'МБ', 'ГБ']
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
  const value = bytes / 1024 ** index
  return `${value >= 10 || index === 0 ? Math.round(value) : value.toFixed(1)} ${units[index]}`
}
