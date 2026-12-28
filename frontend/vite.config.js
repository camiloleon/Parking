import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const ruta = r => fileURLToPath(new URL(r, import.meta.url))

// Modo demo: la misma app con datos inventados en memoria, sin Firebase.
const demo = {
  base: './',
  resolve: {
    alias: [
      { find: /^firebase\/(app|auth|firestore)$/, replacement: ruta('./src/demo/firebase.js') },
      { find: './enrutador', replacement: ruta('./src/demo/enrutador.js') },
    ],
  },
  build: {
    outDir: 'dist-demo', target: 'esnext', copyPublicDir: false, assetsInlineLimit: 1e6,
    rolldownOptions: { input: ruta('./demo.html') },
  },
}

export default defineConfig(({ mode }) => ({
  base: '/Parking/',
  plugins: [
    react(),
    tailwindcss(),
  ],
  ...(mode === 'demo' ? demo : {}),
}))
