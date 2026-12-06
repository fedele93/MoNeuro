package it.neuroreparto.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;

import androidx.activity.result.ActivityResult;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.FileProvider;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

/**
 * Ponte tra le pagine del sito e i file del telefono.
 *
 * In una WebView "nuda" tre cose che nel browser funzionano da sole non
 * funzionano: scaricare un file creato dalla pagina, scegliere un file con
 * {@code <input type="file">} e le finestre confirm()/alert(). Questa classe
 * le aggiunge, per i backup (sezione Reparto, flashcard...):
 *
 *  1. SALVARE un file: la pagina chiama
 *       AndroidApp.postMessage(JSON.stringify({id, azione: "salva", nome, mime, testo}))
 *     e Android apre la sua finestra "Salva in..." (l'utente sceglie dove).
 *  2. CONDIVIDERE un file: come sopra con azione "condividi"; si apre il
 *     pannello "Condividi" di Android (Quick Share, Bluetooth, WhatsApp...).
 *  3. SCEGLIERE un file: {@code <input type="file">} apre il selettore di
 *     file di Android.
 *
 * La risposta alla pagina arriva su AndroidApp.onmessage come JSON
 * {id, esito: "ok" | "annullato" | "errore", messaggio}.
 *
 * Sicurezza: l'oggetto AndroidApp esiste solo nelle pagine servite dagli
 * asset dell'app (origine indicata nel costruttore), non in eventuali
 * contenuti esterni. L'app non ha alcun permesso di accesso alla memoria:
 * legge e scrive solo il singolo file che l'utente sceglie ogni volta.
 */
final class FileBridge {

    /** Nome dell'oggetto visibile da JavaScript: window.AndroidApp */
    private static final String JS_NAME = "AndroidApp";
    private static final String SHARE_DIR = "condivisi";

    private final AppCompatActivity activity;
    private final ActivityResultLauncher<Intent> saveLauncher;
    private final ActivityResultLauncher<Intent> pickLauncher;

    // Salvataggio in corso (uno alla volta): testo da scrivere e a chi rispondere.
    private String pendingText;
    private String pendingId;
    private JavaScriptReplyProxy pendingReply;
    // Scelta file in corso: la WebView aspetta SEMPRE una risposta, anche "nessun file".
    private ValueCallback<Uri[]> pendingChooser;

    /**
     * Va creato dentro onCreate() dell'activity (Android accetta la
     * registrazione dei "launcher" solo in quel momento).
     *
     * @param allowedOrigin origine delle pagine autorizzate, es. "https://appassets.androidplatform.net"
     */
    FileBridge(AppCompatActivity activity, WebView webView, String allowedOrigin) {
        this.activity = activity;
        saveLauncher = activity.registerForActivityResult(
                new ActivityResultContracts.StartActivityForResult(), this::onSaveResult);
        pickLauncher = activity.registerForActivityResult(
                new ActivityResultContracts.StartActivityForResult(), this::onPickResult);

        // Con un WebChromeClient impostato la WebView mostra anche confirm() e alert().
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                return pickFile(callback);
            }
        });

        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(webView, JS_NAME,
                    Collections.singleton(allowedOrigin), this::onMessage);
        }
        // Su WebView molto vecchie l'oggetto AndroidApp non esiste: le pagine
        // se ne accorgono e propongono il copia-incolla.
    }

    // ---------------------------------------------------------------- messaggi dalla pagina
    private void onMessage(@NonNull WebView view, @NonNull WebMessageCompat message,
                           @NonNull Uri sourceOrigin, boolean isMainFrame,
                           @NonNull JavaScriptReplyProxy reply) {
        String id = "";
        try {
            JSONObject json = new JSONObject(message.getData() == null ? "" : message.getData());
            id = json.optString("id");
            String action = json.optString("azione");
            String name = safeName(json.optString("nome", "file.txt"));
            String mime = json.optString("mime", "text/plain");
            String text = json.optString("testo");
            if ("salva".equals(action)) {
                save(id, name, mime, text, reply);
            } else if ("condividi".equals(action)) {
                share(name, mime, text);
                answer(reply, id, "ok", null);
            } else {
                answer(reply, id, "errore", "Azione sconosciuta");
            }
        } catch (Exception e) {
            answer(reply, id, "errore", e.getMessage());
        }
    }

    private static void answer(JavaScriptReplyProxy reply, String id, String outcome, String detail) {
        if (reply == null) {
            return;
        }
        try {
            JSONObject json = new JSONObject();
            json.put("id", id);
            json.put("esito", outcome);
            if (detail != null) {
                json.put("messaggio", detail);
            }
            reply.postMessage(json.toString());
        } catch (Exception ignored) {
            // la pagina e' stata chiusa nel frattempo: niente da fare
        }
    }

    /** Solo lettere, cifre, punto, trattino: niente percorsi o caratteri strani nel nome. */
    private static String safeName(String name) {
        String clean = name.replaceAll("[^A-Za-z0-9._-]", "_");
        return clean.isEmpty() || clean.startsWith(".") ? "file" + clean : clean;
    }

    // ---------------------------------------------------------------- salva
    private void save(String id, String name, String mime, String text, JavaScriptReplyProxy reply) {
        if (pendingText != null) {
            answer(pendingReply, pendingId, "annullato", null);
        }
        pendingText = text;
        pendingId = id;
        pendingReply = reply;
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType(mime)
                .putExtra(Intent.EXTRA_TITLE, name);
        try {
            saveLauncher.launch(intent);
        } catch (ActivityNotFoundException e) {
            pendingText = null;
            answer(reply, id, "errore", "Su questo telefono non c'è un'app per salvare i file");
        }
    }

    private void onSaveResult(ActivityResult result) {
        String text = pendingText;
        String id = pendingId;
        JavaScriptReplyProxy reply = pendingReply;
        pendingText = null;
        pendingId = null;
        pendingReply = null;
        if (text == null) {
            return; // l'app e' stata riavviata da Android mentre la finestra era aperta
        }
        Uri target = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || target == null) {
            answer(reply, id, "annullato", null);
            return;
        }
        // "wt" = scrivi e tronca: se si sovrascrive un file piu' lungo non restano pezzi vecchi in coda
        try (OutputStream out = activity.getContentResolver().openOutputStream(target, "wt")) {
            if (out == null) {
                throw new java.io.IOException("file non apribile");
            }
            out.write(text.getBytes(StandardCharsets.UTF_8));
            answer(reply, id, "ok", null);
        } catch (Exception e) {
            answer(reply, id, "errore", "Salvataggio non riuscito: " + e.getMessage());
        }
    }

    // ---------------------------------------------------------------- condividi
    private void share(String name, String mime, String text) throws Exception {
        File dir = new File(activity.getCacheDir(), SHARE_DIR);
        if (!dir.isDirectory() && !dir.mkdirs()) {
            throw new java.io.IOException("cartella temporanea non creata");
        }
        // Tengo solo l'ultimo file condiviso: niente copie di dati che si accumulano.
        File[] old = dir.listFiles();
        if (old != null) {
            for (File f : old) {
                //noinspection ResultOfMethodCallIgnored
                f.delete();
            }
        }
        File file = new File(dir, name);
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(text.getBytes(StandardCharsets.UTF_8));
        }
        Uri uri = FileProvider.getUriForFile(activity,
                activity.getPackageName() + ".fileprovider", file);
        Intent send = new Intent(Intent.ACTION_SEND)
                .setType(mime)
                .putExtra(Intent.EXTRA_STREAM, uri)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        send.setClipData(ClipData.newRawUri(name, uri)); // serve perche' il permesso di lettura arrivi all'app scelta
        activity.startActivity(Intent.createChooser(send, name));
    }

    // ---------------------------------------------------------------- scegli file
    private boolean pickFile(ValueCallback<Uri[]> callback) {
        if (pendingChooser != null) {
            pendingChooser.onReceiveValue(null);
        }
        pendingChooser = callback;
        // "*/*": un backup ricevuto via chat o Bluetooth spesso non e' etichettato come JSON
        // e con un filtro piu' stretto non sarebbe selezionabile. Il contenuto lo controlla la pagina.
        Intent intent = new Intent(Intent.ACTION_GET_CONTENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType("*/*");
        try {
            pickLauncher.launch(intent);
            return true;
        } catch (ActivityNotFoundException e) {
            pendingChooser = null;
            return false;
        }
    }

    private void onPickResult(ActivityResult result) {
        ValueCallback<Uri[]> callback = pendingChooser;
        pendingChooser = null;
        if (callback == null) {
            return;
        }
        callback.onReceiveValue(
                WebChromeClient.FileChooserParams.parseResult(result.getResultCode(), result.getData()));
    }
}
