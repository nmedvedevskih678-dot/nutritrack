import { registerSW } from 'virtual:pwa-register'

export const updateSW = registerSW({
  immediate: true,
  onOfflineReady() {
    window.dispatchEvent(new Event('nutritrack:offline-ready'))
  },
})
