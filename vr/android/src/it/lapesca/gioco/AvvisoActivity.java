package it.lapesca.gioco;

import android.app.Activity;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;

/** Finestra piatta: dice cosa è andato storto e mostra le ultime righe del registro. */
public class AvvisoActivity extends Activity {
    @Override protected void onCreate(Bundle b) { super.onCreate(b); mostra(getIntent()); }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); mostra(i); }

    private void mostra(Intent i) {
        String reg = ""; try { reg = new String(Files.readAllBytes(new File(getFilesDir(), "registro.txt").toPath()), StandardCharsets.UTF_8); } catch (Exception e) { reg = "(registro vuoto)"; } if (reg.length() > 3500) reg = "…" + reg.substring(reg.length() - 3500);
        String ver = ""; try { ver = getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception e) { ver = "?"; }
        LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); int p = (int) (24 * getResources().getDisplayMetrics().density); l.setPadding(p, p, p, p); l.setGravity(Gravity.CENTER_HORIZONTAL);
        l.addView(testo(getString(R.string.avviso_titolo), 24, R.color.oro)); l.addView(testo(getString(R.string.avviso_come), 16, R.color.crema)); Button k = new Button(this); k.setText(R.string.riprova); k.setOnClickListener(v -> { startActivity(new Intent(this, VrActivity.class).setAction(Intent.ACTION_MAIN).addCategory("com.oculus.intent.category.VR").putExtra("riprova", true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); finish(); }); l.addView(k, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        TextView t = testo("La Pesca " + ver + " · " + Build.MODEL + " · Android " + Build.VERSION.RELEASE + "\n" + i.getStringExtra("testo") + "\n\n" + reg, 13, R.color.crema); t.setTextIsSelectable(true); t.setGravity(Gravity.START); l.addView(t); ScrollView s = new ScrollView(this); s.addView(l); setContentView(s);
    }
    private TextView testo(String s, int sp, int col) { TextView t = new TextView(this); t.setText(s); t.setTextSize(sp); t.setTextColor(getColor(col)); t.setPadding(0, 12, 0, 12); t.setGravity(Gravity.CENTER); return t; }
}
