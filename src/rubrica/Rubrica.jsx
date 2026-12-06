import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase, locale, serverSalvato } from '../supabase'
import { BottoneCopia, TestataPagina, leggiLocale, scriviLocale } from '../strumenti/comuni'
import * as M from './motore'

// =====================================================================
//  Rubrica: i numeri utili dell'ospedale, da chiamare con un tocco.
//
//  - Modalità locale: la rubrica sta nell'archivio del dispositivo e la modifichi tu.
//  - Modalità online: ogni ospedale ha la sua; la modifica l'amministratore
//    dell'ospedale e tutti gli altri la leggono. L'ultima versione scaricata resta
//    sul dispositivo, così è consultabile anche senza rete.
// =====================================================================

const uuid = () => crypto.randomUUID?.() ?? String(Date.now()) + Math.random().toString(16).slice(2)
const VUOTA = { gruppo: '', nome: '', numero: '', note: '' }
/** copia per l'uso senza rete: una per server, così cambiando server non si mescolano */
const chiaveCopia = () => 'neuroReparto:rubrica:' + (serverSalvato()?.url || '')

/**
 * @param puoModificare  in modalità online: true solo per l'amministratore dell'ospedale
 * @param ospedale       nome dell'ospedale (modalità online), per il sottotitolo
 */
export default function Rubrica({ puoModificare, ospedale, chiudi, mostraToast }) {
  const [voci, setVoci] = useState(null)
  const [copiaDel, setCopiaDel] = useState(null)   // data della copia mostrata quando manca la rete
  const [query, setQuery] = useState('')
  const [modifica, setModifica] = useState(null)   // voce in modifica (senza id = nuova)
  const [incolla, setIncolla] = useState(null)     // testo dell'elenco da importare
  const modificabile = locale || puoModificare

  const carica = useCallback(async () => {
    const { data, error } = await supabase.from('rubrica').select('*')
    if (!error) {
      setVoci(data)
      setCopiaDel(null)
      if (!locale) scriviLocale(chiaveCopia(), { salvata_il: new Date().toISOString(), voci: data })
      return
    }
    // senza rete (o server non raggiungibile): mostro l'ultima copia scaricata
    const copia = locale ? null : leggiLocale(chiaveCopia(), null)
    if (copia) { setVoci(copia.voci); setCopiaDel(copia.salvata_il) }
    else { setVoci([]); mostraToast?.(`Rubrica non caricata: ${error.message}`, null, 'errore') }
  }, [mostraToast])
  useEffect(() => { carica() }, [carica])

  const gruppi = useMemo(() => M.perGruppo(M.cerca(voci || [], query)), [voci, query])
  const nomiGruppi = useMemo(() => [...new Set((voci || []).map((v) => v.gruppo).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'it')), [voci])
  const errore = (e) => mostraToast?.(/row-level security|permission/i.test(e.message)
    ? 'Solo l\'amministratore dell\'ospedale può modificare la rubrica' : e.message, null, 'errore')

  async function salva(e) {
    e.preventDefault()
    const v = { gruppo: modifica.gruppo.trim(), nome: modifica.nome.trim(), numero: modifica.numero.trim(), note: modifica.note.trim() }
    const { error } = modifica.id
      ? await supabase.from('rubrica').update(v).eq('id', modifica.id)
      : await supabase.from('rubrica').insert({ id: uuid(), ...v })
    if (error) return errore(error)
    setModifica(null)
    carica()
  }
  async function elimina() {
    if (!confirm(`Eliminare "${modifica.nome}" dalla rubrica?`)) return
    const { error } = await supabase.from('rubrica').delete().eq('id', modifica.id)
    if (error) return errore(error)
    setModifica(null)
    carica()
  }
  async function importa() {
    const { voci: nuove, scartate } = M.daElenco(incolla)
    if (!nuove.length) return mostraToast?.('Nessuna voce riconosciuta: una per riga, nel formato  gruppo ; nome ; numero', null, 'errore')
    const { error } = await supabase.from('rubrica').insert(nuove.map((v) => ({ id: uuid(), ...v })))
    if (error) return errore(error)
    mostraToast?.(`${nuove.length} voci aggiunte${scartate.length ? `, ${scartate.length} righe saltate` : ''}`)
    setIncolla(null)
    carica()
  }

  // ------------------------------------------------------------ modifica di una voce
  if (modifica) {
    const c = (k) => ({ value: modifica[k], onChange: (e) => setModifica({ ...modifica, [k]: e.target.value }) })
    return (
      <div className="pagina sdo consulenze rubrica">
        <TestataPagina titolo={modifica.id ? 'Modifica voce' : 'Nuova voce'} chiudi={() => setModifica(null)} />
        <form className="slot" onSubmit={salva}>
          <label className="campo"><span className="campo-nome">Gruppo</span>
            <input {...c('gruppo')} list="gruppi-rubrica" placeholder="es. Pronto Soccorso, Radiologia" maxLength={80} />
            <datalist id="gruppi-rubrica">{nomiGruppi.map((g) => <option key={g} value={g} />)}</datalist></label>
          <label className="campo"><span className="campo-nome">Nome</span>
            <input {...c('nome')} placeholder="es. Medico di guardia" maxLength={120} required autoFocus={!modifica.id} /></label>
          <label className="campo"><span className="campo-nome">Numero</span>
            <input {...c('numero')} inputMode="tel" placeholder="es. 080 1234567 oppure interno 2345" maxLength={60} /></label>
          <label className="campo"><span className="campo-nome">Note</span>
            <input {...c('note')} placeholder="es. solo mattina, chiedere di…" maxLength={500} /></label>
          <button className="btn-largo" disabled={!modifica.nome.trim()}>Salva</button>
          {modifica.id && <button type="button" className="btn-largo pericolo" onClick={elimina}>Elimina</button>}
        </form>
      </div>
    )
  }

  // ------------------------------------------------------------ aggiunta di molte voci insieme
  if (incolla !== null) {
    const anteprima = M.daElenco(incolla)
    return (
      <div className="pagina sdo consulenze rubrica">
        <TestataPagina titolo="Incolla un elenco" chiudi={() => setIncolla(null)} />
        <div className="slot">
          <p className="meta">Una voce per riga, campi separati da punto e virgola (o incollati da un foglio di calcolo):</p>
          <div className="output">gruppo ; nome ; numero ; note{'\n'}Pronto Soccorso ; Medico di guardia ; 080 1234567{'\n'}Radiologia ; TC urgenze ; 2345 ; h24</div>
          <label className="campo"><textarea rows={8} value={incolla} onChange={(e) => setIncolla(e.target.value)} placeholder="Incolla qui l'elenco" /></label>
          <p className="meta">{anteprima.voci.length} voci riconosciute{anteprima.scartate.length ? ` · ${anteprima.scartate.length} righe non riconosciute (senza nome o senza separatore)` : ''}</p>
          <button className="btn-largo" disabled={!anteprima.voci.length} onClick={importa}>Aggiungi {anteprima.voci.length} voci</button>
        </div>
      </div>
    )
  }

  // ------------------------------------------------------------ elenco
  return (
    <div className="pagina sdo consulenze rubrica">
      <TestataPagina titolo="Rubrica" chiudi={chiudi} sotto={locale ? 'Numeri utili · solo su questo dispositivo' : ospedale || 'Numeri utili dell\'ospedale'} />
      <input className="ricerca" type="search" value={query} onChange={(e) => setQuery(e.target.value)}
        placeholder="Cerca per nome, reparto o numero" autoComplete="off" />
      {copiaDel && <div className="controllo avviso">Senza rete: stai vedendo la copia scaricata il {new Date(copiaDel).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' })}.</div>}
      {voci === null && <p className="vuoto">Caricamento…</p>}
      {voci?.length === 0 && (
        <div className="messaggio">{modificabile
          ? 'La rubrica è vuota. Aggiungi le voci una alla volta, oppure incolla un elenco già pronto.'
          : 'La rubrica di questo ospedale è ancora vuota: la compila l\'amministratore dell\'ospedale.'}</div>
      )}
      {voci?.length > 0 && gruppi.length === 0 && <div className="contatore">Nessuna voce trovata.</div>}
      {gruppi.map((g) => (
        <div key={g.gruppo} className="slot gruppo-rubrica">
          <h2>{g.gruppo}</h2>
          {g.voci.map((v) => {
            const tel = M.linkTelefono(v.numero)
            return (
              <div key={v.id} className="voce-rubrica">
                <div className="cresce">
                  <b>{v.nome}</b>
                  {v.numero && <><br /><span className="numero">{v.numero}</span></>}
                  {v.note && <><br /><span className="meta">{v.note}</span></>}
                </div>
                {tel && <a className="chiama" href={tel} aria-label={`Chiama ${v.nome}`}>📞</a>}
                {modificabile && !copiaDel && <button className="matita" aria-label={`Modifica ${v.nome}`} onClick={() => setModifica({ ...VUOTA, ...v })}>✎</button>}
              </div>
            )
          })}
        </div>
      ))}
      {modificabile && !copiaDel && voci && (
        <>
          <button className="btn-largo" onClick={() => setModifica({ ...VUOTA })}>+ Nuova voce</button>
          <button className="btn-largo secondario" onClick={() => setIncolla('')}>Incolla un elenco…</button>
        </>
      )}
      {voci?.length > 0 && <BottoneCopia className="secondario" etichetta="Copia tutta la rubrica come elenco" testo={() => M.inElenco(voci)} />}
      <p className="piede">{locale
        ? 'La rubrica resta su questo dispositivo ed entra nel backup.'
        : 'Ogni ospedale vede solo la propria rubrica. La modifica l\'amministratore dell\'ospedale.'}</p>
    </div>
  )
}
