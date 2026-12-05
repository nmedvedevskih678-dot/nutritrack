import { useEffect, useMemo, useState } from 'react'
import { Activity, Droplets, Flame, Plus, Save, Scale, Target, Trash2, TrendingDown, TrendingUp } from 'lucide-react'
import type { ActivityLevel, GoalType, Profile, WeightEntry } from '../lib/types'
import {
  ACTIVITY_HINTS,
  ACTIVITY_LABELS,
  GOAL_LABELS,
  calculateBmi,
  calculateGoalProjection,
  calculateTargets,
  calculateWaterGoal,
} from '../lib/nutrition'
import { dateKey, formatShortDate } from '../lib/date'
import { formatNumber, parseDecimal } from '../lib/format'
import NumberField from '../components/NumberField'
import WeightChart from '../components/WeightChart'

interface ProfilePageProps {
  profile: Profile
  weights: WeightEntry[]
  onSave: (profile: Profile) => Promise<void>
  onAddWeight: (date: string, weightKg: number) => Promise<void>
  onDeleteWeight: (id: string) => Promise<void>
  onToast: (message: string) => void
}

const ACTIVITIES = Object.keys(ACTIVITY_LABELS) as ActivityLevel[]
const GOALS = Object.keys(GOAL_LABELS) as GoalType[]

function bmiLabel(bmi: number): string {
  if (bmi <= 0) return '—'
  if (bmi < 18.5) return 'недостаточный вес'
  if (bmi < 25) return 'норма'
  if (bmi < 30) return 'избыточный вес'
  return 'ожирение'
}

export default function ProfilePage({
  profile,
  weights,
  onSave,
  onAddWeight,
  onDeleteWeight,
  onToast,
}: ProfilePageProps) {
  const [draft, setDraft] = useState(profile)
  const [weightInput, setWeightInput] = useState(String(profile.weightKg))
  const [weightDate, setWeightDate] = useState(dateKey())
  const [busy, setBusy] = useState(false)
  const targets = useMemo(() => calculateTargets(draft), [draft])
  const projection = useMemo(() => calculateGoalProjection(draft), [draft])
  const bmi = useMemo(() => calculateBmi(draft), [draft])
  const waterGoal = useMemo(() => calculateWaterGoal(draft), [draft])

  useEffect(() => {
    setDraft(profile)
    setWeightInput(String(profile.weightKg))
  }, [profile])

  const update = <K extends keyof Profile>(key: K, value: Profile[K]) => {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  const save = async () => {
    setBusy(true)
    try {
      await onSave({ ...draft, updatedAt: new Date().toISOString() })
      onToast('Профиль обновлён')
    } finally {
      setBusy(false)
    }
  }

  const addWeight = async () => {
    const value = parseDecimal(weightInput)
    if (!Number.isFinite(value) || value < 35 || value > 250) return
    await onAddWeight(weightDate, value)
    setWeightInput(String(value))
    onToast('Вес записан')
  }

  return (
    <div className="page profile-page">
      <section className="profile-hero">
        <div className="profile-avatar">
          <span>{profile.sex === 'male' ? 'М' : 'Ж'}</span>
        </div>
        <div>
          <span className="eyebrow">
            <Activity size={14} />
            Профиль
          </span>
          <h1>Ваши параметры</h1>
          <p>Норма пересчитывается сразу. Все данные остаются на этом устройстве.</p>
        </div>
        <div className="profile-target">
          <Flame size={18} />
          <div>
            <strong>{formatNumber(targets.calories, 0)} ккал</strong>
            <span>дневная норма</span>
          </div>
        </div>
      </section>

      <div className="profile-layout">
        <section className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">Основное</span>
              <h2>Данные тела и цель</h2>
            </div>
            <Target size={18} />
          </div>

          <div className="field">
            <span className="field-label">Пол</span>
            <div className="segmented">
              <button type="button" className={draft.sex === 'male' ? 'active' : ''} onClick={() => update('sex', 'male')}>
                Мужской
              </button>
              <button type="button" className={draft.sex === 'female' ? 'active' : ''} onClick={() => update('sex', 'female')}>
                Женский
              </button>
            </div>
          </div>

          <div className="field-grid three">
            <label className="field">
              <span className="field-label">Возраст</span>
              <NumberField value={draft.age} onChange={(value) => update('age', value)} min={14} max={100} ariaLabel="Возраст" />
            </label>
            <label className="field">
              <span className="field-label">Рост, см</span>
              <NumberField value={draft.heightCm} onChange={(value) => update('heightCm', value)} min={120} max={230} ariaLabel="Рост, см" />
            </label>
            <label className="field">
              <span className="field-label">Вес, кг</span>
              <NumberField value={draft.weightKg} onChange={(value) => update('weightKg', value)} min={35} max={250} step={0.1} ariaLabel="Вес, кг" />
            </label>
          </div>

          <label className="field">
            <span className="field-label">Активность</span>
            <select value={draft.activity} onChange={(event) => update('activity', event.target.value as ActivityLevel)}>
              {ACTIVITIES.map((activity) => (
                <option key={activity} value={activity}>
                  {ACTIVITY_LABELS[activity]} — {ACTIVITY_HINTS[activity]}
                </option>
              ))}
            </select>
          </label>

          <div className="field">
            <span className="field-label">Цель</span>
            <div className="goal-grid">
              {GOALS.map((goal) => (
                <button
                  key={goal}
                  type="button"
                  className={`goal-option ${draft.goal === goal ? 'active' : ''}`}
                  onClick={() => update('goal', goal)}
                >
                  {GOAL_LABELS[goal]}
                </button>
              ))}
            </div>
          </div>

          <div className="field-grid three">
            <label className="field">
              <span className="field-label">Целевой вес, кг</span>
              <input
                type="number"
                min="35"
                max="250"
                step="0.1"
                placeholder="Не задан"
                value={draft.targetWeightKg ?? ''}
                onChange={(event) => {
                  const parsed = parseDecimal(event.target.value)
                  update('targetWeightKg', Number.isFinite(parsed) ? parsed : null)
                }}
              />
            </label>
            <label className="field">
              <span className="field-label">Темп, кг/нед</span>
              <input
                type="number"
                min="0.1"
                max="1.5"
                step="0.05"
                value={draft.goalRateKgPerWeek ?? 0.5}
                onChange={(event) => update('goalRateKgPerWeek', parseDecimal(event.target.value) || 0.5)}
              />
            </label>
            <label className="field">
              <span className="field-label">Дата цели</span>
              <input
                type="date"
                value={draft.goalDate ?? ''}
                onChange={(event) => update('goalDate', event.target.value || null)}
              />
            </label>
          </div>

          {projection && (
            <div className={`goal-projection ${projection.aggressive ? 'is-warning' : ''}`}>
              {projection.direction === 'maintain' ? (
                <strong>Вес уже на цели</strong>
              ) : (
                <>
                  <strong>
                    {projection.direction === 'lose' ? 'Снизить' : 'Набрать'} {formatNumber(Math.abs(projection.deltaKg), 1)} кг
                  </strong>
                  <span>
                    {projection.weeks > 0
                      ? `≈ ${projection.weeks} нед. при ${formatNumber(projection.weeklyRate, 2)} кг/нед · к ${formatShortDate(projection.targetDate)}`
                      : `к ${formatShortDate(projection.targetDate)}`}
                  </span>
                </>
              )}
              {projection.aggressive && <small>Темп выше 1% веса в неделю — стоит обсудить с врачом.</small>}
            </div>
          )}

          <div className="metrics-row">
            <div>
              <span>ИМТ</span>
              <strong>{bmi > 0 ? formatNumber(bmi, 1) : '—'}</strong>
              <small>{bmiLabel(bmi)}</small>
            </div>
            <div>
              <span>BMR</span>
              <strong>{formatNumber(targets.bmr, 0)}</strong>
              <small>базовый обмен</small>
            </div>
            <div>
              <span>TDEE</span>
              <strong>{formatNumber(targets.tdee, 0)}</strong>
              <small>с активностью</small>
            </div>
          </div>

          <div className="field-grid three">
            <label className="field">
              <span className="field-label">Белки, г/кг</span>
              <input type="number" min="0.8" max="3" step="0.1" value={Number(draft.proteinPerKg.toFixed(2))} onChange={(event) => update('proteinPerKg', Number(event.target.value))} />
            </label>
            <label className="field">
              <span className="field-label">Жиры, %</span>
              <input type="number" min="15" max="45" step="1" value={Math.round(draft.fatPercent * 100)} onChange={(event) => update('fatPercent', Number(event.target.value) / 100)} />
            </label>
            <label className="field">
              <span className="field-label">Своя норма</span>
              <input
                type="number"
                min="800"
                max="6000"
                placeholder="Авто"
                value={draft.manualCalories ?? ''}
                onChange={(event) => {
                  const parsed = parseDecimal(event.target.value)
                  update('manualCalories', Number.isFinite(parsed) ? parsed : null)
                }}
              />
            </label>
          </div>

          <div className="target-preview">
            <div>
              <span>Белки</span>
              <strong>{formatNumber(targets.protein, 0)} г</strong>
            </div>
            <div>
              <span>Жиры</span>
              <strong>{formatNumber(targets.fat, 0)} г</strong>
            </div>
            <div>
              <span>Углеводы</span>
              <strong>{formatNumber(targets.carbs, 0)} г</strong>
            </div>
            <div>
              <span>BMR / TDEE</span>
              <strong>{formatNumber(targets.bmr, 0)} / {formatNumber(targets.tdee, 0)}</strong>
            </div>
          </div>

          <button type="button" className="button primary" onClick={() => void save()} disabled={busy}>
            <Save size={16} />
            {busy ? 'Сохраняем…' : 'Сохранить профиль'}
          </button>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">Вода и настройки</span>
              <h2>Дневная цель</h2>
            </div>
            <Droplets size={18} />
          </div>
          <div className="field">
            <span className="field-label">Расчёт воды</span>
            <div className="segmented">
              <button type="button" className={draft.waterGoalMode === 'fixed' ? 'active' : ''} onClick={() => update('waterGoalMode', 'fixed')}>
                Фиксированная
              </button>
              <button type="button" className={draft.waterGoalMode === 'weight' ? 'active' : ''} onClick={() => update('waterGoalMode', 'weight')}>
                30 мл/кг
              </button>
            </div>
          </div>
          {draft.waterGoalMode === 'fixed' ? (
            <label className="field">
              <span className="field-label">Цель, мл</span>
              <input
                type="number"
                min="500"
                max="5000"
                step="50"
                value={draft.waterGoalMl}
                onChange={(event) => update('waterGoalMl', Math.max(0, Number(event.target.value) || 0))}
              />
            </label>
          ) : (
            <p className="panel-text">Расчёт: {formatNumber(waterGoal, 0)} мл (30 мл × {formatNumber(draft.weightKg, 1)} кг).</p>
          )}
          <label className="field">
            <span className="field-label">Первый день недели</span>
            <select value={draft.firstDayOfWeek} onChange={(event) => update('firstDayOfWeek', Number(event.target.value) === 0 ? 0 : 1)}>
              <option value={1}>Понедельник</option>
              <option value={0}>Воскресенье</option>
            </select>
          </label>
          <p className="panel-text">Вода и первый день недели применяются сразу после сохранения профиля.</p>
          <button type="button" className="button primary" onClick={() => void save()} disabled={busy}>
            <Save size={16} />
            {busy ? 'Сохраняем…' : 'Сохранить'}
          </button>
        </section>

        <section className="panel weight-panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">Динамика</span>
              <h2>Журнал веса</h2>
            </div>
            <Scale size={18} />
          </div>

          <WeightChart weights={weights} goalWeightKg={draft.targetWeightKg} />

          <div className="weight-add">
            <label className="field">
              <span className="field-label">Дата</span>
              <input type="date" value={weightDate} max={dateKey()} onChange={(event) => setWeightDate(event.target.value)} />
            </label>
            <label className="field">
              <span className="field-label">Вес, кг</span>
              <input
                type="number"
                min="35"
                max="250"
                step="0.1"
                value={weightInput}
                onChange={(event) => setWeightInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void addWeight()
                }}
              />
            </label>
            <button type="button" className="button secondary" onClick={() => void addWeight()}>
              <Plus size={16} />
              Записать
            </button>
          </div>

          <div className="weight-list">
            {[...weights]
              .sort((a, b) => b.date.localeCompare(a.date))
              .slice(0, 14)
              .map((entry) => (
                <div className="weight-row" key={entry.id}>
                  <span>{formatShortDate(entry.date)}</span>
                  <strong>{formatNumber(entry.weightKg, 1)} кг</strong>
                  <button
                    type="button"
                    className="icon-button danger-ghost"
                    onClick={() => void onDeleteWeight(entry.id)}
                    aria-label="Удалить запись веса"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            {!weights.length && <p className="muted-note">Записей пока нет. Начните с текущего веса.</p>}
          </div>

          {weights.length > 1 && (
            <p className="muted-note">
              Изменение за период:{' '}
              <strong>
                {weights[weights.length - 1].weightKg - weights[0].weightKg > 0 ? (
                  <TrendingUp size={13} />
                ) : (
                  <TrendingDown size={13} />
                )}{' '}
                {formatNumber(weights[weights.length - 1].weightKg - weights[0].weightKg, 1)} кг
              </strong>
            </p>
          )}
        </section>
      </div>
    </div>
  )
}
