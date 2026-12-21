import { lazy, Suspense, useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  CalendarDays,
  CalendarRange,
  Check,
  ChefHat,
  ClipboardList,
  FileText,
  Ellipsis,
  Leaf,
  Moon,
  Package,
  Plus,
  Settings,
  ShieldCheck,
  Sun,
  UserRound,
  ShoppingBasket,
} from 'lucide-react'
import TodayPage from './pages/TodayPage'
import ProfileSetup from './components/ProfileSetup'
import Modal from './components/Modal'
import {
  db,
  createId,
  defaultProfile,
  ensureSeeded,
  getReminderSettings,
  getStoreSetupDone,
  markStoreSetupDone,
  recordFoodUsage,
  removeDiaryEntry,
  transferPlan,
  saveProfile,
  saveTheme,
} from './lib/db'
import { calculateTargets, nutritionForGrams } from './lib/nutrition'
import { recipeToFood } from './lib/recipes'
import { addDays, dateKey } from './lib/date'
import type { Food, Meal, PlanEntry, Profile, Recipe, Theme } from './lib/types'

const PlannerPage = lazy(() => import('./pages/PlannerPage'))
const ProductsPage = lazy(() => import('./pages/ProductsPage'))
const ReportPage = lazy(() => import('./pages/ReportPage'))
const CalendarPage = lazy(() => import('./pages/CalendarPage'))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))
const RecipesPage = lazy(() => import('./pages/RecipesPage'))
const ShoppingPage = lazy(() => import('./pages/ShoppingPage'))
const StoreSetup = lazy(() => import('./components/StoreSetup'))
const AddFoodModal = lazy(() => import('./components/AddFoodModal'))

type Page = 'today' | 'calendar' | 'recipes' | 'shopping' | 'planner' | 'products' | 'report' | 'profile' | 'settings'

const NAV: { page: Page; label: string; icon: typeof CalendarDays }[] = [
  { page: 'today', label: 'Сегодня', icon: CalendarDays },
  { page: 'calendar', label: 'Календарь', icon: CalendarRange },
  { page: 'recipes', label: 'Мои блюда', icon: ChefHat },
  { page: 'shopping', label: 'Покупки', icon: ShoppingBasket },
  { page: 'planner', label: 'Планер', icon: ClipboardList },
  { page: 'products', label: 'Продукты', icon: Package },
  { page: 'report', label: 'Отчёт', icon: FileText },
  { page: 'profile', label: 'Профиль', icon: UserRound },
  { page: 'settings', label: 'Настройки', icon: Settings },
]

const MOBILE_PRIMARY: Page[] = ['today', 'planner', 'products']
const MOBILE_MORE: Page[] = ['recipes', 'shopping', 'calendar', 'report', 'profile', 'settings']

const THEME_KEY = 'nutritrack-theme'
const THEME_REV_KEY = 'nutritrack-theme-rev'
const THEME_REV = 'citrus-1'

function initialTheme(): Theme {
  if (localStorage.getItem(THEME_REV_KEY) !== THEME_REV) return 'light'
  return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'
}

interface AddState {
  meal: Meal
  mode: 'entry' | 'plan'
  food?: Food
  tab?: 'search' | 'barcode' | 'custom' | 'quick'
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
  const [storeSetupDone, setStoreSetupDone] = useState<boolean | null>(null)
  const [toast, setToast] = useState('')
  const [addState, setAddState] = useState<AddState | null>(null)
  const [moreOpen, setMoreOpen] = useState(false)
  const toastTimer = useRef<number | null>(null)

  const profile = useLiveQuery(() => db.profile.get('me'), [])
  const entries = useLiveQuery(() => db.entries.where('date').equals(date).toArray(), [date])
  const plans = useLiveQuery(() => db.plans.where('date').equals(date).toArray(), [date])
  const weights = useLiveQuery(() => db.weights.orderBy('date').toArray(), [])
  const targets = profile ? calculateTargets(profile) : null
  const currentNav = NAV.find((item) => item.page === page) ?? NAV[0]
  const activeTab = page === 'today' ? 0 : page === 'planner' ? 2 : page === 'products' ? 3 : 4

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
    if (!ready || !profile) return
    let cancelled = false
    void getStoreSetupDone().then((done) => {
      if (!cancelled) setStoreSetupDone(done)
    })
    return () => {
      cancelled = true
    }
  }, [ready, profile])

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
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current)
    }
  }, [])

  const showToast = useCallback((message: string) => {
    setToast(message)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 2800)
  }, [])

  useEffect(() => {
    const onOffline = () => showToast('Приложение готово к офлайну')
    window.addEventListener('nutritrack:offline-ready', onOffline)
    return () => window.removeEventListener('nutritrack:offline-ready', onOffline)
  }, [showToast])

  useEffect(() => {
    let cancelled = false

    const checkReminder = async () => {
      const settings = await getReminderSettings()
      if (cancelled || !settings.enabled) return

      const now = new Date()
      const current = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      if (current !== settings.time) return

      const today = dateKey()
      if (localStorage.getItem('nutritrack:reminder-sent') === today) return
      localStorage.setItem('nutritrack:reminder-sent', today)

      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('NutriTrack', { body: 'Не забудьте записать приёмы пищи за сегодня.' })
      } else {
        showToast('Напоминание: запишите приёмы пищи за сегодня')
      }
    }

    void checkReminder()
    const timer = window.setInterval(() => void checkReminder(), 30_000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [showToast])

  const openDay = useCallback((key: string) => {
    setDate(key)
    setPage('report')
  }, [])

  const openCalendar = useCallback(() => setPage('calendar'), [])

  const createEntry = async (food: Food, grams: number, meal: Meal, time?: string) => {
    const nutrition = nutritionForGrams(food, grams)
    await db.entries.add({
      id: createId(),
      date,
      meal,
      ...(time ? { time } : {}),
      foodId: food.id,
      ...(food.recipeId ? { recipeId: food.recipeId } : {}),
      foodName: food.name,
      grams,
      unit: food.unit,
      pieceGrams: food.pieceGrams,
      kcal100: food.kcal100,
      protein100: food.protein100,
      fat100: food.fat100,
      carbs100: food.carbs100,
      fiber100: food.fiber100,
      sugar100: food.sugar100,
      sodium100: food.sodium100,
      ...nutrition,
      createdAt: new Date().toISOString(),
    })
    await recordFoodUsage(food.id)
  }

  const createPlan = async (food: Food, grams: number, meal: Meal, time?: string) => {
    const nutrition = nutritionForGrams(food, grams)
    await db.plans.add({
      id: createId(),
      date,
      meal,
      ...(time ? { time } : {}),
      foodId: food.id,
      ...(food.recipeId ? { recipeId: food.recipeId } : {}),
      foodName: food.name,
      grams,
      unit: food.unit,
      pieceGrams: food.pieceGrams,
      kcal100: food.kcal100,
      protein100: food.protein100,
      fat100: food.fat100,
      carbs100: food.carbs100,
      fiber100: food.fiber100,
      sugar100: food.sugar100,
      sodium100: food.sodium100,
      ...nutrition,
      done: false,
      createdAt: new Date().toISOString(),
    })
    await recordFoodUsage(food.id)
  }

  const handleModalAdd = async (food: Food, grams: number, time?: string) => {
    if (!addState) return
    if (addState.mode === 'plan') {
      await createPlan(food, grams, addState.meal, time)
      showToast(`В плане: ${food.name}`)
    } else {
      await createEntry(food, grams, addState.meal, time)
      showToast(`Добавлено: ${food.name}`)
    }
  }

  const updateGrams = async (id: string, grams: number) => {
    const entry = await db.entries.get(id)
    if (!entry) return
    await db.entries.update(id, { grams, ...nutritionForGrams(entry, grams) })
  }

  const updatePlanGrams = async (id: string, grams: number) => {
    const plan = await db.plans.get(id)
    if (!plan) return
    await db.plans.update(id, { grams, ...nutritionForGrams(plan, grams) })
  }

  const deleteEntry = async (id: string) => {
    await removeDiaryEntry(id)
    showToast('Запись удалена')
  }

  const togglePlan = async (id: string, done: boolean) => {
    await db.plans.update(id, { done })
  }

  const deletePlan = async (id: string) => {
    await db.plans.delete(id)
    showToast('Блюдо удалено из плана')
  }

  const planToDiary = async (plan: PlanEntry) => {
    const added = await transferPlan(plan.id)
    showToast(added ? `${plan.foodName} — в дневнике` : 'Запись уже в дневнике')
  }

  const copyDay = async () => {
    const from = addDays(date, -1)
    const source = await db.entries.where('date').equals(from).toArray()
    if (!source.length) {
      showToast('Вчера не было записей')
      return
    }
    await db.entries.bulkAdd(
      source.map((entry) => ({
        ...entry,
        id: createId(),
        date,
        createdAt: new Date().toISOString(),
      })),
    )
    showToast('Вчерашний день скопирован')
  }

  const copyMeal = async (meal: Meal) => {
    const from = addDays(date, -1)
    const source = await db.entries.where('date').equals(from).toArray()
    const mealEntries = source.filter((entry) => entry.meal === meal)
    if (!mealEntries.length) {
      showToast('Вчера в этом приёме пищи не было записей')
      return
    }
    await db.entries.bulkAdd(
      mealEntries.map((entry) => ({
        ...entry,
        id: createId(),
        date,
        createdAt: new Date().toISOString(),
      })),
    )
    showToast('Приём пищи скопирован')
  }

  const saveUserProfile = async (next: Profile) => {
    await saveProfile(next)
    showToast('Профиль сохранён')
  }

  const addWeight = async (weightKg: number) => {
    const today = dateKey(new Date())
    const existing = await db.weights.where('date').equals(today).first()
    if (existing) {
      await db.weights.update(existing.id, { weightKg })
    } else {
      await db.weights.add({ id: createId(), date: today, weightKg, createdAt: new Date().toISOString() })
    }
    if (profile) await saveProfile({ ...profile, weightKg, updatedAt: new Date().toISOString() })
  }

  const deleteWeight = async (id: string) => {
    await db.weights.delete(id)
    showToast('Запись веса удалена')
  }

  const pickRecipe = (recipe: Recipe) => {
    setAddState({ meal: mealForNow(), mode: 'entry', food: recipeToFood(recipe) })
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

  if (storeSetupDone === false) {
    return (
      <Suspense fallback={<div role="status">Загрузка…</div>}>
      <StoreSetup
        onDone={() => {
          void markStoreSetupDone()
          setStoreSetupDone(true)
        }}
      />
      </Suspense>
    )
  }

  const pageContent = (() => {
    if (!targets) return null
    switch (page) {
      case 'today':
        return (
          <TodayPage
            date={date}
            onChangeDate={setDate}
            onOpenCalendar={openCalendar}
            onOpenDay={openDay}
            entries={entries ?? []}
            profile={profile}
            targets={targets}
            onAdd={(meal) => setAddState({ meal, mode: 'entry' })}
            onUpdateGrams={(id, grams) => void updateGrams(id, grams)}
            onDelete={(id) => void deleteEntry(id)}
            onOpenProducts={() => setPage('products')}
            onCopyDay={() => void copyDay()}
            onCopyMeal={(meal) => void copyMeal(meal)}
          />
        )
      case 'calendar':
        return <CalendarPage date={date} target={targets.calories} onOpenDay={openDay} />
      case 'recipes':
        return <RecipesPage onPick={pickRecipe} onToast={showToast} />
      case 'shopping':
        return <ShoppingPage onToast={showToast} />
      case 'planner':
        return (
          <PlannerPage
            date={date}
            onChangeDate={setDate}
            onOpenCalendar={openCalendar}
            plans={plans ?? []}
            targets={targets}
            onAdd={(meal) => setAddState({ meal, mode: 'plan' })}
            onToggle={(id, done) => void togglePlan(id, done)}
            onDelete={(id) => void deletePlan(id)}
            onUpdateGrams={(id, grams) => void updatePlanGrams(id, grams)}
            onToDiary={(plan) => void planToDiary(plan)}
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
            onChangeDate={setDate}
            onOpenCalendar={openCalendar}
            profile={profile}
            targets={targets}
            onToast={showToast}
          />
        )
      case 'profile':
        return (
          <ProfilePage
            key={profile.updatedAt}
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
          <div key={`${page}-${date}`} className="page-reveal">
            <Suspense fallback={<div role="status">Загрузка…</div>}>
              {pageContent}
            </Suspense>
          </div>
        </main>

        <nav className="bottom-nav" aria-label="Мобильная навигация"
          style={{ '--active-tab': activeTab } as CSSProperties}>
          <span className="nav-indicator" aria-hidden="true" />
          {MOBILE_PRIMARY.slice(0, 1).map((id) => {
            const item = NAV.find((nav) => nav.page === id)!
            const Icon = item.icon
            return (
              <button key={id} type="button" className={`bottom-nav-item ${page === id ? 'active' : ''}`}
                aria-current={page === id ? 'page' : undefined} onClick={() => setPage(id)}>
                <Icon size={21} /><span>{item.label}</span>
              </button>
            )
          })}
          <button type="button" className="bottom-add" aria-label="Добавить еду"
            onClick={() => setAddState({ meal: mealForNow(), mode: 'entry' })}>
            <Plus size={24} />
          </button>
          {MOBILE_PRIMARY.slice(1).map((id) => {
            const item = NAV.find((nav) => nav.page === id)!
            const Icon = item.icon
            return (
              <button key={id} type="button" className={`bottom-nav-item ${page === id ? 'active' : ''}`}
                aria-current={page === id ? 'page' : undefined} onClick={() => setPage(id)}>
                <Icon size={21} /><span>{item.label}</span>
              </button>
            )
          })}
          <button type="button" className={`bottom-nav-item ${MOBILE_MORE.includes(page) ? 'active' : ''}`}
            aria-haspopup="dialog" onClick={() => setMoreOpen(true)}>
            <Ellipsis size={21} /><span>Ещё</span>
          </button>
        </nav>
      </div>

      <Modal open={moreOpen} title="Разделы" onClose={() => setMoreOpen(false)} size="sm" className="more-menu">
        <div className="more-menu-list">
          {MOBILE_MORE.map((id) => {
            const item = NAV.find((nav) => nav.page === id)!
            const Icon = item.icon
            return (
              <button key={id} type="button" aria-current={page === id ? 'page' : undefined}
                onClick={() => { setPage(id); setMoreOpen(false) }}>
                <Icon size={20} /><span>{item.label}</span>
              </button>
            )
          })}
        </div>
      </Modal>

      {addState && (
        <Suspense fallback={<div role="status">Загрузка…</div>}>
        <AddFoodModal
          open
          meal={addState.meal}
          initialFood={addState.food}
          initialTab={addState.tab}
          onClose={() => setAddState(null)}
          onAdd={handleModalAdd}
        />
        </Suspense>
      )}

      {toast && (
        <div className="toast" role="status">
          <span>
            <Check size={15} />
          </span>
          {toast}
        </div>
      )}
    </div>
  )
}
