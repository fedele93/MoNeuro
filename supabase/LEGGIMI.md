# Backend Supabase di Neuro Reparto (modalità online)

Questa cartella serve solo a chi collega l'app a un server. In modalità
locale (quella predefinita) non serve nulla di tutto questo.

| File | Cosa fa |
|---|---|
| `1-base.sql` | Schema di base: è quello originale di MoNeuro (utenti, reparti, letti, pazienti, attività, notifiche). Si esegue **una sola volta**, su un database nuovo. |
| `2-ospedali-rubrica.sql` | Più ospedali, tre ruoli (super, amministratore di ospedale, medico), separazione dei dati tra ospedali, rubrica. Si può rieseguire. |
| `3-voci-con-storia.sql` | Colonne per le voci con tipo, data ed esito e per età, diagnosi, dimissione e diario del paziente. Solo colonne nuove; si può rieseguire. |
| `4-cartella.sql` | Una colonna per la cartella del paziente (adempimenti di ingresso, SDO e dimissione). Solo una colonna nuova; si può rieseguire. |
| `functions/admin/` | Funzione server per creare utenti, reimpostare password, eliminare account. |
| `functions/notifica/` | Funzione server per le notifiche push. |

## Aggiornare un backend già esistente

1. **Fai un backup** (Supabase → *Database* → *Backups*, oppure `npx supabase db dump`).
2. Supabase → *SQL Editor* → *New query*: incolla **tutto** `2-ospedali-rubrica.sql` → *Run*.
   I dati presenti vengono assegnati a un primo ospedale chiamato "Ospedale 1";
   gli utenti restano com'erano. Lo script non cancella nulla.
3. Diventa super amministratore (una volta sola, con la tua email):
   ```sql
   update public.profili set ruolo = 'super' where email = 'la-tua-email@esempio.it';
   ```
4. Ripubblica le due funzioni: Supabase → *Edge Functions* → apri `admin` →
   sostituisci il codice con quello di `functions/admin/index.ts` → *Deploy*.
   Lo stesso per `notifica`.
5. Nell'app: ⚙︎ → *Amministrazione* → *Ospedali*: rinomina "Ospedale 1", crea
   gli altri ospedali e per ciascuno nomina un amministratore.

**Non rieseguire `1-base.sql`** su un database che ha già il passo 2:
rimetterebbe le regole di accesso di quando c'era un solo ospedale. Lo script
si ferma da solo con un errore se ci provi.

## Installazione da zero

`1-base.sql`, poi `2-ospedali-rubrica.sql`, poi i passi della guida
[`docs/backend.md`](../docs/backend.md) (utenti, funzioni, webhook, collegamento dell'app). Il primo utente si crea da Supabase
(*Authentication → Users*) e si promuove a `super` come al punto 3; il primo
ospedale lo crea lui dall'app e poi si assegna a esso dalla propria scheda
in *Utenti*.

## Chi può fare cosa

| | Medico | Amministratore di ospedale | Super amministratore |
|---|---|---|---|
| Pazienti, attività, consegne del proprio ospedale | ✓ | ✓ | ✓ (solo del proprio) |
| Leggere la rubrica del proprio ospedale | ✓ | ✓ | ✓ |
| Modificare rubrica, reparti e letti del proprio ospedale | | ✓ | ✓ (solo del proprio) |
| Creare, bloccare, eliminare utenti del proprio ospedale | | ✓ | ✓ |
| Vedere gli utenti di tutti gli ospedali, spostarli | | | ✓ |
| Creare, rinominare, eliminare ospedali | | | ✓ |
| Nominare un super amministratore | | | solo dal database |
| Dati clinici di un **altro** ospedale | ✗ | ✗ | ✗ |

Queste regole sono imposte dal database (Row Level Security), non dall'app:
valgono anche per chi provasse a interrogare il server direttamente. Chi
amministra il progetto Supabase (accesso alla dashboard) vede comunque tutto:
è il titolare tecnico dei dati.

In più il database decide da solo il reparto di un paziente (quello del suo
letto) e di un'attività (quello del suo paziente): una riga non può finire a
cavallo tra due reparti o due ospedali.

## Come sono state provate le regole

Su un PostgreSQL locale, con lo schema di base, dati "vecchi" a un solo
ospedale e poi il passo 2 eseguito due volte: 57 verifiche impersonando utenti
di ospedali e ruoli diversi (letture, scritture, tentativi di scavalcare
conoscendo gli identificativi dell'altro ospedale, utenti bloccati, accesso
senza login). Le funzioni server e l'interfaccia online **non** sono state
provate contro un Supabase vero: vanno provate dopo l'installazione.
