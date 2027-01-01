package com.kareem.noorquran;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;

/* خدمة اختيارية (مقفولة افتراضيًا) بتخلّي التطبيق عايش في الخلفية:
   إشعار ثابت في شريط الحالة، وكل ربع ساعة بتعيد ضبط المنبهات،
   فمجمّد التطبيقات في ريل مي مش بيلاقي حاجة يوقفها. */
public class KeepAliveService extends Service {
    static final String CH = "keep_v1";
    static final int NID = 9002;
    static final String PREF = "noorquran_keep";
    private static final long EVERY = 15L * 60L * 1000L;

    private Handler h;
    private final Runnable tick = new Runnable() {
        public void run() {
            try { Reminders.armAll(KeepAliveService.this); } catch (Throwable t) { }
            try { h.postDelayed(this, EVERY); } catch (Throwable t) { }
        }
    };

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREF, Context.MODE_PRIVATE);
    }

    public static boolean enabled(Context c) {
        try { return prefs(c).getBoolean("on", false); } catch (Exception e) { return false; }
    }

    public static void set(Context c, boolean on) {
        try { prefs(c).edit().putBoolean("on", on).apply(); } catch (Exception e) { }
        if (on) start(c); else stop(c);
    }

    public static void start(Context c) {
        try {
            Intent i = new Intent(c, KeepAliveService.class);
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i);
            else c.startService(i);
        } catch (Throwable t) { }
    }

    public static void stop(Context c) {
        try { c.stopService(new Intent(c, KeepAliveService.class)); } catch (Throwable t) { }
    }

    @Override
    public IBinder onBind(Intent i) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        try { startForeground(NID, notification()); } catch (Throwable t) { }
        if (h == null) h = new Handler(Looper.getMainLooper());
        h.removeCallbacks(tick);
        h.post(tick);
        return START_STICKY;
    }

    @Override
    public void onTaskRemoved(Intent root) {
        /* لو مسح التطبيق من قائمة التطبيقات الأخيرة: نعيد الضبط فورًا */
        try { Reminders.armAll(this); } catch (Throwable t) { }
        super.onTaskRemoved(root);
    }

    @Override
    public void onDestroy() {
        try { if (h != null) h.removeCallbacks(tick); } catch (Throwable t) { }
        super.onDestroy();
    }

    private Notification notification() {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null && Build.VERSION.SDK_INT >= 26) {
            if (nm.getNotificationChannel(CH) == null) {
                NotificationChannel ch = new NotificationChannel(CH, "التنبيهات شغالة في الخلفية",
                        NotificationManager.IMPORTANCE_LOW);
                ch.setDescription("إشعار ثابت بسيط عشان التطبيق يفضل شغال والتنبيهات ترن في وقتها");
                ch.setSound(null, null);
                ch.enableVibration(false);
                ch.setShowBadge(false);
                nm.createNotificationChannel(ch);
            }
        }
        Intent open = new Intent(this, MainActivity.class);
        PendingIntent pi = PendingIntent.getActivity(this, 5, open,
                Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
                        : PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) b = new Notification.Builder(this, CH);
        else b = new Notification.Builder(this);
        b.setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle("نور القرآن")
                .setContentText("التنبيهات شغالة في الخلفية")
                .setOngoing(true)
                .setAutoCancel(false)
                .setPriority(Notification.PRIORITY_LOW)
                .setContentIntent(pi);
        return b.build();
    }
}
