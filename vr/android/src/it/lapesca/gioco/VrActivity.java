package it.lapesca.gioco;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.ApplicationExitInfo;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.util.List;

/** Avvio nel visore: prepara i file del gioco la prima volta, poi accende il motore nativo (vr/native). */
public class VrActivity extends Activity {
    private native void avvia(String script, String files, String libs);

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b); getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); final File dir = getFilesDir(), segno = new File(dir, "avvio-in-corso");
        // l'ultima volta si è fermato prima di disegnare: si mostra perché, invece di riprovare alla cieca
        if (segno.exists() && !getIntent().getBooleanExtra("riprova", false)) { String why = ultimaFine(); segno.delete(); avviso("Il gioco si era fermato durante l'avvio.\n" + why); finish(); return; }
        new Thread(() -> { try { prepara(dir); new FileOutputStream(segno).close(); System.loadLibrary("c++_shared"); System.loadLibrary("node"); System.loadLibrary("openxr_loader"); System.loadLibrary("pesca"); runOnUiThread(() -> avvia(new File(dir, "gioco/via.mjs").getPath(), dir.getPath(), getApplicationInfo().nativeLibraryDir)); } catch (Throwable e) { segno.delete(); avviso("Preparazione: " + e); finish(); } }, "prepara").start();
    }

    /** Copia il gioco fuori dal pacchetto, una volta per versione. */
    private void prepara(File dir) throws Exception {
        long v = getPackageManager().getPackageInfo(getPackageName(), 0).lastUpdateTime; File g = new File(dir, "gioco"), ok = new File(dir, "gioco-" + v); if (ok.exists() && new File(g, "app.mjs").exists()) return; cancella(g); File[] old = dir.listFiles((d, n) -> n.startsWith("gioco-")); if (old != null) for (File f : old) f.delete(); byte[] buf = new byte[1 << 17];
        try (BufferedReader r = new BufferedReader(new InputStreamReader(getAssets().open("gioco/elenco.txt")))) { String n; while ((n = r.readLine()) != null) { if (n.isEmpty()) continue; File f = new File(g, n); f.getParentFile().mkdirs(); try (InputStream in = getAssets().open("gioco/" + n); OutputStream out = new FileOutputStream(f)) { int k; while ((k = in.read(buf)) > 0) out.write(buf, 0, k); } } }
        new FileOutputStream(ok).close();
    }
    private static void cancella(File f) { File[] l = f.listFiles(); if (l != null) for (File q : l) cancella(q); f.delete(); }

    private String ultimaFine() {
        if (Build.VERSION.SDK_INT < 30) return ""; try { List<ApplicationExitInfo> l = ((ActivityManager) getSystemService(Context.ACTIVITY_SERVICE)).getHistoricalProcessExitReasons(getPackageName(), 0, 4); for (ApplicationExitInfo i : l) if (i.getProcessName().equals(getPackageName())) return "Motivo " + i.getReason() + ", stato " + i.getStatus() + (i.getDescription() == null ? "" : ", " + i.getDescription()); } catch (Throwable e) { return e.toString(); } return "";
    }
    private void avviso(String t) { startActivity(new Intent(this, AvvisoActivity.class).putExtra("testo", t).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); }

    /** Chiamato dal motore quando finisce: 0 = uscita normale. */
    public void finito(final int codice) { new File(getFilesDir(), "avvio-in-corso").delete(); runOnUiThread(() -> { if (codice != 0) avviso("Il gioco si è fermato (codice " + codice + ")."); finishAndRemoveTask(); }); }
}
