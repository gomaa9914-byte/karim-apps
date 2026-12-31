package com.kareem.noorquran;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

/* قناتين منفصلتين: واحدة للأذان وواحدة للإقامة، كل واحدة بصوتها */
public class Notifications {
    static final String CH_ADHAN = "adhan_v1";
    static final String CH_IQAMA = "iqama_v1";
    static final String CH_FAST = "fasting_v1";
    static final String CH_DHIKR = "dhikr_v1";

    static Uri sound(Context c, boolean adhan) {
        return Uri.parse("android.resource://" + c.getPackageName() + "/" + (adhan ? R.raw.adhan : R.raw.iqama));
    }

    public static void channels(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (nm.getNotificationChannel(CH_ADHAN) == null) {
            NotificationChannel ch = new NotificationChannel(CH_ADHAN, "الأذان", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("صوت الأذان عند دخول وقت الصلاة");
            AudioAttributes a = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build();
            ch.setSound(sound(c, true), a);
            ch.enableVibration(true);
            ch.setBypassDnd(false);
            nm.createNotificationChannel(ch);
        }
        if (nm.getNotificationChannel(CH_FAST) == null) {
            NotificationChannel ch = new NotificationChannel(CH_FAST, "تذكير الصيام", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("السحور والإمساك والإفطار وأيام الصيام");
            AudioAttributes a = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
            ch.setSound(Settings.System.DEFAULT_NOTIFICATION_URI, a);
            ch.enableVibration(true);
            ch.setBypassDnd(false);
            nm.createNotificationChannel(ch);
        }
        if (nm.getNotificationChannel(CH_DHIKR) == null) {
            NotificationChannel ch = new NotificationChannel(CH_DHIKR, "تنبيه الذكر", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("تنبيه بالذكر على فاصل تحدده");
            AudioAttributes a = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
            ch.setSound(Uri.parse("android.resource://" + c.getPackageName() + "/" + R.raw.dhikr_chime), a);
            ch.enableVibration(true);
            ch.setBypassDnd(false);
            nm.createNotificationChannel(ch);
        }
        if (nm.getNotificationChannel(CH_IQAMA) == null) {
            NotificationChannel ch = new NotificationChannel(CH_IQAMA, "الإقامة", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("تنبيه الإقامة بعد الأذان");
            AudioAttributes a = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build();
            ch.setSound(sound(c, false), a);
            ch.enableVibration(true);
            nm.createNotificationChannel(ch);
        }
    }

    public static boolean allowed(Context c) {
        if (Build.VERSION.SDK_INT < 24) return true;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        return nm != null && nm.areNotificationsEnabled();
    }

    public static void post(Context c, String kind, String label) {
        channels(c);
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        boolean adhan = !"iqama".equals(kind) && !"fasting".equals(kind) && !"dhikr".equals(kind);
        boolean fasting = "fasting".equals(kind);
        boolean dhikr = "dhikr".equals(kind);
        String title = dhikr ? "ذكر"
                : (fasting ? (label == null || label.length() == 0 ? "تذكير صيام" : label)
                : (adhan ? ("وقت صلاة " + (label == null ? "" : label)) : ("الإقامة — " + (label == null ? "" : label))));
        String text = dhikr ? (label == null ? "اذكر الله" : label)
                : (fasting ? "تذكير من نور القرآن" : (adhan ? "حان الآن وقت الصلاة" : "حان وقت الإقامة"));
        Intent open = new Intent(c, MainActivity.class);
        PendingIntent pi = PendingIntent.getActivity(c, 3, open,
                Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
                        : PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            b = new Notification.Builder(c, dhikr ? CH_DHIKR : (fasting ? CH_FAST : (adhan ? CH_ADHAN : CH_IQAMA)));
        } else {
            b = new Notification.Builder(c);
            if (dhikr) b.setSound(Uri.parse("android.resource://" + c.getPackageName() + "/" + R.raw.dhikr_chime));
            else if (fasting) b.setSound(Settings.System.DEFAULT_NOTIFICATION_URI);
            else b.setSound(sound(c, adhan));
        }
        b.setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(title)
                .setContentText(text)
                .setAutoCancel(true)
                .setContentIntent(pi)
                .setCategory((fasting || dhikr) ? Notification.CATEGORY_REMINDER : Notification.CATEGORY_ALARM)
                .setPriority(Notification.PRIORITY_HIGH);
        if (dhikr && Build.VERSION.SDK_INT >= 16 && label != null) {
            b.setStyle(new Notification.BigTextStyle().bigText(label));
        }
        try {
            nm.notify((kind + "-" + System.currentTimeMillis() / 1000).hashCode(), b.build());
        } catch (Exception e) { }
    }
}
