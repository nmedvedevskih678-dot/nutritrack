import { registerSW } from 'virtual:pwa-register'

export const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    window.dispatchEvent(new Event('nutritrack:pwa-update'))
  },
  onOfflineReady() {
    window.dispatchEvent(new Event('nutritrack:offline-ready'))
  },
})
