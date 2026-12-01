import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Both pages are copied as static assets by Flutter's web build.
export default defineConfig(({ mode }) => {
  const account = mode === 'account'
  return {
    root: account ? 'account' : '.',
    base: account ? '/account/' : './',
    plugins: [react()],
    server: { fs: { allow: [new URL('..', import.meta.url).pathname] } },
    build: {
      target: 'es2022',
      outDir: account ? '../../flutter_app/web/account' : '../flutter_app/web/demo',
      emptyOutDir: true,
    },
    resolve: { dedupe: ['react', 'react-dom'] },
  }
})
