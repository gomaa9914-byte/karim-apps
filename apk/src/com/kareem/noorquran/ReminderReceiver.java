package com.kareem.noorquran;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class ReminderReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        if (c == null || i == null) return;
        String kind = i.getStringExtra("kind");
        String label = i.getStringExtra("label");
        String dk = i.getStringExtra("dk");
        Notifications.post(c, kind == null ? "adhan" : kind, label, dk);
        /* نعيد ضبط الجدول: لو التطبيق مقفول، ده اللي بيخلي المنبه اللي بعده موجود */
        try { Reminders.armAll(c); } catch (Exception e) { }
    }
}
