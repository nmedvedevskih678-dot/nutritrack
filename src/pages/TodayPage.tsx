import { Flame, Target, Utensils } from 'lucide-react'
import CalorieRing from '../components/CalorieRing'
import MacroBar from '../components/MacroBar'
import MealCard from '../components/MealCard'
import DateNav from '../components/DateNav'
import type { Entry, Meal, Profile, Targets } from '../lib/types'
import { MEAL_ORDER, remainingCalories, totalsFor } from '../lib/nutrition'
import { formatNumber } from '../lib/format'
import MonthOverview from '../components/MonthOverview'
import WaterCard from '../components/WaterCard'
import { useCountUp } from '../lib/useCountUp'
import type { WaterEntry } from '../lib/types'

interface TodayPageProps {
  date: string
  onChangeDate: (date: string) => void
  onOpenCalendar: () => void
  onOpenDay: (date: string) => void
  entries: Entry[]
  water: WaterEntry[]
  waterGoalMl: number
  profile: Profile
  targets: Targets
  onAdd: (meal: Meal) => void
  onUpdateGrams: (id: string, grams: number) => void
  onDelete: (id: string) => void
  onOpenProducts: () => void
  onAddWater: (ml: number) => void
  onDeleteLastWater: () => void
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
  water,
  waterGoalMl,
  profile,
  targets,
  onAdd,
  onUpdateGrams,
  onDelete,
  onOpenProducts,
  onAddWater,
  onDeleteLastWater,
}: TodayPageProps) {
  const totals = totalsFor(entries)
  const remaining = remainingCalories(targets, totals)
  const percent = targets.calories > 0 ? Math.round((totals.kcal / targets.calories) * 100) : 0
  const animatedRemaining = useCountUp(remaining)
  const animatedConsumed = useCountUp(totals.kcal)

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
        </div>
      </section>

      <WaterCard
        entries={water}
        goalMl={waterGoalMl}
        onAdd={onAddWater}
        onUndo={onDeleteLastWater}
      />

      <div className="section-head">
        <div>
          <span className="eyebrow">
            <Utensils size={14} />
            Приёмы пищи
          </span>
          <h2>Что вы съели сегодня</h2>
        </div>
        <button type="button" className="button secondary" onClick={onOpenProducts}>
          <Target size={16} />
          Все продукты
        </button>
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
          />
        ))}
      </div>

      <MonthOverview
        date={date}
        target={targets.calories}
        firstDayOfWeek={profile.firstDayOfWeek}
        onSelectDate={onOpenDay}
      />

      <p className="page-note">
        Норма рассчитана для {profile.sex === 'male' ? 'мужчины' : 'женщины'} {profile.age} лет, {profile.heightCm} см,{' '}
        {formatNumber(profile.weightKg, 1)} кг. Значения калорийности справочные.
      </p>
    </div>
  )
}
