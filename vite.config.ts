import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// base './' para o build funcionar em qualquer subpasta (Vercel, GitHub Pages, artifact)
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
})
