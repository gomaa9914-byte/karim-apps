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

/* جدول التنبيهات: الصفحة بتحسب المواعيد (أذان، إقامة، صيام) وتبعتها هنا كنص JSON،
   وإحنا بنخزنها وبنضبط منبه لكل واحد. */
public class Reminders {
    static final String PREF = "noorquran_reminders";
    static final String KEY = "schedule";
    static final int MAX_ALARMS = 400;

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREF, Context.MODE_PRIVATE);
    }

    public static void save(Context c, String json) {
        prefs(c).edit().putString(KEY, json == null ? "[]" : json).apply();
    }

    public static String load(Context c) {
        return prefs(c).getString(KEY, "[]");
    }

    static List<JSONObject> events(Context c) {
        List<JSONObject> out = new ArrayList<JSONObject>();
        try {
            JSONArray a = new JSONArray(load(c));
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

    /* يضبط المنبهات لكل المواعيد الجاية، ويرجّع عدد اللي اتضبط */
    public static int armAll(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return 0;
        long now = System.currentTimeMillis();
        boolean exact = canExact(c);
        int n = 0;
        for (JSONObject o : events(c)) {
            long at = o.optLong("at", 0);
            if (at <= now + 2000) continue;
            if (n >= MAX_ALARMS) break;
            PendingIntent p = pending(c, o, true);
            try {
                boolean adhan = "adhan".equals(o.optString("kind"));
                if (exact && adhan) {
                    Intent show = new Intent(c, MainActivity.class);
                    PendingIntent showPi = PendingIntent.getActivity(c, 7, show,
                            piFlags(PendingIntent.FLAG_UPDATE_CURRENT));
                    am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, showPi), p);
                } else if (exact) {
                    if (Build.VERSION.SDK_INT >= 23) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
                    else am.setExact(AlarmManager.RTC_WAKEUP, at, p);
                } else {
                    /* من غير إذن المنبهات الدقيقة: أقرب تقدير ممكن، أندرويد ممكن يأخره */
                    if (Build.VERSION.SDK_INT >= 23) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
                    else am.set(AlarmManager.RTC_WAKEUP, at, p);
                }
                n++;
            } catch (SecurityException e) {
                try { am.set(AlarmManager.RTC_WAKEUP, at, p); n++; } catch (Exception e2) { }
            } catch (Exception e) { }
        }
        return n;
    }

    public static int count(Context c) {
        long now = System.currentTimeMillis();
        int n = 0;
        for (JSONObject o : events(c)) if (o.optLong("at", 0) > now) n++;
        return n;
    }
}
