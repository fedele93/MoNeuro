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
| **Reparto** | Reparti e letti configurabili; per ogni paziente appunti, attività e sotto-attività da spuntare, urgenze, scadenze e ripetizioni, stato degli esami (da richiedere / prenotare / eseguire / scaricare), pacchetti di attività, trasferimento e dimissione |
| **🌙 Guardia** | I pazienti con una consegna, ordinati per gravità, con stato rianimatorio, allergie e valutazioni da fare; stampa |
| **🩺 Consulenze** | Appunti di consulenza con promemoria per tipo di caso e frasi rapide; il testo si compone da solo. Collegamenti al prontuario, scelta della prestazione per il controllo, ricovero in un letto |
| **🏷 Codici SDO** | ICD-9-CM (edizione italiana 2007) con scenari e controlli di appropriatezza; ricerca anche in ICD-10; cartella per paziente con entrambi i codici e proposte dalle attività svolte |
| **📝 Impegnative** | Dicitura e codici del catalogo regionale Puglia, percorsi, lista per paziente con quesito diagnostico |
| **☎ Rubrica** | Numeri utili dell'ospedale, da chiamare con un tocco |
| **💊 Prontuario** | Terapie per indicazione clinica (pagina protetta da password) |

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
| Strumenti | `reparto-src/src/{sdo,impegnative,strumenti}` | `src/sdo`, `src/impegnative`, `src/strumenti` |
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

## Passare dalla sezione "Reparto" di Neurologia per schemi

Chi ha usato la sezione Reparto dentro Neurologia per schemi può portare qui i
propri dati: lì ⚙︎ Impostazioni → *Salva backup* (o *Condividi backup*), qui
⚙︎ Impostazioni → *Ripristina backup*. Il formato è lo stesso.

## Struttura del progetto

```
src/App.jsx                   interfaccia del reparto e della guardia
src/Amministrazione.jsx       utenti, reparti, ospedali (modalità online)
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
