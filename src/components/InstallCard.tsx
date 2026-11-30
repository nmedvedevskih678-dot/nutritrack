import { useEffect, useState } from 'react'
import { Check, Download, Smartphone, X } from 'lucide-react'

const DISMISS_KEY = 'nutritrack-ios-install-dismissed'

function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
}

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

export default function InstallCard() {
  const [ios] = useState(isIosDevice)
  const [installed, setInstalled] = useState(isStandalone)
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(DISMISS_KEY) === '1')

  useEffect(() => {
    const media = window.matchMedia('(display-mode: standalone)')
    const update = () => setInstalled(isStandalone())
    media.addEventListener?.('change', update)
    window.addEventListener('appinstalled', update)
    return () => {
      media.removeEventListener?.('change', update)
      window.removeEventListener('appinstalled', update)
    }
  }, [])

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, '1')
    setDismissed(true)
  }

  if (installed) {
    return (
      <section className="panel install-card installed">
        <div className="install-icon">
          <Check size={20} />
        </div>
        <div>
          <h2>Приложение установлено</h2>
          <p>NutriTrack открывается как отдельное приложение и работает офлайн.</p>
        </div>
      </section>
    )
  }

  if (dismissed) return null

  if (ios) {
    return (
      <section className="panel install-card">
        <button type="button" className="install-close" onClick={dismiss} aria-label="Скрыть инструкцию">
          <X size={16} />
        </button>
        <div className="install-icon">
          <Smartphone size={20} />
        </div>
        <div className="install-copy">
          <h2>Установить на iPhone</h2>
          <p>Откройте NutriTrack в Safari и добавьте на экран «Домой» — появится иконка и полноэкранный режим.</p>
          <ol className="install-steps">
            <li>
              <span className="install-step-num">1</span>
              <span className="install-step-text">Нажмите «Поделиться» в Safari.</span>
            </li>
            <li>
              <span className="install-step-num">2</span>
              <span className="install-step-text">Выберите «На экран „Домой“».</span>
            </li>
            <li>
              <span className="install-step-num">3</span>
              <span className="install-step-text">Подтвердите «Добавить».</span>
            </li>
          </ol>
          <small>Если кнопки «Поделиться» нет, прокрутите страницу вверх — панель Safari появится снова.</small>
        </div>
      </section>
    )
  }

  return (
    <section className="panel install-card">
      <div className="install-icon">
        <Download size={20} />
      </div>
      <div className="install-copy">
        <h2>Установить приложение</h2>
        <p>Откройте меню браузера и выберите «Установить приложение» или «Добавить на главный экран».</p>
        <small>На iPhone установка выполняется через Safari → «Поделиться» → «На экран "Домой"».</small>
      </div>
    </section>
  )
}
