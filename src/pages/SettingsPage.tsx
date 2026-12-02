import { useRef, useState, type ChangeEvent } from 'react'
import { Database, Download, HardDrive, Moon, RefreshCw, RotateCcw, ShieldCheck, Sun, Upload } from 'lucide-react'
import InstallCard from '../components/InstallCard'
import { exportBackup, importBackup, resetEverything, type BackupData } from '../lib/db'
import { downloadBlob } from '../lib/download'
import { updateSW } from '../lib/pwa'
import type { Theme } from '../lib/types'

interface SettingsPageProps {
  theme: Theme
  onChangeTheme: (theme: Theme) => void
  onToast: (message: string) => void
}

export default function SettingsPage({ theme, onChangeTheme, onToast }: SettingsPageProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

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
