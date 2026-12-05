import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Barcode, ChefHat, Database, Plus, Search, Sparkles, Star, Trash2 } from 'lucide-react'
import { useFoodSearch } from '../hooks/useFoodSearch'
import { useQuickFoods } from '../hooks/useQuickFoods'
import { db, deleteCustomFood, saveRecipe, toggleFavorite } from '../lib/db'
import { STARTER_FOODS } from '../data/starterFoods'
import { formatNumber } from '../lib/format'
import type { Food, Recipe } from '../lib/types'
import RecipesPanel from '../components/RecipesPanel'
import RecipeEditor from '../components/RecipeEditor'

interface ProductsPageProps {
  onPick: (food: Food) => void
  onCreate: () => void
  onScan: () => void
  onToast: (message: string) => void
}

const SOURCE_LABEL: Record<Food['source'], string> = {
  starter: 'База',
  off: 'Open Food Facts',
  custom: 'Мой продукт',
  recipe: 'Рецепт',
}

export default function ProductsPage({ onPick, onCreate, onScan, onToast }: ProductsPageProps) {
  const [tab, setTab] = useState<'catalog' | 'recipes'>('catalog')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Recipe | 'new' | null>(null)
  const { results, loading, error, online } = useFoodSearch(query)
  const foodCount = useLiveQuery(() => db.foods.filter((food) => food.source !== 'recipe').count(), [])
  const recipeCount = useLiveQuery(() => db.foods.filter((food) => food.source === 'recipe').count(), [])
  const customCount = useLiveQuery(() => db.foods.filter((food) => food.isCustom).count(), [])
  const customFoods = useLiveQuery(
    () => db.foods.filter((food) => food.isCustom && food.source !== 'recipe').reverse().sortBy('cachedAt'),
    [],
  )
  const quickFoods = useQuickFoods(8)
  const prefs = useLiveQuery(() => db.foodPrefs.toArray(), []) ?? []
  const favoriteIds = useMemo(() => new Set(prefs.filter((pref) => pref.favorite).map((pref) => pref.id)), [prefs])

  const visible = useMemo(() => {
    if (query.trim()) return results
    const basics = STARTER_FOODS.slice(0, 14)
    const seen = new Set<string>()
    return [...quickFoods, ...(customFoods ?? []), ...basics].filter((food) => {
      if (seen.has(food.id)) return false
      seen.add(food.id)
      return true
    })
  }, [query, results, customFoods, quickFoods])

  const removeCustom = async (food: Food) => {
    if (!window.confirm(`Удалить «${food.name}» из своих продуктов?`)) return
    await deleteCustomFood(food.id)
    onToast('Продукт удалён')
  }

  const save = async (recipe: Recipe) => {
    await saveRecipe(recipe)
  }

  return (
    <div className="page products-page">
      <section className="products-hero">
        <div>
          <span className="eyebrow">
            <Database size={14} />
            Каталог
          </span>
          <h1>{tab === 'catalog' ? 'База продуктов' : 'Рецепты'}</h1>
          <p>
            {tab === 'catalog'
              ? `${foodCount ?? 0} продуктов на устройстве, ${customCount ?? 0} своих. Готовые блюда — во вкладке «Рецепты» (${recipeCount ?? 0}). Полная база Open Food Facts подгружается по запросу и сохраняется для офлайна.`
              : 'Соберите блюдо из продуктов — калории и БЖУ посчитаются на 100 г и на порцию.'}
          </p>
        </div>
        <div className="products-actions">
          {tab === 'catalog' ? (
            <>
              <button type="button" className="button primary" onClick={onCreate}>
                <Plus size={16} /> Свой продукт
              </button>
              <button type="button" className="button secondary" onClick={onScan}>
                <Barcode size={16} /> Сканер
              </button>
            </>
          ) : (
            <button type="button" className="button primary" onClick={() => setEditing('new')}>
              <ChefHat size={16} /> Новый рецепт
            </button>
          )}
        </div>
      </section>

      <div className="page-tabs" role="tablist" aria-label="Каталог и рецепты">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'catalog'}
          className={tab === 'catalog' ? 'active' : ''}
          onClick={() => setTab('catalog')}
        >
          <Database size={15} /> Каталог
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'recipes'}
          className={tab === 'recipes' ? 'active' : ''}
          onClick={() => setTab('recipes')}
        >
          <ChefHat size={15} /> Рецепты{recipeCount ? ` · ${recipeCount}` : ''}
        </button>
      </div>

      {tab === 'recipes' ? (
        <RecipesPanel
          onPick={onPick}
          onCreate={() => setEditing('new')}
          onEdit={(recipe) => setEditing(recipe)}
          onToast={onToast}
        />
      ) : (
        <>
          <div className="products-search">
            <div className="search-input">
              <Search size={18} />
              <input
                type="search"
                placeholder="Найти продукт по названию или бренду"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              {loading && <span className="search-spinner" aria-label="Ищем" />}
            </div>
            <div className="search-status">
              <span>{query.trim() ? `${visible.length} результатов` : 'Избранное, недавние и база'}</span>
              <span className={online ? 'online-dot' : 'offline-dot'}>
                {online ? 'Open Food Facts доступен' : 'Офлайн-режим'}
              </span>
            </div>
            {error && <p className="form-error">Сетевой поиск недоступен: {error}</p>}
          </div>

          <div className="product-grid">
            {visible.map((food) => (
              <article className="product-card" key={food.id}>
                <div className="product-card-top">
                  <span className={`source-badge source-${food.source}`}>{SOURCE_LABEL[food.source]}</span>
                  {food.unit === 'ml' && <span className="unit-badge">мл</span>}
                  <div className="product-card-actions">
                    <button
                      type="button"
                      className={`icon-button ${favoriteIds.has(food.id) ? 'is-favorite' : ''}`}
                      onClick={() => void toggleFavorite(food.id)}
                      aria-label={favoriteIds.has(food.id) ? 'Убрать из избранного' : 'В избранное'}
                    >
                      <Star size={15} />
                    </button>
                    {food.isCustom && food.source !== 'recipe' && (
                      <button
                        type="button"
                        className="icon-button danger-ghost"
                        onClick={() => void removeCustom(food)}
                        aria-label={`Удалить ${food.name}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>
                <h3>{food.name}</h3>
                <p>{food.brand || (food.barcode ? `Штрихкод ${food.barcode}` : 'Без бренда')}</p>
                <div className="product-macros">
                  <span>
                    <strong>{formatNumber(food.kcal100, 0)}</strong> ккал
                  </span>
                  <span>Б {formatNumber(food.protein100, 1)}</span>
                  <span>Ж {formatNumber(food.fat100, 1)}</span>
                  <span>У {formatNumber(food.carbs100, 1)}</span>
                </div>
                <button type="button" className="button secondary full-width" onClick={() => onPick(food)}>
                  <Plus size={15} /> Добавить в дневник
                </button>
              </article>
            ))}
          </div>

          {!visible.length && !loading && (
            <div className="empty-state">
              <Sparkles size={26} />
              <h2>Ничего не найдено</h2>
              <p>Попробуйте другое название или создайте свой продукт с нужной калорийностью.</p>
              <button type="button" className="button primary" onClick={onCreate}>
                <Plus size={16} /> Создать продукт
              </button>
            </div>
          )}
        </>
      )}

      <RecipeEditor
        open={editing !== null}
        recipe={editing === 'new' || editing === null ? null : editing}
        onClose={() => setEditing(null)}
        onSave={save}
        onToast={onToast}
      />
    </div>
  )
}
