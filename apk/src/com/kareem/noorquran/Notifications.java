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

/* قناة لكل صوت: الأذان له أكتر من تسجيل، والإقامة صوتها، ولكل ذكر صوته.
   أندرويد بيثبّت صوت القناة وقت إنشائها، فأي تغيير في ملف لازم يتغيّر معاه رقم النسخة في اسم القناة. */
public class Notifications {
    static final String CH_ADHAN_CC0 = "adhan_cc0_v1";
    static final String CH_ADHAN_FAKHRI = "adhan_fakhri_v1";
    static final String CH_ADHAN_VOICE = "adhan_voice_v1";
    static final String CH_IQAMA_VOICE = "iqama_voice_v2";
    static final String CH_FAST = "fasting_v1";
    static final String CH_DHIKR = "dhikr_v1";

    static final String[] DHIKR_KEYS = { "salah", "istighfar", "subhan", "tahlil", "baqiyat" };

    static boolean isDhikrKey(String dk) {
        if (dk == null) return false;
        for (int i = 0; i < DHIKR_KEYS.length; i++) if (DHIKR_KEYS[i].equals(dk)) return true;
        return false;
    }

    static int dhikrRes(String dk) {
        if ("salah".equals(dk)) return R.raw.dhikr_salah;
        if ("istighfar".equals(dk)) return R.raw.dhikr_istighfar;
        if ("subhan".equals(dk)) return R.raw.dhikr_subhan;
        if ("tahlil".equals(dk)) return R.raw.dhikr_tahlil;
        if ("baqiyat".equals(dk)) return R.raw.dhikr_baqiyat;
        return R.raw.dhikr_chime;
    }

    static int adhanRes(String sk) {
        if ("cc0".equals(sk)) return R.raw.adhan;
        if ("fakhri".equals(sk)) return R.raw.adhan_fakhri;
        return R.raw.adhan_voice;
    }

    /* القناة اللي هيتنادى عليها التنبيه، حسب نوعه والصوت المختار */
    static String channelFor(String kind, String key) {
        if ("iqama".equals(kind)) return CH_IQAMA_VOICE;
        if ("fasting".equals(kind)) return CH_FAST;
        if ("dhikr".equals(kind)) return isDhikrKey(key) ? ("dhikr_" + key + "_v1") : CH_DHIKR;
        if ("fakhri".equals(key)) return CH_ADHAN_FAKHRI;
        if ("cc0".equals(key)) return CH_ADHAN_CC0;
        return CH_ADHAN_VOICE;
    }

    static int soundRes(String kind, String key) {
        if ("iqama".equals(kind)) return R.raw.iqama_voice;
        if ("fasting".equals(kind)) return 0;
        if ("dhikr".equals(kind)) return dhikrRes(key);
        return adhanRes(key);
    }

    static String titleFor(String kind, String label) {
        if ("dhikr".equals(kind)) return "ذكر";
        if ("fasting".equals(kind)) return (label == null || label.length() == 0) ? "تذكير صيام" : label;
        if ("iqama".equals(kind)) return "الإقامة — " + (label == null ? "" : label);
        return "وقت صلاة " + (label == null ? "" : label);
    }

    static void makeChannel(NotificationManager nm, String id, String name, String desc, Uri sound, int usage) {
        if (nm.getNotificationChannel(id) != null) return;
        NotificationChannel ch = new NotificationChannel(id, name, NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription(desc);
        if (sound != null) {
            AudioAttributes a = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                    .setContentType(usage).build();
            ch.setSound(sound, a);
        }
        ch.enableVibration(true);
        ch.setBypassDnd(false);
        nm.createNotificationChannel(ch);
    }

    static Uri res(Context c, int id) {
        return Uri.parse("android.resource://" + c.getPackageName() + "/" + id);
    }

    public static void channels(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        int speech = AudioAttributes.CONTENT_TYPE_SPEECH;
        int sonif = AudioAttributes.CONTENT_TYPE_SONIFICATION;
        makeChannel(nm, CH_ADHAN_CC0, "أذان — عاقب عزيز (CC0)", "صوت الأذان المرفق مع التطبيق", res(c, R.raw.adhan), speech);
        makeChannel(nm, CH_ADHAN_FAKHRI, "أذان — صباح فخري", "أذان صباح فخري، ملكية عامة", res(c, R.raw.adhan_fakhri), speech);
        makeChannel(nm, CH_ADHAN_VOICE, "أذان — صوت واحد مع الإقامة", "أذان وإقامة بصوت واحد", res(c, R.raw.adhan_voice), speech);
        makeChannel(nm, CH_IQAMA_VOICE, "الإقامة", "الإقامة بصيغتها الكاملة", res(c, R.raw.iqama_voice), speech);
        makeChannel(nm, CH_FAST, "تذكير الصيام", "السحور والإمساك والإفطار وأيام الصيام", Settings.System.DEFAULT_NOTIFICATION_URI, sonif);
        makeChannel(nm, CH_DHIKR, "تنبيه الذكر — نغمة", "نغمة قصيرة لأي ذكر مالوش تسجيل", res(c, R.raw.dhikr_chime), sonif);
        String[] names = { "الصلاة على النبي", "الاستغفار", "سبحان الله وبحمده", "لا إله إلا الله وحده", "الباقيات الصالحات" };
        for (int i = 0; i < DHIKR_KEYS.length; i++) {
            makeChannel(nm, "dhikr_" + DHIKR_KEYS[i] + "_v1", "تنبيه الذكر — " + names[i],
                    "تنبيه صوتي بذكر " + names[i], res(c, dhikrRes(DHIKR_KEYS[i])), speech);
        }
    }

    public static boolean allowed(Context c) {
        if (Build.VERSION.SDK_INT < 24) return true;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        return nm != null && nm.areNotificationsEnabled();
    }

    public static void post(Context c, String kind, String label) { post(c, kind, label, null); }

    public static void post(Context c, String kind, String label, String key) {
        channels(c);
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        String k = kind == null ? "adhan" : kind;
        boolean dhikr = "dhikr".equals(k);
        boolean fasting = "fasting".equals(k);
        String text = dhikr ? (label == null ? "اذكر الله" : label)
                : (fasting ? "تذكير من نور القرآن"
                : ("iqama".equals(k) ? "حان وقت الإقامة" : "حان الآن وقت الصلاة"));
        Intent open = new Intent(c, MainActivity.class);
        PendingIntent pi = PendingIntent.getActivity(c, 3, open,
                Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
                        : PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            b = new Notification.Builder(c, channelFor(k, key));
        } else {
            b = new Notification.Builder(c);
            int sr = soundRes(k, key);
            if (sr != 0) b.setSound(res(c, sr));
            else b.setSound(Settings.System.DEFAULT_NOTIFICATION_URI);
        }
        b.setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(titleFor(k, label))
                .setContentText(text)
                .setAutoCancel(true)
                .setContentIntent(pi)
                .setCategory((fasting || dhikr) ? Notification.CATEGORY_REMINDER : Notification.CATEGORY_ALARM)
                .setPriority(Notification.PRIORITY_HIGH);
        if (dhikr && label != null) {
            b.setStyle(new Notification.BigTextStyle().bigText(label));
        }
        try {
            nm.notify((k + "-" + System.currentTimeMillis() / 1000).hashCode(), b.build());
        } catch (Exception e) { }
    }
}
