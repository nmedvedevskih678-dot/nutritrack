import { useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, ClipboardCopy, ListChecks, Plus, Trash2 } from 'lucide-react'
import { createId, db } from '../lib/db'
import { shoppingListText } from '../lib/shopping'
import { unitLabel } from '../lib/units'
import type { FoodUnit, ShoppingItem } from '../lib/types'
import { formatNumber } from '../lib/format'

interface ShoppingPageProps {
  onToast: (message: string) => void
}

const UNITS: FoodUnit[] = ['g', 'ml', 'piece']

export default function ShoppingPage({ onToast }: ShoppingPageProps) {
  const items = useLiveQuery(() => db.shopping.orderBy('createdAt').reverse().toArray(), []) ?? []
  const [name, setName] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [unit, setUnit] = useState<FoodUnit>('piece')

  const ordered = [...items].sort((a, b) => Number(a.checked) - Number(b.checked) || a.name.localeCompare(b.name, 'ru'))
  const left = items.filter((item) => !item.checked)

  const toggle = async (item: ShoppingItem) => {
    await db.shopping.put({ ...item, checked: !item.checked })
  }

  const remove = async (id: string) => {
    await db.shopping.delete(id)
  }

  const clearChecked = async () => {
    const checked = items.filter((item) => item.checked)
    if (!checked.length) return
    await db.shopping.bulkDelete(checked.map((item) => item.id))
    onToast('Купленное убрано из списка')
  }

  const add = async (event: FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    const amount = Number(quantity.replace(',', '.'))
    if (!trimmed || !Number.isFinite(amount) || amount <= 0) return
    const existing = items.find((item) => item.name.toLocaleLowerCase('ru') === trimmed.toLocaleLowerCase('ru') && item.unit === unit)
    if (existing) {
      await db.shopping.put({ ...existing, quantity: existing.quantity + amount, checked: false })
    } else {
      await db.shopping.add({
        id: createId(),
        name: trimmed,
        quantity: amount,
        unit,
        checked: false,
        source: 'manual',
        createdAt: new Date().toISOString(),
      })
    }
    setName('')
    setQuantity('1')
    onToast('Добавлено в список покупок')
  }

  const copy = async () => {
    if (!left.length) return
    const text = shoppingListText(left)
    try {
      await navigator.clipboard.writeText(text)
      onToast('Список скопирован')
    } catch {
      onToast('Не удалось скопировать список')
    }
  }

  return (
    <div className="page shopping-page">
      <section className="shopping-hero">
        <div>
          <span className="eyebrow">
            <ListChecks size={14} /> Покупки
          </span>
          <h1>Что купить</h1>
          <p>Ингредиенты из рецептов и ручные позиции в одном списке. Отмечайте купленное и копируйте список в заметки.</p>
        </div>
        <div className="shopping-hero-actions">
          <button type="button" className="button secondary" onClick={() => void copy()} disabled={!left.length}>
            <ClipboardCopy size={16} /> Скопировать
          </button>
          <button type="button" className="button ghost" onClick={() => void clearChecked()} disabled={!items.some((item) => item.checked)}>
            Убрать купленное
          </button>
        </div>
      </section>

      <form className="shopping-add card" onSubmit={(event) => void add(event)}>
        <label className="field">
          <span className="field-label">Что добавить</span>
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Например, бананы" />
        </label>
        <label className="field shopping-quantity">
          <span className="field-label">Количество</span>
          <input
            type="number"
            min="0.1"
            step="0.1"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
          />
        </label>
        <label className="field shopping-unit">
          <span className="field-label">Единица</span>
          <select value={unit} onChange={(event) => setUnit(event.target.value as FoodUnit)}>
            {UNITS.map((value) => (
              <option key={value} value={value}>
                {unitLabel(value)}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="button primary shopping-add-button" disabled={!name.trim()}>
          <Plus size={16} /> Добавить
        </button>
      </form>

      {ordered.length ? (
        <div className="shopping-list card">
          {ordered.map((item) => (
            <div key={item.id} className={`shopping-row ${item.checked ? 'checked' : ''}`}>
              <button
                type="button"
                className={`shopping-check ${item.checked ? 'checked' : ''}`}
                onClick={() => void toggle(item)}
                aria-label={item.checked ? `Вернуть ${item.name}` : `Отметить ${item.name} купленным`}
                aria-pressed={item.checked}
              >
                {item.checked ? <Check size={15} /> : null}
              </button>
              <div className="shopping-row-copy">
                <strong>{item.name}</strong>
                <small>
                  {formatNumber(item.quantity, 2)} {unitLabel(item.unit)}
                  {item.source === 'recipe' ? ' · из рецепта' : ''}
                </small>
              </div>
              <button type="button" className="icon-button danger-ghost" onClick={() => void remove(item.id)} aria-label={`Удалить ${item.name}`}>
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-state card">
          <ListChecks size={34} />
          <h2>Список пока пуст</h2>
          <p>Добавьте рецепт в покупки на странице «Мои блюда» или введите продукт вручную выше.</p>
        </div>
      )}
    </div>
  )
}
