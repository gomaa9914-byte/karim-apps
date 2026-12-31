package com.kareem.noorquran;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/* جدول التنبيهات: الصفحة بتحسب المواعيد (أذان، إقامة، صيام، ذكر) وتبعتها هنا،
   وإحنا بنخزنها وبنضبط منبه لكل واحد. */
public class Reminders {
    static final String PREF = "noorquran_reminders";
    static final String KEY = "schedule";
    static final int MAX_ALARMS = 400;
    static final int REQ_HEARTBEAT = 9911;
    static final int REQ_TEST = 99123;
    static final String ACTION_HEARTBEAT = "com.kareem.noorquran.HEARTBEAT";
    static final String ACTION_TEST = "com.kareem.noorquran.TEST";

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREF, Context.MODE_PRIVATE);
    }

    /* الصفحة بتبعت {"events":[...]} — وبنقبل الشكلين عشان أي قديم متخزن ما يضيعش.
       (ده كان سبب إن المنبهات ما كانتش بتتضبط خالص: كنا بنقرا النص كـ JSONArray
       والقيمة متخزنة كـ JSONObject، فالقراءة كانت بترمي استثناء وترجع فاضي.) */
    static String normalize(String json) {
        if (json == null) return "[]";
        String s = json.trim();
        if (s.length() == 0) return "[]";
        try {
            if (s.charAt(0) == '{') {
                JSONObject o = new JSONObject(s);
                JSONArray a = o.optJSONArray("events");
                return a == null ? "[]" : a.toString();
            }
            JSONArray a = new JSONArray(s);
            return a.toString();
        } catch (Exception e) {
            return "[]";
        }
    }

    public static void save(Context c, String json) {
        prefs(c).edit().putString(KEY, normalize(json)).apply();
    }

    public static String load(Context c) {
        return prefs(c).getString(KEY, "[]");
    }

    static List<JSONObject> events(Context c) {
        List<JSONObject> out = new ArrayList<JSONObject>();
        try {
            JSONArray a = new JSONArray(normalize(load(c)));
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.optJSONObject(i);
                if (o != null) out.add(o);
            }
        } catch (Exception e) { }
        return out;
    }

    static int piFlags(int extra) {
        int f = extra;
        if (Build.VERSION.SDK_INT >= 23) f |= PendingIntent.FLAG_IMMUTABLE;
        return f;
    }

    static PendingIntent pending(Context c, JSONObject o, boolean create) {
        Intent i = new Intent(c, ReminderReceiver.class);
        i.setAction("com.kareem.noorquran.REMINDER." + o.optString("id", "x"));
        i.putExtra("kind", o.optString("kind", "adhan"));
        i.putExtra("label", o.optString("label", ""));
        i.putExtra("dk", o.optString("dk", ""));
        i.putExtra("at", o.optLong("at", 0));
        int flags = create ? piFlags(PendingIntent.FLAG_UPDATE_CURRENT) : piFlags(PendingIntent.FLAG_NO_CREATE);
        return PendingIntent.getBroadcast(c, o.optString("id", "x").hashCode(), i, flags);
    }

    public static void cancelAll(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        for (JSONObject o : events(c)) {
            PendingIntent p = pending(c, o, false);
            if (p != null) { am.cancel(p); p.cancel(); }
        }
    }

    public static boolean canExact(Context c) {
        if (Build.VERSION.SDK_INT < 31) return true;
        try {
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            return am != null && am.canScheduleExactAlarms();
        } catch (Exception e) { return false; }
    }

    /* منبه الأذان والإقامة: setAlarmClock هو أقوى نوع في أندرويد — بيعدّي وضع النوم
       (Doze) وتوفير البطارية، وبيبان في شريط الحالة كمنبه. الباقي exact عادي. */
    static boolean armOne(Context c, AlarmManager am, PendingIntent p, long at, boolean clock) {
        try {
            if (clock && canExact(c)) {
                Intent show = new Intent(c, MainActivity.class);
                PendingIntent showPi = PendingIntent.getActivity(c, 7, show,
                        piFlags(PendingIntent.FLAG_UPDATE_CURRENT));
                am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, showPi), p);
                return true;
            }
            if (canExact(c)) {
                if (Build.VERSION.SDK_INT >= 23) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
                else am.setExact(AlarmManager.RTC_WAKEUP, at, p);
                return true;
            }
            /* من غير إذن المنبهات الدقيقة: أندرويد ممكن يأخرها. بنقولها للمستخدم في الفحص. */
            if (Build.VERSION.SDK_INT >= 23) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
            else am.set(AlarmManager.RTC_WAKEUP, at, p);
            return true;
        } catch (SecurityException e) {
            try { am.set(AlarmManager.RTC_WAKEUP, at, p); return true; } catch (Exception e2) { return false; }
        } catch (Exception e) { return false; }
    }

    /* يضبط المنبهات لكل المواعيد الجاية، ويرجّع عدد اللي اتضبط */
    public static int armAll(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return 0;
        long now = System.currentTimeMillis();
        int n = 0;
        for (JSONObject o : events(c)) {
            long at = o.optLong("at", 0);
            if (at <= now + 2000) continue;
            if (n >= MAX_ALARMS) break;
            String kind = o.optString("kind", "adhan");
            boolean clock = "adhan".equals(kind) || "iqama".equals(kind);
            PendingIntent p = pending(c, o, true);
            if (armOne(c, am, p, at, clock)) n++;
        }
        armHeartbeat(c);
        return n;
    }

    /* منبه صيانة كل ٣٦ ساعة: بيعيد ضبط الجدول حتى لو التطبيق ما اتفتحش،
       ولو الجدول خلص (عدّى ١٤ يوم) بينبّه المستخدم يفتح التطبيق يجدده. */
    public static void armHeartbeat(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Intent i = new Intent(c, ReminderReceiver.class);
        i.setAction(ACTION_HEARTBEAT);
        i.putExtra("kind", "heartbeat");
        PendingIntent p = PendingIntent.getBroadcast(c, REQ_HEARTBEAT, i, piFlags(PendingIntent.FLAG_UPDATE_CURRENT));
        long at = System.currentTimeMillis() + 36L * 3600L * 1000L;
        armOne(c, am, p, at, false);
    }

    /* تجربة منبه حقيقي بعد ثواني — نفس مسار المنبه بتاع الصلاة بالظبط */
    public static long armTest(Context c, String kind, String label, String dk, int secs) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return 0;
        Intent i = new Intent(c, ReminderReceiver.class);
        i.setAction(ACTION_TEST);
        i.putExtra("kind", kind == null ? "adhan" : kind);
        i.putExtra("label", label == null ? "تجربة" : label);
        i.putExtra("dk", dk == null ? "" : dk);
        i.putExtra("test", true);
        PendingIntent p = PendingIntent.getBroadcast(c, REQ_TEST, i, piFlags(PendingIntent.FLAG_UPDATE_CURRENT));
        long at = System.currentTimeMillis() + Math.max(3, secs) * 1000L;
        if (!armOne(c, am, p, at, false)) return 0;
        return at;
    }

    public static int count(Context c) {
        long now = System.currentTimeMillis();
        int n = 0;
        for (JSONObject o : events(c)) if (o.optLong("at", 0) > now) n++;
        return n;
    }


    static String esc(String v) {
        if (v == null) return "";
        return v.replace("\\", " ").replace("\"", " ").replace("\n", " ").replace("\r", " ");
    }

    /* آخر تنبيه رنّ فعلاً — إثبات إن السلسلة شغالة والتطبيق مقفول */
    public static void markFired(Context c, String kind, String label) {
        try {
            prefs(c).edit()
                    .putLong("lastFired", System.currentTimeMillis())
                    .putString("lastFiredKind", kind == null ? "" : kind)
                    .putString("lastFiredLabel", label == null ? "" : label)
                    .apply();
        } catch (Exception e) { }
    }

    public static long lastFired(Context c) {
        try { return prefs(c).getLong("lastFired", 0); } catch (Exception e) { return 0; }
    }

    public static String lastFiredLabel(Context c) {
        try { return prefs(c).getString("lastFiredLabel", ""); } catch (Exception e) { return ""; }
    }

    /* آخر موعد في الجدول — بيقول لنا الجدول لسه مكفي كام يوم */
    public static long lastAt(Context c) {
        long now = System.currentTimeMillis(), m = 0;
        for (JSONObject o : events(c)) {
            long at = o.optLong("at", 0);
            if (at > now && at > m) m = at;
        }
        return m;
    }

    /* عدّاد لكل نوع على حدة: عشان شاشة الفحص تقول الأذان متظبط كام والذكر كام */
    public static String stats(Context c) {
        long now = System.currentTimeMillis();
        int a = 0, i = 0, f = 0, d = 0;
        long na = 0, nd = 0, nf = 0;
        String la = "", ld = "", lf = "";
        for (JSONObject o : events(c)) {
            long at = o.optLong("at", 0);
            if (at <= now) continue;
            String k = o.optString("kind", "adhan");
            if ("adhan".equals(k)) {
                a++;
                if (na == 0 || at < na) { na = at; la = o.optString("label", ""); }
            } else if ("iqama".equals(k)) {
                i++;
            } else if ("fasting".equals(k)) {
                f++;
                if (nf == 0 || at < nf) { nf = at; lf = o.optString("label", ""); }
            } else if ("dhikr".equals(k)) {
                d++;
                if (nd == 0 || at < nd) { nd = at; ld = o.optString("label", ""); }
            }
        }
        return "{\"adhan\":" + a + ",\"iqama\":" + i + ",\"fasting\":" + f + ",\"dhikr\":" + d
                + ",\"nextAdhan\":" + na + ",\"nextDhikr\":" + nd + ",\"nextFasting\":" + nf
                + ",\"labelAdhan\":\"" + esc(la) + "\",\"labelDhikr\":\"" + esc(ld) + "\",\"labelFasting\":\"" + esc(lf) + "\"}";
    }

    /* أقرب منبه جاي — عشان المستخدم يشوف بعينه إمتى المفروض يسمع */
    public static JSONObject next(Context c) {
        long now = System.currentTimeMillis();
        JSONObject best = null;
        long bat = Long.MAX_VALUE;
        for (JSONObject o : events(c)) {
            long at = o.optLong("at", 0);
            if (at > now && at < bat) { bat = at; best = o; }
        }
        return best;
    }
}
