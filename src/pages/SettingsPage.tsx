import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Download,
  HardDrive,
  History,
  Moon,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sun,
  Upload,
} from 'lucide-react'
import InstallCard from '../components/InstallCard'
import {
  backupStatus,
  createBackupSnapshot,
  exportBackup,
  importBackup,
  listBackupSnapshots,
  markBackupDone,
  resetEverything,
  restoreBackupSnapshot,
  type BackupSnapshot,
  type BackupStatus,
} from '../lib/db'
import { parseBackup } from '../lib/backup'
import { saveBackupFile } from '../lib/backupFile'
import { formatBytes, getStorageInfo, requestPersistentStorage, type StorageInfo } from '../lib/storage'
import { checkOfflineReady, prepareOffline, type OfflineStatus } from '../lib/offline'
import { updateSW } from '../lib/pwa'
import { formatShortDate } from '../lib/date'
import type { BackupData, BackupMode, Theme } from '../lib/types'

interface SettingsPageProps {
  theme: Theme
  onChangeTheme: (theme: Theme) => void
  onToast: (message: string) => void
}

export default function SettingsPage({ theme, onChangeTheme, onToast }: SettingsPageProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<BackupStatus | null>(null)
  const [snapshots, setSnapshots] = useState<BackupSnapshot[]>([])
  const [storage, setStorage] = useState<StorageInfo | null>(null)
  const [pending, setPending] = useState<BackupData | null>(null)
  const [importName, setImportName] = useState('')
  const [offlineStatus, setOfflineStatus] = useState<OfflineStatus | null>(null)
  const [offlineBusy, setOfflineBusy] = useState(false)

  const refresh = async () => {
    const [nextStatus, nextSnapshots, nextStorage] = await Promise.all([
      backupStatus(),
      listBackupSnapshots(),
      getStorageInfo(),
    ])
    setStatus(nextStatus)
    setSnapshots(nextSnapshots)
    setStorage(nextStorage)
  }

  useEffect(() => {
    void refresh()
    void checkOfflineReady().then(setOfflineStatus)
  }, [])

  const checkOffline = async () => {
    setOfflineBusy(true)
    try {
      const next = await prepareOffline()
      setOfflineStatus(next)
      onToast(
        next.ready
          ? 'Офлайн-режим готов — можно открывать без сети'
          : navigator.onLine
            ? 'Кэш ещё готовится. Подождите несколько секунд и проверьте снова.'
            : 'Нет сети. Подключитесь к интернету один раз, чтобы подготовить офлайн-режим.',
      )
    } finally {
      setOfflineBusy(false)
    }
  }

  const saveBackup = async () => {
    setBusy(true)
    try {
      const data = await exportBackup()
      const result = await saveBackupFile(data)
      await markBackupDone()
      await createBackupSnapshot()
      await refresh()
      onToast(result === 'shared' ? 'Копия сохранена или отправлена' : 'Копия скачана в файлы')
    } catch {
      onToast('Не удалось сохранить копию')
    } finally {
      setBusy(false)
    }
  }

  const pickImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setBusy(true)
    try {
      const text = await file.text()
      const parsed = parseBackup(JSON.parse(text))
      setPending(parsed)
      setImportName(file.name)
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'Не удалось прочитать файл копии')
    } finally {
      setBusy(false)
    }
  }

  const applyImport = async (mode: BackupMode) => {
    if (!pending) return
    setBusy(true)
    try {
      await importBackup(pending, mode)
      onToast(mode === 'merge' ? 'Данные объединены' : 'Данные восстановлены')
      window.setTimeout(() => location.reload(), 500)
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'Не удалось восстановить данные')
      setBusy(false)
    }
  }

  const restoreSnapshot = async (snapshot: BackupSnapshot) => {
    if (!window.confirm(`Восстановить копию от ${formatShortDate(snapshot.createdAt.slice(0, 10))}? Текущие данные будут заменены.`)) return
    setBusy(true)
    try {
      await restoreBackupSnapshot(snapshot.id)
      onToast('Копия восстановлена')
      window.setTimeout(() => location.reload(), 500)
    } catch {
      onToast('Не удалось восстановить снимок')
      setBusy(false)
    }
  }

  const keepStorage = async () => {
    const result = await requestPersistentStorage()
    await refresh()
    onToast(
      result === 'granted'
        ? 'Хранилище защищено от автоматической очистки'
        : result === 'unsupported'
          ? 'Браузер не поддерживает постоянное хранилище'
          : 'Браузер не разрешил постоянное хранилище',
    )
  }

  const reset = async () => {
    if (!window.confirm('Удалить профиль, дневник, план, рецепты, воду и свои продукты? Это действие необратимо.')) return
    setBusy(true)
    try {
      await resetEverything()
      localStorage.removeItem('nutritrack-theme')
      location.reload()
    } finally {
      setBusy(false)
    }
  }

  const checkUpdate = async () => {
    setBusy(true)
    try {
      if (!navigator.onLine) {
        onToast('Нет интернета — проверьте подключение')
        return
      }
      const registration = await navigator.serviceWorker?.getRegistration()
      if (!registration) {
        onToast('Офлайн-режим ещё не готов. Откройте приложение онлайн.')
        return
      }
      await registration.update()
      onToast('Проверка завершена. Если обновление есть — нажмите «Обновить приложение».')
    } catch {
      onToast('Не удалось проверить обновление')
    } finally {
      setBusy(false)
    }
  }

  const applyUpdate = async () => {
    setBusy(true)
    try {
      await updateSW(true)
    } catch {
      onToast('Не удалось применить обновление')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page settings-page">
      <section className="settings-hero">
        <span className="eyebrow">
          <ShieldCheck size={14} />
          Настройки
        </span>
        <h1>Приложение и данные</h1>
        <p>Оформление, резервные копии и хранение. Аккаунта нет — всё принадлежит этому устройству.</p>
      </section>

      <div className="settings-layout">
        <InstallCard />

        <section className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">Данные</span>
              <h2>Резервная копия</h2>
            </div>
            <Database size={18} />
          </div>
          <p className="panel-text">
            {status?.lastBackupAt
              ? `Последняя копия: ${formatShortDate(status.lastBackupAt.slice(0, 10)).replace(/\.$/, '')}. С тех пор добавлено записей: ${status.entriesSinceBackup}.`
              : 'Копий ещё не было. Сохраните файл в «Файлы» или iCloud Drive — это защитит данные, если iOS очистит хранилище Safari.'}
          </p>
          <div className="button-row">
            <button type="button" className="button primary" onClick={() => void saveBackup()} disabled={busy}>
              <Download size={16} /> Сохранить копию
            </button>
            <button type="button" className="button secondary" onClick={() => fileRef.current?.click()} disabled={busy}>
              <Upload size={16} /> Импорт
            </button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(event) => void pickImport(event)} />
          </div>

          {pending && (
            <div className="import-choice">
              <p>
                Файл <strong>{importName}</strong>. Заменить текущие данные или объединить с ними?
              </p>
              <div className="button-row">
                <button type="button" className="button danger" onClick={() => void applyImport('replace')} disabled={busy}>
                  Заменить всё
                </button>
                <button type="button" className="button primary" onClick={() => void applyImport('merge')} disabled={busy}>
                  Объединить
                </button>
                <button type="button" className="button ghost" onClick={() => setPending(null)} disabled={busy}>
                  Отмена
                </button>
              </div>
            </div>
          )}

          <div className="snapshot-block">
            <div className="panel-head">
              <div>
                <span className="eyebrow">Локальные снимки</span>
                <h2><History size={16} /> Последние копии</h2>
              </div>
            </div>
            {snapshots.length ? (
              <div className="snapshot-list">
                {snapshots.map((snapshot) => (
                  <div className="snapshot-row" key={snapshot.id}>
                    <span>{formatShortDate(snapshot.createdAt.slice(0, 10))}</span>
                    <strong>{formatBytes(new Blob([snapshot.json]).size)}</strong>
                    <button type="button" className="button ghost small" onClick={() => void restoreSnapshot(snapshot)} disabled={busy}>
                      Восстановить
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted-note">Снимки создаются автоматически при сохранении копии. Хранятся последние 3.</p>
            )}
            <p className="muted-note">
              Снимки лежат в хранилище приложения: они спасают от случайного сброса, но не от очистки Safari. Для защиты нужна внешняя копия.
            </p>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">Хранилище</span>
              <h2>Защита от очистки</h2>
            </div>
            <HardDrive size={18} />
          </div>
          <p className="panel-text">
            {storage?.persisted
              ? 'Хранилище помечено как постоянное. iOS реже очищает такие данные, но внешняя копия всё равно нужна.'
              : 'Попросите браузер не очищать данные автоматически. Это снижает риск, но не заменяет резервную копию.'}
          </p>
          {storage?.supported && (
            <div className="storage-meter">
              <div className="storage-meter-head">
                <span>Занято {formatBytes(storage.usage)}</span>
                <span>из {formatBytes(storage.quota)}</span>
              </div>
              <div className="storage-track">
                <span style={{ width: `${Math.max(2, storage.percent)}%` }} />
              </div>
            </div>
          )}
          <div className="button-row">
            <button type="button" className="button secondary" onClick={() => void keepStorage()} disabled={busy}>
              <HardDrive size={16} /> Защитить хранилище
            </button>
            <button type="button" className="button ghost" onClick={() => void refresh()} disabled={busy}>
              <RefreshCw size={15} /> Обновить
            </button>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">Оформление</span>
              <h2>Тема</h2>
            </div>
            {theme === 'dark' ? <Moon size={18} /> : <Sun size={18} />}
          </div>
          <div className="theme-picker">
            <button type="button" className={theme === 'dark' ? 'active' : ''} onClick={() => onChangeTheme('dark')}>
              <Moon size={20} />
              <strong>Тёмная</strong>
              <span>Мягкая для вечера</span>
            </button>
            <button type="button" className={theme === 'light' ? 'active' : ''} onClick={() => onChangeTheme('light')}>
              <Sun size={20} />
              <strong>Светлая</strong>
              <span>Для дневного света</span>
            </button>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">Приложение</span>
              <h2>Версия и офлайн</h2>
            </div>
            <RefreshCw size={18} />
          </div>
          <p className="panel-text">
            Версия {__APP_VERSION__}. {navigator.onLine ? 'Сейчас есть интернет.' : 'Нет сети — приложение работает офлайн.'}
          </p>
          <p className="panel-text">
            Офлайн-режим включается после первого онлайн-запуска. Если приложение не открывается без сети,
            обновите его онлайн один раз — затем оно снова будет работать офлайн.
          </p>

          <div className={`offline-status ${offlineStatus?.ready ? 'is-ready' : 'is-pending'}`}>
            {offlineStatus?.ready ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <div>
              <strong>
                {offlineStatus?.ready
                  ? 'Офлайн-оболочка готова'
                  : offlineStatus
                    ? 'Офлайн-оболочка ещё не готова'
                    : 'Проверяем офлайн-оболочку…'}
              </strong>
              <span>
                {offlineStatus?.ready
                  ? `Закэшировано ${offlineStatus.cached} из ${offlineStatus.total} ключевых файлов${offlineStatus.persisted ? ' · хранилище защищено' : ''}.`
                  : offlineStatus
                    ? 'Откройте приложение онлайн и нажмите «Подготовить офлайн».'
                    : 'Это займёт пару секунд.'}
              </span>
            </div>
            <button
              type="button"
              className="button secondary small"
              onClick={() => void checkOffline()}
              disabled={offlineBusy}
            >
              <RefreshCw size={14} />
              {offlineBusy ? 'Проверяем…' : offlineStatus?.ready ? 'Проверить' : 'Подготовить офлайн'}
            </button>
          </div>

          <div className="button-row">
            <button type="button" className="button secondary" onClick={() => void checkUpdate()} disabled={busy}>
              <RefreshCw size={16} /> Проверить обновление
            </button>
            <button type="button" className="button primary" onClick={() => void applyUpdate()} disabled={busy}>
              <Download size={16} /> Обновить приложение
            </button>
          </div>
        </section>

        <section className="panel danger-panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">Опасная зона</span>
              <h2>Сброс приложения</h2>
            </div>
            <RotateCcw size={18} />
          </div>
          <p className="panel-text">Удалит профиль, дневник, планы, рецепты, воду, вес и свои продукты. Базовый справочник останется.</p>
          <button type="button" className="button danger" onClick={() => void reset()} disabled={busy}>
            <RotateCcw size={16} /> Сбросить всё
          </button>
        </section>

        <section className="panel about-panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">О приложении</span>
              <h2>NutriTrack</h2>
            </div>
          </div>
          <p className="panel-text">
            PWA для iPhone и компьютера. Работает офлайн: приложение, базовые продукты и ранее загруженные
            продукты Open Food Facts доступны без сети. Калорийность носит справочный характер.
          </p>
          <ul className="about-list">
            <li>Данные продуктов: Open Food Facts, лицензия ODbL.</li>
            <li>Расчёт нормы: Mifflin-St Jeor, белки и жиры настраиваются.</li>
            <li>PDF и CSV создаются локально, без отправки на сервер.</li>
            <li>Штрихкод сканируется камерой; нужен HTTPS.</li>
            <li>Вода, рецепты, цели и графики хранятся в IndexedDB на устройстве.</li>
          </ul>
        </section>
      </div>
    </div>
  )
}
