package it.lapesca.gioco;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.ColorStateList;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.io.IOException;

/** Telefono: il gioco parte qui dentro. Visore: si apre nel browser, che sa mostrare la VR. */
public final class MainActivity extends Activity {
    private WebView web;
    private TextView note;
    private String url;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        try { url = Game.start(this); } catch (IOException e) { screen(getString(R.string.errore), false); return; }
        if (Game.headset(this)) { screen(getString(R.string.come), true); if (state == null) openVr(); } else play();
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); try { url = Game.start(this); } catch (IOException ignored) { } }

    /** Indirizzo col numero di versione: dopo un aggiornamento il browser del visore non può riaprire la scheda vecchia. */
    private String page() {
        try { return url + "?v=" + getPackageManager().getPackageInfo(getPackageName(), 0).versionCode; } catch (android.content.pm.PackageManager.NameNotFoundException e) { return url; }
    }

    private void openVr() {
        startForegroundService(new Intent(this, GameService.class));
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(page())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { startActivity(new Intent(i).setPackage("com.oculus.browser")); } catch (ActivityNotFoundException e) {
            try { startActivity(i); } catch (ActivityNotFoundException e2) { note.setText(getString(R.string.niente_browser) + "\n" + url); }
        }
    }

    private int dp(int v) { return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics())); }

    private TextView text(String s, int sp, int color) {
        TextView t = new TextView(this); t.setText(s); t.setTextSize(sp); t.setTextColor(getColor(color)); t.setGravity(Gravity.CENTER); t.setPadding(0, 0, 0, dp(24)); return t;
    }

    private Button button(int label, boolean main, View.OnClickListener l) {
        Button b = new Button(this); b.setText(label); b.setAllCaps(false); b.setTextSize(20); b.setPadding(dp(32), dp(16), dp(32), dp(16)); b.setBackgroundTintList(ColorStateList.valueOf(main ? getColor(R.color.oro) : 0xFF2A4750)); b.setTextColor(main ? 0xFF3A2205 : getColor(R.color.crema)); b.setOnClickListener(l); return b;
    }

    private void screen(String message, boolean buttons) {
        LinearLayout v = new LinearLayout(this); v.setOrientation(LinearLayout.VERTICAL); v.setGravity(Gravity.CENTER); v.setPadding(dp(32), dp(32), dp(32), dp(32)); v.setBackgroundColor(getColor(R.color.notte));
        TextView t = text(getString(R.string.titolo), 52, R.color.oro); t.setTypeface(null, android.graphics.Typeface.BOLD); v.addView(t); note = text(message, 20, R.color.crema); v.addView(note);
        if (buttons) { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT); p.topMargin = dp(12); v.addView(button(R.string.vr, true, x -> openVr()), p); v.addView(button(R.string.piatto, false, x -> play()), p); }
        setContentView(v);
    }

    private void play() {
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) getWindow().getAttributes().layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        web = new WebView(this); web.setBackgroundColor(getColor(R.color.notte)); web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false); s.setAllowFileAccess(false); s.setAllowContentAccess(false);
        web.setWebViewClient(new OnlyGame(url));
        setContentView(web); web.loadUrl(page()); immersive();
    }

    /** Dentro l'app si apre solo il gioco. */
    private static final class OnlyGame extends WebViewClient {
        private final String home;
        OnlyGame(String home) { this.home = home; }
        /** Se la pagina esaurisce la memoria si riapre il gioco invece di chiudere l'app. */
        @Override public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) { ((Activity) v.getContext()).recreate(); return true; }
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !r.getUrl().toString().startsWith(home); }
    }

    private void immersive() {
        if (web == null) return;
        if (Build.VERSION.SDK_INT >= 30) { getWindow().setDecorFitsSystemWindows(false); WindowInsetsController c = web.getWindowInsetsController(); if (c != null) { c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); c.hide(WindowInsets.Type.systemBars()); } }
        else getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) immersive(); }
    @Override protected void onPause() { if (web != null) web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }

    @Override public void onBackPressed() { // prima torna al menu del gioco, poi esce
        if (web == null) { super.onBackPressed(); return; }
        web.evaluateJavascript("(function(){var m=document.getElementById('menu');if(m&&m.hidden&&window.setMode){setMode('menu');return 1}return 0})()", r -> { if (!"1".equals(r)) finish(); });
    }

    @Override protected void onDestroy() { if (web != null) { web.destroy(); web = null; } if (isFinishing() && !Game.headset(this)) Game.stop(); super.onDestroy(); }
}
