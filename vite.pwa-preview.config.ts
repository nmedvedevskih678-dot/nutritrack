import { defineConfig } from 'vite'
import basicSsl from '@vitejs/plugin-basic-ssl'

export default defineConfig({
  plugins: [basicSsl()],
  preview: {
    host: '0.0.0.0',
    port: 4177,
    strictPort: true,
  },
})
