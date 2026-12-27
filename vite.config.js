import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig(({ mode }) => ({
  plugins: [react()], base: './',
  // "npm run previa" gera a versão de demonstração, que roda sem PHP.
  publicDir: mode === 'demo' || mode === 'estatico' ? false : 'public',
  build: { outDir: { demo: 'previa', estatico: 'estatico' }[mode] || 'publicar', assetsInlineLimit: 0, cssMinify: false },
  server: { proxy: { '/api': 'http://127.0.0.1:8080', '/uploads': 'http://127.0.0.1:8080' } },
}))
