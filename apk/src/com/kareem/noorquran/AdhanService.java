package com.kareem.noorquran;

import android.app.Notification;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.provider.Settings;

import java.io.File;

/* الصوت الحقيقي للأذان والإقامة والذكر.
   إشعار القناة العادية بيشغّل الصوت على مسار الإشعارات — وده بيبقى صامت لو الموبايل
   على صامت أو في وضع عدم الإزعاج أو مستواه واطي. هنا بنشغّل الملف على مسار المنبه
   (USAGE_ALARM) من خدمة في المقدمة، فالرنّة بتطلع بصوت المنبه وبتفضل شغالة
   والتطبيق في الخلفية. */
public class AdhanService extends Service {
    static final String ACTION_PLAY = "com.kareem.noorquran.PLAY";
    static final String ACTION_STOP = "com.kareem.noorquran.STOP";
    static final int NID = 9001;

    private MediaPlayer mp;
    private AudioManager am;

    static boolean start(Context c, String kind, String label, String key) {
        Intent i = new Intent(c, AdhanService.class);
        i.setAction(ACTION_PLAY);
        i.putExtra("kind", kind);
        i.putExtra("label", label);
        i.putExtra("dk", key);
        try {
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i);
            else c.startService(i);
            return true;
        } catch (Throwable t) {
            return false;
        }
    }

    @Override
    public IBinder onBind(Intent i) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent == null ? ACTION_PLAY : intent.getAction();
        if (ACTION_STOP.equals(action)) { stopAll(); return START_NOT_STICKY; }
        String kind = intent.getStringExtra("kind");
        String label = intent.getStringExtra("label");
        String key = intent.getStringExtra("dk");
        if (kind == null) kind = "adhan";
        try {
            Notification n = Notifications.build(this, kind, label, key, true, true);
            startForeground(NID, n);
        } catch (Throwable t) { }
        play(kind, key, label);
        return START_NOT_STICKY;
    }

    private void play(String kind, String key, String label) {
        try {
            if (mp != null) { try { mp.release(); } catch (Exception e) { } mp = null; }
            Uri src = null;
            if ("adhan".equals(kind) && "import".equals(key)) {
                File f = Notifications.importFile(this);
                if (f.exists() && f.length() > 2000) src = Uri.fromFile(f);
            }
            if (src == null) {
                int r = Notifications.soundRes(kind, key);
                if (r != 0) src = Uri.parse("android.resource://" + getPackageName() + "/" + r);
            }
            if (src == null) src = Settings.System.DEFAULT_NOTIFICATION_URI;
            mp = new MediaPlayer();
            mp.setAudioAttributes(new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build());
            try { mp.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK); } catch (Exception e) { }
            mp.setDataSource(this, src);
            mp.setOnCompletionListener(new MediaPlayer.OnCompletionListener() {
                public void onCompletion(MediaPlayer m) { stopAll(); }
            });
            mp.setOnErrorListener(new MediaPlayer.OnErrorListener() {
                public boolean onError(MediaPlayer m, int what, int extra) { stopAll(); return true; }
            });
            mp.prepare();
            am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            try {
                if (am != null) am.requestAudioFocus(null, AudioManager.STREAM_ALARM, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT);
            } catch (Exception e) { }
            mp.start();
        } catch (Throwable t) {
            /* لو الملف مش قادر يتشغّل: ننشر الإشعار بصوته بدل ما يبقى مفيش حاجة خالص */
            try { Notifications.post(this, kind, label, key, false); } catch (Throwable t2) { }
            stopAll();
        }
    }

    private void stopAll() {
        try { if (mp != null) { if (mp.isPlaying()) mp.stop(); mp.release(); } } catch (Exception e) { }
        mp = null;
        try {
            if (am != null) am.abandonAudioFocus(null);
        } catch (Exception e) { }
        am = null;
        try { if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE); else stopForeground(true); } catch (Exception e) { }
        stopSelf();
    }

    @Override
    public void onDestroy() {
        try { if (mp != null) { if (mp.isPlaying()) mp.stop(); mp.release(); } } catch (Exception e) { }
        mp = null;
        super.onDestroy();
    }
}
