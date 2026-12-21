import { CalendarPlus, Check, Circle, ClipboardList, Plus, Trash2, Utensils } from 'lucide-react'
import DateNav from '../components/DateNav'
import type { Meal, PlanEntry, Targets } from '../lib/types'
import { MEAL_LABELS, MEAL_ORDER, totalsFor } from '../lib/nutrition'
import { formatNumber } from '../lib/format'
import { displayQuantity, quantityToGrams, unitLabel } from '../lib/units'

interface PlannerPageProps {
  date: string
  onChangeDate: (date: string) => void
  onOpenCalendar: () => void
  plans: PlanEntry[]
  targets: Targets
  onAdd: (meal: Meal) => void
  onToggle: (id: string, done: boolean) => void
  onDelete: (id: string) => void
  onUpdateGrams: (id: string, grams: number) => void
  onToDiary: (plan: PlanEntry) => void
}

export default function PlannerPage({
  date,
  onChangeDate,
  onOpenCalendar,
  plans,
  targets,
  onAdd,
  onToggle,
  onDelete,
  onUpdateGrams,
  onToDiary,
}: PlannerPageProps) {
  const totals = totalsFor(plans)
  const doneCount = plans.filter((plan) => plan.done).length
  const percent = targets.calories > 0 ? Math.round((totals.kcal / targets.calories) * 100) : 0

  return (
    <div className="page planner-page">
      <DateNav date={date} onChange={onChangeDate} onOpenCalendar={onOpenCalendar} />

      <section className="plan-hero">
        <div className="plan-hero-copy">
          <span className="eyebrow">
            <ClipboardList size={14} />
            План питания
          </span>
          <h1>Соберите день заранее</h1>
          <p>
            Запланируйте блюда и порции. Когда будете есть — перенесите запись в дневник одним нажатием.
          </p>
          <div className="plan-progress">
            <div>
              <strong>{formatNumber(totals.kcal, 0)}</strong>
              <span>из {formatNumber(targets.calories, 0)} ккал</span>
            </div>
            <div className="plan-progress-track">
              <span style={{ width: `${Math.min(percent, 100)}%` }} />
            </div>
            <small>
              {percent}% нормы · выполнено {doneCount} из {plans.length}
            </small>
          </div>
        </div>
        <div className="plan-hero-side">
          <div className="plan-macro">
            <span>Белки</span>
            <strong>{formatNumber(totals.protein, 0)} г</strong>
          </div>
          <div className="plan-macro">
            <span>Жиры</span>
            <strong>{formatNumber(totals.fat, 0)} г</strong>
          </div>
          <div className="plan-macro">
            <span>Углеводы</span>
            <strong>{formatNumber(totals.carbs, 0)} г</strong>
          </div>
        </div>
      </section>

      <div className="section-head">
        <div>
          <span className="eyebrow">
            <Utensils size={14} />
            По приёмам пищи
          </span>
          <h2>План на день</h2>
        </div>
        <button type="button" className="button secondary" onClick={() => onAdd('breakfast')}>
          <CalendarPlus size={16} />
          Добавить блюдо
        </button>
      </div>

      <div className="meals-grid">
        {MEAL_ORDER.map((meal) => {
          const mealPlans = plans.filter((plan) => plan.meal === meal)
          const mealTotals = totalsFor(mealPlans)
          return (
            <section className="meal-card plan-card" key={meal}>
              <header className="meal-card-head">
                <span className={`meal-icon meal-${meal}`}>
                  <Utensils size={16} />
                </span>
                <div className="meal-title">
                  <h3>{MEAL_LABELS[meal]}</h3>
                  <p>
                    {mealPlans.length
                      ? `${formatNumber(mealTotals.kcal, 0)} ккал · ${mealPlans.length} блюд`
                      : 'Нет запланированных блюд'}
                  </p>
                </div>
                <button type="button" className="icon-button add-meal" onClick={() => onAdd(meal)} aria-label={`Добавить в ${MEAL_LABELS[meal]}`}>
                  <Plus size={18} />
                </button>
              </header>

              <div className="meal-rows">
                {mealPlans.map((plan) => (
                  <div className={`plan-row ${plan.done ? 'is-done' : ''}`} key={plan.id}>
                    <button
                      type="button"
                      className="plan-check"
                      disabled={Boolean(plan.diaryEntryId)}
                      onClick={() => onToggle(plan.id, !plan.done)}
                      aria-label={plan.done ? 'Снять отметку' : 'Отметить выполненным'}
                    >
                      {plan.done ? <Check size={15} /> : <Circle size={15} />}
                    </button>
                    <div className="plan-row-main">
                      <strong>{plan.foodName}</strong>
                      <span>
                        {formatNumber(plan.kcal, 0)} ккал · Б {formatNumber(plan.protein, 1)} · Ж{' '}
                        {formatNumber(plan.fat, 1)} · У {formatNumber(plan.carbs, 1)}
                      </span>
                    </div>
                    <label className="grams-input">
                      <input
                        key={`${plan.id}-${plan.grams}`}
                        type="number"
                        min={plan.unit === 'piece' ? '0.5' : '1'}
                        max="5000"
                        step={plan.unit === 'piece' ? '0.5' : '1'}
                        defaultValue={plan.unit === 'piece' ? displayQuantity(plan.grams, plan.unit, plan.pieceGrams) : formatNumber(plan.grams, 0)}
                        aria-label={`${plan.unit === 'piece' ? 'Количество' : plan.unit === 'ml' ? 'Миллилитры' : 'Граммы'} ${plan.foodName}`}
                        onBlur={(event) => {
                          const quantity = Number(event.currentTarget.value)
                          const grams = quantityToGrams(quantity, plan.unit, plan.pieceGrams)
                          if (Number.isFinite(grams) && grams > 0 && grams !== plan.grams) onUpdateGrams(plan.id, grams)
                        }}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') event.currentTarget.blur()
                        }}
                      />
                      <span>{unitLabel(plan.unit)}</span>
                    </label>
                    <div className="plan-row-actions">
                      <button type="button" className="mini-action" disabled={Boolean(plan.diaryEntryId)} onClick={() => onToDiary(plan)}>
                        {plan.diaryEntryId ? 'В дневнике' : 'В дневник'}
                      </button>
                      <button
                        type="button"
                        className="icon-button danger-ghost"
                        onClick={() => onDelete(plan.id)}
                        aria-label={`Удалить ${plan.foodName}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))}
                {!mealPlans.length && (
                  <button type="button" className="meal-empty" onClick={() => onAdd(meal)}>
                    <Plus size={16} />
                    Запланировать блюдо
                  </button>
                )}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
