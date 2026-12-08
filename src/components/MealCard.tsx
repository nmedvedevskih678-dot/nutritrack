import { Apple, Cookie, Copy, MoonStar, Plus, Sunrise, Trash2, Utensils } from 'lucide-react'
import type { Entry, Meal } from '../lib/types'
import { MEAL_LABELS, totalsFor } from '../lib/nutrition'
import { formatNumber } from '../lib/format'
import { displayQuantity, quantityToGrams, unitLabel } from '../lib/units'

const MEAL_ICON = {
  breakfast: Sunrise,
  lunch: Utensils,
  dinner: MoonStar,
  snack: Cookie,
} as const

interface MealCardProps {
  meal: Meal
  entries: Entry[]
  dayKcal?: number
  onAdd: () => void
  onUpdateGrams: (id: string, grams: number) => void
  onDelete: (id: string) => void
  onCopyMeal: () => void
}

const entryTime = (entry: Entry) => entry.time || entry.createdAt.slice(11, 16)

export default function MealCard({ meal, entries, dayKcal = 0, onAdd, onUpdateGrams, onDelete, onCopyMeal }: MealCardProps) {
  const Icon = MEAL_ICON[meal] ?? Apple
  const totals = totalsFor(entries)
  const share = dayKcal > 0 ? Math.round((totals.kcal / dayKcal) * 100) : 0
  const sortedEntries = [...entries].sort((a, b) => entryTime(a).localeCompare(entryTime(b)))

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
        {entries.length > 0 && (
          <span className="meal-share" title={`${share}% дневной калорийности`}>
            {share}%
          </span>
        )}
        <button
          type="button"
          className="icon-button copy-meal"
          onClick={onCopyMeal}
          aria-label={`Скопировать ${MEAL_LABELS[meal]} из вчера`}
          title="Скопировать из вчера"
        >
          <Copy size={15} />
        </button>
        <button type="button" className="icon-button add-meal" onClick={onAdd} aria-label={`Добавить в ${MEAL_LABELS[meal]}`}>
          <Plus size={18} />
        </button>
      </header>

      <div className="meal-rows">
        {sortedEntries.map((entry) => (
          <div className="meal-row" key={entry.id}>
            <div className="meal-row-main">
              <span className="meal-row-name" title={entry.foodName}>
                <span className="meal-row-time">{entryTime(entry)}</span>
                {entry.foodName}
              </span>
              <span className="meal-row-macros">
                Б {formatNumber(entry.protein, 1)} · Ж {formatNumber(entry.fat, 1)} · У {formatNumber(entry.carbs, 1)}
              </span>
            </div>
            <label className="grams-input">
              <input
                key={`${entry.id}-${entry.grams}`}
                type="number"
                min={entry.unit === 'piece' ? '0.5' : '1'}
                max="5000"
                step={entry.unit === 'piece' ? '0.5' : '1'}
                defaultValue={
                  entry.unit === 'piece'
                    ? displayQuantity(entry.grams, entry.unit, entry.pieceGrams)
                    : formatNumber(entry.grams, 0)
                }
                aria-label={`${
                  entry.unit === 'piece' ? 'Количество' : entry.unit === 'ml' ? 'Миллилитры' : 'Граммы'
                } ${entry.foodName}`}
                onBlur={(event) => {
                  const value = Number(event.currentTarget.value)
                  if (Number.isFinite(value) && value > 0) {
                    const grams = quantityToGrams(value, entry.unit, entry.pieceGrams)
                    if (grams !== entry.grams) onUpdateGrams(entry.id, grams)
                  }
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.currentTarget.blur()
                }}
              />
              <span>{unitLabel(entry.unit)}</span>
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
