// =====================================================================
//  Rubrica dell'ospedale: logica senza interfaccia.
//  Una voce = { id, gruppo, nome, numero, note, ordine }.
// =====================================================================

const normalizza = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const soloCifre = (t) => String(t || '').replace(/\D/g, '')

/** ogni parola cercata deve comparire in gruppo, nome, numero o note; un numero si trova anche scritto senza spazi */
export function cerca(voci, query) {
  const parole = normalizza(query).split(/\s+/).filter(Boolean)
  if (!parole.length) return voci
  return voci.filter((v) => {
    const testo = normalizza(`${v.gruppo} ${v.nome} ${v.numero} ${v.note}`)
    const cifre = soloCifre(v.numero)
    return parole.every((p) => testo.includes(p) || (/^\d+$/.test(p) && cifre.includes(p)))
  })
}

/** [{ gruppo, voci: [...] }] in ordine alfabetico; le voci senza gruppo vanno sotto "Altro", in fondo */
export function perGruppo(voci) {
  const mappa = new Map()
  for (const v of voci) {
    const g = String(v.gruppo || '').trim() || 'Altro'
    if (!mappa.has(g)) mappa.set(g, [])
    mappa.get(g).push(v)
  }
  const ordina = (a, b) => (a.ordine || 0) - (b.ordine || 0) || a.nome.localeCompare(b.nome, 'it', { numeric: true })
  return [...mappa.entries()]
    .sort(([a], [b]) => (a === 'Altro') - (b === 'Altro') || a.localeCompare(b, 'it'))
    .map(([gruppo, vv]) => ({ gruppo, voci: vv.slice().sort(ordina) }))
}

/** indirizzo "tel:" per chiamare con un tocco: tiene cifre, +, *, # e la virgola (pausa).
 *  Nullo se non c'è un numero completo: un interno di poche cifre dal cellulare non si può chiamare. */
export function linkTelefono(numero) {
  const pulito = String(numero || '').replace(/[^\d+*#,]/g, '')
  return soloCifre(pulito).length >= 6 ? 'tel:' + pulito : null
}

/**
 * Elenco incollato → voci. Una voce per riga, campi separati da ";" o da tabulazione
 * (così si può incollare da un foglio di calcolo):   gruppo ; nome ; numero ; note
 * Con due soli campi si intende  nome ; numero.  Le righe vuote o senza nome si saltano.
 */
export function daElenco(testo) {
  const voci = [], scartate = []
  for (const riga of String(testo || '').split(/\r?\n/)) {
    if (!riga.trim()) continue
    const c = riga.split(/\t|;/).map((x) => x.trim())
    let v
    if (c.length === 1) v = null
    else if (c.length === 2) v = { gruppo: '', nome: c[0], numero: c[1], note: '' }
    else v = { gruppo: c[0], nome: c[1], numero: c[2] || '', note: c.slice(3).filter(Boolean).join('; ') }
    if (!v || !v.nome) { scartate.push(riga.trim()); continue }
    voci.push(v)
  }
  return { voci, scartate }
}

/** il contrario: per copiare la rubrica in un foglio di calcolo o passarla a un collega */
export const inElenco = (voci) => perGruppo(voci).flatMap((g) => g.voci)
  .map((v) => [v.gruppo, v.nome, v.numero, v.note].join('; ').replace(/(; )+$/, '')).join('\n')
