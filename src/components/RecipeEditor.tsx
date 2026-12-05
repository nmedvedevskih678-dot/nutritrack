import { useEffect, useMemo, useState } from 'react'
import { ChefHat, Plus, Search, Trash2, X } from 'lucide-react'
import Modal from './Modal'
import { useFoodSearch } from '../hooks/useFoodSearch'
import { createId } from '../lib/db'
import { emptyRecipe, ingredientFromFood, recipeComplete, recipeNutrition } from '../lib/recipes'
import { formatNumber, parseDecimal } from '../lib/format'
import { unitShort } from '../lib/units'
import type { Food, Recipe } from '../lib/types'

interface RecipeEditorProps {
  open: boolean
  recipe: Recipe | null
  onClose: () => void
  onSave: (recipe: Recipe) => Promise<void>
  onToast: (message: string) => void
}

export default function RecipeEditor({ open, recipe, onClose, onSave, onToast }: RecipeEditorProps) {
  const [draft, setDraft] = useState<Recipe>(() => emptyRecipe(createId()))
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [cookedInput, setCookedInput] = useState('')
  const { results, loading } = useFoodSearch(query, open && query.trim().length >= 2)

  useEffect(() => {
    if (!open) return
    const next = recipe ? { ...recipe, ingredients: recipe.ingredients.map((item) => ({ ...item })) } : emptyRecipe(createId())
    setDraft(next)
    setCookedInput(next.cookedWeightG ? String(next.cookedWeightG) : '')
    setQuery('')
    setError('')
  }, [open, recipe])

  const nutrition = useMemo(() => recipeNutrition(draft), [draft])
  const rawWeight = useMemo(() => draft.ingredients.reduce((sum, item) => sum + item.grams, 0), [draft.ingredients])

  const addIngredient = (food: Food) => {
    setDraft((current) => ({
      ...current,
      ingredients: [...current.ingredients, ingredientFromFood(food, 100)],
      rawWeightG: current.rawWeightG + 100,
    }))
    setQuery('')
  }

  const updateGrams = (index: number, grams: number) => {
    setDraft((current) => ({
      ...current,
      ingredients: current.ingredients.map((item, itemIndex) => (itemIndex === index ? { ...item, grams } : item)),
    }))
  }

  const removeIngredient = (index: number) => {
    setDraft((current) => ({ ...current, ingredients: current.ingredients.filter((_, itemIndex) => itemIndex !== index) }))
  }

  const save = async () => {
    if (busy) return
    if (!draft.name.trim()) {
      setError('Укажите название блюда.')
      return
    }
    if (!draft.ingredients.length) {
      setError('Добавьте хотя бы один ингредиент.')
      return
    }
    if (!draft.ingredients.some((item) => item.grams > 0)) {
      setError('Укажите граммы ингредиентов.')
      return
    }
    const cooked = parseDecimal(cookedInput)
    setBusy(true)
    setError('')
    try {
      await onSave({
        ...draft,
        name: draft.name.trim(),
        notes: draft.notes?.trim() || undefined,
        servings: Math.max(1, Math.round(draft.servings)),
        rawWeightG: rawWeight,
        cookedWeightG: Number.isFinite(cooked) && cooked > 0 ? cooked : null,
        updatedAt: new Date().toISOString(),
      })
      onToast('Рецепт сохранён')
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить рецепт.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      title={recipe ? 'Редактировать рецепт' : 'Новый рецепт'}
      subtitle="Ингредиенты, вес готового блюда и порции"
      onClose={onClose}
      size="lg"
      className="recipe-editor-modal"
    >
      <div className="recipe-editor">
        <div className="field-grid two">
          <label className="field">
            <span className="field-label">Название *</span>
            <input
              type="text"
              placeholder="Например, домашний суп"
              value={draft.name}
              onChange={(event) => setDraft({ ...draft, name: event.target.value })}
              autoFocus
            />
          </label>
          <label className="field">
            <span className="field-label">Порций</span>
            <input
              type="number"
              min="1"
              max="30"
              value={draft.servings}
              onChange={(event) => setDraft({ ...draft, servings: Math.max(1, Number(event.target.value) || 1) })}
            />
          </label>
        </div>

        <div className="ingredient-search">
          <label className="field">
            <span className="field-label">Добавить ингредиент</span>
            <div className="search-input">
              <Search size={17} />
              <input
                type="search"
                placeholder="Найти продукт…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              {loading && <span className="search-spinner" aria-label="Ищем" />}
            </div>
          </label>
          {query.trim().length >= 2 && (
            <div className="ingredient-results">
              {results.slice(0, 8).map((food) => (
                <button type="button" key={food.id} className="food-result" onClick={() => addIngredient(food)}>
                  <span className="food-result-main">
                    <strong>{food.name}</strong>
                    <small>
                      {formatNumber(food.kcal100, 0)} ккал · Б {formatNumber(food.protein100, 1)} · Ж{' '}
                      {formatNumber(food.fat100, 1)} · У {formatNumber(food.carbs100, 1)}
                    </small>
                  </span>
                  <Plus size={17} />
                </button>
              ))}
              {!results.length && !loading && <p className="muted-note">Ничего не найдено.</p>}
            </div>
          )}
        </div>

        <div className="ingredient-list">
          {draft.ingredients.map((ingredient, index) => (
            <div className="ingredient-row" key={`${ingredient.foodName}-${index}`}>
              <div className="ingredient-main">
                <strong>{ingredient.foodName}</strong>
                <small>
                  {formatNumber(ingredient.kcal100, 0)} ккал / 100 {unitShort(ingredient.unit)}
                </small>
              </div>
              <label className="grams-input">
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={ingredient.grams}
                  onChange={(event) => updateGrams(index, Math.max(0, Number(event.target.value) || 0))}
                  aria-label={`Граммы ${ingredient.foodName}`}
                />
                <span>{unitShort(ingredient.unit)}</span>
              </label>
              <button type="button" className="icon-button danger-ghost" onClick={() => removeIngredient(index)} aria-label={`Удалить ${ingredient.foodName}`}>
                <Trash2 size={15} />
              </button>
            </div>
          ))}
          {!draft.ingredients.length && (
            <div className="empty-inline">
              <ChefHat size={20} />
              <p>Добавьте продукты — калорийность и БЖУ посчитаются автоматически.</p>
            </div>
          )}
        </div>

        <div className="field-grid two">
          <label className="field">
            <span className="field-label">Вес сырых ингредиентов</span>
            <input type="text" value={`${formatNumber(rawWeight, 0)} г`} readOnly />
          </label>
          <label className="field">
            <span className="field-label">Вес готового блюда, г</span>
            <input
              type="number"
              min="0"
              step="1"
              placeholder={`Как сырой: ${formatNumber(rawWeight, 0)}`}
              value={cookedInput}
              onChange={(event) => setCookedInput(event.target.value)}
            />
          </label>
        </div>

        <div className="nutrition-preview">
          <div>
            <span>Всего</span>
            <strong>{formatNumber(nutrition.totals.kcal, 0)} ккал</strong>
            <small>
              Б {formatNumber(nutrition.totals.protein, 1)} · Ж {formatNumber(nutrition.totals.fat, 1)} · У{' '}
              {formatNumber(nutrition.totals.carbs, 1)}
            </small>
          </div>
          <div>
            <span>На 100 г</span>
            <strong>{formatNumber(nutrition.per100.kcal, 0)} ккал</strong>
            <small>
              Б {formatNumber(nutrition.per100.protein, 1)} · Ж {formatNumber(nutrition.per100.fat, 1)} · У{' '}
              {formatNumber(nutrition.per100.carbs, 1)}
            </small>
          </div>
          <div>
            <span>На порцию</span>
            <strong>{formatNumber(nutrition.perServing.kcal, 0)} ккал</strong>
            <small>
              {formatNumber(nutrition.effectiveWeightG / nutrition.servings, 0)} г · Б{' '}
              {formatNumber(nutrition.perServing.protein, 1)}
            </small>
          </div>
        </div>

        <label className="field">
          <span className="field-label">Заметка</span>
          <textarea
            rows={2}
            placeholder="Необязательно: особенности приготовления"
            value={draft.notes ?? ''}
            onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
          />
        </label>

        {error && <p className="form-error">{error}</p>}

        <div className="button-row">
          <button type="button" className="button primary" onClick={() => void save()} disabled={busy || !recipeComplete(draft)}>
            {busy ? 'Сохраняем…' : 'Сохранить рецепт'}
          </button>
          <button type="button" className="button ghost" onClick={onClose}>
            <X size={16} /> Отмена
          </button>
        </div>
      </div>
    </Modal>
  )
}
