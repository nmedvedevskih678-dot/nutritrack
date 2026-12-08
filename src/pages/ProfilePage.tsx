import { useEffect, useMemo, useState } from 'react'
import { Activity, Flame, Plus, Save, Scale, Target, Trash2 } from 'lucide-react'
import type { ActivityLevel, GoalType, Profile, WeightEntry } from '../lib/types'
import {
  ACTIVITY_HINTS,
  ACTIVITY_LABELS,
  GOAL_LABELS,
  calculateTargets,
} from '../lib/nutrition'
import { formatShortDate } from '../lib/date'
import { formatNumber, parseDecimal } from '../lib/format'
import NumberField from '../components/NumberField'
import WeightTrend from '../components/WeightTrend'

interface ProfilePageProps {
  profile: Profile
  weights: WeightEntry[]
  onSave: (profile: Profile) => Promise<void>
  onAddWeight: (weightKg: number) => Promise<void>
  onDeleteWeight: (id: string) => Promise<void>
  onToast: (message: string) => void
}

const ACTIVITIES = Object.keys(ACTIVITY_LABELS) as ActivityLevel[]
const GOALS = Object.keys(GOAL_LABELS) as GoalType[]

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
  const [busy, setBusy] = useState(false)
  const targets = useMemo(() => calculateTargets(draft), [draft])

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
    await onAddWeight(value)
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
              <span className="field-label">Белки, г/кг</span>
              <input type="number" min="0.8" max="3" step="0.1" value={draft.proteinPerKg} onChange={(event) => update('proteinPerKg', Number(event.target.value))} />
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

          <div className="profile-goal-fields">
            <span className="eyebrow">Дополнительно</span>
            <div className="field-grid three">
              <label className="field">
                <span className="field-label">Цель по весу, кг</span>
                <input
                  type="number"
                  min="35"
                  max="250"
                  step="0.1"
                  placeholder="Не задана"
                  value={draft.targetWeightKg ?? ''}
                  onChange={(event) => {
                    const value = parseDecimal(event.target.value)
                    update('targetWeightKg', Number.isFinite(value) ? value : null)
                  }}
                />
              </label>
              <label className="field">
                <span className="field-label">Дата цели</span>
                <input
                  type="date"
                  value={draft.targetDate ?? ''}
                  onChange={(event) => update('targetDate', event.target.value || null)}
                />
              </label>
              <label className="field">
                <span className="field-label">Вода в день, мл</span>
                <input
                  type="number"
                  min="500"
                  max="5000"
                  step="100"
                  value={draft.waterGoalMl ?? 2000}
                  onChange={(event) => update('waterGoalMl', Number(event.target.value) || 2000)}
                />
              </label>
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
              <span className="eyebrow">Динамика</span>
              <h2>Журнал веса</h2>
            </div>
            <Scale size={18} />
          </div>

          <div className="weight-add">
            <label className="field">
              <span className="field-label">Новый вес, кг</span>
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

          <WeightTrend
            weights={weights}
            targetWeightKg={draft.targetWeightKg}
            targetDate={draft.targetDate}
          />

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
              Изменение за период: {formatNumber(
                weights[weights.length - 1].weightKg - weights[0].weightKg,
                1,
              )} кг.
            </p>
          )}
        </section>
      </div>
    </div>
  )
}
