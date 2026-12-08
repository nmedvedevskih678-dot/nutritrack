import { Copy, Flame, Target, Utensils } from 'lucide-react'
import CalorieRing from '../components/CalorieRing'
import MacroBar from '../components/MacroBar'
import MealCard from '../components/MealCard'
import DateNav from '../components/DateNav'
import MonthOverview from '../components/MonthOverview'
import WaterCard from '../components/WaterCard'
import DayNote from '../components/DayNote'
import InsightsCard from '../components/InsightsCard'
import type { Entry, Meal, Profile, Targets } from '../lib/types'
import { MEAL_ORDER, remainingCalories, totalsFor } from '../lib/nutrition'
import { formatNumber } from '../lib/format'
import { useCountUp } from '../lib/useCountUp'

interface TodayPageProps {
  date: string
  onChangeDate: (date: string) => void
  onOpenCalendar: () => void
  onOpenDay: (date: string) => void
  entries: Entry[]
  profile: Profile
  targets: Targets
  onAdd: (meal: Meal) => void
  onUpdateGrams: (id: string, grams: number) => void
  onDelete: (id: string) => void
  onOpenProducts: () => void
  onCopyDay: () => void
  onCopyMeal: (meal: Meal) => void
}

function greeting(): string {
  const hour = new Date().getHours()
  if (hour < 11) return 'Доброе утро'
  if (hour < 17) return 'Добрый день'
  if (hour < 23) return 'Добрый вечер'
  return 'Доброй ночи'
}

export default function TodayPage({
  date,
  onChangeDate,
  onOpenCalendar,
  onOpenDay,
  entries,
  profile,
  targets,
  onAdd,
  onUpdateGrams,
  onDelete,
  onOpenProducts,
  onCopyDay,
  onCopyMeal,
}: TodayPageProps) {
  const totals = totalsFor(entries)
  const remaining = remainingCalories(targets, totals)
  const percent = targets.calories > 0 ? Math.round((totals.kcal / targets.calories) * 100) : 0
  const animatedRemaining = useCountUp(remaining)
  const animatedConsumed = useCountUp(totals.kcal)
  const hasMicro = totals.fiber > 0 || totals.sugar > 0 || totals.sodium > 0

  return (
    <div className="page today-page">
      <DateNav key={`date-${date}`} date={date} onChange={onChangeDate} onOpenCalendar={onOpenCalendar} />

      <section className="today-hero" key={`hero-${date}`}>
        <div className="hero-ring">
          <CalorieRing consumed={totals.kcal} target={targets.calories} />
        </div>
        <div className="hero-copy">
          <span className="eyebrow">
            <Flame size={14} />
            {greeting()}
          </span>
          <h1>
            {remaining >= 0 ? 'Осталось' : 'Перебор'} {formatNumber(Math.abs(animatedRemaining), 0)} ккал
          </h1>
          <p>
            {entries.length
              ? `Съедено ${formatNumber(totals.kcal, 0)} ккал — это ${percent}% дневной нормы.`
              : 'День только начинается. Добавьте первый приём пищи, и здесь появится статистика.'}
          </p>

          <div className="hero-kpis hero-kpis--two">
            <div className="hero-kpi">
              <span>Норма</span>
              <strong>{formatNumber(targets.calories, 0)}</strong>
              <small>ккал</small>
            </div>
            <div className="hero-kpi">
              <span>Съедено</span>
              <strong>{formatNumber(animatedConsumed, 0)}</strong>
              <small>ккал</small>
            </div>
          </div>

          <div className="macro-list">
            <MacroBar label="Белки" value={totals.protein} target={targets.protein} color="var(--protein)" />
            <MacroBar label="Жиры" value={totals.fat} target={targets.fat} color="var(--fat)" />
            <MacroBar label="Углеводы" value={totals.carbs} target={targets.carbs} color="var(--carbs)" />
          </div>

          {hasMicro && (
            <div className="micro-summary">
              <span>Клетчатка {formatNumber(totals.fiber, 1)} г</span>
              <span>Сахар {formatNumber(totals.sugar, 1)} г</span>
              <span>Натрий {formatNumber(totals.sodium, 0)} мг</span>
            </div>
          )}
        </div>
      </section>

      <div className="today-utility-grid">
        <WaterCard date={date} goalMl={profile.waterGoalMl ?? 2000} />
        <DayNote date={date} />
      </div>

      <div className="section-head">
        <div>
          <span className="eyebrow">
            <Utensils size={14} />
            Приёмы пищи
          </span>
          <h2>Что вы съели сегодня</h2>
        </div>
        <div className="today-head-actions">
          <button type="button" className="button ghost" onClick={onCopyDay}>
            <Copy size={15} />
            Вчера
          </button>
          <button type="button" className="button secondary" onClick={onOpenProducts}>
            <Target size={16} />
            Все продукты
          </button>
        </div>
      </div>

      <div className="meals-grid" key={`meals-${date}`}>
        {MEAL_ORDER.map((meal) => (
          <MealCard
            key={meal}
            meal={meal}
            entries={entries.filter((entry) => entry.meal === meal)}
            dayKcal={totals.kcal}
            onAdd={() => onAdd(meal)}
            onUpdateGrams={onUpdateGrams}
            onDelete={onDelete}
            onCopyMeal={() => onCopyMeal(meal)}
          />
        ))}
      </div>

      <InsightsCard date={date} targets={targets} />

      <MonthOverview date={date} target={targets.calories} onSelectDate={onOpenDay} />

      <p className="page-note">
        Норма рассчитана для {profile.sex === 'male' ? 'мужчины' : 'женщины'} {profile.age} лет, {profile.heightCm} см,{' '}
        {formatNumber(profile.weightKg, 1)} кг. Значения калорийности справочные.
      </p>
    </div>
  )
}
