import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  CalendarDays,
  CalendarRange,
  Check,
  ClipboardList,
  FileText,
  Leaf,
  Moon,
  Package,
  Plus,
  Settings,
  ShieldCheck,
  Sun,
  UserRound,
  WifiOff,
} from 'lucide-react'
import TodayPage from './pages/TodayPage'
import PlannerPage from './pages/PlannerPage'
import ProductsPage from './pages/ProductsPage'
import ReportPage from './pages/ReportPage'
import CalendarPage from './pages/CalendarPage'
import ProfilePage from './pages/ProfilePage'
import SettingsPage from './pages/SettingsPage'
import ProfileSetup from './components/ProfileSetup'
import AddFoodModal from './components/AddFoodModal'
import BackupBanner from './components/BackupBanner'
import ShoppingList from './components/ShoppingList'
import {
  addWater as addWaterEntry,
  backupStatus,
  createBackupSnapshot,
  createId,
  db,
  defaultProfile,
  deleteWater,
  ensureSeeded,
  exportBackup,
  getProfile,
  markBackupDone,
  saveProfile,
  saveTemplate as saveTemplateDb,
  saveTheme,
  touchFoodPref,
} from './lib/db'
import { saveBackupFile } from './lib/backupFile'
import { plansToTemplateItems } from './lib/planner'
import { requestPersistentStorage } from './lib/storage'
import { useOnlineStatus } from './hooks/useOnlineStatus'
import { calculateTargets, calculateWaterGoal, nutritionForGrams } from './lib/nutrition'
import { addDays, dateKey, weekDays } from './lib/date'
import type { Food, Meal, PlanEntry, Profile, Theme } from './lib/types'

type Page = 'today' | 'calendar' | 'planner' | 'products' | 'report' | 'profile' | 'settings'

const NAV: { page: Page; label: string; icon: typeof CalendarDays }[] = [
  { page: 'today', label: 'Сегодня', icon: CalendarDays },
  { page: 'calendar', label: 'Календарь', icon: CalendarRange },
  { page: 'planner', label: 'Планер', icon: ClipboardList },
  { page: 'products', label: 'Продукты', icon: Package },
  { page: 'report', label: 'Отчёт', icon: FileText },
  { page: 'profile', label: 'Профиль', icon: UserRound },
  { page: 'settings', label: 'Настройки', icon: Settings },
]

const MOBILE_NAV = NAV.filter((item) => !['calendar', 'profile', 'settings'].includes(item.page))

const THEME_KEY = 'nutritrack-theme'
const THEME_REV_KEY = 'nutritrack-theme-rev'
const THEME_REV = 'citrus-1'
const BACKUP_SNOOZE_KEY = 'nutritrack-backup-snooze'

function initialTheme(): Theme {
  if (localStorage.getItem(THEME_REV_KEY) !== THEME_REV) return 'light'
  return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'
}

interface AddState {
  meal: Meal
  mode: 'entry' | 'plan'
  food?: Food
  tab?: 'search' | 'barcode' | 'custom' | 'recipes'
}

interface ToastAction {
  label: string
  onClick: () => void
}

interface ToastState {
  message: string
  action?: ToastAction
}

function mealForNow(): Meal {
  const hour = new Date().getHours()
  if (hour < 11) return 'breakfast'
  if (hour < 16) return 'lunch'
  if (hour < 21) return 'dinner'
  return 'snack'
}

function pageFromQuery(): Page {
  const value = new URLSearchParams(window.location.search).get('page')
  return NAV.some((item) => item.page === value) ? (value as Page) : 'today'
}

export default function App() {
  const [page, setPage] = useState<Page>(pageFromQuery)
  const [date, setDate] = useState(() => dateKey(new Date()))
  const [theme, setTheme] = useState<Theme>(initialTheme)
  const [ready, setReady] = useState(false)
  const [toast, setToast] = useState<ToastState | null>(null)
  const [addState, setAddState] = useState<AddState | null>(null)
  const [backupNeeded, setBackupNeeded] = useState(false)
  const [backupBusy, setBackupBusy] = useState(false)
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null)
  const [shoppingOpen, setShoppingOpen] = useState(false)
  const toastTimer = useRef<number | null>(null)
  const followToday = useRef(true)
  const online = useOnlineStatus()
  const wasOnline = useRef(online)

  const profile = useLiveQuery(() => getProfile(), [])
  const entries = useLiveQuery(() => db.entries.where('date').equals(date).toArray(), [date])
  const plans = useLiveQuery(() => db.plans.where('date').equals(date).toArray(), [date])
  const water = useLiveQuery(() => db.water.where('date').equals(date).toArray(), [date])
  const weights = useLiveQuery(() => db.weights.orderBy('date').toArray(), [])
  const templates = useLiveQuery(() => db.templates.orderBy('updatedAt').reverse().toArray(), []) ?? []
  const recipes = useLiveQuery(() => db.recipes.toArray(), []) ?? []

  const weekDates = useMemo(
    () => weekDays(date, profile?.firstDayOfWeek ?? 1),
    [date, profile?.firstDayOfWeek],
  )
  const weekStart = weekDates[0]
  const weekEnd = weekDates[6]
  const weekPlans = useLiveQuery(
    () => db.plans.where('date').between(weekStart, weekEnd, true, true).toArray(),
    [weekStart, weekEnd],
  ) ?? []

  const targets = profile ? calculateTargets(profile) : null
  const waterGoalMl = profile ? calculateWaterGoal(profile) : 2000
  const currentNav = NAV.find((item) => item.page === page) ?? NAV[0]

  useEffect(() => {
    let cancelled = false
    void ensureSeeded()
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setReady(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    void requestPersistentStorage()
  }, [])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('action') !== 'add') return
    setAddState({ meal: mealForNow(), mode: 'entry' })
    params.delete('action')
    const query = params.toString()
    window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}`)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#17110C' : '#FFF8EC')
    document
      .querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')
      ?.setAttribute('content', theme === 'dark' ? 'black-translucent' : 'default')
    localStorage.setItem('nutritrack-theme', theme)
    localStorage.setItem(THEME_REV_KEY, THEME_REV)
    if (ready) void saveTheme(theme)
  }, [theme, ready])

  useEffect(() => {
    const updateDate = () => {
      if (document.visibilityState === 'visible' && followToday.current) {
        const today = dateKey(new Date())
        setDate((current) => (current === today ? current : today))
      }
    }
    document.addEventListener('visibilitychange', updateDate)
    window.addEventListener('focus', updateDate)
    return () => {
      document.removeEventListener('visibilitychange', updateDate)
      window.removeEventListener('focus', updateDate)
    }
  }, [])

  const checkBackup = useCallback(async () => {
    const snoozedUntil = localStorage.getItem(BACKUP_SNOOZE_KEY)
    if (snoozedUntil && Date.parse(snoozedUntil) > Date.now()) {
      setBackupNeeded(false)
      return
    }
    const status = await backupStatus()
    setBackupNeeded(status.needsBackup)
    setLastBackupAt(status.lastBackupAt)
  }, [])

  useEffect(() => {
    void checkBackup()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void checkBackup()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [checkBackup])

  const showToast = useCallback((message: string, action?: ToastAction) => {
    setToast({ message, action })
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), action ? 6500 : 2800)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current)
    }
  }, [])

  useEffect(() => {
    const onOffline = () => showToast('Приложение готово к офлайну')
    window.addEventListener('nutritrack:offline-ready', onOffline)
    return () => window.removeEventListener('nutritrack:offline-ready', onOffline)
  }, [showToast])

  useEffect(() => {
    if (wasOnline.current === online) return
    showToast(online ? 'Сеть восстановлена' : 'Нет сети — приложение работает из кэша')
    wasOnline.current = online
  }, [online, showToast])

  const changeDate = useCallback((key: string) => {
    followToday.current = key === dateKey()
    setDate(key)
  }, [])

  const openDay = useCallback((key: string) => {
    changeDate(key)
    setPage('today')
  }, [changeDate])

  const openCalendar = useCallback(() => setPage('calendar'), [])

  const createEntry = async (
    food: Food,
    grams: number,
    meal: Meal,
    time?: string,
    extra?: { quantity?: number; unit?: Food['unit']; unitLabel?: string },
  ) => {
    const nutrition = nutritionForGrams(food, grams)
    const entry = {
      id: createId(),
      date,
      meal,
      ...(time ? { time } : {}),
      foodId: food.id,
      foodName: food.name,
      grams,
      kcal100: food.kcal100,
      protein100: food.protein100,
      fat100: food.fat100,
      carbs100: food.carbs100,
      recipeId: food.recipeId,
      quantity: extra?.quantity,
      unit: extra?.unit ?? food.unit,
      unitLabel: extra?.unitLabel ?? food.servingLabel,
      ...nutrition,
      createdAt: new Date().toISOString(),
    }
    await db.entries.add(entry)
    return entry
  }

  const createPlan = async (
    food: Food,
    grams: number,
    meal: Meal,
    time?: string,
    extra?: { quantity?: number; unit?: Food['unit']; unitLabel?: string },
  ) => {
    const nutrition = nutritionForGrams(food, grams)
    await db.plans.add({
      id: createId(),
      date,
      meal,
      ...(time ? { time } : {}),
      foodId: food.id,
      foodName: food.name,
      grams,
      kcal100: food.kcal100,
      protein100: food.protein100,
      fat100: food.fat100,
      carbs100: food.carbs100,
      recipeId: food.recipeId,
      quantity: extra?.quantity,
      unit: extra?.unit ?? food.unit,
      unitLabel: extra?.unitLabel ?? food.servingLabel,
      ...nutrition,
      done: false,
      createdAt: new Date().toISOString(),
    })
  }

  const handleModalAdd = async (food: Food, grams: number, time?: string) => {
    if (!addState) return
    await touchFoodPref(food.id)
    if (addState.mode === 'plan') {
      await createPlan(food, grams, addState.meal, time)
      showToast(`В плане: ${food.name}`)
    } else {
      const entry = await createEntry(food, grams, addState.meal, time)
      showToast(`Добавлено: ${food.name}`, {
        label: 'Отменить',
        onClick: () => {
          void db.entries.delete(entry.id)
          showToast('Добавление отменено')
        },
      })
    }
  }

  const updateGrams = async (id: string, grams: number) => {
    const entry = await db.entries.get(id)
    if (!entry) return
    await db.entries.update(id, { grams, ...nutritionForGrams(entry, grams) })
  }

  const deleteEntry = async (id: string) => {
    const entry = await db.entries.get(id)
    if (!entry) return
    await db.entries.delete(id)
    showToast('Запись удалена', {
      label: 'Отменить',
      onClick: () => {
        void db.entries.add(entry)
        showToast('Запись восстановлена')
      },
    })
  }

  const togglePlan = async (id: string, done: boolean) => {
    await db.plans.update(id, { done })
  }

  const deletePlan = async (id: string) => {
    const plan = await db.plans.get(id)
    if (!plan) return
    await db.plans.delete(id)
    showToast('Блюдо удалено из плана', {
      label: 'Отменить',
      onClick: () => {
        void db.plans.add(plan)
        showToast('Блюдо восстановлено')
      },
    })
  }

  const planToDiary = async (plan: PlanEntry) => {
    if (plan.done) return
    const food: Food = {
      id: plan.foodId ?? plan.id,
      name: plan.foodName,
      source: plan.recipeId ? 'recipe' : 'custom',
      recipeId: plan.recipeId,
      kcal100: plan.kcal100,
      protein100: plan.protein100,
      fat100: plan.fat100,
      carbs100: plan.carbs100,
      isCustom: false,
      cachedAt: new Date().toISOString(),
    }
    await createEntry(food, plan.grams, plan.meal, plan.time, {
      quantity: plan.quantity,
      unit: plan.unit,
      unitLabel: plan.unitLabel,
    })
    await db.plans.update(plan.id, { done: true })
    showToast(`${plan.foodName} — в дневнике`)
  }

  const copyPlans = async (fromDate: string, toDate: string) => {
    const source = await db.plans.where('date').equals(fromDate).toArray()
    if (!source.length) return []
    const copies = source.map((plan) => ({
      ...plan,
      id: createId(),
      date: toDate,
      done: false,
      createdAt: new Date().toISOString(),
    }))
    await db.plans.bulkAdd(copies)
    return copies
  }

  const copyDay = async (days: number) => {
    const target = addDays(date, days)
    const copies = await copyPlans(date, target)
    if (copies.length) showToast(`План скопирован на ${target.slice(5)}`)
  }

  const clearDay = async () => {
    const current = plans ?? []
    if (!current.length) return
    const removed = [...current]
    await db.plans.bulkDelete(removed.map((plan) => plan.id))
    showToast('План дня очищен', {
      label: 'Отменить',
      onClick: () => {
        void db.plans.bulkAdd(removed)
        showToast('План восстановлен')
      },
    })
  }

  const copyWeek = async () => {
    if (!weekPlans.length) return
    const copies = [...weekPlans].map((plan) => ({
      ...plan,
      id: createId(),
      date: addDays(plan.date, 7),
      done: false,
      createdAt: new Date().toISOString(),
    }))
    await db.plans.bulkAdd(copies)
    showToast('Неделя скопирована на следующую')
  }

  const clearWeek = async () => {
    if (!weekPlans.length) return
    const removed = [...weekPlans]
    await db.plans.bulkDelete(removed.map((plan) => plan.id))
    showToast('План недели очищен', {
      label: 'Отменить',
      onClick: () => {
        void db.plans.bulkAdd(removed)
        showToast('План восстановлен')
      },
    })
  }

  const savePlanTemplate = async (name: string) => {
    await saveTemplateDb({
      id: createId(),
      name,
      items: plansToTemplateItems(plans ?? []),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
    showToast('Шаблон сохранён')
  }

  const applyTemplate = async (id: string) => {
    const template = await db.templates.get(id)
    if (!template) return
    const now = new Date().toISOString()
    const next: PlanEntry[] = template.items.map((item) => {
      const factor = item.grams / 100
      return {
        id: createId(),
        date,
        meal: item.meal,
        time: item.time,
        foodId: item.foodId,
        foodName: item.foodName,
        grams: item.grams,
        kcal100: item.kcal100,
        protein100: item.protein100,
        fat100: item.fat100,
        carbs100: item.carbs100,
        kcal: Math.round(item.kcal100 * factor * 10) / 10,
        protein: Math.round(item.protein100 * factor * 10) / 10,
        fat: Math.round(item.fat100 * factor * 10) / 10,
        carbs: Math.round(item.carbs100 * factor * 10) / 10,
        recipeId: item.recipeId,
        quantity: item.quantity,
        unit: item.unit,
        unitLabel: item.unitLabel,
        done: false,
        createdAt: now,
      }
    })
    if (next.length) await db.plans.bulkAdd(next)
    showToast('Шаблон применён')
  }

  const saveUserProfile = async (next: Profile) => {
    await saveProfile(next)
    showToast('Профиль сохранён')
  }

  const addWeight = async (weightDate: string, weightKg: number) => {
    const existing = await db.weights.where('date').equals(weightDate).first()
    if (existing) {
      await db.weights.update(existing.id, { weightKg })
    } else {
      await db.weights.add({ id: createId(), date: weightDate, weightKg, createdAt: new Date().toISOString() })
    }
    if (profile && weightDate === dateKey(new Date())) {
      await saveProfile({ ...profile, weightKg, updatedAt: new Date().toISOString() })
    }
  }

  const deleteWeight = async (id: string) => {
    const entry = await db.weights.get(id)
    if (!entry) return
    await db.weights.delete(id)
    showToast('Запись веса удалена', {
      label: 'Отменить',
      onClick: () => {
        void db.weights.add(entry)
        showToast('Запись восстановлена')
      },
    })
  }

  const addWater = async (ml: number) => {
    await addWaterEntry(date, ml)
  }

  const deleteLastWater = async () => {
    const list = await db.water.where('date').equals(date).toArray()
    const last = [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
    if (!last) return
    await deleteWater(last.id)
    showToast('Запись воды удалена', {
      label: 'Отменить',
      onClick: () => {
        void db.water.add(last)
        showToast('Вода восстановлена')
      },
    })
  }

  const saveBackupNow = async () => {
    setBackupBusy(true)
    try {
      const data = await exportBackup()
      const result = await saveBackupFile(data)
      await markBackupDone()
      await createBackupSnapshot()
      setBackupNeeded(false)
      setLastBackupAt(new Date().toISOString())
      showToast(result === 'shared' ? 'Копия сохранена или отправлена' : 'Копия скачана в файлы')
    } catch {
      showToast('Не удалось сохранить копию')
    } finally {
      setBackupBusy(false)
    }
  }

  const snoozeBackup = () => {
    const until = new Date(Date.now() + 3 * 86_400_000).toISOString()
    localStorage.setItem(BACKUP_SNOOZE_KEY, until)
    setBackupNeeded(false)
  }

  if (!ready) {
    return (
      <div className="app-loading">
        <div className="brand-mark large">
          <Leaf size={26} />
        </div>
        <strong>NutriTrack</strong>
        <span>Загружаем локальные данные…</span>
      </div>
    )
  }

  if (!profile) {
    return (
      <ProfileSetup
        initial={defaultProfile()}
        onSave={async (next) => {
          await saveProfile(next)
          showToast('Профиль создан')
        }}
      />
    )
  }

  const pageContent = (() => {
    if (!targets) return null
    switch (page) {
      case 'today':
        return (
          <TodayPage
            date={date}
            onChangeDate={changeDate}
            onOpenCalendar={openCalendar}
            onOpenDay={openDay}
            entries={entries ?? []}
            water={water ?? []}
            waterGoalMl={waterGoalMl}
            profile={profile}
            targets={targets}
            onAdd={(meal) => setAddState({ meal, mode: 'entry' })}
            onUpdateGrams={(id, grams) => void updateGrams(id, grams)}
            onDelete={(id) => void deleteEntry(id)}
            onOpenProducts={() => setPage('products')}
            onAddWater={(ml) => void addWater(ml)}
            onDeleteLastWater={() => void deleteLastWater()}
          />
        )
      case 'calendar':
        return (
          <CalendarPage
            date={date}
            target={targets.calories}
            profile={profile}
            targets={targets}
            onOpenDay={openDay}
          />
        )
      case 'planner':
        return (
          <PlannerPage
            date={date}
            onChangeDate={changeDate}
            onOpenCalendar={openCalendar}
            plans={plans ?? []}
            weekPlans={weekPlans}
            weekDates={weekDates}
            targets={targets}
            templates={templates}
            onAdd={(meal) => setAddState({ meal, mode: 'plan' })}
            onToggle={(id, done) => void togglePlan(id, done)}
            onDelete={(id) => void deletePlan(id)}
            onToDiary={(plan) => void planToDiary(plan)}
            onCopyDay={(days) => void copyDay(days)}
            onClearDay={() => void clearDay()}
            onCopyWeek={() => void copyWeek()}
            onClearWeek={() => void clearWeek()}
            onSaveTemplate={(name) => void savePlanTemplate(name)}
            onApplyTemplate={(id) => void applyTemplate(id)}
            onOpenShoppingList={() => setShoppingOpen(true)}
          />
        )
      case 'products':
        return (
          <ProductsPage
            onPick={(food) => setAddState({ meal: mealForNow(), mode: 'entry', food })}
            onCreate={() => setAddState({ meal: mealForNow(), mode: 'entry', tab: 'custom' })}
            onScan={() => setAddState({ meal: mealForNow(), mode: 'entry', tab: 'barcode' })}
            onToast={showToast}
          />
        )
      case 'report':
        return (
          <ReportPage
            date={date}
            onChangeDate={changeDate}
            onOpenCalendar={openCalendar}
            profile={profile}
            targets={targets}
            onToast={showToast}
          />
        )
      case 'profile':
        return (
          <ProfilePage
            profile={profile}
            weights={weights ?? []}
            onSave={saveUserProfile}
            onAddWeight={addWeight}
            onDeleteWeight={deleteWeight}
            onToast={showToast}
          />
        )
      case 'settings':
        return <SettingsPage theme={theme} onChangeTheme={setTheme} onToast={showToast} />
      default:
        return null
    }
  })()

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button type="button" className="brand" onClick={() => setPage('today')}>
          <span className="brand-mark">
            <Leaf size={19} />
          </span>
          <span>
            <strong>NutriTrack</strong>
            <small>калории и БЖУ</small>
          </span>
        </button>

        <nav className="side-nav" aria-label="Основная навигация">
          {NAV.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.page}
                type="button"
                className={`side-nav-item ${page === item.page ? 'active' : ''}`}
                onClick={() => setPage(item.page)}
              >
                <Icon size={19} />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>

        <div className="sidebar-foot">
          <span className="local-badge">
            <ShieldCheck size={15} />
            Данные только на устройстве
          </span>
          <p>Open Food Facts · офлайн-база</p>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-title">
            <span>{currentNav.label}</span>
            <h1>{page === 'today' ? 'Дневник питания' : currentNav.label}</h1>
          </div>
          <div className="topbar-actions">
            {!online && (
              <span className="offline-pill">
                <WifiOff size={14} />
                Офлайн
              </span>
            )}
            <button
              type="button"
              className="icon-button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label="Переключить тему"
            >
              {theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            <button type="button" className="icon-button" onClick={() => setPage('settings')} aria-label="Настройки">
              <Settings size={19} />
            </button>
            <button type="button" className="avatar-button" onClick={() => setPage('profile')} aria-label="Профиль">
              {profile.sex === 'male' ? 'М' : 'Ж'}
            </button>
          </div>
        </header>

        <main>
          {backupNeeded && (
            <BackupBanner
              lastBackupAt={lastBackupAt}
              busy={backupBusy}
              onSave={() => void saveBackupNow()}
              onSnooze={snoozeBackup}
            />
          )}
          {pageContent}
        </main>

        <nav className="bottom-nav" aria-label="Мобильная навигация">
          {MOBILE_NAV.slice(0, 2).map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.page}
                type="button"
                className={`bottom-nav-item ${page === item.page ? 'active' : ''}`}
                onClick={() => setPage(item.page)}
              >
                <Icon size={20} />
                <span>{item.label}</span>
              </button>
            )
          })}
          <button
            type="button"
            className="bottom-add"
            onClick={() => setAddState({ meal: mealForNow(), mode: 'entry' })}
            aria-label="Добавить еду"
          >
            <Plus size={24} />
          </button>
          {MOBILE_NAV.slice(2).map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.page}
                type="button"
                className={`bottom-nav-item ${page === item.page ? 'active' : ''}`}
                onClick={() => setPage(item.page)}
              >
                <Icon size={20} />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>
      </div>

      {addState && (
        <AddFoodModal
          open
          meal={addState.meal}
          initialFood={addState.food}
          initialTab={addState.tab}
          onClose={() => setAddState(null)}
          onAdd={handleModalAdd}
        />
      )}

      <ShoppingList
        open={shoppingOpen}
        plans={weekPlans}
        recipes={recipes}
        onClose={() => setShoppingOpen(false)}
        onToast={showToast}
      />

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <span>
            <Check size={15} />
          </span>
          <span>{toast.message}</span>
          {toast.action && (
            <button
              type="button"
              className="toast-action"
              onClick={() => {
                toast.action?.onClick()
                setToast(null)
              }}
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
