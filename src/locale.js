// =====================================================================
//  Modalità locale: i dati restano su questo dispositivo (localStorage).
//
//  Questo file imita la piccola parte del client Supabase usata dall'app
//  (from().select()/insert()/update()/delete(), rpc(), channel(), auth),
//  così il resto del codice è identico in modalità locale e online.
//  Riproduce anche le regole che nel database online sono scritte in
//  supabase/schema.sql: valori predefiniti, unicità, cancellazioni a
//  cascata, data della consegna, trasferimento del paziente.
// =====================================================================

export const CHIAVE_DB = 'neuroReparto:db'
export const UTENTE_LOCALE = 'locale'
const VERSIONE = 1
const TABELLE = ['profili', 'reparti', 'letti', 'pazienti', 'attivita', 'pacchetti',
  'impostazioni', 'richieste_accesso', 'notifiche_iscrizioni',
  'consulenze', // consulenze di guardia: esistono solo qui, non nel database online
  'rubrica']    // numeri utili: in locale è una sola, online ce n'è una per ospedale

// pacchetti iniziali di esempio (gli stessi dello schema online): da adattare ai propri protocolli
const PACCHETTI_INIZIALI = [
  ['Ingresso (generale)', [
    { t: 'Riconciliazione terapia domiciliare' },
    { t: 'Esami ematici di ingresso', f: ['Emocromo', 'Funzionalità renale ed elettroliti', 'Funzionalità epatica', 'Coagulazione', 'Glicemia'] },
    { t: 'ECG' },
    { t: 'Valutazione rischio cadute e lesioni da pressione' },
    { t: 'Contatto con i familiari / caregiver' },
  ]],
  ['Ictus ischemico', [
    { t: 'TC encefalo di controllo a 24h' }, { t: 'RM encefalo' }, { t: 'Ecocolordoppler TSA' },
    { t: 'Ecocardiogramma' }, { t: 'Monitoraggio ECG / Holter' },
    { t: 'Esami fattori di rischio', f: ['Profilo lipidico', 'HbA1c', 'TSH'] },
    { t: 'Screening disfagia' }, { t: 'Valutazione fisiatrica' }, { t: 'Valutazione logopedica' },
    { t: 'Impostare terapia antitrombotica' }, { t: 'Profilassi TVP' },
  ]],
  ['Post trombolisi / trombectomia', [
    { t: 'NIHSS seriati' }, { t: 'Monitoraggio PA' }, { t: 'Glicemia' },
    { t: 'TC encefalo di controllo a 24h' }, { t: 'Antitrombotici solo dopo TC di controllo' },
  ]],
  ['Ictus emorragico', [
    { t: 'TC encefalo di controllo' }, { t: 'Angio-TC' }, { t: 'Controllo PA al target' },
    { t: 'Coagulazione / reverse anticoagulante' }, { t: 'Consulenza neurochirurgica' },
    { t: 'Screening disfagia' }, { t: 'Valutazione fisiatrica' },
  ]],
  ['Crisi epilettica', [
    { t: 'EEG' }, { t: 'RM encefalo' },
    { t: 'Esami', f: ['Glicemia', 'Elettroliti, Ca, Mg', 'CK', 'Livelli antiepilettici'] },
    { t: 'ECG' }, { t: 'Valutare terapia antiepilettica' }, { t: 'Informare su idoneità alla guida' },
  ]],
  ['Malattia demielinizzante', [
    { t: 'RM encefalo e midollo con mdc' },
    { t: 'Rachicentesi', f: ['Esame chimico-fisico', 'Bande oligoclonali', 'Indice IgG'] },
    { t: 'Potenziali evocati' },
    { t: 'Esami', f: ['Vitamina D', 'Autoimmunità', 'Anticorpi AQP4 / MOG'] },
    { t: 'Programmare terapia' },
  ]],
  ['Dimissione', [
    { t: 'Lettera di dimissione' }, { t: 'Prescrizioni / piani terapeutici' },
    { t: 'Prenotare controllo ambulatoriale' }, { t: 'Esami da eseguire dopo la dimissione' },
    { t: 'Riabilitazione / continuità assistenziale' },
  ]],
]

const uuid = () =>
  crypto.randomUUID?.() ??
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    return (c === 'x' ? r : (r & 3) | 8).toString(16)
  })
const adesso = () => new Date().toISOString()
const oggi = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const errore = (message) => Object.assign(new Error(message), { locale: true })

// ---------------------------------------------------------------- archivio
function archivioNuovo() {
  const db = { versione: VERSIONE }
  for (const t of TABELLE) db[t] = []
  db.profili.push({ id: UTENTE_LOCALE, nome: 'Io', email: null, ruolo: 'admin', attivo: true, scadenza: null, creato_il: adesso() })
  db.pacchetti = PACCHETTI_INIZIALI.map(([nome, voci], i) => ({ id: uuid(), nome, ordine: i + 1, voci, aggiornato_il: adesso() }))
  return db
}

function controlla(db) {
  if (!db || typeof db !== 'object') throw errore('Il file non contiene un archivio valido.')
  for (const t of TABELLE) {
    if (db[t] === undefined) db[t] = []
    if (!Array.isArray(db[t])) throw errore('Il file non contiene un archivio valido.')
  }
  if (!db.profili.some((p) => p.id === UTENTE_LOCALE))
    db.profili.push({ id: UTENTE_LOCALE, nome: 'Io', email: null, ruolo: 'admin', attivo: true, scadenza: null, creato_il: adesso() })
  db.versione = VERSIONE
  return db
}

/** leggo sempre dal dispositivo: se l'app è aperta in due schede, nessuna lavora su una copia vecchia */
function leggi() {
  let testo = null
  try { testo = localStorage.getItem(CHIAVE_DB) } catch { throw errore('Questo browser non permette di salvare dati sul dispositivo (navigazione privata?).') }
  if (!testo) {
    const db = archivioNuovo()
    scrivi(db)
    return db
  }
  try { return controlla(JSON.parse(testo)) } catch {
    throw errore('I dati salvati su questo dispositivo sono danneggiati: ripristina un backup da Impostazioni.')
  }
}

function scrivi(db) {
  try { localStorage.setItem(CHIAVE_DB, JSON.stringify(db)) } catch {
    throw errore('Salvataggio non riuscito: spazio sul dispositivo esaurito o salvataggio bloccato dal browser.')
  }
}

/** testo del backup (tutti i dati) */
export function esportaBackup() {
  return JSON.stringify({ app: 'neuro-reparto', esportato_il: adesso(), dati: leggi(), strumenti: leggiStrumenti() }, null, 1)
}

// Preferenze degli strumenti salvate a parte sul dispositivo (non legate a un paziente):
// entrano nel backup così non si perdono cambiando telefono.
const CHIAVI_STRUMENTI = ['sdo:cartella', 'sdo:preferiti', 'sdo:pacchetti', 'impegnative:lista']
function leggiStrumenti() {
  const out = {}
  for (const k of CHIAVI_STRUMENTI) {
    try { const v = localStorage.getItem(k); if (v != null) out[k] = JSON.parse(v) } catch { /* valore non leggibile: lo salto */ }
  }
  return out
}

/** sostituisce tutti i dati con quelli del backup; restituisce un riepilogo */
export function importaBackup(testo) {
  let j
  try { j = JSON.parse(testo) } catch { throw errore('Il file non è un backup valido.') }
  if (j?.app !== 'neuro-reparto' || !j.dati) throw errore('Il file non è un backup di questa app.')
  const db = controlla(j.dati)
  scrivi(db)
  for (const k of CHIAVI_STRUMENTI) {
    if (j.strumenti && k in j.strumenti) { try { localStorage.setItem(k, JSON.stringify(j.strumenti[k])) } catch { /* ignora */ } }
  }
  return { reparti: db.reparti.length, pazienti: db.pazienti.filter((p) => !p.dimesso).length }
}

/** quanti dati ci sono sul dispositivo (per le Impostazioni) */
export function riepilogoDati() {
  try {
    const db = leggi()
    return { reparti: db.reparti.length, pazienti: db.pazienti.filter((p) => !p.dimesso).length, attivita: db.attivita.filter((a) => !a.fatta).length }
  } catch { return null }
}

// ---------------------------------------------------------------- tempo reale (fra schede dello stesso browser)
const canali = new Set()
let radio = null
try {
  radio = new BroadcastChannel('neuroReparto')
  radio.onmessage = (e) => consegna(e.data)
} catch { /* browser senza BroadcastChannel: nessuna sincronizzazione fra schede */ }

function consegna(eventi) {
  for (const ev of eventi) {
    for (const ch of canali) {
      for (const h of ch.ascolti) {
        if (h.table !== ev.table) continue
        if (h.event !== '*' && h.event !== ev.event) continue
        if (h.filter) {
          const m = /^(\w+)=eq\.(.*)$/.exec(h.filter)
          const riga = ev.new ?? ev.old
          if (m && String(riga?.[m[1]]) !== m[2]) continue
        }
        try { h.cb({ eventType: ev.event, table: ev.table, new: ev.new ?? {}, old: ev.old ?? {} }) } catch (e) { console.error(e) }
      }
    }
  }
}
function annuncia(eventi) {
  if (!eventi.length) return
  setTimeout(() => consegna(eventi), 0)
  try { radio?.postMessage(eventi) } catch { /* ignora */ }
}

// ---------------------------------------------------------------- regole delle tabelle
const PREDEFINITI = {
  profili: () => ({ nome: '', email: null, ruolo: 'medico', attivo: true, scadenza: null, creato_il: adesso() }),
  reparti: () => ({ ordine: 0 }),
  letti: () => ({ ordine: 0, creato_il: adesso() }),
  pazienti: () => ({
    note: '', dimesso: false, creato_il: adesso(), aggiornato_il: adesso(), aggiornato_da: UTENTE_LOCALE,
    consegna: '', gravita: 0, rianimazione: null, allergie: '', consegna_il: null, consegna_da: null,
    data_ricovero: oggi(),
    sdo: null,          // codici della scheda di dimissione: { principale, secondarie, procedure }
    impegnative: null,  // prestazioni da richiedere: { voci: [codici numerici], quesito }
    consulenza_id: null, // consulenza da cui è nato il ricovero, se c'è
    eta: '', diagnosi: '',                              // età e diagnosi / motivo del ricovero
    dim_data: null, dim_destinazione: '', dim_note: '', // dimissione prevista
    diario: [],                                         // note di decorso: [{ id, data, testo, creata_il }]
    cartella: null,                                     // adempimenti di cartella: { <voce>: { s, nota, il } } (vedi cartella.js)
  }),
  attivita: () => ({
    parent_id: null, urgente: false, fatta: false, creata_da: UTENTE_LOCALE, creata_il: adesso(),
    fatta_da: null, fatta_il: null, guardia: false, ora: null, scadenza: null, ripeti_ore: null,
    ripeti_orari: null, assegnata_a: null, stato: null, stato_il: null, stato_da: null,
    tipo: null, data: null, data_fine: null, esito: '', nota: '', // voce "con una storia" (vedi voci.js)
  }),
  pacchetti: () => ({ ordine: 0, voci: [], aggiornato_il: adesso() }),
  richieste_accesso: () => ({ messaggio: '', stato: 'in_attesa', creata_il: adesso(), gestita_da: null, gestita_il: null }),
  notifiche_iscrizioni: () => ({ user_id: UTENTE_LOCALE, reparti: null, creato_il: adesso() }),
  impostazioni: () => ({}),
  consulenze: () => ({ creata_il: adesso(), aggiornata_il: adesso(), chiusa: false, paziente_id: null }),
  rubrica: () => ({ gruppo: '', numero: '', note: '', ordine: 0, aggiornato_il: adesso() }),
}
const STATI_AMMESSI = [null, 'da_richiedere', 'da_prenotare', 'da_eseguire', 'da_scaricare']

/** controlli di unicità e coerenza (come i vincoli del database online) */
function verifica(db, tabella, riga) {
  const altri = db[tabella].filter((x) => x.id !== riga.id)
  if (tabella === 'reparti' || tabella === 'pacchetti') {
    if (!String(riga.nome || '').trim()) throw errore('Nome mancante')
    if (altri.some((x) => x.nome === riga.nome)) throw errore(`duplicate key: esiste già "${riga.nome}"`)
  }
  if (tabella === 'pazienti') {
    if (!db.letti.some((l) => l.id === riga.letto_id)) throw errore('Letto non trovato')
    if (!riga.dimesso && altri.some((x) => !x.dimesso && x.letto_id === riga.letto_id))
      throw errore('duplicate key: il letto è già occupato da un altro paziente')
  }
  if (tabella === 'attivita') {
    if (!db.pazienti.some((p) => p.id === riga.paziente_id)) throw errore('Paziente non trovato')
    if (!STATI_AMMESSI.includes(riga.stato ?? null)) throw errore('Stato non valido')
  }
  if (tabella === 'letti' && !db.reparti.some((r) => r.id === riga.reparto_id)) throw errore('Reparto non trovato')
}

/** elimina le righe e, a cascata, quelle che ne dipendono; restituisce gli eventi da annunciare */
function elimina(db, tabella, ids, eventi = []) {
  const via = new Set(ids)
  if (!via.size) return eventi
  const tolte = db[tabella].filter((x) => via.has(x.id))
  db[tabella] = db[tabella].filter((x) => !via.has(x.id))
  for (const r of tolte) eventi.push({ event: 'DELETE', table: tabella, old: r })
  const figli = (tab, campo) => elimina(db, tab, db[tab].filter((x) => via.has(x[campo])).map((x) => x.id), eventi)
  if (tabella === 'reparti') { figli('letti', 'reparto_id'); figli('pazienti', 'reparto_id'); figli('attivita', 'reparto_id') }
  if (tabella === 'letti') figli('pazienti', 'letto_id')
  if (tabella === 'pazienti') figli('attivita', 'paziente_id')
  if (tabella === 'attivita') figli('attivita', 'parent_id')
  return eventi
}

// ---------------------------------------------------------------- interrogazioni
const CHIAVE_ESTERNA = { letti: 'letto_id', reparti: 'reparto_id', pazienti: 'paziente_id' }

function valore(testo) {
  const t = testo.replace(/^"(.*)"$/, '$1')
  if (t === 'true') return true
  if (t === 'false') return false
  if (t === 'null') return null
  return t
}
const CONFRONTI = {
  eq: (a, b) => a === b,
  neq: (a, b) => a !== b,
  gte: (a, b) => a != null && a >= b,
  gt: (a, b) => a != null && a > b,
  lte: (a, b) => a != null && a <= b,
  lt: (a, b) => a != null && a < b,
}

class Interrogazione {
  constructor(tabella) {
    if (!TABELLE.includes(tabella)) this.sbagliata = `Tabella sconosciuta: ${tabella}`
    this.tabella = tabella
    this.op = 'select'
    this.filtri = []
    this.colonne = '*'
    this.opzioni = {}
  }
  select(colonne = '*', opzioni = {}) {
    if (this.op === 'select') { this.colonne = colonne; this.opzioni = opzioni }
    return this
  }
  insert(righe) { this.op = 'insert'; this.righe = [].concat(righe); return this }
  update(patch) { this.op = 'update'; this.patch = patch; return this }
  delete() { this.op = 'delete'; return this }
  eq(c, v) { this.filtri.push((r) => r[c] === v); return this }
  in(c, vs) { this.filtri.push((r) => vs.includes(r[c])); return this }
  ilike(c, modello) {
    const re = new RegExp('^' + modello.split('%').map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$', 'i')
    this.filtri.push((r) => re.test(r[c] ?? ''))
    return this
  }
  /** es. or('fatta.eq.false,fatta_il.gte."2026-01-01T00:00:00Z"') */
  or(espressione) {
    const prove = espressione.split(',').map((pezzo) => {
      const m = /^(\w+)\.(\w+)\.(.*)$/.exec(pezzo.trim())
      if (!m || !CONFRONTI[m[2]]) { this.sbagliata = `Filtro non gestito in modalità locale: ${pezzo}`; return () => false }
      const v = valore(m[3])
      return (r) => CONFRONTI[m[2]](r[m[1]], v)
    })
    this.filtri.push((r) => prove.some((p) => p(r)))
    return this
  }
  order(c, { ascending = true } = {}) { this.ordine = [c, ascending]; return this }
  limit(n) { this.limite = n; return this }
  maybeSingle() { this.singola = true; return this }
  single() { this.singola = true; return this }

  then(ok, ko) {
    return Promise.resolve().then(() => this.esegui()).then(ok, ko)
  }

  esegui() {
    try {
      if (this.sbagliata) throw errore(this.sbagliata)
      const db = leggi()
      const passa = (r) => this.filtri.every((f) => f(r))
      if (this.op === 'select') return this.leggi(db, passa)

      const eventi = []
      if (this.op === 'insert') {
        for (const r of this.righe) {
          const riga = { id: uuid(), ...PREDEFINITI[this.tabella](), ...r }
          if (db[this.tabella].some((x) => x.id === riga.id)) throw errore('duplicate key: riga già presente')
          verifica(db, this.tabella, riga)
          db[this.tabella].push(riga)
          eventi.push({ event: 'INSERT', table: this.tabella, new: riga })
        }
      } else if (this.op === 'update') {
        db[this.tabella] = db[this.tabella].map((vecchia) => {
          if (!passa(vecchia)) return vecchia
          const riga = { ...vecchia, ...this.patch }
          if (this.tabella === 'pazienti') {
            riga.aggiornato_il = adesso()
            riga.aggiornato_da = UTENTE_LOCALE
            // la consegna porta la data dell'ultima modifica (come il trigger "tocca_paziente")
            if (['consegna', 'gravita', 'rianimazione', 'allergie'].some((k) => riga[k] !== vecchia[k])) {
              riga.consegna_il = adesso()
              riga.consegna_da = UTENTE_LOCALE
            }
          }
          if (this.tabella === 'attivita' && riga.stato !== vecchia.stato) {
            riga.stato_il = riga.stato ? adesso() : null
            riga.stato_da = riga.stato ? UTENTE_LOCALE : null
          }
          if (this.tabella === 'pacchetti') riga.aggiornato_il = adesso()
          verifica(db, this.tabella, riga)
          eventi.push({ event: 'UPDATE', table: this.tabella, new: riga, old: vecchia })
          return riga
        })
      } else if (this.op === 'delete') {
        const ids = db[this.tabella].filter(passa).map((x) => x.id)
        if (this.tabella === 'reparti' && db.pazienti.some((p) => ids.includes(p.reparto_id) && !p.dimesso))
          throw errore('Il reparto ha pazienti ricoverati: trasferiscili o dimettili prima di eliminarlo')
        elimina(db, this.tabella, ids, eventi)
      }
      scrivi(db)
      annuncia(eventi)
      return { data: null, error: null }
    } catch (e) {
      return { data: null, error: { message: e?.message || String(e) }, count: null }
    }
  }

  leggi(db, passa) {
    let righe = db[this.tabella].filter(passa)
    if (this.ordine) {
      const [c, crescente] = this.ordine
      righe = righe.slice().sort((a, b) => {
        const x = a[c], y = b[c]
        const d = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), 'it')
        return crescente ? d : -d
      })
    }
    const count = righe.length
    if (this.limite != null) righe = righe.slice(0, this.limite)
    if (this.opzioni.head) return { data: null, error: null, count }
    // colonne di un'altra tabella, es. "letti(nome)": aggiungo la riga collegata
    const collegate = [...String(this.colonne).matchAll(/(\w+)\s*\(/g)].map((m) => m[1]).filter((t) => CHIAVE_ESTERNA[t])
    righe = righe.map((r) => {
      const copia = { ...r }
      for (const t of collegate) copia[t] = db[t].find((x) => x.id === r[CHIAVE_ESTERNA[t]]) ?? null
      return copia
    })
    if (this.singola) return { data: righe[0] ?? null, error: null }
    return { data: righe, error: null, count: this.opzioni.count ? count : null }
  }
}

// ---------------------------------------------------------------- funzioni (come quelle in schema.sql)
const FUNZIONI = {
  crea_reparto(db, { p_nome, p_letti = 0 }, eventi) {
    const nome = String(p_nome || '').trim()
    if (!nome) throw errore('Nome del reparto mancante')
    if (p_letti < 0 || p_letti > 200) throw errore('Numero di letti non valido')
    const reparto = { id: uuid(), nome, ordine: Math.max(0, ...db.reparti.map((r) => r.ordine)) + 1 }
    verifica(db, 'reparti', reparto)
    db.reparti.push(reparto)
    eventi.push({ event: 'INSERT', table: 'reparti', new: reparto })
    for (let n = 1; n <= p_letti; n++) {
      const letto = { id: uuid(), reparto_id: reparto.id, nome: String(n), ordine: n, creato_il: adesso() }
      db.letti.push(letto)
      eventi.push({ event: 'INSERT', table: 'letti', new: letto })
    }
    return reparto.id
  },
  trasferisci_paziente(db, { p_paziente, p_letto }, eventi) {
    const letto = db.letti.find((l) => l.id === p_letto)
    if (!letto) throw errore('Letto non trovato')
    const i = db.pazienti.findIndex((p) => p.id === p_paziente)
    if (i < 0) throw errore('Paziente non trovato')
    const nuovo = { ...db.pazienti[i], letto_id: letto.id, reparto_id: letto.reparto_id, aggiornato_il: adesso() }
    verifica(db, 'pazienti', nuovo)
    eventi.push({ event: 'UPDATE', table: 'pazienti', new: nuovo, old: db.pazienti[i] })
    db.pazienti[i] = nuovo
    db.attivita = db.attivita.map((a) => {
      if (a.paziente_id !== p_paziente || a.reparto_id === letto.reparto_id) return a
      const n = { ...a, reparto_id: letto.reparto_id }
      eventi.push({ event: 'UPDATE', table: 'attivita', new: n, old: a })
      return n
    })
    return null
  },
}

// ---------------------------------------------------------------- client
const SOLO_ONLINE = { message: 'Funzione disponibile solo collegando l\'app a un server.' }

export function creaLocale() {
  const session = { user: { id: UTENTE_LOCALE, email: '' } }
  return {
    from: (tabella) => new Interrogazione(tabella),
    async rpc(nome, parametri = {}) {
      try {
        if (!FUNZIONI[nome]) return { data: null, error: SOLO_ONLINE }
        const db = leggi()
        const eventi = []
        const data = FUNZIONI[nome](db, parametri, eventi)
        scrivi(db)
        annuncia(eventi)
        return { data, error: null }
      } catch (e) {
        return { data: null, error: { message: e?.message || String(e) } }
      }
    },
    channel() {
      const ch = {
        ascolti: [],
        on(_tipo, filtro, cb) { ch.ascolti.push({ ...filtro, cb }); return ch },
        subscribe(cb) { canali.add(ch); setTimeout(() => cb?.('SUBSCRIBED'), 0); return ch },
      }
      return ch
    },
    removeChannel(ch) { canali.delete(ch) },
    auth: {
      getSession: async () => ({ data: { session }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signInWithPassword: async () => ({ data: { session }, error: null }),
      signOut: async () => ({ error: null }),
      updateUser: async () => ({ data: null, error: SOLO_ONLINE }),
      resetPasswordForEmail: async () => ({ data: null, error: SOLO_ONLINE }),
    },
    functions: { invoke: async () => ({ data: null, error: SOLO_ONLINE }) },
  }
}
