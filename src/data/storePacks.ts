import type { Food, StoreId } from '../lib/types'
import { inferFoodUnit, inferPieceGrams, unitLabel } from '../lib/units'
import { CORE_GROCERY_ROWS, CORE_GROCERY_STORES, type GroceryRow } from './coreGrocery'
import { PEREKRESTOK_ICE_CREAM_ROWS, type IceCreamRow } from './perekrestokIceCream'

export interface StorePackInfo {
  id: StoreId
  name: string
  short: string
  description: string
  accent: string
}

export const STORE_PACKS: StorePackInfo[] = [
  {
    id: 'perekrestok',
    name: 'Перекрёсток',
    short: 'Перекрёсток',
    description: 'Полный основной ассортимент: молочка, хлеб, мясо, рыба, овощи, бакалея, мороженое и готовая еда.',
    accent: '#2f7d4a',
  },
  {
    id: 'lavka',
    name: 'Лавка',
    short: 'Лавка',
    description: 'Полный основной ассортимент: готовая еда, молочка, выпечка, снеки и напитки.',
    accent: '#7c4dff',
  },
  {
    id: 'samokat',
    name: 'Самокат',
    short: 'Самокат',
    description: 'Полный основной ассортимент: завтраки, боулы, сэндвичи, молочка, снеки и напитки.',
    accent: '#ff5a3c',
  },
  {
    id: 'dixy',
    name: 'Дикси',
    short: 'Дикси',
    description: 'Продукты на каждый день, готовая еда, снеки и напитки.',
    accent: '#e30613',
  },
  {
    id: 'vkusno',
    name: 'Вкусно и точка',
    short: 'Вкусно и точка',
    description: 'Основное меню: бургеры, роллы, картофель, соусы, напитки и десерты.',
    accent: '#e8a11c',
  },
]

export const STORE_INFO: Record<StoreId, StorePackInfo> = Object.fromEntries(
  STORE_PACKS.map((store) => [store.id, store]),
) as Record<StoreId, StorePackInfo>

interface PackFoodOptions {
  brand?: string
  barcode?: string
  category?: string
  fiber?: number
  sugar?: number
  sodium?: number
  servingLabel?: string
  pieceGrams?: number
  stores?: StoreId[]
  aliases?: string[]
  sourceUrl?: string
}

function packFood(
  store: StoreId,
  id: string,
  name: string,
  servingGrams: number,
  kcal: number,
  protein: number,
  fat: number,
  carbs: number,
  options: PackFoodOptions = {},
): Food {
  const factor = 100 / Math.max(servingGrams, 1)
  const round1 = (value: number) => Math.round(value * 10) / 10
  const pieceGrams = options.pieceGrams ?? inferPieceGrams(name, servingGrams)
  const unit = pieceGrams ? 'piece' : inferFoodUnit(name, options.category)
  return {
    id: `pack-${store}-${id}`,
    name,
    brand: options.brand,
    barcode: options.barcode,
    source: 'pack',
    sourceId: id,
    kcal100: round1(kcal * factor),
    protein100: round1(protein * factor),
    fat100: round1(fat * factor),
    carbs100: round1(carbs * factor),
    fiber100: options.fiber !== undefined ? round1(options.fiber * factor) : undefined,
    sugar100: options.sugar !== undefined ? round1(options.sugar * factor) : undefined,
    sodium100: options.sodium !== undefined ? round1(options.sodium * factor) : undefined,
    servingGrams,
    servingLabel: options.servingLabel,
    unit,
    pieceGrams,
    isCustom: false,
    cachedAt: new Date().toISOString(),
    stores: options.stores ?? [store],
    packIds: options.stores ?? [store],
    aliases:
      options.aliases ??
      (options.brand === 'Lays'
        ? ['Лейс', "Lay's"]
        : options.brand === 'Lipton'
          ? ['Липтон']
          : options.brand === 'Neo'
            ? ['Нео']
            : undefined),
    category: options.category,
    packId: store,
    packVersion: 1,
    verifiedAt: '2026-12-01',
    sourceUrl: options.sourceUrl ?? (store === 'vkusno' ? 'https://vkusnoitochka.ru/menu' : undefined),
  }
}

const coreGrocery = ([name, grams, kcal, protein, fat, carbs, category, aliases]: GroceryRow, index: number) =>
  packFood('perekrestok', `core-${String(index + 1).padStart(3, '0')}`, name, grams, kcal, protein, fat, carbs, {
    category,
    aliases,
    servingLabel: `${grams} ${unitLabel(inferFoodUnit(name, category))}`,
    stores: CORE_GROCERY_STORES,
  })

/** Общий продуктовый ассортимент для Перекрёстка, Лавки, Самоката и Дикси. */
export const CORE_GROCERY_PACK: Food[] = CORE_GROCERY_ROWS.map(coreGrocery)

const vkusno = (id: string, name: string, grams: number, kcal: number, p: number, f: number, c: number, options: PackFoodOptions = {}) =>
  packFood('vkusno', id, name, grams, kcal, p, f, c, { category: 'Меню', ...options })

export const VKUSNO_PACK: Food[] = [
  // Бургеры и роллы
  vkusno('gamburger', 'Гамбургер', 97, 250, 12, 10, 28, { category: 'Бургеры и роллы', servingLabel: '1 шт.' }),
  vkusno('cheeseburger', 'Чизбургер', 109, 300, 15, 13, 30, { category: 'Бургеры и роллы', servingLabel: '1 шт.' }),
  vkusno('double-cheeseburger', 'Двойной чизбургер', 158, 450, 25, 25, 33, { category: 'Бургеры и роллы', servingLabel: '1 шт.' }),
  vkusno('triple-cheeseburger', 'Тройной Чизбургер Три Сыра', 202, 600, 36, 36, 34, { category: 'Бургеры и роллы', servingLabel: '1 шт.' }),
  vkusno('grand', 'Гранд', 193, 590, 29, 32, 45, { category: 'Бургеры и роллы', servingLabel: '1 шт.' }),
  vkusno('double-grand', 'Двойной Гранд', 272, 780, 42, 45, 48, { category: 'Бургеры и роллы', servingLabel: '1 шт.' }),
  vkusno('grand-deluxe', 'Гранд Де Люкс', 240, 650, 30, 37, 46, { category: 'Бургеры и роллы', servingLabel: '1 шт.' }),
  vkusno('big-hit', 'Биг Хит', 216, 620, 30, 35, 48, { category: 'Бургеры и роллы', servingLabel: '1 шт.' }),
  vkusno('double-big-hit', 'Двойной Биг Хит', 284, 820, 45, 50, 52, { category: 'Бургеры и роллы', servingLabel: '1 шт.' }),
  vkusno('big-hit-bacon', 'Биг Хит Бекон', 221, 620, 32, 38, 42, { category: 'Бургеры и роллы', servingLabel: '1 шт.' }),
  vkusno('big-special', 'Биг Спешиал', 326, 740, 36, 42, 56, { category: 'Бургеры и роллы', servingLabel: '1 шт.' }),
  vkusno('double-big-special', 'Двойной Биг Спешиал', 433, 1000, 55, 60, 62, { category: 'Бургеры и роллы', servingLabel: '1 шт.' }),
  vkusno('big-special-junior', 'Биг Спешиал Джуниор', 222, 500, 25, 27, 40, { category: 'Бургеры и роллы', servingLabel: '1 шт.' }),
  vkusno('big-special-three-cheese', 'Биг Спешиал Три сыра', 344, 750, 38, 44, 52, { category: 'Бургеры и роллы', servingLabel: '1 шт.' }),
  vkusno('chickenburger', 'Чикенбургер', 127, 360, 18, 16, 36, { category: 'Бургеры и роллы', servingLabel: '1 шт.' }),
  vkusno('chicken-hit', 'Чикен Хит', 190, 480, 24, 24, 42, { category: 'Бургеры и роллы', servingLabel: '1 шт.' }),
  vkusno('chicken-premier', 'Чикен Премьер', 221, 550, 27, 27, 46, { category: 'Бургеры и роллы', servingLabel: '1 шт.' }),
  vkusno('big-chicken', 'Биг Чикен Бургер', 313, 680, 35, 34, 58, { category: 'Бургеры и роллы', servingLabel: '1 шт.' }),
  vkusno('fish-burger', 'Фиш Бургер', 130, 330, 15, 14, 36, { category: 'Бургеры и роллы', servingLabel: '1 шт.', aliases: ['Филе-о-Фиш'] }),
  vkusno('double-fish', 'Двойной Фиш Бургер', 191, 500, 24, 24, 44, { category: 'Бургеры и роллы', servingLabel: '1 шт.' }),
  vkusno('caesar-roll', 'Цезарь Ролл', 195, 450, 25, 20, 40, { category: 'Бургеры и роллы', servingLabel: '1 шт.' }),
  vkusno('big-special-roll', 'Биг Спешиал Ролл', 226, 560, 28, 30, 44, { category: 'Бургеры и роллы', servingLabel: '1 шт.' }),
  vkusno('big-special-roll-three-cheese', 'Биг Спешиал Ролл Три сыра', 265, 650, 30, 38, 48, { category: 'Бургеры и роллы', servingLabel: '1 шт.' }),
  vkusno('shrimp-roll', 'Шримп Ролл', 160, 380, 18, 18, 38, { category: 'Бургеры и роллы', servingLabel: '1 шт.' }),
  vkusno('shamoni-beef', 'Шамони бургер', 280, 700, 35, 40, 50, { category: 'Бургеры и роллы', servingLabel: '1 шт.' }),
  vkusno('shamoni-chicken', 'Шамони бургер с курицей', 281, 620, 32, 32, 52, { category: 'Бургеры и роллы', servingLabel: '1 шт.' }),
  vkusno('molang-beef', 'Моланг Желтый Бургер', 230, 540, 28, 28, 44, { category: 'Бургеры и роллы', servingLabel: '1 шт.' }),
  vkusno('molang-chicken', 'Моланг Желтый Бургер с курицей', 231, 480, 26, 24, 44, { category: 'Бургеры и роллы', servingLabel: '1 шт.' }),
  vkusno('big-hit-pair', 'Пара Биг Хит', 456, 1240, 60, 70, 96, { category: 'Бургеры и роллы', servingLabel: '1 набор' }),
  vkusno('big-tasty', 'Биг Тейсти', 220, 620, 30, 38, 42, { category: 'Бургеры и роллы', servingLabel: '1 шт.' }),

  // Картофель, снеки и салаты
  vkusno('nuggets-4', 'Наггетсы, 4 шт.', 70, 170, 10, 9, 12, { category: 'Картофель и снеки', servingLabel: '4 шт.' }),
  vkusno('nuggets-6', 'Наггетсы, 6 шт.', 100, 250, 15, 14, 18, { category: 'Картофель и снеки', servingLabel: '6 шт.' }),
  vkusno('nuggets-9', 'Наггетсы, 9 шт.', 150, 375, 22, 21, 27, { category: 'Картофель и снеки', servingLabel: '9 шт.' }),
  vkusno('fries-small', 'Картофель фри, маленький', 80, 230, 3, 11, 30, { category: 'Картофель и снеки', servingLabel: 'мал.' }),
  vkusno('fries-medium', 'Картофель фри, средний', 115, 330, 4, 16, 43, { category: 'Картофель и снеки', servingLabel: 'сред.' }),
  vkusno('fries-large', 'Картофель фри, большой', 150, 430, 5, 21, 56, { category: 'Картофель и снеки', servingLabel: 'бол.' }),
  vkusno('fries-double', 'Картофель фри Двойной', 220, 630, 7, 31, 82, { category: 'Картофель и снеки', servingLabel: 'двойной' }),
  vkusno('country-potato', 'Картофель по-деревенски', 140, 280, 4, 12, 38, { category: 'Картофель и снеки', servingLabel: 'порция' }),
  vkusno('country-potato-double', 'Картофель по-деревенски Двойной', 330, 660, 9, 28, 90, { category: 'Картофель и снеки', servingLabel: 'двойной' }),
  vkusno('truffle-fries', 'Картофель Фри с Трюфельным сыром', 150, 520, 7, 30, 55, { category: 'Картофель и снеки', servingLabel: 'порция' }),
  vkusno('truffle-country', 'Картофель по-деревенски с Трюфельным сыром', 205, 430, 7, 22, 55, { category: 'Картофель и снеки', servingLabel: 'порция' }),
  vkusno('chicken-breast', 'Куриная грудка', 92, 190, 25, 9, 4, { category: 'Картофель и снеки', servingLabel: '1 шт.' }),
  vkusno('strips-3', 'Стрипсы, 3 шт.', 120, 330, 20, 20, 20, { category: 'Картофель и снеки', servingLabel: '3 шт.' }),
  vkusno('wings-3', 'Куриные Крылышки, 3 шт.', 120, 330, 24, 24, 8, { category: 'Картофель и снеки', servingLabel: '3 шт.' }),
  vkusno('shrimp-4', 'Большие Креветки, 4 шт.', 80, 180, 24, 8, 4, { category: 'Картофель и снеки', servingLabel: '4 шт.' }),
  vkusno('camembert-4', 'Сырные треугольники Камамбер, 4 шт.', 120, 360, 14, 26, 20, { category: 'Картофель и снеки', servingLabel: '4 шт.' }),
  vkusno('wasabi-balls', 'Хрустящие васаби-шарики', 10, 50, 1, 3, 5, { category: 'Картофель и снеки', servingLabel: 'порция' }),
  vkusno('caesar-salad', 'Салат Цезарь', 156, 250, 15, 17, 10, { category: 'Салаты', servingLabel: 'порция' }),
  vkusno('caesar-shrimp-salad', 'Салат Цезарь с креветками', 146, 230, 18, 14, 8, { category: 'Салаты', servingLabel: 'порция' }),
  vkusno('carrot-sticks', 'Морковные палочки', 80, 30, 0.7, 0.2, 7, { category: 'Салаты', servingLabel: 'порция' }),
  vkusno('veg-salad', 'Овощной салат', 96, 80, 2, 5, 7, { category: 'Салаты', servingLabel: 'порция' }),
  vkusno('apple-slices', 'Яблочные дольки', 80, 42, 0.3, 0.2, 11, { category: 'Салаты', servingLabel: 'порция' }),
  vkusno('snack-box', 'Снек Бокс', 250, 400, 15, 18, 45, { category: 'Картофель и снеки', servingLabel: '1 бокс' }),
  vkusno('medium-box', 'Средний Бокс', 350, 600, 20, 25, 75, { category: 'Картофель и снеки', servingLabel: '1 бокс' }),
  vkusno('big-box', 'Большой Бокс', 500, 900, 30, 40, 110, { category: 'Картофель и снеки', servingLabel: '1 бокс' }),
  vkusno('mega-box', 'Мега Бокс', 800, 1500, 50, 75, 160, { category: 'Картофель и снеки', servingLabel: '1 бокс' }),

  // Соусы
  vkusno('sauce-cheese', 'Соус Сырный', 25, 70, 1, 6, 2, { category: 'Соусы', servingLabel: '25 г' }),
  vkusno('sauce-bbq', 'Соус Барбекю', 25, 45, 0, 0, 11, { category: 'Соусы', servingLabel: '25 г' }),
  vkusno('sauce-sweet-sour', 'Соус Кисло-сладкий', 25, 40, 0, 0, 10, { category: 'Соусы', servingLabel: '25 г' }),
  vkusno('sauce-garlic', 'Соус Чесночный', 25, 80, 1, 8, 2, { category: 'Соусы', servingLabel: '25 г' }),
  vkusno('sauce-french-onion', 'Соус луковый по-французски', 25, 60, 0.5, 5, 3, { category: 'Соусы', servingLabel: '25 г' }),
  vkusno('sauce-cheese-jalapeno', 'Соус Сырный с халапеньо', 25, 70, 1, 6, 3, { category: 'Соусы', servingLabel: '25 г' }),
  vkusno('sauce-thousand-island', 'Соус 1000 островов', 25, 80, 0.5, 7, 4, { category: 'Соусы', servingLabel: '25 г' }),
  vkusno('sauce-mustard', 'Соус Горчичный', 25, 40, 0, 3, 3, { category: 'Соусы', servingLabel: '25 г' }),
  vkusno('sauce-ketchup', 'Кетчуп', 25, 30, 0, 0, 7, { category: 'Соусы', servingLabel: '25 г' }),
  vkusno('sauce-sweet-chili', 'Соус Сладкий чили', 25, 40, 0, 0, 10, { category: 'Соусы', servingLabel: '25 г' }),
  vkusno('sauce-caesar', 'Соус Цезарь', 25, 90, 1, 9, 2, { category: 'Соусы', servingLabel: '25 г' }),
  vkusno('olive-oil', 'Оливковое масло', 10, 90, 0, 10, 0, { category: 'Соусы', servingLabel: '10 г' }),
  vkusno('seasoning-provence', 'Приправа «Прованские травы — сметана»', 2.5, 5, 0.2, 0.3, 0.6, { category: 'Соусы', servingLabel: '2,5 г' }),
  vkusno('seasoning-bbq', 'Приправа «Пикантное барбекю»', 2.5, 5, 0.2, 0.2, 0.8, { category: 'Соусы', servingLabel: '2,5 г' }),

  // Напитки
  vkusno('americano-small', 'Американо, маленький', 200, 2, 0.1, 0, 0.3, { category: 'Напитки', servingLabel: '0,2 л' }),
  vkusno('americano-medium', 'Американо, средний', 300, 3, 0.1, 0, 0.4, { category: 'Напитки', servingLabel: '0,3 л' }),
  vkusno('dobry-cola', 'Добрый Кола', 330, 140, 0, 0, 35, { category: 'Напитки', servingLabel: '0,33 л' }),
  vkusno('dobry-cola-zero', 'Добрый Кола без сахара', 330, 0, 0, 0, 0, { category: 'Напитки', servingLabel: '0,33 л' }),
  vkusno('fizz-cherry', 'Физз Черноголовка Вишня', 330, 150, 0, 0, 37, { category: 'Напитки', servingLabel: '0,33 л' }),
  vkusno('dobry-orange', 'Добрый Апельсин', 330, 160, 0, 0, 40, { category: 'Напитки', servingLabel: '0,33 л' }),
  vkusno('dobry-lemon-lime', 'Добрый Лимон-Лайм', 330, 150, 0, 0, 37, { category: 'Напитки', servingLabel: '0,33 л' }),
  vkusno('orange-juice', 'Апельсиновый сок', 300, 135, 2, 0, 31, { category: 'Напитки', servingLabel: '0,3 л' }),
  vkusno('apple-juice', 'Яблочный сок', 300, 138, 0.3, 0, 34, { category: 'Напитки', servingLabel: '0,3 л' }),
  vkusno('lipton-green', 'Липтон Зеленый', 330, 90, 0, 0, 22, { category: 'Напитки', servingLabel: '0,33 л' }),
  vkusno('lipton-lemon', 'Липтон Лимон', 330, 100, 0, 0, 25, { category: 'Напитки', servingLabel: '0,33 л' }),
  vkusno('alpine-punch', 'Альпийский пунш', 330, 180, 0, 0, 45, { category: 'Напитки', servingLabel: '0,33 л' }),
  vkusno('lavender-raf', 'Лавандовый Раф', 300, 250, 6, 14, 25, { category: 'Напитки', servingLabel: '0,3 л' }),
  vkusno('popcorn-cappuccino', 'Капучино Попкорн', 324, 220, 6, 9, 28, { category: 'Напитки', servingLabel: '0,32 л' }),
  vkusno('popcorn-latte', 'Латте Попкорн', 324, 230, 7, 9, 30, { category: 'Напитки', servingLabel: '0,32 л' }),
  vkusno('macadamia-hot-chocolate', 'Горячий шоколад орех Макадамия', 320, 300, 7, 13, 38, { category: 'Напитки', servingLabel: '0,32 л' }),
  vkusno('orange-bumble', 'Горячий апельсиновый Бамбл', 294, 210, 3, 4, 42, { category: 'Напитки', servingLabel: '0,3 л' }),
  vkusno('berry-taro-latte', 'Ягодный Таро Латте', 275, 240, 5, 8, 38, { category: 'Напитки', servingLabel: '0,28 л' }),
  vkusno('frappe-caramel', 'Фраппе Карамельный', 400, 280, 5, 10, 42, { category: 'Напитки', servingLabel: '0,4 л' }),
  vkusno('frappe-strawberry', 'Фраппе Клубничный', 400, 260, 4, 8, 42, { category: 'Напитки', servingLabel: '0,4 л' }),
  vkusno('cappuccino', 'Капучино', 300, 120, 6, 6, 10, { category: 'Напитки', servingLabel: '0,3 л' }),
  vkusno('latte', 'Латте', 300, 180, 9, 9, 14, { category: 'Напитки', servingLabel: '0,3 л' }),
  vkusno('double-espresso', 'Двойной Эспрессо', 70, 5, 0.3, 0, 0.5, { category: 'Напитки', servingLabel: '70 мл' }),
  vkusno('raf', 'Раф', 300, 250, 6, 18, 18, { category: 'Напитки', servingLabel: '0,3 л' }),
  vkusno('flat-white', 'Флэт Уайт', 300, 180, 9, 10, 12, { category: 'Напитки', servingLabel: '0,3 л' }),
  vkusno('vienna-coffee', 'Венский кофе', 300, 220, 5, 12, 24, { category: 'Напитки', servingLabel: '0,3 л' }),
  vkusno('hot-chocolate', 'Горячий Шоколад', 300, 280, 7, 12, 36, { category: 'Напитки', servingLabel: '0,3 л' }),
  vkusno('coffee-glace', 'Кофе Глясе', 300, 200, 5, 9, 24, { category: 'Напитки', servingLabel: '0,3 л' }),
  vkusno('milkshake-chocolate', 'Молочный Коктейль Шоколадный', 300, 330, 9, 9, 54, { category: 'Напитки', servingLabel: '0,3 л' }),
  vkusno('milkshake-strawberry', 'Молочный Коктейль Клубничный', 300, 320, 8, 8, 54, { category: 'Напитки', servingLabel: '0,3 л' }),
  vkusno('milkshake-vanilla', 'Молочный Коктейль Ванильный', 300, 320, 8, 8, 54, { category: 'Напитки', servingLabel: '0,3 л' }),
  vkusno('almond-cappuccino', 'Миндальный Капучино', 300, 140, 5, 7, 14, { category: 'Напитки', servingLabel: '0,3 л' }),
  vkusno('coconut-cappuccino', 'Кокосовый Капучино', 300, 150, 4, 8, 15, { category: 'Напитки', servingLabel: '0,3 л' }),
  vkusno('almond-latte', 'Миндальный Латте', 300, 200, 6, 10, 20, { category: 'Напитки', servingLabel: '0,3 л' }),
  vkusno('coconut-latte', 'Кокосовый Латте', 300, 210, 5, 11, 21, { category: 'Напитки', servingLabel: '0,3 л' }),
  vkusno('almond-flat-white', 'Миндальный Флэт Уайт', 300, 200, 6, 10, 19, { category: 'Напитки', servingLabel: '0,3 л' }),
  vkusno('coconut-flat-white', 'Кокосовый Флэт Уайт', 300, 210, 5, 11, 20, { category: 'Напитки', servingLabel: '0,3 л' }),
  vkusno('lime-ginger-tea', 'Чай зеленый Лайм-имбирь', 400, 50, 0, 0, 12, { category: 'Напитки', servingLabel: '0,4 л' }),
  vkusno('tropical-tea', 'Чай черный Тропические фрукты', 400, 60, 0, 0, 15, { category: 'Напитки', servingLabel: '0,4 л' }),
  vkusno('thyme-tea', 'Чай черный с чабрецом', 400, 40, 0, 0, 10, { category: 'Напитки', servingLabel: '0,4 л' }),
  vkusno('earl-grey', 'Чай Черный Эрл Грей', 300, 40, 0, 0, 10, { category: 'Напитки', servingLabel: '0,3 л' }),
  vkusno('black-tea', 'Чай черный', 300, 2, 0, 0, 0.5, { category: 'Напитки', servingLabel: '0,3 л' }),
  vkusno('green-tea', 'Чай зеленый', 300, 2, 0, 0, 0.5, { category: 'Напитки', servingLabel: '0,3 л' }),
  vkusno('water-still', 'Артезианская вода Черноголовка негазированная', 500, 0, 0, 0, 0, { category: 'Напитки', servingLabel: '0,5 л' }),
  vkusno('water-sparkling', 'Питьевая вода Черноголовка газированная', 500, 0, 0, 0, 0, { category: 'Напитки', servingLabel: '0,5 л' }),
  vkusno('cola-05', 'Кола, 0,5 л', 500, 210, 0, 0, 53, { category: 'Напитки', servingLabel: '0,5 л' }),
  vkusno('cola-zero-05', 'Кола зеро, 0,5 л', 500, 0, 0, 0, 0, { category: 'Напитки', servingLabel: '0,5 л' }),
  vkusno('sprite-05', 'Спрайт, 0,5 л', 500, 225, 0, 0, 56, { category: 'Напитки', servingLabel: '0,5 л' }),
  vkusno('fanta-05', 'Фанта, 0,5 л', 500, 240, 0, 0, 60, { category: 'Напитки', servingLabel: '0,5 л' }),
  vkusno('coffee', 'Кофе, 0,2 л', 200, 80, 3, 3, 10, { category: 'Напитки', servingLabel: '0,2 л' }),
  vkusno('tea', 'Чай, 0,3 л', 300, 60, 0, 0, 15, { category: 'Напитки', servingLabel: '0,3 л' }),

  // Десерты
  vkusno('ice-cream', 'Мороженое', 100, 200, 4, 10, 24, { category: 'Десерты', servingLabel: '1 шт.' }),
  vkusno('cherry-pie', 'Пирожок Вишневый', 80, 280, 4, 12, 40, { category: 'Десерты', servingLabel: '1 шт.' }),
  vkusno('mcflurry', 'Макфлури', 150, 350, 7, 12, 54, { category: 'Десерты', servingLabel: '1 шт.' }),
  vkusno('profiterole', 'Пирожное Профитроль карамельный', 40, 180, 3, 9, 22, { category: 'Десерты', servingLabel: '1 шт.' }),
  vkusno('whoopie-pie', 'Пирожное Вупи пай', 60, 250, 3, 12, 33, { category: 'Десерты', servingLabel: '1 шт.' }),
  vkusno('cherry-crumble', 'Вишневый крамбл', 80, 300, 4, 14, 40, { category: 'Десерты', servingLabel: '1 шт.' }),
  vkusno('raspberry-fondant', 'Пирожок Фондан-малина', 79, 280, 4, 13, 38, { category: 'Десерты', servingLabel: '1 шт.' }),
  vkusno('ice-deluxe-caramel', 'Айс Де Люкс Карамель', 203, 330, 6, 12, 48, { category: 'Десерты', servingLabel: '1 шт.' }),
  vkusno('ice-deluxe-blueberry', 'Айс Де Люкс Черника', 199, 310, 6, 11, 46, { category: 'Десерты', servingLabel: '1 шт.' }),
  vkusno('ice-deluxe-strawberry', 'Айс Де Люкс Клубника', 200, 320, 6, 11, 48, { category: 'Десерты', servingLabel: '1 шт.' }),
  vkusno('ice-deluxe-chocolate', 'Айс Де Люкс Шоколад', 201, 340, 7, 13, 48, { category: 'Десерты', servingLabel: '1 шт.' }),
  vkusno('ice-cream-strawberry', 'Мороженое Клубника', 172, 250, 4, 10, 36, { category: 'Десерты', servingLabel: '1 шт.' }),
  vkusno('ice-cream-caramel', 'Мороженое Карамель', 175, 260, 4, 10, 38, { category: 'Десерты', servingLabel: '1 шт.' }),
  vkusno('ice-cream-chocolate', 'Мороженое Шоколад', 173, 270, 5, 11, 38, { category: 'Десерты', servingLabel: '1 шт.' }),
  vkusno('waffle-cone', 'Вафельный рожок', 98, 230, 4, 9, 34, { category: 'Десерты', servingLabel: '1 шт.' }),
  vkusno('nuts-condensed-milk', 'Орешки со сгущенным молоком', 88, 400, 6, 18, 54, { category: 'Десерты', servingLabel: '1 шт.' }),
  vkusno('salted-caramel-cupcake', 'Капкейк Солёная карамель', 95, 380, 5, 18, 50, { category: 'Десерты', servingLabel: '1 шт.' }),
  vkusno('tvorozhnik', 'Творожник', 70, 220, 7, 8, 28, { category: 'Десерты', servingLabel: '1 шт.' }),
  vkusno('raspberry-white-choc-cookie', 'Печенье Малина-белый шоколад', 75, 350, 5, 16, 46, { category: 'Десерты', servingLabel: '1 шт.' }),
  vkusno('choc-chip-cookie', 'Печенье шоколадное с кусочками шоколада', 70, 340, 5, 16, 44, { category: 'Десерты', servingLabel: '1 шт.' }),
  vkusno('apple-pie-premium', 'Премиальный Яблочный пирог', 145, 420, 5, 20, 55, { category: 'Десерты', servingLabel: '1 шт.' }),
  vkusno('classic-cheesecake', 'Чизкейк Классический', 125, 380, 6, 22, 40, { category: 'Десерты', servingLabel: '1 шт.' }),
  vkusno('strawberry-cheesecake', 'Клубничный Чизкейк', 119, 360, 6, 20, 39, { category: 'Десерты', servingLabel: '1 шт.' }),
  vkusno('choc-tart-cherry', 'Шоколадный тарт с вишней', 120, 420, 6, 24, 48, { category: 'Десерты', servingLabel: '1 шт.' }),
  vkusno('chocolate-cake', 'Торт Шоколадный', 112, 400, 5, 22, 46, { category: 'Десерты', servingLabel: '1 шт.' }),
  vkusno('raspberry-tartlet', 'Малиновая тарталетка', 120, 350, 5, 18, 42, { category: 'Десерты', servingLabel: '1 шт.' }),
  vkusno('macaron', 'Макарони', 16, 70, 1, 3, 9, { category: 'Десерты', servingLabel: '1 шт.' }),
  vkusno('croissant', 'Круассан', 62, 240, 5, 12, 28, { category: 'Десерты', servingLabel: '1 шт.' }),
  vkusno('chocolate-croissant', 'Шоколадный круассан', 72, 290, 6, 15, 33, { category: 'Десерты', servingLabel: '1 шт.' }),

  // Кафе
  vkusno('tuna-ciabatta', 'Чиабатта с тунцом', 168, 380, 22, 15, 38, { category: 'Кафе', servingLabel: '1 шт.' }),
  vkusno('ham-cheese-ciabatta', 'Чиабатта с ветчиной и сыром', 212, 450, 25, 20, 40, { category: 'Кафе', servingLabel: '1 шт.' }),
  vkusno('ham-cheese-croissant', 'Круассан с ветчиной и сыром', 126, 330, 14, 19, 26, { category: 'Кафе', servingLabel: '1 шт.' }),

  // Комбо
  vkusno('winter-shamoni-beef', 'Зимнее Комбо с Шамони Бургер', 800, 1100, 45, 55, 90, { category: 'Комбо', servingLabel: '1 набор' }),
  vkusno('winter-shamoni-chicken', 'Зимнее Комбо с Шамони Бургер с курицей', 800, 1000, 40, 48, 88, { category: 'Комбо', servingLabel: '1 набор' }),
  vkusno('winter-big-hit', 'Зимнее Комбо с Биг Хит', 800, 1050, 45, 50, 95, { category: 'Комбо', servingLabel: '1 набор' }),
  vkusno('winter-chicken-premier', 'Зимнее Комбо с Чикен Премьер', 800, 980, 42, 45, 92, { category: 'Комбо', servingLabel: '1 набор' }),
  vkusno('winter-grand', 'Зимнее Комбо с Гранд', 800, 1050, 43, 50, 90, { category: 'Комбо', servingLabel: '1 набор' }),
  vkusno('winter-big-special', 'Зимнее Комбо с Биг Спешиал', 800, 1150, 50, 55, 98, { category: 'Комбо', servingLabel: '1 набор' }),
]

const perekrestok = (id: string, name: string, grams: number, kcal: number, p: number, f: number, c: number, options: PackFoodOptions = {}) =>
  packFood('perekrestok', id, name, grams, kcal, p, f, c, options)

const perekrestokIceCream = ([name, grams, kcal, p, f, c]: IceCreamRow, index: number) =>
  perekrestok(`ice-${String(index + 1).padStart(3, '0')}`, name, grams, kcal, p, f, c, {
    category: 'Мороженое',
    servingLabel: `${grams} г`,
  })

export const PEREKRESTOK_PACK: Food[] = [
  perekrestok('milk-32', 'Молоко 3,2%', 100, 60, 3, 3.2, 4.7, { brand: 'Простоквашино', category: 'Молочное' }),
  perekrestok('kefir-1', 'Кефир 1%', 100, 40, 3, 1, 4, { brand: 'Домик в деревне', category: 'Молочное' }),
  perekrestok('tvorog-5', 'Творог 5%', 100, 121, 16, 5, 3, { brand: 'Савушкин', category: 'Молочное' }),
  perekrestok('smetana-20', 'Сметана 20%', 100, 206, 2.8, 20, 3.2, { brand: 'Простоквашино', category: 'Молочное' }),
  perekrestok('yogurt-25', 'Йогурт натуральный 2,5%', 100, 60, 3, 2.5, 6, { brand: 'Активиа', category: 'Молочное' }),
  perekrestok('cheese-russian', 'Сыр российский 50%', 100, 350, 25, 27, 0, { brand: 'Мираторг', category: 'Молочное' }),
  perekrestok('butter-825', 'Масло сливочное 82,5%', 100, 748, 0.5, 82.5, 0.8, { brand: 'Простоквашино', category: 'Молочное' }),
  perekrestok('eggs', 'Яйца куриные', 100, 157, 13, 11, 1, { category: 'Молочное' }),
  perekrestok('bread-borodinsky', 'Хлеб бородинский', 100, 210, 6, 1, 42, { category: 'Хлеб' }),
  perekrestok('baguette', 'Батон нарезной', 100, 260, 8, 3, 50, { category: 'Хлеб' }),
  perekrestok('croissant', 'Круассан', 100, 406, 8, 21, 45, { category: 'Хлеб' }),
  perekrestok('buckwheat', 'Гречка', 100, 343, 13, 3, 62, { category: 'Бакалея' }),
  perekrestok('rice', 'Рис', 100, 344, 7, 1, 78, { category: 'Бакалея' }),
  perekrestok('pasta', 'Макароны', 100, 350, 12, 1, 70, { category: 'Бакалея' }),
  perekrestok('oats', 'Овсяные хлопья', 100, 370, 13, 7, 60, { category: 'Бакалея' }),
  perekrestok('flour', 'Мука пшеничная', 100, 364, 10, 1, 76, { category: 'Бакалея' }),
  perekrestok('sugar', 'Сахар', 100, 400, 0, 0, 100, { category: 'Бакалея' }),
  perekrestok('chicken-fillet', 'Куриное филе', 100, 165, 31, 3.6, 0, { brand: 'Петелинка', category: 'Мясо' }),
  perekrestok('minced-beef', 'Фарш говяжий', 100, 250, 18, 20, 0, { category: 'Мясо' }),
  perekrestok('sausages', 'Сосиски молочные', 100, 300, 10, 27, 2, { brand: 'Мираторг', category: 'Мясо' }),
  perekrestok('pelmeni', 'Пельмени', 100, 275, 12, 12, 30, { brand: 'Сам Самыч', category: 'Заморозка' }),
  perekrestok('vareniki', 'Вареники с картофелем', 100, 220, 7, 3, 42, { category: 'Заморозка' }),
  perekrestok('rotisserie-chicken', 'Курица гриль', 100, 190, 25, 9, 0, { category: 'Готовая еда' }),
  perekrestok('olivier', 'Салат Оливье', 100, 180, 5, 14, 8, { category: 'Готовая еда' }),
  perekrestok('borscht', 'Борщ', 100, 45, 2, 2, 5, { category: 'Готовая еда' }),
  perekrestok('soup', 'Суп куриный', 100, 55, 3, 2, 6, { category: 'Готовая еда' }),
  perekrestok('pizza', 'Пицца Маргарита', 100, 250, 10, 10, 30, { category: 'Готовая еда' }),
  perekrestok('salmon', 'Лосось', 100, 208, 20, 13, 0, { category: 'Рыба' }),
  perekrestok('tuna', 'Тунец консервированный', 100, 110, 25, 1, 0, { category: 'Рыба' }),
  perekrestok('apples', 'Яблоки', 100, 52, 0.3, 0.2, 14, { category: 'Овощи и фрукты' }),
  perekrestok('bananas', 'Бананы', 100, 89, 1.1, 0.3, 23, { category: 'Овощи и фрукты' }),
  perekrestok('oranges', 'Апельсины', 100, 47, 0.9, 0.1, 12, { category: 'Овощи и фрукты' }),
  perekrestok('cucumbers', 'Огурцы', 100, 15, 0.7, 0.1, 3.6, { category: 'Овощи и фрукты' }),
  perekrestok('tomatoes', 'Помидоры', 100, 18, 0.9, 0.2, 3.9, { category: 'Овощи и фрукты' }),
  perekrestok('potatoes', 'Картофель', 100, 77, 2, 0.1, 17, { category: 'Овощи и фрукты' }),
  perekrestok('carrots', 'Морковь', 100, 41, 0.9, 0.2, 10, { category: 'Овощи и фрукты' }),
  perekrestok('onions', 'Лук', 100, 40, 1.1, 0.1, 9, { category: 'Овощи и фрукты' }),
  perekrestok('cabbage', 'Капуста', 100, 25, 1.3, 0.1, 6, { category: 'Овощи и фрукты' }),
  perekrestok('frozen-vegetables', 'Овощная смесь замороженная', 100, 40, 2, 0.5, 7, { category: 'Заморозка' }),
  perekrestok('ice-cream', 'Мороженое пломбир', 100, 200, 4, 10, 24, { category: 'Снеки' }),
  perekrestok('chocolate', 'Шоколад молочный', 100, 540, 7, 30, 58, { category: 'Снеки' }),
  perekrestok('cookies', 'Печенье овсяное', 100, 450, 7, 18, 65, { category: 'Снеки' }),
  perekrestok('juice', 'Сок апельсиновый', 100, 45, 0.7, 0.1, 10, { category: 'Напитки' }),
  perekrestok('water', 'Вода питьевая', 100, 0, 0, 0, 0, { category: 'Напитки' }),
  perekrestok('coffee', 'Кофе чёрный', 100, 0, 0, 0, 0, { category: 'Напитки' }),
  perekrestok('neo-greek-classic-125', 'Греческий йогурт классический, 125 г', 125, 85, 10, 2.5, 5.8, { brand: 'Neo', category: 'Молочное', servingLabel: '125 г', stores: ['perekrestok', 'lavka', 'samokat'], sourceUrl: 'https://brand-neo.ru/products/grecheskij-jogurt-klassicheskij-125g/' }),
  perekrestok('neo-greek-peach-125', 'Греческий йогурт персик, 125 г', 125, 106, 8.5, 2.1, 13.1, { brand: 'Neo', category: 'Молочное', servingLabel: '125 г', stores: ['perekrestok', 'lavka', 'samokat'], sourceUrl: 'https://brand-neo.ru/products/grecheskij-jogurt-persikovyj/' }),
  perekrestok('neo-greek-classic-230', 'Греческий йогурт классический, 230 г', 230, 156, 18.4, 4.6, 10.6, { brand: 'Neo', category: 'Молочное', servingLabel: '230 г', stores: ['perekrestok', 'lavka', 'samokat'], sourceUrl: 'https://brand-neo.ru/products/grecheskij-jogurt-klassicheskij-230g/' }),
  perekrestok('neo-drink-classic-260', 'Питьевой йогурт классический, 260 г', 260, 177, 20.8, 5.2, 12, { brand: 'Neo', category: 'Молочное', servingLabel: '260 г', stores: ['perekrestok', 'lavka', 'samokat'], sourceUrl: 'https://brand-neo.ru/products/pitevoj-jogurt-klassicheskij-260g/' }),
  perekrestok('neo-drink-mango-raspberry-260', 'Питьевой йогурт манго-малина, 260 г', 260, 221, 17.7, 4.4, 27.3, { brand: 'Neo', category: 'Молочное', servingLabel: '260 г', stores: ['perekrestok', 'lavka', 'samokat'], sourceUrl: 'https://brand-neo.ru/products/pitevoj-jogurt-mango-malina-260g/' }),
  perekrestok('neo-cocktail-chocolate-260', 'Высокобелковый коктейль шоколад, 260 г', 260, 184, 30, 0.9, 13.9, { brand: 'Neo', category: 'Напитки', servingLabel: '260 г', stores: ['perekrestok', 'lavka', 'samokat'], sourceUrl: 'https://brand-neo.ru/products/vysokobelkovyj-koktejl-shokolad-260g/' }),
  perekrestok('neo-cocktail-raspberry-pistachio-260', 'Высокобелковый коктейль малина-фисташка, 260 г', 260, 177, 30, 0.4, 13.4, { brand: 'Neo', category: 'Напитки', servingLabel: '260 г', stores: ['perekrestok', 'lavka', 'samokat'], sourceUrl: 'https://brand-neo.ru/products/vysokobelkovyj-koktejl-malina-fistashka-260g/' }),
  perekrestok('neo-cocktail-caramel-latte-260', 'Высокобелковый коктейль карамель-латте, 260 г', 260, 134, 20, 0.3, 12.9, { brand: 'Neo', category: 'Напитки', servingLabel: '260 г', stores: ['perekrestok', 'lavka', 'samokat'], sourceUrl: 'https://brand-neo.ru/products/vysokobelkovyj-koktejl-karamel-latte-260g/' }),
  perekrestok('neo-cocktail-vanilla-260', 'Высокобелковый коктейль ваниль, 260 г', 260, 134, 20, 0.3, 12.7, { brand: 'Neo', category: 'Напитки', servingLabel: '260 г', stores: ['perekrestok', 'lavka', 'samokat'], sourceUrl: 'https://brand-neo.ru/products/vysokobelkovyj-koktejl-vanil-260g/' }),
  perekrestok('neo-cocktail-nut-raf-260', 'Высокобелковый коктейль ореховый раф, 260 г', 260, 179, 30.2, 0.5, 13.3, { brand: 'Neo', category: 'Напитки', servingLabel: '260 г', stores: ['perekrestok', 'lavka', 'samokat'], sourceUrl: 'https://brand-neo.ru/products/vysokobelkovyj-koktejl-orehovyj-raf-260g/' }),
  perekrestok('neo-lactose-free-milk-950', 'Молоко безлактозное 0,5%, 950 г', 950, 428, 50.4, 4.8, 45.6, { brand: 'Neo', category: 'Молочное', servingLabel: '950 г', stores: ['perekrestok', 'lavka', 'samokat'], sourceUrl: 'https://brand-neo.ru/products/bezlaktosnoe-moloko-950g/' }),
  perekrestok('neo-protein-yogurt-strawberry-250', 'Высокобелковый йогурт клубника-пломбир, 250 г', 250, 153, 20, 0.3, 17.8, { brand: 'Neo', category: 'Молочное', servingLabel: '250 г', stores: ['perekrestok', 'lavka', 'samokat'], sourceUrl: 'https://brand-neo.ru/products/vysokobelkovyj-jogurt-klubnika-plombir/' }),
  perekrestok('neo-protein-yogurt-mango-250', 'Высокобелковый йогурт манго-тропические фрукты, 250 г', 250, 153, 20, 0.3, 17.8, { brand: 'Neo', category: 'Молочное', servingLabel: '250 г', stores: ['perekrestok', 'lavka', 'samokat'], sourceUrl: 'https://brand-neo.ru/products/vysokobelkovyj-jogurt-mango-tropicheskie-frukty/' }),
  perekrestok('teos-milk-32', 'Молоко 3,2%', 100, 60, 3, 3.2, 4.7, { brand: 'Teos', category: 'Молочное' }),
  perekrestok('teos-kefir-1', 'Кефир 1%', 100, 40, 3, 1, 4, { brand: 'Teos', category: 'Молочное' }),
  perekrestok('teos-tvorog-5', 'Творог 5%', 100, 121, 16, 5, 3, { brand: 'Teos', category: 'Молочное' }),
  perekrestok('teos-smetana-20', 'Сметана 20%', 100, 206, 2.8, 20, 3.2, { brand: 'Teos', category: 'Молочное' }),
  perekrestok('teos-greek-natural-140', 'Греческий йогурт натуральный 2%, 140 г', 140, 98, 10.5, 2.8, 5.6, { brand: 'Teos', category: 'Молочное', servingLabel: '140 г', stores: ['perekrestok', 'lavka', 'samokat'] }),
  perekrestok('teos-greek-natural-250', 'Греческий йогурт натуральный 2%, 250 г', 250, 175, 18.8, 5, 10, { brand: 'Teos', category: 'Молочное', servingLabel: '250 г', stores: ['perekrestok', 'lavka', 'samokat'] }),
  perekrestok('teos-greek-blueberry-140', 'Греческий йогурт черника 2%, 140 г', 140, 119, 9.8, 2.8, 14, { brand: 'Teos', category: 'Молочное', servingLabel: '140 г', stores: ['perekrestok', 'lavka', 'samokat'] }),
  perekrestok('teos-greek-strawberry-140', 'Греческий йогурт клубника 2%, 140 г', 140, 119, 9.8, 2.8, 14, { brand: 'Teos', category: 'Молочное', servingLabel: '140 г', stores: ['perekrestok', 'lavka', 'samokat'] }),
  perekrestok('teos-greek-cherry-140', 'Греческий йогурт вишня 2%, 140 г', 140, 119, 9.8, 2.8, 14, { brand: 'Teos', category: 'Молочное', servingLabel: '140 г', stores: ['perekrestok', 'lavka', 'samokat'] }),
  perekrestok('teos-greek-mango-chia-140', 'Греческий йогурт манго-чиа 2%, 140 г', 140, 133, 9.8, 3.5, 15.4, { brand: 'Teos', category: 'Молочное', servingLabel: '140 г', stores: ['perekrestok', 'lavka', 'samokat'] }),
  perekrestok('teos-greek-nuts-honey-140', 'Греческий йогурт орехи-мёд 2%, 140 г', 140, 182, 9.8, 7, 21, { brand: 'Teos', category: 'Молочное', servingLabel: '140 г', stores: ['perekrestok', 'lavka', 'samokat'] }),
  perekrestok('teos-greek-grains-140', 'Греческий йогурт злаки 2%, 140 г', 140, 140, 9.8, 4.2, 16.8, { brand: 'Teos', category: 'Молочное', servingLabel: '140 г', stores: ['perekrestok', 'lavka', 'samokat'] }),
  perekrestok('teos-active-natural-260', 'TEOS Active натуральный 1,8%, 260 г', 260, 143, 15.6, 4.7, 13, { brand: 'Teos', category: 'Молочное', servingLabel: '260 г', stores: ['perekrestok', 'lavka', 'samokat'] }),
  perekrestok('teos-active-blueberry-260', 'TEOS Active черника 1,8%, 260 г', 260, 182, 14.3, 4.7, 20.8, { brand: 'Teos', category: 'Молочное', servingLabel: '260 г', stores: ['perekrestok', 'lavka', 'samokat'] }),
  perekrestok('teos-active-strawberry-260', 'TEOS Active клубника 1,8%, 260 г', 260, 182, 14.3, 4.7, 20.8, { brand: 'Teos', category: 'Молочное', servingLabel: '260 г', stores: ['perekrestok', 'lavka', 'samokat'] }),
  perekrestok('teos-active-cherry-260', 'TEOS Active вишня 1,8%, 260 г', 260, 182, 14.3, 4.7, 20.8, { brand: 'Teos', category: 'Молочное', servingLabel: '260 г', stores: ['perekrestok', 'lavka', 'samokat'] }),
  perekrestok('teos-active-mango-260', 'TEOS Active манго 1,8%, 260 г', 260, 187, 14.3, 4.7, 21, { brand: 'Teos', category: 'Молочное', servingLabel: '260 г', stores: ['perekrestok', 'lavka', 'samokat'] }),
  perekrestok('teos-pro-blueberry-raspberry-250', 'TEOS PRO черника-малина, 250 г', 250, 150, 25, 3.8, 10, { brand: 'Teos', category: 'Молочное', servingLabel: '250 г', stores: ['perekrestok', 'lavka', 'samokat'] }),
  perekrestok('teos-pro-pineapple-coconut-250', 'TEOS PRO ананас-кокос, 250 г', 250, 150, 25, 3.8, 10, { brand: 'Teos', category: 'Молочное', servingLabel: '250 г', stores: ['perekrestok', 'lavka', 'samokat'] }),
  perekrestok('teos-pro-chocolate-330', 'TEOS PRO молочный шоколад, 330 г', 330, 198, 33, 5.9, 13.2, { brand: 'Teos', category: 'Молочное', servingLabel: '330 г', stores: ['perekrestok', 'lavka', 'samokat'] }),
  perekrestok('domik-milk-32', 'Молоко 3,2%', 100, 60, 3, 3.2, 4.7, { brand: 'Домик в деревне', category: 'Молочное' }),
  perekrestok('domik-kefir-1', 'Кефир 1%', 100, 40, 3, 1, 4, { brand: 'Домик в деревне', category: 'Молочное' }),
  perekrestok('domik-smetana-20', 'Сметана 20%', 100, 206, 2.8, 20, 3.2, { brand: 'Домик в деревне', category: 'Молочное' }),
  perekrestok('domik-tvorog-5', 'Творог 5%', 100, 121, 16, 5, 3, { brand: 'Домик в деревне', category: 'Молочное' }),
  perekrestok('domik-butter-825', 'Масло сливочное 82,5%', 100, 748, 0.5, 82.5, 0.8, { brand: 'Домик в деревне', category: 'Молочное' }),
  perekrestok('lipton-lemon-05', 'Чай холодный лимон, 0,5 л', 500, 100, 0, 0, 25, { brand: 'Lipton', category: 'Напитки', servingLabel: '0,5 л' }),
  perekrestok('lipton-peach-05', 'Чай холодный персик, 0,5 л', 500, 110, 0, 0, 27, { brand: 'Lipton', category: 'Напитки', servingLabel: '0,5 л' }),
  perekrestok('lipton-green-05', 'Чай холодный зелёный, 0,5 л', 500, 90, 0, 0, 22, { brand: 'Lipton', category: 'Напитки', servingLabel: '0,5 л' }),
  perekrestok('lays-classic', 'Чипсы классические', 80, 416, 4.8, 25.6, 42.4, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  perekrestok('lays-sour-cream', 'Чипсы сметана и лук', 80, 420, 4.8, 26.4, 41.6, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  perekrestok('lays-cheese', 'Чипсы сыр', 80, 424, 5.6, 27.2, 40.8, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  perekrestok('lays-bacon', 'Чипсы бекон', 80, 420, 5.6, 26.4, 41.6, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  perekrestok('lays-caviar', 'Чипсы красная икра', 80, 416, 4.8, 25.6, 42.4, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  perekrestok('lays-crab', 'Чипсы краб', 80, 416, 4.8, 25.6, 42.4, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  perekrestok('lays-shrimp', 'Чипсы креветка', 80, 412, 4.8, 24.8, 43.2, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  perekrestok('lays-chicken', 'Чипсы курица', 80, 416, 5.6, 25.6, 41.6, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  perekrestok('lays-cucumber', 'Чипсы огурец', 80, 408, 4.8, 24.8, 42.4, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  perekrestok('lays-mushrooms', 'Чипсы грибы', 80, 412, 4.8, 25.6, 41.6, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  perekrestok('lays-salt-vinegar', 'Чипсы соль и уксус', 80, 408, 4.8, 24.8, 42.4, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  perekrestok('lays-paprika', 'Чипсы паприка', 80, 416, 5.6, 25.6, 41.6, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  perekrestok('lays-chili', 'Чипсы чили', 80, 416, 5.6, 25.6, 41.6, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  perekrestok('lays-pizza', 'Чипсы пицца', 80, 420, 5.6, 26.4, 40.8, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  perekrestok('jagermeister-05', 'Егермейстер, 0,5 л', 500, 1225, 0, 0, 75, { brand: 'Jagermeister', category: 'Алкоголь', servingLabel: '0,5 л', aliases: ['Jägermeister', 'Егермайстер'] }),
  perekrestok('tequila-05', 'Текила бланко, 0,5 л', 500, 1400, 0, 0, 0, { brand: 'Tequila', category: 'Алкоголь', servingLabel: '0,5 л', aliases: ['Tequila'] }),

  // Мороженое из онлайн-каталога Перекрёстка
  ...PEREKRESTOK_ICE_CREAM_ROWS.map(perekrestokIceCream),
]

const lavka = (id: string, name: string, grams: number, kcal: number, p: number, f: number, c: number, options: PackFoodOptions = {}) =>
  packFood('lavka', id, name, grams, kcal, p, f, c, options)

export const LAVKA_PACK: Food[] = [
  lavka('syrniki', 'Сырники', 150, 300, 18, 12, 30, { category: 'Готовая еда', servingLabel: 'порция' }),
  lavka('blini', 'Блины с творогом', 200, 350, 16, 12, 45, { category: 'Готовая еда', servingLabel: 'порция' }),
  lavka('oatmeal', 'Овсянка', 250, 200, 7, 5, 32, { category: 'Готовая еда', servingLabel: 'порция' }),
  lavka('buckwheat-chicken', 'Гречка с курицей', 300, 380, 28, 10, 46, { category: 'Готовая еда', servingLabel: 'порция' }),
  lavka('pasta-bolognese', 'Паста болоньезе', 300, 450, 22, 16, 55, { category: 'Готовая еда', servingLabel: 'порция' }),
  lavka('caesar', 'Салат Цезарь', 200, 320, 20, 20, 15, { category: 'Готовая еда', servingLabel: 'порция' }),
  lavka('greek-salad', 'Салат греческий', 200, 250, 8, 20, 10, { category: 'Готовая еда', servingLabel: 'порция' }),
  lavka('chicken-soup', 'Суп куриный', 300, 150, 10, 5, 18, { category: 'Готовая еда', servingLabel: 'порция' }),
  lavka('borscht', 'Борщ', 300, 180, 8, 7, 20, { category: 'Готовая еда', servingLabel: 'порция' }),
  lavka('pizza', 'Пицца Маргарита', 300, 700, 30, 26, 85, { category: 'Готовая еда', servingLabel: 'порция' }),
  lavka('croissant', 'Круассан', 80, 320, 6, 17, 36, { category: 'Выпечка', servingLabel: '1 шт.' }),
  lavka('baguette', 'Багет', 100, 270, 8, 3, 52, { category: 'Выпечка' }),
  lavka('milk', 'Молоко 3,2%', 100, 60, 3, 3.2, 4.7, { category: 'Молочное' }),
  lavka('kefir', 'Кефир 1%', 100, 40, 3, 1, 4, { category: 'Молочное' }),
  lavka('tvorog', 'Творог 5%', 100, 121, 16, 5, 3, { category: 'Молочное' }),
  lavka('yogurt', 'Йогурт натуральный', 100, 60, 3, 2.5, 6, { category: 'Молочное' }),
  lavka('cheese', 'Сыр российский', 100, 350, 25, 27, 0, { category: 'Молочное' }),
  lavka('eggs', 'Яйца куриные', 100, 157, 13, 11, 1, { category: 'Молочное' }),
  lavka('bread', 'Хлеб бородинский', 100, 210, 6, 1, 42, { category: 'Выпечка' }),
  lavka('bananas', 'Бананы', 100, 89, 1.1, 0.3, 23, { category: 'Овощи и фрукты' }),
  lavka('apples', 'Яблоки', 100, 52, 0.3, 0.2, 14, { category: 'Овощи и фрукты' }),
  lavka('cucumbers', 'Огурцы', 100, 15, 0.7, 0.1, 3.6, { category: 'Овощи и фрукты' }),
  lavka('tomatoes', 'Помидоры', 100, 18, 0.9, 0.2, 3.9, { category: 'Овощи и фрукты' }),
  lavka('chips', 'Чипсы', 100, 520, 6, 30, 55, { category: 'Снеки' }),
  lavka('chocolate', 'Шоколад молочный', 100, 540, 7, 30, 58, { category: 'Снеки' }),
  lavka('cookies', 'Печенье', 100, 450, 7, 18, 65, { category: 'Снеки' }),
  lavka('ice-cream', 'Мороженое', 100, 200, 4, 10, 24, { category: 'Снеки' }),
  lavka('cola', 'Кола, 0,5 л', 500, 210, 0, 0, 53, { category: 'Напитки', servingLabel: '0,5 л' }),
  lavka('juice', 'Сок апельсиновый', 300, 135, 2, 0, 31, { category: 'Напитки', servingLabel: '0,3 л' }),
  lavka('water', 'Вода питьевая', 500, 0, 0, 0, 0, { category: 'Напитки', servingLabel: '0,5 л' }),
  lavka('teos-milk-32', 'Молоко 3,2%', 100, 60, 3, 3.2, 4.7, { brand: 'Teos', category: 'Молочное' }),
  lavka('teos-kefir-1', 'Кефир 1%', 100, 40, 3, 1, 4, { brand: 'Teos', category: 'Молочное' }),
  lavka('teos-tvorog-5', 'Творог 5%', 100, 121, 16, 5, 3, { brand: 'Teos', category: 'Молочное' }),
  lavka('teos-smetana-20', 'Сметана 20%', 100, 206, 2.8, 20, 3.2, { brand: 'Teos', category: 'Молочное' }),
  lavka('domik-milk-32', 'Молоко 3,2%', 100, 60, 3, 3.2, 4.7, { brand: 'Домик в деревне', category: 'Молочное' }),
  lavka('domik-kefir-1', 'Кефир 1%', 100, 40, 3, 1, 4, { brand: 'Домик в деревне', category: 'Молочное' }),
  lavka('domik-smetana-20', 'Сметана 20%', 100, 206, 2.8, 20, 3.2, { brand: 'Домик в деревне', category: 'Молочное' }),
  lavka('domik-tvorog-5', 'Творог 5%', 100, 121, 16, 5, 3, { brand: 'Домик в деревне', category: 'Молочное' }),
  lavka('domik-butter-825', 'Масло сливочное 82,5%', 100, 748, 0.5, 82.5, 0.8, { brand: 'Домик в деревне', category: 'Молочное' }),
  lavka('medovik', 'Медовик', 120, 516, 6, 24, 69.6, { brand: 'Лавка', category: 'Десерты', servingLabel: 'кусок 120 г' }),
  lavka('medovichki-iz-lavki', 'Пирожные Медовички «Из Лавки» замороженные', 120, 573.6, 10.2, 31.3, 62.6, {
    brand: 'Из Лавки',
    category: 'Десерты',
    servingLabel: 'упаковка 120 г',
    aliases: ['медовички', 'медовичок', 'медовички из лавки'],
  }),
  lavka('napoleon', 'Наполеон', 120, 504, 7.2, 26.4, 60, { brand: 'Лавка', category: 'Десерты', servingLabel: 'кусок 120 г' }),
  lavka('lipton-lemon-05', 'Чай холодный лимон, 0,5 л', 500, 100, 0, 0, 25, { brand: 'Lipton', category: 'Напитки', servingLabel: '0,5 л' }),
  lavka('lipton-peach-05', 'Чай холодный персик, 0,5 л', 500, 110, 0, 0, 27, { brand: 'Lipton', category: 'Напитки', servingLabel: '0,5 л' }),
  lavka('lipton-green-05', 'Чай холодный зелёный, 0,5 л', 500, 90, 0, 0, 22, { brand: 'Lipton', category: 'Напитки', servingLabel: '0,5 л' }),
  lavka('lays-classic', 'Чипсы классические', 80, 416, 4.8, 25.6, 42.4, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  lavka('lays-sour-cream', 'Чипсы сметана и лук', 80, 420, 4.8, 26.4, 41.6, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  lavka('lays-cheese', 'Чипсы сыр', 80, 424, 5.6, 27.2, 40.8, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  lavka('lays-bacon', 'Чипсы бекон', 80, 420, 5.6, 26.4, 41.6, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  lavka('lays-caviar', 'Чипсы красная икра', 80, 416, 4.8, 25.6, 42.4, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  lavka('lays-crab', 'Чипсы краб', 80, 416, 4.8, 25.6, 42.4, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  lavka('lays-shrimp', 'Чипсы креветка', 80, 412, 4.8, 24.8, 43.2, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  lavka('lays-chicken', 'Чипсы курица', 80, 416, 5.6, 25.6, 41.6, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  lavka('lays-cucumber', 'Чипсы огурец', 80, 408, 4.8, 24.8, 42.4, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  lavka('lays-mushrooms', 'Чипсы грибы', 80, 412, 4.8, 25.6, 41.6, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  lavka('lays-salt-vinegar', 'Чипсы соль и уксус', 80, 408, 4.8, 24.8, 42.4, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  lavka('lays-paprika', 'Чипсы паприка', 80, 416, 5.6, 25.6, 41.6, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  lavka('lays-chili', 'Чипсы чили', 80, 416, 5.6, 25.6, 41.6, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  lavka('lays-pizza', 'Чипсы пицца', 80, 420, 5.6, 26.4, 40.8, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  lavka('jagermeister-05', 'Егермейстер, 0,5 л', 500, 1225, 0, 0, 75, { brand: 'Jagermeister', category: 'Алкоголь', servingLabel: '0,5 л', aliases: ['Jägermeister', 'Егермайстер'] }),
  lavka('tequila-05', 'Текила бланко, 0,5 л', 500, 1400, 0, 0, 0, { brand: 'Tequila', category: 'Алкоголь', servingLabel: '0,5 л', aliases: ['Tequila'] }),
]

const samokat = (id: string, name: string, grams: number, kcal: number, p: number, f: number, c: number, options: PackFoodOptions = {}) =>
  packFood('samokat', id, name, grams, kcal, p, f, c, options)

export const SAMOKAT_PACK: Food[] = [
  samokat('quinoa-bowl', 'Боул с киноа', 300, 420, 18, 14, 55, { category: 'Готовая еда', servingLabel: 'порция' }),
  samokat('salmon-bowl', 'Боул с лососем', 300, 480, 25, 20, 48, { category: 'Готовая еда', servingLabel: 'порция' }),
  samokat('chicken-roll', 'Ролл с курицей', 200, 350, 22, 12, 38, { category: 'Готовая еда', servingLabel: 'порция' }),
  samokat('salmon-roll', 'Ролл с лососем', 200, 380, 20, 16, 38, { category: 'Готовая еда', servingLabel: 'порция' }),
  samokat('turkey-sandwich', 'Сэндвич с индейкой', 180, 320, 20, 10, 38, { category: 'Готовая еда', servingLabel: '1 шт.' }),
  samokat('cheese-sandwich', 'Сэндвич с сыром', 150, 300, 14, 12, 34, { category: 'Готовая еда', servingLabel: '1 шт.' }),
  samokat('syrniki', 'Сырники', 150, 300, 18, 12, 30, { category: 'Готовая еда', servingLabel: 'порция' }),
  samokat('oatmeal', 'Овсянка', 250, 200, 7, 5, 32, { category: 'Готовая еда', servingLabel: 'порция' }),
  samokat('buckwheat', 'Гречка отварная', 250, 220, 8, 2, 44, { category: 'Готовая еда', servingLabel: 'порция' }),
  samokat('pasta', 'Паста с томатами', 300, 450, 15, 14, 65, { category: 'Готовая еда', servingLabel: 'порция' }),
  samokat('soup', 'Суп куриный', 300, 150, 10, 5, 18, { category: 'Готовая еда', servingLabel: 'порция' }),
  samokat('salad', 'Салат овощной', 200, 250, 8, 18, 12, { category: 'Готовая еда', servingLabel: 'порция' }),
  samokat('milk', 'Молоко 3,2%', 100, 60, 3, 3.2, 4.7, { category: 'Молочное' }),
  samokat('kefir', 'Кефир 1%', 100, 40, 3, 1, 4, { category: 'Молочное' }),
  samokat('tvorog', 'Творог 5%', 100, 121, 16, 5, 3, { category: 'Молочное' }),
  samokat('yogurt', 'Йогурт натуральный', 100, 60, 3, 2.5, 6, { category: 'Молочное' }),
  samokat('cheese', 'Сыр российский', 100, 350, 25, 27, 0, { category: 'Молочное' }),
  samokat('eggs', 'Яйца куриные', 100, 157, 13, 11, 1, { category: 'Молочное' }),
  samokat('bread', 'Хлеб бородинский', 100, 210, 6, 1, 42, { category: 'Выпечка' }),
  samokat('croissant', 'Круассан', 80, 320, 6, 17, 36, { category: 'Выпечка' }),
  samokat('bananas', 'Бананы', 100, 89, 1.1, 0.3, 23, { category: 'Овощи и фрукты' }),
  samokat('apples', 'Яблоки', 100, 52, 0.3, 0.2, 14, { category: 'Овощи и фрукты' }),
  samokat('cucumbers', 'Огурцы', 100, 15, 0.7, 0.1, 3.6, { category: 'Овощи и фрукты' }),
  samokat('tomatoes', 'Помидоры', 100, 18, 0.9, 0.2, 3.9, { category: 'Овощи и фрукты' }),
  samokat('chips', 'Чипсы', 100, 520, 6, 30, 55, { category: 'Снеки' }),
  samokat('chocolate', 'Шоколад молочный', 100, 540, 7, 30, 58, { category: 'Снеки' }),
  samokat('cookies', 'Печенье', 100, 450, 7, 18, 65, { category: 'Снеки' }),
  samokat('ice-cream', 'Мороженое', 100, 200, 4, 10, 24, { category: 'Снеки' }),
  samokat('cola', 'Кола, 0,5 л', 500, 210, 0, 0, 53, { category: 'Напитки', servingLabel: '0,5 л' }),
  samokat('water', 'Вода питьевая', 500, 0, 0, 0, 0, { category: 'Напитки', servingLabel: '0,5 л' }),
  samokat('teos-milk-32', 'Молоко 3,2%', 100, 60, 3, 3.2, 4.7, { brand: 'Teos', category: 'Молочное' }),
  samokat('teos-kefir-1', 'Кефир 1%', 100, 40, 3, 1, 4, { brand: 'Teos', category: 'Молочное' }),
  samokat('teos-tvorog-5', 'Творог 5%', 100, 121, 16, 5, 3, { brand: 'Teos', category: 'Молочное' }),
  samokat('teos-smetana-20', 'Сметана 20%', 100, 206, 2.8, 20, 3.2, { brand: 'Teos', category: 'Молочное' }),
  samokat('domik-milk-32', 'Молоко 3,2%', 100, 60, 3, 3.2, 4.7, { brand: 'Домик в деревне', category: 'Молочное' }),
  samokat('domik-kefir-1', 'Кефир 1%', 100, 40, 3, 1, 4, { brand: 'Домик в деревне', category: 'Молочное' }),
  samokat('domik-smetana-20', 'Сметана 20%', 100, 206, 2.8, 20, 3.2, { brand: 'Домик в деревне', category: 'Молочное' }),
  samokat('domik-tvorog-5', 'Творог 5%', 100, 121, 16, 5, 3, { brand: 'Домик в деревне', category: 'Молочное' }),
  samokat('domik-butter-825', 'Масло сливочное 82,5%', 100, 748, 0.5, 82.5, 0.8, { brand: 'Домик в деревне', category: 'Молочное' }),
  samokat('medovik', 'Медовик', 120, 516, 6, 24, 69.6, { brand: 'Самокат', category: 'Десерты', servingLabel: 'кусок 120 г' }),
  samokat('napoleon', 'Наполеон', 120, 504, 7.2, 26.4, 60, { brand: 'Самокат', category: 'Десерты', servingLabel: 'кусок 120 г' }),
  samokat('napoleon-samokat-bez-sahara', 'Пирожное «Самокат Наполеон» без добавления сахара', 100, 280, 5, 18, 25, {
    brand: 'Самокат',
    category: 'Десерты',
    servingLabel: '1 шт. 100 г',
    aliases: ['наполеон без сахара'],
  }),
  samokat('napoleon-samokat-100', 'Пирожное «Самокат Наполеон»', 100, 390, 5, 24, 38, {
    brand: 'Самокат',
    category: 'Десерты',
    servingLabel: '1 шт. 100 г',
  }),
  samokat('napoleon-zero-pistachio', 'Пирожное «Наполеон 0 калорий» фисташковое', 95, 0, 0, 0, 0, {
    brand: 'Самокат',
    category: 'Десерты',
    servingLabel: '1 шт. 95 г',
    aliases: ['наполеон 0 калорий', 'фисташковый наполеон'],
  }),
  samokat('napoleon-tort-200', 'Торт «Наполеон» Самокат', 200, 785, 10.6, 49.2, 75, {
    brand: 'Самокат',
    category: 'Десерты',
    servingLabel: '200 г',
  }),
  samokat('napoleon-samokat-140', 'Пирожное «Наполеон» Самокат', 140, 550, 7.4, 34.4, 52.5, {
    brand: 'Самокат',
    category: 'Десерты',
    servingLabel: '1 шт. 140 г',
  }),
  samokat('napoleon-sladkolyubov', 'Пирожное «Наполеон» Сладколюбоф', 100, 390, 5, 25, 36, {
    brand: 'Сладколюбоф',
    category: 'Десерты',
    servingLabel: '1 шт. 100 г',
    aliases: ['наполеон сладколюбоф'],
  }),
  samokat('napoleon-petit-cafe', 'Наполеон Petit Café', 100, 380, 5, 24, 36, {
    brand: 'Petit Café',
    category: 'Десерты',
    servingLabel: '1 шт. 100 г',
  }),
  samokat('lipton-lemon-05', 'Чай холодный лимон, 0,5 л', 500, 100, 0, 0, 25, { brand: 'Lipton', category: 'Напитки', servingLabel: '0,5 л' }),
  samokat('lipton-peach-05', 'Чай холодный персик, 0,5 л', 500, 110, 0, 0, 27, { brand: 'Lipton', category: 'Напитки', servingLabel: '0,5 л' }),
  samokat('lipton-green-05', 'Чай холодный зелёный, 0,5 л', 500, 90, 0, 0, 22, { brand: 'Lipton', category: 'Напитки', servingLabel: '0,5 л' }),
  samokat('lays-classic', 'Чипсы классические', 80, 416, 4.8, 25.6, 42.4, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  samokat('lays-sour-cream', 'Чипсы сметана и лук', 80, 420, 4.8, 26.4, 41.6, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  samokat('lays-cheese', 'Чипсы сыр', 80, 424, 5.6, 27.2, 40.8, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  samokat('lays-bacon', 'Чипсы бекон', 80, 420, 5.6, 26.4, 41.6, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  samokat('lays-caviar', 'Чипсы красная икра', 80, 416, 4.8, 25.6, 42.4, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  samokat('lays-crab', 'Чипсы краб', 80, 416, 4.8, 25.6, 42.4, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  samokat('lays-shrimp', 'Чипсы креветка', 80, 412, 4.8, 24.8, 43.2, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  samokat('lays-chicken', 'Чипсы курица', 80, 416, 5.6, 25.6, 41.6, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  samokat('lays-cucumber', 'Чипсы огурец', 80, 408, 4.8, 24.8, 42.4, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  samokat('lays-mushrooms', 'Чипсы грибы', 80, 412, 4.8, 25.6, 41.6, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  samokat('lays-salt-vinegar', 'Чипсы соль и уксус', 80, 408, 4.8, 24.8, 42.4, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  samokat('lays-paprika', 'Чипсы паприка', 80, 416, 5.6, 25.6, 41.6, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  samokat('lays-chili', 'Чипсы чили', 80, 416, 5.6, 25.6, 41.6, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  samokat('lays-pizza', 'Чипсы пицца', 80, 420, 5.6, 26.4, 40.8, { brand: 'Lays', category: 'Снеки', servingLabel: 'пачка 80 г' }),
  samokat('jagermeister-05', 'Егермейстер, 0,5 л', 500, 1225, 0, 0, 75, { brand: 'Jagermeister', category: 'Алкоголь', servingLabel: '0,5 л', aliases: ['Jägermeister', 'Егермайстер'] }),
  samokat('tequila-05', 'Текила бланко, 0,5 л', 500, 1400, 0, 0, 0, { brand: 'Tequila', category: 'Алкоголь', servingLabel: '0,5 л', aliases: ['Tequila'] }),
]

const dixy = (id: string, name: string, grams: number, kcal: number, p: number, f: number, c: number, options: PackFoodOptions = {}) =>
  packFood('dixy', id, name, grams, kcal, p, f, c, options)

export const DIXY_PACK: Food[] = [
  dixy('milk-25', 'Молоко 2,5%', 100, 52, 2.8, 2.5, 4.7, { brand: 'Дикси', category: 'Молочное' }),
  dixy('kefir-1', 'Кефир 1%', 100, 40, 3, 1, 4, { brand: 'Дикси', category: 'Молочное' }),
  dixy('tvorog-5', 'Творог 5%', 100, 121, 16, 5, 3, { brand: 'Дикси', category: 'Молочное' }),
  dixy('smetana-20', 'Сметана 20%', 100, 206, 2.8, 20, 3.2, { brand: 'Дикси', category: 'Молочное' }),
  dixy('cheese-russian', 'Сыр российский', 100, 364, 23, 30, 0, { brand: 'Дикси', category: 'Молочное' }),
  dixy('butter-825', 'Масло сливочное 82,5%', 100, 748, 0.5, 82.5, 0.8, { brand: 'Дикси', category: 'Молочное' }),
  dixy('eggs-c1', 'Яйца куриные С1', 100, 157, 13, 11, 1, { brand: 'Дикси', category: 'Молочное' }),
  dixy('bread-white', 'Хлеб белый', 100, 265, 8, 3.2, 49, { brand: 'Дикси', category: 'Хлеб' }),
  dixy('baton', 'Батон нарезной', 100, 260, 8, 3, 50, { brand: 'Дикси', category: 'Хлеб' }),
  dixy('buckwheat', 'Гречка', 100, 343, 12.6, 3.3, 62, { brand: 'Дикси', category: 'Бакалея' }),
  dixy('rice', 'Рис', 100, 344, 6.7, 0.7, 79, { brand: 'Дикси', category: 'Бакалея' }),
  dixy('pasta', 'Макароны', 100, 350, 12, 1, 70, { brand: 'Дикси', category: 'Бакалея' }),
  dixy('sugar', 'Сахар', 100, 400, 0, 0, 100, { brand: 'Дикси', category: 'Бакалея' }),
  dixy('salt', 'Соль', 100, 0, 0, 0, 0, { brand: 'Дикси', category: 'Бакалея' }),
  dixy('chicken-fillet', 'Куриное филе', 100, 165, 31, 3.6, 0, { brand: 'Дикси', category: 'Мясо' }),
  dixy('minced-beef', 'Фарш говяжий', 100, 250, 26, 15, 0, { brand: 'Дикси', category: 'Мясо' }),
  dixy('sausages', 'Сосиски', 100, 300, 10, 27, 2, { brand: 'Дикси', category: 'Мясо' }),
  dixy('pelmeni', 'Пельмени', 100, 275, 11, 14, 28, { brand: 'Дикси', category: 'Заморозка' }),
  dixy('vareniki', 'Вареники с картофелем', 100, 220, 7, 3, 42, { brand: 'Дикси', category: 'Заморозка' }),
  dixy('vegetable-mix', 'Овощная смесь', 100, 40, 2, 0.5, 7, { brand: 'Дикси', category: 'Заморозка' }),
  dixy('potatoes', 'Картофель', 100, 77, 2, 0.1, 17, { brand: 'Дикси', category: 'Овощи и фрукты' }),
  dixy('carrots', 'Морковь', 100, 41, 0.9, 0.2, 10, { brand: 'Дикси', category: 'Овощи и фрукты' }),
  dixy('onions', 'Лук', 100, 40, 1.1, 0.1, 9.3, { brand: 'Дикси', category: 'Овощи и фрукты' }),
  dixy('tomatoes', 'Помидоры', 100, 20, 1.1, 0.2, 3.8, { brand: 'Дикси', category: 'Овощи и фрукты' }),
  dixy('cucumbers', 'Огурцы', 100, 15, 0.8, 0.1, 2.8, { brand: 'Дикси', category: 'Овощи и фрукты' }),
  dixy('apples', 'Яблоки', 100, 52, 0.3, 0.2, 13.8, { brand: 'Дикси', category: 'Овощи и фрукты' }),
  dixy('bananas', 'Бананы', 100, 96, 1.1, 0.3, 22.8, { brand: 'Дикси', category: 'Овощи и фрукты' }),
  dixy('oranges', 'Апельсины', 100, 47, 0.9, 0.1, 11.8, { brand: 'Дикси', category: 'Овощи и фрукты' }),
  dixy('juice-orange', 'Сок апельсиновый', 100, 45, 0.7, 0.1, 10.4, { brand: 'Дикси', category: 'Напитки' }),
  dixy('water', 'Вода питьевая', 100, 0, 0, 0, 0, { brand: 'Дикси', category: 'Напитки' }),
  dixy('cola', 'Кола', 100, 42, 0, 0, 10.6, { brand: 'Дикси', category: 'Напитки' }),
  dixy('chips', 'Чипсы', 100, 520, 6, 30, 55, { brand: 'Дикси', category: 'Снеки' }),
  dixy('cookies', 'Печенье', 100, 450, 7, 18, 65, { brand: 'Дикси', category: 'Снеки' }),
  dixy('chocolate', 'Шоколад молочный', 100, 535, 7.7, 30, 59, { brand: 'Дикси', category: 'Снеки' }),
  dixy('ice-cream', 'Мороженое', 100, 200, 4, 10, 24, { brand: 'Дикси', category: 'Снеки' }),
  dixy('mayonnaise', 'Майонез', 100, 680, 1, 74, 2, { brand: 'Дикси', category: 'Соусы' }),
  dixy('ketchup', 'Кетчуп', 100, 100, 1.5, 0.5, 22, { brand: 'Дикси', category: 'Соусы' }),
  dixy('tea', 'Чай чёрный', 100, 1, 0, 0, 0.2, { brand: 'Дикси', category: 'Напитки' }),
  dixy('coffee', 'Кофе растворимый', 100, 100, 10, 1, 15, { brand: 'Дикси', category: 'Напитки' }),
  dixy('oats', 'Овсяные хлопья', 100, 370, 13, 7, 60, { brand: 'Дикси', category: 'Бакалея' }),
]

const RAW_PACKS: Record<StoreId, Food[]> = {
  perekrestok: PEREKRESTOK_PACK,
  lavka: LAVKA_PACK,
  samokat: SAMOKAT_PACK,
  vkusno: VKUSNO_PACK,
  dixy: DIXY_PACK,
}

function foodKey(food: Pick<Food, 'name' | 'brand'>): string {
  return `${food.name.toLocaleLowerCase('ru-RU')}|${(food.brand ?? '').toLocaleLowerCase('ru-RU')}`
}

/**
 * Одинаковые базовые продукты (бананы, молоко, вода) встречаются в нескольких
 * магазинах. Держим один товар и храним все магазины в stores/packIds, чтобы
 * каталог не показывал дубли, а отключение одного магазина не ломало другой.
 */
function mergePackFoods(foods: Food[]): Food[] {
  const merged = new Map<string, Food>()

  for (const food of foods) {
    const key = foodKey(food)
    const existing = merged.get(key)
    if (!existing) {
      merged.set(key, {
        ...food,
        stores: [...(food.stores ?? [])],
        packIds: [...(food.packIds ?? (food.packId ? [food.packId] : []))],
      })
      continue
    }

    existing.stores = [...new Set([...(existing.stores ?? []), ...(food.stores ?? [])])]
    existing.packIds = [...new Set([...(existing.packIds ?? []), ...(food.packIds ?? [])])]
    if (food.isFavorite) existing.isFavorite = true
    if ((food.usageCount ?? 0) > (existing.usageCount ?? 0)) existing.usageCount = food.usageCount
    if (food.lastUsedAt && (!existing.lastUsedAt || food.lastUsedAt > existing.lastUsedAt)) {
      existing.lastUsedAt = food.lastUsedAt
    }
  }

  return [...merged.values()]
}

export const ALL_PACK_FOODS: Food[] = mergePackFoods([
  ...Object.values(RAW_PACKS).flat(),
  ...CORE_GROCERY_PACK,
])

export const PACKS: Record<StoreId, Food[]> = {
  perekrestok: ALL_PACK_FOODS.filter((food) => food.packIds?.includes('perekrestok')),
  lavka: ALL_PACK_FOODS.filter((food) => food.packIds?.includes('lavka')),
  samokat: ALL_PACK_FOODS.filter((food) => food.packIds?.includes('samokat')),
  vkusno: ALL_PACK_FOODS.filter((food) => food.packIds?.includes('vkusno')),
  dixy: ALL_PACK_FOODS.filter((food) => food.packIds?.includes('dixy')),
}
