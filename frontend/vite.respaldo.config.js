import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

// Apps Script solo ofrece en su menú las funciones declaradas en el nivel superior.
const FUNCIONES = ['activar', 'enviarResumenSemanal', 'restaurarCopia']

export default defineConfig({
  publicDir: false,
  build: {
    outDir: fileURLToPath(new URL('../respaldo', import.meta.url)),
    emptyOutDir: false,
    minify: false,
    target: 'es2019',
    lib: { entry: fileURLToPath(new URL('./respaldo/principal.js', import.meta.url)), formats: ['iife'], name: 'Respaldo', fileName: () => 'Codigo.gs' },
    rolldownOptions: {
      output: {
        banner: '// Archivo generado con `npm run build:respaldo`. Los cambios se hacen en frontend/respaldo/.',
        footer: FUNCIONES.map(f => `function ${f}() { Respaldo.${f}(); }`).join('\n'),
      },
    },
  },
})
