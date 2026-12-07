# Neuro Reparto

© 2026 Ideazione e realizzazione: Paolo Roberto. Con la collaborazione di: Domenico M. Mezzapesa. Tutti i diritti riservati.

App per il lavoro di reparto in Neurologia: letti e attività, consegne per la
guardia, consulenze, codici SDO, impegnative, rubrica. Funziona **senza rete**,
con i dati sul dispositivo; in più può essere collegata a un server per l'uso
condiviso tra colleghi e tra ospedali.

Si usa come **app Android** (APK, vedi [`android/README.md`](android/README.md))
oppure come **web app** installabile dal browser.

> Questo repository è nato come copia di
> [Neurologia-Policlinico/Neuro-reparto-](https://github.com/Neurologia-Policlinico/Neuro-reparto-)
> e ne conserva tutte le funzioni di reparto; da allora è stato esteso in modo
> sostanziale e non segue più gli aggiornamenti dell'originale.

## Cosa fa

| Area | In breve |
|---|---|
| **Reparto** | Reparti e letti configurabili; per ogni paziente età, diagnosi, appunti e un elenco di **voci con una storia** (vedi sotto), urgenze, scadenze e ripetizioni, stato degli esami, pacchetti di attività, dimissione prevista, diario, riepilogo del ricovero, trasferimento e dimissione |
| **🌙 Guardia** | I pazienti con una consegna, ordinati per gravità, con stato rianimatorio, allergie e valutazioni da fare; stampa |
| **🩺 Consulenze** | Appunti di consulenza con promemoria per tipo di caso e frasi rapide; il testo si compone da solo. Collegamenti al prontuario, scelta della prestazione per il controllo, ricovero in un letto |
| **🏷 Codici SDO** | ICD-9-CM (edizione italiana 2007) con scenari e controlli di appropriatezza; ricerca anche in ICD-10; cartella per paziente con entrambi i codici e proposte dalle attività svolte |
| **📝 Impegnative** | Dicitura e codici del catalogo regionale Puglia, percorsi, lista per paziente con quesito diagnostico |
| **☎ Rubrica** | Numeri utili dell'ospedale, da chiamare con un tocco |
| **💊 Prontuario** | Terapie per indicazione clinica (pagina protetta da password) |

## Voci con una storia

L'elenco di un paziente non è solo una lista di cose da fare: è anche la
storia del ricovero.

- Ogni voce ha un **tipo** (esame, consulenza, terapia, pratica, promemoria),
  una **data**, un **esito** e una **nota**. Tipo e data si riconoscono da ciò
  che si scrive: "EEG 20/11" diventa un esame con data 20/11; "Ig vena dal
  19/11 al 23/11" una terapia con inizio e fine.
- **Spuntare non nasconde**: la voce passa sotto *Fatto*, in ordine di data,
  con il suo esito. Spuntando un esame o una consulenza l'app chiede subito
  com'è andata (si può rimandare: resta il pulsante "+ esito").
- Per il paziente: **dimissione prevista** (data, destinazione, stato della
  pratica), **diario** (note di decorso datate) e **riepilogo del ricovero**
  (🧾), un testo con diagnosi, decorso, esami e consulenze con data ed esito,
  terapie e ciò che resta in sospeso, da copiare.
- **Riordina le voci** (✨): per le voci scritte "alla vecchia maniera", con
  la data nel testo e il risultato in una sotto-voce, l'app propone come
  sistemarle e si conferma voce per voce. Compare da sola quando serve.

La logica (riconoscimento di tipo e data, riepilogo, proposte di riordino) è
in `src/voci.js`; le finestre in `src/Ricovero.jsx`. In modalità online
servono le colonne aggiunte da `supabase/3-voci-con-storia.sql`: finché non
ci sono, l'app online si comporta come prima.

## Cartella: ingresso, SDO, dimissione

Accanto all'elenco clinico ogni paziente ha una riga **📁 Cartella**: gli
adempimenti "di carta" del ricovero, sempre gli stessi, in tre momenti.

- **Ingresso**: frontespizio (nome e cognome, data e ora d'ingresso), consenso
  al trattamento dei dati (3 firme), contatti di un familiare, riconciliazione
  terapeutica.
- **SDO**: diagnosi e procedure. In locale si spuntano da sole quando i codici
  sono nella cartella SDO del paziente.
- **Dimissione**: terapia domiciliare, lettera firmata e consegnata,
  prescrizioni su Edotto, certificato di malattia su SIST, data e ora di
  uscita, dimissione in cartella clinica e poi su Edotto.

Ogni voce si spunta, si segna come *non serve* o riceve una nota. Le voci che
hanno un ordine (la dimissione in cartella dopo la lettera, quella su Edotto
dopo la cartella) lo ricordano. A scheda chiusa compare un richiamo 📁 dal
secondo giorno se manca qualcosa dell'ingresso, e quando la dimissione è per
oggi o domani; "Dimetti ora" avvisa di ciò che manca.

Nelle proposte di procedure della SDO gli esami ematici non compaiono e un
esame ripetuto è proposto una volta sola.

L'elenco delle voci è in `src/cartella.js` (per cambiarlo basta modificare
`VOCI`); la finestra in `src/Ricovero.jsx`. In modalità online serve la colonna
aggiunta da `supabase/4-cartella.sql`: finché non c'è, la riga non compare.

## Due modalità

- **Locale (predefinita).** Nessun server e nessun login: i dati stanno solo
  sul dispositivo e l'app funziona senza rete. Da ⚙︎ Impostazioni si salva, si
  ripristina e si condivide un **backup**. I dati non sono cifrati né protetti
  da password: scrivere il minimo indispensabile (sigle, non nomi) e tenere il
  dispositivo bloccato. Disinstallare l'app o cancellare i dati del browser li
  cancella.
- **Online (facoltativa).** ⚙︎ Impostazioni → *Collega a un server*: l'app si
  collega a un progetto Supabase. Login personale, dati condivisi in tempo
  reale, notifiche, più ospedali con tre ruoli (super amministratore,
  amministratore di ospedale, medico). Guida: [`docs/backend.md`](docs/backend.md)
  e [`supabase/LEGGIMI.md`](supabase/LEGGIMI.md).

Per ora le due modalità sono archivi separati: i dati locali non vengono
caricati sul server. Cartella SDO per paziente, lista impegnative per paziente
e consulenze esistono solo in modalità locale.

**Privacy.** I dati dei pazienti sono dati sanitari (art. 9 GDPR). In modalità
online, prima dell'uso con pazienti reali serve l'approvazione del DPO di ogni
ospedale coinvolto.

## Cosa viene da "Neurologia per schemi"

Codici SDO, Impegnative (codice, stili e dati) e il prontuario **non sono in
questo repository**: la loro fonte è il sito
[Neurologia per schemi](https://github.com/fedele93/Neurologia-per-schemi).
A ogni costruzione `scripts/prendi-strumenti.mjs` li copia qui:

| Cosa | Da (Neurologia per schemi) | A (qui, non versionato) |
|---|---|---|
| Strumenti | `strumenti-src/src/{sdo,impegnative,strumenti}` | `src/sdo`, `src/impegnative`, `src/strumenti` |
| Dati (ICD-9, ICD-10, catalogo…) | `data/*.json` | `public/data/` |
| Prontuario | `strumenti/prontuario.html` | `public/prontuario.html` |

Così una correzione a un codice o a una regola si fa in un posto solo e arriva
a entrambe le app; e tutto finisce dentro l'app, che funziona offline. Le
cartelle copiate non vanno modificate qui: verrebbero sovrascritte.

## Provarla e costruirla

Servono Node.js 20+ e "Neurologia per schemi" clonata accanto a questo progetto:

```bash
git clone https://github.com/fedele93/Neurologia-per-schemi ../Neurologia-per-schemi
npm install
npm run dev      # prova su http://localhost:5173
npm run build    # crea la cartella dist (versione web, e base dell'APK)
```

Se Neurologia per schemi è altrove, indica la cartella con la variabile
d'ambiente `NEUROLOGIA_PER_SCHEMI`.

## Pubblicazione

- **Versione web**: a ogni modifica del ramo `main` il workflow *Pubblica
  l'app* la costruisce e la pubblica su GitHub Pages (una volta sola:
  *Settings → Pages → Source: GitHub Actions*). Non servono chiavi.
- **App Android**: un tag `vX.Y.Z` fa partire il workflow che compila, firma
  e allega l'APK a una Release. Dettagli e chiave di firma in
  [`android/README.md`](android/README.md).

Una modifica fatta in Neurologia per schemi (per esempio un nuovo codice)
entra in questa app alla costruzione successiva: basta rilanciare il workflow
o pubblicare una nuova versione.

## Passare dalla vecchia sezione "Reparto" di Neurologia per schemi

Per un breve periodo questa app è stata una sezione del sito Neurologia per
schemi. Chi l'ha usata lì può portare qui i propri dati: nella vecchia sezione
⚙︎ Impostazioni → *Salva backup* (o *Condividi backup*), qui ⚙︎ Impostazioni →
*Ripristina backup*. Il formato è lo stesso. La vecchia sezione non è più
aggiornata e verrà rimossa.

## Struttura del progetto

```
src/App.jsx                   interfaccia del reparto e della guardia
src/Amministrazione.jsx       utenti, reparti, ospedali (modalità online)
src/voci.js, src/Ricovero.jsx voci con tipo, data ed esito; dimissione, diario, riepilogo, riordino
src/consulenze/               consulenze di guardia (modelli.js: testi da correggere a mano)
src/rubrica/                  rubrica dell'ospedale
src/locale.js                 archivio sul dispositivo (imita le chiamate al server)
src/supabase.js               scelta tra modalità locale e online
src/dispositivo.js            salvare e condividere file (browser o app Android)
src/sdo, src/impegnative, src/strumenti    presi da Neurologia per schemi (non versionati)
public/sw.js                  uso senza rete (versione web) e notifiche push
scripts/prendi-strumenti.mjs  copia strumenti, dati e prontuario da Neurologia per schemi
android/                      app Android (WebView)
supabase/                     database e funzioni server per la modalità online
docs/backend.md               guida all'installazione del backend
```
