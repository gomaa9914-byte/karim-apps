package com.kareem.noorquran;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/* بعد إعادة التشغيل أو تغيير الساعة/المنطقة: المنبهات بتتمسح، فبنعيد ضبطها */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        if (c == null) return;
        try { Reminders.armAll(c); } catch (Exception e) { }
        /* لو المستخدم مشغّل خدمة الخلفية، نرجّعها مع التشغيل */
        try { if (KeepAliveService.enabled(c)) KeepAliveService.start(c); } catch (Throwable t) { }
    }
}
