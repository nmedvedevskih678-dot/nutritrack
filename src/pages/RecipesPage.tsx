import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { BookOpen, ChefHat, Copy, Pencil, Plus, ShoppingBasket, Trash2, UtensilsCrossed } from 'lucide-react'
import RecipeModal from '../components/RecipeModal'
import { createId, db, deleteRecipe, saveRecipe } from '../lib/db'
import { formatNumber } from '../lib/format'
import { recipePer100, recipePerServing, recipeTotals } from '../lib/recipes'
import { STARTER_RECIPES } from '../data/starterRecipes'
import { unitLabel } from '../lib/units'
import { addRecipeToShopping } from '../lib/shopping'
import type { Recipe } from '../lib/types'

interface RecipesPageProps {
  onPick: (recipe: Recipe) => void
  onToast: (message: string) => void
}

export default function RecipesPage({ onPick, onToast }: RecipesPageProps) {
  const recipes = useLiveQuery(() => db.recipes.orderBy('createdAt').reverse().toArray(), [])
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Recipe | null>(null)

  const openCreate = () => {
    setEditing(null)
    setModalOpen(true)
  }

  const openEdit = (recipe: Recipe) => {
    setEditing(recipe)
    setModalOpen(true)
  }

  const remove = async (recipe: Recipe) => {
    if (!window.confirm(`Удалить «${recipe.name}»?`)) return
    await deleteRecipe(recipe.id)
    onToast('Блюдо удалено')
  }

  const copyFromBook = async (recipe: Recipe) => {
    const now = new Date().toISOString()
    const copy: Recipe = {
      ...recipe,
      id: createId(),
      isStarter: false,
      ingredients: recipe.ingredients.map((ingredient) => ({ ...ingredient, id: createId() })),
      steps: recipe.steps ? [...recipe.steps] : undefined,
      createdAt: now,
      updatedAt: now,
    }
    await saveRecipe(copy)
    onToast('Рецепт сохранён в «Мои блюда»')
  }

  const addToShopping = async (recipe: Recipe) => {
    const count = await addRecipeToShopping(recipe)
    onToast(count ? 'Ингредиенты добавлены в покупки' : 'В рецепте нет ингредиентов')
  }

  return (
    <div className="page recipes-page">
      <section className="recipes-hero">
        <div>
          <span className="eyebrow">
            <ChefHat size={14} />
            Мои блюда
          </span>
          <h1>Готовьте из продуктов</h1>
          <p>
            Соберите блюдо из ингредиентов, укажите выход и порцию. Приложение посчитает КБЖУ и добавит блюдо
            в дневник одной кнопкой.
          </p>
        </div>
        <button type="button" className="button primary" onClick={openCreate}>
          <Plus size={16} />
          Новое блюдо
        </button>
      </section>

      <section className="recipe-block">
        <div className="recipe-block-head">
          <div>
            <span className="eyebrow">Мои блюда</span>
            <h2>Свои рецепты</h2>
          </div>
          <span className="recipe-block-count">{recipes?.length ?? 0}</span>
        </div>

        <div className="recipe-grid">
          {(recipes ?? []).map((recipe) => {
            const totals = recipeTotals(recipe)
            const per100 = recipePer100(recipe)
            const perServing = recipePerServing(recipe)
            return (
              <article className="recipe-card" key={recipe.id}>
                <div className="recipe-card-top">
                  <span className="recipe-card-icon">
                    <UtensilsCrossed size={18} />
                  </span>
                  <span className="recipe-card-count">{recipe.ingredients.length} ингр.</span>
                </div>
                <h2>{recipe.name}</h2>
                {recipe.description && <p>{recipe.description}</p>}
                <div className="recipe-card-stats">
                  <div>
                    <span>На порцию</span>
                    <strong>{formatNumber(perServing.kcal, 0)} ккал</strong>
                    <small>
                      Б {formatNumber(perServing.protein, 1)} · Ж {formatNumber(perServing.fat, 1)} · У{' '}
                      {formatNumber(perServing.carbs, 1)}
                    </small>
                  </div>
                  <div>
                    <span>На 100 г</span>
                    <strong>{formatNumber(per100.kcal, 0)} ккал</strong>
                    <small>{formatNumber(recipe.cookedGrams, 0)} г всего</small>
                  </div>
                </div>
                <div className="recipe-card-foot">
                  <button type="button" className="button secondary" onClick={() => onPick(recipe)}>
                    <Plus size={15} />
                    В дневник
                  </button>
                  <button type="button" className="button secondary" onClick={() => void addToShopping(recipe)}>
                    <ShoppingBasket size={15} />
                    В покупки
                  </button>
                  <button type="button" className="icon-button" onClick={() => openEdit(recipe)} aria-label={`Редактировать ${recipe.name}`}>
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-button danger-ghost"
                    onClick={() => void remove(recipe)}
                    aria-label={`Удалить ${recipe.name}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
                <p className="recipe-card-total">Всего {formatNumber(totals.kcal, 0)} ккал</p>
              </article>
            )
          })}
        </div>

        {!recipes?.length && (
          <div className="empty-state">
            <ChefHat size={26} />
            <h2>Пока нет своих блюд</h2>
            <p>Создайте первое блюдо или сохраните готовый рецепт из книги ниже.</p>
            <button type="button" className="button primary" onClick={openCreate}>
              <Plus size={16} />
              Создать блюдо
            </button>
          </div>
        )}
      </section>

      <section className="recipe-block recipe-book">
        <div className="recipe-block-head">
          <div>
            <span className="eyebrow">
              <BookOpen size={14} />
              Книга рецептов
            </span>
            <h2>Домашняя еда из ингредиентов</h2>
            <p>Готовые блюда с составом и пошаговым приготовлением. Можно добавить в дневник или сохранить себе.</p>
          </div>
          <span className="recipe-block-count">{STARTER_RECIPES.length}</span>
        </div>

        <div className="recipe-grid">
          {STARTER_RECIPES.map((recipe) => {
            const perServing = recipePerServing(recipe)
            return (
              <article className="recipe-card recipe-book-card" key={recipe.id}>
                <div className="recipe-card-top">
                  <span className="recipe-card-icon">
                    <BookOpen size={18} />
                  </span>
                  <span className="recipe-card-count">{recipe.ingredients.length} ингр.</span>
                </div>
                <h2>{recipe.name}</h2>
                {recipe.description && <p>{recipe.description}</p>}
                <div className="recipe-card-stats">
                  <div>
                    <span>На порцию</span>
                    <strong>{formatNumber(perServing.kcal, 0)} ккал</strong>
                    <small>
                      Б {formatNumber(perServing.protein, 1)} · Ж {formatNumber(perServing.fat, 1)} · У{' '}
                      {formatNumber(perServing.carbs, 1)}
                    </small>
                  </div>
                  <div>
                    <span>Выход</span>
                    <strong>{formatNumber(recipe.cookedGrams, 0)} г</strong>
                    <small>{recipe.steps?.length ?? 0} шагов</small>
                  </div>
                </div>
                <details className="recipe-details">
                  <summary>Состав и приготовление</summary>
                  <ul>
                    {recipe.ingredients.map((ingredient) => (
                      <li key={ingredient.id}>
                        <span>{ingredient.foodName}</span>
                        <strong>
                          {formatNumber(ingredient.grams, 0)} {unitLabel(ingredient.unit)}
                        </strong>
                      </li>
                    ))}
                  </ul>
                  {recipe.steps?.length ? (
                    <ol>
                      {recipe.steps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ol>
                  ) : null}
                </details>
                <div className="recipe-card-foot">
                  <button type="button" className="button primary" onClick={() => onPick(recipe)}>
                    <Plus size={15} />
                    В дневник
                  </button>
                  <button type="button" className="button secondary" onClick={() => void addToShopping(recipe)}>
                    <ShoppingBasket size={15} />
                    В покупки
                  </button>
                  <button type="button" className="button secondary" onClick={() => void copyFromBook(recipe)}>
                    <Copy size={15} />
                    Себе
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      </section>


      {modalOpen && <RecipeModal
        key={editing?.id ?? 'new'}
        open={modalOpen}
        recipe={editing}
        onClose={() => setModalOpen(false)}
        onSave={async (recipe) => {
          await saveRecipe(recipe)
          onToast(editing ? 'Блюдо обновлено' : 'Блюдо добавлено')
        }}
      />}
    </div>
  )
}
