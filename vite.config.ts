import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import basicSsl from '@vitejs/plugin-basic-ssl'
import { defineConfig } from 'vite'

const useHttps = process.env.HTTPS === '1'

export default defineConfig({
  plugins: [vue(), tailwindcss(), ...(useHttps ? [basicSsl()] : [])],
  worker: { format: 'es' },
  // Avoid a Vite reload in the middle of a call on first worklet use.
  optimizeDeps: { include: ['@shiguredo/rnnoise-wasm'] },
  server: {
    host: true,
    // Ignore packaging output, but keep the shared shortcut definitions in desktop/src live.
    watch: { ignored: [path.resolve(__dirname, 'desktop/release').replaceAll('\\', '/') + '/**'] },
    proxy: {
      '/socket.io': {
        target: 'http://localhost:8000',
        ws: true,
      },
      '/api': {
        target: 'http://localhost:8000',
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
