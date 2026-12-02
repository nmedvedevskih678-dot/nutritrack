import { useState } from 'react'
import { Download, FileText, Printer, Share2 } from 'lucide-react'
import DateNav from '../components/DateNav'
import type { Entry, Profile, Targets } from '../lib/types'
import { MEAL_LABELS, MEAL_ORDER, totalsFor } from '../lib/nutrition'
import { formatNumber } from '../lib/format'
import { downloadBlob } from '../lib/download'

interface ReportPageProps {
  date: string
  onChangeDate: (date: string) => void
  onOpenCalendar: () => void
  entries: Entry[]
  profile: Profile
  targets: Targets
  onToast: (message: string) => void
}

export default function ReportPage({ date, onChangeDate, onOpenCalendar, entries, profile, targets, onToast }: ReportPageProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const totals = totalsFor(entries)
  const percent = targets.calories > 0 ? Math.round((totals.kcal / targets.calories) * 100) : 0

  const makePdf = async () => {
    setBusy(true)
    setError('')
    try {
      const { buildDailyPdf } = await import('../lib/pdf')
      return await buildDailyPdf({ date, entries, profile, targets, totals })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сформировать PDF')
      return null
    } finally {
      setBusy(false)
    }
  }

  const download = async () => {
    const blob = await makePdf()
    if (!blob) return
    const { pdfFileName } = await import('../lib/pdf')
    downloadBlob(blob, pdfFileName(date))
    onToast('PDF сохранён')
  }

  const share = async () => {
    const blob = await makePdf()
    if (!blob) return
    const { pdfFileName, sharePdf } = await import('../lib/pdf')
    const result = await sharePdf(blob, pdfFileName(date))
    onToast(result === 'shared' ? 'PDF отправлен через «Поделиться»' : 'PDF открыт — сохраните или распечатайте')
  }

  const print = async () => {
    const blob = await makePdf()
    if (!blob) return
    const { pdfFileName } = await import('../lib/pdf')
    const url = URL.createObjectURL(blob)
    const opened = window.open(url, '_blank')
    if (!opened) downloadBlob(blob, pdfFileName(date))
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  return (
    <div className="page report-page">
      <DateNav date={date} onChange={onChangeDate} onOpenCalendar={onOpenCalendar} />

      <section className="report-hero">
        <div>
          <span className="eyebrow">
            <FileText size={14} />
            Отчёт
          </span>
          <h1>Дневник в PDF</h1>
          <p>Готовый отчёт для печати: приёмы пищи, порции, калории и БЖУ. Файл создаётся на устройстве.</p>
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
        </div>
      </section>

      {error && <p className="form-error">{error}</p>}

      <div className="report-summary">
        <div className="report-stat">
          <span>Калории</span>
          <strong>{formatNumber(totals.kcal, 0)}</strong>
          <small>из {formatNumber(targets.calories, 0)} ккал · {percent}%</small>
        </div>
        <div className="report-stat">
          <span>Белки</span>
          <strong>{formatNumber(totals.protein, 1)} г</strong>
          <small>норма {formatNumber(targets.protein, 0)} г</small>
        </div>
        <div className="report-stat">
          <span>Жиры</span>
          <strong>{formatNumber(totals.fat, 1)} г</strong>
          <small>норма {formatNumber(targets.fat, 0)} г</small>
        </div>
        <div className="report-stat">
          <span>Углеводы</span>
          <strong>{formatNumber(totals.carbs, 1)} г</strong>
          <small>норма {formatNumber(targets.carbs, 0)} г</small>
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

        {MEAL_ORDER.map((meal) => {
          const mealEntries = entries.filter((entry) => entry.meal === meal)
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
                    <th>Г</th>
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
                      <td>{formatNumber(entry.grams, 0)}</td>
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

        {!entries.length && (
          <div className="empty-state compact">
            <FileText size={24} />
            <h2>За этот день пока нет записей</h2>
            <p>Добавьте продукты в дневник, и отчёт сформируется автоматически.</p>
          </div>
        )}

        <footer className="report-sheet-foot">
          <span>NutriTrack · {formatNumber(totals.kcal, 0)} ккал за день</span>
          <span>Оценки калорийности справочные</span>
        </footer>
      </div>
    </div>
  )
}
