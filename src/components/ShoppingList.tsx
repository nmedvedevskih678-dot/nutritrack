import { useMemo, useState } from 'react'
import { ClipboardCopy, ShoppingBasket } from 'lucide-react'
import Modal from './Modal'
import { buildShoppingList } from '../lib/planner'
import { formatNumber } from '../lib/format'
import type { PlanEntry, Recipe } from '../lib/types'

interface ShoppingListProps {
  open: boolean
  plans: PlanEntry[]
  recipes: Recipe[]
  onClose: () => void
  onToast: (message: string) => void
}

export default function ShoppingList({ open, plans, recipes, onClose, onToast }: ShoppingListProps) {
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const items = useMemo(() => buildShoppingList(plans, recipes), [plans, recipes])

  const toggle = (key: string) => {
    setChecked((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const copy = async () => {
    const text = items.map((item) => `${item.name} — ${formatNumber(item.grams, 0)} г`).join('\n')
    try {
      await navigator.clipboard.writeText(text)
      onToast('Список покупок скопирован')
    } catch {
      onToast('Не удалось скопировать список')
    }
  }

  return (
    <Modal open={open} title="Список покупок" subtitle="Из плана на неделю" onClose={onClose} size="md">
      <div className="shopping-list">
        {items.length ? (
          <>
            <p className="muted-note">
              {items.length} позиций · отметьте купленное
            </p>
            <div className="shopping-items">
              {items.map((item) => (
                <label className={`shopping-item ${checked.has(item.key) ? 'is-checked' : ''}`} key={item.key}>
                  <input type="checkbox" checked={checked.has(item.key)} onChange={() => toggle(item.key)} />
                  <span>{item.name}</span>
                  <strong>{formatNumber(item.grams, 0)} г</strong>
                </label>
              ))}
            </div>
            <button type="button" className="button secondary full-width" onClick={() => void copy()}>
              <ClipboardCopy size={16} /> Скопировать список
            </button>
          </>
        ) : (
          <div className="empty-inline">
            <ShoppingBasket size={20} />
            <p>В плане на эту неделю пока нет блюд.</p>
          </div>
        )}
      </div>
    </Modal>
  )
}
