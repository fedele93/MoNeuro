// =====================================================================
//  Cartella clinica: le cose "di carta" di un ricovero, senza interfaccia.
//
//  Non sono voci cliniche (quelle stanno nell'elenco del paziente): sono gli
//  adempimenti che ogni ricovero ha, sempre gli stessi, in tre momenti:
//  INGRESSO (frontespizio, consensi, familiare, riconciliazione), SDO
//  (diagnosi e procedure) e DIMISSIONE (lettera, terapia, prescrizioni,
//  certificato, chiusura in cartella e su Edotto).
//
//  Per cambiare l'elenco basta modificare VOCI qui sotto.
//  Ciò che si salva sul paziente è solo lo stato di ogni voce:
//    paziente.cartella = { <id voce>: { s: 'fatta' | 'no', nota, il } }
//  ('no' = non serve per questo paziente; una voce mai toccata non compare).
// =====================================================================

export const FASI = [
  { v: 'ingresso', nome: 'Ingresso' },
  { v: 'sdo', nome: 'SDO' },
  { v: 'dimissione', nome: 'Dimissione' },
]

/**
 * id       non va cambiato: è la chiave con cui lo stato è salvato sul paziente
 * breve    nome corto, per dire "manca: …" nella scheda del letto
 * nota     suggerimento per la nota facoltativa della voce
 * dopo     voci che di norma vanno fatte prima di questa
 * aiuto    promemoria mostrato sotto la voce
 */
export const VOCI = [
  { id: 'frontespizio_in', fase: 'ingresso', breve: 'frontespizio', testo: 'Frontespizio: nome e cognome, data e ora d\'ingresso', nota: 'ora d\'ingresso' },
  { id: 'consensi', fase: 'ingresso', breve: 'consensi', testo: 'Consenso al trattamento dei dati personali: 3 firme', aiuto: 'Un solo foglio, tre firme.' },
  { id: 'familiare', fase: 'ingresso', breve: 'familiare', testo: 'Contatti di un familiare', nota: 'chi è (figlia, moglie…)' },
  { id: 'riconciliazione', fase: 'ingresso', breve: 'riconciliazione', testo: 'Riconciliazione terapeutica', aiuto: 'La terapia che il paziente faceva a casa, confrontata con quella prescritta in reparto.' },

  { id: 'sdo_diagnosi', fase: 'sdo', breve: 'diagnosi SDO', testo: 'Diagnosi: principale e secondarie' },
  { id: 'sdo_procedure', fase: 'sdo', breve: 'procedure SDO', testo: 'Procedure',
    aiuto: 'Un esame ripetuto si mette una volta sola (più TC = una TC). Gli esami ematici non si mettono; rachicentesi e analisi del liquor sì.' },

  { id: 'terapia_dom', fase: 'dimissione', breve: 'terapia domiciliare', testo: 'Terapia domiciliare' },
  { id: 'lettera', fase: 'dimissione', breve: 'lettera', testo: 'Lettera di dimissione: firmata e consegnata al paziente', dopo: ['terapia_dom'] },
  { id: 'prescrizioni', fase: 'dimissione', breve: 'prescrizioni', testo: 'Prescrizioni su Edotto', nota: 'cosa (farmaci, controlli…)' },
  { id: 'malattia', fase: 'dimissione', breve: 'certificato', testo: 'Certificato di malattia con prognosi (SIST)', nota: 'giorni di prognosi', aiuto: 'Solo se il paziente lavora: altrimenti segna "non serve".' },
  { id: 'frontespizio_out', fase: 'dimissione', breve: 'data di uscita', testo: 'Frontespizio: data e ora di dimissione', nota: 'ora di dimissione' },
  { id: 'dim_cartella', fase: 'dimissione', breve: 'dimissione in cartella', testo: 'Dimissione in cartella clinica', dopo: ['lettera'] },
  { id: 'dim_edotto', fase: 'dimissione', breve: 'dimissione Edotto', testo: 'Dimissione su Edotto', dopo: ['dim_cartella'] },
]
const perId = Object.fromEntries(VOCI.map((v) => [v.id, v]))
export const voceDi = (id) => perId[id] || null

/** ciò che l'app sa già da sola: i codici messi nella cartella SDO del paziente (solo archivio locale) */
function daSola(paziente, id) {
  if (id === 'sdo_diagnosi') return Boolean(paziente?.sdo?.principale)
  if (id === 'sdo_procedure') return (paziente?.sdo?.procedure?.length || 0) > 0
  return false
}

/**
 * Stato di una voce per questo paziente:
 *   s     'fatta' | 'no' (non serve) | '' (da fare)
 *   auto  vero se risulta fatta perché l'app lo vede da sola (codici SDO), non perché l'hai spuntata
 */
export function statoVoce(paziente, id) {
  const r = paziente?.cartella?.[id]
  if (r?.s === 'fatta' || r?.s === 'no') return { s: r.s, nota: r.nota || '', il: r.il || null, auto: false }
  const auto = daSola(paziente, id)
  return { s: auto ? 'fatta' : '', nota: r?.nota || '', il: null, auto }
}
const chiusa = (paziente, id) => statoVoce(paziente, id).s !== ''

/** le voci che andrebbero fatte prima e non lo sono ancora */
export function daFarePrima(paziente, id) {
  return (voceDi(id)?.dopo || []).filter((x) => !chiusa(paziente, x)).map(voceDi)
}

/**
 * Nuovo valore di paziente.cartella dopo aver cambiato una voce.
 * patch: { s?, nota? }. Una voce tornata "da fare" e senza nota viene tolta: l'oggetto resta piccolo.
 */
export function conVoce(cartella, id, patch, adesso = new Date()) {
  const prima = cartella?.[id] || {}
  const nuova = { ...prima, ...patch }
  if ('s' in patch) nuova.il = patch.s ? adesso.toISOString() : null
  const resto = { ...(cartella || {}) }
  if (!nuova.s && !String(nuova.nota || '').trim()) delete resto[id]
  else resto[id] = { s: nuova.s || '', nota: String(nuova.nota || '').trim(), il: nuova.il || null }
  return resto
}

/**
 * Il punto della situazione.
 *   fatte / totale   le voci "non serve" non contano
 *   mancanti         voci ancora da fare, nell'ordine dell'elenco
 *   fasi             [{ v, nome, fatte, totale, mancanti }]
 */
export function riepilogo(paziente) {
  const fasi = FASI.map((f) => {
    const voci = VOCI.filter((v) => v.fase === f.v)
    const stati = voci.map((v) => ({ v, s: statoVoce(paziente, v.id).s }))
    return {
      ...f,
      fatte: stati.filter((x) => x.s === 'fatta').length,
      totale: stati.filter((x) => x.s !== 'no').length,
      mancanti: stati.filter((x) => x.s === '').map((x) => x.v),
    }
  })
  return {
    fasi,
    fatte: fasi.reduce((n, f) => n + f.fatte, 0),
    totale: fasi.reduce((n, f) => n + f.totale, 0),
    mancanti: fasi.flatMap((f) => f.mancanti),
  }
}

/** una riga per la scheda del letto: "4/12 · manca: consensi, familiare +6" */
export function etichetta(paziente, quante = 2) {
  const r = riepilogo(paziente)
  if (r.mancanti.length === 0) return 'completa ✓'
  const nomi = r.mancanti.slice(0, quante).map((v) => v.breve).join(', ')
  const altre = r.mancanti.length - quante
  return `${r.fatte}/${r.totale} · manca: ${nomi}${altre > 0 ? ` +${altre}` : ''}`
}

/**
 * Quante voci meritano un richiamo a scheda chiusa:
 *  - quelle d'ingresso, dal secondo giorno di ricovero (il primo giorno è normale che manchino);
 *  - tutte, quando la dimissione è prevista per oggi o domani (o è già passata).
 * @param giornoRicovero   1 = giorno d'ingresso
 * @param giorniDimissione giorni alla dimissione prevista (null se non programmata)
 */
export function daRichiamare(paziente, giornoRicovero, giorniDimissione) {
  const r = riepilogo(paziente)
  if (giorniDimissione !== null && giorniDimissione !== undefined && giorniDimissione <= 1) return r.mancanti.length
  if ((giornoRicovero || 1) >= 2) return r.fasi[0].mancanti.length
  return 0
}

// ---------- regole SDO sulle procedure ----------
// Gli esami del sangue e delle urine non sono procedure da SDO: non vanno nemmeno proposti.
// (Il liquor sì: la rachicentesi è una procedura, 03.31.)
const EMATICI = /\b(esam\w+ ematic\w+|ematochimic\w+|emocromo|routine|prelie\w+|funzionalit\w+ (renale|epatica)|elettroliti|coagulazione|inr|glicemi\w+|hba1c|profilo lipidico|tsh|vitamina|folati|ves|pcr|emogas\w*|ega|ammonio|tropo\w+|d-?dimero|dosaggio|sierolog\w+|emocolt\w+|urinocolt\w+|esame urine|autoimmunit\w+)\b/i
const LIQUOR = /\b(liquor\w*|rachicentesi|puntura lombare|csf)\b/i
/** vero se questa attività può diventare una procedura della SDO (falso per gli esami ematici) */
export const daCodificare = (a) => {
  const t = String(a?.testo || '')
  return LIQUOR.test(t) || !EMATICI.test(t)
}
