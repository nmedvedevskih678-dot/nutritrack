import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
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
  RefreshCw,
  Settings,
  ShieldCheck,
  Sun,
  UserRound,
} from 'lucide-react'
import TodayPage from './pages/TodayPage'
import PlannerPage from './pages/PlannerPage'
import ProductsPage from './pages/ProductsPage'
import ReportPage from './pages/ReportPage'
import CalendarPage from './pages/CalendarPage'
import ProfilePage from './pages/ProfilePage'
import SettingsPage from './pages/SettingsPage'
import ProfileSetup from './components/ProfileSetup'
import { db, createId, defaultProfile, ensureSeeded, saveProfile, saveTheme } from './lib/db'
import { calculateTargets, nutritionForGrams } from './lib/nutrition'
import { dateKey } from './lib/date'
import { updateSW } from './lib/pwa'
import type { Food, Meal, PlanEntry, Profile, Theme } from './lib/types'

const AddFoodModal = lazy(() => import('./components/AddFoodModal'))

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

function initialTheme(): Theme {
  if (localStorage.getItem(THEME_REV_KEY) !== THEME_REV) return 'light'
  return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'
}

interface AddState {
  meal: Meal
  mode: 'entry' | 'plan'
  food?: Food
  tab?: 'search' | 'barcode' | 'custom'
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
  const [toast, setToast] = useState('')
  const [updateReady, setUpdateReady] = useState(false)
  const [addState, setAddState] = useState<AddState | null>(null)
  const toastTimer = useRef<number | null>(null)

  const profile = useLiveQuery(() => db.profile.get('me'), [])
  const entries = useLiveQuery(() => db.entries.where('date').equals(date).toArray(), [date])
  const plans = useLiveQuery(() => db.plans.where('date').equals(date).toArray(), [date])
  const weights = useLiveQuery(() => db.weights.orderBy('date').toArray(), [])
  const targets = profile ? calculateTargets(profile) : null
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
    const onUpdate = () => setUpdateReady(true)
    const onOffline = () => showToast('Приложение готово к офлайну')
    window.addEventListener('nutritrack:pwa-update', onUpdate)
    window.addEventListener('nutritrack:offline-ready', onOffline)
    return () => {
      window.removeEventListener('nutritrack:pwa-update', onUpdate)
      window.removeEventListener('nutritrack:offline-ready', onOffline)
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
      foodName: food.name,
      grams,
      kcal100: food.kcal100,
      protein100: food.protein100,
      fat100: food.fat100,
      carbs100: food.carbs100,
      ...nutrition,
      createdAt: new Date().toISOString(),
    })
  }

  const createPlan = async (food: Food, grams: number, meal: Meal, time?: string) => {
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
      ...nutrition,
      done: false,
      createdAt: new Date().toISOString(),
    })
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

  const deleteEntry = async (id: string) => {
    await db.entries.delete(id)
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
    await createEntry(
      {
        id: plan.foodId ?? plan.id,
        name: plan.foodName,
        source: 'custom',
        kcal100: plan.kcal100,
        protein100: plan.protein100,
        fat100: plan.fat100,
        carbs100: plan.carbs100,
        isCustom: false,
        cachedAt: new Date().toISOString(),
      },
      plan.grams,
      plan.meal,
    )
    await db.plans.update(plan.id, { done: true })
    showToast(`${plan.foodName} — в дневнике`)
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
          />
        )
      case 'calendar':
        return <CalendarPage date={date} target={targets.calories} onOpenDay={openDay} />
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

        {updateReady && (
          <div className="pwa-banner" role="status">
            <div>
              <strong>Доступно обновление</strong>
              <span>Обновите приложение, чтобы офлайн-режим работал в новой версии.</span>
            </div>
            <button type="button" className="button primary small" onClick={() => void updateSW(true)}>
              <RefreshCw size={15} />
              Обновить
            </button>
          </div>
        )}

        <main>{pageContent}</main>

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
        <Suspense fallback={null}>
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
