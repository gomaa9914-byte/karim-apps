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
  audio.preload = 'none';
  audio.style.display = 'none';
  document.body.appendChild(audio);

  var prefs = loadPrefs();
  var view = 'read';
  var openSurah = null;
  var q = '';
  var ts = { surah: 1, ayah: 1, revealed: true, result: null };
  var current = null;
  var cached = {};
  var blobUrls = {};
  var pending = {};

  function loadPrefs() {
    var d = { reciterId: RECITERS.length ? RECITERS[0].id : '', moshafIdx: 0, font: 1, lastSurah: 0 };
    try {
      var p = JSON.parse(localStorage.getItem(PREF) || 'null');
      if (!p) return d;
      Object.keys(d).forEach(function (k) { if (p[k] === undefined) p[k] = d[k]; });
      return p;
    } catch (e) { return d; }
  }
  function savePrefs() { try { localStorage.setItem(PREF, JSON.stringify(prefs)); } catch (e) {} }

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
  function arNum(n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }); }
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
  function ayahsOf(n) { return MUSHAF.surahs[n - 1] || []; }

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
      '<div class="mini muted" style="line-height:1.8">' +
      '<b>نص المصحف:</b> ' + esc(MUSHAF.source || 'Tanzil Quran Text (Uthmani)') + '<br>' +
      'حقوق النشر: Tanzil Project — رخصة Creative Commons Attribution 3.0<br>' +
      'المصدر: <a href="https://tanzil.net" target="_blank" rel="noopener" style="color:#ffd875">tanzil.net</a> · ' +
      '<a href="https://tanzil.net/docs/text_license" target="_blank" rel="noopener" style="color:#ffd875">نص الرخصة</a><br>' +
      'النص محفوظ زي ما هو بالحرف من غير أي تعديل.<br><br>' +
      '<b>التلاوات:</b> mp3quran.net — ' +
      '<a href="https://www.mp3quran.net/privacy-en.html" target="_blank" rel="noopener" style="color:#ffd875">شروط الموقع</a><br>' +
      'الصوت بيتحمل سورة سورة، فمش كله جوه التطبيق.' +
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
    var html = '<div class="search"><input id="q" placeholder="دور على سورة بالاسم أو الرقم" autocomplete="off" value="' + esc(q) + '"></div>';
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
  function mushafHTML(n) {
    var ayahs = ayahsOf(n);
    var out = '';
    ayahs.forEach(function (t, i) {
      out += '<span class="ay" id="ay-' + (i + 1) + '">' + esc(t) + '<span class="num">' + arNum(i + 1) + '</span> </span>';
    });
    return out;
  }
  function viewSurah(n) {
    var m = surahMeta(n);
    var html = '<div class="rhead">' +
      '<button class="btn sm ghost" data-act="back-list">' + I('prev') + ' كل السور</button>' +
      '<span class="grow">' + esc(m.ar) + ' · ' + nAya(m.ayahs) + ' · ' + esc(m.type || '') + '</span>' +
      '</div>';
    html += '<div class="mushaf f' + (prefs.font || 0) + '" id="mushaf">' + mushafHTML(n) + '</div>';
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
    html += surahListHTML('listen');
    return html;
  }

  /* ================= التسميع ================= */
  function normWord(w) {
    return String(w)
      .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u08F0-\u08FF]/g, '')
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
    var refWords = tokenize(text);
    var usrWords = tokenize(ts.typed || '');
    var refNorm = refWords.map(normWord);
    var usrNorm = usrWords.map(normWord);
    var a = align(refNorm, usrNorm);
    var ok = a.marks.filter(function (x) { return x === 'ok'; }).length;
    var pct = refWords.length ? Math.round((ok / refWords.length) * 100) : 0;
    return { refWords: refWords, marks: a.marks, extra: a.extra, pct: pct, ok: ok, total: refWords.length };
  }
  function viewTasmee() {
    var ayahs = ayahsOf(ts.surah);
    if (ts.ayah > ayahs.length) ts.ayah = 1;
    var text = ayahs[ts.ayah - 1] || '';
    var html = '<div class="card"><div class="ts-head">' +
      '<select id="tsSurah">' + SURAHS.map(function (s) {
        return '<option value="' + s.n + '"' + (s.n === ts.surah ? ' selected' : '') + '>' + esc(s.ar) + '</option>';
      }).join('') + '</select>' +
      '<select id="tsAyah">' + ayahs.map(function (_, i) {
        return '<option value="' + (i + 1) + '"' + ((i + 1) === ts.ayah ? ' selected' : '') + '>آية ' + arNum(i + 1) + '</option>';
      }).join('') + '</select>' +
      '</div>';

    var body;
    if (ts.result) {
      body = ts.result.refWords.map(function (w, i) {
        var cls = ts.result.marks[i] === 'ok' ? 'w ok' : 'w miss';
        return '<span class="' + cls + '">' + esc(w) + '</span>';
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
    html += '<label class="field"><span>اكتب اللي حفظته</span>' +
      '<textarea class="recite" id="tsInput" placeholder="اكتب الآية من حفظك...">' + esc(ts.typed || '') + '</textarea></label>';
    html += '<div class="row" style="gap:8px">' +
      '<button class="btn gold grow" data-act="ts-check">' + I('check') + ' صحّح</button>' +
      '<button class="btn ghost" data-act="ts-reset">مسح</button></div>';

    if (ts.result) {
      html += '<div class="score"><div class="pct">' + arNum(ts.result.pct) + '٪</div>' +
        '<div class="bar"><i style="width:' + ts.result.pct + '%"></i></div></div>';
      html += '<div class="mini">' + nWord(ts.result.ok) + ' صح من ' + nWord(ts.result.total) + '.</div>';
      if (ts.result.extra.length) {
        html += '<div class="mini" style="color:#ffb3b3;margin-top:6px">كلمات زيادة أو غلط: ' + esc(ts.result.extra.join('، ')) + '</div>';
      }
      html += '<div class="legend"><span><b style="color:#b9f5a5">أخضر</b> صح</span>' +
        '<span><b style="color:#ffd0d0">أحمر</b> ناقص أو غلط</span></div>';
    }

    html += '<div class="divider"></div>' +
      '<div class="mini muted" style="line-height:1.8">التصحيح بيقارن اللي بتكتبه بنص الآية كلمة كلمة. ' +
      'التطبيق مبيسمعش صوتك: التعرف على الكلام محتاج سيرفر ونت، فمفيش هنا تصحيح بالسمع — ' +
      'اللي بتحفظه بتكتبه، والتطبيق يقولك الغلط فين.</div>';
    html += '</div>' + CREDIT;
    return html;
  }

  /* ================= الرسم ================= */
  var subLine = document.getElementById('subLine');
  var playerEl = document.getElementById('player');

  function render() {
    document.querySelectorAll('#seg button').forEach(function (b) {
      b.classList.toggle('on', b.dataset.view === view);
    });
    playerEl.hidden = view !== 'listen';
    var v = document.getElementById('view');

    if (view === 'read') {
      v.innerHTML = openSurah ? viewSurah(openSurah) : surahListHTML('read');
      subLine.textContent = openSurah
        ? (surahMeta(openSurah).ar + ' · ' + nAya(surahMeta(openSurah).ayahs))
        : 'المصحف كامل على الموبايل · بدون نت';
      v.scrollTop = 0;
    } else if (view === 'listen') {
      v.innerHTML = viewListen();
      subLine.textContent = 'استماع · ' + (reciterObj() ? reciterObj().name : '');
    } else {
      v.innerHTML = viewTasmee();
      subLine.textContent = 'تسميع · ' + surahMeta(ts.surah).ar;
    }
    var qi = document.getElementById('q');
    if (qi) { qi.addEventListener('input', function () { q = this.value; render(); var n = document.getElementById('q'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }); }
    var tsSel = document.getElementById('tsSurah');
    if (tsSel) tsSel.addEventListener('change', function () { ts.surah = Number(this.value); ts.ayah = 1; ts.result = null; ts.typed = ''; ts.revealed = true; render(); });
    var tsA = document.getElementById('tsAyah');
    if (tsA) tsA.addEventListener('change', function () { ts.ayah = Number(this.value); ts.result = null; ts.typed = ''; ts.revealed = true; render(); });
    var tsi = document.getElementById('tsInput');
    if (tsi) tsi.addEventListener('input', function () { ts.typed = this.value; });
  }

  /* ================= الأحداث ================= */
  document.getElementById('seg').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-view]');
    if (!b) return;
    view = b.dataset.view;
    if (view === 'read') openSurah = null;
    render();
  });

  document.getElementById('fontBtn').addEventListener('click', function () {
    prefs.font = ((prefs.font || 0) + 1) % 3;
    savePrefs();
    if (view === 'read' && openSurah) {
      var m = document.getElementById('mushaf');
      if (m) m.className = 'mushaf f' + prefs.font;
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
    if (act === 'pick-reciter') { openSheet(pickerSheet('')); return; }
    if (act === 'tasmee-here') {
      ts.surah = openSurah || 1; ts.ayah = 1; ts.result = null; ts.typed = ''; ts.revealed = true;
      view = 'tasmee'; openSurah = null; render(); return;
    }
    if (act === 'ts-toggle') { ts.revealed = !ts.revealed; render(); return; }
    if (act === 'ts-next') {
      var list = ayahsOf(ts.surah);
      ts.ayah = ts.ayah < list.length ? ts.ayah + 1 : 1;
      ts.result = null; ts.typed = ''; ts.revealed = true; render(); return;
    }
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
  function pickerSheet(filter) {
    var list = flatReciters(filter);
    var html = '<h3>اختار القارئ</h3>' +
      '<input id="rq" placeholder="دور بالاسم (مثلاً الدوسري)" value="' + esc(filter) + '" autocomplete="off">' +
      '<div class="mini muted" style="margin:8px 0 4px">' + nTilawa(list.length) + ' متاحة · كلها من mp3quran.net</div>' +
      '<div id="rlist" style="max-height:52dvh;overflow:auto">';
    list.slice(0, 400).forEach(function (x) {
      var sel = x.r.id === prefs.reciterId && x.idx === prefs.moshafIdx;
      html += '<div class="surah' + (sel ? ' active' : '') + '" data-act="pick-reciter-row" data-id="' + x.r.id + '" data-idx="' + x.idx + '">' +
        '<div class="no">' + (sel ? '✓' : '') + '</div>' +
        '<div class="info"><b>' + esc(x.r.name) + '</b><span>' + esc(moshafLabel(x.m)) + '</span></div>' +
        '</div>';
    });
    if (!list.length) html += '<div class="mini muted">مفيش قارئ بالاسم ده</div>';
    html += '</div><div class="actions" style="margin-top:12px"><button class="btn ghost" data-act="close-about">إلغاء</button></div>';
    return html;
  }

  /* ---------- الشيت ---------- */
  var sheetBack = document.getElementById('sheetBack');
  var sheet = document.getElementById('sheet');
  function openSheet(html) { sheet.innerHTML = html; sheetBack.classList.add('open'); }
  function closeSheet() { sheetBack.classList.remove('open'); sheet.innerHTML = ''; }
  sheetBack.addEventListener('click', function (e) { if (e.target === sheetBack) closeSheet(); });
  sheet.addEventListener('input', function (e) {
    if (e.target.id === 'rq') {
      var val = e.target.value;
      var pos = val.length;
      openSheet(pickerSheet(val));
      var nq = document.getElementById('rq');
      if (nq) { nq.focus(); nq.setSelectionRange(pos, pos); }
    }
  });
  sheet.addEventListener('click', function (e) {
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
})();
