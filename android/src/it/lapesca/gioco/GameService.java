package it.lapesca.gioco;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.os.IBinder;
import java.io.IOException;

/** Tiene vivo il server mentre si gioca nel browser del visore. */
public final class GameService extends Service {
    private static final String STOP = "chiudi", CHANNEL = "gioco";

    @Override public int onStartCommand(Intent i, int flags, int id) {
        if (i != null && STOP.equals(i.getAction())) { stopForeground(true); stopSelf(); Game.stop(); return START_NOT_STICKY; }
        getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(CHANNEL, getString(R.string.canale), NotificationManager.IMPORTANCE_LOW));
        int f = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), f), stop = PendingIntent.getService(this, 1, new Intent(this, GameService.class).setAction(STOP), f);
        startForeground(1, new Notification.Builder(this, CHANNEL).setSmallIcon(R.drawable.notifica).setContentTitle(getString(R.string.attivo)).setContentIntent(open).setOngoing(true).addAction(new Notification.Action.Builder(null, getString(R.string.chiudi), stop).build()).build());
        try { Game.start(this); } catch (IOException e) { stopSelf(); }
        return START_STICKY;
    }

    @Override public IBinder onBind(Intent i) { return null; }
}
