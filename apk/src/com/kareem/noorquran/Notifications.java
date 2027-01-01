package com.kareem.noorquran;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.net.Uri;
import android.content.SharedPreferences;
import android.os.Build;
import android.provider.Settings;

import java.io.File;

/* قناة لكل صوت: الأذان له أكتر من تسجيل، والإقامة صوتها، ولكل ذكر صوته.
   أندرويد بيثبّت صوت القناة وقت إنشائها، فأي تغيير في ملف لازم يتغيّر معاه رقم النسخة في اسم القناة.

   من 1.23 الصوت نفسه بيتشغّل من AdhanService على مسار المنبه (USAGE_ALARM)،
   والقناة بتاعة الإشعار بقت صامتة (snd_v1). القنوات القديمة اللي بصوت فضلت
   عشان التجربة من جوه التطبيق وللاحتياط لو الخدمة ما اشتغلتش. */
public class Notifications {
    static final String CH_ADHAN_CC0 = "adhan_cc0_v1";
    static final String CH_ADHAN_FAKHRI = "adhan_fakhri_v1";
    static final String CH_ADHAN_VOICE = "adhan_voice_v1";
    static final String CH_ADHAN_BEAUTIFUL = "adhan_beautiful_v1";
    static final String SND_PREF = "noorquran_sound";
    static final String CH_IQAMA_VOICE = "iqama_voice_v2";
    static final String CH_FAST = "fasting_v1";
    static final String CH_DHIKR = "dhikr_v1";
    /* القناة الصامتة: الإشعار بيظهر منها، والصوت جاي من الخدمة */
    static final String CH_SND = "snd_v1";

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

    /* ملف الأذان اللي المستخدم جابه بنفسه */
    static File importFile(Context c) {
        File dir = c.getExternalFilesDir(null);
        if (dir == null) dir = c.getFilesDir();
        return new File(dir, "adhan_import.mp3");
    }
    static SharedPreferences sndPrefs(Context c) {
        return c.getSharedPreferences(SND_PREF, Context.MODE_PRIVATE);
    }
    static String importChannelId(Context c) {
        File f = importFile(c);
        String id = sndPrefs(c).getString("adhan_import_channel", "");
        if (id == null || id.length() == 0) return "";
        if (!f.exists() || f.length() < 2000) return "";
        return id;
    }
    /* لو المستخدم مسح الملف، نرجّع الأذان المرفق بدل ما يفضل صامت */
    public static boolean validateImport(Context c) {
        String id = sndPrefs(c).getString("adhan_import_channel", "");
        if (id == null || id.length() == 0) return false;
        File f = importFile(c);
        if (f.exists() && f.length() > 2000) return true;
        sndPrefs(c).edit().remove("adhan_import_channel").remove("adhan_import_name").apply();
        try {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.deleteNotificationChannel(id);
        } catch (Exception e) { }
        return false;
    }

    /* قناة جديدة لكل ملف يستورده المستخدم — أندرويد بيثبّت الصوت وقت الإنشاء */
    public static boolean setImportChannel(Context c, File f, String name) {
        if (f == null || !f.exists() || f.length() < 2000) return false;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        String old = sndPrefs(c).getString("adhan_import_channel", "");
        String id = "adhan_import_" + System.currentTimeMillis() + "_v1";
        if (Build.VERSION.SDK_INT >= 26 && nm != null) {
            try {
                if (old != null && old.length() > 0) nm.deleteNotificationChannel(old);
                NotificationChannel ch = new NotificationChannel(id, "أذان من ملفك", NotificationManager.IMPORTANCE_HIGH);
                ch.setDescription("الأذان اللي اخترته من ملفات الموبايل");
                AudioAttributes a = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build();
                ch.setSound(Uri.fromFile(f), a);
                ch.enableVibration(true);
                ch.setBypassDnd(false);
                nm.createNotificationChannel(ch);
            } catch (Exception e) { return false; }
        }
        sndPrefs(c).edit().putString("adhan_import_channel", id)
                .putString("adhan_import_name", name == null ? "" : name).apply();
        return true;
    }

    /* القناة اللي هيتنادى عليها التنبيه، حسب نوعه والصوت المختار */
    static String channelFor(Context c, String kind, String key) {
        if ("iqama".equals(kind)) return CH_IQAMA_VOICE;
        if ("fasting".equals(kind)) return CH_FAST;
        if ("dhikr".equals(kind)) return isDhikrKey(key) ? ("dhikr_" + key + "_v1") : CH_DHIKR;
        if ("fakhri".equals(key)) return CH_ADHAN_FAKHRI;
        if ("cc0".equals(key)) return CH_ADHAN_CC0;
        if ("beautiful".equals(key)) return CH_ADHAN_BEAUTIFUL;
        if ("import".equals(key)) {
            String id = importChannelId(c);
            if (id.length() > 0) return id;
            return CH_ADHAN_VOICE;
        }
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
        makeChannel(nm, CH_ADHAN_BEAUTIFUL, "أذان — أذان جميل (CC0)", "تسجيل أذان برخصة CC0 من ويكيميديا كومنز", res(c, R.raw.adhan_beautiful), speech);
        makeChannel(nm, CH_IQAMA_VOICE, "الإقامة", "الإقامة بصيغتها الكاملة", res(c, R.raw.iqama_voice), speech);
        makeChannel(nm, CH_FAST, "تذكير الصيام", "السحور والإمساك والإفطار وأيام الصيام", Settings.System.DEFAULT_NOTIFICATION_URI, sonif);
        makeChannel(nm, CH_DHIKR, "تنبيه الذكر — نغمة", "نغمة قصيرة لأي ذكر مالوش تسجيل", res(c, R.raw.dhikr_chime), sonif);
        String[] names = { "الصلاة على النبي", "الاستغفار", "سبحان الله وبحمده", "لا إله إلا الله وحده", "الباقيات الصالحات" };
        for (int i = 0; i < DHIKR_KEYS.length; i++) {
            makeChannel(nm, "dhikr_" + DHIKR_KEYS[i] + "_v1", "تنبيه الذكر — " + names[i],
                    "تنبيه صوتي بذكر " + names[i], res(c, dhikrRes(DHIKR_KEYS[i])), speech);
        }
        /* القناة اللي بيتنشر منها إشعار التنبيه، والصوت بيتشغّل من الخدمة على مسار المنبه */
        makeChannel(nm, CH_SND, "تنبيهات الصلاة — صوت كامل", "الأذان والإقامة والذكر بصوت المنبه", null, speech);
    }

    public static boolean allowed(Context c) {
        if (Build.VERSION.SDK_INT < 24) return true;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        return nm != null && nm.areNotificationsEnabled();
    }

    /* حالة قناة معينة كنص JSON — عشان شاشة الفحص تقول الحقيقة */
    public static String channelState(Context c, String kind, String key) {
        String id = channelFor(c, kind, key);
        int imp = -1;
        boolean snd = false;
        try {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null && Build.VERSION.SDK_INT >= 26) {
                NotificationChannel ch = nm.getNotificationChannel(id);
                if (ch != null) { imp = ch.getImportance(); snd = ch.getSound() != null; }
            } else if (nm != null) {
                imp = 3;
                snd = true;
            }
        } catch (Exception e) { }
        return "{\"id\":\"" + id + "\",\"imp\":" + imp + ",\"snd\":" + snd
                + ",\"blocked\":" + (imp == NotificationManager.IMPORTANCE_NONE) + "}";
    }

    public static Notification build(Context c, String kind, String label, String key, boolean quiet, boolean withStop) {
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
            b = new Notification.Builder(c, quiet ? CH_SND : channelFor(c, k, key));
        } else {
            b = new Notification.Builder(c);
            if (!quiet) {
                int sr = soundRes(k, key);
                if ("adhan".equals(k) && "import".equals(key) && importFile(c).exists()) b.setSound(Uri.fromFile(importFile(c)));
                else if (sr != 0) b.setSound(res(c, sr));
                else b.setSound(Settings.System.DEFAULT_NOTIFICATION_URI);
            }
        }
        b.setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(titleFor(k, label))
                .setContentText(text)
                .setAutoCancel(!withStop)
                .setOngoing(withStop)
                .setContentIntent(pi)
                .setCategory((fasting || dhikr) ? Notification.CATEGORY_REMINDER : Notification.CATEGORY_ALARM)
                .setPriority(Notification.PRIORITY_HIGH);
        if (dhikr && label != null) {
            b.setStyle(new Notification.BigTextStyle().bigText(label));
        }
        if (withStop) {
            Intent st = new Intent(c, AdhanService.class);
            st.setAction(AdhanService.ACTION_STOP);
            PendingIntent sp = PendingIntent.getService(c, 9921, st,
                    Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
                            : PendingIntent.FLAG_UPDATE_CURRENT);
            b.addAction(R.mipmap.ic_launcher, "إيقاف الصوت", sp);
        }
        return b.build();
    }

    public static void post(Context c, String kind, String label) { post(c, kind, label, null, false); }

    public static void post(Context c, String kind, String label, String key) { post(c, kind, label, key, false); }

    public static void post(Context c, String kind, String label, String key, boolean quiet) {
        channels(c);
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        String k = kind == null ? "adhan" : kind;
        try {
            nm.notify((k + "-" + System.currentTimeMillis() / 1000).hashCode(), build(c, k, label, key, quiet, false));
        } catch (Exception e) { }
    }
}
