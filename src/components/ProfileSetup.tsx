import { useMemo, useState, type FormEvent } from 'react'
import { Activity, Flame, Target } from 'lucide-react'
import type { ActivityLevel, GoalType, Profile } from '../lib/types'
import {
  ACTIVITY_HINTS,
  ACTIVITY_LABELS,
  GOAL_LABELS,
  calculateTargets,
  profileComplete,
} from '../lib/nutrition'
import { formatNumber, parseDecimal } from '../lib/format'

interface ProfileSetupProps {
  initial: Profile
  onSave: (profile: Profile) => Promise<void> | void
}

const ACTIVITIES = Object.keys(ACTIVITY_LABELS) as ActivityLevel[]
const GOALS = Object.keys(GOAL_LABELS) as GoalType[]

export default function ProfileSetup({ initial, onSave }: ProfileSetupProps) {
  const [profile, setProfile] = useState(initial)
  const [busy, setBusy] = useState(false)
  const targets = useMemo(() => calculateTargets(profile), [profile])
  const complete = profileComplete(profile)

  const update = <K extends keyof Profile>(key: K, value: Profile[K]) => {
    setProfile((current) => ({ ...current, [key]: value }))
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!complete || busy) return
    setBusy(true)
    try {
      await onSave({ ...profile, updatedAt: new Date().toISOString() })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="onboarding">
      <div className="onboarding-card">
        <div className="onboarding-copy">
          <span className="eyebrow">
            <Activity size={14} />
            NutriTrack
          </span>
          <h1>Рассчитаем вашу норму</h1>
          <p>
            Укажите параметры один раз — приложение посчитает калории и БЖУ по формуле Миффлина — Сан Жеора.
            Всё хранится только на этом устройстве.
          </p>
        </div>

        <form className="onboarding-form" onSubmit={submit}>
          <div className="field">
            <span className="field-label">Пол</span>
            <div className="segmented">
              <button
                type="button"
                className={profile.sex === 'male' ? 'active' : ''}
                onClick={() => update('sex', 'male')}
              >
                Мужской
              </button>
              <button
                type="button"
                className={profile.sex === 'female' ? 'active' : ''}
                onClick={() => update('sex', 'female')}
              >
                Женский
              </button>
            </div>
          </div>

          <div className="field-grid three">
            <label className="field">
              <span className="field-label">Возраст, лет</span>
              <input
                type="number"
                min="14"
                max="100"
                value={profile.age}
                onChange={(event) => update('age', Number(event.target.value))}
              />
            </label>
            <label className="field">
              <span className="field-label">Рост, см</span>
              <input
                type="number"
                min="120"
                max="230"
                value={profile.heightCm}
                onChange={(event) => update('heightCm', Number(event.target.value))}
              />
            </label>
            <label className="field">
              <span className="field-label">Вес, кг</span>
              <input
                type="number"
                min="35"
                max="250"
                step="0.1"
                value={profile.weightKg}
                onChange={(event) => update('weightKg', Number(event.target.value))}
              />
            </label>
          </div>

          <label className="field">
            <span className="field-label">Активность</span>
            <select
              value={profile.activity}
              onChange={(event) => update('activity', event.target.value as ActivityLevel)}
            >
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
                  className={`goal-option ${profile.goal === goal ? 'active' : ''}`}
                  onClick={() => update('goal', goal)}
                >
                  <Target size={16} />
                  {GOAL_LABELS[goal]}
                </button>
              ))}
            </div>
          </div>

          <details className="advanced">
            <summary>Точная настройка БЖУ</summary>
            <div className="field-grid three">
              <label className="field">
                <span className="field-label">Белки, г/кг</span>
                <input
                  type="number"
                  min="0.8"
                  max="3"
                  step="0.1"
                  value={profile.proteinPerKg}
                  onChange={(event) => update('proteinPerKg', Number(event.target.value))}
                />
              </label>
              <label className="field">
                <span className="field-label">Жиры, % калорий</span>
                <input
                  type="number"
                  min="15"
                  max="45"
                  step="1"
                  value={Math.round(profile.fatPercent * 100)}
                  onChange={(event) => update('fatPercent', Number(event.target.value) / 100)}
                />
              </label>
              <label className="field">
                <span className="field-label">Своя норма, ккал</span>
                <input
                  type="number"
                  min="800"
                  max="6000"
                  placeholder="Авто"
                  value={profile.manualCalories ?? ''}
                  onChange={(event) => {
                    const parsed = parseDecimal(event.target.value)
                    update('manualCalories', Number.isFinite(parsed) ? parsed : null)
                  }}
                />
              </label>
            </div>
          </details>

          <div className="onboarding-summary">
            <div className="summary-main">
              <Flame size={18} />
              <div>
                <strong>{formatNumber(targets.calories, 0)} ккал</strong>
                <span>дневная норма</span>
              </div>
            </div>
            <div className="summary-macros">
              <span>Б {formatNumber(targets.protein, 0)} г</span>
              <span>Ж {formatNumber(targets.fat, 0)} г</span>
              <span>У {formatNumber(targets.carbs, 0)} г</span>
            </div>
          </div>

          <button type="submit" className="button primary full-width" disabled={!complete || busy}>
            {busy ? 'Сохраняем…' : 'Начать дневник'}
          </button>
        </form>
      </div>
    </div>
  )
}
