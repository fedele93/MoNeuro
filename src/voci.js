// =====================================================================
//  Voci "con una storia": logica senza interfaccia.
//
//  Una voce dell'elenco di un paziente non è solo "una cosa da fare": ha un
//  TIPO (esame, consulenza, terapia, pratica, promemoria), una DATA, un ESITO
//  e una NOTA. Spuntata, resta visibile come storia del ricovero.
//  Qui stanno: i tipi, il riconoscimento di tipo e data dal testo scritto,
//  l'ordinamento, il riepilogo del ricovero e le proposte per riordinare le
//  voci scritte prima che questi campi esistessero.
//  Tutte le funzioni accettano "oggi" per poter essere provate con date fisse.
// =====================================================================
import { èIndagine } from './indagini.js'

export const TIPI = [
  { v: 'esame', nome: 'Esame', plurale: 'Esami', icona: '🔬' },
  { v: 'consulenza', nome: 'Consulenza', plurale: 'Consulenze', icona: '👥' },
  { v: 'terapia', nome: 'Terapia', plurale: 'Terapie', icona: '💊' },
  { v: 'pratica', nome: 'Pratica', plurale: 'Pratiche', icona: '📄' },
  { v: 'promemoria', nome: 'Promemoria', plurale: 'Promemoria', icona: '•' },
]
export const tipoDi = (a) => TIPI.find((t) => t.v === a?.tipo) ?? TIPI[4]
/** i tipi per cui ha senso chiedere "com'è andata?" quando si spunta */
export const haEsito = (a) => a?.tipo === 'esame' || a?.tipo === 'consulenza'

export const ESITI_RAPIDI = ['Nella norma', 'Negativo', 'Invariato', 'Positivo', 'Vedi referto']
export const DESTINAZIONI = ['Domicilio', 'Riabilitazione', 'Lungodegenza / RSA', 'Hospice', 'Altro reparto', 'Altro ospedale']

// ---------- date ----------
const due = (n) => String(n).padStart(2, '0')
export const isoDi = (d) => `${d.getFullYear()}-${due(d.getMonth() + 1)}-${due(d.getDate())}`
/** "2026-11-16" → "16/11" (con l'anno solo se non è quello corrente) */
export function dataBreve(iso, oggi = new Date()) {
  if (!iso) return ''
  const [a, m, g] = String(iso).slice(0, 10).split('-').map(Number)
  if (!a || !m || !g) return ''
  return `${g}/${m}` + (a !== oggi.getFullYear() ? `/${String(a).slice(2)}` : '')
}
/** giorno e mese scritti senza anno: si sceglie l'anno che porta la data più vicino a oggi
 *  (a dicembre "10/1" è il gennaio che viene; a gennaio "20/12" è il dicembre appena passato) */
function conAnno(g, m, anno, oggi) {
  if (g < 1 || g > 31 || m < 1 || m > 12) return null
  let a = anno ? (anno < 100 ? 2000 + anno : anno) : oggi.getFullYear()
  let d = new Date(a, m - 1, g)
  if (d.getMonth() !== m - 1) return null                       // es. 31/2
  if (!anno) {
    const distanza = (d.getTime() - oggi.getTime()) / 864e5
    if (distanza > 60) d = new Date(a - 1, m - 1, g)            // troppo avanti: era l'anno scorso
    else if (distanza < -300) d = new Date(a + 1, m - 1, g)     // quasi un anno fa: è l'anno prossimo
  }
  return isoDi(d)
}

/**
 * Cerca una data scritta nel testo ("EEG 20.11", "Rx torace 25/11", "Ig vena dal 19/11 al 23/11").
 * Restituisce { testo (senza la data), data, data_fine } oppure null se non ne trova.
 * @param ancheConSpazio  accetta anche "7 12" (giorno e mese separati da uno spazio): più rischioso,
 *                        si usa solo dove l'utente conferma la proposta.
 */
export function estraiData(testo, oggi = new Date(), ancheConSpazio = false) {
  const t = String(testo || '')
  const sep = ancheConSpazio ? '[./\\- ]' : '[./\\-]'
  const una = `(?<![\\d:])(\\d{1,2})${sep}(\\d{1,2})(?:[./\\-](\\d{2,4}))?(?![\\d:hH])`
  // intervallo: "dal 19/11 al 23/11", "19/11 - 23/11"
  const intervallo = new RegExp(`(?:\\bdal\\s+)?${una}\\s*(?:al|a|-|–|→)\\s*${una}`, 'i').exec(t)
  if (intervallo) {
    const da = conAnno(+intervallo[1], +intervallo[2], +intervallo[3] || 0, oggi)
    const a = conAnno(+intervallo[4], +intervallo[5], +intervallo[6] || 0, oggi)
    if (da && a) return { testo: pulisci(t.replace(intervallo[0], ' ')), data: da, data_fine: a }
  }
  const m = new RegExp(`(?:\\b(?:dal|del|il)\\s+)?${una}`, 'i').exec(t)
  if (!m) return null
  if (/\bore\s*$/i.test(t.slice(0, m.index))) return null       // "ore 22.30" è un orario
  const data = conAnno(+m[1], +m[2], +m[3] || 0, oggi)
  if (!data) return null
  const resto = pulisci(t.replace(m[0], ' '))
  if (!resto) return null                                       // il testo era solo una data: lo lascio com'è
  return { testo: resto, data, data_fine: null }
}
const pulisci = (t) => t.replace(/\s+/g, ' ').replace(/\s+([,;.])/g, '$1').replace(/^[\s,;.\-–]+|[\s,;\-–]+$/g, '')

// ---------- tipo dal testo ----------
const PAROLE = {
  consulenza: /\b(consulenz\w*|valutazione\s+(?!rischio)\w+|rivalutazione\s+\w+)\b/i,
  pratica: /\b(dimission\w*|hospice|modul\w+|certificat\w+|lettera|trasferiment\w+|piano terapeutico|impegnativ\w+|document\w+|relazione)\b/i,
  esame: /\b(tc|tac|rm|rmn|rx|eeg|ecg|emg|eng|eco\w*|doppler|holter|pet|spect|rachicentesi|pl|liquor|emocolt\w*|urinocolt\w*|coprocolt\w*|tampon\w+|broncoaspirato|esam\w+|prelie\w+|routine|ematochimic\w+|emocromo|elettroliti|ammonio|tropo\w*|dosaggio|anticorp\w+|ab|ag|sierolog\w+|biopsia|angio\w*|scintigrafia|colonscopia|gastroscopia|potenziali|polisonnografia|test)\b/i,
}
// il nome di una specialità scritto da solo ("Nefrologica", "Chirurgica", "Gastro") sta per una consulenza
const SPECIALITA = /\b(nefrolog\w*|chirurg\w*|gastro|gastroenterolog\w*|cardio|cardiolog\w*|otorino\w*|orl|nch|neurochirurg\w*|infettiv\w*|internist\w*|diabetolog\w*|endocrin\w*|oculist\w*|psichiatr\w*|fisiatr\w*|urolog\w*|pneumolog\w*|rianimat\w*|anestesi\w*|ematolog\w*|oncolog\w*|dermatolog\w*|ortopedi\w*|logoped\w*|geriatr\w*|palliativ\w*)\b/i
/** indovina il tipo da ciò che è stato scritto; null se non c'è un indizio (resta un promemoria) */
export function tipoDaTesto(testo) {
  const t = String(testo || '')
  if (/dimission/i.test(t)) return 'pratica'
  if (PAROLE.consulenza.test(t)) return 'consulenza'
  if (èIndagine(t) || PAROLE.esame.test(t)) return 'esame'
  if (SPECIALITA.test(t)) return 'consulenza'
  if (PAROLE.pratica.test(t)) return 'pratica'
  return null
}
/** dove va il paziente, se il testo lo dice ("Dimissione a domicilio", "trasferimento hospice") */
export function destinazioneDaTesto(testo) {
  const t = String(testo || '')
  if (/domicilio|casa\b/i.test(t)) return 'Domicilio'
  if (/hospice/i.test(t)) return 'Hospice'
  if (/riabilit/i.test(t)) return 'Riabilitazione'
  if (/\brsa\b|lungodegen/i.test(t)) return 'Lungodegenza / RSA'
  return ''
}

/** ciò che serve per creare una voce a partire dal testo scritto nel campo "Nuova voce" */
export function daTestoNuovo(testo, oggi = new Date()) {
  const trovata = estraiData(testo, oggi)
  const pulito = trovata ? trovata.testo : String(testo).trim()
  let tipo = tipoDaTesto(pulito)
  if (trovata?.data_fine) tipo = 'terapia'                      // "dal … al …" è un periodo: una terapia
  return { testo: pulito, tipo, data: trovata?.data ?? null, data_fine: trovata?.data_fine ?? null }
}

// ---------- ordinamento ed etichette ----------
/** giorno a cui la voce "appartiene" nella storia: la sua data, altrimenti quando è stata spuntata o creata */
export const giornoDi = (a) => a.data || (a.fatta_il || a.creata_il || '').slice(0, 10)
/** voci fatte: dalla più recente */
export const ordStoria = (a, b) => giornoDi(b).localeCompare(giornoDi(a)) || (b.fatta_il || '').localeCompare(a.fatta_il || '')
/** "19/11 → 23/11", "dal 1/12", "16/11" */
export function etichettaData(a, oggi = new Date()) {
  if (!a.data && !a.data_fine) return ''
  if (a.tipo === 'terapia') {
    if (a.data && a.data_fine) return `${dataBreve(a.data, oggi)} → ${dataBreve(a.data_fine, oggi)}`
    if (a.data) return `dal ${dataBreve(a.data, oggi)}`
    return `fino al ${dataBreve(a.data_fine, oggi)}`
  }
  return dataBreve(a.data, oggi)
}

// ---------- paziente ----------
export const etaTesto = (p) => { const e = String(p?.eta ?? '').trim(); return e ? `${e} aa` : '' }
export const haDimissione = (p) => Boolean(p?.dim_data || p?.dim_destinazione || String(p?.dim_note || '').trim())
/** "Dimissione 4/12 · Domicilio" */
export function etichettaDimissione(p, oggi = new Date()) {
  return [p.dim_data ? dataBreve(p.dim_data, oggi) : 'data da definire', p.dim_destinazione].filter(Boolean).join(' · ')
}
/** quanti giorni mancano alla dimissione prevista (0 = oggi, negativo = passata); null se non c'è una data */
export function giorniAllaDimissione(p, oggi = new Date()) {
  if (!p?.dim_data) return null
  const [a, m, g] = p.dim_data.split('-').map(Number)
  return Math.round((new Date(a, m - 1, g) - new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate())) / 864e5)
}
export const diarioOrdinato = (p) => (Array.isArray(p?.diario) ? p.diario : []).slice()
  .sort((a, b) => (b.data || '').localeCompare(a.data || '') || (b.creata_il || '').localeCompare(a.creata_il || ''))

// ---------- riepilogo del ricovero ----------
const punto = (t) => { const x = String(t || '').replace(/\s+/g, ' ').trim(); return !x ? '' : /[.!?]$/.test(x) ? x : x + '.' }
const dataLunga = (iso) => { const [a, m, g] = String(iso).split('-'); return `${+g}/${+m}/${a}` }

/**
 * Testo riassuntivo del ricovero, da copiare (lettera di dimissione, consegne).
 * @param voci     tutte le voci del paziente (fatte e da fare, con le sotto-voci)
 * @param opzioni  { conNome: metti nome ed età in testa }
 */
export function riepilogoRicovero(p, voci, { conNome = true } = {}, oggi = new Date()) {
  const radici = voci.filter((a) => !a.parent_id)
  const figli = (id) => voci.filter((a) => a.parent_id === id)
  const perData = (a, b) => giornoDi(a).localeCompare(giornoDi(b))
  /** "16/11 EEG: lieve miglioramento" (le sotto-voci, se ci sono, in coda tra parentesi) */
  const riga = (a) => {
    const d = etichettaData(a, oggi)
    const sotto = figli(a.id).map((f) => f.testo.trim() + (f.esito ? ` ${f.esito.trim()}` : '')).join('; ')
    return (d ? d + ' ' : '') + a.testo.trim() + (a.esito?.trim() ? ': ' + a.esito.trim() : '') + (sotto ? ` (${sotto})` : '')
  }
  const fatte = radici.filter((a) => a.fatta).sort(perData)
  const blocco = (titolo, righe) => (righe.length ? `${titolo}:\n` + righe.map((r) => '- ' + r).join('\n') : '')

  const testa = [
    conNome ? [p.nome, etaTesto(p)].filter(Boolean).join(', ') + '.' : (etaTesto(p) ? `Pz di ${etaTesto(p)}.` : ''),
    p.data_ricovero ? `Ricovero dal ${dataLunga(p.data_ricovero)}.` : '',
  ].filter(Boolean).join(' ')
  const terapie = radici.filter((a) => a.tipo === 'terapia').sort(perData)
  const sospese = radici.filter((a) => !a.fatta && a.tipo !== 'terapia')
  const parti = [
    testa,
    p.diagnosi?.trim() ? 'Diagnosi: ' + punto(p.diagnosi) : '',
    p.allergie?.trim() ? 'Allergie: ' + punto(p.allergie) : '',
    blocco('Decorso', diarioOrdinato(p).reverse().map((v) => `${dataBreve(v.data, oggi)} ${v.testo.trim()}`)),
    blocco('Esami eseguiti', fatte.filter((a) => a.tipo === 'esame').map(riga)),
    blocco('Consulenze', fatte.filter((a) => a.tipo === 'consulenza').map(riga)),
    blocco('Terapie', terapie.map((a) => riga(a) + (a.fatta ? '' : ' (in corso)'))),
    blocco('Altro eseguito', fatte.filter((a) => a.tipo !== 'esame' && a.tipo !== 'consulenza' && a.tipo !== 'terapia').map(riga)),
    blocco('In sospeso', sospese.map(riga)),
    haDimissione(p) ? 'Dimissione prevista: ' + punto(etichettaDimissione(p, oggi) + (p.dim_note?.trim() ? ' – ' + p.dim_note.trim() : '')) : '',
    p.note?.trim() ? 'Appunti: ' + punto(p.note) : '',
  ]
  return parti.filter(Boolean).join('\n\n')
}

// =====================================================================
//  RIORDINO delle voci scritte prima che esistessero tipo, data ed esito.
//  Chi usava l'elenco come diario scriveva la data nel testo e il risultato
//  in una sotto-voce. Qui si PROPONE come sistemarle; decide l'utente.
// =====================================================================

/** una sotto-voce sembra un appunto pratico (chi chiamare, dove è stato spedito) più che un risultato */
const sembraNota = (t) => /\b(contatt\w+|chiam\w+|telefon\w+|spedit\w+|inviat\w+|richiest\w+|prenot\w+|sollecit\w+|chied\w+)\b/i.test(t) || /\d{6,}/.test(t.replace(/\s/g, ''))
/** una sotto-voce sembra un esame a sé (va lasciata com'è): è nell'elenco delle indagini o porta una sua data */
const sembraEsame = (t, oggi) => èIndagine(t) || Boolean(estraiData(t, oggi, true)) || PAROLE.esame.test(t)

/**
 * Proposta per una voce "vecchia" (senza tipo). Restituisce null se non c'è nulla da proporre.
 * { id, prima, dopo: { testo, tipo, data, data_fine }, figli: 'esito' | 'nota' | 'lascia', testoFigli, fatta }
 */
export function propostaVoce(a, figli, oggi = new Date()) {
  if (a.tipo || a.parent_id) return null
  const trovata = estraiData(a.testo, oggi, true)
  const testo = trovata ? trovata.testo : a.testo.trim()
  let tipo = tipoDaTesto(testo)
  if (trovata?.data_fine) tipo = 'terapia'
  const data = a.data || trovata?.data || null
  const data_fine = a.data_fine || trovata?.data_fine || null

  const testi = figli.map((f) => f.testo.trim()).filter(Boolean)
  let uso = 'lascia'
  if (testi.length && !a.esito && !figli.some((f) => f.fatta)) {
    if (testi.every((t) => sembraNota(t))) uso = 'nota'
    else if (!testi.some((t) => sembraEsame(t, oggi))) uso = 'esito'
  }
  // un esito in una sotto-voce dice che l'esame è stato fatto: se non c'era un indizio, lo considero un esame
  if (uso === 'esito' && !tipo) tipo = 'esame'
  const passata = data && data <= isoDi(oggi)
  // "eseguita" se c'è un risultato, oppure se ha una data passata e non è ancora in attesa di qualcosa
  const fatta = a.fatta || (tipo !== 'terapia' && (uso === 'esito' || (passata && !a.stato && (tipo === 'esame' || tipo === 'consulenza'))))
  if (!tipo && !data && uso === 'lascia') return null
  // "Dimissione a domicilio il 4/12" non è una voce dell'elenco: è la dimissione prevista del paziente
  const dimissione = /dimission/i.test(testo) && data && !a.fatta && !testi.length
    ? { dim_data: data, dim_destinazione: destinazioneDaTesto(testo) } : null
  return {
    dimissione, id: a.id, prima: a.testo, dopo: { testo, tipo, data, data_fine }, figli: uso, testoFigli: testi.join('; '), nFigli: testi.length, fatta: Boolean(fatta) }
}

/** proposta per il paziente: l'età scritta nel nome ("Rossi Mario 85 aa") e la diagnosi scritta negli appunti */
export function propostaPaziente(p) {
  const out = {}
  if (!String(p.eta ?? '').trim()) {
    const m = /^(.*?\S)\s+(\d{1,3})\s*(?:aa|a\.?|anni)?\.?\s*$/i.exec(String(p.nome || '').trim())
    if (m && +m[2] > 0 && +m[2] < 120) { out.nome = m[1].replace(/[,;]\s*$/, ''); out.eta = m[2] }
  }
  if (!String(p.diagnosi || '').trim() && String(p.note || '').trim()) {
    const righe = p.note.split('\n')
    // la prima riga degli appunti è quasi sempre la diagnosi; le altre restano appunti
    if (righe[0].trim() && !estraiData(righe[0], new Date(), false)) { out.diagnosi = righe[0].trim(); out.note = righe.slice(1).join('\n').trim() }
  }
  return Object.keys(out).length ? out : null
}

/**
 * Traduce una proposta (eventualmente corretta dall'utente) nelle operazioni da fare.
 * Restituisce { patch (per la voce), eliminaFigli (true se le sotto-voci confluiscono in esito o nota) }.
 */
export function applicaProposta(pr, oggi = new Date()) {
  const patch = { testo: pr.dopo.testo, tipo: pr.dopo.tipo || 'promemoria', data: pr.dopo.data, data_fine: pr.dopo.data_fine }
  if (pr.figli === 'esito') patch.esito = pr.testoFigli
  if (pr.figli === 'nota') patch.nota = pr.testoFigli
  if (pr.fatta) Object.assign(patch, { fatta: true, stato: null })
  return { patch, eliminaFigli: pr.figli !== 'lascia', oggi: isoDi(oggi) }
}
