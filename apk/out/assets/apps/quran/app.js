/* تطبيق نور القرآن: المصحف كامل (نص تنزيل العثماني) + استماع لكل القراء + تسميع.
   - نص المصحف محفوظ جوه التطبيق (mushaf.js) فبيفتح بدون نت من أول مرة بعد التثبيت.
   - الصوت من mp3quran.net وبيتحمل سورة سورة، مش كله جوه التطبيق. */
(function () {
  'use strict';

  var SURAHS = window.SURAHS || [];
  var MUSHAF = window.MUSHAF || { surahs: [] };
  var RECITERS = window.RECITERS || [];
  var I = window.I;
  var CREDIT = '<div class="credit"><button class="credit-btn" data-act="about"><span>Developed by Kareem Gomaa</span></button></div>';
  var PREF = 'quran.pref.v2';
  var CACHE = 'quran-audio-v1';

  var audio = new Audio();
  window.APP_AUDIO = audio;
  audio.preload = 'none';
  audio.style.display = 'none';
  document.body.appendChild(audio);

  var prefs = loadPrefs();
  var view = 'read';
  try { var _qv = new URLSearchParams(location.search).get('view'); if (_qv) view = _qv; } catch (e) {}
  var openSurah = null;
  var q = '';
  var ts = { surah: 1, ayah: 1, from: 1, to: 1, revealed: true, result: null, mode: 'typed', heard: '', multiRes: null };
  var ear = { rec: null, listening: false, final: '', interim: '', stopping: false, done: true, timer: null, restarts: 0, emptyRestarts: 0, lastAtRestart: '', err: '' };

  /* لينك من التطبيق المثبّت: يفتح تبويب التسميع على وضع السمع في كروم */
  try {
    var _qe = new URLSearchParams(location.search);
    if (_qe.get('ear') === '1') { view = 'tasmee'; ts.mode = 'ear'; }
    var _es = Number(_qe.get('s')), _ea = Number(_qe.get('a'));
    if (_es >= 1 && _es <= 114) ts.surah = _es;
    if (_ea >= 1) ts.ayah = _ea;
  } catch (e) {}
  var current = null;
  var cached = {};
  var blobUrls = {};
  var pending = {};

  function loadPrefs() {
    var d = { reciterId: RECITERS.length ? RECITERS[0].id : '', moshafIdx: 0, font: 1, lastSurah: 0, loc: null, method: 'egypt', tafsir: false };
    try {
      var p = JSON.parse(localStorage.getItem(PREF) || 'null');
      if (!p) return d;
      Object.keys(d).forEach(function (k) { if (p[k] === undefined) p[k] = d[k]; });
      return p;
    } catch (e) { return d; }
  }
  function savePrefs() { try { localStorage.setItem(PREF, JSON.stringify(prefs)); } catch (e) {} }

  try {
    var _qr = new URLSearchParams(location.search).get('rec');
    if (_qr) prefs.reciterId = Number(_qr);
  } catch (e) {}
  function reciterObj() {
    for (var i = 0; i < RECITERS.length; i++) if (RECITERS[i].id === prefs.reciterId) return RECITERS[i];
    return RECITERS[0] || null;
  }
  function moshafObj() {
    var r = reciterObj();
    if (!r) return null;
    return r.moshaf[prefs.moshafIdx] || r.moshaf[0] || null;
  }
  function moshafLabel(m) {
    if (!m) return '';
    return m.total < 114 ? m.name + ' (' + nSura(m.total) + ')' : m.name;
  }
  function urlFor(n) {
    var m = moshafObj();
    if (!m || !m.server) return '';
    if (m.total < 114 && m.list && m.list.indexOf(n) === -1) return '';
    return m.server + String(n).padStart(3, '0') + '.mp3';
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  /* أرقام لاتينية زي ما كريم طلب — نص المصحف نفسه مش بيتلمس */
  function arNum(n) { return String(n); }
  function plural(n, f) {
    n = Math.abs(Math.round(Number(n) || 0));
    if (n === 0) return f[2];
    var m = n % 100;
    if (m === 1) return f[0];
    if (m === 2) return f[1];
    if (m >= 3 && m <= 10) return f[2];
    return f[3];
  }
  var F_AYA = ['آية واحدة', 'آيتين', 'آيات', 'آية'];
  var F_SURA = ['سورة واحدة', 'سورتين', 'سور', 'سورة'];
  var F_TILAWA = ['تلاوة واحدة', 'تلاوتين', 'تلاوات', 'تلاوة'];
  var F_WORD = ['كلمة واحدة', 'كلمتين', 'كلمات', 'كلمة'];
  function nAya(n) { n = Math.round(Number(n) || 0); if (n === 1 || n === 2) return plural(n, F_AYA); return arNum(n) + ' ' + plural(n, F_AYA); }
  function nSura(n) { n = Math.round(Number(n) || 0); if (n === 1 || n === 2) return plural(n, F_SURA); return arNum(n) + ' ' + plural(n, F_SURA); }
  function nTilawa(n) { n = Math.round(Number(n) || 0); if (n === 1 || n === 2) return plural(n, F_TILAWA); return arNum(n) + ' ' + plural(n, F_TILAWA); }
  function nWord(n) { n = Math.round(Number(n) || 0); if (n === 1 || n === 2) return plural(n, F_WORD); return arNum(n) + ' ' + plural(n, F_WORD); }
  function fmt(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return m + ':' + String(s).padStart(2, '0');
  }
  function surahMeta(n) {
    for (var i = 0; i < SURAHS.length; i++) if (SURAHS[i].n === n) return SURAHS[i];
    return { n: n, ar: 'سورة ' + n, ayahs: (MUSHAF.surahs[n - 1] || []).length, type: '' };
  }
  var AY_CACHE = {};
  function ayahsOf(n) {
    if (window.QURAN) {
      if (AY_CACHE[n]) return AY_CACHE[n];
      var out = [];
      for (var i = 0; i < window.QURAN.m.length; i++) if (window.QURAN.m[i][0] === n) out[window.QURAN.m[i][1] - 1] = window.QURAN.v[i];
      AY_CACHE[n] = out;
      return out;
    }
    return MUSHAF.surahs[n - 1] || [];
  }

  function contactHTML() {
    return '<div class="contact">' +
      '<a href="tel:+201126214046">' + I('phone') + ' +20 112 621 4046</a>' +
      '<a href="mailto:gomaa9914@gmail.com">' + I('mail') + ' gomaa9914@gmail.com</a>' +
      '<a href="https://www.youtube.com/@kareemgomaa11" target="_blank" rel="noopener">' + I('youtube') + ' youtube.com/@kareemgomaa11</a>' +
    '</div>';
  }
  function aboutHTML() {
    return '<div class="credit" style="border:0;margin:0;padding:2px 0"><span>Developed by Kareem Gomaa</span></div>' + contactHTML() +
      '<div class="divider"></div>' +
      '<div class="mini muted" style="line-height:1.85">' +
      '<b>نص المصحف وتقسيم الصفحات:</b> طبعة المدينة، 604 صفحة و15 سطراً — بيانات hafsData v2.0 الموزّعة برخصة MIT في مستودع younus-ms/mushaf.<br><br>' +
      '<b>الخط:</b> KFGQPC Uthmanic Hafs (الإصدار 18) — مجمع الملك فهد لطباعة المصحف الشريف، رخصة المستخدم النهائي للخط: الاستخدام والنسخ والتوزيع مجاناً مع منع التعديل أو البيع، والخط مضمّن كما هو.<br><br>' +
      '<b>ألوان التجويد:</b> محسوبة بقواعد التجويد على النص العثماني بمكتبة quranic-phonemizer (رخصة MIT)، والمفتاح في التطبيق يشرح كل لون.<br><br>' +
      '<b>أرقام الأجزاء والأحزاب:</b> تحقّق مقابل quran-meta (رخصة MIT).<br><br>' +
      '<b>التلاوات (مشغل السورة):</b> mp3quran.net — ' +
      '<a href="https://www.mp3quran.net/privacy-en.html" target="_blank" rel="noopener" style="color:#ffd875">شروط الموقع</a><br>' +
      'الصوت بيتحمل سورة سورة، فمش كله جوه التطبيق.<br><br>' +
      '<b>التلاوة آية بآية (قسم الاستماع مع المتابعة):</b> Al Quran Cloud CDN — ' +
      '<a href="https://cdn.islamic.network" target="_blank" rel="noopener" style="color:#ffd875">cdn.islamic.network</a><br>' +
      'شروط الخدمة (آخر تحديث 13 نوفمبر 2026): «You may stream, embed and download the recitations for personal and educational use. If you put them in a commercial product, the reciters may ask you to remove them.» ' +
      'وحقوق التلاوات تبقى لأصحابها من القراء، واسم القارئ ظاهر في المشغل وفي كل شاشة استماع. ' +
      'التطبيق مجاني وغير تجاري، والصوت بيتحمّل وقت التشغيل فقط — مفيش أي ملف صوت مضمّن جوه التطبيق ولا في نسخة الأندرويد، ' +
      'والملفات بتتخزن مؤقتاً على الجهاز زي ما الخدمة بتطلب. ' +
      '<a href="https://alquran.cloud/terms-and-conditions" target="_blank" rel="noopener" style="color:#ffd875">نص الشروط كامل</a><br><br>' +
      '<b>التفسير:</b> ' + esc((window.TAFSIR || {}).name || 'التفسير الميسر') + ' — ' + esc((window.TAFSIR || {}).publisher || 'مجمع الملك فهد لطباعة المصحف الشريف') + '<br>' +
      'الإصدار: ' + esc((window.TAFSIR || {}).version || '') + ' · المصدر: ' +
      '<a href="https://quranenc.com/ar/browse/arabic_moyassar" target="_blank" rel="noopener" style="color:#ffd875">QuranEnc.com</a><br>' +
      'منشور بشروط الناشر: بدون تعديل، مع ذكر الناشر والمصدر ورقم الإصدار.<br><br>' +
      '<b>الأذكار:</b> «حصن المسلم من أذكار الكتاب والسنة» للشيخ سعيد بن علي بن وهف القحطاني — يسمح المؤلف بطبعه وتوزيعه مجاناً بدون حذف أو إضافة أو تغيير، وقف لله تعالى.<br><br>' +
      '<b>أدعية من القرآن:</b> آيات من نص المصحف المحفوظ في التطبيق نفسه، مختارة في قسم مستقل.<br><br>' +
      '<b>مواقيت الصلاة:</b> الهيئة المصرية العامة للمساحة.' +
      '</div>';
  }

  /* ================= القائمة ================= */
  function surahListHTML(kind) {
    var list = SURAHS;
    if (q) {
      var ql = q.trim().toLowerCase();
      list = SURAHS.filter(function (s) {
        return s.ar.indexOf(q.trim()) !== -1 || String(s.n) === q.trim() || (s.en || '').toLowerCase().indexOf(ql) !== -1;
      });
    }
    var html = '';
    if (kind === 'read' && !q) html += wirdHTML();
    html += '<div class="search"><input id="q" placeholder="دور على سورة بالاسم أو الرقم" autocomplete="off" value="' + esc(q) + '"></div>';
    if (kind === 'read' && prefs.lastSurah && !q) {
      var lm = surahMeta(prefs.lastSurah);
      html += '<div class="card" style="padding:11px"><div class="row between"><span class="mini muted">كمّل من ' + esc(lm.ar) + '</span>' +
        '<button class="btn sm gold" data-open="' + prefs.lastSurah + '">افتح</button></div></div>';
    }
    if (!list.length) html += '<div class="empty">مفيش سورة بالاسم ده</div>';
    list.forEach(function (s) {
      var url = urlFor(s.n);
      var isCur = current && current.n === s.n;
      var isCached = url && !!cached[url];
      var right = kind === 'read'
        ? '<button class="play" data-open="' + s.n + '" aria-label="افتح ' + esc(s.ar) + '">' + I('book') + '</button>'
        : (url
            ? '<button class="play" data-play="' + s.n + '" aria-label="تشغيل ' + esc(s.ar) + '">' + (isCur && !audio.paused ? I('pause') : I('play')) + '</button>'
            : '<span class="mini muted" style="font-size:10px;text-align:center">مش<br>متاحة</span>');
      html += '<div class="surah' + (isCur ? ' active' : '') + '">' +
        '<div class="no">' + arNum(s.n) + '</div>' +
        '<div class="info"><b>' + esc(s.ar) + '</b><span>' + nAya(s.ayahs) + ' · ' + esc(s.type || '') +
        (isCached ? ' · <span class="off">متاحة بدون نت</span>' : '') + '</span></div>' + right +
        '</div>';
    });
    html += CREDIT;
    return html;
  }

  /* ================= القراءة ================= */
  function tafsirOf(n) {
    var T = window.TAFSIR;
    if (!T || !T.surahs) return [];
    return T.surahs[n - 1] || [];
  }
  function mushafHTML(n) {
    var ayahs = ayahsOf(n);
    var out = '';
    if (prefs.tafsir) {
      var taf = tafsirOf(n);
      // التفسير الميسر بيشرح مجموعة آيات مع بعض، والمصدر بيكرر نفس النص لكل آية في المجموعة.
      // فبنعرض النص مرة واحدة آخر المجموعة ومكتوب معاه مداه.
      var ends = {}, starts = {};
      var gStart = 1, gText = taf[0] || '';
      for (var i = 1; i <= ayahs.length; i++) {
        var cur = i < ayahs.length ? (taf[i] || '') : null;
        if (cur !== gText) {
          ends[i] = gText; starts[i] = gStart;
          gStart = i + 1; gText = cur || '';
        }
      }
      ayahs.forEach(function (t, i) {
        var k = i + 1;
        out += '<div class="ayblock"><div class="aytext">' + esc(t) + '<span class="num">' + arNum(k) + '</span></div>';
        if (ends[k]) {
          var from = starts[k];
          out += '<div class="taf">' +
            (from !== k ? '<div class="taf-lbl">تفسير الآيات ' + from + ' إلى ' + k + '</div>' : '') +
            esc(ends[k]) + '</div>';
        }
        out += '</div>';
      });
      return out;
    }
    ayahs.forEach(function (t, i) {
      out += '<span class="ay" id="ay-' + (i + 1) + '">' + esc(t) + '<span class="num">' + arNum(i + 1) + '</span> </span>';
    });
    return out;
  }
  function viewSurah(n) {
    var m = surahMeta(n);
    var html = '<div class="rhead">' +
      '<button class="btn sm ghost" data-act="back-list">' + I('prev') + ' كل السور</button>' +
      '<button class="btn sm ' + (prefs.tafsir ? 'gold' : 'ghost') + '" data-act="toggle-tafsir">' + (prefs.tafsir ? 'التفسير ظاهر' : 'التفسير') + '</button>' +
      '</div>' +
      '<div class="mini muted" style="margin:0 4px 8px">' + esc(m.ar) + ' · ' + nAya(m.ayahs) + ' · ' + esc(m.type || '') + '</div>';
    html += '<div class="mushaf f' + (prefs.font || 0) + (prefs.tafsir ? ' with-taf' : '') + '" id="mushaf">' + mushafHTML(n) + '</div>';
    html += '<div class="nav2">' +
      (n > 1 ? '<button class="btn sm ghost" data-open="' + (n - 1) + '">' + I('prev') + ' ' + esc(surahMeta(n - 1).ar) + '</button>' : '') +
      '<button class="btn sm gold" data-act="tasmee-here">' + I('pen') + ' تسميع السورة</button>' +
      (n < 114 ? '<button class="btn sm ghost" data-open="' + (n + 1) + '">' + esc(surahMeta(n + 1).ar) + ' ' + I('next') + '</button>' : '') +
      '</div>';
    html += '<div class="note">نص المصحف من مشروع تنزيل (Tanzil) بالرسم العثماني، محفوظ جوه التطبيق — بيفتح بدون نت.</div>';
    html += CREDIT;
    return html;
  }

  /* ================= الاستماع ================= */
  function viewListen() {
    var m = moshafObj(), r = reciterObj();
    var html = '<div class="card" style="padding:11px"><div class="row between">' +
      '<div class="grow"><div class="mini muted">القارئ</div><b style="font-size:14px">' + esc(r ? r.name : '') + '</b>' +
      '<div class="mini muted">' + esc(moshafLabel(m)) + '</div></div>' +
      '<button class="btn sm gold" data-act="pick-reciter">' + I('search') + ' تغيير</button></div></div>';
    var lf = window.LISTEN_FOLLOW;
    if (lf && lf.active()) return html + lf.panelHTML();
    var src = lf ? lf.sourceFor(r, m) : null;
    html += '<div class="card lf-cta"><div class="row between">' +
      '<div class="grow"><b style="font-size:14px">تلاوة مع متابعة الصفحة</b>' +
      '<div class="mini muted">' + (src
        ? 'الصفحة تتحرك مع الآية اللي بتتقرا، والآية الحالية عليها تظليل خفيف.'
        : 'القارئ ده مالوش تسجيل آية بآية في أي مصدر — تقدر تسمعه سورة كاملة، أو تختار قارئ للمتابعة.') + '</div></div>' +
      (src
        ? '<button class="btn sm gold" data-act="lf-start">▶ ابدأ</button>'
        : '<button class="btn sm gold" data-act="lf-pick">اختار قارئ</button>') +
      '</div>' +
      (src ? '<div class="mini muted" style="margin-top:8px;opacity:.75">الصوت آية بآية من everyayah.com</div>' : '') +
      '</div>';
    html += surahListHTML('listen');
    return html;
  }

  /* ================= التسميع ================= */
  function normWord(w) {
    return String(w)
      .replace(/\u0670/g, 'ا')   /* الألف الخنجرية حرف مد، لازم تتحسب ألف */
      .replace(/[\u0610-\u061A\u064B-\u065F\u06D6-\u06ED\u0640\u08F0-\u08FF]/g, '')
      .replace(/[ٱآأإ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .replace(/[^\u0621-\u064A]/g, '');
  }
  function tokenize(t) {
    return String(t || '').split(/\s+/).map(function (x) { return x.trim(); }).filter(Boolean);
  }
  function align(ref, usr) {
    var n = ref.length, m = usr.length, i, j;
    var dp = [];
    for (i = 0; i <= n; i++) { dp.push(new Array(m + 1).fill(0)); }
    for (i = n - 1; i >= 0; i--) {
      for (j = m - 1; j >= 0; j--) {
        dp[i][j] = ref[i] === usr[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    var marks = [], extra = [];
    i = 0; j = 0;
    while (i < n && j < m) {
      if (ref[i] === usr[j]) { marks.push('ok'); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) { marks.push('miss'); i++; }
      else { extra.push(usr[j]); j++; }
    }
    while (i < n) { marks.push('miss'); i++; }
    while (j < m) { extra.push(usr[j]); j++; }
    return { marks: marks, extra: extra };
  }
  function tasmeeResult() {
    var ayahs = ayahsOf(ts.surah);
    var text = ayahs[ts.ayah - 1] || '';
    var refWords = [], refNorm = [];
    tokenize(text).forEach(function (w) { var n = normWord(w); if (n) { refWords.push(w); refNorm.push(n); } });
    var usrWords = tokenize(ts.typed || '');
    var usrNorm = usrWords.map(normWord);
    var a = align(refNorm, usrNorm);
    var ok = a.marks.filter(function (x) { return x === 'ok'; }).length;
    var pct = refWords.length ? Math.round((ok / refWords.length) * 100) : 0;
    return { refWords: refWords, marks: a.marks, extra: a.extra, pct: pct, ok: ok, total: refWords.length };
  }
  /* ---------- التصحيح بالسمع ---------- */
  function lev(a, b) {
    var n = a.length, m = b.length, i, j, prev = [], cur;
    for (j = 0; j <= m; j++) prev[j] = j;
    for (i = 1; i <= n; i++) {
      cur = [i];
      for (j = 1; j <= m; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
      }
      prev = cur;
    }
    return prev[m];
  }
  function skel(w) { return w.replace(/[اويا]/g, ''); }   /* حروف المد بتتكتب وبتتشال، مش فرق تسميع */
  function alignEar(ref, usr) {
    var n = ref.length, m = usr.length, i, j;
    var cost = [], back = [];
    for (i = 0; i <= n; i++) { cost.push(new Array(m + 1).fill(0)); back.push(new Array(m + 1).fill(0)); }
    for (i = 1; i <= n; i++) { cost[i][0] = i; back[i][0] = 1; }
    for (j = 1; j <= m; j++) { cost[0][j] = j; back[0][j] = 2; }
    for (i = 1; i <= n; i++) {
      for (j = 1; j <= m; j++) {
        var d = lev(ref[i - 1], usr[j - 1]);
        if (d && skel(ref[i - 1]) === skel(usr[j - 1])) d = 0;
        var best = cost[i - 1][j - 1] + (d === 0 ? 0 : (d <= 1 ? 1 : 2)), b = 0;
        if (cost[i - 1][j] + 1 < best) { best = cost[i - 1][j] + 1; b = 1; }
        if (cost[i][j - 1] + 1 < best) { best = cost[i][j - 1] + 1; b = 2; }
        cost[i][j] = best; back[i][j] = b;
      }
    }
    var marks = [], extra = [];
    i = n; j = m;
    while (i > 0 || j > 0) {
      var step = (i > 0 && j > 0) ? back[i][j] : (i > 0 ? 1 : 2);
      if (step === 0) {
        var d2 = lev(ref[i - 1], usr[j - 1]);
        if (d2 && skel(ref[i - 1]) === skel(usr[j - 1])) d2 = 0;
        marks.unshift(d2 === 0 ? 'ok' : (d2 <= 1 ? 'near' : 'miss'));
        i--; j--;
      } else if (step === 1) { marks.unshift('miss'); i--; }
      else { extra.unshift(usr[j - 1]); j--; }
    }
    return { marks: marks, extra: extra };
  }
  function earResult() {
    var ayahs = ayahsOf(ts.surah);
    var text = ayahs[ts.ayah - 1] || '';
    var refWords = [], refNorm = [];
    tokenize(text).forEach(function (w) {
      var n = normWord(w);
      if (n) { refWords.push(w); refNorm.push(n); }   /* علامات الوقف لوحدها مش كلمات */
    });
    var usrWords = tokenize(ts.heard || '').filter(function (w) { return normWord(w); });
    var a = alignEar(refNorm, usrWords.map(normWord));
    var ok = a.marks.filter(function (x) { return x === 'ok'; }).length;
    var near = a.marks.filter(function (x) { return x === 'near'; }).length;
    return {
      refWords: refWords, marks: a.marks, extra: a.extra, ok: ok, near: near,
      total: refWords.length, pct: refWords.length ? Math.round((ok / refWords.length) * 100) : 0,
      heard: usrWords.join(' ')
    };
  }
  /* محاذاة كلمات آية واحدة على نافذة من اللي اتسمع: النافذة ممكن تخلص قبل آخرها */
  function alignWindow(refNorm, win) {
    var n = refNorm.length, m = win.length;
    if (!n) return { marks: [], extra: [], used: 0 };
    var dp = [], bt = [], i, j;
    for (i = 0; i <= n; i++) { dp.push(new Array(m + 1)); bt.push(new Array(m + 1)); }
    for (j = 0; j <= m; j++) { dp[0][j] = 0; bt[0][j] = -1; }
    for (i = 1; i <= n; i++) { dp[i][0] = i; bt[i][0] = 1; }
    for (i = 1; i <= n; i++) {
      for (j = 1; j <= m; j++) {
        var same = skel(refNorm[i - 1]) === skel(win[j - 1]);
        var d = same ? 0 : (lev(refNorm[i - 1], win[j - 1]) <= 1 ? 1 : 2);
        var best = dp[i - 1][j - 1] + d, b = 0;
        var del = dp[i - 1][j] + 1;
        if (del < best) { best = del; b = 1; }
        var ins = dp[i][j - 1] + 1;
        if (ins < best) { best = ins; b = 2; }
        dp[i][j] = best; bt[i][j] = b;
      }
    }
    var bestJ = 0, bestC = dp[n][0];
    for (j = 1; j <= m; j++) if (dp[n][j] < bestC) { bestC = dp[n][j]; bestJ = j; }
    var marks = [], extra = [], i2 = n, j2 = bestJ;
    while (i2 > 0) {
      var b2 = bt[i2][j2];
      if (b2 === 0) {
        var sm = skel(refNorm[i2 - 1]) === skel(win[j2 - 1]);
        var dd = sm ? 0 : (lev(refNorm[i2 - 1], win[j2 - 1]) <= 1 ? 1 : 2);
        marks.unshift(dd === 0 ? 'ok' : (dd === 1 ? 'near' : 'miss'));
        i2--; j2--;
      } else if (b2 === 1) { marks.unshift('miss'); i2--; }
      else { extra.unshift(win[j2 - 1]); j2--; }
    }
    return { marks: marks, extra: extra, used: bestJ };
  }

  /* من آية لآية / السورة كلها: بنمشي على الآيات بالترتيب ونحاذي كل آية على اللي بعدها في النص اللي اتسمع */
  function alignRange(heard, from, to) {
    var ayahs = ayahsOf(ts.surah);
    var usr = tokenize(heard || '').map(normWord).filter(Boolean);
    var j = 0, rows = [], tOk = 0, tNear = 0, tTotal = 0;
    var a0 = Math.max(0, Math.min(ayahs.length - 1, from - 1));
    var a1 = Math.max(a0, Math.min(ayahs.length - 1, to - 1));
    for (var ai = a0; ai <= a1; ai++) {
      var refWords = [], refNorm = [];
      tokenize(ayahs[ai] || '').forEach(function (w) {
        var nn = normWord(w);
        if (nn) { refWords.push(w); refNorm.push(nn); }
      });
      var win = usr.slice(j, j + refNorm.length + 12);
      var a = alignWindow(refNorm, win);
      var ok = 0, near = 0;
      a.marks.forEach(function (mk) { if (mk === 'ok') ok++; else if (mk === 'near') near++; });
      var ratio = refNorm.length ? (ok + 0.5 * near) / refNorm.length : 0;
      var used = a.used || 0, marks = a.marks, extras = a.extra || [], heardWords = win.slice(0, used);
      /* الآية اللي مالهاش أي تطابق غالبًا اتخطّيتها: بنعلّمها ناقصة ومش بنحرّك المؤشر */
      if (refNorm.length && ratio < 0.3) {
        marks = refNorm.map(function () { return 'miss'; });
        used = 0; extras = []; heardWords = [];
        ok = 0; near = 0;
      }
      j += used;
      var state = !refNorm.length ? 'ok' : (ok === refNorm.length ? 'ok' : ((ok + near) === 0 ? 'miss' : 'part'));
      rows.push({ n: ai + 1, words: refWords, marks: marks, extras: extras,
        heard: heardWords.join(' '), ok: ok, near: near, total: refNorm.length, state: state });
      tOk += ok; tNear += near; tTotal += refNorm.length;
    }
    return { rows: rows, ok: tOk, near: tNear, total: tTotal, from: a0 + 1, to: a1 + 1,
      pct: tTotal ? Math.round((tOk / tTotal) * 100) : 0, heard: usr.join(' ') };
  }
  function surahResult(heard) {
    var n = ayahsOf(ts.surah).length;
    return alignRange(heard, 1, n);
  }

  /* جلسة السمع: بنقفلها بنفسنا لو المتصفح ما رجّعش نتيجة، عشان الزر ما يعلّقش */
  function earHeard() { return (ear.final + ' ' + ear.interim).replace(/\s+/g, ' ').trim(); }
  function earClearTimer() { if (ear.timer) { clearTimeout(ear.timer); ear.timer = null; } }
  function earDetach(rec) {
    if (!rec) return;
    try { rec.onresult = null; rec.onend = null; rec.onerror = null; } catch (e) {}
    try { rec.abort(); } catch (e) {}
  }
  /* يقفل الجلسة ويصحّح اللي اتسمع — مرة واحدة بس */
  function earFinish(err) {
    if (ear.done) return;
    ear.done = true;
    earClearTimer();
    var rec = ear.rec;
    ear.rec = null; ear.listening = false; ear.stopping = false;
    earDetach(rec);
    var heard = earHeard();
    ear.final = ''; ear.interim = '';
    ts.heard = heard;
    if (heard) {
      if (ts.mode === 'surah') { ts.multiRes = surahResult(heard); ts.result = null; }
      else if (ts.mode === 'range') { ts.multiRes = alignRange(heard, ts.from, ts.to); ts.result = null; }
      else { ts.result = earResult(); ts.multiRes = null; }
      ear.err = '';
    } else {
      ts.result = null;
      ts.multiRes = null;
      ear.err = err || 'none';
      toast(earErrText());
    }
    render();
  }
  function earErrText() {
    var e = ear.err;
    if (e === 'denied') return 'إذن الميكروفون مرفوض. تقدر تشغّله من إعدادات التليفون: التطبيقات ← نور القرآن ← الأذونات ← الميكروفون';
    if (e === 'granted') return 'الإذن اتفتح. دوس «اسمع تسميعي» تاني';
    if (e === 'not-allowed' || e === 'service-not-allowed') return 'محتاج إذن الميكروفون';
    if (e === 'network') return 'التعرف على الكلام محتاج إنترنت';
    if (e === 'audio-capture') return 'مفيش ميكروفون متاح';
    return 'مسمعتش حاجة، جرّب تاني';
  }
  function earStop() {
    if (!ear.listening && !ear.rec) return;
    if (ear.stopping) return;
    ear.stopping = true;
    var rec = ear.rec;
    if (rec) { try { rec.stop(); } catch (e) {} }
    /* مش بنستنى onend: ١.٢ ثانية وبعدها بنقفل بأي حاجة اتسمعت */
    earClearTimer();
    ear.timer = setTimeout(function () { ear.timer = null; earFinish('timeout'); }, 1200);
    render();
  }
  /* إلغاء من غير تصحيح (تبديل الوضع أو الآية) */
  function earCancel() {
    earClearTimer();
    var rec = ear.rec;
    ear.rec = null; ear.listening = false; ear.stopping = false; ear.done = true; ear.err = '';
    earDetach(rec);
    ear.final = ''; ear.interim = '';
  }
  /* التعرف على الكلام مش موجود في WebView بتاع أندرويد: بنفتح نفس الصفحة في كروم */
  function hasSR() { return !!(window.SpeechRecognition || window.webkitSpeechRecognition); }
  function hasBridge() { return !!(window.NoorApp && window.NoorApp.openInChrome); }
  function earUrl() {
    return 'https://gomaa9914-byte.github.io/karim-apps/apps/quran/index.html' +
      '?view=tasmee&ear=1&s=' + ts.surah + '&a=' + ts.ayah;
  }
  function openInChrome() {
    var url = earUrl();
    if (hasBridge()) { try { window.NoorApp.openInChrome(url); return; } catch (e) {} }
    try { window.open(url, '_blank'); } catch (e) {}
  }
  /* إذن الميكروفون في التطبيق: بنسأل الجسر الأول، وبنسيب اللمسة تفضل موجودة */
  function hasMicBridge() { return !!(window.NoorApp && window.NoorApp.hasMic && window.NoorApp.askMic); }
  var micAsked = false;
  function openAppSettings() {
    try { if (window.NoorApp && window.NoorApp.openAppSettings) window.NoorApp.openAppSettings(); } catch (e) {}
  }
  /* النتيجة بتيجي من أندرويد: ok = الإذن اتفتح، canAsk = أندرويد لسه بيسمح بطلب تاني */
  window.NOOR_MIC_RESULT = function (ok, canAsk) {
    micAsked = false;
    if (ok) { ear.err = 'granted'; toast(earErrText()); render(); return; }
    ear.err = 'denied';
    toast(earErrText());
    render();
    if (canAsk === false) openAppSettings();   /* مرفوض نهائي: نوديه على إعدادات التطبيق */
  };
  /* بيطلب الإذن من أندرويد؛ ولو مافيش رد خالص بنفتح الإعدادات */
  function askMicNative() {
    if (!hasMicBridge() || micAsked) return;
    micAsked = true;
    try { window.NoorApp.askMic(); } catch (e) { micAsked = false; openAppSettings(); return; }
    setTimeout(function () { if (micAsked) { micAsked = false; openAppSettings(); } }, 30000);
  }
  function requestMic() {
    if (hasMicBridge()) {
      var granted = false;
      try { granted = !!window.NoorApp.hasMic(); } catch (e) { granted = true; }
      if (!granted) { askMicNative(); return; }
    }
    earStart();
  }
  function earStart() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { toast('المتصفح ده مش بيدعم التعرف على الكلام'); render(); return; }
    earCancel();
    var rec;
    try { rec = new SR(); } catch (e) { toast('مش قادر أبدأ التسجيل'); return; }
    rec.lang = 'ar-SA';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    ear.final = ''; ear.interim = ''; ts.heard = ''; ts.result = null; ts.multiRes = null; ear.err = '';
    ear.done = false; ear.stopping = false; ear.restarts = 0; ear.emptyRestarts = 0; ear.lastAtRestart = ''; ear.rec = rec;
    var mine = rec;
    rec.onresult = function (ev) {
      if (ear.rec !== mine) return;
      var fin = '', intr = '';
      try {
        for (var i = ev.resultIndex; i < ev.results.length; i++) {
          var r = ev.results[i];
          if (r.isFinal) fin += r[0].transcript + ' ';
          else intr += r[0].transcript + ' ';
        }
      } catch (e) {}
      ear.final += fin;
      ear.interim = intr;
      ts.heard = earHeard();
      var live = document.getElementById('earLive');
      if (live) live.textContent = ts.heard || '…';
    };
    /* لو المتصفح قطع الجلسة لوحده (صمت) بنكمّل من غير ما نصحّح؛ مفيش تصحيح غير لما هو يقف */
    function restart() {
      if (ear.restarts >= 400) return false;
      ear.restarts++;
      ear.final = earHeard(); ear.interim = '';
      try { rec.start(); return true; } catch (e) { return false; }
    }
    /* السورة الكاملة فيها وقفات كتير: بنكمّل الجلسة كل مرة المتصفح يقطعها،
       وبنقف بس لو قطعها فاضية كذا مرة ورا بعض */
    function onEnded(code) {
      if (ear.rec !== mine) return;
      if (!ear.stopping) {
        var h = earHeard();
        if (h !== ear.lastAtRestart) { ear.emptyRestarts = 0; ear.lastAtRestart = h; }
        else { ear.emptyRestarts++; }
        if (ear.emptyRestarts <= 3 && restart()) { render(); return; }
      }
      earFinish(code || null);
    }
    /* أي خطأ بيمشي زي نهاية الجلسة، وبيرجّع الزر زي ما كان */
    rec.onerror = function (ev) {
      var code = (ev && ev.error) || 'error';
      if (code === 'no-speech') { onEnded(null); return; }
      if (ear.rec !== mine) return;
      earFinish(code);
    };
    rec.onend = function () { onEnded(null); };
    try { rec.start(); } catch (e) { ear.rec = null; toast('مش قادر أبدأ التسجيل'); render(); return; }
    ear.listening = true; ear.stopping = false;
    render();
  }

  function viewTasmee() {
    var ayahs = ayahsOf(ts.surah);
    if (ts.ayah > ayahs.length) ts.ayah = 1;
    if (ts.from > ayahs.length) ts.from = ayahs.length;
    if (ts.to > ayahs.length) ts.to = ayahs.length;
    if (ts.from < 1) ts.from = 1;
    if (ts.to < ts.from) ts.to = ts.from;
    var text = ayahs[ts.ayah - 1] || '';
    var isSurah = ts.mode === 'surah';
    var isRange = ts.mode === 'range';
    var byEar = ts.mode === 'ear' || isRange || isSurah;

    var selSurah = '<select id="tsSurah">' + SURAHS.map(function (s) {
      return '<option value="' + s.n + '"' + (s.n === ts.surah ? ' selected' : '') + '>' + esc(s.ar) + '</option>';
    }).join('') + '</select>';
    var selAyah = '<select id="tsAyah">' + ayahs.map(function (_, i) {
      return '<option value="' + (i + 1) + '"' + ((i + 1) === ts.ayah ? ' selected' : '') + '>آية ' + arNum(i + 1) + '</option>';
    }).join('') + '</select>';
    var selFrom = '<select id="tsFrom" title="من آية">' + ayahs.map(function (_, i) {
      return '<option value="' + (i + 1) + '"' + ((i + 1) === ts.from ? ' selected' : '') + '>من ' + arNum(i + 1) + '</option>';
    }).join('') + '</select>';
    var selTo = '<select id="tsTo" title="إلى آية">' + ayahs.map(function (_, i) {
      return '<option value="' + (i + 1) + '"' + ((i + 1) === ts.to ? ' selected' : '') + '>إلى ' + arNum(i + 1) + '</option>';
    }).join('') + '</select>';

    var html = '<div class="card">' +
      (window.MUSHAF_PAGE && window.MUSHAF_PAGE.searchHTML ? window.MUSHAF_PAGE.searchHTML() : '') +
      '<div class="ts-head">' + selSurah +
      (isRange ? selFrom + selTo
        : (isSurah
          ? '<div style="flex:1;text-align:center;font-size:13px;color:#9fc7c2;padding:10px 6px;border:1px solid rgba(255,255,255,.08);border-radius:12px">' + arNum(ayahs.length) + ' آية</div>'
          : selAyah)) +
      '</div>' +
      '<div class="row" style="gap:6px;margin-bottom:8px">' +
      '<button class="btn sm ' + (ts.mode === 'typed' ? 'gold' : 'ghost') + ' grow" data-act="ts-mode-typed">' + I('pen') + ' بالكتابة</button>' +
      '<button class="btn sm ' + (byEar ? 'gold' : 'ghost') + ' grow" data-act="ts-mode-ear">' + I('star') + ' بالسمع</button>' +
      '</div>' +
      (byEar
        ? '<div class="row" style="gap:6px;margin-bottom:10px">' +
          '<button class="btn sm ' + (ts.mode === 'ear' ? 'gold' : 'ghost') + ' grow" data-act="ts-scope-ayah">آية واحدة</button>' +
          '<button class="btn sm ' + (isRange ? 'gold' : 'ghost') + ' grow" data-act="ts-scope-range">من آية إلى آية</button>' +
          '<button class="btn sm ' + (isSurah ? 'gold' : 'ghost') + ' grow" data-act="ts-scope-surah">السورة كلها</button>' +
          '</div>'
        : '');

    if (!byEar) {
      var body;
      if (ts.result) {
        body = ts.result.refWords.map(function (w, i) {
          var mk = ts.result.marks[i];
          var cls = mk === 'ok' ? 'w ok' : (mk === 'near' ? 'w near' : 'w miss');
          var st = mk === 'near' ? ' style="color:#ffd875"' : '';
          return '<span class="' + cls + '"' + st + '>' + esc(w) + '</span>';
        }).join(' ');
      } else {
        body = esc(text);
      }
      html += '<div class="ayah-box' + (ts.revealed || ts.result ? '' : ' hidden-text') + '" id="ayahBox">' + body + '</div>';

      html += '<div class="row" style="gap:8px;margin-bottom:10px">' +
        '<button class="btn sm ghost grow" data-act="ts-toggle">' + I(ts.revealed ? 'close' : 'book') + ' ' + (ts.revealed ? 'أخفِ الآية' : 'أظهر الآية') + '</button>' +
        '<button class="btn sm ghost grow" data-act="ts-next">' + I('next') + ' الآية اللي بعدها</button>' +
        '</div>';

      if (ts.ayah === 1 && ts.surah !== 1 && ts.surah !== 9) {
        html += '<div class="mini muted" style="margin:-2px 0 10px">أول آية في السورة بتبدأ بالبسملة في نص المصحف، فهي محسوبة مع الآية.</div>';
      }
    }

    if (ts.mode === 'typed') {
      html += '<label class="field"><span>اكتب اللي حفظته</span>' +
        '<textarea class="recite" id="tsInput" placeholder="اكتب الآية من حفظك...">' + esc(ts.typed || '') + '</textarea></label>';
      html += '<div class="row" style="gap:8px">' +
        '<button class="btn gold grow" data-act="ts-check">' + I('check') + ' صحّح</button>' +
        '<button class="btn ghost" data-act="ts-reset">مسح</button></div>';
    } else if (!hasSR()) {
      html += '<div class="ayah-box" style="min-height:44px;line-height:1.9;font-size:15px">' +
        'المتصفح اللي جوه التطبيق مش بيدعم التعرف على الكلام.<br>' +
        'التسميع بالسمع بيشتغل في كروم.</div>';
      if (hasBridge()) {
        html += '<div class="row" style="gap:8px;margin-bottom:10px">' +
          '<button class="btn gold grow" data-act="ts-chrome">افتح التسميع بالسمع في كروم</button></div>';
      } else {
        html += '<div class="mini muted" style="margin-bottom:10px">افتح الصفحة دي في كروم وهتلاقي الزر شغال.</div>';
      }
    } else {
      if (ear.listening) {
        var liveWords = tokenize(ts.heard || '').length;
        html += '<div class="row" style="gap:8px;margin-bottom:10px">' +
          '<button class="btn gold grow" data-act="ts-stop">⏹ وقف و صحّح</button></div>' +
          '<div class="mini muted" style="margin-bottom:6px">' + (ear.stopping ? 'بوقف وبصحّح…' : 'بسمعك…') +
          (byEar && ts.mode !== 'ear' && liveWords ? ' · ' + nWord(liveWords) + ' كلمة' : '') + '</div>' +
          '<div class="ayah-box" style="min-height:52px' + (ts.mode === 'ear' ? '' : ';max-height:180px;overflow:auto') + '" id="earLive">' + esc(ts.heard || '…') + '</div>';
      } else {
        html += '<div class="row" style="gap:8px;margin-bottom:10px">' +
          '<button class="btn gold grow" data-act="ts-listen">🎤 اسمع تسميعي</button></div>';
        if (ear.err && !ts.result && !ts.multiRes) {
          html += '<div class="mini" style="color:#ffd875;margin-bottom:8px;line-height:1.8">' + esc(earErrText()) + '.</div>';
          if ((ear.err === 'denied' || ear.err === 'not-allowed' || ear.err === 'service-not-allowed') && hasMicBridge()) {
            html += '<div class="row" style="gap:8px;margin-bottom:8px">' +
              '<button class="btn ghost grow" data-act="ts-mic-ask">افتح إذن الميكروفون</button></div>';
          }
        }
        if (ts.heard && ts.mode === 'ear') {
          html += '<div class="mini muted" style="margin-bottom:4px">اللي سمعته:</div>' +
            '<div class="ayah-box" style="min-height:44px;font-size:15px">' + esc(ts.heard) + '</div>';
        }
      }
    }

    if ((isSurah || isRange) && ts.multiRes) {
      var r = ts.multiRes;
      html += '<div class="score"><div class="pct">' + r.pct + '%</div>' +
        '<div class="bar"><i style="width:' + r.pct + '%"></i></div></div>';
      html += '<div class="mini">' + arNum(r.ok) + ' من ' + arNum(r.total) + ' كلمة مطابقة' +
        (isRange ? ' في الآيات من ' + arNum(r.from) + ' إلى ' + arNum(r.to) : ' في السورة') +
        (r.near ? ' · ' + arNum(r.near) + ' قريبة' : '') + '.</div>';
      html += '<div class="legend"><span><b style="color:#b9f5a5">أخضر</b> مطابق</span>' +
        '<span><b style="color:#ffd875">أصفر</b> قريب</span>' +
        '<span><b style="color:#ffd0d0">أحمر</b> ناقص أو مختلف</span></div>';
      html += '<div style="margin-top:10px">';
      r.rows.forEach(function (row) {
        var chip = row.state === 'ok'
          ? '<span style="background:rgba(120,220,140,.16);color:#b9f5a5;border-radius:999px;padding:2px 10px;font-size:12px">مطابق</span>'
          : (row.state === 'part'
            ? '<span style="background:rgba(255,216,117,.16);color:#ffd875;border-radius:999px;padding:2px 10px;font-size:12px">جزئي</span>'
            : '<span style="background:rgba(255,140,140,.16);color:#ffd0d0;border-radius:999px;padding:2px 10px;font-size:12px">ناقص</span>');
        html += '<div style="border:1px solid rgba(255,255,255,.09);border-radius:14px;padding:10px 12px;margin-bottom:8px">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">' +
          '<b style="font-size:13px;color:#d9f2ee">آية ' + arNum(row.n) + '</b>' + chip + '</div>' +
          '<div class="ayah-box" style="min-height:0;padding:8px 10px;font-size:16px;line-height:2.1">' +
          row.words.map(function (w, i) {
            var mk = row.marks[i];
            var cls = mk === 'ok' ? 'w ok' : (mk === 'near' ? 'w near' : 'w miss');
            return '<span class="' + cls + '">' + esc(w) + '</span>';
          }).join(' ') + '</div>' +
          (row.heard ? '<div class="mini muted" style="margin-top:6px;line-height:1.8">اللي سمعته: ' + esc(row.heard) + '</div>' : '') +
          '</div>';
      });
      html += '</div>';
    } else if (ts.result) {
      html += '<div class="score"><div class="pct">' + ts.result.pct + '%</div>' +
        '<div class="bar"><i style="width:' + ts.result.pct + '%"></i></div></div>';
      html += '<div class="mini">' + nWord(ts.result.ok) + ' مطابق من ' + nWord(ts.result.total) +
        (ts.result.near ? ' · ' + nWord(ts.result.near) + ' قريب' : '') + '.</div>';
      if (ts.result.extra.length) {
        html += '<div class="mini" style="color:#ffb3b3;margin-top:6px">كلمات سمعتها ومش في الآية: ' + esc(ts.result.extra.join('، ')) + '</div>';
      }
      html += '<div class="legend"><span><b style="color:#b9f5a5">أخضر</b> مطابق</span>' +
        '<span><b style="color:#ffd875">أصفر</b> قريب</span>' +
        '<span><b style="color:#ffd0d0">أحمر</b> ناقص أو مختلف</span></div>';
    }

    html += '<div class="divider"></div>';
    if (byEar) {
      html += '<div class="mini" style="line-height:1.8;color:#ffd875">التصحيح بالسمع محتاج إنترنت.</div>' +
        '<div class="mini muted" style="line-height:1.8">ده مساعد سماع آلي بيقارن اللي المتصفح سمعه ' +
        (isRange ? 'بنص الآيات اللي اخترتها' : (isSurah ? 'بنص السورة' : 'بنص الآية')) + '. ' +
        'مش حكم على التجويد ولا على دقة حفظك: التعرف على الكلام بيغلط لوحده، ولو الكلمة اتعلّمت بأحمر ' +
        'ممكن تكون هي اللي سمعها غلط.</div>';
    } else {
      html += '<div class="mini muted" style="line-height:1.8">التصحيح بيقارن اللي بتكتبه بنص الآية كلمة كلمة. ' +
        'عايز تسمّع بصوتك؟ دوس «بالسمع» فوق واختار آية واحدة أو من آية لآية أو السورة كلها — بيشتغل بإنترنت.</div>';
    }
    html += '</div>' + CREDIT;
    return html;
  }

  function toast(msg) {
    var t = document.createElement('div');
    t.textContent = msg;
    t.style.cssText = 'position:fixed;left:50%;top:calc(128px + env(safe-area-inset-top));transform:translateX(-50%);background:#12605a;color:#fff;padding:11px 18px;border-radius:999px;font-size:13px;z-index:99;box-shadow:0 6px 20px rgba(0,0,0,.35);max-width:88vw;text-align:center;pointer-events:none';
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 1900);
  }

  /* ================= الورد اليومي ================= */
  function dayKey(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
  }
  function wirdState() {
    if (!prefs.wird || typeof prefs.wird !== 'object') {
      prefs.wird = { amount: 5, s: 1, a: 1, lastDone: null, streak: 0, time: '20:00' };
    }
    var w = prefs.wird;
    if (!w.amount) w.amount = 5;
    if (!w.s) w.s = 1;
    if (!w.a) w.a = 1;
    if (!w.time) w.time = '20:00';
    return w;
  }
  function wirdRange() {
    var w = wirdState();
    var s = w.s, a = w.a, left = w.amount;
    var from = { s: s, a: a }, to = { s: s, a: a };
    var guard = 0;
    while (left > 0 && guard++ < 200) {
      var n = ayahsOf(s).length || 1;
      var take = Math.min(left, n - a + 1);
      to = { s: s, a: a + take - 1 };
      left -= take;
      if (left > 0) {
        s = s + 1; a = 1;
        if (s > 114) { to = { s: 114, a: ayahsOf(114).length }; break; }
      }
    }
    return { from: from, to: to };
  }
  function wirdDoneToday() { return wirdState().lastDone === dayKey(); }
  function wirdComplete() {
    var w = wirdState();
    var r = wirdRange();
    var ns = r.to.s, na = r.to.a + 1;
    if (na > (ayahsOf(ns).length || 1)) { ns = ns + 1; na = 1; }
    if (ns > 114) { ns = 1; na = 1; }
    var yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
    var prev = w.lastDone;
    w.streak = (prev === dayKey(yesterday)) ? (w.streak || 0) + 1 : 1;
    w.lastDone = dayKey();
    w.s = ns; w.a = na;
    savePrefs();
    render();
    toast('تم ورد النهاردة · ' + (w.streak) + ' يوم ورا بعض');
  }
  function wirdHTML() {
    var w = wirdState();
    var r = wirdRange();
    var done = wirdDoneToday();
    var fromN = surahMeta(r.from.s).ar + ' · آية ' + r.from.a;
    var toN = surahMeta(r.to.s).ar + ' · آية ' + r.to.a;
    var range = r.from.s === r.to.s
      ? (surahMeta(r.from.s).ar + ' · من آية ' + r.from.a + ' لآية ' + r.to.a)
      : (fromN + ' ← ' + toN);
    var now = new Date();
    var hm = two(now.getHours()) + ':' + two(now.getMinutes());
    var past = hm >= w.time;
    var html = '<div class="card wird' + (done ? ' done' : '') + '">' +
      '<div class="row between" style="margin-bottom:6px">' +
      '<b>' + I('book') + ' ورد النهاردة</b>' +
      '<button class="btn sm ghost" data-act="wird-set">تعديل</button></div>' +
      '<div class="mini">' + esc(range) + ' · ' + nAya(w.amount) + ' كل يوم</div>';
    if (done) {
      html += '<div class="row between" style="margin-top:8px"><span class="badge green">' + I('check') + ' خلصت ورد النهاردة</span>' +
        '<span class="mini">' + w.streak + ' يوم ورا بعض</span></div>';
    } else {
      if (past) html += '<div class="mini" style="color:#ffd875;margin-top:6px">' + I('bell') + ' الوقت اللي حددته فات — باقي وردك.</div>';
      html += '<div class="row" style="gap:8px;margin-top:10px">' +
        '<button class="btn sm gold grow" data-act="wird-open">افتح الورد</button>' +
        '<button class="btn sm ghost grow" data-act="wird-done">خلصته</button></div>';
    }
    html += '<div class="mini muted" style="margin-top:8px">التنبيه جوه التطبيق بس — مش إشعار بره التطبيق، ومش هيوصلك لو التطبيق مقفول.</div>' +
      '</div>';
    return html;
  }
  function wirdSheet() {
    var w = wirdState();
    return '<h3>إعداد الورد</h3>' +
      '<label class="field"><span>كام آية كل يوم</span><select id="wAmount">' +
      [3, 5, 10, 20, 50].map(function (n) { return '<option value="' + n + '"' + (w.amount === n ? ' selected' : '') + '>' + nAya(n) + '</option>'; }).join('') +
      '</select></label>' +
      '<label class="field"><span>وقت التنبيه (جوه التطبيق)</span><input id="wTime" type="time" value="' + esc(w.time) + '"></label>' +
      '<label class="field"><span>يبدأ من سورة</span><select id="wSurah">' +
      SURAHS.map(function (s) { return '<option value="' + s.n + '"' + (s.n === w.s ? ' selected' : '') + '>' + esc(s.ar) + '</option>'; }).join('') +
      '</select></label>' +
      '<div class="mini muted" style="margin-bottom:12px">التنبيه بيظهر جوه التطبيق لما تفتحه بعد الوقت اللي تحدده. مفيش إشعارات بره التطبيق.</div>' +
      '<div class="actions"><button class="btn ghost" data-act="close-about">إلغاء</button><button class="btn primary" data-act="wird-save">حفظ</button></div>';
  }

  /* ================= الصلاة والقبلة ================= */
  var CITIES = [
    { n: 'القاهرة', lat: 30.0444, lon: 31.2357 },
    { n: 'الجيزة', lat: 30.0131, lon: 31.2089 },
    { n: 'الإسكندرية', lat: 31.2001, lon: 29.9187 },
    { n: 'المنصورة', lat: 31.0409, lon: 31.3785 },
    { n: 'طنطا', lat: 30.7885, lon: 31.0019 },
    { n: 'أسيوط', lat: 27.1809, lon: 31.1837 },
    { n: 'المنيا', lat: 28.1099, lon: 30.7503 },
    { n: 'سوهاج', lat: 26.5591, lon: 31.6957 },
    { n: 'الأقصر', lat: 25.6872, lon: 32.6396 },
    { n: 'أسوان', lat: 24.0889, lon: 32.8998 },
    { n: 'بورسعيد', lat: 31.2653, lon: 32.3019 },
    { n: 'السويس', lat: 29.9668, lon: 32.5498 },
    { n: 'الإسماعيلية', lat: 30.5965, lon: 32.2715 },
    { n: 'الغردقة', lat: 27.2579, lon: 33.8116 },
    { n: 'شرم الشيخ', lat: 27.9158, lon: 34.3299 },
    { n: 'مكة المكرمة', lat: 21.4225, lon: 39.8262 },
    { n: 'المدينة المنورة', lat: 24.5247, lon: 39.5692 },
    { n: 'الرياض', lat: 24.7136, lon: 46.6753 },
    { n: 'جدة', lat: 21.4858, lon: 39.1925 },
    { n: 'دبي', lat: 25.2048, lon: 55.2708 },
    { n: 'الكويت', lat: 29.3759, lon: 47.9774 },
    { n: 'الدوحة', lat: 25.2854, lon: 51.5310 },
    { n: 'عمّان', lat: 31.9539, lon: 35.9106 },
    { n: 'بيروت', lat: 33.8938, lon: 35.5018 },
    { n: 'بغداد', lat: 33.3152, lon: 44.3661 },
    { n: 'الخرطوم', lat: 15.5007, lon: 32.5599 },
    { n: 'لندن', lat: 51.5074, lon: -0.1278 },
    { n: 'نيويورك', lat: 40.7128, lon: -74.0060 }
  ];
  var NAMES = { fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };
  var ORDER = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
  var salatTick = null;
  var compassData = { heading: null, ok: false };

  function tzOffset() { return -new Date().getTimezoneOffset() / 60; }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function clockStr(h) {
    if (h === null || h === undefined) return '--:--';
    var m = Math.round(h * 60);
    var hh = Math.floor(m / 60) % 24, mm = m % 60;
    var suffix = hh < 12 ? 'ص' : 'م';
    var h12 = hh % 12; if (h12 === 0) h12 = 12;
    return h12 + ':' + two(mm) + ' ' + suffix;
  }
  function todayTimes() {
    var d = new Date();
    var loc = prefs.loc || CITIES[0];
    var t = window.Prayer.times({
      lat: loc.lat, lon: loc.lon, tz: tzOffset(),
      year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate(),
      method: prefs.method || 'egypt'
    });
    t.dateLabel = d.getDate() + ' ' + MONTHS_AR[d.getMonth()];
    t.city = loc.n;
    return t;
  }
  var MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  function nextPrayer(t) {
    var now = new Date();
    var cur = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
    for (var i = 0; i < ORDER.length; i++) {
      var k = ORDER[i];
      if (t[k] !== null && t[k] > cur) return { key: k, at: t[k], inHours: t[k] - cur };
    }
    return { key: 'fajr', at: t.fajr, inHours: t.fajr + 24 - cur, tomorrow: true };
  }
  var F_HOUR = ['ساعة واحدة', 'ساعتين', 'ساعات', 'ساعة'];
  var F_MINS = ['دقيقة واحدة', 'دقيقتين', 'دقائق', 'دقيقة'];
  function nHour(n) { n = Math.round(Number(n) || 0); if (n === 1 || n === 2) return plural(n, F_HOUR); return n + ' ' + plural(n, F_HOUR); }
  function nMins(n) { n = Math.round(Number(n) || 0); if (n === 1 || n === 2) return plural(n, F_MINS); return n + ' ' + plural(n, F_MINS); }
  function untilStr(h) {
    var mins = Math.max(0, Math.round(h * 60));
    var hh = Math.floor(mins / 60), mm = mins % 60;
    if (hh <= 0) return 'فاضل ' + nMins(mm);
    return 'فاضل ' + nHour(hh) + ' و' + nMins(mm);
  }

  function qiblaDeg() {
    var loc = prefs.loc || CITIES[0];
    return window.Prayer.qibla(loc.lat, loc.lon);
  }

  /* ================= تنبيهات الصلاة والصيام ================= */
  var PRAYER_KEYS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  /* أصوات الأذان المرفقة — كل واحد له قناته وصوته في أندرويد */
  var ADHAN_SOUNDS = [
    { k: 'fakhri', name: 'صباح فخري', note: 'ويكيميديا كومنز — ملكية عامة · 2:38', file: 'adhan_fakhri.mp3' },
    { k: 'beautiful', name: 'أذان جميل', note: 'ويكيميديا كومنز — CC0 · 2:34', file: 'adhan_beautiful.mp3' },
    { k: 'cc0', name: 'عاقب عزيز', note: 'ويكيميديا كومنز — CC0', file: 'adhan.mp3' },
    { k: 'voice', name: 'أذان وإقامة بصوت واحد', note: 'صوت القناة — الإقامة بصيغتها الكاملة', file: 'adhan_voice.mp3' }
  ];
  var FAST_DEFAULT = { fajr: 20, dhuhr: 15, asr: 15, maghrib: 5, isha: 15 };

  /* معاينة الصوت جوه التطبيق: على مسار الوسائط، مش على قناة الإشعارات */
  var pvAudio = null, pvBtn = null;
  function pvReset() {
    if (pvBtn) { pvBtn.innerHTML = '&#9654;'; pvBtn.classList.remove('gold'); }
    pvBtn = null; pvAudio = null;
  }
  function pvStop() {
    if (pvAudio) { try { pvAudio.pause(); } catch (e) {} }
    pvReset();
  }
  function pvMsg(btn, txt) {
    try {
      var box = btn && btn.parentNode ? btn.parentNode.querySelector('.pvmsg') : null;
      if (box) { box.textContent = txt || ''; box.hidden = !txt; }
      else if (txt) alert(txt);
    } catch (e) {}
  }
  function pvPlay(btn, file) {
    if (pvAudio && pvBtn === btn) { pvStop(); return; }
    pvStop();
    pvMsg(btn, '');
    try { if (window.APP_AUDIO && !window.APP_AUDIO.paused) window.APP_AUDIO.pause(); } catch (e) {}
    var a = new Audio('sounds/' + file);
    a.preload = 'auto';
    a.volume = 0.85;
    pvAudio = a; pvBtn = btn;
    btn.innerHTML = '&#9632;';
    btn.classList.add('gold');
    a.onended = function () { if (pvAudio === a) pvReset(); };
    a.onerror = function () { if (pvAudio === a) { pvReset(); pvMsg(btn, 'مش قادر أشغّل الصوت ده'); } };
    try {
      var p = a.play();
      if (p && p.catch) p.catch(function () { if (pvAudio === a) { pvReset(); pvMsg(btn, 'التشغيل محتاج دوسة تانية'); } });
    } catch (e) { pvReset(); pvMsg(btn, 'المتصفح مش بيشغّل الصوت ده'); }
  }

  function remPrefs() {
    if (!prefs.rem || typeof prefs.rem !== 'object') prefs.rem = {};
    var r = prefs.rem;
    if (typeof r.on !== 'number') r.on = 1;
    if (r.sound !== 'cc0' && r.sound !== 'fakhri' && r.sound !== 'voice' && r.sound !== 'beautiful' && r.sound !== 'import') r.sound = 'fakhri';
    /* الافتراضي بقى أذان حقيقي — مرة واحدة، وبعد كده اختياره هو اللي يمشي */
    if (!r.soundPicked) { r.sound = 'fakhri'; r.soundPicked = 0; }
    if (!r.adhan || typeof r.adhan !== 'object') r.adhan = {};
    PRAYER_KEYS.forEach(function (k) { if (typeof r.adhan[k] !== 'number') r.adhan[k] = 1; });
    if (!r.iqama || typeof r.iqama !== 'object') r.iqama = {};
    if (typeof r.iqama.on !== 'number') r.iqama.on = 1;
    if (!r.iqama.off || typeof r.iqama.off !== 'object') r.iqama.off = {};
    PRAYER_KEYS.forEach(function (k) { if (typeof r.iqama.off[k] !== 'number') r.iqama.off[k] = FAST_DEFAULT[k]; });
    if (!r.fast || typeof r.fast !== 'object') r.fast = {};
    if (typeof r.fast.ramadan !== 'number') r.fast.ramadan = 1;
    if (typeof r.fast.monThu !== 'number') r.fast.monThu = 0;
    if (typeof r.fast.white !== 'number') r.fast.white = 0;
    if (!r.fast.when) r.fast.when = 'evening';
    if (typeof r.fast.eveHour !== 'number' || r.fast.eveHour < 18 || r.fast.eveHour > 23) r.fast.eveHour = 21;
    /* هو اختار التنبيه بالليل قبل الفجر — بننقله مرة واحدة، وبعدها اختياره هو اللي يمشي */
    if (!r.fast.eveMig) { r.fast.when = 'evening'; r.fast.eveMig = 1; }
    if (typeof r.fast.ashura !== 'number') r.fast.ashura = 0;
    if (typeof r.fast.arafah !== 'number') r.fast.arafah = 0;
    if (typeof r.fast.shawwal !== 'number') r.fast.shawwal = 0;
    if (typeof r.fast.suhoor !== 'number') r.fast.suhoor = 1;
    if (typeof r.fast.imsak !== 'number') r.fast.imsak = 1;
    if (typeof r.fast.iftar !== 'number') r.fast.iftar = 1;
    if (typeof r.fast.lead !== 'number' || r.fast.lead <= 0) r.fast.lead = 45;
    return r;
  }

  function hasRemBridge() { return !!(window.NoorApp && window.NoorApp.setReminders); }

  /* التقويم الهجري: أم القرى من المتصفح نفسه، ولو مش متاح نستخدم الخوارزمية الجدولية.
     الحساب تقريبي — ممكن يفرق يوم عن الرؤية، وعشان كده فيه تصحيح ±يوم للمستخدم. */
  var HIJRI_MONTHS_AR = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة',
    'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];
  var _hijriFmt = null;

  function hijriFmt() {
    if (_hijriFmt === null) {
      try {
        _hijriFmt = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', {
          day: 'numeric', month: 'numeric', year: 'numeric'
        });
      } catch (e) { _hijriFmt = false; }
    }
    return _hijriFmt || null;
  }

  /* تصحيح المستخدم لبداية الشهر: -٢ لـ +٢ يوم */
  function hijriAdjDays() {
    var a = Number(prefs.hijriAdj);
    if (!a) return 0;
    a = Math.round(a);
    return a < -2 ? -2 : (a > 2 ? 2 : a);
  }

  function hijriOf(dt) {
    var adj = hijriAdjDays();
    var d0 = adj ? new Date(dt.getTime() + adj * 86400000) : dt;
    var f = hijriFmt();
    if (f) {
      try {
        var parts = f.formatToParts(d0), o = {};
        parts.forEach(function (p) { if (p.type !== 'literal') o[p.type] = p.value; });
        var hm = parseInt(o.month, 10), hd = parseInt(o.day, 10), hy = parseInt(o.year, 10);
        if (hm >= 1 && hm <= 12 && hd >= 1 && hd <= 30 && hy > 1300) return { y: hy, m: hm, d: hd };
      } catch (e) {}
    }
    return hijriTabular(d0);
  }

  /* الخوارزمية الجدولية — احتياطي لو المتصفح مش فيه تقويم أم القرى */
  function hijriTabular(dt) {
    var d = dt.getDate(), m = dt.getMonth() + 1, y = dt.getFullYear();
    var jd = Math.floor((1461 * (y + 4800 + Math.floor((m - 14) / 12))) / 4)
      + Math.floor((367 * (m - 2 - 12 * Math.floor((m - 14) / 12))) / 12)
      - Math.floor((3 * Math.floor((y + 4900 + Math.floor((m - 14) / 12)) / 100)) / 4)
      + d - 32075;
    var l = jd - 1948440 + 10632;
    var n = Math.floor((l - 1) / 10631);
    l = l - 10631 * n + 354;
    var j = Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) + Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
    l = l - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) - Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
    var hm2 = Math.floor((24 * l) / 709);
    var hd2 = l - Math.floor((709 * hm2) / 24);
    return { y: 30 * n + j - 30, m: hm2, d: hd2 };
  }

  function hijriText(h) {
    if (!h) return '';
    return arNum(h.d) + ' ' + (HIJRI_MONTHS_AR[h.m - 1] || '') + ' ' + arNum(h.y) + ' هـ';
  }

  function timesOn(dt) {
    var loc = prefs.loc || CITIES[0];
    return window.Prayer.times({
      lat: loc.lat, lon: loc.lon, tz: tzOffset(),
      year: dt.getFullYear(), month: dt.getMonth() + 1, day: dt.getDate(),
      method: prefs.method || 'egypt'
    });
  }
  function atHour(dt, h) {
    if (h === null || h === undefined) return null;
    var t = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate(), 0, 0, 0, 0);
    return t.getTime() + Math.round(h * 3600000);
  }

  /* جدول الأيام الجاية: أذان وإقامة وصيام */
  function buildSchedule(days) {
    var r = remPrefs();
    var out = [];
    var n = (r.on ? (days || 7) : 0);
    var now = Date.now();
    for (var i = 0; i < n; i++) {
      var dt = new Date();
      dt.setDate(dt.getDate() + i);
      dt.setHours(0, 0, 0, 0);
      var t = timesOn(dt);
      var stamp = dt.getFullYear() + two(dt.getMonth() + 1) + two(dt.getDate());
      PRAYER_KEYS.forEach(function (k) {
        var at = atHour(dt, t[k]);
        if (!at) return;
        if (r.adhan[k]) out.push({ id: 'a-' + stamp + '-' + k, kind: 'adhan', dk: r.sound, label: NAMES[k], at: at });
        var off = Number(r.iqama.off[k]) || 0;
        if (r.iqama.on && off > 0) {
          out.push({ id: 'i-' + stamp + '-' + k, kind: 'iqama', dk: 'voice', label: NAMES[k], at: at + off * 60000 });
        }
      });
      /* الصيام: رمضان له سحور وإمساك وإفطار، والمستحب له تنبيه بالليل أو مع الفجر */
      var fajrAt = atHour(dt, t.fajr);
      var maghribAt = atHour(dt, t.maghrib);
      if (r.fast.ramadan && hijriOf(dt).m === 9) {
        var lead = Number(r.fast.lead) || 45;
        if (r.fast.suhoor && fajrAt) out.push({ id: 'fs-' + stamp, kind: 'fasting', label: 'السحور — فاضل ' + minsWord(lead), at: fajrAt - lead * 60000 });
        if (r.fast.imsak && fajrAt) out.push({ id: 'fm-' + stamp, kind: 'fasting', label: 'الإمساك — فاضل 10 دقايق', at: fajrAt - 10 * 60000 });
        if (r.fast.iftar && maghribAt) out.push({ id: 'fi-' + stamp, kind: 'fasting', label: 'الإفطار — المغرب', at: maghribAt });
      } else {
        var sn = fastDayInfo(dt);
        if (sn.length && fajrAt && r.fast.when === 'fajr') {
          out.push({ id: 'fn-' + stamp, kind: 'fasting', label: sn[0].label + ' — النهاردة', at: fajrAt + 3 * 60000 });
        }
      }
      /* تنبيه بالليل قبل يوم صيام مستحب (مش قبل رمضان — السحور بيغطيه) */
      if (r.fast.when !== 'fajr') {
        var tmw = addDays(dt, 1);
        var snT = fastDayInfo(tmw);
        if (snT.length && !(r.fast.ramadan && hijriOf(tmw).m === 9)) {
          out.push({ id: 'fe-' + stamp, kind: 'fasting', label: 'بكرة ' + snT[0].label, at: atHour(dt, Number(r.fast.eveHour) || 21) });
        }
      }
    }
    out = out.filter(function (e) { return e.at > now + 60000; });
    /* الذكر: بنحسب الميزانية بعد الصلوات، عشان إجمالي المنبهات يفضل في حدود ٤٠٠.
       قبل كده كان ٦٠ حدث بس، فكان الذكر بيخلص بعد ١٠ ساعات وينقطع باقي اليوم. */
    var budget = 400 - out.length - 4;
    if (budget < 40) budget = 40;
    if (budget > 320) budget = 320;
    var dz = buildDhikrEvents(budget);
    for (var zi = 0; zi < dz.length; zi++) out.push(dz[zi]);
    return out.sort(function (a, b) { return a.at - b.at; });
  }

  function pushReminders() {
    if (!hasRemBridge()) return 0;
    var evs = buildSchedule(14);
    try { return Number(window.NoorApp.setReminders(JSON.stringify({ events: evs }))) || 0; } catch (e) { return 0; }
  }

  function remStatus() {
    if (!hasRemBridge() || !window.NoorApp.reminderStatus) return null;
    try { return JSON.parse(window.NoorApp.reminderStatus()); } catch (e) { return null; }
  }

  var WDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

  /* الحالة الكاملة من التطبيق: الأذونات + قناة الصوت + المنبهات + أقرب منبه */
  function remDiag() {
    if (!window.NoorApp || !window.NoorApp.diag) return null;
    try { return JSON.parse(window.NoorApp.diag()); } catch (e) { return null; }
  }

  function clockText(ts) {
    var d = new Date(ts), h = d.getHours(), m = d.getMinutes();
    var ap = h < 12 ? 'ص' : 'م', h12 = h % 12;
    if (h12 === 0) h12 = 12;
    return arNum(h12) + ':' + two(m) + ' ' + ap;
  }

  function whenText(ts) {
    if (!ts) return '';
    var d = new Date(ts), n = new Date();
    var day;
    if (d.toDateString() === n.toDateString()) day = 'النهاردة';
    else if (d.toDateString() === new Date(n.getTime() + 86400000).toDateString()) day = 'بكرة';
    else day = WDAYS[d.getDay()] + ' ' + arNum(d.getDate()) + '/' + arNum(d.getMonth() + 1);
    return day + ' ' + clockText(ts);
  }

  function diagRow(label, ok, good, bad, act) {
    return '<div class="frow"><div style="min-width:0"><b style="font-size:12.5px">' + label + '</b>' +
      '<div class="mini" style="color:' + (ok ? '#b9f5a5' : '#ffd875') + '">' + (ok ? good : bad) + '</div></div>' +
      (ok ? '' : '<button class="btn sm gold" data-act="' + act + '">اظبطها</button>') + '</div>';
  }

  /* شاشة الفحص: بتقول الحقيقة عن كل حلقة في السلسلة */
  function diagBlock() {
    var d = remDiag();
    var r = remPrefs();
    if (!d) return '';
    var ch = null;
    try { ch = window.NoorApp.chanState ? JSON.parse(window.NoorApp.chanState('adhan', r.sound)) : null; } catch (e) { ch = null; }
    var html = '<div class="divider"></div><div class="row between" style="margin-bottom:6px">' +
      '<b style="font-size:13px">فحص التنبيهات</b><span class="mini muted">' + esc(d.dev || '') + '</span></div>';

    html += diagRow('الإشعارات', !!d.notif, 'مسموحة', 'مقفولة — التنبيه مش هيبان', 'rem-ask-notif');
    html += diagRow('المنبهات الدقيقة', !!d.exact, 'مسموحة — التنبيه في وقته', 'مش مسموحة — أندرويد ممكن يأخر التنبيه أو يمنعه', 'rem-ask-exact');
    html += diagRow('توفير البطارية', !!d.battery, 'التطبيق مستثنى', 'مش مستثنى — ريل مي ممكن توقف التطبيق', 'rem-ask-batt');
    if (ch) {
      html += diagRow('قناة صوت الأذان', ch.imp > 0, 'مفتوحة', 'مقفولة من إعدادات النظام', 'rem-chan');
    }
    var sg = d.stats || {};
    var dk = dhikrPrefs();
    /* خدمة الخلفية الاختيارية */
    html += '<div class="frow"><div style="min-width:0"><b style="font-size:12.5px">شغال في الخلفية دايمًا</b>' +
      '<div class="mini" style="color:' + (d.keep ? '#b9f5a5' : '#8f9b95') + '">' +
      (d.keep
        ? 'شغّال — إشعار ثابت تحت، والتطبيق مش بيتقفل'
        : 'اختياري: إشعار ثابت في شريط الحالة وبطارية أكتر شوية، ومقابلها ريل مي مش بتوقف التطبيق') +
      '</div></div><button class="btn sm ' + (d.keep ? 'ghost' : 'gold') + '" data-act="rem-keep">' +
      (d.keep ? 'وقّفه' : 'شغّله') + '</button></div>';

    html += '<div class="frow"><div style="min-width:0"><b style="font-size:12.5px">آخر تنبيه رنّ</b>' +
      '<div class="mini muted">' +
      (d.lastFired ? (whenText(d.lastFired) + (d.lastFiredLabel ? ' — ' + esc(d.lastFiredLabel) : '')) : 'لسه مسجلناش تنبيه') +
      '</div></div></div>';
    if (d.exit === 'user') {
      html += '<div class="mini" style="margin-top:6px;line-height:1.8;color:#ffd875">' +
        'التطبيق كان متوقف قسريًا من إعدادات الموبايل — الإيقاف القسري بيلغي كل المنبهات. رجّعتها دلوقتي، ' +
        'وأي إيقاف قسري بعد كده محتاج تفتح التطبيق مرة.</div>';
    }

    html += '<div class="frow"><div style="min-width:0"><b style="font-size:12.5px">المنبهات المتظبطة</b>' +
      '<div class="mini muted">أذان ' + arNum(sg.adhan || 0) + ' · إقامة ' + arNum(sg.iqama || 0) +
      ' · ذكر ' + arNum(sg.dhikr || 0) + (sg.fasting ? (' · صيام ' + arNum(sg.fasting)) : '') + '</div>' +
      (d.nextAt ? '<div class="mini muted">الجاي: ' + whenText(d.nextAt) + ' — ' + esc(d.nextLabel || '') + '</div>' : '') +
      '</div></div>';

    /* الذكر له سطر لوحده: عدّاده وميعاده، عشان يبان إنه متظبط ولا لأ */
    var dzLine;
    if (!dk.on) dzLine = 'التنبيه مقفول — شغّله من تبويب المزيد';
    else if (sg.nextDhikr) dzLine = arNum(sg.dhikr || 0) + ' متظبط · الجاي ' + whenText(sg.nextDhikr);
    else dzLine = 'مفيش تنبيه ذكر متظبط — بره الساعات المسموحة';
    html += '<div class="frow"><div style="min-width:0"><b style="font-size:12.5px">تنبيه الذكر</b>' +
      '<div class="mini" style="color:' + (sg.nextDhikr ? '#b9f5a5' : '#ffd875') + '">' + dzLine + '</div>' +
      (dk.on ? '<div class="mini muted">كل ' + dzEveryLabel(dk.every) + '، من ' + hourLabel(dk.from) + ' لـ ' + hourLabel(dk.to) + '</div>' : '') +
      '</div><button class="btn sm ghost" data-act="rem-t-dz">جرّب ذكر</button></div>';

    html += '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">' +
      '<button class="btn sm gold" data-act="rem-t-alarm">جرّب منبه بعد ١٠ ثواني</button>' +
      '<button class="btn sm ghost" data-act="rem-t-now" data-kind="adhan" data-key="' + r.sound + '">جرّب إشعار دلوقتي</button>' +
      '</div>';
    html += '<div class="mini muted" style="margin-top:6px;line-height:1.8">زرار «جرّب منبه» بيحط منبه حقيقي زي منبه الفجر بالظبط. ' +
      'اقفل الشاشة واستنى ١٠ ثواني — لو رن يبقى المنبه شغال، ولو مرنش يبقى الموبايل واقفله.</div>';

    html += '<div class="divider"></div><b style="font-size:13px">ريل مي / أوبو</b>' +
      '<div class="mini muted" style="margin:4px 0 6px;line-height:1.9">' +
      'ريل مي بتقفل التطبيقات اللي في الخلفية، فلازم تعمل التلاتة دول مرة واحدة:' +
      '<div style="margin-top:4px">التشغيل التلقائي: اسمح للتطبيق.</div>' +
      '<div>البطارية: خلّيها على «السماح بالنشاط في الخلفية» أو «بدون قيود».</div>' +
      '<div>قفل التطبيق: افتح قائمة التطبيقات الأخيرة، اضغط مطوّل على التطبيق، واقفله بقفل 🔒.</div></div>' +
      '<div class="row" style="gap:6px;flex-wrap:wrap">' +
      '<button class="btn sm ghost" data-act="rem-auto">التشغيل التلقائي</button>' +
      '<button class="btn sm ghost" data-act="rem-ask-batt">البطارية</button>' +
      '</div>';
    return html;
  }

  function remCard() {
    var r = remPrefs();
    var st = remStatus();
    var html = '<div class="card"><h2>' + I('bell') + ' تنبيهات الصلاة والصيام</h2>';
    if (!hasRemBridge()) {
      return html + '<div class="mini muted" style="line-height:1.8">التنبيهات بتشتغل جوه التطبيق المثبّت على الموبايل. افتح الصفحة من التطبيق عشان تظبطها.</div></div>';
    }
    if (st) {
      var bad = [];
      if (!st.notif) bad.push('الإشعارات مقفولة');
      if (!st.exact) bad.push('المنبهات الدقيقة مش مسموحة');
      if (!st.battery) bad.push('البطارية ممكن تأخر التنبيه');
      html += '<div class="mini" style="margin-bottom:8px;line-height:1.9">' +
        (bad.length ? '<b style="color:#ffd875">' + bad.join(' · ') + '</b>' : '<b style="color:#b9f5a5">كل الأذونات مظبوطة</b>') +
        ' · ' + arNum(st.armed || 0) + ' تنبيه متظبط</div>';
      html += '<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:10px">';
      if (!st.notif) html += '<button class="btn sm gold" data-act="rem-ask-notif">اسمح بالإشعارات</button>';
      if (!st.exact) html += '<button class="btn sm gold" data-act="rem-ask-exact">اسمح بالمنبهات الدقيقة</button>';
      if (!st.battery) html += '<button class="btn sm ghost" data-act="rem-ask-batt">استثني من توفير البطارية</button>';
      html += '</div>';
    }
    html += diagBlock();
    html += '<div class="row between" style="margin-bottom:6px"><b style="font-size:13px">الأذان</b>' +
      '<span class="mini muted">صوت الأذان مع كل صلاة</span></div>';
    html += '<div class="ptimes">';
    PRAYER_KEYS.forEach(function (k) {
      html += '<div class="ptime' + (r.adhan[k] ? ' on' : '') + '" data-act="rem-adhan" data-k="' + k + '" style="cursor:pointer">' +
        '<span>' + NAMES[k] + '</span><b>' + (r.adhan[k] ? '🔔' : '🔕') + '</b></div>';
    });
    html += '</div>';

    html += '<div class="row between" style="margin:12px 0 6px"><b style="font-size:13px">الإقامة بعد الأذان</b>' +
      '<span class="mini muted">دقيقة لكل صلاة</span></div>';
    html += '<div class="row" style="gap:6px;flex-wrap:wrap">';
    PRAYER_KEYS.forEach(function (k) {
      html += '<label class="mini" style="flex:1;min-width:96px">' + NAMES[k] +
        '<select data-rem-off="' + k + '" style="width:100%;margin-top:4px">' +
        [0, 5, 10, 15, 20, 25, 30, 35, 40].map(function (m) {
          return '<option value="' + m + '"' + (Number(r.iqama.off[k]) === m ? ' selected' : '') + '>' +
            (m === 0 ? 'مقفولة' : arNum(m) + ' دقيقة') + '</option>';
        }).join('') + '</select></label>';
    });
    html += '</div>';

    html += '<div class="divider"></div><b style="font-size:13px">صوت الأذان</b>' +
      '<div class="mini muted" style="margin:2px 0 8px">الإقامة بتتقرأ بصيغتها الكاملة بنفس الصوت المختار.</div>';
    ADHAN_SOUNDS.forEach(function (sd) {
      html += '<div class="frow"><div style="min-width:0"><b>' + esc(sd.name) + '</b>' +
        '<div class="mini muted">' + esc(sd.note) + '</div></div>' +
        '<div class="row" style="gap:5px;flex:0 0 auto">' +
        '<button class="btn sm ghost" data-act="pv" data-snd="' + sd.file + '" aria-label="اسمع الأذان">&#9654;</button>' +
        '<span class="pvmsg mini" hidden></span>' +
        '<button class="btn sm ' + (r.sound === sd.k ? 'gold' : 'ghost') + '" data-act="snd-adhan" data-k="' + sd.k + '">' +
        (r.sound === sd.k ? 'مختار' : 'اختار') + '</button></div></div>';
    });
    /* أذان من ملف المستخدم */
    var imp = null;
    try { imp = window.NoorApp && window.NoorApp.adhanImportState ? JSON.parse(window.NoorApp.adhanImportState()) : null; } catch (e) { imp = null; }
    var impName = imp && imp.has ? (imp.name || 'ملفك') : '';
    html += '<div class="frow"><div style="min-width:0"><b>أذان من ملفك</b>' +
      '<div class="mini muted">' + (impName ? ('مختار: ' + esc(impName)) : 'اختار ملف صوت من الموبايل') + '</div></div>' +
      '<div class="row" style="gap:5px;flex:0 0 auto">' +
      (impName ? '<button class="btn sm ghost" data-act="pv" data-snd="import.mp3" aria-label="اسمع الأذان">&#9654;</button>' : '') +
      '<span class="pvmsg mini" hidden></span>' +
      '<button class="btn sm ' + (r.sound === 'import' && impName ? 'gold' : 'ghost') + '" data-act="snd-import">' +
      (impName ? (r.sound === 'import' ? 'مختار' : 'اختار') : 'اختار ملف') + '</button></div></div>';
    html += '<div class="row" style="gap:6px;margin-top:8px">' +
      '<button class="btn sm ghost grow" data-act="pv" data-snd="iqama.mp3">&#9654; اسمع الإقامة</button>' +
      '<span class="pvmsg mini" hidden></span></div>';

    html += '<div class="divider"></div>' +
      '<div class="row between" style="gap:8px"><div style="min-width:0"><b style="font-size:13px">الصيام</b>' +
      '<div class="mini muted">تذكير السحور والإفطار وقضاء الأيام</div></div>' +
      '<button class="btn sm gold" data-act="fast-go">قسم الصيام</button></div>';

    html += '<div class="mini muted" style="margin-top:10px;line-height:1.9">' +
      'التنبيه بيشتغل والتطبيق مقفول. الصوت بيطلع على مسار المنبه، فمش بيتأثر بوضع الصامت — بس وضع عدم الإزعاج لازم يكون مسامح بالمنبهات. ' +
      'التقويم الهجري هنا حسابي وممكن يفرق يوم عن الرؤية، فالأيام البيض ورمضان تأكيدهم من التقويم الرسمي.</div>';
    html += '</div>';
    return html;
  }

  /* ================= الصيام ================= */
  function addDays(dt, n) { return new Date(dt.getTime() + n * 86400000); }
  function startOfDay(dt) { var d = new Date(dt.getTime()); d.setHours(0, 0, 0, 0); return d; }
  function daysUntil(dt) { return Math.round((startOfDay(dt) - startOfDay(new Date())) / 86400000); }
  function daysWord(n) { return n <= 0 ? 'النهاردة' : (n === 1 ? 'بكرة' : 'بعد ' + arNum(n) + ' يوم'); }
  function gregLabel(dt) {
    try { return new Intl.DateTimeFormat('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' }).format(dt); }
    catch (e) { return dt.getDate() + '/' + (dt.getMonth() + 1); }
  }
  function gregShort(dt) { return arNum(dt.getDate()) + '/' + arNum(dt.getMonth() + 1); }
  function hmStr(h) {
    if (h === null || h === undefined) return '--:--';
    var m = Math.round(h * 60);
    return two(Math.floor(m / 60) % 24) + ':' + two(m % 60);
  }
  function minsWord(n) { return arNum(n) + ' دقيقة'; }

  function isRamadanDay(dt) { return hijriOf(dt).m === 9; }

  /* الصيامات المستحبة في اليوم ده، حسب اللي مفعّل في الإعدادات */
  function fastDayInfo(dt) {
    var r = remPrefs(), h = hijriOf(dt), dow = dt.getDay(), out = [];
    if (r.fast.monThu && (dow === 1 || dow === 4)) out.push({ k: 'monThu', label: 'صيام الاثنين والخميس', short: 'الاثنين والخميس' });
    if (r.fast.white && h.d >= 13 && h.d <= 15) out.push({ k: 'white', label: 'صيام الأيام البيض', short: 'الأيام البيض' });
    if (r.fast.ashura && h.m === 1 && h.d === 10) out.push({ k: 'ashura', label: 'صيام عاشوراء', short: 'عاشوراء' });
    if (r.fast.arafah && h.m === 12 && h.d === 9) out.push({ k: 'arafah', label: 'صيام يوم عرفة', short: 'عرفة' });
    if (r.fast.shawwal && h.m === 10 && h.d >= 2 && h.d <= 8) out.push({ k: 'shawwal', label: 'الستة من شوال', short: 'ستة شوال' });
    return out;
  }

  /* أول يوم جاي فيه صيام (رمضان أو مستحب) */
  function nextFastDay() {
    var r = remPrefs();
    for (var i = 1; i < 400; i++) {
      var dt = addDays(startOfDay(new Date()), i);
      if (r.fast.ramadan && isRamadanDay(dt)) return { days: i, label: 'رمضان' };
      var sn = fastDayInfo(dt);
      if (sn.length) return { days: i, label: sn[0].short };
    }
    return null;
  }

  function nextHijriDay(m, d) {
    var base = startOfDay(new Date());
    for (var i = 0; i < 800; i++) {
      var dt = addDays(base, i), h = hijriOf(dt);
      if (h.m === m && h.d === d) return dt;
    }
    return null;
  }
  function nextHijriDom(dom) {
    var base = startOfDay(new Date());
    for (var i = 0; i < 400; i++) {
      var dt = addDays(base, i);
      if (hijriOf(dt).d === dom) return dt;
    }
    return null;
  }
  function nextWeekday(dow) {
    var base = startOfDay(new Date());
    for (var i = 0; i < 8; i++) { var dt = addDays(base, i); if (dt.getDay() === dow) return dt; }
    return null;
  }

  /* الصيام المستحب القادم بالتواريخ الميلادية */
  function sunnahPlan() {
    var out = [];
    var sh = nextHijriDay(10, 2);
    if (sh) out.push({ k: 'shawwal', name: 'الستة من شوال', when: 'من ' + gregLabel(sh) + ' · 6 أيام', dt: sh, note: 'بعد العيد، متتالية أو متفرقة' });
    var ar = nextHijriDay(12, 9);
    if (ar) out.push({ k: 'arafah', name: 'يوم عرفة', when: gregLabel(ar), dt: ar, note: 'يكفّر سنة قبله وسنة بعده — لغير الحاج' });
    var as = nextHijriDay(1, 10);
    if (as) out.push({ k: 'ashura', name: 'عاشوراء', when: gregLabel(as) + ' · ويستحب التاسع معه', dt: as, note: 'يكفّر السنة اللي قبله' });
    var wh = nextHijriDom(13);
    if (wh) out.push({ k: 'white', name: 'الأيام البيض', when: gregLabel(wh) + ' · ' + gregShort(addDays(wh, 1)) + ' · ' + gregShort(addDays(wh, 2)), dt: wh, note: '13 و14 و15 من الشهر الهجري' });
    var mon = nextWeekday(1);
    if (mon) out.push({ k: 'monThu', name: 'الاثنين', when: gregLabel(mon), dt: mon, note: 'كان النبي ﷺ يصومه' });
    var thu = nextWeekday(4);
    if (thu) out.push({ k: 'monThu', name: 'الخميس', when: gregLabel(thu), dt: thu, note: '' });
    return out.filter(function (x) { return !!x.dt; }).sort(function (a, b) { return a.dt - b.dt; });
  }

  /* الديون: أيام فايتة + اللي اتقضى منها */
  function owedState() {
    if (!prefs.owed || typeof prefs.owed !== 'object') prefs.owed = {};
    var o = prefs.owed;
    ['ramadan', 'other'].forEach(function (k) {
      if (!o[k] || typeof o[k] !== 'object') o[k] = {};
      if (typeof o[k].owed !== 'number' || o[k].owed < 0) o[k].owed = 0;
      if (typeof o[k].done !== 'number' || o[k].done < 0) o[k].done = 0;
      if (o[k].done > o[k].owed) o[k].done = o[k].owed;
    });
    return o;
  }
  function owedLeft(o) { return Math.max(0, (o.owed || 0) - (o.done || 0)); }

  /* تقويم رمضان كامل */
  function ramadanSheet() {
    var start = nextHijriDay(9, 1);
    var html = '<h3>تقويم رمضان</h3>';
    if (!start) return html + '<div class="mini muted">مش قادر أحسب التقويم على الجهاز ده.</div>';
    var loc = prefs.loc || CITIES[0];
    html += '<div class="mini muted" style="margin-bottom:8px">محسوب على ' + esc(loc.n) + ' — أول رمضان ' + esc(gregShort(start)) +
      '. الحساب تقريبي وممكن يفرق يوم، فالتأكيد من الرؤية.</div>';
    html += '<div class="ramt"><div class="ramh"><span>رمضان</span><span>الميلادي</span><span>الإمساك</span><span>الإفطار</span></div>';
    for (var i = 0; i < 31; i++) {
      var d = addDays(start, i);
      var h = hijriOf(d);
      if (h.m !== 9) break;
      var t = timesOn(d);
      var imsak = t.fajr === null ? null : t.fajr - 10 / 60;
      html += '<div class="ramr"><span>' + arNum(h.d) + '</span><span>' + gregShort(d) + '</span>' +
        '<span dir="ltr">' + hmStr(imsak) + '</span><span dir="ltr">' + hmStr(t.maghrib) + '</span></div>';
    }
    html += '</div>';
    html += '<div class="mini muted" style="margin-top:10px;line-height:1.8">الإمساك قبل الفجر بـ١٠ دقايق احتياطًا. ' +
      'أندرويد بيمنع الصوت لو الموبايل على صامت أو في وضع عدم الإزعاج.</div>';
    return html;
  }

  /* بطاقة الأذونات — مشتركة بين تنبيهات الصلاة وتنبيهات الصيام */
  function permRow(st) {
    if (!hasRemBridge() || !st) return '';
    var bad = [];
    if (!st.notif) bad.push('الإشعارات مقفولة');
    if (!st.exact) bad.push('المنبهات الدقيقة مش مسموحة');
    if (!st.battery) bad.push('البطارية ممكن تأخر التنبيه');
    var html = '<div class="mini" style="margin-bottom:8px;line-height:1.9">' +
      (bad.length ? '<b style="color:#ffd875">' + bad.join(' · ') + '</b>' : '<b style="color:#b9f5a5">كل الأذونات مظبوطة</b>') +
      ' · ' + arNum(st.armed || 0) + ' تنبيه متظبط</div>';
    html += '<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:10px">';
    if (!st.notif) html += '<button class="btn sm gold" data-act="rem-ask-notif">اسمح بالإشعارات</button>';
    if (!st.exact) html += '<button class="btn sm gold" data-act="rem-ask-exact">اسمح بالمنبهات الدقيقة</button>';
    if (!st.battery) html += '<button class="btn sm ghost" data-act="rem-ask-batt">استثني من توفير البطارية</button>';
    html += '</div>';
    return html;
  }

  function fastNow() {
    var t = todayTimes();
    var now = new Date();
    return {
      t: t,
      cur: now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600,
      imsak: t.fajr === null ? null : t.fajr - 10 / 60
    };
  }

  function viewFast() {
    var r = remPrefs();
    var now = new Date();
    var today = startOfDay(now);
    var t = todayTimes();
    var h = hijriOf(today);
    var adj = hijriAdjDays();
    var sn = fastDayInfo(today);
    var ram = isRamadanDay(today);
    var st = remStatus();
    var f = fastNow();

    /* ---------- النهاردة ---------- */
    var html = '<div class="card">' +
      '<div class="row between"><div><div class="mini muted">التاريخ الهجري (محسوب)</div>' +
      '<b style="font-size:16px">' + esc(hijriText(h)) + '</b></div>' +
      '<div class="row" style="gap:4px;align-items:center">' +
      '<button class="btn sm ghost" data-act="fast-adj" data-s="-1" aria-label="يوم قبل">&minus;</button>' +
      '<span class="mini muted">تصحيح</span>' +
      '<button class="btn sm ghost" data-act="fast-adj" data-s="1" aria-label="يوم بعد">+</button></div></div>';
    if (adj) {
      html += '<div class="mini" style="color:#ffd875;margin-top:6px">مقدّم ' + arNum(adj) + ' يوم عن الحساب · ' +
        '<button class="lnk" data-act="fast-adj" data-s="0">رجّع للحساب</button></div>';
    }
    html += '<div class="fclock">' +
      '<div class="fbox"><span class="mini muted">الإمساك</span><b>' + clockStr(f.imsak) + '</b>' +
      '<span class="mini" id="fkImsak">' + (f.imsak === null ? '' : (f.cur < f.imsak ? untilStr(f.imsak - f.cur) : 'فات')) + '</span></div>' +
      '<div class="fbox gold"><span class="mini muted">الإفطار — المغرب</span><b>' + clockStr(t.maghrib) + '</b>' +
      '<span class="mini" id="fkIftar">' + (t.maghrib === null ? '' : (f.cur < t.maghrib ? untilStr(t.maghrib - f.cur) : 'أذّن المغرب')) + '</span></div>' +
      '</div>' +
      '<div class="mini muted">الفجر ' + clockStr(t.fajr) + ' · الإمساك قبله بـ١٠ دقايق احتياطًا · ' + esc(t.dateLabel) + '</div>';
    if (ram) html += '<div class="fstate on">النهاردة يوم من رمضان</div>';
    else if (sn.length) html += '<div class="fstate on">النهاردة ' + esc(sn.map(function (x) { return x.short; }).join(' و')) + '</div>';
    else {
      var nf = nextFastDay();
      html += '<div class="fstate">النهاردة مش من أيام الصيام' +
        (nf ? ' — أقرب صيام <b>' + esc(nf.label) + '</b> ' + daysWord(nf.days) : '') + '</div>';
    }
    html += '</div>';

    /* ---------- التذكير ---------- */
    html += '<div class="card"><h2>' + I('bell') + ' تذكير الصيام</h2>' + permRow(st);
    if (!hasRemBridge()) {
      html += '<div class="mini muted" style="line-height:1.8">التنبيهات بتشتغل جوه التطبيق المثبّت على الموبايل. افتح الصفحة من التطبيق عشان تظبطها.</div></div>';
    } else {
      html += '<div class="fgrid">' +
        tgl('ramadan', 'رمضان') + tgl('monThu', 'الاثنين والخميس') + tgl('white', 'الأيام البيض') +
        tgl('ashura', 'عاشوراء') + tgl('arafah', 'عرفة') + tgl('shawwal', 'الستة من شوال') +
        '</div>';
      html += '<div class="mini muted" style="margin:6px 0 4px">تنبيهات يوم الصيام نفسه</div>' +
        '<div class="fgrid">' +
        tgl('suhoor', 'قبل الفجر') + tgl('imsak', 'الإمساك') + tgl('iftar', 'الإفطار') +
        '</div>';
      html += '<label class="mini" style="display:block;margin-top:10px">تنبيه السحور قبل الفجر بـ' +
        '<select id="fastLead" style="width:100%;margin-top:4px">' +
        [20, 30, 45, 60, 90].map(function (m) {
          return '<option value="' + m + '"' + (Number(r.fast.lead) === m ? ' selected' : '') + '>' + minsWord(m) + '</option>';
        }).join('') + '</select></label>';
      html += '<label class="mini" style="display:block;margin-top:8px">تذكير الصيام المستحب' +
        '<select id="fastWhen" style="width:100%;margin-top:4px">' +
        '<option value="evening"' + (r.fast.when === 'evening' ? ' selected' : '') + '>بالليل قبله</option>' +
        '<option value="fajr"' + (r.fast.when !== 'evening' ? ' selected' : '') + '>مع الفجر</option>' +
        '</select></label>';
      if (r.fast.when === 'evening') {
        html += '<label class="mini" style="display:block;margin-top:8px">الساعة كام بالليل' +
          '<select id="fastEveHour" style="width:100%;margin-top:4px">' +
          [19, 20, 21, 22, 23].map(function (h) {
            return '<option value="' + h + '"' + (Number(r.fast.eveHour) === h ? ' selected' : '') + '>' + hourLabel(h) + '</option>';
          }).join('') + '</select></label>';
      }
      html += '<div class="row" style="gap:6px;margin-top:10px">' +
        '<button class="btn sm ghost grow" data-act="rem-test" data-kind="fasting">🔔 جرّب تنبيه الصيام</button>' +
        '</div>';
      html += '<div class="mini muted" style="margin-top:10px;line-height:1.9">' +
        'التنبيه بيشتغل والتطبيق مقفول، لكن أندرويد بيمنع الصوت لو الموبايل على صامت أو في وضع عدم الإزعاج. ' +
        'التقويم الهجري محسوب، فالأيام البيض ورمضان ممكن يفرقوا يوم — صحّحهم من فوق.</div>';
      html += '</div>';
    }

    /* ---------- اللي عليك ---------- */
    var o = owedState();
    var totalLeft = owedLeft(o.ramadan) + owedLeft(o.other);
    html += '<div class="card"><h2>الصيام اللي عليك</h2>' +
      '<div class="mini muted" style="margin-bottom:8px;line-height:1.8">أيام فاتتك ومحتاجة قضاء. زوّد العدد اللي عليك، وكل ما تقضي يوم نزّله. ' +
      'العدد محفوظ على الموبايل، وبيطلع مع نسخة الاحتياط بتاعة العلامات.</div>';
    if (totalLeft > 0) html += '<div class="fowed">فاضل <b>' + arNum(totalLeft) + '</b> يوم</div>';
    [['ramadan', 'رمضان'], ['other', 'أيام تانية (نذر أو كفارة)']].forEach(function (row) {
      var k = row[0], left = owedLeft(o[k]);
      html += '<div class="frow"><div style="min-width:0"><b>' + row[1] + '</b>' +
        '<div class="mini muted">' + (o[k].owed ? 'عليك ' + arNum(o[k].owed) + ' · قضيت ' + arNum(o[k].done) : 'مفيش أيام') +
        ' · فاضل ' + arNum(left) + '</div></div>' +
        '<div class="row" style="gap:5px;flex:0 0 auto">' +
        '<button class="btn sm ghost" data-act="owed" data-k="' + k + '" data-d="-1" aria-label="أنقص">&minus;</button>' +
        '<button class="btn sm ghost" data-act="owed" data-k="' + k + '" data-d="1" aria-label="زوّد">+</button>' +
        '<button class="btn sm ' + (left > 0 ? 'gold' : 'ghost') + '" data-act="owed-done" data-k="' + k + '">قضيت يوم</button>' +
        '</div></div>';
    });
    html += '</div>';

    /* ---------- رمضان ---------- */
    var ramStart = nextHijriDay(9, 1);
    if (ramStart) {
      var ramDays = daysUntil(ramStart);
      html += '<div class="card"><h2>' + I('calendar') + ' رمضان</h2>' +
        '<div class="row between" style="gap:8px"><div style="min-width:0"><b>' + esc(gregLabel(ramStart)) + '</b>' +
        '<div class="mini muted">حسب الحساب — الرؤية هي اللي تحدد، وصحّح من فوق لو فرقت يوم</div></div>' +
        '<span class="fplan-d">' + daysWord(ramDays) + '</span></div>' +
        '<div class="row" style="gap:6px;margin-top:10px">' +
        '<button class="btn sm gold grow" data-act="fast-ram">تقويم رمضان كامل (إمساك وإفطار)</button></div>' +
        '</div>';
    }

    /* ---------- المستحب ---------- */
    var plan = sunnahPlan();
    html += '<div class="card"><h2>' + I('calendar') + ' الصيام المستحب</h2>' +
      '<div class="mini muted" style="margin-bottom:8px">التواريخ محسوبة هجري، فالتأكيد من الرؤية.</div>';
    if (!plan.length) html += '<div class="mini muted">مش قادر أحسب التواريخ.</div>';
    plan.forEach(function (p) {
      var dd = daysUntil(p.dt);
      var on = !p.k || remPrefs().fast[p.k];
      html += '<div class="fplan' + (on ? '' : ' off') + '"><div style="min-width:0"><b>' + esc(p.name) + '</b>' +
        '<div class="mini muted">' + esc(p.when) + (p.note ? ' · ' + esc(p.note) : '') + '</div></div>' +
        '<span class="fplan-d">' + (on ? daysWord(dd) : 'التنبيه مقفول') + '</span></div>';
    });
    html += '</div>';

    /* ---------- الأدعية ---------- */
    html += '<div class="card"><h2>' + I('heart') + ' دعاء وأذكار الصائم</h2>' +
      '<div class="fdua">«ذَهَبَ الظَّمَأُ وَابْتَلَّتِ الْعُرُوقُ، وَثَبَتَ الْأَجْرُ إِنْ شَاءَ اللَّهُ»' +
      '<div class="mini muted">دعاء الإفطار — رواه أبو داود (٢٣٥٧) عن ابن عمر، وحسّنه الألباني</div></div>' +
      '<div class="fdua">«اللَّهُمَّ إِنِّي أَسْأَلُكَ بِرَحْمَتِكَ الَّتِي وَسِعَتْ كُلَّ شَيْءٍ أَنْ تَغْفِرَ لِي»' +
      '<div class="mini muted">من أدعية الإفطار في «حصن المسلم»</div></div>' +
      '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">' +
      '<button class="btn sm ghost grow" data-act="adhkar-cat" data-id="67">أدعية الإفطار</button>' +
      '<button class="btn sm ghost grow" data-act="adhkar-cat" data-id="74">ما يقول الصائم إذا سابه أحد</button>' +
      '<button class="btn sm ghost grow" data-act="adhkar-cat" data-id="73">لو حضر طعام وهو صايم</button>' +
      '</div>' +
      '<div class="mini muted" style="margin-top:10px;line-height:1.8">المصدر: «حصن المسلم من أذكار الكتاب والسنة» — سعيد بن علي بن وهف القحطاني، وقف لله تعالى.</div>' +
      '</div>';

    return html;
  }

  function tgl(k, label) {
    var r = remPrefs();
    return '<button class="btn sm ' + (r.fast[k] ? 'gold' : 'ghost') + '" data-act="fast-toggle" data-k="' + k + '">' + esc(label) + '</button>';
  }

  var fastTick = null;
  function startFastTick() {
    stopFastTick();
    fastTick = setInterval(function () {
      var a = document.getElementById('fkImsak'), b = document.getElementById('fkIftar');
      if (!a && !b) { stopFastTick(); return; }
      var f = fastNow();
      if (a) a.textContent = f.imsak === null ? '' : (f.cur < f.imsak ? untilStr(f.imsak - f.cur) : 'فات');
      if (b) b.textContent = f.t.maghrib === null ? '' : (f.cur < f.t.maghrib ? untilStr(f.t.maghrib - f.cur) : 'أذّن المغرب');
    }, 1000);
  }
  function stopFastTick() { if (fastTick) { clearInterval(fastTick); fastTick = null; } }

  /* للنسخة الاحتياطية: ديون الصيام وتصحيح التاريخ */
  window.QURAN_FAST = {
    exportData: function () {
      var o = owedState();
      return { owed: { ramadan: { owed: o.ramadan.owed, done: o.ramadan.done }, other: { owed: o.other.owed, done: o.other.done } }, adj: hijriAdjDays() };
    },
    importData: function (d) {
      if (!d || typeof d !== 'object') return 0;
      var n = 0;
      var o = owedState();
      ['ramadan', 'other'].forEach(function (k) {
        if (d.owed && d.owed[k] && typeof d.owed[k] === 'object') {
          if (typeof d.owed[k].owed === 'number') { o[k].owed = Math.max(0, Math.round(d.owed[k].owed)); n++; }
          if (typeof d.owed[k].done === 'number') o[k].done = Math.max(0, Math.round(d.owed[k].done));
        }
      });
      if (typeof d.adj === 'number') prefs.hijriAdj = Math.round(d.adj);
      savePrefs();
      return n;
    }
  };

  /* ================= تنبيه الذكر ================= */
  var DHIKR_LIST = [
    { k: 'salah', name: 'الصلاة على النبي', short: 'الصلاة على النبي',
      text: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ، كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ، إِنَّكَ حَمِيدٌ مَجِيدٌ',
      src: 'رواه البخاري (3370) ومسلم (406) — من حديث كعب بن عجرة' },
    { k: 'istighfar', name: 'الاستغفار', short: 'الاستغفار',
      text: 'أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ',
      src: 'رواه البخاري ومسلم — وكان النبي ﷺ يستغفر في اليوم مائة مرة' },
    { k: 'subhan', name: 'سبحان الله وبحمده', short: 'سبحان الله وبحمده',
      text: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
      src: 'رواه مسلم (2691) — مائة مرة في اليوم' },
    { k: 'tahlil', name: 'لا إله إلا الله وحده', short: 'لا إله إلا الله',
      text: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
      src: 'رواه البخاري ومسلم' },
    { k: 'baqiyat', name: 'الباقيات الصالحات', short: 'الباقيات الصالحات',
      text: 'سُبْحَانَ اللَّهِ وَالْحَمْدُ لِلَّهِ وَلَا إِلَهَ إِلَّا اللَّهُ وَاللَّهُ أَكْبَرُ',
      src: 'رواه مسلم' }
  ];
  var DZ_STEPS = [10, 15, 20, 30, 45, 60, 90, 120, 180, 240];

  function dhikrById(k) {
    for (var i = 0; i < DHIKR_LIST.length; i++) if (DHIKR_LIST[i].k === k) return DHIKR_LIST[i];
    return DHIKR_LIST[0];
  }
  function dhikrPrefs() {
    if (!prefs.dhikr || typeof prefs.dhikr !== 'object') prefs.dhikr = {};
    var d = prefs.dhikr;
    if (typeof d.on !== 'number') d.on = 0;
    if (!dhikrById(d.id) || !d.id) d.id = 'salah';
    /* أقل مدة ١٠ دقايق: أندرويد بيخنق المنبهات المتكررة كل دقيقة، ومحدش محتاج ذكر كل دقيقة.
       أي قيمة قديمة أقل من ١٠ بتترفع لـ١٠ مرة واحدة وبنتحفظ. */
    if (typeof d.every !== 'number' || isNaN(d.every) || d.every < 10) {
      d.every = 10;
      if (!d.eveMig) { d.eveMig = 1; try { savePrefs(); } catch (e) { } }
    }
    if (d.every > 240) d.every = 240;
    if (typeof d.from !== 'number') d.from = 8;
    if (typeof d.to !== 'number') d.to = 22;
    if (typeof d.count !== 'number' || d.count < 0) d.count = 0;
    if (typeof d.total !== 'number' || d.total < 0) d.total = 0;
    if (typeof d.day !== 'string') d.day = '';
    return d;
  }
  function todayStamp() {
    var n = new Date();
    return n.getFullYear() + two(n.getMonth() + 1) + two(n.getDate());
  }
  function dzCount() {
    var d = dhikrPrefs();
    var st = todayStamp();
    if (d.day !== st) { d.day = st; d.count = 0; }
    d.count++; d.total++;
    savePrefs();
    try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) {}
  }
  function hourLabel(h) {
    h = Number(h) || 0;
    if (h === 0) return '12 بالليل';
    if (h === 12) return '12 الضهر';
    return (h < 12 ? h : h - 12) + (h < 12 ? ' الصبح' : ' بالليل');
  }
  function dzEveryLabel(m) {
    m = Number(m) || 10;
    if (m < 60) return arNum(m) + ' دقايق';
    var h = m / 60;
    if (h === 1) return 'ساعة';
    if (h === 1.5) return 'ساعة ونص';
    if (h === 2) return 'ساعتين';
    if (h === 3) return '٣ ساعات';
    if (h === 4) return '٤ ساعات';
    return arNum(m) + ' دقيقة';
  }

  function inHours(h, from, to) {
    if (from === to) return true;
    if (from < to) return h >= from && h < to;
    return h >= from || h < to;
  }

  /* التنبيهات الجاية للذكر: شباك متجدد، وكل تنبيه بيعيد ضبط اللي بعده */
  function buildDhikrEvents(max) {
    var d = dhikrPrefs();
    if (!d.on) return [];
    var cur = dhikrById(d.id);
    var every = Math.max(1, Math.round(d.every));
    var out = [];
    var now = Date.now();
    var cursor = new Date();
    cursor.setSeconds(0, 0);
    cursor = new Date(cursor.getTime() + every * 60000);
    var guard = 0;
    while (out.length < (max || 60) && guard < 8000) {
      guard++;
      var h = cursor.getHours() + cursor.getMinutes() / 60;
      if (inHours(h, d.from, d.to)) {
        out.push({ id: 'dz-' + cursor.getTime(), kind: 'dhikr', dk: cur.k, label: cur.text, at: cursor.getTime() });
      }
      cursor = new Date(cursor.getTime() + every * 60000);
      if (cursor.getTime() - now > 7 * 86400000) break;
    }
    return out;
  }

  function hourOptions(sel) {
    var out = '';
    for (var h = 0; h < 24; h++) {
      out += '<option value="' + h + '"' + (Number(sel) === h ? ' selected' : '') + '>' + hourLabel(h) + '</option>';
    }
    return out;
  }

  function viewMore() {
    var d = dhikrPrefs();
    var cur = dhikrById(d.id);
    var st = remStatus();
    var isStd = DZ_STEPS.indexOf(Number(d.every)) > -1;
    var html = '<div class="card"><h2>' + I('bell') + ' تنبيه الذكر</h2>' + permRow(st);
    var dg = remDiag();
    var nxDz = dg && dg.stats ? dg.stats.nextDhikr : 0;
    var nowH = new Date().getHours() + new Date().getMinutes() / 60;
    var inWin = inHours(nowH, d.from, d.to);
    html += '<div class="fstate' + (d.on ? ' on' : '') + '">' +
      (d.on
        ? 'شغّال — ' + esc(cur.short) + ' كل ' + dzEveryLabel(d.every) + '، من ' + hourLabel(d.from) + ' لـ ' + hourLabel(d.to)
        : 'مقفول — شغّله من تحت لما تحب') + '</div>';
    if (d.on && dg) {
      html += '<div class="mini" style="margin-top:6px;line-height:1.8;color:' + (nxDz ? '#b9f5a5' : '#ffd875') + '">' +
        (nxDz ? ('التنبيه الجاي: ' + whenText(nxDz)) : 'مفيش تنبيه متظبط') +
        (inWin ? '' : ' · إنت بره ساعات التنبيه دلوقتي، فمش هيرن غير جوه الشباك') + '</div>';
    }

    html += '<div class="mini muted" style="margin:10px 0 6px">اختار الذكر</div><div class="fgrid">' +
      DHIKR_LIST.map(function (x) {
        return '<button class="btn sm ' + (x.k === d.id ? 'gold' : 'ghost') + '" data-act="dz-pick" data-k="' + x.k + '">' + esc(x.name) + '</button>';
      }).join('') + '</div>';
    html += '<div class="fdua">«' + esc(cur.text) + '»<div class="mini muted">' + esc(cur.src) + '</div></div>';

    html += '<label class="mini" style="display:block;margin-top:10px">التنبيه كل' +
      '<select id="dzEvery" style="width:100%;margin-top:4px">' +
      DZ_STEPS.map(function (m) {
        return '<option value="' + m + '"' + (Number(d.every) === m ? ' selected' : '') + '>' + dzEveryLabel(m) + '</option>';
      }).join('') +
      '<option value="custom"' + (isStd ? '' : ' selected') + '>مخصص</option>' +
      '</select></label>';
    if (!isStd) {
      html += '<label class="mini" style="display:block;margin-top:8px">عدد الدقايق (1 لـ240)' +
        '<input id="dzCustomMin" type="number" inputmode="numeric" min="10" max="240" step="1" value="' + arNum(d.every) + '" style="width:100%;margin-top:4px"></label>';
    }
    html += '<div class="row" style="gap:8px;margin-top:10px">' +
      '<label class="mini" style="flex:1">من' +
      '<select id="dzFrom" style="width:100%;margin-top:4px">' + hourOptions(d.from) + '</select></label>' +
      '<label class="mini" style="flex:1">لـ' +
      '<select id="dzTo" style="width:100%;margin-top:4px">' + hourOptions(d.to) + '</select></label></div>';

    html += '<div class="frow" style="margin-top:10px"><div style="min-width:0"><b>عدّاد الذكر</b>' +
      '<div class="mini muted">النهاردة ' + arNum(d.count) + ' · الإجمالي ' + arNum(d.total) + '</div></div>' +
      '<button class="btn sm gold" data-act="dz-count">اذكر</button></div>';

    html += '<div class="row" style="gap:6px;margin-top:10px">' +
      '<button class="btn sm ' + (d.on ? 'ghost' : 'gold') + ' grow" data-act="dz-toggle">' + (d.on ? 'وقّف التنبيه' : 'شغّل التنبيه') + '</button>' +
      '<button class="btn sm ghost grow" data-act="pv" data-snd="dhikr_' + d.id + '.mp3">اسمع الذكر</button>' +
      '<span class="pvmsg mini" hidden></span></div>';

    html += '<div class="mini muted" style="margin-top:10px;line-height:1.9">' +
      'التنبيه بيشتغل والتطبيق مقفول، وبيتشغّل بصوت الذكر نفسه على مسار المنبه، وبيحمل نصه على الشاشة كمان. ' +
      'وضع الصامت مش بيمنع الصوت، لكن وضع عدم الإزعاج لازم يكون مسامح بالمنبهات. ' +
      'ولو قفلت النت أو الموبايل، التنبيه بيكمل من أول ما التطبيق يفتح.</div>';
    html += '</div>';

    var secs = [
      ['library', 'المكتبة الإسلامية'], ['names', 'أسماء الله الحسنى'],
      ['tafsir', 'التفسير الميسر'], ['duas', 'أدعية من القرآن الكريم'], ['adhkar', 'الأذكار'],
      ['tasbih', 'السبحة'], ['bm-backup', 'نسخة احتياطية للعلامات'],
      ['hijri', 'التاريخ الهجري والمناسبات'], ['legend', 'مفتاح ألوان التجويد']
    ];
    html += '<div class="card"><h2>' + I('layers') + ' أقسام تانية</h2><div class="mlist">' +
      secs.map(function (s) {
        return '<button class="mrow" data-act="' + s[0] + '"><span>' + s[1] + '</span></button>';
      }).join('') + '</div></div>';
    return html + CREDIT;
  }

  /* ================= قسم الصلاة الجديد ================= */

  /* لون السماء بيتغيّر حسب وقت اليوم */
  function skyPhase(t) {
    var n = new Date();
    var h = n.getHours() + n.getMinutes() / 60;
    if (t.fajr === null || t.sunrise === null || t.maghrib === null) return 'day';
    if (h < t.fajr) return 'night';
    if (h < t.sunrise) return 'dawn';
    if (h < t.maghrib - 1.2) return 'day';
    if (h < t.maghrib) return 'sunset';
    if (t.isha !== null && h < t.isha) return 'dusk';
    return 'night';
  }

  /* مشهد بسيط مرسوم بالكود — جامع ونخلة، مفيش صور من برّه */
  function heroScene() {
    return '<svg class="scene" viewBox="0 0 360 66" preserveAspectRatio="none" aria-hidden="true">' +
      '<rect x="0" y="58" width="360" height="8" fill="currentColor"/>' +
      '<path fill="currentColor" d="M34 58V44c0-9 7-15 15-15s15 6 15 15v14z"/>' +
      '<path fill="currentColor" d="M49 29c0-3 1.6-5 3.5-5S56 26 56 29z"/>' +
      '<path fill="currentColor" d="M72 58V48c0-6 5-10 11-10s11 4 11 10v10z"/>' +
      '<path fill="currentColor" d="M104 58V26h5v32z"/>' +
      '<path fill="currentColor" d="M106.5 26l-3-7 3 2 1.5-5 1.5 5 3-2-3 7z"/>' +
      '<path fill="currentColor" d="M122 58V40h4v18zM124 40l-8-5 2 6-7 1 7 2-2 6 6-4 6 4-2-6 7-2-7-1 2-6z"/>' +
      '<path fill="currentColor" d="M250 58V34h4v24z"/>' +
      '<path fill="currentColor" d="M252 34c-8-2-14-8-15-14 6 1 12 5 15 11 3-6 9-10 15-11-1 6-7 12-15 14z"/>' +
      '<path fill="currentColor" d="M252 34c-6 0-11 3-14 8 6 0 11-2 14-6 3 4 8 6 14 6-3-5-8-8-14-8z"/>' +
      '</svg>';
  }

  /* أيقونات الصلوات — مرسومة، مش إيموجي */
  function prayerIcon(k) {
    var o = '<svg class="pico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">';
    if (k === 'fajr') return o + '<path d="M20 15.5A8 8 0 1 1 9.2 5.2 6.5 6.5 0 0 0 20 15.5z"/></svg>';
    if (k === 'sunrise') return o + '<path d="M4 18h16"/><path d="M7.5 14a4.5 4.5 0 0 1 9 0"/><path d="M12 4.5v2M5.4 8l1.4 1.4M18.6 8l-1.4 1.4"/></svg>';
    if (k === 'dhuhr') return o + '<circle cx="12" cy="12" r="4.2"/><path d="M12 3.2v1.8M12 19v1.8M3.2 12H5M19 12h1.8M5.8 5.8 7 7M17 17l1.2 1.2M18.2 5.8 17 7M7 17l-1.2 1.2"/></svg>';
    if (k === 'asr') return o + '<circle cx="10" cy="10" r="3.4"/><path d="M10 3.4V5M3.4 10H5M5.2 5.2 6.2 6.2M14.8 5.2 13.8 6.2"/><path d="M4 18.5h8.5a3 3 0 0 0 0-6"/></svg>';
    if (k === 'maghrib') return o + '<path d="M4 18.5h16"/><path d="M8 18.5a4 4 0 0 1 8 0"/><path d="M12 6.5v3.2M5.6 12 7 13.4M18.4 12 17 13.4"/></svg>';
    return o + '<path d="M20 15.5A8 8 0 1 1 9.2 5.2 6.5 6.5 0 0 0 20 15.5z"/><path d="M17.4 4.2l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z"/></svg>';
  }

  function qact(act, ico, label) {
    return '<button class="qact" data-act="' + act + '">' + ico + '<span>' + label + '</span></button>';
  }

  /* شريط التنبيهات الرفيع: سطر واحد، ويفتح كارت الفحص كامل لما يتضغط */
  function remBanner() {
    var d = remDiag();
    if (!d) return '';
    var bad = [];
    if (!d.notif) bad.push('الإشعارات مقفولة');
    if (!d.exact) bad.push('المنبهات الدقيقة مش مسموحة');
    if (!d.battery) bad.push('البطارية ممكن تأخر التنبيه');
    var line = bad.length
      ? bad.join(' · ')
      : ('التنبيهات مظبوطة · ' + arNum(d.armed || 0) + ' تنبيه' + (d.nextAt ? ' · الجاي ' + whenText(d.nextAt) : ''));
    var html = '<button class="rembar' + (bad.length ? ' warn' : '') + '" data-act="rem-open">' +
      I('bell') + '<span class="remtxt">' + line + '</span><span class="remcar">' + (prefs.remOpen ? '▲' : '▼') + '</span></button>';
    if (prefs.remOpen) html += remCard();
    return html;
  }

  /* ================= أسماء الله الحسنى ================= */
  var namesQuery = '';
  function viewNames() {
    var list = window.ASMA || [];
    var fav = prefs.namesFav || {};
    var onlyFav = !!prefs.namesFavOnly;
    var q = String(namesQuery || '').trim();
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var no = i + 1, x = list[i];
      if (onlyFav && !fav[no]) continue;
      if (q && x.n.indexOf(q) < 0 && x.m.indexOf(q) < 0 && String(no).indexOf(q) < 0) continue;
      out.push({ no: no, n: x.n, m: x.m });
    }
    var favCount = 0;
    Object.keys(fav).forEach(function (k) { if (fav[k]) favCount++; });
    var html = '<div class="card"><h2>' + I('sparkles') + ' أسماء الله الحسنى</h2>' +
      '<div class="mini muted" style="line-height:1.85">تسعة وتسعون اسمًا، والله تعالى له أسماء كثيرة لا يحصيها إلا هو. ' +
      'اضغط النجمة تحفظ الاسم في المفضلة.</div>' +
      '<div class="row" style="gap:6px;margin-top:9px">' +
      '<button class="btn sm ' + (onlyFav ? 'ghost' : 'gold') + '" data-act="nm-all">الكل (' + arNum(list.length) + ')</button>' +
      '<button class="btn sm ' + (onlyFav ? 'gold' : 'ghost') + '" data-act="nm-favonly">المفضلة (' + arNum(favCount) + ')</button>' +
      '</div></div>';
    html += '<div class="search"><input id="nmq" type="search" placeholder="ابحث في الأسماء أو المعاني" value="' + esc(q) + '"></div>';
    html += '<div class="nmlist">';
    if (!out.length) html += '<div class="empty">مفيش نتيجة</div>';
    out.forEach(function (x) {
      var on = !!fav[x.no];
      html += '<div class="nmcard"><div class="nmno">' + arNum(x.no) + '</div>' +
        '<div class="nmbody"><b>' + esc(x.n) + '</b><span>' + esc(x.m) + '</span></div>' +
        '<button class="nmfav' + (on ? ' on' : '') + '" data-act="nm-fav" data-i="' + x.no + '" aria-label="مفضلة">' + I('star') + '</button></div>';
    });
    html += '</div>';
    html += '<div class="note">القائمة: الرواية المشهورة في سنن الترمذي (٣٥٠٧)، من الرحمن إلى الصبور، و«الله» اسم الذات الذي تُضاف إليه كل الأسماء. ' +
      'وبعض أهل العلم ضعّف سرد الترمذي، فهي أشهر قائمة متداولة لا حصرًا لأسماء الله تعالى. والشرح مختصر بمعنى الاسم عند أهل العلم.</div>' + CREDIT;
    return html;
  }

  /* ================= المكتبة الإسلامية ================= */
  function viewLibrary() {
    var items = [
      { act: 'go-read', ico: I('book'), t: 'القرآن الكريم', s: 'نص المصحف بالرسم العثماني، مضمّن في التطبيق ويعمل بدون نت' },
      { act: 'tafsir', ico: I('layers'), t: 'التفسير الميسر', s: 'مجمع الملك فهد لطباعة المصحف الشريف — منشور على QuranEnc' },
      { act: 'adhkar', ico: I('bell'), t: 'الأذكار', s: 'أذكار من الكتاب والسنة، ومع كل ذكر تخريجه' },
      { act: 'duas', ico: I('heart'), t: 'أدعية من القرآن', s: 'أدعية قرآنية مجموعة بالمعنى' },
      { act: 'names', ico: I('sparkles'), t: 'أسماء الله الحسنى', s: 'تسعة وتسعون اسمًا بشرح مختصر، من رواية الترمذي المشهورة' }
    ];
    var html = '<div class="card"><h2>' + I('book') + ' المكتبة الإسلامية</h2>' +
      '<div class="mini muted" style="line-height:1.85">كل اللي هنا جوه التطبيق نفسه ويعمل بدون نت.</div></div>';
    html += '<div style="margin-top:2px">';
    items.forEach(function (x) {
      html += '<button class="libcard" data-act="' + x.act + '">' +
        '<span class="libico">' + x.ico + '</span>' +
        '<span class="libbody"><b>' + x.t + '</b><span>' + x.s + '</span></span>' +
        '<span class="libarw">‹</span></button>';
    });
    html += '</div>';
    html += '<div class="note">المكتبة فيها المحتوى اللي التطبيق بيشيله بنفسه والمرخّص له: نص المصحف، والتفسير الميسر منشور مجمع الملك فهد عبر QuranEnc، ' +
      'والأذكار والأدعية وأسماء الله الحسنى. مفيش كتب مسحوبة من النت ولا نصوص ملكية عامة أضفناها من غير طبعة موثوقة، ' +
      'لأن النص لازم يكون مضبوطًا ومرخّصًا قبل ما يتحط في مصحف.</div>' + CREDIT;
    return html;
  }

  function viewSalat() {
    var t = todayTimes();
    var nx = nextPrayer(t);
    var loc = prefs.loc || CITIES[0];
    var phase = skyPhase(t);
    var isPrayer = nx.key !== 'sunrise';

    var html = '<div class="hero ' + phase + '"><div class="sky"></div><div class="orb"></div>' + heroScene() +
      '<div class="heroTop"><span>' + esc(loc.n) + '</span>' +
      '<button class="heroCity" data-act="pick-city" aria-label="تغيير المدينة">' + I('search') + '</button></div>' +
      '<div class="heroMid">' +
      '<div class="heroLbl">' + (isPrayer ? 'الصلاة الجاية' : 'الوقت الجاي') + '</div>' +
      '<div class="heroName">' + NAMES[nx.key] + '</div>' +
      '<div class="heroTime">' + clockStr(nx.at) + '</div>' +
      '<div class="heroCount" id="nxCount">' + untilStr(nx.inHours) + (nx.tomorrow ? ' (بكرة)' : '') + '</div>' +
      '</div>' +
      '<div class="heroFoot"><span>' + esc(t.method) + '</span><span>محسوبة على الموبايل</span></div>' +
      '</div>';

    /* شريط التاريخ: الشروق في ناحية، والميلادي والهجري في الناحية التانية */
    html += '<div class="dstrip">' +
      '<div class="dcell grow"><div><b>' + esc(t.dateLabel) + '</b><span>' + hijriText(hijriOf(new Date())) + '</span></div></div>' +
      '<div class="dcell"><b>الشروق</b><span>' + clockStr(t.sunrise) + '</span></div>' +
      '</div>';

    /* الخمس صلوات في شريط واحد */
    html += '<div class="pstrip">';
    PRAYER_KEYS.forEach(function (k) {
      html += '<div class="pcell' + (k === nx.key ? ' on' : '') + '">' + prayerIcon(k) +
        '<b>' + NAMES[k] + '</b><span>' + clockStr(t[k]) + '</span></div>';
    });
    html += '</div>';

    /* اختصارات للأقسام اللي موجودة أصلاً */
    html += '<div class="qacts">' +
      qact('qibla-go', I('target'), 'القبلة') +
      qact('tasbih', I('circle'), 'السبحة') +
      qact('adhkar', I('book'), 'الأذكار') +
      qact('tafsir', I('layers'), 'التفسير') +
      qact('hijri', I('calendar'), 'التقويم') +
      '</div>';

    html += remBanner();

    var qd = qiblaDeg();
    html += '<div class="card center" id="qiblaCard"><h2>' + I('target') + ' القبلة</h2>' +
      '<div class="compass"><div class="needle" id="qNeedle" style="transform:rotate(' + qd + 'deg)">' +
      '<span class="arrow"></span></div><div class="cdot"></div></div>' +
      '<div class="mini" id="qInfo">القبلة على <span dir="ltr">' + Math.round(qd) + '&deg;</span> من الشمال</div>' +
      '<div class="row" style="gap:8px;justify-content:center;margin-top:10px">' +
      '<button class="btn sm gold" data-act="compass-on">شغّل البوصلة</button></div>' +
      '<div class="mini muted" style="margin-top:10px;line-height:1.7">البوصلة بتقرأ حساس الموبايل. لو مشتغلتش أو قراءتها مش ثابتة، استخدم الزاوية المكتوبة فوق مع بوصلة عادية: خلي الشمال قصادك ولف الموبايل لحد الزاوية دي.</div>' +
      '</div>' + CREDIT;
    return html;
  }

  function startSalatTick() {
    stopSalatTick();
    salatTick = setInterval(function () {
      var el = document.getElementById('nxCount');
      if (!el) { stopSalatTick(); return; }
      var t = todayTimes();
      var nx = nextPrayer(t);
      el.textContent = untilStr(nx.inHours) + (nx.tomorrow ? ' (بكرة)' : '');
    }, 1000);
  }
  function stopSalatTick() { if (salatTick) { clearInterval(salatTick); salatTick = null; } }

  /* البوصلة */
  var compassHandler = null;
  function onOrient(e) {
    var h = null;
    if (typeof e.webkitCompassHeading === 'number' && !isNaN(e.webkitCompassHeading)) h = e.webkitCompassHeading;
    else if (e.absolute && typeof e.alpha === 'number') h = 360 - e.alpha;
    else if (typeof e.alpha === 'number' && e.alpha !== null) h = 360 - e.alpha;
    if (h === null) return;
    compassData.heading = h; compassData.ok = true;
    var qd = qiblaDeg();
    var needle = document.getElementById('qNeedle');
    var info = document.getElementById('qInfo');
    if (needle) needle.style.transform = 'rotate(' + (qd - h) + 'deg)';
    if (info) {
      var diff = ((qd - h) % 360 + 540) % 360 - 180;
      info.innerHTML = Math.abs(diff) < 6 ? 'أنت في اتجاه القبلة تقريبًا' : 'لف الموبايل ' + (diff > 0 ? 'يمين' : 'شمال') + ' <span dir="ltr">' + Math.round(Math.abs(diff)) + '&deg;</span>';
    }
  }
  function startCompass() {
    if (compassHandler) return;
    compassHandler = onOrient;
    if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission().then(function (r) {
        if (r === 'granted') window.addEventListener('deviceorientationabsolute', compassHandler, true) ||
          window.addEventListener('deviceorientation', compassHandler, true);
        else alert('الموبايل مش سامح بالوصول للحساسات. استخدم الزاوية المكتوبة.');
      }).catch(function () { alert('مش قادر أشغل البوصلة. استخدم الزاوية المكتوبة.'); });
      return;
    }
    if (!window.DeviceOrientationEvent) { alert('الموبايل ده مش فيه بوصلة. استخدم الزاوية المكتوبة.'); return; }
    window.addEventListener('deviceorientationabsolute', compassHandler, true);
    window.addEventListener('deviceorientation', compassHandler, true);
    setTimeout(function () {
      if (!compassData.ok) {
        var info = document.getElementById('qInfo');
        if (info) info.innerHTML = 'مفيش قراءة من حساس الموبايل — استخدم الزاوية <span dir="ltr">' + Math.round(qiblaDeg()) + '&deg;</span> مع بوصلة عادية.';
      }
    }, 1800);
  }
  function stopCompass() {
    if (!compassHandler) return;
    window.removeEventListener('deviceorientationabsolute', compassHandler, true);
    window.removeEventListener('deviceorientation', compassHandler, true);
    compassHandler = null; compassData.ok = false; compassData.heading = null;
  }

  function doGps() {
    if (!navigator.geolocation) { alert('الموبايل مش بيدعم تحديد الموقع. اختار المدينة من القائمة.'); return; }
    navigator.geolocation.getCurrentPosition(function (pos) {
      prefs.loc = { n: 'موقعي', lat: pos.coords.latitude, lon: pos.coords.longitude };
      savePrefs(); closeSheet(); render();
    }, function () {
      alert('مقدرتش أجيب موقعك. اختار المدينة من القائمة.');
    }, { timeout: 12000, maximumAge: 600000 });
  }

  function citySheet() {
    var html = '<h3>اختار المدينة</h3><input id="cq" placeholder="دور على مدينة" autocomplete="off"><div id="clist" style="max-height:52dvh;overflow:auto;margin-top:8px">';
    CITIES.forEach(function (c, i) {
      html += '<div class="surah" data-act="set-city" data-i="' + i + '"><div class="info"><b>' + esc(c.n) + '</b>' +
        '<span>' + c.lat.toFixed(3) + ' ، ' + c.lon.toFixed(3) + '</span></div></div>';
    });
    html += '</div><div class="mini muted" style="margin-top:10px">أو استخدم موقع الموبايل:</div>' +
      '<button class="btn sm block" style="margin-top:6px" data-act="use-gps">' + I('target') + ' حدد موقعي تلقائي</button>' +
      '<div class="actions" style="margin-top:12px"><button class="btn ghost" data-act="close-about">إلغاء</button></div>';
    return html;
  }

  /* ================= الرسم ================= */
  var subLine = document.getElementById('subLine');
  var playerEl = document.getElementById('player');

  function render() {
    try { pvStop(); } catch (e) {}
    document.querySelectorAll('#seg button').forEach(function (b) {
      b.classList.toggle('on', b.dataset.view === view);
    });
    playerEl.hidden = view !== 'listen';
    var v = document.getElementById('view');

    if (view === 'read') {
      v.classList.add('readmode');
      v.innerHTML = window.MUSHAF_PAGE.view();
      subLine.textContent = 'صفحة ' + window.MUSHAF_PAGE.arNum(window.MUSHAF_PAGE.page()) + ' · مصحف المدينة · بدون نت';
      v.scrollTop = 0;
      window.MUSHAF_PAGE.afterRender();
    } else if (view === 'listen') {
      v.classList.remove('readmode');
      v.innerHTML = viewListen();
      try {
        var _sp = new URLSearchParams(location.search);
        if (!window.LISTEN_FOLLOW.active() && _sp.get('lf') === '1') {
          window.LISTEN_FOLLOW.start(reciterObj(), moshafObj());
          if (_sp.get('lfj')) window.LISTEN_FOLLOW.jumpTo(Number(_sp.get('lfj')));
          v.innerHTML = viewListen();
        }
      } catch (e) {}
      if (window.LISTEN_FOLLOW && window.LISTEN_FOLLOW.active()) window.LISTEN_FOLLOW.mount();
      subLine.textContent = 'استماع · ' + (reciterObj() ? reciterObj().name : '');
    } else if (view === 'tasmee') {
      v.classList.remove('readmode');
      v.innerHTML = viewTasmee();
      subLine.textContent = 'تسميع · ' + surahMeta(ts.surah).ar;
    } else if (view === 'names') {
      v.classList.remove('readmode');
      v.innerHTML = viewNames();
      subLine.textContent = 'أسماء الله الحسنى';
    } else if (view === 'library') {
      v.classList.remove('readmode');
      v.innerHTML = viewLibrary();
      subLine.textContent = 'المكتبة الإسلامية';
    } else if (view === 'more') {
      v.classList.remove('readmode');
      v.innerHTML = viewMore();
      subLine.textContent = 'المزيد';
    } else if (view === 'fast') {
      v.classList.remove('readmode');
      v.innerHTML = viewFast();
      subLine.textContent = 'الصيام · ' + hijriText(hijriOf(new Date()));
      startFastTick();
    } else {
      v.classList.remove('readmode');
      v.innerHTML = viewSalat();
      subLine.textContent = 'مواقيت الصلاة · ' + (prefs.loc || CITIES[0]).n;
      startSalatTick();
    }
    if (view !== 'salat') { stopSalatTick(); stopCompass(); }
    if (view !== 'fast') stopFastTick();
    var qi = document.getElementById('q');
    if (qi) { qi.addEventListener('input', function () { q = this.value; render(); var n = document.getElementById('q'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }); }
    var nmq = document.getElementById('nmq');
    if (nmq) { nmq.addEventListener('input', function () { namesQuery = this.value; render(); var n2 = document.getElementById('nmq'); if (n2) { n2.focus(); n2.setSelectionRange(n2.value.length, n2.value.length); } }); }
    var tsSel = document.getElementById('tsSurah');
    if (tsSel) tsSel.addEventListener('change', function () { earCancel(); ts.heard = ''; ts.surah = Number(this.value); ts.ayah = 1; ts.from = 1; ts.to = 1; ts.result = null; ts.multiRes = null; ts.typed = ''; ts.revealed = true; render(); });
    var tsF = document.getElementById('tsFrom');
    if (tsF) tsF.addEventListener('change', function () {
      earCancel(); ts.heard = ''; ts.multiRes = null;
      ts.from = Number(this.value) || 1;
      if (ts.to < ts.from) ts.to = ts.from;
      render();
    });
    var tsT = document.getElementById('tsTo');
    if (tsT) tsT.addEventListener('change', function () {
      earCancel(); ts.heard = ''; ts.multiRes = null;
      ts.to = Number(this.value) || 1;
      if (ts.from > ts.to) ts.from = ts.to;
      render();
    });
    var tsA = document.getElementById('tsAyah');
    if (tsA) tsA.addEventListener('change', function () { earCancel(); ts.heard = ''; ts.ayah = Number(this.value); ts.result = null; ts.typed = ''; ts.revealed = true; render(); });
    var tsi = document.getElementById('tsInput');
    if (tsi) tsi.addEventListener('input', function () { ts.typed = this.value; });
  }

  /* ================= الأحداث ================= */
  document.getElementById('seg').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-view]');
    if (!b) return;
    view = b.dataset.view;
    if (view === 'read') openSurah = null;
    if (view !== 'salat') { stopSalatTick(); stopCompass(); }
    render();
  });

  document.getElementById('fontBtn').addEventListener('click', function () {
    if (view === 'read' && window.MUSHAF_PAGE) { window.MUSHAF_PAGE.sizeUp(); return; }
    prefs.font = ((prefs.font || 0) + 1) % 3;
    savePrefs();
  });

  document.getElementById('view').addEventListener('change', function (e) {
    var t = e.target;
    if (!t) return;
    if (t.dataset && t.dataset.remOff) {
      var rp2 = remPrefs();
      rp2.iqama.off[t.dataset.remOff] = Number(t.value) || 0;
      savePrefs(); pushReminders(); render(); return;
    }
    if (t.id === 'remWhen') {
      var fp2 = remPrefs();
      fp2.fast.when = t.value === 'evening' ? 'evening' : 'fajr';
      savePrefs(); pushReminders(); render(); return;
    }
    if (t.id === 'dzEvery') {
      var dze = dhikrPrefs();
      if (t.value === 'custom') dze.every = Math.max(10, Number(dze.every) || 20);
      else dze.every = Math.max(10, Number(t.value) || 10);
      savePrefs(); pushReminders(); render(); return;
    }
    if (t.id === 'dzCustomMin') {
      var dzc = dhikrPrefs();
      var v = Math.round(Number(t.value) || 20);
      dzc.every = v < 10 ? 10 : (v > 240 ? 240 : v);
      savePrefs(); pushReminders(); render(); return;
    }
    if (t.id === 'dzFrom') { var dzf = dhikrPrefs(); dzf.from = Number(t.value) || 0; savePrefs(); pushReminders(); render(); return; }
    if (t.id === 'dzTo') { var dzt = dhikrPrefs(); dzt.to = Number(t.value) || 0; savePrefs(); pushReminders(); render(); return; }
    if (t.id === 'fastLead') {
      var fp5 = remPrefs();
      fp5.fast.lead = Number(t.value) || 45;
      savePrefs(); pushReminders(); render(); return;
    }
    if (t.id === 'fastWhen') {
      var fp6 = remPrefs();
      fp6.fast.when = t.value === 'fajr' ? 'fajr' : 'evening';
      savePrefs(); pushReminders(); render(); return;
    }
    if (t.id === 'fastEveHour') {
      var fp7 = remPrefs();
      fp7.fast.eveHour = Math.min(23, Math.max(18, Number(t.value) || 21));
      savePrefs(); pushReminders(); render(); return;
    }
  });

  document.getElementById('view').addEventListener('click', function (e) {
    var op = e.target.closest('[data-open]');
    if (op) {
      openSurah = Number(op.dataset.open);
      prefs.lastSurah = openSurah;
      savePrefs();
      view = 'read';
      render();
      return;
    }
    var pl = e.target.closest('[data-play]');
    if (pl) {
      var n = Number(pl.dataset.play);
      if (current && current.n === n) togglePlay();
      else playSurah(n);
      return;
    }
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var act = el.dataset.act;
    if (act === 'back-list') { openSurah = null; render(); return; }
    if (act === 'toggle-tafsir') { prefs.tafsir = !prefs.tafsir; savePrefs(); render(); return; }
    if (act === 'pick-reciter') { openSheet(pickerSheet('')); return; }
    if (act === 'lf-pick') { openSheet(followSheet()); return; }
    if (act === 'lf-start') {
      if (window.APP_AUDIO) { try { window.APP_AUDIO.pause(); } catch (e) {} }
      if (window.LISTEN_FOLLOW && window.LISTEN_FOLLOW.start(reciterObj(), moshafObj())) { render(); }
      else { render(); }
      return;
    }
    if (act === 'lf-close') { window.LISTEN_FOLLOW.stop(); render(); return; }
    if (act === 'lf-play') { window.LISTEN_FOLLOW.toggle(); return; }
    if (act === 'lf-next') { window.LISTEN_FOLLOW.next(); return; }
    if (act === 'lf-prev') { window.LISTEN_FOLLOW.prev(); return; }
    if (act === 'lf-page-prev') { window.LISTEN_FOLLOW.pageBy(-1); return; }
    if (act === 'lf-page-next') { window.LISTEN_FOLLOW.pageBy(1); return; }
    if (act === 'lf-follow') {
      var lfs = window.LISTEN_FOLLOW.state();
      lfs.follow = true;
      window.LISTEN_FOLLOW.jumpTo(lfs.vi);
      window.LISTEN_FOLLOW.sync();
      return;
    }
    if (act === 'tasmee-here') {
      ts.surah = openSurah || 1; ts.ayah = 1; ts.result = null; ts.typed = ''; ts.revealed = true;
      view = 'tasmee'; openSurah = null; render(); return;
    }
    if (act === 'ts-toggle') { ts.revealed = !ts.revealed; render(); return; }
    if (act === 'ts-next') {
      earCancel(); ts.heard = '';
      var list = ayahsOf(ts.surah);
      ts.ayah = ts.ayah < list.length ? ts.ayah + 1 : 1;
      ts.result = null; ts.typed = ''; ts.revealed = true; render(); return;
    }
    if (act === 'ts-mode-typed') { earCancel(); ts.mode = 'typed'; ts.heard = ''; ts.multiRes = null; render(); return; }
    if (act === 'ts-mode-ear') { earCancel(); if (ts.mode === 'typed') ts.mode = 'ear'; ts.result = null; ts.multiRes = null; ts.typed = ''; ts.heard = ''; render(); return; }
    if (act === 'ts-scope-ayah') { earCancel(); ts.mode = 'ear'; ts.result = null; ts.multiRes = null; ts.heard = ''; render(); return; }
    if (act === 'ts-scope-range') { earCancel(); ts.mode = 'range'; ts.from = ts.ayah; ts.to = ts.ayah; ts.result = null; ts.multiRes = null; ts.heard = ''; render(); return; }
    if (act === 'ts-scope-surah') { earCancel(); ts.mode = 'surah'; ts.result = null; ts.multiRes = null; ts.heard = ''; render(); return; }
    if (act === 'ts-listen') { requestMic(); return; }
    if (act === 'ts-mic-ask') { askMicNative(); return; }
    if (act === 'ts-chrome') { openInChrome(); return; }
    if (act === 'ts-stop') { earStop(); return; }
    if (act === 'ts-check') {
      ts.typed = (document.getElementById('tsInput') || {}).value || ts.typed;
      ts.result = tasmeeResult();
      render();
      return;
    }
    if (act === 'ts-reset') { ts.result = null; ts.typed = ''; render(); return; }
    if (act === 'pick-moshaf') {
      var idx = Number(el.dataset.idx);
      prefs.moshafIdx = idx; savePrefs(); closeSheet(); render(); return;
    }
    if (act === 'wird-set') { openSheet(wirdSheet()); return; }
    if (act === 'wird-save') {
      var w = wirdState();
      var am = document.getElementById('wAmount');
      var tm = document.getElementById('wTime');
      var sm = document.getElementById('wSurah');
      if (am) w.amount = Number(am.value) || 5;
      if (tm) w.time = tm.value || '20:00';
      if (sm) { w.s = Number(sm.value) || 1; w.a = 1; }
      savePrefs(); closeSheet(); render(); return;
    }
    if (act === 'wird-open') {
      var rr = wirdRange();
      openSurah = rr.from.s;
      view = 'read';
      render();
      var el2 = document.getElementById('ay-' + rr.from.a);
      if (el2 && el2.scrollIntoView) el2.scrollIntoView({ block: 'center' });
      return;
    }
    if (act === 'wird-done') { wirdComplete(); return; }
    if (act === 'rem-adhan') {
      var rk = el.dataset.k;
      var rp = remPrefs();
      rp.adhan[rk] = rp.adhan[rk] ? 0 : 1;
      savePrefs(); pushReminders(); render(); return;
    }
    if (act === 'rem-fast') {
      var fk = el.dataset.k;
      var fp = remPrefs();
      fp.fast[fk] = fp.fast[fk] ? 0 : 1;
      savePrefs(); pushReminders(); render(); return;
    }
    if (act === 'rem-test') { if (window.NoorApp && window.NoorApp.testReminder) window.NoorApp.testReminder(el.dataset.kind || 'adhan'); return; }
    if (act === 'snd-adhan') {
      var rs3 = remPrefs();
      rs3.sound = el.dataset.k;
      rs3.soundPicked = 1;
      savePrefs(); pushReminders(); render(); return;
    }
    if (act === 'snd-import') {
      if (window.NoorApp && window.NoorApp.pickAdhan) window.NoorApp.pickAdhan();
      else alert('استيراد ملف أذان بيشتغل جوه التطبيق المثبّت على الموبايل.');
      return;
    }
    if (act === 'rem-ask-notif') { if (window.NoorApp && window.NoorApp.askNotifications) window.NoorApp.askNotifications(); return; }
    if (act === 'rem-ask-exact') { if (window.NoorApp && window.NoorApp.openExactAlarmSettings) window.NoorApp.openExactAlarmSettings(); return; }
    if (act === 'rem-ask-batt') { if (window.NoorApp && window.NoorApp.openBatterySettings) window.NoorApp.openBatterySettings(); return; }
    if (act === 'rem-t-dz') {
      var dzp2 = dhikrPrefs();
      var r2 = 0;
      try { r2 = Number(window.NoorApp.testAlarm('dhikr', dzp2.id, 10)) || 0; } catch (e2) { r2 = 0; }
      alert(r2 ? 'تنبيه الذكر هيرن بعد ١٠ ثواني. اقفل الشاشة واستنى تسمعه.' : 'مش قادر أظبط المنبه — شوف إذن المنبهات الدقيقة.');
      return;
    }
    if (act === 'rem-open') { prefs.remOpen = prefs.remOpen ? 0 : 1; savePrefs(); render(); return; }
    if (act === 'qibla-go') {
      var qc = document.getElementById('qiblaCard');
      if (qc && qc.scrollIntoView) qc.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (act === 'go-read') { view = 'read'; render(); return; }
    if (act === 'names') { view = 'names'; render(); return; }
    if (act === 'library') { view = 'library'; render(); return; }
    if (act === 'nm-all') { prefs.namesFavOnly = 0; savePrefs(); render(); return; }
    if (act === 'nm-favonly') { prefs.namesFavOnly = prefs.namesFavOnly ? 0 : 1; savePrefs(); render(); return; }
    if (act === 'nm-fav') {
      var nf = prefs.namesFav || {};
      var ni = el.dataset.i;
      if (nf[ni]) delete nf[ni]; else nf[ni] = 1;
      prefs.namesFav = nf; savePrefs(); render(); return;
    }
    if (act === 'rem-keep') {
      var kp = false;
      try { kp = !!(window.NoorApp && window.NoorApp.keepAlive && window.NoorApp.keepAlive()); } catch (e3) { kp = false; }
      try { window.NoorApp.setKeepAlive(!kp); } catch (e4) { }
      setTimeout(function () { render(); }, 500);
      return;
    }
    if (act === 'rem-chan') { if (window.NoorApp && window.NoorApp.openChannel) window.NoorApp.openChannel('adhan', remPrefs().sound); return; }
    if (act === 'rem-auto') { if (window.NoorApp && window.NoorApp.openAutoStart) window.NoorApp.openAutoStart(); return; }
    if (act === 'rem-t-now') { if (window.NoorApp && window.NoorApp.testReminder) window.NoorApp.testReminder('adhan:' + (el.dataset.key || remPrefs().sound)); return; }
    if (act === 'rem-t-alarm') {
      var ra = 0;
      try { ra = Number(window.NoorApp.testAlarm('adhan', remPrefs().sound, 10)) || 0; } catch (e) { ra = 0; }
      if (ra) { alert('المنبه اتظبط بعد ١٠ ثواني. اقفل الشاشة، وامسح التطبيق من قائمة التطبيقات الأخيرة، واستنى تسمعه. بعد كده افتح التطبيق وشوف سطر «آخر تنبيه رنّ» — لو مكتوب فيه الوقت ده يبقى المنبه رنّ والتطبيق مقفول.'); }
      else { alert('مش قادر أظبط المنبه — شوف إذن المنبهات الدقيقة.'); }
      return;
    }
    if (act === 'fast-go') { view = 'fast'; render(); return; }
    if (act === 'dz-pick') { var dzp = dhikrPrefs(); dzp.id = el.dataset.k; savePrefs(); pushReminders(); render(); return; }
    if (act === 'dz-toggle') { var dzo = dhikrPrefs(); dzo.on = dzo.on ? 0 : 1; savePrefs(); pushReminders(); render(); return; }
    if (act === 'dz-count') { dzCount(); render(); return; }
    if (act === 'pv') { pvPlay(el, el.dataset.snd); return; }
    if (act === 'fast-toggle') {
      var fk2 = el.dataset.k, fr2 = remPrefs();
      fr2.fast[fk2] = fr2.fast[fk2] ? 0 : 1;
      savePrefs(); pushReminders(); render(); return;
    }
    if (act === 'fast-adj') {
      var sAdj = Number(el.dataset.s) || 0;
      if (sAdj === 0) prefs.hijriAdj = 0;
      else {
        var aNow = hijriAdjDays() + sAdj;
        prefs.hijriAdj = aNow < -2 ? -2 : (aNow > 2 ? 2 : aNow);
      }
      savePrefs(); pushReminders(); render(); return;
    }
    if (act === 'owed') {
      var ok2 = el.dataset.k, od = owedState();
      var delta = Number(el.dataset.d) || 0;
      od[ok2].owed = Math.max(0, od[ok2].owed + delta);
      if (od[ok2].done > od[ok2].owed) od[ok2].done = od[ok2].owed;
      savePrefs(); render(); return;
    }
    if (act === 'owed-done') {
      var ok3 = el.dataset.k, od2 = owedState();
      if (od2[ok3].done < od2[ok3].owed) od2[ok3].done++;
      savePrefs(); render(); return;
    }
    if (act === 'fast-ram') { openSheet(ramadanSheet()); return; }
    if (act === 'pick-city') { openSheet(citySheet()); return; }
    if (act === 'set-city') {
      var ci = Number(el.dataset.i);
      if (CITIES[ci]) { prefs.loc = { n: CITIES[ci].n, lat: CITIES[ci].lat, lon: CITIES[ci].lon }; savePrefs(); closeSheet(); render(); pushReminders(); }
      return;
    }
    if (act === 'use-gps') { doGps(); return; }
    if (act === 'compass-on') { startCompass(); return; }
    if (act === 'about') {
      openSheet('<h3>عن التطبيق</h3>' + aboutHTML() +
        '<div class="actions" style="margin-top:14px"><button class="btn ghost" data-act="close-about">تمام</button></div>');
      return;
    }
    if (act === 'close-about') { closeSheet(); return; }
  });

  /* ---------- اختيار القارئ ---------- */
  function flatReciters(filter) {
    var out = [];
    RECITERS.forEach(function (r) {
      r.moshaf.forEach(function (m, idx) {
        out.push({ r: r, m: m, idx: idx });
      });
    });
    if (filter) {
      var f = filter.trim();
      out = out.filter(function (x) {
        return x.r.name.indexOf(f) !== -1 || (x.m.name || '').indexOf(f) !== -1;
      });
    }
    return out;
  }
  /* قرّاء عندهم تسجيل آية بآية — بنختار منهم للمتابعة */
  function followSheet() {
    var lf = window.LISTEN_FOLLOW;
    var list = [];
    (window.RECITERS || []).forEach(function (r) {
      if (!lf) return;
      var i = lf.hafsIdx(r);
      if (i >= 0) list.push({ r: r, m: r.moshaf[i], idx: i });
    });
    var html = '<h3>قرّاء بيدعموا متابعة الصفحة</h3>' +
      '<div class="mini muted" style="margin:0 0 10px">' + arNum(list.length) + ' قارئ عندهم تسجيل آية بآية. ' +
      'لو اخترت واحد، التلاوة هتبدأ من الصفحة اللي انت واقف عليها.</div>' +
      '<div style="max-height:52dvh;overflow:auto">';
    list.forEach(function (x) {
      html += '<div class="surah" data-act="lf-use" data-id="' + x.r.id + '" data-idx="' + x.idx + '">' +
        '<div class="info"><b>' + esc(x.r.name) + '</b><span>' + esc(moshafLabel(x.m)) + '</span></div>' +
        '</div>';
    });
    html += '</div><div class="actions" style="margin-top:12px">' +
      '<button class="btn ghost" data-act="close-about">إلغاء</button></div>';
    return html;
  }

  function pickerSheet(filter) {
    var list = flatReciters(filter);
    var html = '<h3>اختار القارئ</h3>' +
      '<input id="rq" placeholder="دور بالاسم (مثلاً الدوسري)" value="' + esc(filter) + '" autocomplete="off">' +
      '<div class="mini muted" style="margin:8px 0 4px">' + nTilawa(list.length) + ' متاحة · كلها من mp3quran.net</div>' +
      '<div id="rlist" style="max-height:52dvh;overflow:auto">';
    list.slice(0, 400).forEach(function (x) {
      var sel = x.r.id === prefs.reciterId && x.idx === prefs.moshafIdx;
      var canFollow = window.LISTEN_FOLLOW && window.LISTEN_FOLLOW.supports(x.r, x.m);
      html += '<div class="surah' + (sel ? ' active' : '') + '" data-act="pick-reciter-row" data-id="' + x.r.id + '" data-idx="' + x.idx + '">' +
        (sel ? '<div class="no">✓</div>' : '') +
        '<div class="info"><b>' + esc(x.r.name) + '</b><span>' + esc(moshafLabel(x.m)) + '</span></div>' +
        (canFollow ? '<div class="mini" style="color:#ffd875;font-size:11px;white-space:nowrap">متابعة</div>' : '') +
        '</div>';
    });
    if (!list.length) html += '<div class="mini muted">مفيش قارئ بالاسم ده</div>';
    html += '</div><div class="actions" style="margin-top:12px"><button class="btn ghost" data-act="close-about">إلغاء</button></div>';
    return html;
  }

  /* ---------- الشيت ---------- */
  var sheetBack = document.getElementById('sheetBack');
  var sheet = document.getElementById('sheet');
  var sheetPushed = false;
  /* ورقة مفتوحة + زرار الرجوع في أندرويد = نقفل الورقة، مش نخرج من التطبيق */
  function openSheet(html) {
    sheet.innerHTML = html;
    sheetBack.classList.add('open');
    if (!sheetPushed) { try { history.pushState({ noorSheet: 1 }, ''); sheetPushed = true; } catch (e) {} }
  }
  function sheetClosed() { if (sheetPushed) { sheetPushed = false; try { history.back(); } catch (e) {} } }
  function closeSheet() {
    sheetBack.classList.remove('open');
    sheet.innerHTML = '';
    sheetClosed();
  }
  window.NOOR_SHEET = {
    open: openSheet,
    close: closeSheet,
    closed: sheetClosed,
    note: function () { if (!sheetPushed) { try { history.pushState({ noorSheet: 1 }, ''); sheetPushed = true; } catch (e) {} } }
  };
  window.addEventListener('popstate', function () {
    if (sheetBack.classList.contains('open')) {
      sheetPushed = false;
      sheetBack.classList.remove('open');
      sheet.innerHTML = '';
    }
  });
  sheetBack.addEventListener('click', function (e) { if (e.target === sheetBack) closeSheet(); });
  sheet.addEventListener('input', function (e) {
    if (e.target.id === 'cq') {
      var cv = e.target.value.trim();
      var box = document.getElementById('clist');
      if (!box) return;
      box.innerHTML = CITIES.map(function (c, i) {
        if (cv && c.n.indexOf(cv) === -1) return '';
        return '<div class="surah" data-act="set-city" data-i="' + i + '"><div class="info"><b>' + esc(c.n) + '</b>' +
          '<span>' + c.lat.toFixed(3) + ' ، ' + c.lon.toFixed(3) + '</span></div></div>';
      }).join('') || '<div class="mini muted">مفيش مدينة بالاسم ده</div>';
      return;
    }
    if (e.target.id === 'rq') {
      var val = e.target.value;
      var pos = val.length;
      openSheet(pickerSheet(val));
      var nq = document.getElementById('rq');
      if (nq) { nq.focus(); nq.setSelectionRange(pos, pos); }
    }
  });
  sheet.addEventListener('click', function (e) {
    var city = e.target.closest('[data-act="set-city"]');
    if (city) {
      var ci = Number(city.dataset.i);
      if (CITIES[ci]) { prefs.loc = { n: CITIES[ci].n, lat: CITIES[ci].lat, lon: CITIES[ci].lon }; savePrefs(); closeSheet(); render(); pushReminders(); }
      return;
    }
    if (e.target.closest('[data-act="use-gps"]')) { doGps(); return; }
    var use = e.target.closest('[data-act="lf-use"]');
    if (use) {
      var rid = Number(use.dataset.id);
      var midx = Number(use.dataset.idx) || 0;
      for (var ri = 0; ri < RECITERS.length; ri++) {
        if (RECITERS[ri].id === rid) { prefs.reciterId = rid; prefs.moshafIdx = midx; break; }
      }
      savePrefs(); closeSheet();
      if (window.LISTEN_FOLLOW && window.LISTEN_FOLLOW.start(reciterObj(), moshafObj())) render();
      return;
    }
    var row = e.target.closest('[data-act="pick-reciter-row"]');
    if (row) {
      prefs.reciterId = Number(row.dataset.id);
      prefs.moshafIdx = Number(row.dataset.idx);
      savePrefs(); closeSheet();
      if (current) playSurah(current.n, true);
      render();
      return;
    }
    var el = e.target.closest('[data-act]');
    if (!el) return;
    if (el.dataset.act === 'close-about') closeSheet();
    if (el.dataset.act === 'about') {
      openSheet('<h3>عن التطبيق</h3>' + aboutHTML() +
        '<div class="actions" style="margin-top:14px"><button class="btn ghost" data-act="close-about">تمام</button></div>');
    }
  });

  /* ---------- التشغيل ---------- */
  function playSurah(n, force) {
    var s = surahMeta(n);
    var url = urlFor(n);
    if (!url) { setTitle('السورة دي مش متاحة على القارئ ده'); return; }
    if (current && current.n === n && !force && audio.src) { togglePlay(); return; }
    current = { n: n, name: s.ar };
    document.getElementById('nowTitle').innerHTML = esc(s.ar) + '<small id="nowSub">' + esc(reciterObj().name) + '</small>';
    audio.pause();
    if (cached[url]) {
      getBlobUrl(url).then(function (u) { audio.src = u; audio.play().catch(function () {}); });
    } else {
      audio.src = url;
      audio.play().catch(function (e) { setTitle('مش قادر يشغل: ' + (e && e.message ? e.message : '')); });
      cacheAudio(url);
    }
    updatePlayBtn();
    render();
  }
  function getBlobUrl(url) {
    if (blobUrls[url]) return Promise.resolve(blobUrls[url]);
    return caches.open(CACHE).then(function (c) { return c.match(url); }).then(function (res) {
      if (!res) return url;
      return res.blob().then(function (b) { blobUrls[url] = URL.createObjectURL(b); return blobUrls[url]; });
    }).catch(function () { return url; });
  }
  function cacheAudio(url) {
    if (!('caches' in window) || cached[url] || pending[url]) return;
    pending[url] = true;
    fetch(url, { mode: 'cors' }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return caches.open(CACHE).then(function (c) { return c.put(url, res); });
    }).then(function () { cached[url] = true; pending[url] = false; render(); })
      .catch(function () { pending[url] = false; });
  }
  function togglePlay() {
    if (!current) { playSurah(1); return; }
    if (audio.paused) audio.play().catch(function () {}); else audio.pause();
  }
  function updatePlayBtn() {
    var b = document.getElementById('playBtn');
    if (b) b.innerHTML = audio.paused ? I('play') : I('pause');
  }
  function setTitle(t) { var el = document.getElementById('nowSub'); if (el) el.textContent = t; }

  audio.addEventListener('play', updatePlayBtn);
  audio.addEventListener('pause', updatePlayBtn);
  audio.addEventListener('timeupdate', function () {
    var d = audio.duration || 0;
    document.getElementById('seekFill').style.width = d ? ((audio.currentTime / d) * 100) + '%' : '0%';
    document.getElementById('curTime').textContent = fmt(audio.currentTime);
    document.getElementById('durTime').textContent = fmt(d);
  });
  audio.addEventListener('ended', function () {
    if (current && current.n < 114) playSurah(current.n + 1); else updatePlayBtn();
  });
  audio.addEventListener('error', function () { setTitle('فيه مشكلة في التحميل — اتأكد من النت'); updatePlayBtn(); });

  document.getElementById('playBtn').addEventListener('click', togglePlay);
  document.getElementById('prevBtn').addEventListener('click', function () { if (current && current.n > 1) playSurah(current.n - 1); });
  document.getElementById('nextBtn').addEventListener('click', function () { if (current && current.n < 114) playSurah(current.n + 1); });
  document.getElementById('dlBtn').addEventListener('click', function () {
    if (!current) { alert('اختار سورة الأول'); return; }
    var url = urlFor(current.n);
    if (!url) { alert('السورة دي مش متاحة على القارئ ده'); return; }
    if (cached[url]) { alert('السورة متاحة بدون نت بالفعل'); return; }
    setTitle('جاري التحميل...');
    cacheAudio(url);
    var iv = setInterval(function () {
      if (cached[url]) { clearInterval(iv); setTitle('اتحملت — متاحة بدون نت'); render(); }
    }, 500);
  });
  document.getElementById('seek').addEventListener('click', function (e) {
    var r = this.getBoundingClientRect();
    var x = e.clientX - r.left;
    var pct = Math.max(0, Math.min(1, 1 - (x / r.width)));
    if (audio.duration) audio.currentTime = pct * audio.duration;
  });

  if ('caches' in window) {
    caches.open(CACHE).then(function (c) { return c.keys(); }).then(function (keys) {
      keys.forEach(function (req) { cached[req.url] = true; });
      if (view === 'listen') render();
    }).catch(function () {});
  }

  document.querySelectorAll('[data-i]').forEach(function (el) { el.innerHTML = I(el.getAttribute('data-i')); });
  updatePlayBtn();
  render();
  window.MU_REFRESH = function () { view = 'read'; render(); };
  window.addEventListener('resize', function () {
    if (view === 'read' && window.MUSHAF_PAGE && window.MUSHAF_PAGE.resize) window.MUSHAF_PAGE.resize();
  });
  window.addEventListener('orientationchange', function () {
    setTimeout(function () {
      if (view === 'read' && window.MUSHAF_PAGE && window.MUSHAF_PAGE.resize) window.MUSHAF_PAGE.resize();
    }, 220);
  });
  /* نضبط جدول التنبيهات كل مرة التطبيق يفتح أو يرجع للشاشة */
  try { pushReminders(); } catch (e) {}
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') { try { pushReminders(); } catch (e) {} }
  });

  /* نتيجة استيراد ملف الأذان من الموبايل */
  window.NOOR_ADHAN_IMPORTED = function (ok, name) {
    try {
      if (ok) {
        var r = remPrefs();
        r.sound = 'import';
        r.soundPicked = 1;
        savePrefs();
        pushReminders();
        render();
      } else if (name) {
        alert(name);
      }
    } catch (e) {}
  };

  window.APP_SET_TASMEE_SURAH = function (n) {
    ts.surah = Math.max(1, Math.min(114, Number(n) || 1));
    ts.ayah = 1; ts.result = null; ts.typed = ''; ts.revealed = true;
    view = 'tasmee';
    render();
  };
})();
