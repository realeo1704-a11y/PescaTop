package it.lapesca.gioco;

import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import java.io.IOException;
import java.util.Locale;

/** Il server del gioco, uno solo per tutta l'app. */
final class Game {
    private static LocalServer server;

    static synchronized String start(Context c) throws IOException {
        if (server == null) { final Context app = c.getApplicationContext(); server = new LocalServer(p -> app.getAssets().open("www/" + p)); }
        return server.url();
    }

    static synchronized void stop() { if (server != null) { server.close(); server = null; } }

    static boolean headset(Context c) {
        String m = (Build.MANUFACTURER + " " + Build.BRAND).toLowerCase(Locale.ROOT);
        return m.contains("oculus") || m.contains("meta") || m.contains("pico") || c.getPackageManager().hasSystemFeature("android.hardware.vr.headtracking") || c.getPackageManager().hasSystemFeature(PackageManager.FEATURE_VR_MODE_HIGH_PERFORMANCE) && m.contains("htc");
    }

    private Game() { }
}
