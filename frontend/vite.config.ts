import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import type { PreviewServer, ViteDevServer } from 'vite'
import { matchSectionPath } from './src/sectionPaths.ts'

function serveSectionPages(server: ViteDevServer | PreviewServer) {
  server.middlewares.use((request, _response, next) => {
    const path = request.url?.split('?')[0] ?? ''
    if (matchSectionPath(path)) request.url = '/index.html'
    next()
  })
}

export default defineConfig({
  appType: 'mpa',
  plugins: [
    vue(),
    tailwindcss(),
    {
      name: 'public-section-pages',
      configureServer: serveSectionPages,
      configurePreviewServer: serveSectionPages,
    },
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
})
