import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../supabase'
import { BottoneCopia, TestataPagina } from '../strumenti/comuni'
import Impegnative from '../impegnative/Impegnative'
import { SCENARI, FRASI_EON, FRASI_INDICAZIONI, PROVENIENZE } from './modelli'
import * as M from './motore'

// =====================================================================
//  Consulenze di guardia: appunti strutturati → testo della consulenza.
//
//  Ogni consulenza è una riga della tabella locale "consulenze" (esiste solo
//  nell'archivio sul dispositivo). Si scrive mentre si visita il paziente, il
//  testo si compone da solo e si copia nel gestionale dell'ospedale.
//  Da qui si aprono il prontuario (terapie), il catalogo delle impegnative
//  (per il controllo ambulatoriale) e, se il paziente viene ricoverato, lo si
//  mette in un letto del reparto portandosi dietro la consulenza.
// =====================================================================

const ora = (iso) => new Date(iso).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
const uuid = () => crypto.randomUUID?.() ?? String(Date.now()) + Math.random().toString(16).slice(2)

/** campo di testo che cresce con il contenuto */
function Area({ etichetta, valore, cambia, placeholder, righe = 2, children }) {
  const rif = useRef()
  useEffect(() => {
    const el = rif.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight + 2, 400) + 'px'
  }, [valore])
  return (
    <label className="campo">
      <span className="campo-nome">{etichetta}</span>
      <textarea ref={rif} rows={righe} value={valore} placeholder={placeholder} onChange={(e) => cambia(e.target.value)} />
      {children}
    </label>
  )
}

/**
 * @param idIniziale  consulenza da aprire subito (dalla scheda di un paziente o tornando da un'altra pagina)
 * @param daPaziente  true se aperta dalla scheda di un paziente: "indietro" torna al reparto, non all'elenco
 */
export default function Consulenze({ idIniziale, daPaziente, chiudi, mostraToast }) {
  const [lista, setLista] = useState(null)
  const [bozza, setBozza] = useState(null)       // la consulenza aperta (copia in modifica)
  const [vediConcluse, setVediConcluse] = useState(false)
  const [sceltaPrestazione, setSceltaPrestazione] = useState(false)
  const [ricovero, setRicovero] = useState(null) // elenco dei letti liberi, quando si sta ricoverando
  const daSalvare = useRef(null)
  const timer = useRef()

  const carica = useCallback(async () => {
    const { data, error } = await supabase.from('consulenze').select('*').order('creata_il', { ascending: false })
    if (error) return mostraToast?.(error.message, null, 'errore')
    setLista(data)
    return data
  }, [mostraToast])

  useEffect(() => {
    carica().then((data) => {
      const c = idIniziale && data?.find((x) => x.id === idIniziale)
      if (c) setBozza(c)
    })
  }, [carica, idIniziale])

  // ---------- salvataggio: automatico, poco dopo l'ultima modifica ----------
  const scriviOra = useCallback(async () => {
    clearTimeout(timer.current)
    const c = daSalvare.current
    if (!c) return
    daSalvare.current = null
    const { id, ...campi } = c
    const { error } = await supabase.from('consulenze').update({ ...campi, aggiornata_il: new Date().toISOString() }).eq('id', id)
    if (error) mostraToast?.(error.message, null, 'errore')
  }, [mostraToast])
  function modifica(patch) {
    const c = { ...bozza, ...patch }
    setBozza(c)
    daSalvare.current = c
    clearTimeout(timer.current)
    timer.current = setTimeout(scriviOra, 500)
  }
  // se la pagina viene chiusa o messa in secondo piano, salvo subito
  useEffect(() => {
    const h = () => { scriviOra() }
    window.addEventListener('pagehide', h)
    document.addEventListener('visibilitychange', h)
    return () => { window.removeEventListener('pagehide', h); document.removeEventListener('visibilitychange', h); scriviOra() }
  }, [scriviOra])

  async function nuova() {
    // una consulenza nasce come "appunto veloce": un solo campo libero, da completare dopo se serve
    const c = { id: uuid(), creata_il: new Date().toISOString(), aggiornata_il: new Date().toISOString(), ...M.consulenzaNuova(), veloce: true }
    const { error } = await supabase.from('consulenze').insert(c)
    if (error) return mostraToast?.(error.message, null, 'errore')
    setBozza(c)
  }
  async function tornaAllElenco() {
    await scriviOra()
    // una consulenza aperta per sbaglio e rimasta vuota non resta in elenco
    if (bozza && !M.haContenuto(bozza)) await supabase.from('consulenze').delete().eq('id', bozza.id)
    setBozza(null)
    setRicovero(null)
    if (daPaziente) return chiudi()   // aperta dalla scheda di un paziente: si torna al reparto
    carica()
  }
  async function elimina(c) {
    if (!confirm(`Eliminare la consulenza "${M.titoloBreve(c)}"? Non si può annullare.`)) return
    daSalvare.current = null
    await supabase.from('consulenze').delete().eq('id', c.id)
    setBozza(null)
    carica()
  }
  async function eliminaConcluse() {
    const concluse = lista.filter((c) => c.chiusa)
    if (!confirm(`Eliminare ${concluse.length} ${concluse.length === 1 ? 'consulenza conclusa' : 'consulenze concluse'}? Non si può annullare.`)) return
    await supabase.from('consulenze').delete().in('id', concluse.map((c) => c.id))
    carica()
  }

  // ---------- ricovero: il paziente della consulenza va in un letto libero ----------
  async function apriRicovero() {
    const [r, l, p] = await Promise.all([
      supabase.from('reparti').select('*').order('ordine'),
      supabase.from('letti').select('*'),
      supabase.from('pazienti').select('letto_id').eq('dimesso', false),
    ])
    if (r.error || l.error || p.error) return mostraToast?.('Letti non leggibili', null, 'errore')
    const occupati = new Set(p.data.map((x) => x.letto_id))
    setRicovero(r.data.map((rep) => ({
      ...rep,
      letti: l.data.filter((x) => x.reparto_id === rep.id && !occupati.has(x.id))
        .sort((a, b) => a.ordine - b.ordine || a.nome.localeCompare(b.nome, 'it', { numeric: true })),
    })))
  }
  async function ricovera(reparto, letto) {
    await scriviOra()
    const nome = bozza.sigla.trim() || 'Paziente da consulenza'
    const paziente = {
      id: uuid(), letto_id: letto.id, reparto_id: reparto.id, nome,
      note: bozza.cd.trim() ? `CD: ${bozza.cd.trim()}` : '',
      // "nega allergie" non è un'allergia: nella scheda del reparto l'avviso rosso compare solo se ce n'è una
      allergie: M.allergiaVera(bozza.allergie), consulenza_id: bozza.id,
    }
    const { error } = await supabase.from('pazienti').insert(paziente)
    if (error) return mostraToast?.(error.message, null, 'errore')
    const c = { ...bozza, paziente_id: paziente.id, chiusa: true }
    await supabase.from('consulenze').update({ paziente_id: paziente.id, chiusa: true }).eq('id', bozza.id)
    setBozza(c)
    setRicovero(null)
    mostraToast?.(`${nome} ricoverato: ${reparto.nome}, letto ${letto.nome}`)
  }

  // L'indirizzo ricorda quale consulenza è aperta (…#consulenze/<id>): andando sul prontuario o su uno
  // schema e tornando indietro, si riapre la stessa consulenza invece della schermata del reparto.
  const idAperta = bozza?.id
  useEffect(() => {
    history.replaceState(null, '', location.pathname + location.search + (idAperta ? `#consulenze/${idAperta}` : '#consulenze'))
  }, [idAperta])

  const scenario = useMemo(() => SCENARI.find((s) => s.id === bozza?.scenario), [bozza?.scenario])

  // ------------------------------------------------------------ scelta della prestazione per il controllo
  if (sceltaPrestazione) {
    return <Impegnative chiudi={() => setSceltaPrestazione(false)} scegli={(p) => {
      modifica({ indicazioni: M.accoda(bozza.indicazioni, M.fraseImpegnativa(p), '. ') })
      setSceltaPrestazione(false)
    }} />
  }

  // ------------------------------------------------------------ elenco
  if (!bozza) {
    const aperte = (lista || []).filter((c) => !c.chiusa)
    const concluse = (lista || []).filter((c) => c.chiusa)
    const Riga = ({ c }) => {
      const sc = SCENARI.find((s) => s.id === c.scenario)
      return (
        <button className="riga-consulenza" onClick={() => setBozza(c)}>
          <div className="cresce">
            <b>{M.titoloBreve(c)}</b>{c.paziente_id && <span className="badge in-cartella">ricoverato</span>}<br />
            <span className="grigio piccolo">{c.quesito || sc?.nome || 'senza quesito'}</span>
          </div>
          <span className="grigio piccolo">{ora(c.creata_il)}</span>
          <span className="freccia">›</span>
        </button>
      )
    }
    return (
      <div className="pagina sdo consulenze">
        <TestataPagina titolo="Consulenze" sotto="Appunti di guardia e testo della consulenza" chiudi={chiudi} />
        <button className="btn-largo" onClick={nuova}>+ Nuova consulenza</button>
        {lista === null && <p className="vuoto">Caricamento…</p>}
        {lista && aperte.length === 0 && (
          <div className="messaggio">Nessuna consulenza in corso. Con <b>Nuova consulenza</b> prendi appunti mentre visiti:
            il testo da copiare nel gestionale si compone da solo.</div>
        )}
        {aperte.length > 0 && <h2>In corso</h2>}
        {aperte.map((c) => <Riga key={c.id} c={c} />)}
        {concluse.length > 0 && (
          <>
            <button className="btn-largo secondario" onClick={() => setVediConcluse((v) => !v)}>
              {vediConcluse ? 'Nascondi' : 'Mostra'} le concluse ({concluse.length})</button>
            {vediConcluse && concluse.map((c) => <Riga key={c.id} c={c} />)}
            {vediConcluse && <button className="btn-largo pericolo" onClick={eliminaConcluse}>Elimina tutte le concluse</button>}
          </>
        )}
        <p className="piede">Le consulenze restano solo su questo dispositivo ed entrano nel backup. Usa una sigla al posto del nome
          ed elimina quelle concluse quando non servono più.</p>
      </div>
    )
  }

  // ------------------------------------------------------------ scheda della consulenza
  const testo = M.testoConsulenza(bozza)
  const campo = (k) => ({ valore: bozza[k], cambia: (v) => modifica({ [k]: v }) })
  return (
    <div className="pagina sdo consulenze">
      <TestataPagina titolo={M.titoloBreve(bozza)} sotto={`Consulenza del ${ora(bozza.creata_il)}${bozza.chiusa ? ' · conclusa' : ''}`} chiudi={tornaAllElenco} />

      <div className="slot">
        <div className="riga-campi">
          <label className="campo"><span className="campo-nome">Sigla</span>
            <input value={bozza.sigla} placeholder="es. R.M." maxLength={20} onChange={(e) => modifica({ sigla: e.target.value })} /></label>
          <label className="campo stretto"><span className="campo-nome">Età</span>
            <input value={bozza.eta} inputMode="numeric" maxLength={3} onChange={(e) => modifica({ eta: e.target.value })} /></label>
          <label className="campo"><span className="campo-nome">Richiesta da</span>
            <input value={bozza.provenienza} list="provenienze" placeholder="PS, reparto…" onChange={(e) => modifica({ provenienza: e.target.value })} />
            <datalist id="provenienze">{PROVENIENZE.map((p) => <option key={p} value={p} />)}</datalist></label>
        </div>
        <label className="campo"><span className="campo-nome">Quesito</span>
          <input value={bozza.quesito} placeholder="Perché ti hanno chiamato" onChange={(e) => modifica({ quesito: e.target.value })} /></label>
        {!bozza.veloce && <label className="campo"><span className="campo-nome">Tipo di consulenza</span>
          <select value={bozza.scenario} onChange={(e) => modifica({ scenario: e.target.value })}>
            <option value="">— scegli per avere il promemoria —</option>
            {SCENARI.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
          </select></label>}
      </div>

      {bozza.veloce && (
        <div className="slot">
          <Area etichetta="Appunti" {...campo('storia')} placeholder="Scrivi liberamente mentre visiti: lo sistemi dopo" righe={6} />
          <button type="button" className="btn-largo" onClick={() => modifica({ veloce: false })}>Passa alla scheda completa →</button>
          <p className="meta">La scheda completa ha promemoria, esame obiettivo con frasi rapide, conclusione e indicazioni, e compone il testo
            della consulenza. Questi appunti restano nel campo "Storia attuale".</p>
        </div>
      )}

      {!bozza.veloce && scenario && (scenario.promemoria.length > 0 || scenario.prontuario.length > 0 || scenario.schemi.length > 0) && (
        <details className="slot promemoria" open>
          <summary>Promemoria: {scenario.nome}</summary>
          {scenario.promemoria.length > 0 && <ul>{scenario.promemoria.map((x, i) => <li key={i}>{x}</li>)}</ul>}
          {scenario.prontuario.length > 0 && (
            <div className="collegamenti"><span className="meta">💊 Prontuario:</span>
              {scenario.prontuario.map(([id, nome]) => <a key={id} className="chip-link" onClick={scriviOra} href={`./prontuario.html#${id}`}>{nome}</a>)}</div>
          )}
          {scenario.schemi.length > 0 && (
            <div className="collegamenti"><span className="meta">📄 Schemi (sito, serve la rete):</span>
              {scenario.schemi.map(([href, nome]) => <a key={href} className="chip-link" onClick={scriviOra} href={`https://fedele93.github.io/Neurologia-per-schemi/${href}`} target="_blank" rel="noopener">{nome}</a>)}</div>
          )}
          <p className="meta">Promemoria, non protocollo. Tornando indietro dal prontuario ritrovi la consulenza salvata.</p>
        </details>
      )}

      {!bozza.veloce && <>
      <div className="slot">
        <Area etichetta="Allergie" {...campo('allergie')} placeholder="es. nega allergie" righe={1} />
        <Area etichetta="Anamnesi patologica remota (APR)" {...campo('apr')} placeholder="es. IA, DM2, FA in DOAC" />
        <Area etichetta="Terapia domiciliare" {...campo('terapia')} placeholder="Farmaci in corso" />
        <Area etichetta="Storia attuale" {...campo('storia')} placeholder="Cosa è successo, da quando, come è evoluto" righe={3} />
      </div>

      <div className="slot">
        <Area etichetta="Esame obiettivo neurologico (EON)" {...campo('eon')} placeholder="Tocca le frasi qui sotto e correggi ciò che non è nella norma" righe={3}>
          <div className="frasi">
            <button type="button" className="frase tutte" onClick={() => modifica({ eon: FRASI_EON.reduce((t, f) => M.accoda(t, f), bozza.eon) })}>EON nella norma (tutte)</button>
            {FRASI_EON.map((f) => (
              <button type="button" key={f} className={`frase ${bozza.eon.includes(f) ? 'usata' : ''}`} onClick={() => modifica({ eon: M.accoda(bozza.eon, f) })}>{f}</button>
            ))}
          </div>
        </Area>
        <Area etichetta="Esami visionati" {...campo('esami')} placeholder="TC, esami ematici, ECG…" />
      </div>

      <div className="slot">
        <Area etichetta="Conclusione diagnostica (CD)" {...campo('cd')} placeholder="es. Cefalea di recente insorgenza di ndd" />
        <Area etichetta="Indicazioni" {...campo('indicazioni')} placeholder="Esami, terapia, follow-up" righe={3}>
          <div className="frasi">
            {FRASI_INDICAZIONI.map((f) => (
              <button type="button" key={f} className={`frase ${bozza.indicazioni.includes(f) ? 'usata' : ''}`} onClick={() => modifica({ indicazioni: M.accoda(bozza.indicazioni, f, '. ') })}>{f}</button>
            ))}
            <button type="button" className="frase tutte" onClick={() => setSceltaPrestazione(true)}>📝 Controllo con impegnativa…</button>
          </div>
        </Area>
      </div>

      <div className="slot">
        <h2>Testo della consulenza</h2>
        <div className="output testo-consulenza">{testo || 'Il testo si compone mentre scrivi.'}</div>
        <BottoneCopia etichetta="Copia il testo" disabled={!testo} testo={() => testo} />
        <p className="meta">Il testo non contiene né nome né sigla: va incollato nella richiesta del paziente giusto nel gestionale. Rileggilo sempre prima di firmare.</p>
      </div>
      </>}

      {ricovero ? (
        <div className="slot">
          <h2>In quale letto?</h2>
          {ricovero.length === 0 && <div className="vuoto-slot">Non ci sono reparti: creali dal Reparto (⚙︎ → Reparti e letti).</div>}
          {ricovero.map((rep) => (
            <div key={rep.id} className="reparto-letti">
              <h3>{rep.nome}</h3>
              {rep.letti.length === 0 ? <span className="meta">nessun letto libero</span>
                : <div className="frasi">{rep.letti.map((l) => <button key={l.id} type="button" className="frase" onClick={() => ricovera(rep, l)}>Letto {l.nome}</button>)}</div>}
            </div>
          ))}
          <button className="btn-largo secondario" onClick={() => setRicovero(null)}>Annulla</button>
        </div>
      ) : (
        <div className="slot">
          {!bozza.paziente_id && <button className="btn-largo secondario" onClick={apriRicovero}>🛏 Ricovera in un letto…</button>}
          {bozza.paziente_id && <p className="meta">Paziente ricoverato: la consulenza si riapre dalla sua scheda in reparto (🩺).</p>}
          <button className="btn-largo secondario" onClick={() => modifica({ chiusa: !bozza.chiusa })}>{bozza.chiusa ? 'Riapri la consulenza' : '✓ Segna come conclusa'}</button>
          <button className="btn-largo pericolo" onClick={() => elimina(bozza)}>Elimina</button>
        </div>
      )}
    </div>
  )
}
