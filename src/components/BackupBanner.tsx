import { ShieldCheck, Upload } from 'lucide-react'
import { formatShortDate } from '../lib/date'

interface BackupBannerProps {
  lastBackupAt: string | null
  busy: boolean
  onSave: () => void
  onSnooze: () => void
}

export default function BackupBanner({ lastBackupAt, busy, onSave, onSnooze }: BackupBannerProps) {
  return (
    <section className="backup-banner" role="status" aria-live="polite">
      <div className="backup-banner-icon">
        <ShieldCheck size={19} />
      </div>
      <div className="backup-banner-copy">
        <strong>Пора сохранить резервную копию</strong>
        <span>
          {lastBackupAt
            ? `Последняя копия: ${formatShortDate(lastBackupAt.slice(0, 10)).replace(/\.$/, '')}.`
            : 'Копий ещё не было.'}{' '}
          На iPhone выберите «Сохранить в Файлы» — это защитит данные от очистки Safari.
        </span>
      </div>
      <div className="backup-banner-actions">
        <button type="button" className="button primary small" onClick={onSave} disabled={busy}>
          <Upload size={15} />
          {busy ? 'Сохраняем…' : 'Сохранить копию'}
        </button>
        <button type="button" className="button ghost small" onClick={onSnooze}>
          Позже
        </button>
      </div>
    </section>
  )
}
