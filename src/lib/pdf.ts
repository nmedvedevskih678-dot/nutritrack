import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import fontUrl from '../assets/NotoSans-Regular.ttf?url'
import type { Entry, Meal, Profile, Targets, Totals } from './types'
import { MEAL_LABELS, MEAL_ORDER, totalsFor } from './nutrition'
import { formatLongDate } from './date'
import { formatNumber } from './format'
import { unitShort } from './units'
import { downloadBlob } from './download'

let fontBase64: string | null = null

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  const chunk = 0x8000
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk))
  }
  return btoa(binary)
}

async function loadFont(): Promise<string> {
  if (fontBase64) return fontBase64
  const response = await fetch(fontUrl)
  if (!response.ok) throw new Error('Не удалось загрузить шрифт для PDF')
  fontBase64 = arrayBufferToBase64(await response.arrayBuffer())
  return fontBase64
}

function entriesForMeal(entries: Entry[], meal: Meal): Entry[] {
  return entries.filter((entry) => entry.meal === meal)
}

function amountTotals(entries: Entry[]): string {
  const grams = entries.filter((entry) => entry.unit !== 'ml').reduce((sum, entry) => sum + entry.grams, 0)
  const milliliters = entries.filter((entry) => entry.unit === 'ml').reduce((sum, entry) => sum + entry.grams, 0)
  return [
    grams > 0 ? `${formatNumber(grams, 1)} г` : '',
    milliliters > 0 ? `${formatNumber(milliliters, 1)} мл` : '',
  ].filter(Boolean).join(' + ') || '—'
}

export interface PdfInput {
  date: string
  entries: Entry[]
  profile: Profile
  targets: Targets
  totals?: Totals
}

export async function buildDailyPdf({ date, entries, profile, targets, totals }: PdfInput): Promise<Blob> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  const font = await loadFont()
  doc.addFileToVFS('NotoSans-Regular.ttf', font)
  doc.addFont('NotoSans-Regular.ttf', 'Noto', 'normal')
  doc.setFont('Noto')

  const pageWidth = doc.internal.pageSize.getWidth()
  const margin = 14
  const contentWidth = pageWidth - margin * 2
  const total = totals ?? totalsFor(entries)

  doc.setFillColor(18, 30, 25)
  doc.roundedRect(margin, 12, contentWidth, 30, 3, 3, 'F')
  doc.setTextColor(245, 247, 245)
  doc.setFontSize(18)
  doc.text('Дневник питания', margin + 6, 23)
  doc.setFontSize(10)
  doc.setTextColor(180, 205, 190)
  doc.text(formatLongDate(date), margin + 6, 31)
  doc.text('NutriTrack', pageWidth - margin - 6, 23, { align: 'right' })
  doc.setFontSize(8)
  doc.text('Данные продуктов: Open Food Facts', pageWidth - margin - 6, 31, { align: 'right' })

  doc.setTextColor(35, 40, 38)
  doc.setFontSize(9)
  const profileLine = [
    `Норма: ${formatNumber(targets.calories, 0)} ккал`,
    `Б: ${formatNumber(targets.protein, 0)} г`,
    `Ж: ${formatNumber(targets.fat, 0)} г`,
    `У: ${formatNumber(targets.carbs, 0)} г`,
    `Вес: ${formatNumber(profile.weightKg, 1)} кг`,
  ].join('  ·  ')
  doc.text(profileLine, margin, 50)

  let cursorY = 56
  const filledMeals = MEAL_ORDER.filter((meal) => entriesForMeal(entries, meal).length > 0)

  for (const meal of filledMeals) {
    const mealEntries = entriesForMeal(entries, meal)
    doc.setFontSize(12)
    doc.setTextColor(28, 33, 31)
    doc.text(MEAL_LABELS[meal], margin, cursorY)
    const mealTotals = totalsFor(mealEntries)
    doc.setFontSize(9)
    doc.setTextColor(90, 100, 96)
    doc.text(`${formatNumber(mealTotals.kcal, 0)} ккал`, pageWidth - margin, cursorY, { align: 'right' })
    cursorY += 3

    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin },
      head: [['Продукт', 'Кол-во', 'Ккал', 'Б, г', 'Ж, г', 'У, г']],
      body: mealEntries.map((entry) => [
        entry.foodName,
        `${formatNumber(entry.grams, 1)} ${unitShort(entry.unit)}`,
        formatNumber(entry.kcal, 0),
        formatNumber(entry.protein, 1),
        formatNumber(entry.fat, 1),
        formatNumber(entry.carbs, 1),
      ]),
      foot: [[
        'Итого',
        amountTotals(mealEntries),
        formatNumber(mealTotals.kcal, 0),
        formatNumber(mealTotals.protein, 1),
        formatNumber(mealTotals.fat, 1),
        formatNumber(mealTotals.carbs, 1),
      ]],
      styles: { font: 'Noto', fontSize: 8.5, cellPadding: 2, textColor: [38, 44, 41], overflow: 'linebreak' },
      headStyles: { font: 'Noto', fillColor: [231, 240, 234], textColor: [38, 60, 48], fontStyle: 'normal' },
      footStyles: { font: 'Noto', fillColor: [244, 247, 245], textColor: [38, 60, 48], fontStyle: 'normal' },
      alternateRowStyles: { fillColor: [250, 252, 250] },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right' },
      },
      didDrawPage: () => {
        const pageHeight = doc.internal.pageSize.getHeight()
        doc.setFont('Noto')
        doc.setFontSize(7.5)
        doc.setTextColor(120, 130, 125)
        doc.text(
          'NutriTrack · оценки калорийности являются справочными',
          margin,
          pageHeight - 8,
        )
        doc.text(
          `Стр. ${doc.getNumberOfPages()}`,
          pageWidth - margin,
          pageHeight - 8,
          { align: 'right' },
        )
      },
    })
    cursorY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY) + 8
  }

  if (!filledMeals.length) {
    doc.setFontSize(10)
    doc.setTextColor(110, 120, 115)
    doc.text('За этот день записей ещё нет.', margin, cursorY + 4)
  }

  if (cursorY > 238) {
    doc.addPage()
    cursorY = 20
  }

  const summaryY = Math.max(cursorY + 2, 232)
  doc.setDrawColor(214, 225, 218)
  doc.setFillColor(246, 250, 247)
  doc.roundedRect(margin, summaryY, contentWidth, 36, 2, 2, 'FD')
  doc.setFontSize(10)
  doc.setTextColor(35, 45, 40)
  doc.text('Итог за день', margin + 5, summaryY + 8)
  doc.setFontSize(16)
  doc.text(`${formatNumber(total.kcal, 0)} ккал`, margin + 5, summaryY + 18)
  doc.setFontSize(8.5)
  doc.setTextColor(85, 97, 90)
  doc.text(
    `Белки ${formatNumber(total.protein, 1)} г · Жиры ${formatNumber(total.fat, 1)} г · Углеводы ${formatNumber(total.carbs, 1)} г`,
    margin + 5,
    summaryY + 26,
  )
  doc.text(
    `Норма ${formatNumber(targets.calories, 0)} ккал · Остаток ${formatNumber(targets.calories - total.kcal, 0)} ккал`,
    margin + 5,
    summaryY + 32,
  )

  return doc.output('blob')
}

export interface PdfPeriodInput {
  start: string
  end: string
  label: string
  days: number
  entries: Entry[]
  profile: Profile
  targets: Targets
  totals?: Totals
}

export async function buildPeriodPdf({ label, days, entries, profile, targets, totals }: PdfPeriodInput): Promise<Blob> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  const font = await loadFont()
  doc.addFileToVFS('NotoSans-Regular.ttf', font)
  doc.addFont('NotoSans-Regular.ttf', 'Noto', 'normal')
  doc.setFont('Noto')

  const pageWidth = doc.internal.pageSize.getWidth()
  const margin = 14
  const contentWidth = pageWidth - margin * 2
  const total = totals ?? totalsFor(entries)
  const periodDays = Math.max(days, 1)
  const targetTotal = targets.calories * periodDays
  const average = total.kcal / periodDays

  doc.setFillColor(18, 30, 25)
  doc.roundedRect(margin, 12, contentWidth, 30, 3, 3, 'F')
  doc.setTextColor(245, 247, 245)
  doc.setFontSize(18)
  doc.text('Дневник питания', margin + 6, 23)
  doc.setFontSize(10)
  doc.setTextColor(180, 205, 190)
  doc.text(`${label} · ${periodDays} дн.`, margin + 6, 31)
  doc.text('NutriTrack', pageWidth - margin - 6, 23, { align: 'right' })
  doc.setFontSize(8)
  doc.text('Данные продуктов: Open Food Facts', pageWidth - margin - 6, 31, { align: 'right' })

  doc.setTextColor(35, 40, 38)
  doc.setFontSize(9)
  const profileLine = [
    `Норма: ${formatNumber(targets.calories, 0)} ккал/день`,
    `Б: ${formatNumber(targets.protein, 0)} г`,
    `Ж: ${formatNumber(targets.fat, 0)} г`,
    `У: ${formatNumber(targets.carbs, 0)} г`,
    `Вес: ${formatNumber(profile.weightKg, 1)} кг`,
  ].join('  ·  ')
  doc.text(profileLine, margin, 50)

  const byDay = new Map<string, Entry[]>()
  for (const entry of entries) {
    const list = byDay.get(entry.date) ?? []
    list.push(entry)
    byDay.set(entry.date, list)
  }
  const dayKeys = [...byDay.keys()].sort()

  let cursorY = 58
  for (const day of dayKeys) {
    if (cursorY > 242) {
      doc.addPage()
      cursorY = 20
    }
    const dayEntries = byDay.get(day) ?? []
    const dayTotals = totalsFor(dayEntries)
    doc.setFontSize(11.5)
    doc.setTextColor(28, 33, 31)
    doc.text(formatLongDate(day), margin, cursorY)
    doc.setFontSize(9)
    doc.setTextColor(90, 100, 96)
    doc.text(`${formatNumber(dayTotals.kcal, 0)} ккал`, pageWidth - margin, cursorY, { align: 'right' })
    cursorY += 4

    for (const meal of MEAL_ORDER) {
      const mealEntries = entriesForMeal(dayEntries, meal)
      if (!mealEntries.length) continue
      if (cursorY > 250) {
        doc.addPage()
        cursorY = 20
      }
      const mealTotals = totalsFor(mealEntries)
      doc.setFontSize(9.5)
      doc.setTextColor(28, 33, 31)
      doc.text(MEAL_LABELS[meal], margin, cursorY)
      doc.setFontSize(8.5)
      doc.setTextColor(90, 100, 96)
      doc.text(`${formatNumber(mealTotals.kcal, 0)} ккал`, pageWidth - margin, cursorY, { align: 'right' })
      cursorY += 2.5

      autoTable(doc, {
        startY: cursorY,
        margin: { left: margin, right: margin },
        head: [['Продукт', 'Кол-во', 'Ккал', 'Б, г', 'Ж, г', 'У, г']],
        body: mealEntries.map((entry) => [
          entry.foodName,
          `${formatNumber(entry.grams, 1)} ${unitShort(entry.unit)}`,
          formatNumber(entry.kcal, 0),
          formatNumber(entry.protein, 1),
          formatNumber(entry.fat, 1),
          formatNumber(entry.carbs, 1),
        ]),
        foot: [[
          'Итого',
          amountTotals(mealEntries),
          formatNumber(mealTotals.kcal, 0),
          formatNumber(mealTotals.protein, 1),
          formatNumber(mealTotals.fat, 1),
          formatNumber(mealTotals.carbs, 1),
        ]],
        styles: { font: 'Noto', fontSize: 8, cellPadding: 1.8, textColor: [38, 44, 41], overflow: 'linebreak' },
        headStyles: { font: 'Noto', fillColor: [231, 240, 234], textColor: [38, 60, 48], fontStyle: 'normal' },
        footStyles: { font: 'Noto', fillColor: [244, 247, 245], textColor: [38, 60, 48], fontStyle: 'normal' },
        alternateRowStyles: { fillColor: [250, 252, 250] },
        columnStyles: {
          1: { halign: 'right' },
          2: { halign: 'right' },
          3: { halign: 'right' },
          4: { halign: 'right' },
          5: { halign: 'right' },
        },
        didDrawPage: () => {
          const pageHeight = doc.internal.pageSize.getHeight()
          doc.setFont('Noto')
          doc.setFontSize(7.5)
          doc.setTextColor(120, 130, 125)
          doc.text('NutriTrack · оценки калорийности являются справочными', margin, pageHeight - 8)
          doc.text(`Стр. ${doc.getNumberOfPages()}`, pageWidth - margin, pageHeight - 8, { align: 'right' })
        },
      })
      cursorY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY) + 5
    }
    cursorY += 3
  }

  if (!dayKeys.length) {
    doc.setFontSize(10)
    doc.setTextColor(110, 120, 115)
    doc.text('За этот период записей ещё нет.', margin, cursorY + 4)
  }

  if (cursorY > 236) {
    doc.addPage()
    cursorY = 20
  }

  const summaryY = cursorY + 4
  doc.setDrawColor(214, 225, 218)
  doc.setFillColor(246, 250, 247)
  doc.roundedRect(margin, summaryY, contentWidth, 46, 2, 2, 'FD')
  doc.setFontSize(10)
  doc.setTextColor(35, 45, 40)
  doc.text('Итог за период', margin + 5, summaryY + 8)
  doc.setFontSize(16)
  doc.text(`${formatNumber(total.kcal, 0)} ккал`, margin + 5, summaryY + 18)
  doc.setFontSize(8.5)
  doc.setTextColor(85, 97, 90)
  doc.text(
    `Белки ${formatNumber(total.protein, 1)} г · Жиры ${formatNumber(total.fat, 1)} г · Углеводы ${formatNumber(total.carbs, 1)} г`,
    margin + 5,
    summaryY + 27,
  )
  doc.text(
    `Среднее ${formatNumber(average, 0)} ккал/день · Норма за период ${formatNumber(targetTotal, 0)} ккал`,
    margin + 5,
    summaryY + 34,
  )
  doc.text(
    `Остаток ${formatNumber(targetTotal - total.kcal, 0)} ккал · ${periodDays} дн.`,
    margin + 5,
    summaryY + 41,
  )

  return doc.output('blob')
}

export function pdfFileName(date: string): string {
  return `nutritrack-${date}.pdf`
}

export function periodFileName(start: string, end: string): string {
  return `nutritrack-${start}_${end}.pdf`
}

export async function sharePdf(blob: Blob, filename: string): Promise<'shared' | 'opened' | 'downloaded'> {
  const file = new File([blob], filename, { type: 'application/pdf' })
  if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Дневник питания', text: 'Отчёт NutriTrack' })
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'shared'
    }
  }
  const url = URL.createObjectURL(blob)
  const opened = window.open(url, '_blank')
  if (opened) {
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    return 'opened'
  }
  downloadBlob(blob, filename)
  return 'downloaded'
}
