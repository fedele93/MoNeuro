// =====================================================================
//  Prende da "Neurologia per schemi" ciò che Neuro Reparto riusa tale e quale:
//
//    - gli strumenti Codici SDO e Impegnative (codice e stili)  → src/sdo, src/impegnative, src/strumenti
//    - i loro dati (ICD-9, ICD-10, catalogo regionale…)          → public/data
//    - il prontuario (pagina cifrata)                            → public/prontuario.html
//
//  Perché: la fonte di questi pezzi è UNA sola (il repository Neurologia per schemi).
//  Una correzione fatta lì arriva qui alla costruzione successiva, e tutto viene
//  incluso nell'app, che quindi funziona anche senza rete.
//  Le cartelle copiate NON sono versionate qui (vedi .gitignore) e non vanno
//  modificate a mano: verrebbero sovrascritte.
//
//  Dove cerca Neurologia per schemi:
//    1. nella cartella indicata dalla variabile d'ambiente NEUROLOGIA_PER_SCHEMI;
//    2. altrimenti in ../Neurologia-per-schemi (accanto a questo progetto).
//  Per averla:  git clone https://github.com/fedele93/Neurologia-per-schemi ../Neurologia-per-schemi
//
//  Uso:  npm run strumenti      (lo fanno già da soli "npm run dev" e "npm run build")
// =====================================================================
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const QUI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ORIGINE = path.resolve(process.env.NEUROLOGIA_PER_SCHEMI || path.join(QUI, '..', 'Neurologia-per-schemi'))

const CARTELLE_CODICE = ['sdo', 'impegnative', 'strumenti']
const DATI = [
  // Codici SDO
  'icd9cm_diagnosi.json', 'icd9cm_procedure.json', 'sdo_sinonimi.json', 'sdo_scenari.json', 'sdo_regole.json',
  'icd10cm.json', 'icd9_a_icd10.json',
  // Impegnative
  'catalogo_puglia.json', 'sinonimi.json', 'strutture.json', 'percorsi.json', 'discipline.json',
]

function esci(messaggio) {
  console.error('\n✗ ' + messaggio + '\n')
  process.exit(1)
}

if (!fs.existsSync(path.join(ORIGINE, 'data'))) {
  esci(`Non trovo "Neurologia per schemi" in ${ORIGINE}.\n` +
    '  Clonala accanto a questo progetto:\n' +
    '    git clone https://github.com/fedele93/Neurologia-per-schemi ../Neurologia-per-schemi\n' +
    '  oppure indica dov\'è con la variabile NEUROLOGIA_PER_SCHEMI.')
}
// i sorgenti degli strumenti: la cartella ha cambiato nome nel tempo, provo le posizioni note
const sorgenti = ['strumenti-src/src', 'reparto-src/src'].map((p) => path.join(ORIGINE, p))
  .find((p) => CARTELLE_CODICE.every((c) => fs.existsSync(path.join(p, c))))
if (!sorgenti) esci(`In ${ORIGINE} non trovo i sorgenti degli strumenti (${CARTELLE_CODICE.join(', ')}).`)

const AVVISO = 'Questa cartella è COPIATA da "Neurologia per schemi" (scripts/prendi-strumenti.mjs).\n' +
  'Non modificarla qui: le modifiche verrebbero sovrascritte. Correggi nel repository d\'origine.\n'

for (const c of CARTELLE_CODICE) {
  const dest = path.join(QUI, 'src', c)
  fs.rmSync(dest, { recursive: true, force: true })
  fs.cpSync(path.join(sorgenti, c), dest, { recursive: true })
  fs.writeFileSync(path.join(dest, 'NON-MODIFICARE.txt'), AVVISO)
}

const destDati = path.join(QUI, 'public', 'data')
fs.rmSync(destDati, { recursive: true, force: true })
fs.mkdirSync(destDati, { recursive: true })
let peso = 0
for (const f of DATI) {
  const da = path.join(ORIGINE, 'data', f)
  if (!fs.existsSync(da)) esci(`Manca il file di dati ${f} in ${path.join(ORIGINE, 'data')}.`)
  fs.copyFileSync(da, path.join(destDati, f))
  peso += fs.statSync(da).size
}
fs.writeFileSync(path.join(destDati, 'NON-MODIFICARE.txt'), AVVISO)

const prontuario = path.join(ORIGINE, 'strumenti', 'prontuario.html')
if (!fs.existsSync(prontuario)) esci('Manca strumenti/prontuario.html in Neurologia per schemi.')
// il prontuario ha un link "← Neurologia per schemi" verso ../index.html: qui deve tornare all'app
fs.writeFileSync(path.join(QUI, 'public', 'prontuario.html'),
  fs.readFileSync(prontuario, 'utf8').replace('href="../index.html">← Neurologia per schemi', 'href="./index.html">← Neuro Reparto'))

console.log(`✓ Strumenti presi da ${ORIGINE}\n  codice: ${CARTELLE_CODICE.join(', ')} · dati: ${DATI.length} file (${(peso / 1e6).toFixed(1)} MB) · prontuario`)
