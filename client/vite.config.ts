import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    strictPort: true,
    host: '127.0.0.1',
    hmr: {
      port: 3000,
      overlay: false
    }
  },
  preview: {host:'127.0.0.1'},
  clearScreen: false,
  test: {
    globals: true,
    environment: 'node'
  }
})