import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import {
  Bell,
  Check,
  Database,
  Download,
  FileSpreadsheet,
  HardDrive,
  Moon,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Store,
  Sun,
  Upload,
} from 'lucide-react'
import InstallCard from '../components/InstallCard'
import {
  db,
  exportBackup,
  getInstalledPacks,
  getReminderSettings,
  importBackup,
  resetEverything,
  saveReminderSettings,
  setInstalledPacks,
  type BackupData,
} from '../lib/db'
import { downloadBlob } from '../lib/download'
import { csvFileName, entriesToCsv } from '../lib/csv'
import { foodImportTemplate, importFoodsFile } from '../lib/foodImport'
import { STORE_PACKS, PACKS } from '../data/storePacks'
import { updateSW } from '../lib/pwa'
import type { ReminderSettings, StoreId, Theme } from '../lib/types'

interface SettingsPageProps {
  theme: Theme
  onChangeTheme: (theme: Theme) => void
  onToast: (message: string) => void
}

export default function SettingsPage({ theme, onChangeTheme, onToast }: SettingsPageProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const foodFileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [installed, setInstalled] = useState<StoreId[]>([])
  const [reminder, setReminder] = useState<ReminderSettings>({ enabled: false, time: '20:00' })

  useEffect(() => {
    void getInstalledPacks().then(setInstalled)
    void getReminderSettings().then(setReminder)
  }, [])

  const updateReminder = async (next: ReminderSettings) => {
    setReminder(next)
    await saveReminderSettings(next)
  }

  const requestReminderPermission = async () => {
    if (!('Notification' in window)) {
      onToast('Браузер не поддерживает уведомления')
      return
    }
    const permission = await Notification.requestPermission()
    onToast(permission === 'granted' ? 'Уведомления разрешены' : 'Уведомления не разрешены')
  }

  const exportData = async () => {
    setBusy(true)
    try {
      const data = await exportBackup()
      downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `nutritrack-backup-${data.exportedAt.slice(0, 10)}.json`)
      onToast('Резервная копия сохранена')
    } finally {
      setBusy(false)
    }
  }

  const exportCsv = async () => {
    setBusy(true)
    try {
      const entries = await db.entries.toArray()
      const csv = entriesToCsv(entries)
      downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), csvFileName())
      onToast('CSV сохранён')
    } finally {
      setBusy(false)
    }
  }

  const importData = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!window.confirm('Импорт заменит все текущие данные. Продолжить?')) return
    setBusy(true)
    try {
      const text = await file.text()
      const parsed = JSON.parse(text) as BackupData
      await importBackup(parsed)
      onChangeTheme(parsed.theme)
      setInstalled(await getInstalledPacks())
      setReminder(await getReminderSettings())
      onToast('Данные восстановлены из резервной копии')
    } catch {
      onToast('Не удалось прочитать файл резервной копии')
    } finally {
      setBusy(false)
    }
  }

  const reset = async () => {
    if (!window.confirm('Удалить профиль, дневник, план и свои продукты? Это действие необратимо.')) return
    setBusy(true)
    try {
      await resetEverything()
      localStorage.removeItem('nutritrack-theme')
      location.reload()
    } finally {
      setBusy(false)
    }
  }

  const keepStorage = async () => {
    if (!navigator.storage?.persist) {
      onToast('Браузер не поддерживает постоянное хранилище')
      return
    }
    const granted = await navigator.storage.persist()
    onToast(granted ? 'Хранилище защищено от автоматической очистки' : 'Браузер не разрешил постоянное хранилище')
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

  const toggleStore = async (store: StoreId) => {
    const next = installed.includes(store) ? installed.filter((item) => item !== store) : [...installed, store]
    setInstalled(next)
    setBusy(true)
    try {
      await setInstalledPacks(next)
      onToast(installed.includes(store) ? 'Магазин скрыт' : 'Магазин добавлен')
    } finally {
      setBusy(false)
    }
  }

  const importFoods = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setBusy(true)
    try {
      const result = await importFoodsFile(file)
      onToast(`Добавлено ${result.added}, обновлено ${result.updated}, пропущено ${result.skipped}`)
    } catch {
      onToast('Не удалось прочитать файл продуктов')
    } finally {
      setBusy(false)
    }
  }

  const downloadTemplate = () => {
    downloadBlob(
      new Blob([foodImportTemplate()], { type: 'text/csv;charset=utf-8' }),
      'nutritrack-products-template.csv',
    )
    onToast('Шаблон импорта сохранён')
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
              <span className="eyebrow">Дисциплина</span>
              <h2>Напоминания</h2>
            </div>
            <Bell size={18} />
          </div>
          <p className="panel-text">
            Одно напоминание в день, чтобы записать питание. Пока работает только при открытом приложении — браузеры
            ограничивают фоновые уведомления без push-сервера.
          </p>
          <label className="switch-row">
            <input
              type="checkbox"
              checked={reminder.enabled}
              onChange={(event) => void updateReminder({ ...reminder, enabled: event.target.checked })}
            />
            <span>Напоминать вести дневник</span>
          </label>
          <div className="reminder-time">
            <label className="field">
              <span className="field-label">Время</span>
              <input
                type="time"
                value={reminder.time}
                onChange={(event) => void updateReminder({ ...reminder, time: event.target.value || '20:00' })}
              />
            </label>
            <button type="button" className="button secondary" onClick={() => void requestReminderPermission()}>
              <Bell size={16} />
              Разрешить уведомления
            </button>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">Каталог</span>
              <h2>Магазины</h2>
            </div>
            <Store size={18} />
          </div>
          <p className="panel-text">
            Подключайте только те магазины, где вы покупаете. Продукты выбранных магазинов появятся в поиске и
            фильтрах. Отключение скрывает их, но не ломает записи дневника.
          </p>
          <div className="settings-store-list">
            {STORE_PACKS.map((store) => {
              const active = installed.includes(store.id)
              return (
                <button
                  key={store.id}
                  type="button"
                  className={`settings-store ${active ? 'active' : ''}`}
                  onClick={() => void toggleStore(store.id)}
                  disabled={busy}
                >
                  <span className="settings-store-dot" style={{ background: store.accent }} />
                  <span className="settings-store-copy">
                    <strong>{store.name}</strong>
                    <small>{PACKS[store.id].length} позиций</small>
                  </span>
                  <span className="settings-store-state">{active ? <Check size={16} /> : 'Добавить'}</span>
                </button>
              )
            })}
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">Каталог</span>
              <h2>Импорт продуктов</h2>
            </div>
            <FileSpreadsheet size={18} />
          </div>
          <p className="panel-text">
            Загрузите CSV или JSON с колонками: название, бренд, штрихкод, категория, КБЖУ на 100 г,
            клетчатка, сахар, натрий и порция. Дубликаты обновляются по штрихкоду или названию.
          </p>
          <div className="button-row">
            <button type="button" className="button primary" onClick={() => foodFileRef.current?.click()} disabled={busy}>
              <Upload size={16} />
              Импорт CSV/JSON
            </button>
            <button type="button" className="button secondary" onClick={downloadTemplate}>
              <Download size={16} />
              Шаблон CSV
            </button>
            <input
              ref={foodFileRef}
              type="file"
              accept=".csv,.json,text/csv,application/json"
              hidden
              onChange={(event) => void importFoods(event)}
            />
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
          <div className="button-row">
            <button type="button" className="button secondary" onClick={() => void checkUpdate()} disabled={busy}>
              <RefreshCw size={16} />
              Проверить обновление
            </button>
            <button type="button" className="button primary" onClick={() => void applyUpdate()} disabled={busy}>
              <Download size={16} />
              Обновить приложение
            </button>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">Данные</span>
              <h2>Резервная копия</h2>
            </div>
            <Database size={18} />
          </div>
          <p className="panel-text">
            Профиль, дневник, план, вес и свои продукты хранятся в IndexedDB браузера. Экспортируйте JSON, чтобы
            перенести данные на другое устройство или восстановить после очистки Safari.
          </p>
          <div className="button-row">
            <button type="button" className="button primary" onClick={() => void exportData()} disabled={busy}>
              <Download size={16} />
              Экспорт
            </button>
            <button type="button" className="button secondary" onClick={() => void exportCsv()} disabled={busy}>
              <FileSpreadsheet size={16} />
              CSV
            </button>
            <button type="button" className="button secondary" onClick={() => fileRef.current?.click()} disabled={busy}>
              <Upload size={16} />
              Импорт
            </button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(event) => void importData(event)} />
          </div>
          <button type="button" className="button ghost full-width" onClick={() => void keepStorage()}>
            <HardDrive size={16} />
            Защитить хранилище от очистки
          </button>
        </section>

        <section className="panel danger-panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">Опасная зона</span>
              <h2>Сброс приложения</h2>
            </div>
            <RotateCcw size={18} />
          </div>
          <p className="panel-text">Удалит профиль, дневник, планы, вес и свои продукты. Базовый справочник останется.</p>
          <button type="button" className="button danger" onClick={() => void reset()} disabled={busy}>
            <RotateCcw size={16} />
            Сбросить всё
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
            <li>PDF создаётся локально, без отправки на сервер.</li>
            <li>Штрихкод сканируется камерой; нужен HTTPS.</li>
          </ul>
        </section>
      </div>
    </div>
  )
}
