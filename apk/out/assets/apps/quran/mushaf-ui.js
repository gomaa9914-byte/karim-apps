/* واجهة المصحف: الأوراق والأقسام (بحث، علامات، فهارس، تفسير، أذكار، أدعية، مفتاح الألوان) */
(function () {
  'use strict';
  var MP = window.MUSHAF_PAGE;
  var Q = window.QURAN;
  var SURAHS = window.SURAHS || [];
  var esc = MP.esc, arNum = MP.arNum;
  var sheetBack = document.getElementById('sheetBack');
  var sheet = document.getElementById('sheet');

  function open(html) {
    sheet.innerHTML = html;
    sheetBack.classList.add('open');
    if (window.NOOR_SHEET) window.NOOR_SHEET.note();
  }
  function close() {
    sheetBack.classList.remove('open');
    sheet.innerHTML = '';
    if (window.NOOR_SHEET) window.NOOR_SHEET.closed();
  }
  window.MU_UI_CLOSE = close;

  function goPage(p) { MP.go(p); close(); if (window.MU_REFRESH) window.MU_REFRESH(); }

  function juzStartPage(j) {
    for (var i = 0; i < Q.m.length; i++) if (Q.m[i][3] === j) return Q.m[i][2];
    return 1;
  }
  function surahStartPage(s) {
    for (var i = 0; i < Q.m.length; i++) if (Q.m[i][0] === s) return Q.m[i][2];
    return 1;
  }

  /* ---------- فهرس الأجزاء ---------- */
  function juzSheet() {
    var h = '<h3>فهرس الأجزاء</h3><div class="mlist">';
    for (var j = 1; j <= 30; j++) {
      var p = juzStartPage(j);
      h += '<button class="mrow" data-act="go-page" data-p="' + p + '"><span>الجزء ' + arNum(j) + '</span><span class="muted">صفحة ' + arNum(p) + '</span></button>';
    }
    return h + '</div>';
  }

  /* ---------- فهرس الصفحات ---------- */
  function pageSheet() {
    var h = '<h3>الصفحات</h3><div class="mgrid">';
    for (var p = 1; p <= 604; p++) h += '<button class="mgrid-b' + (p === MP.page() ? ' on' : '') + '" data-act="go-page" data-p="' + p + '">' + arNum(p) + '</button>';
    return h + '</div>';
  }

  /* ---------- فهرس السور ---------- */
  function surahSheet() {
    var h = '<h3>السور</h3><div class="mlist">';
    for (var s = 1; s <= 114; s++) {
      var meta = SURAHS[s - 1] || {};
      h += '<button class="mrow" data-act="go-page" data-p="' + surahStartPage(s) + '"><span>' + esc(meta.ar || ('سورة ' + s)) + '</span><span class="muted">صفحة ' + arNum(surahStartPage(s)) + '</span></button>';
    }
    return h + '</div>';
  }

  /* ---------- البحث ---------- */
  function norm(s) {
    return String(s || '')
      .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u08F0-\u08FF]/g, '')
      .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627').replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647')
      .replace(/\u0624/g, '\u0648').replace(/\u0626/g, '\u064A')
      .replace(/[^\u0621-\u064A ]/g, ' ');
  }
  var SEARCH_INDEX = null;
  function buildIndex() {
    if (SEARCH_INDEX) return SEARCH_INDEX;
    SEARCH_INDEX = Q.v.map(function (t) { return norm(t); });
    return SEARCH_INDEX;
  }
  function searchSheet(q) {
    var h = '<h3>بحث في المصحف</h3><input id="mq" value="' + esc(q || '') + '" placeholder="اكتب كلمة أو جزء من آية" autocomplete="off">';
    if (q && q.trim().length >= 2) {
      var idx = buildIndex();
      var needle = norm(q).trim();
      var res = [];
      for (var i = 0; i < idx.length && res.length < 60; i++) {
        if (idx[i].indexOf(needle) !== -1) res.push(i);
      }
      h += '<div class="mini muted" style="margin:8px 2px">' + (res.length ? arNum(res.length) + ' نتيجة' : 'مفيش نتيجة') + '</div><div class="mlist">';
      res.forEach(function (vi) {
        var m = Q.m[vi];
        h += '<button class="mrow col" data-act="go-ayah" data-vi="' + vi + '"><span class="mres">' + esc(Q.v[vi].slice(0, 90)) + '…</span>' +
          '<span class="muted">سورة ' + esc((SURAHS[m[0] - 1] || {}).ar || m[0]) + ' · آية ' + arNum(m[1]) + ' · صفحة ' + arNum(m[2]) + '</span></button>';
      });
      h += '</div>';
    }
    return h;
  }

  /* ---------- بحث السور: بالاسم أو بالرقم ---------- */
  function normName(s) {
    return String(s || '')
      .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u08F0-\u08FF]/g, '')
      .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627').replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647')
      .replace(/\u0624/g, '\u0648').replace(/\u0626/g, '\u064A')
      .replace(/\s+/g, ' ').trim().toLowerCase();
  }
  function latinDigits(s) {
    return String(s || '').replace(/[\u0660-\u0669]/g, function (d) { return String('\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669'.indexOf(d)); });
  }
  function surahMatches(q) {
    var raw = String(q || '').trim();
    if (!raw) return [];
    var lat = latinDigits(raw);
    if (/^\d+$/.test(lat)) {
      var n = parseInt(lat, 10);
      return SURAHS.filter(function (s) { return s.n === n; });
    }
    var nq = normName(raw);
    if (!nq) return [];
    var scored = [];
    SURAHS.forEach(function (s) {
      var a = normName(s.ar), a2 = a.replace(/^\u0627\u0644/, ''), b = normName(s.en || '');
      var rank = -1;
      if (a === nq || a2 === nq) rank = 0;
      else if (a.indexOf(nq) === 0 || a2.indexOf(nq) === 0) rank = 1;
      else if (a.indexOf(nq) !== -1 || a2.indexOf(nq) !== -1) rank = 2;
      else if (b && b.indexOf(nq) !== -1) rank = 3;
      if (rank >= 0) scored.push({ s: s, r: rank });
    });
    scored.sort(function (x, y) { return x.r - y.r || x.s.n - y.s.n; });
    return scored.slice(0, 10).map(function (x) { return x.s; });
  }
  function renderMsqList(q) {
    var box = document.getElementById('msqList');
    if (!box) return;
    if (!String(q || '').trim()) { box.hidden = true; box.innerHTML = ''; return; }
    var list = surahMatches(q);
    if (!list.length) {
      box.innerHTML = '<div class="msq-none">مفيش سورة بالاسم أو الرقم ده</div>';
      box.hidden = false;
      return;
    }
    box.innerHTML = list.map(function (s) {
      return '<button class="msq-row" data-act="go-surah" data-s="' + s.n + '"><b>' + esc(s.ar) + '</b>' +
        '<span>صفحة ' + arNum(surahStartPage(s.n)) + '</span></button>';
    }).join('');
    box.hidden = false;
  }
  function hideMsqList() {
    var box = document.getElementById('msqList');
    if (box) { box.hidden = true; box.innerHTML = ''; }
  }
  function goSurah(n) {
    n = Number(n) || 0;
    if (!n) return;
    var lf = window.LISTEN_FOLLOW;
    if (lf && lf.active() && document.getElementById('lfPage')) {
      for (var i = 0; i < Q.m.length; i++) if (Q.m[i][0] === n) { lf.jumpTo(i); break; }
      hideMsqList();
      return;
    }
    if (document.getElementById('tsSurah') && window.APP_SET_TASMEE_SURAH) {
      window.APP_SET_TASMEE_SURAH(n);
      hideMsqList();
      return;
    }
    hideMsqList();
    goPage(surahStartPage(n));
  }

  /* ---------- العلامات ---------- */
  function bookmarkSheet() {
    var bms = MP.state.bookmarks;
    var h = '<h3>العلامات</h3>';
    if (!bms.length) return h + '<div class="mini muted">مفيش علامات محفوظة. اضغط «حفظ علامة» وأنت واقف على أي صفحة.</div>';
    h += '<div class="mlist">';
    bms.slice().reverse().forEach(function (b, i) {
      h += '<button class="mrow" data-act="go-page" data-p="' + b + '"><span>صفحة ' + arNum(b) + '</span><span class="muted">' + esc((SURAHS[MP.surahOfPage(b) - 1] || {}).ar || '') + '</span></button>';
    });
    return h + '</div>';
  }

  /* ---------- التفسير الميسر ---------- */
  function tafsirSheet() {
    var page = MP.page();
    var idx = MP.verseAt(page);
    var h = '<h3>التفسير الميسر</h3><div class="mini muted" style="margin-bottom:8px">صفحة ' + arNum(page) + '</div>';
    if (!window.TAFSIR) return h + '<div class="mini muted">التفسير مش محمّل.</div>';
    idx.forEach(function (vi) {
      var m = Q.m[vi];
      var t = (window.TAFSIR.surahs[m[0] - 1] || [])[m[1] - 1] || '';
      h += '<div class="tafitem"><div class="taf-ref">سورة ' + esc((SURAHS[m[0] - 1] || {}).ar || m[0]) + ' · آية ' + arNum(m[1]) + '</div>' +
        '<div class="taf-ar">' + esc(Q.v[vi]) + '</div>' +
        '<div class="taf">' + esc(t) + '</div></div>';
    });
    return h;
  }

  /* ---------- الأذكار ---------- */
  function adhkarSheet(catId) {
    var A = window.ADHKAR || [];
    if (!catId) {
      var h = '<h3>الأذكار <span class="muted" style="font-size:11px">وقف لله تعالى</span></h3><div class="mlist">';
      A.forEach(function (c) {
        h += '<button class="mrow" data-act="adhkar-cat" data-id="' + c.id + '"><span>' + esc(c.name) + '</span><span class="muted">' + arNum(c.items.length) + '</span></button>';
      });
      return h + '</div>';
    }
    var cat = null;
    A.forEach(function (c) { if (String(c.id) === String(catId)) cat = c; });
    if (!cat) return '<h3>الأذكار</h3>';
    var h2 = '<div class="row between" style="margin-bottom:8px"><h3 style="margin:0">' + esc(cat.name) + '</h3>' +
      '<button class="btn sm ghost" data-act="adhkar-list">كل الأقسام</button></div>';
    cat.items.forEach(function (it, i) {
      h2 += '<div class="adh-item"><div class="adh-t">' + esc(it.t) + '</div>' +
        (it.r > 1 ? '<div class="adh-r" data-act="adh-count" data-n="' + it.r + '">التكرار: <b>' + arNum(it.r) + '</b> مرات · اضغط للعدّ</div>' : '') +
        '</div>';
    });
    h2 += '<div class="mini muted" style="margin-top:10px">من كتاب «حصن المسلم من أذكار الكتاب والسنة» للشيخ سعيد بن علي بن وهف القحطاني، كما نشره المؤلف: يسمح بطbaعه وتوزيعه مجاناً بدون حذف أو إضافة أو تغيير، وقف لله تعالى.</div>';
    return h2;
  }

  /* ---------- أدعية من القرآن ---------- */
  function duaSheet() {
    var list = window.DUAS || [];
    var h = '<h3>أدعية من القرآن الكريم</h3><div class="mlist">';
    list.forEach(function (d) {
      var vi = findVerse(d[0], d[1]);
      h += '<button class="mrow col" data-act="go-ayah" data-vi="' + vi + '"><span class="mres">' + esc(Q.v[vi]) + '</span>' +
        '<span class="muted">سورة ' + esc((SURAHS[d[0] - 1] || {}).ar || d[0]) + ' · آية ' + arNum(d[1]) + ' · صفحة ' + arNum(Q.m[vi][2]) + '</span></button>';
    });
    return h + '</div>';
  }
  function findVerse(s, a) {
    for (var i = 0; i < Q.m.length; i++) if (Q.m[i][0] === s && Q.m[i][1] === a) return i;
    return 0;
  }

  /* ---------- مفتاح الألوان ---------- */
  function legendSheet() {
    var h = '<h3>مفتاح ألوان التجويد</h3><div class="mlegend">';
    var COL = { madd: '#c2261c', ghunnah: '#1a7f37', ikhfa: '#8b2fa0', idgham: '#0b6b6b', iqlab: '#0a7f9c', qalqala: '#1550b8', tafkhim: '#a8760f', silent: '#9a9a9a' };
    MP.legend.forEach(function (l) {
      h += '<span><i style="background:' + COL[l[0]] + '"></i>' + l[1] + '</span>';
    });
    h += '</div><div class="mini muted" style="margin-top:10px">التلوين محسوب بقواعد التجويد على النص العثماني (مشروع quranic-phonemizer، رخصة MIT). الآيات اللي ماقدرناش نطابقها بدقة سايبينها من غير لون.</div>';
    return h;
  }

  /* ---------- المزيد ---------- */
  function moreSheet() {
    return '<h3>المزيد</h3><div class="mlist">' +
      '<button class="mrow" data-act="tafsir"><span>التفسير الميسر</span></button>' +
      '<button class="mrow" data-act="duas"><span>أدعية من القرآن الكريم</span></button>' +
      '<button class="mrow" data-act="adhkar"><span>الأذكار</span></button>' +
      '<button class="mrow" data-act="tasbih"><span>السبحة</span></button>' +
      '<button class="mrow" data-act="bm-backup"><span>نسخة احتياطية للعلامات</span></button>' +
      '<button class="mrow" data-act="hijri"><span>التاريخ الهجري والمناسبات</span></button>' +
      '<button class="mrow" data-act="legend"><span>مفتاح ألوان التجويد</span></button>' +
      '<button class="mrow" data-act="surah-index"><span>فهرس السور</span></button>' +
      '<button class="mrow" data-act="font-plus"><span>تكبير خط المصحف</span></button>' +
      '<button class="mrow" data-act="font-minus"><span>تصغير خط المصحف</span></button>' +
      '</div>';
  }

  /* ---------- المشاركة ---------- */
  function sharePage() {
    var page = MP.page();
    var idx = MP.verseAt(page);
    var s = Q.m[idx[0]][0], s2 = Q.m[idx[idx.length - 1]][0];
    var text = 'صفحة ' + page + ' — سورة ' + ((SURAHS[s - 1] || {}).ar || s) + '\n' +
      idx.map(function (vi) { return Q.v[vi] + ' ﴿' + Q.m[vi][1] + '﴾'; }).join('\n') +
      '\n\nمن تطبيق نور القرآن';
    if (navigator.share) {
      navigator.share({ title: 'نور القرآن — صفحة ' + page, text: text }).catch(function () {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(function () { alert('اتنسخت الصفحة'); }, function () { alert('مقدرتش أنسخ.'); });
    }
  }

  /* ---------- معالج الأحداث ---------- */
  function handle(act, el) {
    if (act === 'tasbih') { open(window.EXTRAS.tasbihSheet()); return true; }
    if (act === 'bm-backup') { open(window.EXTRAS.backupSheet()); return true; }
    if (act === 'bm-copy') { var m1 = document.getElementById('bmMsg'); if (m1) m1.textContent = window.EXTRAS.copyBackup(); return true; }
    if (act === 'bm-share') { var m2 = document.getElementById('bmMsg'); if (m2) m2.textContent = window.EXTRAS.shareBackup(); return true; }
    if (act === 'bm-import') { window.EXTRAS.importFromSheet(); return true; }
    if (act === 'hijri') { open(window.EXTRAS.hijriSheet()); return true; }
    if (act === 'tsb-tap') { window.EXTRAS.tap(); window.EXTRAS.refresh(); return true; }
    if (act === 'tsb-target') { window.EXTRAS.cycleTarget(); open(window.EXTRAS.tasbihSheet()); return true; }
    if (act === 'tsb-next') { window.EXTRAS.nextDhikr(); window.EXTRAS.refresh(); return true; }
    if (act === 'tsb-reset') { window.EXTRAS.reset(); window.EXTRAS.refresh(); return true; }
    if (act === 'prev-page') { goPage(MP.page() - 1); return true; }
    if (act === 'next-page') { goPage(MP.page() + 1); return true; }
    if (act === 'go-page') { goPage(Number(el.dataset.p)); return true; }
    if (act === 'go-ayah') {
      var vi = Number(el.dataset.vi);
      goPage(Q.m[vi][2]);
      return true;
    }
    if (act === 'focus-on') { MP.setFocus(true); return true; }
    if (act === 'focus-off') { MP.setFocus(false); return true; }
    if (act === 'go-surah') { goSurah(Number(el.dataset.s)); return true; }
    if (act === 'search') { open(searchSheet('')); var i = document.getElementById('mq'); if (i) { i.focus(); } return true; }
    if (act === 'bookmark') {
      var p = MP.page();
      var b = MP.state.bookmarks;
      var at = b.indexOf(p);
      if (at === -1) b.push(p); else b.splice(at, 1);
      try { localStorage.setItem('quran.page.v1', JSON.stringify({ page: MP.state.page, size: MP.state.size, bookmarks: b })); } catch (e) {}
      open('<h3>' + (at === -1 ? 'اتحفظت العلامة' : 'اتشالت العلامة') + '</h3><div class="mini muted">صفحة ' + arNum(p) + '</div><div class="actions" style="margin-top:12px"><button class="btn gold" data-act="close">تمام</button></div>');
      return true;
    }
    if (act === 'goto-mark') {
      var bm = MP.state.bookmarks;
      if (!bm.length) { open('<h3>مفيش علامات</h3><div class="mini muted">احفظ علامة الأول من شريط الأدوات.</div>'); return true; }
      goPage(bm[bm.length - 1]); return true;
    }
    if (act === 'juz-index') { open(juzSheet()); return true; }
    if (act === 'page-index') { open(pageSheet()); return true; }
    if (act === 'surah-index') { open(surahSheet()); return true; }
    if (act === 'tafsir') { open(tafsirSheet()); return true; }
    if (act === 'font-reset') { MP.setSizeIndex(0); return true; }
    if (act === 'tools-open') { MP.setTools(true); return true; }
    if (act === 'tools-pin') { MP.togglePin(); return true; }
    if (act === 'adhkar') { open(adhkarSheet(null)); return true; }
    if (act === 'adhkar-cat') { open(adhkarSheet(el.dataset.id)); return true; }
    if (act === 'adhkar-list') { open(adhkarSheet(null)); return true; }
    if (act === 'duas') { open(duaSheet()); return true; }
    if (act === 'legend') { open(legendSheet()); return true; }
    if (act === 'more') { open(moreSheet()); return true; }
    if (act === 'share') { sharePage(); return true; }
    if (act === 'font-plus') { MP.sizeUp(); close(); return true; }
    if (act === 'font-minus') { MP.sizeDown(); close(); return true; }
    if (act === 'close') { close(); return true; }
    if (act === 'adh-count') {
      var n = Number(el.dataset.n);
      var cur = Number(el.dataset.c || 0);
      cur = (cur + 1) % (n + 1);
      el.dataset.c = cur;
      el.innerHTML = cur ? 'عدّيت <b>' + arNum(cur) + '</b> من ' + arNum(n) : 'التكرار: <b>' + arNum(n) + '</b> مرات · اضغط للعدّ';
      return true;
    }
    return false;
  }

  document.addEventListener('click', function (e) {
    if (!(e.target && e.target.closest && e.target.closest('.msearch'))) hideMsqList();
    var el = e.target.closest('[data-act]');
    /* أي زرار في شريط الأدوات بينفّذ ويقفل الشريط، ما عدا التثبيت */
    if (el && el.closest && el.closest('#mtopbar') && el.dataset.act !== 'tools-pin' && !el.dataset.act.indexOf('tools-')) {
      setTimeout(function () { if (window.MUSHAF_PAGE && window.MUSHAF_PAGE.closeTools) window.MUSHAF_PAGE.closeTools(); }, 0);
    }
    if (!el) return;
    var act = el.dataset.act;
    if (handle(act, el)) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  document.addEventListener('keydown', function (e) {
    if (!e.target || e.target.id !== 'msq') return;
    if (e.key === 'Enter') {
      var first = document.querySelector('#msqList .msq-row');
      if (first) { e.preventDefault(); first.click(); }
    } else if (e.key === 'Escape') {
      hideMsqList();
    }
  });

  // إعادة رسم ورقة البحث عند الكتابة
  document.addEventListener('input', function (e) {
    if (e.target && e.target.id === 'msq') { renderMsqList(e.target.value); return; }
    if (e.target && e.target.id === 'mq') {
      var v = e.target.value;
      sheet.innerHTML = searchSheet(v);
      var i = document.getElementById('mq');
      if (i) { i.value = v; i.focus(); i.setSelectionRange(v.length, v.length); }
    }
  });

  // فتح ورقة عبر الرابط للاختبار (?sheet=tafsir)
  try {
    var qs = new URLSearchParams(location.search);
    var sh = qs.get('sheet');
    if (sh && window.MU_UI) { /* بعد التحميل */ }
  } catch (e) {}

  window.MU_UI = { open: open, close: close, goPage: goPage, handle: handle, sheets: {
    juz: juzSheet, pages: pageSheet, surahs: surahSheet, tafsir: tafsirSheet, adhkar: adhkarSheet, duas: duaSheet, legend: legendSheet, search: searchSheet, more: moreSheet, bookmarks: bookmarkSheet
  } };
  setTimeout(function () {
    try {
      var qs2 = new URLSearchParams(location.search);
      var sh2 = qs2.get('sheet');
      if (!sh2) return;
      if (sh2 === 'tafsir') open(tafsirSheet());
      else if (sh2 === 'adhkar') open(adhkarSheet(null));
      else if (sh2 === 'adhkar1') open(adhkarSheet(27));
      else if (sh2 === 'duas') open(duaSheet());
      else if (sh2 === 'legend') open(legendSheet());
      else if (sh2 === 'more') open(moreSheet());
      else if (sh2 === 'juz') open(juzSheet());
      else if (sh2 === 'pages') open(pageSheet());
      else if (sh2 === 'surahs') open(surahSheet());
      else if (sh2 === 'search') open(searchSheet('الرحمن'));
    } catch (e) {}
  }, 300);
})();
