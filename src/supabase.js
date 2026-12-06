// =====================================================================
//  Dove stanno i dati: due modalità, scelte sul dispositivo.
//
//  - LOCALE (predefinita): nessun server. I dati restano nel browser di
//    questo dispositivo (vedi locale.js). Funziona senza rete.
//  - ONLINE: l'app si collega a un progetto Supabase (indirizzo + chiave
//    pubblica inseriti in Impostazioni e ricordati su questo dispositivo).
//    Login, tempo reale e notifiche funzionano come nell'app originale.
//
//  Il resto del codice usa sempre "supabase", senza sapere quale dei due c'è dietro.
// =====================================================================
import { creaLocale } from './locale'

const CHIAVE_SERVER = 'neuroReparto:server'

/** indirizzo di questa sezione (es. https://…/Neurologia-per-schemi/strumenti/reparto/) */
export const INDIRIZZO_APP = new URL('./', location.href).href

// tengo solo "https://xxxx.supabase.co": se è stato incollato anche un percorso (es. /rest/v1/) lo scarto
function soloIndirizzo(u) {
  const x = new URL(String(u).trim())
  if (x.protocol !== 'https:' && x.hostname !== 'localhost') throw new Error('L\'indirizzo deve iniziare con https://')
  return x.origin
}

export function serverSalvato() {
  try {
    const s = JSON.parse(localStorage.getItem(CHIAVE_SERVER) || 'null')
    return s?.url && s?.key ? s : null
  } catch { return null }
}

/** il client in uso: locale oppure Supabase. Viene impostato da avvia(), prima di mostrare l'app. */
export let supabase = null
/** true = i dati sono solo su questo dispositivo */
export let locale = true
export const configurato = true

export async function avvia() {
  const s = serverSalvato()
  if (!s) {
    supabase = creaLocale()
    locale = true
    return
  }
  // la libreria Supabase viene scaricata solo se serve
  const { createClient } = await import('@supabase/supabase-js')
  supabase = createClient(s.url, s.key, {
    auth: { persistSession: true, autoRefreshToken: true },
    realtime: { params: { eventsPerSecond: 10 } },
  })
  locale = false
}

/** passa alla modalità online: salva indirizzo e chiave pubblica e ricarica l'app */
export function collega(url, key) {
  const indirizzo = soloIndirizzo(url)
  const chiave = String(key || '').trim()
  if (!chiave) throw new Error('Manca la chiave pubblica (anon / publishable).')
  if (chiave.startsWith('sb_secret_')) throw new Error('Questa è la chiave SEGRETA: non va mai inserita in un\'app. Usa la chiave publishable (o anon).')
  if (chiave.startsWith('eyJ')) {
    let ruolo
    try { ruolo = JSON.parse(atob(chiave.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role } catch { /* non leggibile */ }
    if (ruolo && ruolo !== 'anon') throw new Error(`Questa è la chiave "${ruolo}": non va mai inserita in un'app. Usa la chiave anon (o publishable).`)
  }
  localStorage.setItem(CHIAVE_SERVER, JSON.stringify({ url: indirizzo, key: chiave }))
  location.reload()
}

/** torna alla modalità locale (i dati sul server restano dove sono) */
export function scollega() {
  try { localStorage.removeItem(CHIAVE_SERVER) } catch { /* ignora */ }
  location.reload()
}

// Informazioni non segrete per il controllo della configurazione (Amministrazione)
export function infoConfigurazione() {
  const s = serverSalvato()
  if (!s) return { progetto: 'solo questo dispositivo', tipo: '—' }
  const key = s.key
  let progetto = '—'
  try { progetto = new URL(s.url).hostname.split('.')[0] } catch { /* url non valido */ }
  let tipo = 'non riconosciuta ✗'
  if (key.startsWith('sb_publishable_')) tipo = 'publishable ✓'
  else if (key.startsWith('eyJ')) tipo = 'anon ✓'
  return { progetto, tipo }
}
