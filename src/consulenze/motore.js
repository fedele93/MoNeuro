// =====================================================================
//  Consulenze: dal modulo degli appunti al testo della consulenza.
//  Funzioni "pure": ricevono la consulenza e restituiscono testo.
// =====================================================================

export const CAMPI_TESTO = ['allergie', 'apr', 'terapia', 'storia', 'eon', 'esami', 'cd', 'indicazioni']

export const consulenzaNuova = () => ({
  sigla: '', eta: '', provenienza: '', quesito: '', scenario: '',
  allergie: '', apr: '', terapia: '', storia: '', eon: '', esami: '', cd: '', indicazioni: '',
  chiusa: false, paziente_id: null,
})

const pulito = (t) => String(t || '').replace(/\s+/g, ' ').trim()
/** frase che finisce con un punto (senza raddoppiarlo) */
const frase = (t) => { const x = pulito(t); return !x ? '' : /[.!?]$/.test(x) ? x : x + '.' }
const conEtichetta = (etichetta, t) => (pulito(t) ? frase(etichetta + ' ' + pulito(t)) : '')

/**
 * Testo della consulenza in un unico paragrafo, nell'ordine d'uso:
 * età, allergie, APR, terapia, storia, EON, esami, conclusione diagnostica, indicazioni.
 * Le parti vuote vengono saltate. Non contiene né nome né sigla del paziente:
 * l'identità sta già nel gestionale in cui il testo viene incollato.
 */
export function testoConsulenza(c) {
  const eta = pulito(c.eta)
  const parti = [
    eta ? `Pz di anni ${eta}.` : '',
    pulito(c.allergie) ? conEtichetta('Allergie:', c.allergie) : '',
    conEtichetta('APR:', c.apr),
    conEtichetta('Terapia domiciliare:', c.terapia),
    frase(c.storia),
    conEtichetta('EON:', c.eon),
    conEtichetta('Esami visionati:', c.esami),
    conEtichetta('CD:', c.cd),
    conEtichetta('Si consiglia:', c.indicazioni),
  ]
  return parti.filter(Boolean).join(' ')
}

/** aggiunge una frase in coda a un campo: con virgola per l'EON (elenco di reperti), a capo logico per le indicazioni */
export function accoda(testo, aggiunta, separatore = '; ') {
  const t = String(testo || '').trimEnd()
  if (!t) return aggiunta
  if (t.includes(aggiunta)) return t
  return t.replace(/[;,]$/, '') + (/[.!?]$/.test(t) ? ' ' : separatore) + aggiunta
}

/** frase per il controllo ambulatoriale con la dicitura esatta del catalogo regionale */
export const fraseImpegnativa = (p) =>
  `Controllo ambulatoriale da prenotare tramite CUP con impegnativa per "${p.denominazione_estesa}" (cod. ${p.codice_regionale_alfa}).`

/** restituisce le allergie da riportare nella scheda del paziente; stringa vuota se il campo dice che non ce ne sono */
export function allergiaVera(testo) {
  const t = pulito(testo)
  return /^(nega|negate|nessuna|non note|non riferite|no|ndp|-)\b/i.test(t) || /^-+$/.test(t) ? '' : t
}

/** titolo breve per l'elenco: "R.M. · 69 aa · PS" */
export function titoloBreve(c) {
  return [pulito(c.sigla) || 'Senza sigla', pulito(c.eta) && `${pulito(c.eta)} aa`, pulito(c.provenienza)].filter(Boolean).join(' · ')
}
export const haContenuto = (c) => ['sigla', 'eta', 'quesito', ...CAMPI_TESTO].some((k) => pulito(c[k]))
