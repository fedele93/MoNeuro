import { useMemo, useState } from 'react'
import Foglio from './Foglio'
import * as V from './voci.js'
import * as T from './tempi'
import * as C from './cartella.js'
import { BottoneCopia } from './strumenti/comuni'

// =====================================================================
//  Finestre legate alla storia del ricovero:
//  esito di una voce, dimissione prevista, diario, riepilogo del ricovero
//  e riordino assistito delle voci scritte "alla vecchia maniera".
// =====================================================================

const uuid = () => crypto.randomUUID?.() ?? String(Date.now()) + Math.random().toString(16).slice(2)
const giorno = (delta) => { const d = new Date(); d.setDate(d.getDate() + delta); return V.isoDi(d) }

/** campo data con le scorciatoie più usate */
export function CampoData({ etichetta, valore, cambia, scorciatoie = [['Ieri', -1], ['Oggi', 0], ['Domani', 1]], min, max }) {
  return (
    <label>{etichetta}
      <div className="riga-form">
        <input type="date" value={valore || ''} min={min} max={max} onChange={(e) => cambia(e.target.value || null)} />
        {valore && <button type="button" className="btn" onClick={() => cambia(null)}>Togli</button>}
      </div>
      <div className="bottoni scorciatoie">
        {scorciatoie.map(([t, d]) => (
          <button type="button" key={t} className={`btn ${valore === giorno(d) ? 'attivo' : ''}`} onClick={() => cambia(giorno(d))}>{t}</button>
        ))}
      </div>
    </label>
  )
}

// ---------------------------------------------------------------- ESITO
/** "Com'è andata?": compare quando si spunta un esame o una consulenza, e toccando "+ esito" */
export function FormEsito({ chiudi, az, a }) {
  const [esito, setEsito] = useState(a.esito || '')
  const [data, setData] = useState(a.data || T.oggiLocale())
  const [nota, setNota] = useState(a.nota || '')
  function salva(e) {
    e?.preventDefault()
    az.modificaAttivita(a, { esito: esito.trim(), data, nota: nota.trim() })
    chiudi()
  }
  return (
    <Foglio titolo={a.testo} chiudi={chiudi}>
      <form className="form" onSubmit={salva}>
        <label>Esito
          <textarea rows={3} value={esito} onChange={(e) => setEsito(e.target.value)} autoFocus placeholder="Com'è andata? Il risultato in poche parole" />
        </label>
        <div className="bottoni scorciatoie">
          {V.ESITI_RAPIDI.map((x) => (
            <button type="button" key={x} className="btn" onClick={() => setEsito((v) => (v.trim() ? `${v.trim()}; ${x.toLowerCase()}` : x))}>{x}</button>
          ))}
        </div>
        <CampoData etichetta="Eseguito il" valore={data} cambia={setData} max={T.oggiLocale()} scorciatoie={[['Ieri', -1], ['Oggi', 0]]} />
        <label>Nota <span className="grigio">(facoltativa: chi chiamare, dove è stato spedito…)</span>
          <input value={nota} onChange={(e) => setNota(e.target.value)} />
        </label>
        <button className="btn primario">Salva</button>
        <button type="button" className="btn link" onClick={chiudi}>Lo scrivo dopo</button>
      </form>
    </Foglio>
  )
}

// ---------------------------------------------------------------- DIMISSIONE PREVISTA
export function FormDimissione({ chiudi, az, paziente, letto, pacchetti = [], apri }) {
  const [data, setData] = useState(paziente.dim_data || null)
  const [dest, setDest] = useState(paziente.dim_destinazione || '')
  const [note, setNote] = useState(paziente.dim_note || '')
  const pacchetto = pacchetti.find((p) => /dimission/i.test(p.nome))
  function salva(e) {
    e.preventDefault()
    az.modificaPaziente(paziente, { dim_data: data, dim_destinazione: dest.trim(), dim_note: note.trim() })
    chiudi()
  }
  return (
    <Foglio titolo={`Dimissione · ${paziente.nome}`} chiudi={chiudi}>
      <form className="form" onSubmit={salva}>
        <CampoData etichetta="Data prevista" valore={data} cambia={setData} min={T.oggiLocale()} scorciatoie={[['Oggi', 0], ['Domani', 1], ['Dopodomani', 2]]} />
        <label>Destinazione
          <input value={dest} onChange={(e) => setDest(e.target.value)} list="destinazioni" placeholder="Domicilio, riabilitazione, hospice…" />
          <datalist id="destinazioni">{V.DESTINAZIONI.map((d) => <option key={d} value={d} />)}</datalist>
        </label>
        <div className="bottoni scorciatoie">
          {V.DESTINAZIONI.slice(0, 4).map((d) => (
            <button type="button" key={d} className={`btn ${dest === d ? 'attivo' : ''}`} onClick={() => setDest(d)}>{d}</button>
          ))}
        </div>
        <label>Pratica <span className="grigio">(a che punto è: moduli inviati, in attesa di posto…)</span>
          <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <button className="btn primario">Salva</button>
      </form>
      <div className="sezione bottoni">
        {pacchetto && (
          <button className="btn" onClick={() => apri({ tipo: 'pacchetto', paziente, letto, pacchettoId: pacchetto.id })}>📋 Cose da fare per la dimissione</button>
        )}
        {V.haDimissione(paziente) && (
          <button className="btn" onClick={() => { az.modificaPaziente(paziente, { dim_data: null, dim_destinazione: '', dim_note: '' }); chiudi() }}>Togli la programmazione</button>
        )}
        {az.conCartella && (
          <button className="btn" onClick={() => apri({ tipo: 'cartella', paziente, letto })}>📁 Cartella: {C.etichetta(paziente)}</button>
        )}
        <button className="btn pericolo" onClick={() => {
          const mancano = az.conCartella ? C.riepilogo(paziente).mancanti : []
          const avviso = mancano.length ? `\n\nIn cartella manca ancora: ${mancano.map((v) => v.breve).join(', ')}.` : ''
          if (confirm(`Dimettere ${paziente.nome}? Il letto tornerà libero.${avviso}`)) { az.dimetti(paziente); chiudi() }
        }}>Dimetti ora</button>
      </div>
    </Foglio>
  )
}

// ---------------------------------------------------------------- CARTELLA
/**
 * Le cose "di carta" del ricovero, in tre momenti: ingresso, SDO, dimissione (vedi cartella.js).
 * Tocca una voce per spuntarla; ✎ apre la nota e "non serve".
 */
export function FormCartella({ chiudi, az, paziente, apriVista, sdoApribile }) {
  // il paziente ricevuto all'apertura non si aggiorna: tengo qui lo stato e lo salvo a ogni modifica
  const [cartella, setCartella] = useState(paziente.cartella || {})
  const [aperta, setAperta] = useState(null)   // voce di cui si sta scrivendo la nota
  const [bozza, setBozza] = useState('')
  const paz = { ...paziente, cartella }
  const r = C.riepilogo(paz)

  function scrivi(id, patch) {
    const nuova = C.conVoce(cartella, id, patch)
    setCartella(nuova)
    az.modificaPaziente(paziente, { cartella: nuova })
  }
  function spunta(v) {
    const st = C.statoVoce(paz, v.id)
    if (st.auto) return                          // risulta dai codici SDO: si cambia da lì
    if (st.s === 'fatta') return scrivi(v.id, { s: '' })
    const prima = C.daFarePrima(paz, v.id)
    if (prima.length && !confirm(`Di norma prima va fatto: ${prima.map((x) => x.breve).join(', ')}.\nSegnare comunque?`)) return
    scrivi(v.id, { s: 'fatta' })
  }
  function apriNota(v) {
    if (aperta === v.id) return setAperta(null)
    setAperta(v.id)
    setBozza(C.statoVoce(paz, v.id).nota)
  }
  const apriSdo = () => { chiudi(); apriVista({ tipo: 'sdo', paziente }) }
  const info = {
    frontespizio_in: paziente.data_ricovero ? `Ingresso: ${V.dataBreve(paziente.data_ricovero)}` : '',
    frontespizio_out: paziente.dim_data ? `Dimissione prevista: ${V.dataBreve(paziente.dim_data)}` : '',
  }

  return (
    <Foglio titolo={`Cartella · ${paziente.nome}`} chiudi={chiudi}>
      <p className="grigio piccolo">
        {r.mancanti.length === 0 ? 'Tutto fatto.' : `${r.fatte} di ${r.totale} fatte.`} Tocca una voce per spuntarla; ✎ per una nota o per segnare che non serve.
      </p>
      {r.fasi.map((f) => (
        <div key={f.v} className="fase-cartella">
          <h3>{f.nome} <span className="grigio">{f.fatte}/{f.totale}</span></h3>
          {C.VOCI.filter((v) => v.fase === f.v).map((v) => {
            const st = C.statoVoce(paz, v.id)
            const prima = st.s === '' ? C.daFarePrima(paz, v.id) : []
            return (
              <div key={v.id} className={`voce-cartella ${st.s === 'fatta' ? 'fatta' : ''} ${st.s === 'no' ? 'no' : ''}`}>
                <div className="vc-riga">
                  <input type="checkbox" checked={st.s === 'fatta'} disabled={st.s === 'no' || st.auto}
                    aria-label={v.testo} onChange={() => spunta(v)} />
                  <button type="button" className="vc-testo" onClick={() => (st.s === 'no' ? apriNota(v) : spunta(v))}>
                    <span className="vc-titolo">{v.testo}</span>
                    {st.s === 'no' && <span className="vc-sotto">non serve</span>}
                    {st.auto && <span className="vc-sotto">dai codici SDO del paziente</span>}
                    {st.nota && <span className="vc-sotto">📝 {st.nota}</span>}
                    {info[v.id] && st.s !== 'no' && <span className="vc-sotto">{info[v.id]}</span>}
                    {prima.length > 0 && <span className="vc-sotto">dopo: {prima.map((x) => x.breve).join(', ')}</span>}
                    {v.aiuto && st.s === '' && <span className="vc-sotto">{v.aiuto}</span>}
                  </button>
                  <button type="button" className="icona" aria-label="Nota, oppure non serve" aria-expanded={aperta === v.id} onClick={() => apriNota(v)}>✎</button>
                </div>
                {aperta === v.id && (
                  <div className="vc-nota">
                    <input value={bozza} autoFocus placeholder={`Nota${v.nota ? `: ${v.nota}` : ''}`} onChange={(e) => setBozza(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') { scrivi(v.id, { nota: bozza }); setAperta(null) } }} />
                    <div className="bottoni">
                      <button type="button" className="btn primario" onClick={() => { scrivi(v.id, { nota: bozza }); setAperta(null) }}>Salva la nota</button>
                      {st.s === 'no'
                        ? <button type="button" className="btn" onClick={() => { scrivi(v.id, { s: '', nota: bozza }); setAperta(null) }}>Serve</button>
                        : !st.auto && <button type="button" className="btn" onClick={() => { scrivi(v.id, { s: 'no', nota: bozza }); setAperta(null) }}>Non serve</button>}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
          {f.v === 'sdo' && sdoApribile && <button type="button" className="btn" onClick={apriSdo}>🏷 Apri i codici SDO</button>}
        </div>
      ))}
      <p className="grigio piccolo">Le note restano sul dispositivo come il resto: per il familiare scrivi chi è, il numero resta in cartella.</p>
    </Foglio>
  )
}

// ---------------------------------------------------------------- DIARIO
/** note di decorso con la loro data: "1/12 pomeriggio iperpiressia" */
export function FormDiario({ chiudi, az, paziente }) {
  const [voci, setVoci] = useState(() => V.diarioOrdinato(paziente))
  const [data, setData] = useState(T.oggiLocale())
  const [testo, setTesto] = useState('')
  // il paziente ricevuto all'apertura non si aggiorna: tengo qui l'elenco e lo salvo a ogni modifica
  function scrivi(nuove) {
    setVoci(V.diarioOrdinato({ diario: nuove }))
    az.modificaPaziente(paziente, { diario: nuove })
  }
  function aggiungi(e) {
    e.preventDefault()
    if (!testo.trim()) return
    scrivi([...voci, { id: uuid(), data, testo: testo.trim(), creata_il: new Date().toISOString() }])
    setTesto('')
  }
  return (
    <Foglio titolo={`Diario · ${paziente.nome}`} chiudi={chiudi}>
      <form className="form" onSubmit={aggiungi}>
        <label>Cosa è successo
          <textarea rows={2} value={testo} onChange={(e) => setTesto(e.target.value)} autoFocus placeholder="es. pomeriggio iperpiressia, avviata terapia antibiotica" />
        </label>
        <CampoData etichetta="Quando" valore={data} cambia={(v) => setData(v || T.oggiLocale())} max={T.oggiLocale()} scorciatoie={[['Ieri', -1], ['Oggi', 0]]} />
        <button className="btn primario" disabled={!testo.trim()}>Aggiungi al diario</button>
      </form>
      <div className="sezione">
        {voci.length === 0 && <p className="grigio">Nessuna nota. Il diario entra nel riepilogo del ricovero, in ordine di data.</p>}
        {voci.map((v) => (
          <div key={v.id} className="riga-diario">
            <span className="tag-data">{V.dataBreve(v.data)}</span>
            <span className="cresce">{v.testo}</span>
            <button className="icona" aria-label="Elimina nota" onClick={() => {
              if (confirm('Eliminare questa nota del diario?')) scrivi(voci.filter((x) => x.id !== v.id))
            }}>✕</button>
          </div>
        ))}
      </div>
    </Foglio>
  )
}

// ---------------------------------------------------------------- RIEPILOGO
export function Riepilogo({ chiudi, paziente, attivita }) {
  const [conNome, setConNome] = useState(false)
  const voci = useMemo(() => attivita.filter((a) => a.paziente_id === paziente.id), [attivita, paziente.id])
  const testo = V.riepilogoRicovero(paziente, voci, { conNome })
  return (
    <Foglio titolo={`Riepilogo · ${paziente.nome}`} chiudi={chiudi}>
      <p className="grigio piccolo">Diagnosi, decorso, esami e consulenze con data ed esito, terapie, ciò che resta in sospeso.
        Utile per la lettera di dimissione e per le consegne: rileggilo sempre.</p>
      <pre className="messaggio riepilogo">{testo}</pre>
      {/* la classe "sdo" dà lo stile ai pulsanti larghi condivisi con gli strumenti */}
      <div className="sdo">
        <BottoneCopia etichetta="Copia il riepilogo" testo={() => testo} />
      </div>
      <label className="spunta">
        <input type="checkbox" checked={conNome} onChange={(e) => setConNome(e.target.checked)} />
        Metti il nome del paziente in testa
      </label>
    </Foglio>
  )
}

// ---------------------------------------------------------------- RIORDINO ASSISTITO
/**
 * Per le voci scritte prima che esistessero tipo, data ed esito (data nel testo, risultato in una
 * sotto-voce): l'app propone come sistemarle, una per una, e tu confermi o correggi.
 */
export function Riordina({ chiudi, az, paziente, attivita, mostraToast }) {
  const iniziali = useMemo(() => {
    const voci = attivita.filter((a) => a.paziente_id === paziente.id)
    return voci.filter((a) => !a.parent_id)
      .map((a) => ({ a, figli: voci.filter((f) => f.parent_id === a.id) }))
      .map(({ a, figli }) => ({ a, figli, pr: V.propostaVoce(a, figli) }))
      .filter((x) => x.pr)
      .map((x) => ({ ...x, si: true, comeDimissione: Boolean(x.pr.dimissione) && !V.haDimissione(paziente) }))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const [righe, setRighe] = useState(iniziali)
  const propostaPaz = useMemo(() => V.propostaPaziente(paziente), []) // eslint-disable-line react-hooks/exhaustive-deps
  const [siPaziente, setSiPaziente] = useState(Boolean(propostaPaz))
  const cambia = (id, f) => setRighe((xs) => xs.map((x) => (x.a.id === id ? f(x) : x)))
  const scelte = righe.filter((x) => x.si)

  function applica() {
    const patchPaziente = siPaziente && propostaPaz ? { ...propostaPaz } : {}
    for (const { a, figli, pr, comeDimissione } of scelte) {
      if (comeDimissione) {              // la voce diventa la dimissione prevista del paziente
        Object.assign(patchPaziente, pr.dimissione)
        az.eliminaAttivita(a)
        continue
      }
      const { patch, eliminaFigli } = V.applicaProposta(pr)
      if (patch.fatta && !a.fatta) Object.assign(patch, { fatta_da: az.io, fatta_il: new Date().toISOString() })
      if (eliminaFigli) figli.forEach((f) => az.eliminaAttivita(f))
      az.modificaAttivita(a, patch)
    }
    if (Object.keys(patchPaziente).length) az.modificaPaziente(paziente, patchPaziente)
    mostraToast?.(`${scelte.length} voci riordinate`)
    chiudi()
  }

  return (
    <Foglio titolo={`Riordina · ${paziente.nome}`} chiudi={chiudi}>
      <p className="grigio piccolo">Le voci scritte con la data nel testo e il risultato in una sotto-voce possono diventare voci con
        <b> tipo, data ed esito</b>. Qui sotto la proposta: togli la spunta a ciò che non vuoi toccare e correggi dove serve. Nulla cambia finché non premi Applica.</p>

      {propostaPaz && (
        <label className="riga-riordino paziente">
          <input type="checkbox" checked={siPaziente} onChange={(e) => setSiPaziente(e.target.checked)} />
          <span className="cresce">
            <b>Paziente</b><br />
            {propostaPaz.eta && <>Nome: <b>{propostaPaz.nome}</b> · Età: <b>{propostaPaz.eta}</b><br /></>}
            {propostaPaz.diagnosi && <>Diagnosi: <b>{propostaPaz.diagnosi}</b>{propostaPaz.note ? <> · il resto rimane negli appunti</> : null}</>}
          </span>
        </label>
      )}

      {righe.length === 0 && !propostaPaz && <p className="grigio">Non c'è nulla da riordinare.</p>}
      {righe.map(({ a, pr, si, comeDimissione }) => (
        <div key={a.id} className={`riga-riordino ${si ? '' : 'spenta'}`}>
          <input type="checkbox" checked={si} aria-label="Applica questa proposta" onChange={(e) => cambia(a.id, (x) => ({ ...x, si: e.target.checked }))} />
          <div className="cresce">
            <div className="prima">{pr.prima}{pr.nFigli > 0 && <span className="grigio"> ↳ {pr.testoFigli}</span>}</div>
            {comeDimissione ? (
              <div className="dopo">🏠 Dimissione prevista: <b>{V.dataBreve(pr.dimissione.dim_data)}{pr.dimissione.dim_destinazione ? ` · ${pr.dimissione.dim_destinazione}` : ''}</b></div>
            ) : (
              <div className="dopo">
                {pr.fatta ? '✓' : '○'} {V.tipoDi(pr.dopo).icona} <b>{pr.dopo.testo}</b>
                {(pr.dopo.data || pr.dopo.data_fine) && <span className="tag-data">{V.etichettaData(pr.dopo)}</span>}
                {pr.figli === 'esito' && <> — <b className="esito">{pr.testoFigli}</b></>}
                {pr.figli === 'nota' && <><br /><span className="grigio">📝 {pr.testoFigli}</span></>}
              </div>
            )}
            {si && (
              <div className="scelte">
                {pr.dimissione && (
                  <label className="spunta"><input type="checkbox" checked={comeDimissione}
                    onChange={(e) => cambia(a.id, (x) => ({ ...x, comeDimissione: e.target.checked }))} /> è la dimissione prevista</label>
                )}
                {!comeDimissione && (
                  <>
                    <select aria-label="Tipo" value={pr.dopo.tipo || 'promemoria'}
                      onChange={(e) => cambia(a.id, (x) => ({ ...x, pr: { ...x.pr, dopo: { ...x.pr.dopo, tipo: e.target.value } } }))}>
                      {V.TIPI.map((t) => <option key={t.v} value={t.v}>{t.nome}</option>)}
                    </select>
                    {pr.nFigli > 0 && (
                      <select aria-label="Cosa fare delle sotto-voci" value={pr.figli}
                        onChange={(e) => cambia(a.id, (x) => ({ ...x, pr: { ...x.pr, figli: e.target.value, fatta: e.target.value === 'esito' ? true : x.pr.fatta } }))}>
                        <option value="esito">sotto-voci → esito</option>
                        <option value="nota">sotto-voci → nota</option>
                        <option value="lascia">lascia le sotto-voci</option>
                      </select>
                    )}
                    <label className="spunta"><input type="checkbox" checked={pr.fatta} disabled={a.fatta}
                      onChange={(e) => cambia(a.id, (x) => ({ ...x, pr: { ...x.pr, fatta: e.target.checked } }))} /> eseguita</label>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      ))}
      <div className="sezione bottoni">
        <button className="btn primario" disabled={scelte.length === 0 && !(siPaziente && propostaPaz)} onClick={applica}>
          Applica{scelte.length ? ` a ${scelte.length} voci` : ''}</button>
        <button className="btn" onClick={chiudi}>Annulla</button>
      </div>
      <p className="grigio piccolo">Consiglio: prima di applicare fai un backup da ⚙︎ Impostazioni. Le sotto-voci trasformate in esito o nota vengono tolte dall'elenco (il testo resta nell'esito).</p>
    </Foglio>
  )
}

/** quante voci di questo paziente avrebbero una proposta di riordino */
export function daRiordinare(paziente, voci) {
  const radici = voci.filter((a) => !a.parent_id && !a.tipo)
  let n = radici.filter((a) => V.propostaVoce(a, voci.filter((f) => f.parent_id === a.id))).length
  if (V.propostaPaziente(paziente)) n += 1
  return n
}
