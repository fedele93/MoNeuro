import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { avvia, scollega } from './supabase'
// gli stili viaggiano dentro il file JavaScript: così la pagina è fatta di soli due file
// (index.html + reparto.js) e si aggiorna tutta insieme, senza restare con stili vecchi in cache
import stiliApp from './styles.css?inline'
import stiliStrumenti from './strumenti/strumenti.css?inline'

const stili = stiliApp + stiliStrumenti

const foglio = document.createElement('style')
foglio.textContent = stili
document.head.appendChild(foglio)

/** il service worker tiene l'app in cache (uso senza rete) e riceve le notifiche push */
function serviceWorker() {
  if (!('serviceWorker' in navigator)) return
  navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => { /* es. dentro l'app Android: non serve */ })
}

const radice = createRoot(document.getElementById('root'))
avvia().then(() => {
  serviceWorker()
  radice.render(<App />)
}).catch((e) => {
  console.error(e)
  radice.render(
    <div className="centro">
      <div className="box">
        <h1>Server non raggiungibile</h1>
        <p>Per la modalità online serve la connessione a Internet. Controlla la rete e riprova.</p>
        <button className="btn primario" onClick={() => location.reload()}>Riprova</button>
        <button className="btn" onClick={scollega}>Usa i dati di questo dispositivo (senza server)</button>
      </div>
    </div>,
  )
})
