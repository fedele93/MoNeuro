package it.neuroreparto.app;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.util.Log;

import androidx.annotation.NonNull;
import androidx.appcompat.app.AlertDialog;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;

/**
 * Mostra, una sola volta dopo ogni aggiornamento dell'app, una finestra con le
 * novita' rispetto alla versione precedente.
 *
 * Come funziona:
 *  - il testo delle novita' sta dentro l'APK, nel file assets/novita.txt,
 *    scritto a ogni build dal task Gradle generateChangelog (elenco dei commit
 *    dall'ultima release, oppure un testo scritto a mano: vedi android/README.md).
 *    Essendo nell'APK funziona anche senza rete.
 *  - nelle SharedPreferences resta il versionCode dell'ultima versione per cui
 *    la finestra e' gia' stata mostrata. All'avvio lo si confronta con
 *    BuildConfig.VERSION_CODE: se e' diverso l'app e' stata aggiornata, quindi
 *    si mostra la finestra e si salva il nuovo numero. Dall'avvio successivo
 *    i due numeri coincidono e non compare piu' nulla.
 *  - alla prima installazione non c'e' una "versione precedente": si salva il
 *    numero senza mostrare nulla.
 */
final class WhatsNew {

    private static final String TAG = "WhatsNew";

    /** File con il testo delle novita', negli asset dell'APK. */
    static final String ASSET_FILE = "novita.txt";

    private static final String PREFS = "whats_new";
    private static final String KEY_SEEN_VERSION_CODE = "seen_version_code";

    /** Lunghezza massima del testo mostrato nella finestra. */
    private static final int MAX_CHARS = 4000;

    private WhatsNew() {
    }

    /**
     * Mostra le novita' se questa versione dell'app viene aperta per la prima
     * volta dopo un aggiornamento. Va chiamato dal thread principale.
     */
    static void showIfUpdated(@NonNull Activity activity) {
        SharedPreferences prefs = activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        int seen = prefs.getInt(KEY_SEEN_VERSION_CODE, -1);
        if (seen == BuildConfig.VERSION_CODE) {
            return; // gia' mostrate per questa versione
        }
        // Da qui in poi, comunque vada, per questa versione non si riprova.
        prefs.edit().putInt(KEY_SEEN_VERSION_CODE, BuildConfig.VERSION_CODE).apply();

        // Nessun numero salvato: o e' una prima installazione, o un
        // aggiornamento da una versione che non aveva ancora questa finestra.
        if (seen == -1 && isFreshInstall(activity)) {
            return;
        }

        String notes = readNotes(activity);
        if (notes.isEmpty()) {
            return;
        }
        new AlertDialog.Builder(activity)
                .setTitle(activity.getString(R.string.whats_new_title, BuildConfig.VERSION_NAME))
                .setMessage(notes)
                .setPositiveButton(R.string.whats_new_ok, null)
                .show();
    }

    /**
     * Android registra la data della prima installazione e quella dell'ultimo
     * aggiornamento: se coincidono l'app non e' mai stata aggiornata.
     */
    private static boolean isFreshInstall(@NonNull Context context) {
        try {
            PackageInfo info = context.getPackageManager()
                    .getPackageInfo(context.getPackageName(), 0);
            return info.firstInstallTime == info.lastUpdateTime;
        } catch (PackageManager.NameNotFoundException e) {
            return true;
        }
    }

    /** Legge assets/novita.txt; stringa vuota se manca o non si riesce a leggere. */
    @NonNull
    private static String readNotes(@NonNull Context context) {
        StringBuilder text = new StringBuilder();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                context.getAssets().open(ASSET_FILE), StandardCharsets.UTF_8))) {
            char[] buf = new char[2048];
            int n;
            while ((n = reader.read(buf)) != -1 && text.length() <= MAX_CHARS) {
                text.append(buf, 0, n);
            }
        } catch (IOException e) {
            Log.d(TAG, "Novita' non disponibili: " + e);
            return "";
        }
        String notes = text.toString().trim();
        if (notes.length() > MAX_CHARS) {
            notes = notes.substring(0, MAX_CHARS).trim() + "…";
        }
        return notes;
    }
}
