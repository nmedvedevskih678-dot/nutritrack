import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Search, Trash2 } from 'lucide-react'
import Modal from './Modal'
import { useFoodSearch } from '../hooks/useFoodSearch'
import { createId, db } from '../lib/db'
import { formatNumber } from '../lib/format'
import { recipePer100, recipePerServing, recipeTotals } from '../lib/recipes'
import { displayQuantity, per100Label, quantityToGrams, unitLabel } from '../lib/units'
import type { Food, Recipe, RecipeIngredient } from '../lib/types'

interface RecipeModalProps {
  open: boolean
  recipe?: Recipe | null
  onClose: () => void
  onSave: (recipe: Recipe) => Promise<void>
}

function ingredientFromFood(food: Food, grams = 100): RecipeIngredient {
  return {
    id: createId(),
    foodId: food.id,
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
  }
}

export default function RecipeModal({ open, recipe, onClose, onSave }: RecipeModalProps) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [cookedGrams, setCookedGrams] = useState('500')
  const [servingGrams, setServingGrams] = useState('250')
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>([])
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { results, loading } = useFoodSearch(query, open && query.trim().length > 1)

  const quickFoods = useLiveQuery(async () => {
    if (!open) return []
    const foods = await db.foods.toArray()
    return foods
      .filter((food) => food.isFavorite || food.lastUsedAt)
      .sort((a, b) => {
        if (Boolean(a.isFavorite) !== Boolean(b.isFavorite)) return a.isFavorite ? -1 : 1
        return (b.lastUsedAt ?? '').localeCompare(a.lastUsedAt ?? '')
      })
      .slice(0, 10)
  }, [open])

  useEffect(() => {
    if (!open) return
    setName(recipe?.name ?? '')
    setDescription(recipe?.description ?? '')
    setCookedGrams(String(recipe?.cookedGrams ?? 500))
    setServingGrams(String(recipe?.servingGrams ?? 250))
    setIngredients(recipe?.ingredients ? recipe.ingredients.map((item) => ({ ...item })) : [])
    setQuery('')
    setError('')
    setBusy(false)
  }, [open, recipe])

  const draft = useMemo<Recipe>(
    () => ({
      id: recipe?.id ?? '',
      name,
      description,
      cookedGrams: Number(cookedGrams) || 0,
      servingGrams: Number(servingGrams) || 0,
      ingredients,
      createdAt: recipe?.createdAt ?? '',
      updatedAt: '',
    }),
    [recipe, name, description, cookedGrams, servingGrams, ingredients],
  )

  const totals = recipeTotals(draft)
  const per100 = recipePer100(draft)
  const perServing = recipePerServing(draft)
  const visible = query.trim() ? results : quickFoods ?? []

  const addFood = (food: Food) => {
    setIngredients((current) => [...current, ingredientFromFood(food)])
    setQuery('')
  }

  const updateGrams = (id: string, grams: number) => {
    setIngredients((current) =>
      current.map((item) => (item.id === id ? { ...item, grams } : item)),
    )
  }

  const save = async () => {
    if (busy) return
    if (!name.trim()) {
      setError('Укажите название блюда.')
      return
    }
    if (!ingredients.length) {
      setError('Добавьте хотя бы один ингредиент.')
      return
    }
    if (draft.cookedGrams <= 0 || draft.servingGrams <= 0) {
      setError('Укажите вес готового блюда и порции.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const now = new Date().toISOString()
      await onSave({
        ...draft,
        id: recipe?.id ?? createId(),
        name: name.trim(),
        description: description.trim() || undefined,
        createdAt: recipe?.createdAt ?? now,
        updatedAt: now,
      })
      onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      title={recipe ? 'Редактировать блюдо' : 'Новое блюдо'}
      subtitle="Соберите блюдо из продуктов — КБЖУ посчитается автоматически"
      onClose={onClose}
      size="lg"
      footer={
        <div className="modal-actions">
          <button type="button" className="button ghost" onClick={onClose}>
            Отмена
          </button>
          <button type="button" className="button primary" onClick={() => void save()} disabled={busy}>
            {busy ? 'Сохраняем…' : 'Сохранить блюдо'}
          </button>
        </div>
      }
    >
      <div className="recipe-form">
        <div className="field-grid two">
          <label className="field">
            <span className="field-label">Название</span>
            <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Например, домашний борщ" />
          </label>
          <label className="field">
            <span className="field-label">Описание</span>
            <input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Необязательно" />
          </label>
        </div>

        <div className="field-grid three">
          <label className="field">
            <span className="field-label">Вес готового блюда, г</span>
            <input type="number" min="1" max="10000" value={cookedGrams} onChange={(event) => setCookedGrams(event.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">Вес порции, г</span>
            <input type="number" min="1" max="5000" value={servingGrams} onChange={(event) => setServingGrams(event.target.value)} />
          </label>
          <div className="recipe-per-serving">
            <span>На порцию</span>
            <strong>{formatNumber(perServing.kcal, 0)} ккал</strong>
            <small>
              Б {formatNumber(perServing.protein, 1)} · Ж {formatNumber(perServing.fat, 1)} · У{' '}
              {formatNumber(perServing.carbs, 1)}
            </small>
          </div>
        </div>

        <div className="recipe-ingredients-head">
          <div>
            <span className="eyebrow">Состав</span>
            <h3>Ингредиенты</h3>
          </div>
          <span>{ingredients.length} шт.</span>
        </div>

        <div className="recipe-ingredient-list">
          {ingredients.map((ingredient) => (
            <div className="recipe-ingredient-row" key={ingredient.id}>
              <strong>{ingredient.foodName}</strong>
              <label className="grams-input">
                <input
                  type="number"
                  min={ingredient.unit === 'piece' ? '0.5' : '1'}
                  max="5000"
                  step={ingredient.unit === 'piece' ? '0.5' : '1'}
                  value={
                    ingredient.unit === 'piece'
                      ? displayQuantity(ingredient.grams, ingredient.unit, ingredient.pieceGrams)
                      : ingredient.grams
                  }
                  onChange={(event) => {
                    const value = Number(event.target.value) || 0
                    updateGrams(
                      ingredient.id,
                      ingredient.unit === 'piece'
                        ? quantityToGrams(value, ingredient.unit, ingredient.pieceGrams)
                        : value,
                    )
                  }}
                  aria-label={`${ingredient.unit === 'piece' ? 'Количество' : ingredient.unit === 'ml' ? 'Миллилитры' : 'Граммы'} ${ingredient.foodName}`}
                />
                <span>{unitLabel(ingredient.unit)}</span>
              </label>
              <button
                type="button"
                className="icon-button danger-ghost"
                onClick={() => setIngredients((current) => current.filter((item) => item.id !== ingredient.id))}
                aria-label={`Удалить ${ingredient.foodName}`}
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
          {!ingredients.length && <p className="muted-note">Добавьте продукты из поиска ниже.</p>}
        </div>

        <div className="recipe-search">
          <div className="search-input">
            <Search size={18} />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Найти продукт для блюда"
            />
            {loading && <span className="search-spinner" aria-label="Ищем" />}
          </div>
          <div className="recipe-search-results">
            {visible.slice(0, 12).map((food) => (
              <button type="button" className="recipe-add-food" key={food.id} onClick={() => addFood(food)}>
                <span>
                  <strong>{food.name}</strong>
                  <small>
                    {formatNumber(food.kcal100, 0)} ккал/{per100Label(food.unit)} · Б {formatNumber(food.protein100, 1)}
                  </small>
                </span>
                <Plus size={16} />
              </button>
            ))}
            {query.trim() && !visible.length && !loading && <p className="muted-note">Ничего не найдено.</p>}
          </div>
        </div>

        <div className="recipe-summary">
          <div>
            <span>Всего</span>
            <strong>{formatNumber(totals.kcal, 0)} ккал</strong>
          </div>
          <div>
            <span>На 100 г</span>
            <strong>{formatNumber(per100.kcal, 0)} ккал</strong>
          </div>
          <div>
            <span>БЖУ на порцию</span>
            <strong>
              {formatNumber(perServing.protein, 1)} / {formatNumber(perServing.fat, 1)} /{' '}
              {formatNumber(perServing.carbs, 1)}
            </strong>
          </div>
        </div>

        {error && <p className="form-error">{error}</p>}
      </div>
    </Modal>
  )
}
