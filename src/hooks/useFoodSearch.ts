import { useEffect, useMemo, useState } from 'react'
import type { Food } from '../lib/types'
import { searchLocalFoods } from '../lib/db'
import { searchOpenFoodFacts } from '../lib/foodApi'

function dedupe(foods: Food[]): Food[] {
  const seen = new Set<string>()
  return foods.filter((food) => {
    const key = food.barcode || food.name.toLocaleLowerCase('ru-RU')
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export function useFoodSearch(query: string, enabled = true) {
  const [local, setLocal] = useState<Food[]>([])
  const [remote, setRemote] = useState<Food[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))

  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  useEffect(() => {
    if (!enabled) {
      setLocal([])
      return
    }
    const trimmed = query.trim()
    if (!trimmed) {
      setLocal([])
      return
    }
    let cancelled = false
    const timer = window.setTimeout(() => {
      void searchLocalFoods(trimmed, 30).then((foods) => {
        if (!cancelled) setLocal(foods)
      })
    }, 120)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [query, enabled])

  useEffect(() => {
    if (!enabled || !online || query.trim().length < 2) {
      setRemote([])
      setLoading(false)
      setError('')
      return
    }
    let cancelled = false
    const controller = new AbortController()
    setLoading(true)
    setError('')
    const timer = window.setTimeout(() => {
      void searchOpenFoodFacts(query, controller.signal)
        .then((foods) => {
          if (!cancelled) setRemote(foods)
        })
        .catch((err: unknown) => {
          if (cancelled || controller.signal.aborted) return
          const message = err instanceof Error ? err.message : 'Не удалось выполнить сетевой поиск'
          setError(message)
          setRemote([])
        })
        .finally(() => {
          if (!cancelled) setLoading(false)
        })
    }, 450)
    return () => {
      cancelled = true
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [query, enabled, online])

  const results = useMemo(() => dedupe([...local, ...remote]), [local, remote])

  return { results, local, remote, loading, error, online }
}
