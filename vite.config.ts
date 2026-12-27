import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const pkg = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf-8'),
) as { version: string }

const OUT_DIR = 'docs'

/** Записывает docs/version.json с текущей версией из package.json. */
function versionJson(): Plugin {
  return {
    name: 'justnotes-version-json',
    apply: 'build',
    closeBundle() {
      const dir = resolve(process.cwd(), OUT_DIR)
      mkdirSync(dir, { recursive: true })
      writeFileSync(
        resolve(dir, 'version.json'),
        JSON.stringify({ version: pkg.version, builtAt: new Date().toISOString() }, null, 2) + '\n',
      )
    },
  }
}

export default defineConfig({
  // Относительные пути — для корректной работы на GitHub Pages (в подпапке репозитория)
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  build: {
    outDir: OUT_DIR,
    emptyOutDir: true,
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['favicon-32.png', 'apple-touch-icon.png', 'logo.png'],
      manifestFilename: 'manifest.webmanifest',
      manifest: {
        name: 'JustNotes',
        short_name: 'JustNotes',
        description: 'Простые текстовые заметки в стиле Apple Notes',
        lang: 'ru',
        start_url: './',
        scope: './',
        id: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#F7F5EE',
        theme_color: '#F7F5EE',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        ],
      },
      workbox: {
        navigateFallback: 'index.html',
        globPatterns: ['**/*.{js,css,html,png,svg,webmanifest}'],
        globIgnores: ['version.json'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        cleanupOutdatedCaches: true,
      },
    }),
    versionJson(),
  ],
})
