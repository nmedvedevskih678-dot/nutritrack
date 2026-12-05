import { useMemo, useState } from 'react'
import { CalendarPlus, Check, Circle, ClipboardList, Copy, Plus, ShoppingBasket, Trash2, Utensils } from 'lucide-react'
import DateNav from '../components/DateNav'
import type { Meal, PlanEntry, PlanTemplate, Targets } from '../lib/types'
import { MEAL_LABELS, MEAL_ORDER, totalsFor } from '../lib/nutrition'
import { formatNumber } from '../lib/format'
import { unitShort } from '../lib/units'
import { dateKey } from '../lib/date'

interface PlannerPageProps {
  date: string
  onChangeDate: (date: string) => void
  onOpenCalendar: () => void
  plans: PlanEntry[]
  weekPlans: PlanEntry[]
  weekDates: string[]
  targets: Targets
  templates: PlanTemplate[]
  onAdd: (meal: Meal) => void
  onToggle: (id: string, done: boolean) => void
  onDelete: (id: string) => void
  onToDiary: (plan: PlanEntry) => void
  onCopyDay: (days: number) => void
  onClearDay: () => void
  onCopyWeek: () => void
  onClearWeek: () => void
  onSaveTemplate: (name: string) => void
  onApplyTemplate: (id: string) => void
  onOpenShoppingList: () => void
}

function dayLabel(key: string): string {
  const label = new Date(`${key}T00:00:00`).toLocaleDateString('ru-RU', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
  return label.charAt(0).toUpperCase() + label.slice(1).replace(' г.', '')
}

export default function PlannerPage({
  date,
  onChangeDate,
  onOpenCalendar,
  plans,
  weekPlans,
  weekDates,
  targets,
  templates,
  onAdd,
  onToggle,
  onDelete,
  onToDiary,
  onCopyDay,
  onClearDay,
  onCopyWeek,
  onClearWeek,
  onSaveTemplate,
  onApplyTemplate,
  onOpenShoppingList,
}: PlannerPageProps) {
  const [view, setView] = useState<'day' | 'week'>('day')
  const [templateId, setTemplateId] = useState('')
  const totals = totalsFor(plans)
  const doneCount = plans.filter((plan) => plan.done).length
  const percent = targets.calories > 0 ? Math.round((totals.kcal / targets.calories) * 100) : 0

  const weekTotals = useMemo(() => totalsFor(weekPlans), [weekPlans])

  const saveTemplate = () => {
    if (!plans.length) return
    const name = window.prompt('Название шаблона', `План на ${dayLabel(date)}`)
    if (name?.trim()) onSaveTemplate(name.trim())
  }

  return (
    <div className="page planner-page">
      <DateNav date={date} onChange={onChangeDate} onOpenCalendar={onOpenCalendar} />

      <section className="plan-hero">
        <div className="plan-hero-copy">
          <span className="eyebrow">
            <ClipboardList size={14} />
            План питания
          </span>
          <h1>{view === 'day' ? 'Соберите день заранее' : 'План на неделю'}</h1>
          <p>
            {view === 'day'
              ? 'Запланируйте блюда и порции. Когда будете есть — перенесите запись в дневник одним нажатием.'
              : 'Спланируйте неделю, копируйте удачные дни и собирайте список покупок.'}
          </p>
          <div className="plan-progress">
            <div>
              <strong>{formatNumber(view === 'day' ? totals.kcal : weekTotals.kcal, 0)}</strong>
              <span>
                {view === 'day'
                  ? `из ${formatNumber(targets.calories, 0)} ккал`
                  : `из ${formatNumber(targets.calories * 7, 0)} ккал за неделю`}
              </span>
            </div>
            <div className="plan-progress-track">
              <span style={{ width: `${Math.min(percent, 100)}%` }} />
            </div>
            <small>
              {view === 'day'
                ? `${percent}% нормы · выполнено ${doneCount} из ${plans.length}`
                : `${weekDates.filter((key) => weekPlans.some((plan) => plan.date === key)).length} из 7 дней заполнено`}
            </small>
          </div>
        </div>
        <div className="plan-hero-side">
          <div className="plan-macro">
            <span>Белки</span>
            <strong>{formatNumber(view === 'day' ? totals.protein : weekTotals.protein, 0)} г</strong>
          </div>
          <div className="plan-macro">
            <span>Жиры</span>
            <strong>{formatNumber(view === 'day' ? totals.fat : weekTotals.fat, 0)} г</strong>
          </div>
          <div className="plan-macro">
            <span>Углеводы</span>
            <strong>{formatNumber(view === 'day' ? totals.carbs : weekTotals.carbs, 0)} г</strong>
          </div>
        </div>
      </section>

      <div className="planner-toolbar">
        <div className="segmented" role="group" aria-label="Режим планера">
          <button type="button" className={view === 'day' ? 'active' : ''} onClick={() => setView('day')}>
            День
          </button>
          <button type="button" className={view === 'week' ? 'active' : ''} onClick={() => setView('week')}>
            Неделя
          </button>
        </div>
        <div className="planner-actions">
          {view === 'day' ? (
            <>
              <button type="button" className="button secondary small" onClick={() => onCopyDay(1)} disabled={!plans.length}>
                <Copy size={15} /> На завтра
              </button>
              <button type="button" className="button ghost small" onClick={saveTemplate} disabled={!plans.length}>
                Сохранить шаблон
              </button>
              <button type="button" className="button ghost small" onClick={onClearDay} disabled={!plans.length}>
                <Trash2 size={15} /> Очистить
              </button>
            </>
          ) : (
            <>
              <button type="button" className="button secondary small" onClick={onCopyWeek} disabled={!weekPlans.length}>
                <Copy size={15} /> На след. неделю
              </button>
              <button type="button" className="button secondary small" onClick={onOpenShoppingList}>
                <ShoppingBasket size={15} /> Покупки
              </button>
              <button type="button" className="button ghost small" onClick={onClearWeek} disabled={!weekPlans.length}>
                <Trash2 size={15} /> Очистить
              </button>
            </>
          )}
        </div>
      </div>

      {templates.length > 0 && (
        <div className="template-row">
          <span className="field-label">Шаблоны</span>
          <select value={templateId} onChange={(event) => setTemplateId(event.target.value)} aria-label="Шаблон плана">
            <option value="">Выберите шаблон…</option>
            {templates.map((template) => (
              <option key={template.id} value={template.id}>
                {template.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="button secondary small"
            onClick={() => templateId && onApplyTemplate(templateId)}
            disabled={!templateId}
          >
            Применить
          </button>
        </div>
      )}

      {view === 'day' ? (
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
                        onClick={() => onToggle(plan.id, !plan.done)}
                        aria-label={plan.done ? 'Снять отметку' : 'Отметить выполненным'}
                      >
                        {plan.done ? <Check size={15} /> : <Circle size={15} />}
                      </button>
                      <div className="plan-row-main">
                        <strong>{plan.foodName}</strong>
                        <span>
                          {formatNumber(plan.grams, 0)} {unitShort(plan.unit)} · {formatNumber(plan.kcal, 0)} ккал · Б{' '}
                          {formatNumber(plan.protein, 1)} · Ж {formatNumber(plan.fat, 1)} · У {formatNumber(plan.carbs, 1)}
                        </span>
                      </div>
                      <div className="plan-row-actions">
                        <button type="button" className="mini-action" onClick={() => onToDiary(plan)} disabled={plan.done}>
                          {plan.done ? 'В дневнике' : 'В дневник'}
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
      ) : (
        <div className="week-planner">
          {weekDates.map((key) => {
            const dayPlans = weekPlans.filter((plan) => plan.date === key)
            const dayTotals = totalsFor(dayPlans)
            const isToday = key === dateKey()
            return (
              <article className={`week-day-card ${key === date ? 'is-selected' : ''} ${isToday ? 'is-today' : ''}`} key={key}>
                <header>
                  <div>
                    <strong>{dayLabel(key)}</strong>
                    <span>{formatNumber(dayTotals.kcal, 0)} ккал · {dayPlans.length} блюд</span>
                  </div>
                  <button type="button" className="button ghost small" onClick={() => onChangeDate(key)}>
                    Открыть
                  </button>
                </header>
                <div className="week-day-items">
                  {dayPlans.slice(0, 4).map((plan) => (
                    <span key={plan.id} className={plan.done ? 'is-done' : ''}>
                      {plan.foodName}
                    </span>
                  ))}
                  {dayPlans.length > 4 && <span>+{dayPlans.length - 4} ещё</span>}
                  {!dayPlans.length && <span className="muted-note">Нет блюд</span>}
                </div>
                <button type="button" className="button secondary small full-width" onClick={() => { onChangeDate(key); setView('day') }}>
                  <CalendarPlus size={14} /> Открыть день
                </button>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
