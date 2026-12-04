import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// En développement, Vite redirige /api et /ws vers le backend Spring Boot (port 8081).
// host: true rend le serveur accessible depuis les téléphones du même réseau Wi-Fi.
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'quizflow-office-entry',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const request = req as typeof req & { url?: string }
          if (request.url?.match(/^\/office(?:[?]|$|\/(?:activities|sessions|panel)(?:[?]|\/|$))/)) {
            const query = request.url.indexOf('?')
            request.url = '/office.html' + (query === -1 ? '' : request.url.slice(query))
          } else {
            const response = res as typeof res & { setHeader(name: string, value: string): void }
            response.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups')
          }
          next()
        })
      },
    },
  ],
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        office: 'office.html',
      },
    },
  },
  server: {
    host: true,
    port: 5173,
    headers: {
      // Google Identity Services recommends this policy for HTTP localhost testing.
      'Referrer-Policy': 'no-referrer-when-downgrade',
    },
    proxy: {
      '/api': 'http://localhost:8081',
      '/ws': { target: 'ws://localhost:8081', ws: true },
    },
  },
})
