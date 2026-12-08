import { useState } from 'react'
import { Check, ChevronRight, Store } from 'lucide-react'
import { PACKS, STORE_PACKS } from '../data/storePacks'
import { setInstalledPacks } from '../lib/db'
import type { StoreId } from '../lib/types'

interface StoreSetupProps {
  onDone: () => void
}

export default function StoreSetup({ onDone }: StoreSetupProps) {
  const [selected, setSelected] = useState<StoreId[]>([])
  const [busy, setBusy] = useState(false)

  const toggle = (store: StoreId) => {
    setSelected((current) =>
      current.includes(store) ? current.filter((item) => item !== store) : [...current, store],
    )
  }

  const save = async (skip = false) => {
    if (busy) return
    setBusy(true)
    try {
      await setInstalledPacks(skip ? [] : selected)
      onDone()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="onboarding store-onboarding">
      <div className="onboarding-card store-onboarding-card">
        <div className="onboarding-copy">
          <span className="eyebrow">
            <Store size={14} />
            Магазины
          </span>
          <h1>Где вы покупаете?</h1>
          <p>
            Выберите магазины — мы добавим основной ассортимент и популярные позиции. Полные каталоги
            магазинов меняются, поэтому состав может отличаться. Позже выбор можно изменить в настройках.
          </p>
        </div>

        <div className="store-setup-grid">
          {STORE_PACKS.map((store) => {
            const active = selected.includes(store.id)
            return (
              <button
                key={store.id}
                type="button"
                className={`store-setup-card ${active ? 'active' : ''}`}
                onClick={() => toggle(store.id)}
                aria-pressed={active}
              >
                <span className="store-setup-dot" style={{ background: store.accent }} />
                <span className="store-setup-copy">
                  <strong>{store.name}</strong>
                  <small>{store.description}</small>
                  <em>{PACKS[store.id].length} позиций</em>
                </span>
                <span className="store-setup-check">{active ? <Check size={17} /> : <ChevronRight size={17} />}</span>
              </button>
            )
          })}
        </div>

        <div className="store-setup-actions">
          <button type="button" className="button primary" onClick={() => void save(false)} disabled={busy || !selected.length}>
            <Check size={16} />
            {busy ? 'Добавляем…' : selected.length ? `Добавить ${selected.length}` : 'Выберите магазин'}
          </button>
          <button type="button" className="button ghost" onClick={() => void save(true)} disabled={busy}>
            Пока пропустить
          </button>
        </div>
        <p className="muted-note">
          Продукты можно добавить позже: Настройки → Магазины. Данные КБЖУ носят справочный характер.
        </p>
      </div>
    </div>
  )
}
