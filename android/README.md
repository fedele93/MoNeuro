# App Android (APK) di "Neuro Reparto"

Un'app Android minimale che impacchetta la web app di questo repository in un
APK, per usarla **senza rete** (in ospedale GitHub può essere bloccato) e
distribuirla ai colleghi senza passare da uno store.

## Come funziona

- `MainActivity.java` apre una **WebView** e le fa caricare `index.html`
  dagli asset dell'APK, tramite `WebViewAssetLoader`, che serve i file locali
  a un indirizzo `https://` fittizio. Così dati, `localStorage` e collegamenti
  funzionano come nella versione web.
- Dentro l'APK finisce la web app **già costruita** (cartella `dist`, creata
  da `npm run build`), con gli strumenti Codici SDO e Impegnative, i loro dati
  e il prontuario presi da "Neurologia per schemi". L'app quindi funziona
  tutta offline; la rete serve solo se si collega un server (modalità online)
  e per il controllo degli aggiornamenti.
- `FileBridge.java` permette alla pagina di **salvare**, **condividere** e
  **scegliere** file (i backup) e fa comparire le finestre di conferma.
  L'app non chiede permessi di accesso alla memoria.
- **Nessun backup automatico su Google** (`allowBackup="false"`): i dati, che
  possono riguardare pazienti, restano solo sul telefono. Per cambiare
  telefono si usa il backup dell'app (⚙︎ Impostazioni).
- `UpdateChecker.java`: al massimo una volta al giorno chiede a GitHub se c'è
  una release più recente e propone di scaricarla. `WhatsNew.java` mostra le
  novità alla prima apertura dopo un aggiornamento.
- I link esterni (per esempio il sito Neurologia per schemi) si aprono nel
  browser del telefono.

## Pubblicare una nuova versione

Basta un tag nella forma `vMAJOR.MINOR[.PATCH]`, **con la `v` minuscola**:

```
git tag v2.0.0 && git push origin v2.0.0
```

oppure, dal sito GitHub: *Releases → Draft a new release → Choose a tag →*
scrivi `v2.0.0` → *Create new tag* (destinazione `main`) → *Publish release*.

Il workflow `android-release.yml` costruisce la web app, compila l'APK, lo
firma e lo allega alla Release. Il numero deve crescere a ogni versione
(Android accetta solo aggiornamenti con numero maggiore).

Il testo delle novità mostrato nell'app è l'elenco dei titoli dei commit dalla
release precedente; per scriverlo a mano crea `android/novita/<versione>.txt`
(es. `android/novita/2.1.0.txt`).

## Impostazione una tantum: chiave di firma

Android accetta un APK come aggiornamento **solo se firmato con la stessa
chiave** dell'APK già installato. Serve quindi una chiave stabile, creata una
volta e conservata con cura: se la perdi, l'app non si può più aggiornare e
va reinstallata, **perdendo i dati salvati** (per questo conviene fare il
backup dall'app). Si può usare la stessa chiave di un'altra app (per esempio
quella di Neurologia per schemi) oppure crearne una nuova con `keytool`,
incluso in OpenJDK:

```bash
keytool -genkeypair -v \
  -keystore neuro-reparto-release.jks \
  -alias neuroreparto \
  -keyalg RSA -keysize 4096 -validity 10000
```

**Non committare** il file `.jks` (è in `.gitignore`); conservane una copia in
un posto sicuro. Poi, nel repository su GitHub, *Settings → Secrets and
variables → Actions → New repository secret*, crea quattro secret:

| Nome | Valore |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | output di `base64 -w0 neuro-reparto-release.jks` (su macOS `base64 -i …`) |
| `ANDROID_KEYSTORE_PASSWORD` | password del keystore |
| `ANDROID_KEY_ALIAS` | l'alias scelto (es. `neuroreparto`) |
| `ANDROID_KEY_PASSWORD` | password della chiave |

Se mancano, il workflow di release si ferma subito con un messaggio che li
elenca.

## Build di prova senza release

Il workflow `android-build.yml` compila un APK di **debug** a ogni modifica
del codice, oppure a mano da *Actions → "Android - build di prova" → Run
workflow*. L'APK si scarica dagli *Artifacts* dell'esecuzione: serve a
verificare che tutto compili e a provare l'app, ma è firmato con una chiave
temporanea e **non** può aggiornare una release installata (e viceversa).

## Compilare sul proprio PC

Servono Node.js 20+, JDK 17 e l'Android SDK (`ANDROID_HOME` impostato), e
"Neurologia per schemi" clonata accanto a questo progetto.

```bash
npm ci && npm run build      # nella radice: costruisce la web app in dist/
cd android && ./build-apk.sh # APK di debug
```
