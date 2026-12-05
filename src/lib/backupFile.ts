import type { BackupData } from './types'
import { downloadBlob } from './download'

export function backupFileName(data: BackupData): string {
  return `nutritrack-backup-${data.exportedAt.slice(0, 10)}.json`
}

async function shareOrDownload(blob: Blob, filename: string, title: string): Promise<'shared' | 'downloaded'> {
  const file = new File([blob], filename, { type: blob.type })
  if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title })
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'shared'
    }
  }
  downloadBlob(blob, filename)
  return 'downloaded'
}

export async function saveBackupFile(data: BackupData): Promise<'shared' | 'downloaded'> {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  return shareOrDownload(blob, backupFileName(data), 'Резервная копия NutriTrack')
}

export async function saveCsvFile(csv: string, filename: string): Promise<'shared' | 'downloaded'> {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  return shareOrDownload(blob, filename, 'Экспорт NutriTrack')
}
