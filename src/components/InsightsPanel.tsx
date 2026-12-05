import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Activity, Droplets, Flame, Scale, Target, TrendingDown, TrendingUp } from 'lucide-react'
import { db } from '../lib/db'
import { addDays } from '../lib/date'
import { buildInsights } from '../lib/insights'
import { formatNumber } from '../lib/format'
import type { Targets } from '../lib/types'
import CalorieBars from './CalorieBars'
import WeightChart from './WeightChart'

interface InsightsPanelProps {
  date: string
  targets: Targets
}

export default function InsightsPanel({ date, targets }: InsightsPanelProps) {
  const [range, setRange] = useState<7 | 30>(7)
  const start = addDays(date, -(range - 1))
  const end = date

  const entries = useLiveQuery(
    () => db.entries.where('date').between(start, end, true, true).toArray(),
    [start, end],
  ) ?? []
  const water = useLiveQuery(
    () => db.water.where('date').between(start, end, true, true).toArray(),
    [start, end],
  ) ?? []
  const weights = useLiveQuery(
    () => db.weights.where('date').between(start, end, true, true).toArray(),
    [start, end],
  ) ?? []

  const summary = useMemo(
    () => buildInsights({ start, end, entries, water, weights, targets }),
    [start, end, entries, water, weights, targets],
  )

  return (
    <section className="insights-panel">
      <div className="insights-head">
        <div>
          <span className="eyebrow"><Activity size={14} /> Инсайты</span>
          <h2>Сводка за {range} дней</h2>
          <p>Средние значения, попадание в норму и динамика веса.</p>
        </div>
        <div className="segmented" role="group" aria-label="Период инсайтов">
          <button type="button" className={range === 7 ? 'active' : ''} onClick={() => setRange(7)}>7 дней</button>
          <button type="button" className={range === 30 ? 'active' : ''} onClick={() => setRange(30)}>30 дней</button>
        </div>
      </div>

      <div className="insights-grid">
        <article className="insight-card">
          <span>Средние калории</span>
          <strong>{formatNumber(summary.averageKcal, 0)}</strong>
          <small>ккал/день · цель {formatNumber(targets.calories, 0)}</small>
        </article>
        <article className="insight-card">
          <span>В норме</span>
          <strong>{summary.daysOnTarget}</strong>
          <small>из {summary.daysWithData} дней с записями</small>
        </article>
        <article className="insight-card">
          <span>Серия</span>
          <strong>{summary.streak}</strong>
          <small>дней подряд с данными</small>
        </article>
        <article className="insight-card">
          <span>Вода</span>
          <strong>{formatNumber(summary.waterAverage, 0)}</strong>
          <small>мл/день в среднем</small>
        </article>
        <article className="insight-card">
          <span>Вес</span>
          <strong>
            {summary.weightChange === null
              ? '—'
              : `${summary.weightChange > 0 ? '+' : ''}${formatNumber(summary.weightChange, 1)} кг`}
          </strong>
          <small>{summary.weightStart === null ? 'нет взвешиваний' : `${formatNumber(summary.weightStart, 1)} → ${formatNumber(summary.weightEnd ?? summary.weightStart, 1)} кг`}</small>
        </article>
        <article className="insight-card">
          <span>Белок</span>
          <strong>{formatNumber(summary.averageProtein, 0)} г</strong>
          <small>в среднем в день</small>
        </article>
      </div>

      <div className="panel insights-chart-panel">
        <div className="panel-head">
          <div>
            <span className="eyebrow"><Flame size={14} /> Калории</span>
            <h2>По дням</h2>
          </div>
          <span className="insights-target">Цель {formatNumber(targets.calories, 0)} ккал</span>
        </div>
        <CalorieBars days={summary.days} target={targets.calories} daysCount={range} />
      </div>

      {weights.length > 1 && (
        <div className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow"><Scale size={14} /> Вес</span>
              <h2>Динамика</h2>
            </div>
            {summary.weightChange !== null && (
              <span className={`trend ${summary.weightChange < 0 ? 'is-down' : 'is-up'}`}>
                {summary.weightChange < 0 ? <TrendingDown size={15} /> : <TrendingUp size={15} />}
                {summary.weightChange > 0 ? '+' : ''}{formatNumber(summary.weightChange, 1)} кг
              </span>
            )}
          </div>
          <WeightChart weights={weights} />
        </div>
      )}

      <div className="panel insights-notes">
        <div className="panel-head">
          <div>
            <span className="eyebrow"><Target size={14} /> Выводы</span>
            <h2>Что видно по данным</h2>
          </div>
          <Droplets size={18} />
        </div>
        <ul>
          <li>
            {summary.daysWithData
              ? `Заполнено ${summary.daysWithData} из ${summary.periodDays} дней периода.`
              : 'Пока нет данных за этот период.'}
          </li>
          <li>
            {summary.daysOnTarget > 0
              ? `В пределах ±10% нормы: ${summary.daysOnTarget} дн. Перебор: ${summary.daysOver}, недобор: ${summary.daysUnder}.`
              : 'Дней в пределах нормы пока нет.'}
          </li>
          <li>
            {summary.waterAverage > 0
              ? `Вода: в среднем ${formatNumber(summary.waterAverage, 0)} мл в день.`
              : 'Вода пока не записывается.'}
          </li>
          {summary.bestDay && (
            <li>Ближе всего к норме: {summary.bestDay.date} — {formatNumber(summary.bestDay.kcal, 0)} ккал.</li>
          )}
        </ul>
      </div>
    </section>
  )
}
