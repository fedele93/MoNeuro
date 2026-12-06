# Backend Supabase (modalità online)

Questa guida serve **solo** a chi vuole usare Neuro Reparto in modalità online,
cioè condivisa tra colleghi tramite un server. In modalità locale (quella
predefinita, con i dati sul dispositivo) non serve nulla di tutto questo.

Gli script del database e le funzioni server sono nella cartella
[`supabase/`](../supabase/LEGGIMI.md): lì trovi anche la tabella di chi può
fare cosa (super amministratore, amministratore di ospedale, medico).

## Aggiornare un database già creato
Se il database è stato creato con una versione precedente (un solo ospedale), segui [`supabase/LEGGIMI.md`](../supabase/LEGGIMI.md), sezione *Aggiornare un backend già esistente*: si esegue **solo** `2-ospedali-rubrica.sql` (mai di nuovo `1-base.sql`) e si ripubblicano le due funzioni.

## 1. Crea il progetto Supabase
1. Registrati su https://supabase.com, poi **New project**.
2. **Region: Central EU (Frankfurt)**, così i dati restano in UE. Scegli una password robusta per il database e conservala.
3. Apri **SQL Editor → New query**, incolla tutto il contenuto di [`supabase/1-base.sql`](../supabase/1-base.sql) e premi **Run**; poi fai lo stesso con [`supabase/2-ospedali-rubrica.sql`](../supabase/2-ospedali-rubrica.sql).
   Vengono create le tabelle, le regole di sicurezza e il tempo reale. **Nessun reparto è prestabilito**: reparti e letti li creerai dall'app al passo 3.

## 2. Blocca le registrazioni libere
- **Authentication → Sign In / Providers → Email**: lascia attivo Email.
- Disattiva **"Allow new users to sign up"**.
- **Authentication → URL Configuration → Site URL**: lo inserirai al passo 6, quando avrai l'indirizzo dell'app.

## 3. Diventa amministratore
Dopo aver creato il tuo utente (*Authentication → Users → Add user → Create new user*, con **Auto Confirm User**),
in *SQL Editor* esegui, con la tua email:
```sql
update public.profili set ruolo = 'super' where email = 'la-tua-email@esempio.it';
```
Da quel momento nell'app compare **⚙︎ Impostazioni → 👥 Amministrazione**.

Al primo accesso l'app ti dirà che non ci sono reparti: premi **Crea il primo reparto** (oppure **⚙︎ → Amministrazione → Reparti → + Nuovo reparto**), scrivi il nome e il numero di letti. Ripeti per ogni reparto. Tutto si può cambiare in seguito, senza toccare il codice né il database.
Se preferisci caricare molti reparti in una volta dall'editor SQL, c'è un esempio in [`supabase/esempi/reparti-esempio.sql`](../supabase/esempi/reparti-esempio.sql).

## 4. Pubblica le due funzioni server (Edge Functions) — anche dal browser
Su Supabase: **Edge Functions → Deploy a new function → Via Editor** (o "Open Editor").
Ripeti per ciascuna funzione:

| Nome funzione | Codice da incollare |
|---|---|
| `admin` | [`supabase/functions/admin/index.ts`](../supabase/functions/admin/index.ts) |
| `notifica` | [`supabase/functions/notifica/index.ts`](../supabase/functions/notifica/index.ts) |

Apri il file su GitHub, premi l'icona **Copy raw file**, incolla nell'editor al posto del testo di esempio,
scrivi il nome esatto e premi **Deploy**. Lascia attivo **Verify JWT**.

## 5. Collega le notifiche al database (Database Webhooks)
Su Supabase: **Database → Webhooks** (nelle versioni recenti **Integrations → Database Webhooks**) → **Create a new hook**.
Creane due:

| Nome | Tabella | Eventi | Funzione |
|---|---|---|---|
| `notifica_attivita` | `attivita` | **Insert** e **Update** | `notifica` |
| `notifica_richieste` | `richieste_accesso` | **Insert** | `notifica` |

Per entrambi: *Type of webhook* → **Supabase Edge Functions**, metodo **POST**, funzione **notifica**,
poi in *HTTP Headers* premi **Add auth header with service key**. Salva.

Infine nell'app: **⚙︎ → Amministrazione → Notifiche → Genera chiavi** (una volta sola).
Ogni medico poi attiva le notifiche da **⚙︎ Impostazioni → Attiva notifiche**
(su iPhone/iPad solo aprendo l'app dall'icona sulla schermata Home).

Chi riceve cosa:
- **nuova attività** → chi segue quel reparto (tranne chi l'ha scritta);
- **attività assegnata** → solo la persona a cui è stata assegnata;
- **nuova richiesta di accesso** → gli amministratori.

## Gestione degli accessi (dall'app)
- Il collega preme **"Richiedi accesso"** nella pagina di login e inserisce nome, email e ruolo.
- Un amministratore apre **⚙︎ → Amministrazione → Richieste** → **Approva**: sceglie ruolo e, se serve,
  la **data di scadenza** (es. fine rotazione dello specializzando: a quella data l'account si blocca da solo).
- L'app prepara il messaggio con indirizzo, email e **password provvisoria** da inviare con **Condividi** (WhatsApp, email…).
  Non serve configurare l'invio di email.
- In **Utenti** si può cambiare ruolo e scadenza, **bloccare** un account (effetto immediato), impostare una nuova
  password provvisoria o eliminare l'account. Nominate almeno **due amministratori**.
- In alternativa, per caricare molti account insieme dal computer: [`scripts/crea-utenti.mjs`](../scripts/crea-utenti.mjs).

## 6. Collega l'app al server

Nell'app: **⚙︎ Impostazioni → Collega a un server**, inserendo l'indirizzo del
progetto (*Project URL*) e la chiave **pubblica** (*publishable* o *anon*, mai
la *secret*). Li trovi in Supabase → *Project Settings → API*. Poi si entra con
email e password del proprio utente. Indirizzo e chiave restano sul dispositivo.

Su Supabase, in *Authentication → URL Configuration*, aggiungi tra i *Redirect
URLs* l'indirizzo della versione web dell'app (serve per il recupero password).

## Limiti del piano gratuito
- **Pausa dopo 7 giorni senza utilizzo**: con l'uso quotidiano non succede.
- **Nessun backup automatico** nel piano gratuito. Fai un'esportazione periodica da **Database → Backups** o con `npx supabase db dump`, oppure passa al piano Pro (circa 25 $/mese) che include i backup giornalieri.
- Consumi stimati per 60 medici: molto al di sotto dei limiti gratuiti (dati scaricati, messaggi in tempo reale, chiamate alle funzioni).

## Privacy (GDPR)
I dati dei pazienti sono dati sanitari (art. 9 GDPR). Prima di usare l'app con pazienti reali:
- fai **approvare l'uso dal DPO** dell'ospedale;
- inserisci il minimo indispensabile, per esempio cognome e iniziale, senza codice fiscale né dati superflui negli appunti;
- usa account personali e non condividere le password;
- se l'ospedale lo richiede, Supabase si può installare sui server interni (self-hosting con Docker) senza cambiare il codice dell'app.
