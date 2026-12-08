import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Barcode, Database, Plus, Search, Sparkles, Star, Store, Trash2 } from 'lucide-react'
import { useFoodSearch } from '../hooks/useFoodSearch'
import { db, deleteCustomFood, getInstalledPacks, toggleFoodFavorite } from '../lib/db'
import { STORE_INFO } from '../data/storePacks'
import { formatNumber } from '../lib/format'
import type { Food, StoreId } from '../lib/types'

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
  pack: 'Магазин',
}

type StoreFilter = 'all' | 'favorites' | StoreId

export default function ProductsPage({ onPick, onCreate, onScan, onToast }: ProductsPageProps) {
  const [query, setQuery] = useState('')
  const [storeFilter, setStoreFilter] = useState<StoreFilter>('all')
  const { results, loading, error, online } = useFoodSearch(query)
  const foodCount = useLiveQuery(() => db.foods.count(), [])
  const customCount = useLiveQuery(() => db.foods.filter((food) => food.isCustom).count(), [])
  const favoriteCount = useLiveQuery(() => db.foods.filter((food) => Boolean(food.isFavorite)).count(), [])
  const installedPacks = useLiveQuery(() => getInstalledPacks(), [])
  const allFoods = useLiveQuery(() => db.foods.toArray(), [])

  const visible = useMemo(() => {
    const source = query.trim() ? results : allFoods ?? []
    const filtered = source.filter((food) => {
      if (storeFilter === 'favorites') return Boolean(food.isFavorite)
      if (storeFilter !== 'all') return Boolean(food.stores?.includes(storeFilter))
      return true
    })
    return filtered
      .sort((a, b) => {
        if (Boolean(a.isFavorite) !== Boolean(b.isFavorite)) return a.isFavorite ? -1 : 1
        if (a.source === 'pack' && b.source !== 'pack') return -1
        if (b.source === 'pack' && a.source !== 'pack') return 1
        return a.name.localeCompare(b.name, 'ru')
      })
      .slice(0, query.trim() ? 100 : 80)
  }, [query, results, allFoods, storeFilter])

  const removeCustom = async (food: Food) => {
    if (!window.confirm(`Удалить «${food.name}» из своих продуктов?`)) return
    await deleteCustomFood(food.id)
    onToast('Продукт удалён')
  }

  const toggleFavorite = async (food: Food) => {
    await toggleFoodFavorite(food.id, !food.isFavorite)
    onToast(food.isFavorite ? 'Убрано из избранного' : 'Добавлено в избранное')
  }

  const activeStore = storeFilter !== 'all' && storeFilter !== 'favorites' ? STORE_INFO[storeFilter] : null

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
            {foodCount ?? 0} продуктов на устройстве, {customCount ?? 0} своих, {favoriteCount ?? 0} в избранном.
            Активные магазины: {installedPacks?.length ? installedPacks.map((id) => STORE_INFO[id].short).join(', ') : 'не выбраны'}.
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

      <div className="store-filters" role="group" aria-label="Фильтр по магазинам">
        <button
          type="button"
          className={storeFilter === 'all' ? 'active' : ''}
          onClick={() => setStoreFilter('all')}
        >
          <Store size={15} />
          Все
        </button>
        <button
          type="button"
          className={storeFilter === 'favorites' ? 'active' : ''}
          onClick={() => setStoreFilter('favorites')}
        >
          <Star size={15} />
          Избранное
        </button>
        {(installedPacks ?? []).map((id) => (
          <button
            key={id}
            type="button"
            className={storeFilter === id ? 'active' : ''}
            onClick={() => setStoreFilter(id)}
          >
            <span className="store-filter-dot" style={{ background: STORE_INFO[id].accent }} />
            {STORE_INFO[id].short}
          </button>
        ))}
      </div>

      <div className="products-search">
        <div className="search-input">
          <Search size={18} />
          <input
            type="search"
            placeholder={activeStore ? `Найти в «${activeStore.name}»` : 'Найти продукт по названию или бренду'}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {loading && <span className="search-spinner" aria-label="Ищем" />}
        </div>
        <div className="search-status">
          <span>
            {query.trim() ? `${visible.length} результатов` : activeStore ? activeStore.name : 'Свои продукты и базовая база'}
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
              <div className="product-badges">
                <span className={`source-badge source-${food.source}`}>{SOURCE_LABEL[food.source]}</span>
                {food.stores?.map((id) => (
                  <span className="store-badge" key={id}>
                    {STORE_INFO[id].short}
                  </span>
                ))}
              </div>
              <div className="product-card-actions">
                <button
                  type="button"
                  className={`icon-button favorite-button ${food.isFavorite ? 'active' : ''}`}
                  onClick={() => void toggleFavorite(food)}
                  aria-label={food.isFavorite ? `Убрать ${food.name} из избранного` : `Добавить ${food.name} в избранное`}
                >
                  <Star size={15} fill={food.isFavorite ? 'currentColor' : 'none'} />
                </button>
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
            </div>
            <h3>{food.name}</h3>
            <p>{food.brand || food.category || (food.barcode ? `Штрихкод ${food.barcode}` : 'Без бренда')}</p>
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
          <h2>{storeFilter === 'favorites' ? 'В избранном пока пусто' : 'Ничего не найдено'}</h2>
          <p>
            {storeFilter === 'favorites'
              ? 'Нажмите на звезду у продукта, чтобы быстро находить его здесь.'
              : 'Попробуйте другое название, выберите магазин или создайте свой продукт.'}
          </p>
          <button type="button" className="button primary" onClick={onCreate}>
            <Plus size={16} />
            Создать продукт
          </button>
        </div>
      )}
    </div>
  )
}
