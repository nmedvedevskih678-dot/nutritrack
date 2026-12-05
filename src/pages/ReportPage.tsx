import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Download, FileSpreadsheet, FileText, Printer, Share2 } from 'lucide-react'
import DateNav from '../components/DateNav'
import { db } from '../lib/db'
import type { Profile, Targets } from '../lib/types'
import { MEAL_LABELS, MEAL_ORDER, totalsFor } from '../lib/nutrition'
import { formatNumber } from '../lib/format'
import { unitShort } from '../lib/units'
import { downloadBlob } from '../lib/download'
import { csvFileName, entriesToCsv } from '../lib/csv'
import { saveCsvFile } from '../lib/backupFile'
import { addDays, dateKey, formatLongDate, formatShortDate, parseDateKey, startOfWeek } from '../lib/date'

type Period = 'day' | 'week' | 'month' | 'custom'

const PERIODS: { id: Period; label: string }[] = [
  { id: 'day', label: 'День' },
  { id: 'week', label: 'Неделя' },
  { id: 'month', label: 'Месяц' },
  { id: 'custom', label: 'Период' },
]

const DAY_MS = 86_400_000

function monthName(date: Date): string {
  const name = date.toLocaleDateString('ru-RU', { month: 'long' })
  return name.charAt(0).toUpperCase() + name.slice(1)
}

function daysBetween(start: string, end: string): number {
  const first = parseDateKey(start)
  const last = parseDateKey(end)
  return Math.max(1, Math.round((last.getTime() - first.getTime()) / DAY_MS) + 1)
}

function periodLabel(start: string, end: string, period: Period): string {
  if (period === 'day' || start === end) return formatLongDate(start)

  const first = parseDateKey(start)
  const last = parseDateKey(end)

  if (period === 'month') return `${monthName(first)} ${first.getFullYear()}`

  if (first.getFullYear() === last.getFullYear() && first.getMonth() === last.getMonth()) {
    return `${first.getDate()}–${last.getDate()} ${monthName(last).toLowerCase()} ${last.getFullYear()}`
  }

  return `${formatShortDate(start)} – ${formatShortDate(end)} ${last.getFullYear()}`
}

interface ReportPageProps {
  date: string
  onChangeDate: (date: string) => void
  onOpenCalendar: () => void
  profile: Profile
  targets: Targets
  onToast: (message: string) => void
}

export default function ReportPage({ date, onChangeDate, onOpenCalendar, profile, targets, onToast }: ReportPageProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [period, setPeriod] = useState<Period>('day')
  const [customFrom, setCustomFrom] = useState(date)
  const [customTo, setCustomTo] = useState(date)

  const range = useMemo(() => {
    if (period === 'week') {
      const start = startOfWeek(date)
      return { start, end: addDays(start, 6) }
    }

    if (period === 'month') {
      const current = parseDateKey(date)
      return {
        start: dateKey(new Date(current.getFullYear(), current.getMonth(), 1)),
        end: dateKey(new Date(current.getFullYear(), current.getMonth() + 1, 0)),
      }
    }

    if (period === 'custom') {
      return customFrom <= customTo
        ? { start: customFrom, end: customTo }
        : { start: customTo, end: customFrom }
    }

    return { start: date, end: date }
  }, [period, date, customFrom, customTo])

  const periodDays = daysBetween(range.start, range.end)
  const label = periodLabel(range.start, range.end, period)

  const entries =
    useLiveQuery(
      () => db.entries.where('date').between(range.start, range.end, true, true).toArray(),
      [range.start, range.end],
    ) ?? []

  const totals = totalsFor(entries)
  const targetTotal = targets.calories * periodDays
  const percent = targetTotal > 0 ? Math.round((totals.kcal / targetTotal) * 100) : 0
  const average = periodDays > 0 ? totals.kcal / periodDays : 0
  const daysWithData = new Set(entries.map((entry) => entry.date)).size
  const reportDays = [...new Set(entries.map((entry) => entry.date))].sort()

  const makePdf = async () => {
    setBusy(true)
    setError('')
    try {
      const { buildPeriodPdf } = await import('../lib/pdf')
      return await buildPeriodPdf({
        start: range.start,
        end: range.end,
        label,
        days: periodDays,
        entries,
        profile,
        targets,
        totals,
      })
    } catch (err) {
      setError(
        !navigator.onLine
          ? 'Нет сети, а PDF-модуль ещё не сохранён в кэше. Откройте приложение онлайн один раз — после этого PDF будет работать офлайн.'
          : err instanceof Error
            ? err.message
            : 'Не удалось сформировать PDF',
      )
      return null
    } finally {
      setBusy(false)
    }
  }

  const download = async () => {
    const blob = await makePdf()
    if (!blob) return
    const { periodFileName } = await import('../lib/pdf')
    downloadBlob(blob, periodFileName(range.start, range.end))
    onToast('PDF сохранён')
  }

  const share = async () => {
    const blob = await makePdf()
    if (!blob) return
    const { periodFileName, sharePdf } = await import('../lib/pdf')
    const result = await sharePdf(blob, periodFileName(range.start, range.end))
    onToast(result === 'shared' ? 'PDF отправлен через «Поделиться»' : 'PDF открыт — сохраните или распечатайте')
  }

  const print = async () => {
    const blob = await makePdf()
    if (!blob) return
    const { periodFileName } = await import('../lib/pdf')
    const url = URL.createObjectURL(blob)
    const opened = window.open(url, '_blank')
    if (!opened) downloadBlob(blob, periodFileName(range.start, range.end))
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  const exportCsv = async () => {
    const result = await saveCsvFile(entriesToCsv(entries), csvFileName(range.start, range.end))
    onToast(result === 'shared' ? 'CSV отправлен через «Поделиться»' : 'CSV скачан')
  }

  return (
    <div className="page report-page">
      <DateNav date={date} onChange={onChangeDate} onOpenCalendar={onOpenCalendar} />

      <section className="report-filter">
        <div className="segmented report-period" role="group" aria-label="Период отчёта">
          {PERIODS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={period === item.id ? 'active' : ''}
              onClick={() => setPeriod(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        {period === 'custom' && (
          <div className="report-range">
            <label>
              <span>С</span>
              <input
                type="date"
                value={customFrom}
                max={customTo}
                onChange={(event) => setCustomFrom(event.target.value)}
              />
            </label>
            <label>
              <span>По</span>
              <input
                type="date"
                value={customTo}
                min={customFrom}
                onChange={(event) => setCustomTo(event.target.value)}
              />
            </label>
          </div>
        )}

        <p className="report-period-label">
          {label} · {periodDays} дн. · {daysWithData} с записями
        </p>
      </section>

      <section className="report-hero">
        <div>
          <span className="eyebrow">
            <FileText size={14} />
            Отчёт
          </span>
          <h1>Дневник в PDF</h1>
          <p>Готовый отчёт за выбранный период: приёмы пищи, порции, калории и БЖУ. Файл создаётся на устройстве.</p>
        </div>
        <div className="report-actions">
          <button type="button" className="button primary" onClick={() => void share()} disabled={busy}>
            <Share2 size={16} />
            {busy ? 'Готовим…' : 'Поделиться'}
          </button>
          <button type="button" className="button secondary" onClick={() => void download()} disabled={busy}>
            <Download size={16} />
            Скачать PDF
          </button>
          <button type="button" className="button secondary" onClick={() => void print()} disabled={busy}>
            <Printer size={16} />
            Печать
          </button>
          <button type="button" className="button secondary" onClick={() => void exportCsv()} disabled={busy}>
            <FileSpreadsheet size={16} />
            CSV
          </button>
        </div>
      </section>

      {error && <p className="form-error">{error}</p>}

      <div className="report-summary">
        <div className="report-stat">
          <span>Калории</span>
          <strong>{formatNumber(totals.kcal, 0)}</strong>
          <small>цель {formatNumber(targetTotal, 0)} ккал · {percent}%</small>
        </div>
        <div className="report-stat">
          <span>Белки</span>
          <strong>{formatNumber(totals.protein, 1)} г</strong>
          <small>цель {formatNumber(targets.protein * periodDays, 0)} г</small>
        </div>
        <div className="report-stat">
          <span>Жиры</span>
          <strong>{formatNumber(totals.fat, 1)} г</strong>
          <small>цель {formatNumber(targets.fat * periodDays, 0)} г</small>
        </div>
        <div className="report-stat">
          <span>Углеводы</span>
          <strong>{formatNumber(totals.carbs, 1)} г</strong>
          <small>цель {formatNumber(targets.carbs * periodDays, 0)} г</small>
        </div>
      </div>

      <div className="report-sheet">
        <header className="report-sheet-head">
          <div>
            <span className="eyebrow">Предпросмотр</span>
            <h2>Дневник питания</h2>
          </div>
          <span className="report-brand">NutriTrack</span>
        </header>

        <p className="report-period-sub">
          {label} · {periodDays} дн. · в среднем {formatNumber(average, 0)} ккал/день
        </p>

        {reportDays.map((day) => {
          const dayEntries = entries.filter((entry) => entry.date === day)
          const dayTotals = totalsFor(dayEntries)
          return (
            <div className="report-day" key={day}>
              <div className="report-day-head">
                <h3>{formatLongDate(day)}</h3>
                <span>{formatNumber(dayTotals.kcal, 0)} ккал</span>
              </div>

              {MEAL_ORDER.map((meal) => {
                const mealEntries = dayEntries.filter((entry) => entry.meal === meal)
                if (!mealEntries.length) return null
                const mealTotals = totalsFor(mealEntries)
                return (
                  <div className="report-meal" key={meal}>
                    <div className="report-meal-head">
                      <h3>{MEAL_LABELS[meal]}</h3>
                      <span>{formatNumber(mealTotals.kcal, 0)} ккал</span>
                    </div>
                    <table>
                      <thead>
                        <tr>
                          <th>Продукт</th>
                          <th>Кол-во</th>
                          <th>Ккал</th>
                          <th>Б</th>
                          <th>Ж</th>
                          <th>У</th>
                        </tr>
                      </thead>
                      <tbody>
                        {mealEntries.map((entry) => (
                          <tr key={entry.id}>
                            <td>{entry.foodName}</td>
                            <td>{formatNumber(entry.grams, 0)} {unitShort(entry.unit)}</td>
                            <td>{formatNumber(entry.kcal, 0)}</td>
                            <td>{formatNumber(entry.protein, 1)}</td>
                            <td>{formatNumber(entry.fat, 1)}</td>
                            <td>{formatNumber(entry.carbs, 1)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              })}
            </div>
          )
        })}

        {!entries.length && (
          <div className="empty-state compact">
            <FileText size={24} />
            <h2>За этот период пока нет записей</h2>
            <p>Добавьте продукты в дневник, и отчёт сформируется автоматически.</p>
          </div>
        )}

        <footer className="report-sheet-foot">
          <span>NutriTrack · {formatNumber(totals.kcal, 0)} ккал за период</span>
          <span>Оценки калорийности справочные</span>
        </footer>
      </div>
    </div>
  )
}
