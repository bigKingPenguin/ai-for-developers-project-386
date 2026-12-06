import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import type { PreviewServer, ViteDevServer } from 'vite'
import { matchSectionPath } from './src/sectionPaths.ts'

function serveSectionPages(server: ViteDevServer | PreviewServer) {
  // После раздачи ресурсов Vite мог подставить .html для адреса без расширения.
  return () => server.middlewares.use((request, response, next) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') return next()
    const path = request.originalUrl?.split('?')[0] ?? ''
    if (path === '/' || matchSectionPath(path)) {
      request.url = '/index.html'
    } else if (request.url?.endsWith('.html') && !path.endsWith('.html')) {
      response.statusCode = 404
      response.end()
      return
    }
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
  server: { host: '127.0.0.1', port: 5173, strictPort: true, proxy: { '/api': 'http://127.0.0.1:8080' } },
})
