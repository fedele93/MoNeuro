import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// - base './' : tutti i percorsi sono relativi, quindi la stessa costruzione funziona su
//   GitHub Pages, nell'app Android (file locali) e in qualunque sottocartella.
// - nomi dei file fissi (assets/reparto.js): il service worker può tenerli in cache per
//   l'uso offline senza cambiare elenco a ogni costruzione.
// - VITE_DATI: dove sono i dati degli strumenti presi da Neurologia per schemi
//   (qui stanno in public/data, cioè accanto alla pagina).
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { host: true },
  define: { 'import.meta.env.VITE_DATI': JSON.stringify('./data/') },
  build: {
    rollupOptions: {
      output: {
        entryFileNames: 'assets/reparto.js',
        chunkFileNames: 'assets/reparto-supabase.js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
  },
})
