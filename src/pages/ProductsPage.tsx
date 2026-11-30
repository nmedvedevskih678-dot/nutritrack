import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Barcode, Database, Plus, Search, Sparkles, Trash2 } from 'lucide-react'
import { useFoodSearch } from '../hooks/useFoodSearch'
import { db, deleteCustomFood } from '../lib/db'
import { STARTER_FOODS } from '../data/starterFoods'
import { formatNumber } from '../lib/format'
import type { Food } from '../lib/types'

interface ProductsPageProps {
  onPick: (food: Food) => void
  onCreate: () => void
  onScan: () => void
  onToast: (message: string) => void
}

const SOURCE_LABEL = {
  starter: 'База',
  off: 'Open Food Facts',
  custom: 'Мой продукт',
}

export default function ProductsPage({ onPick, onCreate, onScan, onToast }: ProductsPageProps) {
  const [query, setQuery] = useState('')
  const { results, loading, error, online } = useFoodSearch(query)
  const foodCount = useLiveQuery(() => db.foods.count(), [])
  const customCount = useLiveQuery(() => db.foods.filter((food) => food.isCustom).count(), [])
  const customFoods = useLiveQuery(
    () => db.foods.filter((food) => food.isCustom).reverse().sortBy('cachedAt'),
    [],
  )

  const visible = useMemo(() => {
    if (query.trim()) return results
    const custom = [...(customFoods ?? [])]
    const basics = STARTER_FOODS.slice(0, 14)
    const seen = new Set<string>()
    return [...custom, ...basics].filter((food) => {
      if (seen.has(food.id)) return false
      seen.add(food.id)
      return true
    })
  }, [query, results, customFoods])

  const removeCustom = async (food: Food) => {
    if (!window.confirm(`Удалить «${food.name}» из своих продуктов?`)) return
    await deleteCustomFood(food.id)
    onToast('Продукт удалён')
  }

  return (
    <div className="page products-page">
      <section className="products-hero">
        <div>
          <span className="eyebrow">
            <Database size={14} />
            Каталог
          </span>
          <h1>База продуктов</h1>
          <p>
            {foodCount ?? 0} продуктов на устройстве, {customCount ?? 0} своих. Полная база Open Food Facts
            подгружается по запросу и сохраняется для офлайна.
          </p>
        </div>
        <div className="products-actions">
          <button type="button" className="button primary" onClick={onCreate}>
            <Plus size={16} />
            Свой продукт
          </button>
          <button type="button" className="button secondary" onClick={onScan}>
            <Barcode size={16} />
            Сканер
          </button>
        </div>
      </section>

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
          <span>
            {query.trim() ? `${visible.length} результатов` : 'Свои продукты и базовая база'}
          </span>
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
              {food.isCustom && (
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
              <Plus size={15} />
              Добавить в дневник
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
            <Plus size={16} />
            Создать продукт
          </button>
        </div>
      )}
    </div>
  )
}
