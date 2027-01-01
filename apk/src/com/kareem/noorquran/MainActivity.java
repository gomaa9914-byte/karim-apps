package com.kareem.noorquran;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.PowerManager;
import android.provider.Settings;
import org.json.JSONArray;
import org.json.JSONObject;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebChromeClient;
import android.view.KeyEvent;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.Map;

public class MainActivity extends Activity {
    static final String HOST = "app.local";
    static final String BASE = "https://gomaa9914-byte.github.io/karim-apps/";
    static final String ENTRY = "apps/quran/index.html";
    static final String[] FILES = {
        "apps/quran/index.html", "apps/quran/app.js", "apps/quran/names.js", "apps/quran/data.js",
        "apps/quran/prayer.js", "apps/quran/reciters.js", "apps/quran/tafsir.js",
        "apps/quran/mushaf-lines.js", "apps/quran/mushaf-page.js", "apps/quran/mushaf-ui.js", "apps/quran/mushaf.css",
        "apps/quran/quran-data.js", "apps/quran/adhkar.js", "apps/quran/duas.js",
        "apps/quran/extras.js", "apps/quran/listen-follow.js", "apps/quran/icons.js",
        "apps/quran/fonts/UthmanicHafs.woff2",
        "assets/css/app.css", "assets/css/shell.css",
        "assets/js/icons.js", "assets/js/shell.js"
    };

    private WebView web;
    private File root;          // current webroot (assets fallback)
    private File filesDirWeb;   // updated copy in app storage

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        filesDirWeb = new File(getFilesDir(), "web");
        try { Notifications.channels(this); } catch (Exception e) { }
        try { Notifications.validateImport(this); } catch (Exception e) { }
        try { if (KeepAliveService.enabled(this)) KeepAliveService.start(this); } catch (Throwable t) { }
        root = filesDirWeb;

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                if (req == null || req.getUrl() == null) return null;
                if (!HOST.equals(req.getUrl().getHost())) return null;
                String path = req.getUrl().getPath();
                if (path == null || path.equals("/")) path = "/" + ENTRY;
                if (path.startsWith("/")) path = path.substring(1);
                /* معاينة الأصوات جوه التطبيق: بتتقدم من res/raw عشان الـWebView يقدر يشغّلها */
                if (path.startsWith("apps/quran/sounds/")) {
                    WebResourceResponse sr = sound(path.substring("apps/quran/sounds/".length()));
                    if (sr != null) return sr;
                }
                return serve(path);
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            /* الميكروفون: من غير المعالج ده الـ WebView بيرفض أي طلب صوت */
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(new Runnable() {
                    public void run() {
                        try {
                            boolean audio = false;
                            if (request != null && request.getResources() != null) {
                                for (String r : request.getResources()) {
                                    if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) { audio = true; break; }
                                }
                            }
                            if (audio && micGranted()) request.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE });
                            else request.deny();
                        } catch (Exception e) { }
                    }
                });
            }
        });
        web.addJavascriptInterface(new ChromeBridge(), "NoorApp");
        web.loadUrl("https://" + HOST + "/" + ENTRY);
        setContentView(web);

        new Thread(new Runnable() { public void run() { checkForUpdate(); } }).start();
    }

    /* سبب آخر خروج للعملية: هل المستخدم عمل إيقاف قسري؟ */
    private String exitReason() {
        try {
            if (Build.VERSION.SDK_INT < 30) return "";
            android.app.ActivityManager am = (android.app.ActivityManager) getSystemService(ACTIVITY_SERVICE);
            if (am == null) return "";
            java.util.List<android.app.ApplicationExitInfo> l =
                    am.getHistoricalProcessExitReasons(getPackageName(), 0, 1);
            if (l == null || l.isEmpty()) return "";
            int r = l.get(0).getReason();
            if (r == android.app.ApplicationExitInfo.REASON_USER_REQUESTED) return "user";
            if (r == android.app.ApplicationExitInfo.REASON_ANR) return "anr";
            if (r == android.app.ApplicationExitInfo.REASON_CRASH
                    || r == android.app.ApplicationExitInfo.REASON_CRASH_NATIVE) return "crash";
            return "";
        } catch (Throwable t) { return ""; }
    }

    /* الأصوات للـWebView: اسم الملف في apps/quran/sounds/ -> res/raw */
    private WebResourceResponse sound(String name) {
        try {
            int id = 0;
            if ("adhan.mp3".equals(name)) id = R.raw.adhan;
            else if ("adhan_fakhri.mp3".equals(name)) id = R.raw.adhan_fakhri;
            else if ("adhan_beautiful.mp3".equals(name)) id = R.raw.adhan_beautiful;
            else if ("adhan_voice.mp3".equals(name)) id = R.raw.adhan_voice;
            else if ("iqama.mp3".equals(name)) id = R.raw.iqama_voice;
            else if ("dhikr_salah.mp3".equals(name)) id = R.raw.dhikr_salah;
            else if ("dhikr_istighfar.mp3".equals(name)) id = R.raw.dhikr_istighfar;
            else if ("dhikr_subhan.mp3".equals(name)) id = R.raw.dhikr_subhan;
            else if ("dhikr_tahlil.mp3".equals(name)) id = R.raw.dhikr_tahlil;
            else if ("dhikr_baqiyat.mp3".equals(name)) id = R.raw.dhikr_baqiyat;
            else if ("dhikr_chime.mp3".equals(name)) id = R.raw.dhikr_chime;
            else if ("import.mp3".equals(name)) {
                File f = Notifications.importFile(this);
                if (!f.exists() || f.length() < 2000) return null;
                WebResourceResponse r = new WebResourceResponse("audio/mpeg", null, new FileInputStream(f));
                Map<String, String> h = new HashMap<String, String>();
                h.put("Content-Type", "audio/mpeg");
                h.put("Content-Length", String.valueOf(f.length()));
                h.put("Accept-Ranges", "none");
                r.setResponseHeaders(h);
                return r;
            }
            if (id == 0) return null;
            WebResourceResponse resp = new WebResourceResponse("audio/mpeg", null, getResources().openRawResource(id));
            Map<String, String> h2 = new HashMap<String, String>();
            h2.put("Content-Type", "audio/mpeg");
            h2.put("Accept-Ranges", "none");
            resp.setResponseHeaders(h2);
            return resp;
        } catch (Exception e) { return null; }
    }

    /* جسر الصفحة: فتح كروم، وإذن الميكروفون */
    public class ChromeBridge {
        @JavascriptInterface
        public void openInChrome(final String url) {
            runOnUiThread(new Runnable() { public void run() { openExternal(url); } });
        }

        /* بيتسأل قبل ما التسجيل يبدأ، بشكل متزامن عشان لمسة الزرار تفضل موجودة */
        @JavascriptInterface
        public boolean hasMic() {
            return micGranted();
        }

        /* بيطلب إذن النظام، وبعدها بينده window.NOOR_MIC_RESULT(true/false) */
        @JavascriptInterface
        public void askMic() {
            runOnUiThread(new Runnable() {
                public void run() {
                    if (micGranted()) { micResult(true, true); return; }
                    if (Build.VERSION.SDK_INT < 23) { micResult(true, true); return; }
                    try {
                        requestPermissions(new String[] { android.Manifest.permission.RECORD_AUDIO }, REQ_MIC);
                    } catch (Exception e) { micResult(false, false); }
                }
            });
        }

        @JavascriptInterface
        public void openAppSettings() {
            runOnUiThread(new Runnable() { public void run() { MainActivity.this.openAppSettings(); } });
        }

        /* ---------- تنبيهات الصلاة ---------- */

        /* بياخد جدول المواعيد من الصفحة ويضبط المنبهات، ويرجّع عددها */
        @JavascriptInterface
        public int setReminders(String json) {
            try {
                Reminders.cancelAll(MainActivity.this);
                Reminders.save(MainActivity.this, json);
                return Reminders.armAll(MainActivity.this);
            } catch (Exception e) { return 0; }
        }

        @JavascriptInterface
        public void clearReminders() {
            try { Reminders.cancelAll(MainActivity.this); Reminders.save(MainActivity.this, "[]"); } catch (Exception e) { }
        }

        /* حالة الأذونات اللي التنبيهات محتاجاها */
        @JavascriptInterface
        public String reminderStatus() {
            boolean notif = Notifications.allowed(MainActivity.this);
            boolean exact = Reminders.canExact(MainActivity.this);
            boolean batt = true;
            try {
                PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
                batt = pm != null && pm.isIgnoringBatteryOptimizations(getPackageName());
            } catch (Exception e) { }
            int armed = Reminders.count(MainActivity.this);
            boolean canAskNotif = Build.VERSION.SDK_INT < 33 || checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED;
            return "{\"notif\":" + notif + ",\"exact\":" + exact + ",\"battery\":" + batt
                    + ",\"armed\":" + armed + ",\"canAskNotif\":" + canAskNotif
                    + ",\"sdk\":" + Build.VERSION.SDK_INT + "}";
        }

        @JavascriptInterface
        public void askNotifications() {
            runOnUiThread(new Runnable() {
                public void run() {
                    if (Build.VERSION.SDK_INT >= 33) {
                        try {
                            requestPermissions(new String[] { "android.permission.POST_NOTIFICATIONS" }, REQ_NOTIF);
                            return;
                        } catch (Exception e) { }
                    }
                    openNotificationSettings();
                }
            });
        }

        @JavascriptInterface
        public void openExactAlarmSettings() {
            runOnUiThread(new Runnable() {
                public void run() {
                    try {
                        Intent i = new Intent();
                        if (Build.VERSION.SDK_INT >= 31) {
                            i.setAction(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM);
                            i.setData(Uri.parse("package:" + getPackageName()));
                        } else {
                            i.setAction(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                            i.setData(Uri.parse("package:" + getPackageName()));
                        }
                        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(i);
                    } catch (Exception e) { openAppSettings(); }
                }
            });
        }

        @JavascriptInterface
        public void openBatterySettings() {
            runOnUiThread(new Runnable() {
                public void run() {
                    try {
                        Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                        i.setData(Uri.parse("package:" + getPackageName()));
                        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(i);
                    } catch (Exception e) {
                        try {
                            Intent g = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
                            g.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                            startActivity(g);
                        } catch (Exception e2) { }
                    }
                }
            });
        }


        /* ---------- الفحص: الحالة الحقيقية على الموبايل ---------- */
        @JavascriptInterface
        public String diag() {
            try {
                org.json.JSONObject o = new org.json.JSONObject();
                o.put("sdk", Build.VERSION.SDK_INT);
                o.put("rel", Build.VERSION.RELEASE == null ? "" : Build.VERSION.RELEASE);
                o.put("dev", (Build.MANUFACTURER == null ? "" : Build.MANUFACTURER) + " " + (Build.MODEL == null ? "" : Build.MODEL));
                o.put("notif", Notifications.allowed(MainActivity.this));
                o.put("exact", Reminders.canExact(MainActivity.this));
                boolean batt = true;
                try {
                    PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
                    batt = pm != null && pm.isIgnoringBatteryOptimizations(getPackageName());
                } catch (Exception e) { }
                o.put("battery", batt);
                o.put("armed", Reminders.count(MainActivity.this));
                JSONObject nx = Reminders.next(MainActivity.this);
                if (nx != null) {
                    o.put("nextAt", nx.optLong("at", 0));
                    o.put("nextLabel", nx.optString("label", ""));
                    o.put("nextKind", nx.optString("kind", ""));
                }
                o.put("stats", new org.json.JSONObject(Reminders.stats(MainActivity.this)));
                o.put("keep", KeepAliveService.enabled(MainActivity.this));
                o.put("lastFired", Reminders.lastFired(MainActivity.this));
                o.put("lastFiredLabel", Reminders.lastFiredLabel(MainActivity.this));
                o.put("exit", exitReason());
                o.put("ver", versionName());
                return o.toString();
            } catch (Exception e) { return "{}"; }
        }

        /* حالة قناة الإشعار نفسها: مفتوحة؟ صوتها موجود؟ */
        @JavascriptInterface
        public String chanState(String kind, String key) {
            try { return Notifications.channelState(MainActivity.this, kind, key); } catch (Exception e) { return "{}"; }
        }

        /* منبه تجربة حقيقي بعد ثواني — نفس مسار منبه الصلاة */
        @JavascriptInterface
        public long testAlarm(String kind, String key, int secs) {
            try { return Reminders.armTest(MainActivity.this, kind, "تجربة", key, secs); } catch (Exception e) { return 0; }
        }

        /* شاشة قناة الإشعار نفسها في إعدادات النظام */
        @JavascriptInterface
        public void openChannel(final String kind, final String key) {
            runOnUiThread(new Runnable() {
                public void run() {
                    try {
                        if (Build.VERSION.SDK_INT >= 26) {
                            Intent i = new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS);
                            i.putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
                            i.putExtra(Settings.EXTRA_CHANNEL_ID, Notifications.channelFor(MainActivity.this, kind, key));
                            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                            startActivity(i);
                            return;
                        }
                    } catch (Exception e) { }
                    openNotificationSettings();
                }
            });
        }

        /* التشغيل التلقائي — شاشة ريل مي/أوبو الخاصة، ولو مش موجودة صفحة التطبيق */
        @JavascriptInterface
        public void openAutoStart() {
            runOnUiThread(new Runnable() {
                public void run() {
                    String[][] list = {
                        { "com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity" },
                        { "com.coloros.safecenter", "com.coloros.safecenter.startupapp.StartupAppListActivity" },
                        { "com.oppo.safe", "com.oppo.safe.permission.startup.StartupAppListActivity" },
                        { "com.coloros.oppoguardelf", "com.coloros.oppoguardelf.powerclean.PowerUsageModelActivity" },
                        { "com.oplus.battery", "com.oplus.powermanager.fuelgaue.PowerUsageModelActivity" }
                    };
                    for (int k = 0; k < list.length; k++) {
                        try {
                            Intent i = new Intent();
                            i.setComponent(new android.content.ComponentName(list[k][0], list[k][1]));
                            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                            startActivity(i);
                            return;
                        } catch (Exception e) { }
                    }
                    openAppSettings();
                }
            });
        }

        /* خدمة الخلفية الاختيارية */
        @JavascriptInterface
        public boolean keepAlive() {
            return KeepAliveService.enabled(MainActivity.this);
        }

        @JavascriptInterface
        public void setKeepAlive(final boolean on) {
            runOnUiThread(new Runnable() {
                public void run() { KeepAliveService.set(MainActivity.this, on); }
            });
        }

        @JavascriptInterface
        public String versionName() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            } catch (Exception e) { return ""; }
        }
        /* تجربة فورية: تنبيه دلوقتي عشان يسمع الصوت من غير ما يستنى ميعاد */
        /* أذان من ملف المستخدم */
        @JavascriptInterface
        public void pickAdhan() {
            runOnUiThread(new Runnable() {
                public void run() {
                    try {
                        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                        i.addCategory(Intent.CATEGORY_OPENABLE);
                        i.setType("audio/*");
                        startActivityForResult(i, REQ_ADHAN_FILE);
                    } catch (Exception e) {
                        try {
                            Intent i2 = new Intent(Intent.ACTION_GET_CONTENT);
                            i2.setType("audio/*");
                            startActivityForResult(Intent.createChooser(i2, "اختار ملف الأذان"), REQ_ADHAN_FILE);
                        } catch (Exception e2) { adhanResult(false, "مش لاقي تطبيق يفتح الملفات"); }
                    }
                }
            });
        }

        @JavascriptInterface
        public String adhanImportState() {
            File f = Notifications.importFile(MainActivity.this);
            boolean has = f.exists() && f.length() > 2000 && Notifications.importChannelId(MainActivity.this).length() > 0;
            String name = Notifications.sndPrefs(MainActivity.this).getString("adhan_import_name", "");
            name = name == null ? "" : name.replace("\\", " ").replace("\"", " ").replace("\n", " ");
            return "{\"has\":" + has + ",\"name\":\"" + name + "\"}";
        }

        @JavascriptInterface
        public void testReminder(final String kind) {
            final String k = kind == null ? "adhan" : kind;
            int sep = k.indexOf(':');
            final String base = sep > 0 ? k.substring(0, sep) : k;
            final String dk = sep > 0 ? k.substring(sep + 1) : null;
            runOnUiThread(new Runnable() {
                public void run() { Notifications.post(MainActivity.this, base, "تجربة", dk); }
            });
        }
    }

    static final int REQ_MIC = 41;
    static final int REQ_NOTIF = 42;
    static final int REQ_ADHAN_FILE = 51;

    private void adhanResult(final boolean ok, final String msg) {
        runOnUiThread(new Runnable() {
            public void run() {
                try {
                    String js = "window.NOOR_ADHAN_IMPORTED&&window.NOOR_ADHAN_IMPORTED(" + ok + ",\"" +
                            (msg == null ? "" : msg.replace("\"", " ").replace("\n", " ")) + "\")";
                    if (web != null) web.evaluateJavascript(js, null);
                } catch (Exception e) { }
            }
        });
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req != REQ_ADHAN_FILE) return;
        if (res != RESULT_OK || data == null || data.getData() == null) { adhanResult(false, "مفيش ملف اتختار"); return; }
        try {
            Uri src = data.getData();
            File out = Notifications.importFile(this);
            File dir = out.getParentFile();
            if (dir != null) dir.mkdirs();
            InputStream in = getContentResolver().openInputStream(src);
            FileOutputStream fo = new FileOutputStream(out);
            byte[] b = new byte[16384];
            int n;
            while ((n = in.read(b)) > 0) fo.write(b, 0, n);
            in.close();
            fo.close();
            if (out.length() < 2000) { out.delete(); adhanResult(false, "الملف فاضي أو مش صوت"); return; }
            String name = "";
            try {
                android.database.Cursor cur = getContentResolver().query(src, null, null, null, null);
                if (cur != null) {
                    int idx = cur.getColumnIndex(android.provider.OpenableColumns.DISPLAY_NAME);
                    if (cur.moveToFirst() && idx >= 0) name = cur.getString(idx);
                    cur.close();
                }
            } catch (Exception e) { }
            if (!Notifications.setImportChannel(this, out, name)) { adhanResult(false, "مش قادر أظبط الصوت"); return; }
            adhanResult(true, name == null ? "" : name);
        } catch (Exception e) {
            adhanResult(false, "مش قادر أقرأ الملف");
        }
    }

    private boolean micGranted() {
        if (Build.VERSION.SDK_INT < 23) return true;
        try {
            return checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
        } catch (Exception e) { return false; }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        super.onRequestPermissionsResult(code, perms, res);
        if (code == REQ_NOTIF) { return; }
        if (code != REQ_MIC) return;
        boolean ok = res != null && res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED;
        boolean canAsk = true;
        if (!ok && Build.VERSION.SDK_INT >= 23) {
            try {
                /* false معناها «متسألنيش تاني»: مفيش داعي نطلب تاني، نروح للإعدادات */
                canAsk = shouldShowRequestPermissionRationale(android.Manifest.permission.RECORD_AUDIO);
            } catch (Exception e) { }
        }
        micResult(ok, canAsk);
    }

    private void micResult(final boolean ok, final boolean canAsk) {
        if (web == null) return;
        web.post(new Runnable() {
            public void run() {
                try {
                    web.evaluateJavascript("window.NOOR_MIC_RESULT&&window.NOOR_MIC_RESULT("
                            + (ok ? "true" : "false") + "," + (canAsk ? "true" : "false") + ");", null);
                } catch (Exception e) { }
            }
        });
    }

    private void openNotificationSettings() {
        try {
            Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
            i.putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        } catch (Exception e) { openAppSettings(); }
    }

    /* صفحة أذونات التطبيق نفسه — الباكدج بيتجاب من التطبيق، مش من الصفحة */
    private void openAppSettings() {
        try {
            Intent i = new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            i.setData(Uri.parse("package:" + getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        } catch (Exception e) { }
    }

    private void openExternal(String url) {
        try {
            Uri u = Uri.parse(url == null ? "" : url);
            if (!"https".equals(u.getScheme()) || u.getHost() == null
                    || !u.getHost().equals("gomaa9914-byte.github.io")) return;
            Intent i = new Intent(Intent.ACTION_VIEW, u);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            i.setPackage("com.android.chrome");
            try {
                startActivity(i);
            } catch (ActivityNotFoundException e) {
                Intent g = new Intent(Intent.ACTION_VIEW, u);
                Intent chooser = Intent.createChooser(g, "افتح في المتصفح");
                chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(chooser);
            }
        } catch (Exception e) {
            // مفيش متصفح أو لينك غلط: نسيب التطبيق زي ما هو
        }
    }

    private WebResourceResponse serve(String path) {
        try {
            File f = new File(filesDirWeb, path);
            if (f.exists() && f.isFile()) {
                return new WebResourceResponse(mime(path), "utf-8", new FileInputStream(f));
            }
            InputStream in = getAssets().open(path);
            return new WebResourceResponse(mime(path), "utf-8", in);
        } catch (Exception e) {
            try {
                return new WebResourceResponse("text/plain", "utf-8",
                        new ByteArrayInputStream("not found".getBytes("UTF-8")));
            } catch (Exception e2) { return null; }
        }
    }

    private String mime(String p) {
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js")) return "application/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".svg")) return "image/svg+xml";
        return "application/octet-stream";
    }

    private String readVersion(String s) {
        if (s == null) return null;
        int i = s.indexOf("VERSION");
        if (i < 0) return null;
        int q1 = s.indexOf('\'', i);
        if (q1 < 0) return null;
        int q2 = s.indexOf('\'', q1 + 1);
        if (q2 < 0) return null;
        return s.substring(q1 + 1, q2);
    }

    private String bundledVersion() {
        try {
            InputStream in = getAssets().open("version.txt");
            byte[] buf = new byte[128];
            int n = in.read(buf);
            in.close();
            return n > 0 ? new String(buf, 0, n).trim() : null;
        } catch (Exception e) { return null; }
    }

    private String currentVersion() {
        File v = new File(filesDirWeb, "version.txt");
        if (v.exists()) {
            try {
                FileInputStream in = new FileInputStream(v);
                byte[] buf = new byte[128];
                int n = in.read(buf);
                in.close();
                return n > 0 ? new String(buf, 0, n).trim() : bundledVersion();
            } catch (Exception e) { }
        }
        return bundledVersion();
    }

    private String get(String url) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(8000);
        c.setReadTimeout(15000);
        c.setRequestProperty("User-Agent", "NoorQuran-Android");
        InputStream in = c.getInputStream();
        java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        in.close();
        return new String(out.toByteArray(), "UTF-8");
    }

    private void download(String path, File dest) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(BASE + path).openConnection();
        c.setConnectTimeout(8000);
        c.setReadTimeout(30000);
        c.setRequestProperty("User-Agent", "NoorQuran-Android");
        InputStream in = c.getInputStream();
        dest.getParentFile().mkdirs();
        FileOutputStream out = new FileOutputStream(dest);
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        out.close();
        in.close();
    }

    /* يجيب نسخة أحدث في الخلفية، وبتتستخدم أول ما التطبيق يفتح تاني */
    private void checkForUpdate() {
        try {
            String sw = get(BASE + "sw.js");
            String remote = readVersion(sw);
            if (remote == null || remote.equals(currentVersion())) return;

            File tmp = new File(getFilesDir(), "web_new");
            deleteTree(tmp);
            for (String p : FILES) download(p, new File(tmp, p));
            FileOutputStream v = new FileOutputStream(new File(tmp, "version.txt"));
            v.write(remote.getBytes("UTF-8"));
            v.close();

            deleteTree(filesDirWeb);
            tmp.renameTo(filesDirWeb);
        } catch (Exception e) {
            // من غير نت أو حصل خطأ: نكمل بالنسخة اللي عندنا
        }
    }

    private void deleteTree(File f) {
        if (f == null || !f.exists()) return;
        File[] kids = f.listFiles();
        if (kids != null) for (File k : kids) deleteTree(k);
        f.delete();
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_BACK && web != null && web.canGoBack()) {
            web.goBack();
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }
}
