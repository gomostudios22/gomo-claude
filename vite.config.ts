import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => ({
  // Build para el visor de artefactos de Claude: rutas relativas y sin service worker
  base: mode === 'artefacto' ? './' : process.env.BASE_PATH || '/',
  build: mode === 'artefacto' ? { outDir: 'dist-artefacto' } : undefined,
  plugins: [
    react(),
    mode === 'artefacto' && {
      name: 'meta-visor',
      transformIndexHtml: (html: string) =>
        html.replace(
          '</title>',
          '</title>\n    <meta name="claude:search" content="App de consulta de nutrición deportiva de Juan Peláez: atletas, mediciones de pliegues y composición corporal, fotos antes y después, agenda y cobros, con datos ficticios de demostración." />',
        ),
    },
    tailwindcss(),
    mode !== 'artefacto' && VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Pliegue · Peláez Nutrición Deportiva',
        short_name: 'Pliegue',
        description: 'Mediciones, evolución, cobros y agenda de tus atletas.',
        lang: 'es-ES',
        theme_color: '#10112A',
        background_color: '#F2F3F9',
        display: 'standalone',
        orientation: 'portrait',
        start_url: process.env.BASE_PATH || '/',
        scope: process.env.BASE_PATH || '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallback: '/index.html',
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        runtimeCaching: [
          {
            // Lecturas de Supabase: red primero, caché si no hay conexión
            urlPattern: ({ url }) => url.hostname.endsWith('.supabase.co') && url.pathname.startsWith('/rest/'),
            handler: 'NetworkFirst',
            options: { cacheName: 'supabase-rest', networkTimeoutSeconds: 4 },
          },
        ],
      },
    }),
  ],
  test: { environment: 'jsdom' },
}) as never)
