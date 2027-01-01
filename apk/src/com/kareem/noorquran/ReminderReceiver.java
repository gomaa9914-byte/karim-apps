package com.kareem.noorquran;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class ReminderReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        if (c == null || i == null) return;
        String action = i.getAction();
        if (Reminders.ACTION_HEARTBEAT.equals(action)) {
            /* صيانة: نعيد ضبط الجدول، ولو خلص ننبّه المستخدم يفتح التطبيق يجدده */
            int n = 0;
            long last = 0;
            try { n = Reminders.armAll(c); } catch (Exception e) { }
            try { last = Reminders.lastAt(c); } catch (Exception e) { }
            /* لو الجدول لسه مكفي أقل من ٣ أيام، نطلب منه يفتح التطبيق يجدده */
            boolean low = (n < 4) || (last > 0 && last - System.currentTimeMillis() < 3L * 86400000L);
            if (low) {
                try { Notifications.post(c, "fasting", "افتح نور القرآن مرة عشان جدول التنبيهات يتجدد", null, false); } catch (Exception e) { }
            }
            return;
        }
        String kind = i.getStringExtra("kind");
        String label = i.getStringExtra("label");
        String dk = i.getStringExtra("dk");
        if (kind == null) kind = "adhan";
        boolean test = i.getBooleanExtra("test", false);
        /* الصوت من الخدمة على مسار المنبه؛ ولو مش قادرة تقوم، الإشعار بصوته زي الأول */
        boolean started = false;
        try { started = AdhanService.start(c, kind, label, dk); } catch (Throwable t) { started = false; }
        if (!started) {
            try { Notifications.post(c, kind, label, dk, false); } catch (Exception e) { }
        }
        try { Reminders.markFired(c, kind, label); } catch (Exception e) { }
        if (!test) {
            /* نعيد ضبط الجدول: لو التطبيق مقفول، ده اللي بيخلي المنبه اللي بعده موجود */
            try { Reminders.armAll(c); } catch (Exception e) { }
        }
    }
}
