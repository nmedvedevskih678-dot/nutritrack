import { Apple, Cookie, MoonStar, Plus, Sunrise, Trash2, Utensils } from 'lucide-react'
import type { Entry, Meal } from '../lib/types'
import { MEAL_LABELS, totalsFor } from '../lib/nutrition'
import { formatNumber } from '../lib/format'

const MEAL_ICON = {
  breakfast: Sunrise,
  lunch: Utensils,
  dinner: MoonStar,
  snack: Cookie,
} as const

interface MealCardProps {
  meal: Meal
  entries: Entry[]
  onAdd: () => void
  onUpdateGrams: (id: string, grams: number) => void
  onDelete: (id: string) => void
}

export default function MealCard({ meal, entries, onAdd, onUpdateGrams, onDelete }: MealCardProps) {
  const Icon = MEAL_ICON[meal] ?? Apple
  const totals = totalsFor(entries)

  return (
    <section className="meal-card">
      <header className="meal-card-head">
        <span className={`meal-icon meal-${meal}`}>
          <Icon size={17} />
        </span>
        <div className="meal-title">
          <h3>{MEAL_LABELS[meal]}</h3>
          <p>
            {entries.length
              ? `${formatNumber(totals.kcal, 0)} ккал · Б ${formatNumber(totals.protein, 1)} · Ж ${formatNumber(totals.fat, 1)} · У ${formatNumber(totals.carbs, 1)}`
              : 'Пока ничего не добавлено'}
          </p>
        </div>
        <button type="button" className="icon-button add-meal" onClick={onAdd} aria-label={`Добавить в ${MEAL_LABELS[meal]}`}>
          <Plus size={18} />
        </button>
      </header>

      <div className="meal-rows">
        {entries.map((entry) => (
          <div className="meal-row" key={entry.id}>
            <div className="meal-row-main">
              <span className="meal-row-name" title={entry.foodName}>{entry.foodName}</span>
              <span className="meal-row-macros">
                Б {formatNumber(entry.protein, 1)} · Ж {formatNumber(entry.fat, 1)} · У {formatNumber(entry.carbs, 1)}
              </span>
            </div>
            <label className="grams-input">
              <input
                key={`${entry.id}-${entry.grams}`}
                type="number"
                min="1"
                max="5000"
                step="1"
                defaultValue={formatNumber(entry.grams, 0)}
                aria-label={`Граммы ${entry.foodName}`}
                onBlur={(event) => {
                  const value = Number(event.currentTarget.value)
                  if (Number.isFinite(value) && value > 0 && value !== entry.grams) onUpdateGrams(entry.id, value)
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.currentTarget.blur()
                }}
              />
              <span>г</span>
            </label>
            <span className="meal-row-kcal">{formatNumber(entry.kcal, 0)} ккал</span>
            <button
              type="button"
              className="icon-button danger-ghost"
              onClick={() => onDelete(entry.id)}
              aria-label={`Удалить ${entry.foodName}`}
            >
              <Trash2 size={15} />
            </button>
          </div>
        ))}
        {!entries.length && (
          <button type="button" className="meal-empty" onClick={onAdd}>
            <Plus size={16} />
            Добавить продукт
          </button>
        )}
      </div>
    </section>
  )
}
