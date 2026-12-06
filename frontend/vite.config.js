import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(() => {
  const { PORT } = loadEnv('', new URL('../backend/', import.meta.url).pathname, 'PORT')
  const proxy = { '/api': `http://127.0.0.1:${PORT || 3000}` }

  return {
    server: { proxy },
    preview: { proxy },
    devtools: { apply: 'serve' },
    plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
  }
})
