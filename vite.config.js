import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { crx } from '@crxjs/vite-plugin'
import manifest from './manifest.json'

export default defineConfig({
  plugins: [react(), tailwindcss(), crx({ manifest })],
  build: {
    // VITE'S PRELOAD HELPER ADDS <link rel="modulepreload" href="/assets/..."> TO THE PAGE.
    // IN THE CONTENT SCRIPT THAT PAGE IS THE SOCIAL SITE, SO IT WOULD REQUEST FILES FROM
    // e.g. youtube.com. EXTENSION FILES LOAD FROM DISK, SO PRELOADING GAINS NOTHING.
    modulePreload: false,
  },
  optimizeDeps: {
    include: ['react-icons/ci', 'react-icons/md'],
  },
  server: {
    cors: {
      origin: '*',
    },
  },
  legacy: {
    skipWebSocketTokenCheck: true,
  },
})