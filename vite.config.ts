import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const repo = process.env.GITHUB_REPOSITORY?.split('/')[1]
const pagesBase =
  process.env.DEPLOY_TARGET === 'pages' && repo
    ? repo.endsWith('.github.io')
      ? '/'
      : `/${repo}/`
    : '/'

export default defineConfig({
  base: pagesBase,
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '1.0.0'),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        id: './',
        name: 'NutriTrack — дневник питания',
        short_name: 'NutriTrack',
        description: 'Калории, белки, жиры и углеводы. Дневник питания, планер и PDF-отчёт.',
        lang: 'ru',
        dir: 'ltr',
        start_url: './',
        scope: './',
        display: 'standalone',
        display_override: ['standalone', 'minimal-ui'],
        orientation: 'portrait-primary',
        prefer_related_applications: false,
        background_color: '#FFF8EC',
        theme_color: '#FFF8EC',
        categories: ['health', 'food', 'lifestyle'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: 'icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        shortcuts: [
          {
            name: 'Добавить еду',
            short_name: 'Добавить',
            url: './?action=add',
            icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }],
          },
          {
            name: 'Сегодня',
            short_name: 'Сегодня',
            url: './?page=today',
            icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }],
          },
          {
            name: 'Планер',
            short_name: 'Планер',
            url: './?page=planner',
            icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }],
          },
          {
            name: 'Отчёт PDF',
            short_name: 'Отчёт',
            url: './?page=report',
            icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }],
          },
        ],
      },
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,woff2,ttf,jpg,jpeg,webp}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: ({ request, url }) =>
              ['script', 'style', 'font', 'image'].includes(request.destination) ||
              url.pathname.endsWith('.webmanifest'),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'nutritrack-assets',
              expiration: { maxEntries: 120, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
          {
            urlPattern: ({ url }) => url.hostname === 'openfoodfacts.org' || url.hostname.endsWith('.openfoodfacts.org'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'open-food-facts',
              networkTimeoutSeconds: 6,
              cacheableResponse: { statuses: [0, 200] },
              expiration: { maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 7 },
            },
          },
        ],
      },
    }),
  ],
})
