import 'fake-indexeddb/auto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { db, ensureSeeded, setInstalledPacks } from './db'
import { importFoodsFile } from './foodImport'

function csvFile(text: string): File {
  return { text: async () => text } as File
}

describe('food import', () => {
  beforeAll(async () => {
    await db.delete()
    await db.open()
    await ensureSeeded()
  })

  afterAll(() => {
    db.close()
  })

  it('imports a CSV product with Russian headers', async () => {
    const result = await importFoodsFile(
      csvFile(
        [
          'Название;Бренд;Штрихкод;Категория;Ккал;Белки;Жиры;Углеводы;Клетчатка;Сахар;Натрий;Порция',
          'Тестовый йогурт;Тест;460000000001;Молочное;65;5;2;7;1;4;60;150',
        ].join('\n'),
      ),
    )
    expect(result).toEqual({ added: 1, updated: 0, skipped: 0 })
    const food = await db.foods.get('import-460000000001')
    expect(food?.name).toBe('Тестовый йогурт')
    expect(food?.fiber100).toBe(1)
    expect(food?.servingGrams).toBe(150)
  })

  it('updates a duplicate by barcode instead of adding a second row', async () => {
    const result = await importFoodsFile(
      csvFile(
        [
          'name;brand;barcode;kcal100;protein100;fat100;carbs100',
          'Тестовый йогурт обновлённый;Тест;460000000001;70;6;2;7',
        ].join('\n'),
      ),
    )
    expect(result).toEqual({ added: 0, updated: 1, skipped: 0 })
    expect(await db.foods.where('barcode').equals('460000000001').count()).toBe(1)
  })

  it('shares products between store packs without duplicates', async () => {
    await setInstalledPacks(['perekrestok', 'lavka'])
    const bananas = await db.foods.where('source').equals('pack').filter((food) => food.name === 'Бананы').toArray()
    expect(bananas).toHaveLength(1)
    expect(bananas[0].stores).toEqual(expect.arrayContaining(['perekrestok', 'lavka']))
    await setInstalledPacks([])
    expect(await db.foods.where('source').equals('pack').count()).toBe(0)
  })

  it('preserves built-in products on matching imports', async () => {
    const starter = await db.foods.where('source').equals('starter').first()
    expect(starter).toBeTruthy()
    const result = await importFoodsFile(csvFile(JSON.stringify([{ name: starter!.name, kcal100: 100 }])))
    expect(result.skipped).toBe(1)
    expect(await db.foods.get(starter!.id)).toEqual(starter)
  })

  it('deduplicates repeated products within one import', async () => {
    const result = await importFoodsFile(csvFile('name;barcode;kcal100\nТестовый продукт;1234567890123;100\nТестовый продукт;1234567890123;110'))
    expect(result).toEqual({ added: 1, updated: 1, skipped: 0 })
    expect((await db.foods.where('barcode').equals('1234567890123').first())?.kcal100).toBe(110)
  })
})
