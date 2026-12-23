import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// base './' para o build funcionar em qualquer subpasta (Vercel, GitHub Pages, artifact)
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const alvo = env.VITE_API_PROXY || 'http://localhost:8000'
  // No desenvolvimento, o Vite encaminha estas rotas para o Django: front e API ficam na
  // MESMA origem (localhost:5173), então o cookie de sessão e o CSRF funcionam sem CORS.
  // Em produção, um proxy reverso faz o mesmo papel (docs/07-setup.md).
  const proxy = Object.fromEntries(['/api', '/admin', '/static', '/media'].map((p) => [p, { target: alvo, changeOrigin: false }]))
  return {
    base: './',
    plugins: [react(), tailwindcss()],
    server: { proxy },
  }
})
