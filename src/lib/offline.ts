export interface OfflineStatus {
  supported: boolean
  ready: boolean
  scope: string
  cached: number
  total: number
  missing: string[]
  persisted: boolean
}

const EMPTY: OfflineStatus = {
  supported: false,
  ready: false,
  scope: '',
  cached: 0,
  total: 0,
  missing: [],
  persisted: false,
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([
    promise,
    new Promise<null>((resolve) => window.setTimeout(() => resolve(null), ms)),
  ])
}

function currentAssetUrls(scope: string): string[] {
  const urls = new Set<string>()
  const add = (value: string | null | undefined) => {
    if (!value) return
    try {
      urls.add(new URL(value, document.baseURI).href)
    } catch {
      // ignore malformed asset URLs
    }
  }
  add(new URL('index.html', scope).href)
  add(new URL('manifest.webmanifest', scope).href)
  for (const element of document.querySelectorAll<HTMLScriptElement>('script[src]')) add(element.src)
  for (const element of document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')) add(element.href)
  for (const element of document.querySelectorAll<HTMLLinkElement>('link[rel="manifest"]')) add(element.href)
  return [...urls]
}

export async function checkOfflineReady(): Promise<OfflineStatus> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator) || typeof caches === 'undefined') {
    return EMPTY
  }

  try {
    const registration = await withTimeout(navigator.serviceWorker.ready, 6000)
    if (!registration) {
      return { ...EMPTY, supported: true }
    }
    const scope = registration.scope
    const urls = currentAssetUrls(scope)
    const matches = await Promise.all(
      urls.map(async (url) => {
        try {
          return Boolean(await caches.match(url, { ignoreSearch: true }))
        } catch {
          return false
        }
      }),
    )
    const missing = urls.filter((_, index) => !matches[index])
    const persisted = navigator.storage?.persisted ? await navigator.storage.persisted() : false
    return {
      supported: true,
      ready: missing.length === 0,
      scope,
      cached: urls.length - missing.length,
      total: urls.length,
      missing,
      persisted,
    }
  } catch {
    return { ...EMPTY, supported: true }
  }
}

export async function prepareOffline(): Promise<OfflineStatus> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return EMPTY
  try {
    const registration = await navigator.serviceWorker.getRegistration()
    if (registration && navigator.onLine) {
      await registration.update()
    }
    await withTimeout(navigator.serviceWorker.ready, 8000)
  } catch {
    // update can fail offline; the readiness check below reports the real state
  }
  return checkOfflineReady()
}
