import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChefHat, Pencil, Plus, Search, Star, Trash2 } from 'lucide-react'
import { db, deleteRecipe } from '../lib/db'
import { recipeNutrition, recipeToFood } from '../lib/recipes'
import { formatNumber } from '../lib/format'
import type { Food, Recipe } from '../lib/types'

interface RecipesPanelProps {
  onPick: (food: Food) => void
  onCreate: () => void
  onEdit: (recipe: Recipe) => void
  onToast: (message: string) => void
}

export default function RecipesPanel({ onPick, onCreate, onEdit, onToast }: RecipesPanelProps) {
  const [query, setQuery] = useState('')
  const recipes = useLiveQuery(() => db.recipes.orderBy('name').toArray(), []) ?? []

  const visible = useMemo(() => {
    const term = query.trim().toLocaleLowerCase('ru-RU')
    if (!term) return recipes
    return recipes.filter((recipe) => recipe.name.toLocaleLowerCase('ru-RU').includes(term))
  }, [query, recipes])

  const toggleFavorite = async (recipe: Recipe) => {
    await db.recipes.update(recipe.id, { isFavorite: !recipe.isFavorite })
  }

  const remove = async (recipe: Recipe) => {
    if (!window.confirm(`Удалить рецепт «${recipe.name}»? Записи в дневнике останутся.`)) return
    await deleteRecipe(recipe.id)
    onToast('Рецепт удалён')
  }

  return (
    <section className="recipes-panel">
      <div className="recipes-toolbar">
        <div className="search-input">
          <Search size={18} />
          <input
            type="search"
            placeholder="Найти рецепт"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <button type="button" className="button primary" onClick={onCreate}>
          <Plus size={16} /> Новый рецепт
        </button>
      </div>

      <div className="recipe-grid">
        {visible.map((recipe) => {
          const nutrition = recipeNutrition(recipe)
          return (
            <article className="recipe-card" key={recipe.id}>
              <div className="recipe-card-top">
                <span className="source-badge source-recipe">Рецепт</span>
                <div className="recipe-card-actions">
                  <button
                    type="button"
                    className={`icon-button ${recipe.isFavorite ? 'is-favorite' : ''}`}
                    onClick={() => void toggleFavorite(recipe)}
                    aria-label={recipe.isFavorite ? 'Убрать из избранного' : 'В избранное'}
                  >
                    <Star size={16} />
                  </button>
                  <button type="button" className="icon-button" onClick={() => onEdit(recipe)} aria-label={`Редактировать ${recipe.name}`}>
                    <Pencil size={15} />
                  </button>
                  <button type="button" className="icon-button danger-ghost" onClick={() => void remove(recipe)} aria-label={`Удалить ${recipe.name}`}>
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
              <h3>{recipe.name}</h3>
              <p>
                {recipe.ingredients.length} ингр. · {recipe.servings} порц. ·{' '}
                {formatNumber(nutrition.effectiveWeightG, 0)} г готового
              </p>
              <div className="recipe-macros">
                <span>
                  <strong>{formatNumber(nutrition.per100.kcal, 0)}</strong> ккал / 100 г
                </span>
                <span>Б {formatNumber(nutrition.per100.protein, 1)}</span>
                <span>Ж {formatNumber(nutrition.per100.fat, 1)}</span>
                <span>У {formatNumber(nutrition.per100.carbs, 1)}</span>
              </div>
              <div className="recipe-serving">
                Порция: {formatNumber(nutrition.perServing.kcal, 0)} ккал ·{' '}
                {formatNumber(nutrition.effectiveWeightG / nutrition.servings, 0)} г
              </div>
              <button type="button" className="button secondary full-width" onClick={() => onPick(recipeToFood(recipe))}>
                <Plus size={15} /> Добавить в дневник
              </button>
            </article>
          )
        })}
      </div>

      {!visible.length && (
        <div className="empty-state">
          <ChefHat size={26} />
          <h2>{recipes.length ? 'Ничего не найдено' : 'Рецептов пока нет'}</h2>
          <p>
            {recipes.length
              ? 'Попробуйте другое название.'
              : 'Создайте блюдо из продуктов — приложение посчитает калории и БЖУ на 100 г и на порцию.'}
          </p>
          {!recipes.length && (
            <button type="button" className="button primary" onClick={onCreate}>
              <Plus size={16} /> Создать рецепт
            </button>
          )}
        </div>
      )}
    </section>
  )
}
