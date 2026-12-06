// =====================================================================
//  File sul dispositivo: salvare e condividere un file di testo (backup).
//
//  - Nell'app Android il sito gira dentro una "WebView", dove il normale
//    download non funziona: lì si parla con l'app tramite l'oggetto
//    window.AndroidApp (vedi android/…/FileBridge.java), che apre le
//    finestre "Salva in…" e "Condividi" di Android.
//  - Nel browser si usano il download e, dove esiste, la condivisione del browser.
// =====================================================================

const ponte = typeof window !== 'undefined' && window.AndroidApp?.postMessage ? window.AndroidApp : null

/** true dentro l'app Android (con il ponte per i file) */
export const nellApp = Boolean(ponte)

// richieste in attesa di risposta dall'app: id -> funzione da chiamare
const attese = new Map()
if (ponte) {
  ponte.onmessage = (e) => {
    try {
      const r = JSON.parse(e.data)
      attese.get(r.id)?.(r)
      attese.delete(r.id)
    } catch { /* risposta non leggibile: ignoro */ }
  }
}
function chiediAllApp(azione, nome, testo) {
  return new Promise((ok, ko) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`
    attese.set(id, (r) => (r.esito === 'errore' ? ko(new Error(r.messaggio || 'Operazione non riuscita')) : ok(r.esito)))
    ponte.postMessage(JSON.stringify({ id, azione, nome, mime: 'application/json', testo }))
  })
}

/** salva il testo in un file; restituisce 'ok' oppure 'annullato' */
export async function salvaFile(nome, testo) {
  if (ponte) return chiediAllApp('salva', nome, testo)
  const url = URL.createObjectURL(new Blob([testo], { type: 'application/json' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: nome })
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
  return 'ok'
}

function fileDaCondividere(nome, testo) {
  try {
    const f = new File([testo], nome, { type: 'application/json' })
    return navigator.canShare?.({ files: [f] }) ? f : null
  } catch { return null }
}

/** si può inviare il file a un'altra app o a un altro telefono? */
export const puoCondividere = nellApp || Boolean(fileDaCondividere('prova.json', '{}'))

/** apre "Condividi" con il file (Quick Share, Bluetooth, messaggi…); 'ok' oppure 'annullato' */
export async function condividiFile(nome, testo) {
  if (ponte) return chiediAllApp('condividi', nome, testo)
  const f = fileDaCondividere(nome, testo)
  if (!f) throw new Error('Questo browser non permette di condividere file: usa "Salva backup".')
  try { await navigator.share({ files: [f], title: nome }); return 'ok' } catch (e) {
    if (e?.name === 'AbortError') return 'annullato'
    throw e
  }
}
