import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Check, Gauge, Plus, ScanBarcode, Search, Sparkles } from 'lucide-react'
import Modal from './Modal'
import BarcodeScanner from './BarcodeScanner'
import { useFoodSearch } from '../hooks/useFoodSearch'
import { addCustomFood, createId, db, getFoodByBarcode } from '../lib/db'
import { lookupBarcode } from '../lib/foodApi'
import { STARTER_FOODS } from '../data/starterFoods'
import { MEAL_LABELS, nutritionForGrams } from '../lib/nutrition'
import { formatNumber, parseDecimal } from '../lib/format'
import { amountLabel, displayQuantity, inferFoodUnit, per100Label, quantityToGrams, unitLabel } from '../lib/units'
import type { Food, Meal } from '../lib/types'

type Tab = 'search' | 'barcode' | 'custom' | 'quick'

interface AddFoodModalProps {
  open: boolean
  meal: Meal
  initialFood?: Food | null
  initialTab?: Tab
  onClose: () => void
  onAdd: (food: Food, grams: number, time?: string) => Promise<void>
}

const SOURCE_LABEL = {
  starter: 'База',
  off: 'Open Food Facts',
  custom: 'Мой продукт',
  pack: 'Магазин',
}

const MEAL_DEFAULT_TIME: Record<Meal, string> = {
  breakfast: '08:00',
  lunch: '13:00',
  dinner: '19:00',
  snack: '16:00',
}

function nowHHmm() {
  const date = new Date()
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

function FieldError({ children }: { children: ReactNode }) {
  return <p className="form-error">{children}</p>
}

export default function AddFoodModal({
  open,
  meal,
  initialFood,
  initialTab = 'search',
  onClose,
  onAdd,
}: AddFoodModalProps) {
  const [tab, setTab] = useState<Tab>(initialTab)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Food | null>(null)
  const [grams, setGrams] = useState('100')
  const [timeMode, setTimeMode] = useState<'now' | 'custom'>('now')
  const [time, setTime] = useState('')
  const [timeOpen, setTimeOpen] = useState(false)
  const [timePopoverPos, setTimePopoverPos] = useState<{ top: number; left: number; width: number } | null>(null)
  const timeTriggerRef = useRef<HTMLButtonElement>(null)
  const [adding, setAdding] = useState(false)
  const [barcode, setBarcode] = useState('')
  const [barcodeBusy, setBarcodeBusy] = useState(false)
  const [barcodeError, setBarcodeError] = useState('')
  const [scannerOpen, setScannerOpen] = useState(false)
  const [customError, setCustomError] = useState('')
  const [custom, setCustom] = useState({
    name: '',
    brand: '',
    barcode: '',
    kcal: '',
    protein: '',
    fat: '',
    carbs: '',
    fiber: '',
    sugar: '',
    sodium: '',
    serving: '',
  })
  const [quick, setQuick] = useState({
    name: 'Быстрый ввод',
    grams: '100',
    kcal: '',
    protein: '',
    fat: '',
    carbs: '',
  })
  const [quickError, setQuickError] = useState('')

  const customFoods = useLiveQuery(() => db.foods.filter((food) => food.isCustom).toArray(), [])
  const favoriteFoods = useLiveQuery(
    () => db.foods.filter((food) => Boolean(food.isFavorite)).limit(8).toArray(),
    [],
  )
  const recentFoods = useLiveQuery(
    () =>
      db.foods
        .filter((food) => Boolean(food.lastUsedAt))
        .toArray()
        .then((foods) => foods.sort((a, b) => (b.lastUsedAt ?? '').localeCompare(a.lastUsedAt ?? '')).slice(0, 8)),
    [],
  )
  const { results, loading, error, online } = useFoodSearch(query, open && tab === 'search')

  const quickFoods = useMemo(() => {
    const customList = [...(customFoods ?? [])]
    const basics = STARTER_FOODS.filter((food) =>
      ['starter-001', 'starter-005', 'starter-014', 'starter-021', 'starter-031', 'starter-040'].includes(food.id),
    )
    const seen = new Set<string>()
    return [...(favoriteFoods ?? []), ...(recentFoods ?? []), ...customList, ...basics].filter((food) => {
      if (seen.has(food.id)) return false
      seen.add(food.id)
      return true
    })
  }, [customFoods, favoriteFoods, recentFoods])

  useEffect(() => {
    if (!open) return
    setTab(initialFood ? 'search' : initialTab)
    setQuery('')
    setAdding(false)
    setBarcode('')
    setBarcodeError('')
    setScannerOpen(false)
    setCustomError('')
    setCustom({
      name: '',
      brand: '',
      barcode: '',
      kcal: '',
      protein: '',
      fat: '',
      carbs: '',
      fiber: '',
      sugar: '',
      sodium: '',
      serving: '',
    })
    setQuick({ name: 'Быстрый ввод', grams: '100', kcal: '', protein: '', fat: '', carbs: '' })
    setQuickError('')
    setTimeMode('now')
    setTime(MEAL_DEFAULT_TIME[meal] ?? nowHHmm())
    setTimeOpen(false)
    if (initialFood) {
      setSelected(initialFood)
      setGrams(String(initialFood.servingGrams ?? 100))
    } else {
      setSelected(null)
      setGrams('100')
    }
  }, [open, initialFood, initialTab, meal])

  const gramsNumber = parseDecimal(grams)
  const preview = selected && gramsNumber > 0 ? nutritionForGrams(selected, gramsNumber) : null
  const selectedUnit = selected ? (selected.unit ?? inferFoodUnit(selected.name, selected.category)) : 'g'
  const customUnit = inferFoodUnit(custom.name)
  const quickUnit = inferFoodUnit(quick.name)
  const visibleFoods = query.trim() ? results : quickFoods

  const chooseFood = (food: Food) => {
    setSelected(food)
    setGrams(String(food.servingGrams ?? 100))
  }

  const addSelected = async () => {
    if (!selected || !Number.isFinite(gramsNumber) || gramsNumber <= 0 || adding) return
    setAdding(true)
    try {
      await onAdd(selected, gramsNumber, timeMode === 'custom' ? time || undefined : nowHHmm())
      onClose()
    } finally {
      setAdding(false)
    }
  }

  const addQuick = async () => {
    const grams = parseDecimal(quick.grams)
    const kcal = parseDecimal(quick.kcal)
    if (!Number.isFinite(grams) || grams <= 0) {
      setQuickError('Укажите вес порции.')
      return
    }
    if (!Number.isFinite(kcal) || kcal < 0) {
      setQuickError('Укажите калории.')
      return
    }
    const factor = 100 / grams
    const protein = Math.max(0, parseDecimal(quick.protein) || 0)
    const fat = Math.max(0, parseDecimal(quick.fat) || 0)
    const carbs = Math.max(0, parseDecimal(quick.carbs) || 0)
    const food: Food = {
      id: `quick-${createId()}`,
      name: quick.name.trim() || 'Быстрый ввод',
      source: 'custom',
      kcal100: Math.round(kcal * factor * 10) / 10,
      protein100: Math.round(protein * factor * 10) / 10,
      fat100: Math.round(fat * factor * 10) / 10,
      carbs100: Math.round(carbs * factor * 10) / 10,
      servingGrams: grams,
      servingLabel: 'порция',
      unit: inferFoodUnit(quick.name),
      isCustom: false,
      cachedAt: new Date().toISOString(),
    }
    setQuickError('')
    await onAdd(food, grams, timeMode === 'custom' ? time || undefined : nowHHmm())
    onClose()
  }

  const runBarcodeLookup = async (codeValue: string) => {
    const code = codeValue.replace(/\D/g, '')
    if (code.length < 6) {
      setBarcodeError('Введите не менее 6 цифр штрихкода.')
      return
    }
    setBarcodeBusy(true)
    setBarcodeError('')
    try {
      let food: Food | null = (await getFoodByBarcode(code)) ?? null
      if (!food) {
        if (!navigator.onLine) {
          setBarcodeError('Нет интернета, а этого штрихкода ещё нет в локальном кэше.')
          return
        }
        food = await lookupBarcode(code)
      }
      if (!food) {
        setBarcodeError('Продукт не найден в Open Food Facts. Можно создать свой продукт.')
        return
      }
      setSelected(food)
      setGrams(String(food.servingGrams ?? 100))
      setTab('search')
      setQuery(food.name)
    } catch (err) {
      setBarcodeError(err instanceof Error ? err.message : 'Не удалось найти штрихкод.')
    } finally {
      setBarcodeBusy(false)
    }
  }

  const saveCustom = async () => {
    const kcal = parseDecimal(custom.kcal)
    const name = custom.name.trim()
    if (!name) {
      setCustomError('Укажите название продукта.')
      return
    }
    if (!Number.isFinite(kcal) || kcal <= 0) {
      setCustomError('Укажите калорийность на 100 г.')
      return
    }
    const protein = parseDecimal(custom.protein)
    const fat = parseDecimal(custom.fat)
    const carbs = parseDecimal(custom.carbs)
    const fiber = parseDecimal(custom.fiber)
    const sugar = parseDecimal(custom.sugar)
    const sodium = parseDecimal(custom.sodium)
    const serving = parseDecimal(custom.serving)
    const barcodeValue = custom.barcode.replace(/\D/g, '')
    const food: Food = {
      id: `custom-${createId()}`,
      name,
      brand: custom.brand.trim() || undefined,
      barcode: barcodeValue || undefined,
      source: 'custom',
      sourceId: barcodeValue || undefined,
      kcal100: Math.round(kcal * 10) / 10,
      protein100: Number.isFinite(protein) ? Math.round(protein * 10) / 10 : 0,
      fat100: Number.isFinite(fat) ? Math.round(fat * 10) / 10 : 0,
      carbs100: Number.isFinite(carbs) ? Math.round(carbs * 10) / 10 : 0,
      fiber100: Number.isFinite(fiber) ? Math.round(fiber * 10) / 10 : undefined,
      sugar100: Number.isFinite(sugar) ? Math.round(sugar * 10) / 10 : undefined,
      sodium100: Number.isFinite(sodium) ? Math.round(sodium * 10) / 10 : undefined,
      servingGrams: Number.isFinite(serving) && serving > 0 ? serving : undefined,
      unit: inferFoodUnit(name),
      isCustom: true,
      cachedAt: new Date().toISOString(),
    }
    setCustomError('')
    await addCustomFood(food)
    setSelected(food)
    setGrams(String(food.servingGrams ?? 100))
    setCustom({
      name: '',
      brand: '',
      barcode: '',
      kcal: '',
      protein: '',
      fat: '',
      carbs: '',
      fiber: '',
      sugar: '',
      sodium: '',
      serving: '',
    })
    setTab('search')
    setQuery(food.name)
  }

  return (
    <>
      <Modal
        open={open}
        title={`Добавить в «${MEAL_LABELS[meal]}»`}
        subtitle="Найдите продукт, отсканируйте штрихкод или создайте свой"
        onClose={onClose}
        size="lg"
        className="food-modal"
      >
        {selected ? (
          <div className="food-selected">
            <button type="button" className="back-link" onClick={() => setSelected(null)}>
              <ArrowLeft size={15} />
              Выбрать другой продукт
            </button>
            <div className="selected-card">
              <div className="selected-copy">
                <span className="eyebrow">Выбранный продукт</span>
                <h3>{selected.name}</h3>
                {selected.brand && <p>{selected.brand}</p>}
                <span className="source-badge">{SOURCE_LABEL[selected.source]}</span>
              </div>
              <div className="selected-grams">
                <label className="field">
                  <span className="field-label">{amountLabel(selectedUnit)}</span>
                  <input
                    type="number"
                    min="1"
                    max="5000"
                    step="1"
                    value={
                      selected?.unit === 'piece'
                        ? displayQuantity(gramsNumber, selected.unit, selected.pieceGrams)
                        : grams
                    }
                    autoFocus
                    onChange={(event) =>
                      setGrams(
                        String(
                          quantityToGrams(
                            parseDecimal(event.target.value),
                            selectedUnit,
                            selected?.pieceGrams,
                          ),
                        ),
                      )
                    }
                  />
                  {selected?.unit === 'piece' && selected.pieceGrams ? (
                    <small className="field-hint">1 шт ≈ {selected.pieceGrams} г</small>
                  ) : null}
                </label>
                <div className="selected-nutrition">
                  <strong>{preview ? formatNumber(preview.kcal, 0) : '—'} ккал</strong>
                  <span>
                    Б {preview ? formatNumber(preview.protein, 1) : '—'} · Ж{' '}
                    {preview ? formatNumber(preview.fat, 1) : '—'} · У{' '}
                    {preview ? formatNumber(preview.carbs, 1) : '—'}
                  </span>
                </div>
              </div>
            </div>
            <div className="per-100">
              {per100Label(selectedUnit)}: {formatNumber(selected.kcal100, 1)} ккал · Б {formatNumber(selected.protein100, 1)} г · Ж{' '}
              {formatNumber(selected.fat100, 1)} г · У {formatNumber(selected.carbs100, 1)} г
            </div>
            <div className="meal-time">
              <div className="meal-time-head">
                <span className="field-label">Когда</span>
                <div className="segmented segmented--compact" role="group" aria-label="Время приёма пищи">
                  <button
                    type="button"
                    className={timeMode === 'now' ? 'active' : ''}
                    onClick={() => setTimeMode('now')}
                  >
                    Сейчас
                  </button>
                  <button
                    type="button"
                    className={timeMode === 'custom' ? 'active' : ''}
                    onClick={() => {
                      setTimeMode('custom')
                      if (!time) setTime(MEAL_DEFAULT_TIME[meal] ?? nowHHmm())
                    }}
                  >
                    Указать
                  </button>
                </div>
              </div>
              {timeMode === 'custom' ? (
                <div className="meal-time-row">
                  <div className="time-field">
                    <button
                      type="button"
                      ref={timeTriggerRef}
                      className="time-trigger"
                      onClick={() => {
                        if (timeOpen) {
                          setTimeOpen(false)
                          return
                        }
                        const trigger = timeTriggerRef.current
                        if (!trigger) return
                        const rect = trigger.getBoundingClientRect()
                        const width = Math.min(Math.max(rect.width, 260), window.innerWidth - 24)
                        const left = Math.min(Math.max(12, rect.left), window.innerWidth - width - 12)
                        const estimated = 280
                        const top = window.innerHeight - rect.bottom < estimated + 12
                          ? Math.max(12, rect.top - estimated - 8)
                          : rect.bottom + 8
                        setTimePopoverPos({ top, left, width })
                        setTimeOpen(true)
                      }}
                      aria-haspopup="dialog"
                      aria-expanded={timeOpen}
                      aria-label={time ? `Время приёма пищи ${time}` : 'Выбрать время приёма пищи'}
                    >
                      <span className={time ? 'time-trigger-value' : 'time-trigger-value is-empty'}>
                        {time || 'Без времени'}
                      </span>
                    </button>
                    {timeOpen && timePopoverPos && createPortal(
                      <div
                        className="time-popover time-popover--fixed"
                        role="dialog"
                        aria-label="Выбор времени"
                        style={{ top: timePopoverPos.top, left: timePopoverPos.left, width: timePopoverPos.width }}
                      >
                        <div className="time-cols">
                          <div className="time-col">
                            <span className="time-col-label">Часы</span>
                            <div className="time-options">
                              {Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')).map((hour) => (
                                <button
                                  type="button"
                                  key={hour}
                                  className={hour === time.slice(0, 2) ? 'selected' : ''}
                                  onClick={() => setTime(`${hour}:${time.slice(3, 5) || '00'}`)}
                                >
                                  {hour}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div className="time-col">
                            <span className="time-col-label">Минуты</span>
                            <div className="time-options">
                              {Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0')).map((minute) => (
                                <button
                                  type="button"
                                  key={minute}
                                  className={minute === time.slice(3, 5) ? 'selected' : ''}
                                  onClick={() => {
                                    setTime(`${time.slice(0, 2) || '12'}:${minute}`)
                                    setTimeOpen(false)
                                  }}
                                >
                                  {minute}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                        <button type="button" className="time-popover-done" onClick={() => setTimeOpen(false)}>
                          Готово
                        </button>
                      </div>,
                      document.body,
                    )}
                  </div>
                  <button
                    type="button"
                    className="time-clear"
                    onClick={() => {
                      setTime('')
                      setTimeOpen(false)
                    }}
                  >
                    Без времени
                  </button>
                </div>
              ) : (
                <p className="meal-time-hint">Запишется текущее время — {nowHHmm()}</p>
              )}
            </div>
            <button
              type="button"
              className="button primary full-width"
              onClick={() => void addSelected()}
              disabled={adding || !preview}
            >
              <Check size={17} />
              {adding ? 'Добавляем…' : 'Добавить в дневник'}
            </button>
          </div>
        ) : (
          <>
            <div className="modal-tabs">
              <button type="button" className={tab === 'search' ? 'active' : ''} onClick={() => setTab('search')}>
                <Search size={16} />
                Поиск
              </button>
              <button type="button" className={tab === 'barcode' ? 'active' : ''} onClick={() => setTab('barcode')}>
                <ScanBarcode size={16} />
                Штрихкод
              </button>
              <button type="button" className={tab === 'custom' ? 'active' : ''} onClick={() => setTab('custom')}>
                <Plus size={16} />
                Свой продукт
              </button>
              <button type="button" className={tab === 'quick' ? 'active' : ''} onClick={() => setTab('quick')}>
                <Gauge size={16} />
                Быстро
              </button>
            </div>

            {tab === 'search' && (
              <div className="food-search">
                <div className="search-input">
                  <Search size={18} />
                  <input
                    type="search"
                    placeholder="Курица, рис, творог…"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    autoFocus
                  />
                  {loading && <span className="search-spinner" aria-label="Ищем" />}
                </div>
                <div className="search-status">
                  <span>
                    {query.trim()
                      ? `${visibleFoods.length} продуктов`
                      : 'Быстрый доступ'}
                  </span>
                  <span className={online ? 'online-dot' : 'offline-dot'}>
                    {online ? 'Онлайн-поиск включён' : 'Офлайн: локальная база'}
                  </span>
                </div>
                {error && <FieldError>Сетевой поиск недоступен: {error}. Показаны локальные продукты.</FieldError>}
                <div className="food-results">
                  {visibleFoods.map((food) => (
                    <button type="button" className="food-result" key={food.id} onClick={() => chooseFood(food)}>
                      <span className="food-result-main">
                        <strong>{food.name}</strong>
                        <small>
                          {food.brand ? `${food.brand} · ` : ''}
                          {formatNumber(food.kcal100, 0)} ккал · Б {formatNumber(food.protein100, 1)} · Ж{' '}
                          {formatNumber(food.fat100, 1)} · У {formatNumber(food.carbs100, 1)}
                        </small>
                      </span>
                      <span className="food-result-side">
                        <span className={`source-badge source-${food.source}`}>{SOURCE_LABEL[food.source]}</span>
                        <Plus size={17} />
                      </span>
                    </button>
                  ))}
                  {!visibleFoods.length && !loading && (
                    <div className="empty-inline">
                      <Sparkles size={18} />
                      <p>Ничего не найдено. Проверьте запрос или создайте свой продукт.</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'barcode' && (
              <div className="barcode-tab">
                <button type="button" className="scan-button" onClick={() => setScannerOpen(true)}>
                  <ScanBarcode size={28} />
                  <strong>Сканировать камерой</strong>
                  <span>Наведите на штрихкод упаковки</span>
                </button>
                <div className="or-divider"><span>или введите вручную</span></div>
                <div className="barcode-manual">
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="Штрихкод, например 4600000000000"
                    value={barcode}
                    onChange={(event) => setBarcode(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') void runBarcodeLookup(barcode)
                    }}
                  />
                  <button
                    type="button"
                    className="button primary"
                    onClick={() => void runBarcodeLookup(barcode)}
                    disabled={barcodeBusy}
                  >
                    {barcodeBusy ? 'Ищем…' : 'Найти'}
                  </button>
                </div>
                {barcodeError && <FieldError>{barcodeError}</FieldError>}
                <p className="muted-note">
                  Если продукта нет в Open Food Facts, создайте его вручную — калорийность сохранится в вашей базе.
                </p>
              </div>
            )}

            {tab === 'custom' && (
              <div className="custom-form">
                <div className="field-grid two">
                  <label className="field">
                    <span className="field-label">Название *</span>
                    <input
                      type="text"
                      placeholder="Например, домашний суп"
                      value={custom.name}
                      onChange={(event) => setCustom({ ...custom, name: event.target.value })}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Бренд</span>
                    <input
                      type="text"
                      placeholder="Необязательно"
                      value={custom.brand}
                      onChange={(event) => setCustom({ ...custom, brand: event.target.value })}
                    />
                  </label>
                </div>
                <div className="field-grid four">
                  <label className="field">
                    <span className="field-label">{`Ккал / 100 ${unitLabel(customUnit)} *`}</span>
                    <input
                      type="number"
                      min="0"
                      step="0.1"
                      value={custom.kcal}
                      onChange={(event) => setCustom({ ...custom, kcal: event.target.value })}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Белки</span>
                    <input
                      type="number"
                      min="0"
                      step="0.1"
                      value={custom.protein}
                      onChange={(event) => setCustom({ ...custom, protein: event.target.value })}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Жиры</span>
                    <input
                      type="number"
                      min="0"
                      step="0.1"
                      value={custom.fat}
                      onChange={(event) => setCustom({ ...custom, fat: event.target.value })}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Углеводы</span>
                    <input
                      type="number"
                      min="0"
                      step="0.1"
                      value={custom.carbs}
                      onChange={(event) => setCustom({ ...custom, carbs: event.target.value })}
                    />
                  </label>
                </div>
                <div className="field-grid three">
                  <label className="field">
                    <span className="field-label">{`Клетчатка / 100 ${unitLabel(customUnit)}`}</span>
                    <input
                      type="number"
                      min="0"
                      step="0.1"
                      value={custom.fiber}
                      onChange={(event) => setCustom({ ...custom, fiber: event.target.value })}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">{`Сахар / 100 ${unitLabel(customUnit)}`}</span>
                    <input
                      type="number"
                      min="0"
                      step="0.1"
                      value={custom.sugar}
                      onChange={(event) => setCustom({ ...custom, sugar: event.target.value })}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">{`Натрий / 100 ${unitLabel(customUnit)}, мг`}</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={custom.sodium}
                      onChange={(event) => setCustom({ ...custom, sodium: event.target.value })}
                    />
                  </label>
                </div>
                <div className="field-grid two">
                  <label className="field">
                    <span className="field-label">{amountLabel(customUnit)}</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      placeholder="100"
                      value={custom.serving}
                      onChange={(event) => setCustom({ ...custom, serving: event.target.value })}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Штрихкод</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="Необязательно"
                      value={custom.barcode}
                      onChange={(event) => setCustom({ ...custom, barcode: event.target.value })}
                    />
                  </label>
                </div>
                {customError && <FieldError>{customError}</FieldError>}
                <button type="button" className="button primary full-width" onClick={() => void saveCustom()}>
                  <Plus size={17} />
                  Сохранить продукт
                </button>
              </div>
            )}

            {tab === 'quick' && (
              <div className="quick-form">
                <label className="field">
                  <span className="field-label">Название</span>
                  <input
                    type="text"
                    value={quick.name}
                    onChange={(event) => setQuick({ ...quick, name: event.target.value })}
                    placeholder="Например, обед в кафе"
                  />
                </label>
                <div className="field-grid four">
                  <label className="field">
                    <span className="field-label">{amountLabel(quickUnit)}</span>
                    <input
                      type="number"
                      min="1"
                      max="5000"
                      value={quick.grams}
                      onChange={(event) => setQuick({ ...quick, grams: event.target.value })}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Ккал</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={quick.kcal}
                      onChange={(event) => setQuick({ ...quick, kcal: event.target.value })}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Белки, г</span>
                    <input
                      type="number"
                      min="0"
                      step="0.1"
                      value={quick.protein}
                      onChange={(event) => setQuick({ ...quick, protein: event.target.value })}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Жиры, г</span>
                    <input
                      type="number"
                      min="0"
                      step="0.1"
                      value={quick.fat}
                      onChange={(event) => setQuick({ ...quick, fat: event.target.value })}
                    />
                  </label>
                </div>
                <div className="field-grid two">
                  <label className="field">
                    <span className="field-label">Углеводы, г</span>
                    <input
                      type="number"
                      min="0"
                      step="0.1"
                      value={quick.carbs}
                      onChange={(event) => setQuick({ ...quick, carbs: event.target.value })}
                    />
                  </label>
                  <div className="quick-hint">
                    <Gauge size={18} />
                    <span>Для случаев, когда состав неизвестен. Запись сохранится только в дневнике.</span>
                  </div>
                </div>
                {quickError && <FieldError>{quickError}</FieldError>}
                <button type="button" className="button primary full-width" onClick={() => void addQuick()}>
                  <Check size={17} />
                  Добавить без продукта
                </button>
              </div>
            )}
          </>
        )}
      </Modal>

      <BarcodeScanner
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={(code) => {
          setBarcode(code)
          setScannerOpen(false)
          void runBarcodeLookup(code)
        }}
      />
    </>
  )
}
