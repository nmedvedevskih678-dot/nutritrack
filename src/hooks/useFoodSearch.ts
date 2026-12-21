import { useEffect, useMemo, useState } from 'react'
import type { Food } from '../lib/types'
import { searchLocalFoods } from '../lib/db'
import { searchOpenFoodFacts } from '../lib/foodApi'

const EMPTY_FOODS: Food[] = []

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
  const [localResult, setLocalResult] = useState<{ query: string; foods: Food[] } | null>(null)
  const [remoteResult, setRemoteResult] = useState<{ query: string; foods: Food[]; error: string } | null>(null)
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))
  const trimmed = query.trim()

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
    if (!enabled || !trimmed) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      void searchLocalFoods(trimmed, 30)
        .then((foods) => { if (!cancelled) setLocalResult({ query: trimmed, foods }) })
        .catch(() => { if (!cancelled) setLocalResult({ query: trimmed, foods: [] }) })
    }, 120)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [trimmed, enabled])

  useEffect(() => {
    if (!enabled || !online || trimmed.length < 2) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      void searchOpenFoodFacts(trimmed)
        .then((foods) => { if (!cancelled) setRemoteResult({ query: trimmed, foods, error: '' }) })
        .catch((err: unknown) => {
          if (!cancelled) setRemoteResult({
            query: trimmed, foods: [],
            error: err instanceof Error ? err.message : '?? ??????? ????????? ??????? ?????',
          })
        })
    }, 450)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [trimmed, enabled, online])

  const local = enabled && localResult?.query === trimmed ? localResult.foods : EMPTY_FOODS
  const remoteMatch = enabled && online && trimmed.length >= 2 && remoteResult?.query === trimmed
  const remote = remoteMatch ? remoteResult.foods : EMPTY_FOODS
  const error = remoteMatch ? remoteResult.error : ''
  const loading = enabled && online && trimmed.length >= 2 && !remoteMatch

  const results = useMemo(() => dedupe([...local, ...remote]), [local, remote])

  return { results, local, remote, loading, error, online }
}
