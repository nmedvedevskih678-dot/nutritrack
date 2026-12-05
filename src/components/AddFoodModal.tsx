import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Check, ChefHat, Minus, Plus, ScanBarcode, Search, Sparkles } from 'lucide-react'
import Modal from './Modal'
import BarcodeScanner from './BarcodeScanner'
import { useFoodSearch } from '../hooks/useFoodSearch'
import { addCustomFood, createId, db, getFoodByBarcode } from '../lib/db'
import { lookupBarcode } from '../lib/foodApi'
import { STARTER_FOODS } from '../data/starterFoods'
import { MEAL_LABELS, nutritionForGrams } from '../lib/nutrition'
import { formatNumber, parseDecimal } from '../lib/format'
import { per100Label, unitShort } from '../lib/units'
import { recipeNutrition, recipeToFood } from '../lib/recipes'
import { useQuickFoods } from '../hooks/useQuickFoods'
import type { Food, Meal } from '../lib/types'

type Tab = 'search' | 'barcode' | 'custom' | 'recipes'

interface AddFoodModalProps {
  open: boolean
  meal: Meal
  initialFood?: Food | null
  initialTab?: Tab
  onClose: () => void
  onAdd: (food: Food, grams: number, time?: string) => Promise<void>
}

const SOURCE_LABEL: Record<Food['source'], string> = {
  starter: 'База',
  off: 'Open Food Facts',
  custom: 'Мой продукт',
  recipe: 'Рецепт',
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
    serving: '',
    unit: 'g' as 'g' | 'ml',
  })

  const customFoods = useLiveQuery(
    () => db.foods.filter((food) => food.isCustom && food.source !== 'recipe').toArray(),
    [],
  )
  const recipes = useLiveQuery(() => db.recipes.orderBy('name').toArray(), []) ?? []
  const importedRecipes = useLiveQuery(
    () => db.foods.filter((food) => food.source === 'recipe').sortBy('name'),
    [],
  ) ?? []
  const quick = useQuickFoods(8)
  const { results, loading, error, online } = useFoodSearch(query, open && tab === 'search')

  const quickFoods = useMemo(() => {
    const customList = [...(customFoods ?? [])]
    const basics = STARTER_FOODS.filter((food) =>
      ['starter-001', 'starter-005', 'starter-014', 'starter-021', 'starter-031', 'starter-040'].includes(food.id),
    )
    const seen = new Set<string>()
    return [...quick, ...customList, ...basics].filter((food) => {
      if (seen.has(food.id)) return false
      seen.add(food.id)
      return true
    })
  }, [customFoods, quick])

  useEffect(() => {
    if (!open) return
    setTab(initialFood ? 'search' : initialTab)
    setQuery('')
    setAdding(false)
    setBarcode('')
    setBarcodeError('')
    setScannerOpen(false)
    setCustomError('')
    setCustom({ name: '', brand: '', barcode: '', kcal: '', protein: '', fat: '', carbs: '', serving: '', unit: 'g' })
    setTimeMode('now')
    setTime(MEAL_DEFAULT_TIME[meal] ?? nowHHmm())
    setTimeOpen(false)
    if (initialFood) {
      setSelected(initialFood)
      setGrams(gramsForFood(initialFood))
    } else {
      setSelected(null)
      setGrams('100')
    }
  }, [open, initialFood, initialTab, meal])

  const gramsNumber = parseDecimal(grams)
  const preview = selected && gramsNumber > 0 ? nutritionForGrams(selected, gramsNumber) : null
  const visibleFoods = query.trim() ? results : quickFoods

  const gramsForFood = (food: Food) => String(food.servingGrams ? Math.round(food.servingGrams * 10) / 10 : 100)

  const chooseFood = (food: Food) => {
    setSelected(food)
    setGrams(gramsForFood(food))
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
        setCustom((current) => ({ ...current, barcode: code }))
        setCustomError('Продукта нет в Open Food Facts — добавьте его вручную, штрихкод уже подставлен.')
        setTab('custom')
        return
      }
      setSelected(food)
      setGrams(gramsForFood(food))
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
      setCustomError(`Укажите калорийность на 100 ${unitShort(custom.unit)}.`)
      return
    }
    const protein = parseDecimal(custom.protein)
    const fat = parseDecimal(custom.fat)
    const carbs = parseDecimal(custom.carbs)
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
      servingGrams: Number.isFinite(serving) && serving > 0 ? serving : undefined,
      servingLabel: custom.unit === 'ml' && Number.isFinite(serving) && serving > 0 ? `${serving} мл` : undefined,
      unit: custom.unit,
      isCustom: true,
      cachedAt: new Date().toISOString(),
    }
    setCustomError('')
    await addCustomFood(food)
    setSelected(food)
    setGrams(gramsForFood(food))
    setCustom({ name: '', brand: '', barcode: '', kcal: '', protein: '', fat: '', carbs: '', serving: '', unit: 'g' })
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
                  <span className="field-label">Порция, {unitShort(selected.unit)}</span>
                  <input
                    type="number"
                    min="1"
                    max="5000"
                    step="0.1"
                    value={grams}
                    autoFocus
                    onChange={(event) => setGrams(event.target.value)}
                  />
                </label>
                <div className="portion-presets">
                  <button type="button" onClick={() => setGrams('100')}>100 {unitShort(selected.unit)}</button>
                  {selected.servingGrams && (
                    <button type="button" onClick={() => setGrams(String(selected.servingGrams))}>
                      {selected.servingLabel ? selected.servingLabel.replace(/^1 порция · /, 'порция · ') : `порция ${formatNumber(selected.servingGrams ?? 0, 1)} ${unitShort(selected.unit)}`}
                    </button>
                  )}
                  {selected.servingGrams && (
                    <button type="button" onClick={() => setGrams(String(Math.max(1, Math.round((selected.servingGrams ?? 100) / 2))))}>
                      ½ порции
                    </button>
                  )}
                  <button type="button" onClick={() => setGrams(String(Math.max(1, Math.round(gramsNumber - 10))))} aria-label="Уменьшить на 10 грамм">
                    <Minus size={13} />
                  </button>
                  <button type="button" onClick={() => setGrams(String(Math.round(gramsNumber + 10)))} aria-label="Увеличить на 10 грамм">
                    <Plus size={13} />
                  </button>
                </div>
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
              На {per100Label(selected.unit)}: {formatNumber(selected.kcal100, 1)} ккал · Б {formatNumber(selected.protein100, 1)} г · Ж{' '}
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
              <button type="button" className={tab === 'recipes' ? 'active' : ''} onClick={() => setTab('recipes')}>
                <ChefHat size={16} />
                Рецепты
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
                        {food.unit === 'ml' && <span className="unit-badge">мл</span>}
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

            {tab === 'recipes' && (
              <div className="food-results recipes-quick">
                {recipes.length > 0 && <div className="quick-section-label">Мои рецепты</div>}
                {recipes.map((recipe) => {
                  const nutrition = recipeNutrition(recipe)
                  return (
                    <button type="button" className="food-result" key={recipe.id} onClick={() => chooseFood(recipeToFood(recipe))}>
                      <span className="food-result-main">
                        <strong>{recipe.name}</strong>
                        <small>
                          {formatNumber(nutrition.per100.kcal, 0)} ккал / 100 г · порция {formatNumber(nutrition.perServing.kcal, 0)} ккал ·{' '}
                          {formatNumber(nutrition.effectiveWeightG / nutrition.servings, 0)} г
                        </small>
                      </span>
                      <span className="food-result-side">
                        <span className="source-badge source-recipe">Рецепт</span>
                        <Plus size={17} />
                      </span>
                    </button>
                  )
                })}
                {importedRecipes.length > 0 && <div className="quick-section-label">Готовые блюда</div>}
                {importedRecipes.map((food) => {
                  const serving = food.servingGrams ?? 100
                  const portion = nutritionForGrams(food, serving)
                  const unit = unitShort(food.unit)
                  return (
                    <button type="button" className="food-result" key={food.id} onClick={() => chooseFood(food)}>
                      <span className="food-result-main">
                        <strong>{food.name}</strong>
                        <small>
                          {formatNumber(food.kcal100, 0)} ккал / 100 {unit} · порция {formatNumber(portion.kcal, 0)} ккал ·{' '}
                          {formatNumber(serving, 0)} {unit}
                        </small>
                      </span>
                      <span className="food-result-side">
                        <span className="source-badge source-recipe">Рецепт</span>
                        <Plus size={17} />
                      </span>
                    </button>
                  )
                })}
                {!recipes.length && !importedRecipes.length && (
                  <div className="empty-inline">
                    <ChefHat size={18} />
                    <p>Рецептов пока нет. Создайте их в разделе «Продукты → Рецепты».</p>
                  </div>
                )}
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
                    <span className="field-label">Ккал / 100 {unitShort(custom.unit)} *</span>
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
                    <span className="field-label">Единица</span>
                    <select
                      value={custom.unit}
                      onChange={(event) => setCustom({ ...custom, unit: event.target.value === 'ml' ? 'ml' : 'g' })}
                    >
                      <option value="g">граммы (г)</option>
                      <option value="ml">миллилитры (мл)</option>
                    </select>
                  </label>
                  <label className="field">
                    <span className="field-label">Порция, {unitShort(custom.unit)}</span>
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
