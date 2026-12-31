/* إضافات يومية: التاريخ الهجري والمناسبات، والسبحة الإلكترونية.
   الحساب بالتقويم الإسلامي (أم القرى) من المتصفح نفسه — مفيش بيانات خارجية. */
(function () {
  'use strict';

  var HIJRI_MONTHS = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة',
    'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];

  var OCCASIONS = [
    { m: 1, d: 1, name: 'رأس السنة الهجرية' },
    { m: 1, d: 10, name: 'يوم عاشوراء' },
    { m: 3, d: 12, name: 'المولد النبوي' },
    { m: 7, d: 27, name: 'الإسراء والمعراج' },
    { m: 8, d: 15, name: 'ليلة النصف من شعبان' },
    { m: 9, d: 1, name: 'أول رمضان' },
    { m: 9, d: 27, name: 'ليلة القدر (المرجّحة)' },
    { m: 10, d: 1, name: 'عيد الفطر' },
    { m: 12, d: 9, name: 'يوم عرفة' },
    { m: 12, d: 10, name: 'عيد الأضحى' }
  ];

  var fmt = null;
  function hijriFmt() {
    if (!fmt) {
      try {
        fmt = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', {
          day: 'numeric', month: 'numeric', year: 'numeric'
        });
      } catch (e) { fmt = null; }
    }
    return fmt;
  }

  /* التاريخ الهجري لليوم */
  function hijri(d) {
    var f = hijriFmt();
    if (!f) return null;
    var parts = f.formatToParts(d || new Date());
    var o = {};
    parts.forEach(function (p) { if (p.type !== 'literal') o[p.type] = p.value; });
    var m = parseInt(o.month, 10), day = parseInt(o.day, 10), y = parseInt(o.year, 10);
    return { day: day, month: m, year: y, name: HIJRI_MONTHS[m - 1] || '', text: day + ' ' + (HIJRI_MONTHS[m - 1] || '') + ' ' + y + ' هـ' };
  }

  function sameDay(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }

  /* أقرب المناسبات القادمة */
  function upcoming(count) {
    var out = [], today = new Date();
    today.setHours(0, 0, 0, 0);
    for (var i = 0; i <= 400 && out.length < (count || 4); i++) {
      var d = new Date(today.getTime() + i * 86400000);
      var h = hijri(d);
      if (!h) break;
      for (var k = 0; k < OCCASIONS.length; k++) {
        var o = OCCASIONS[k];
        if (h.month === o.m && h.day === o.d) {
          out.push({ name: o.name, date: d, days: i, hijri: h.text });
        }
      }
    }
    return out;
  }

  function daysLabel(n) {
    if (n === 0) return 'النهاردة';
    if (n === 1) return 'بكرة';
    if (n === 2) return 'بعد يومين';
    if (n <= 10) return 'بعد ' + n + ' أيام';
    return 'بعد ' + n + ' يومًا';
  }

  function gregorian(d) {
    try {
      return new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(d);
    } catch (e) { return d.toDateString(); }
  }

  /* ---------- السبحة ---------- */
  var TK = 'quran.tasbih.v1';
  var ts = { count: 0, total: 0, target: 33, dhikr: 0 };
  try { var s = JSON.parse(localStorage.getItem(TK) || 'null'); if (s) ts = Object.assign(ts, s); } catch (e) {}
  function tsSave() { try { localStorage.setItem(TK, JSON.stringify(ts)); } catch (e) {} }

  var DHIKR = [
    'سُبْحَانَ اللَّهِ',
    'الْحَمْدُ لِلَّهِ',
    'اللَّهُ أَكْبَرُ',
    'لَا إِلَهَ إِلَّا اللَّهُ',
    'أَسْتَغْفِرُ اللَّهَ',
    'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
    'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
    'سُبْحَانَ اللَّهِ الْعَظِيمِ',
    'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ'
  ];

  function tap() {
    ts.count++;
    ts.total++;
    if (ts.count >= ts.target) ts.count = 0;
    tsSave();
    try { if (navigator.vibrate) navigator.vibrate(ts.count === 0 ? [30, 60, 30] : 12); } catch (e) {}
  }

  function tasbihSheet() {
    return '<h3>السبحة</h3>' +
      '<div class="tsb">' +
        '<div class="tsb-dhikr" id="tsbDhikr">' + DHIKR[ts.dhikr % DHIKR.length] + '</div>' +
        '<button class="tsb-tap" data-act="tsb-tap" aria-label="عدّ">' +
          '<span class="tsb-num" id="tsbNum">' + ts.count + '</span>' +
          '<span class="tsb-sub">من ' + ts.target + '</span>' +
        '</button>' +
        '<div class="tsb-row">' +
          '<button class="btn sm ghost" data-act="tsb-target">الهدف ' + ts.target + '</button>' +
          '<button class="btn sm ghost" data-act="tsb-next">ذكر آخر</button>' +
          '<button class="btn sm ghost" data-act="tsb-reset">تصفير</button>' +
        '</div>' +
        '<div class="mini muted" style="text-align:center;margin-top:8px">إجمالي النهاردة: ' + ts.total + '</div>' +
      '</div>';
  }

  function hijriSheet() {
    var h = hijri(new Date());
    var up = upcoming(4);
    var html = '<h3>التاريخ الهجري</h3>' +
      '<div class="hij"><b>' + (h ? h.text : '—') + '</b><div class="mini muted">' + gregorian(new Date()) + '</div></div>';
    if (up.length) {
      html += '<div class="mlist">';
      up.forEach(function (o) {
        html += '<div class="mrow hij-row"><span>' + o.name + '</span><small>' + daysLabel(o.days) + ' · ' + o.hijri + '</small></div>';
      });
      html += '</div>';
    }
    return html;
  }


  /* ---------- نسخة احتياطية للعلامات والإعدادات ---------- */
  function backupPayload() {
    var st = (window.MUSHAF_PAGE || {}).state || {};
    return {
      app: 'noor-quran',
      v: 2,
      at: new Date().toISOString(),
      bookmarks: (st.bookmarks || []).slice(),
      page: st.page || 1,
      size: typeof st.size === 'number' ? st.size : 2,
      tasbih: { count: ts.count, total: ts.total, target: ts.target, dhikr: ts.dhikr },
      fasting: window.QURAN_FAST ? window.QURAN_FAST.exportData() : null
    };
  }

  function backupText() { return JSON.stringify(backupPayload(), null, 1); }

  function restore(text) {
    var o;
    try { o = JSON.parse(text); } catch (e) { return { ok: false, msg: 'النص مش نسخة صالحة' }; }
    if (!o || typeof o !== 'object') return { ok: false, msg: 'النص مش نسخة صالحة' };
    var st = (window.MUSHAF_PAGE || {}).state;
    if (!st) return { ok: false, msg: 'المصحف لسه بيتحمّل، جرّب تاني' };
    var added = 0;
    if (Array.isArray(o.bookmarks)) {
      st.bookmarks = st.bookmarks || [];
      o.bookmarks.forEach(function (p) {
        p = Number(p);
        if (p >= 1 && p <= 604 && st.bookmarks.indexOf(p) === -1) { st.bookmarks.push(p); added++; }
      });
      st.bookmarks.sort(function (a, b) { return a - b; });
    }
    if (o.tasbih && typeof o.tasbih === 'object') {
      ['count', 'total', 'target', 'dhikr'].forEach(function (k) {
        if (typeof o.tasbih[k] === 'number') ts[k] = o.tasbih[k];
      });
      tsSave();
    }
    if (typeof o.size === 'number' && window.MUSHAF_PAGE && window.MUSHAF_PAGE.setSizeIndex) {
      window.MUSHAF_PAGE.setSizeIndex(o.size);
    }
    var fastN = 0;
    if (o.fasting && window.QURAN_FAST) fastN = window.QURAN_FAST.importData(o.fasting) || 0;
    try {
      localStorage.setItem('quran.page.v1', JSON.stringify({ page: st.page, size: st.size, bookmarks: st.bookmarks }));
    } catch (e) {}
    return { ok: true, msg: (added ? ('اتضافت ' + added + ' علامة') : 'مفيش علامات جديدة — كلها موجودة') + (fastN ? ' · رجعت أرقام الصيام' : '') };
  }

  function backupSheet() {
    var txt = backupText();
    var n = ((window.MUSHAF_PAGE || {}).state || {}).bookmarks || [];
    return '<h3>نسخة احتياطية للعلامات</h3>' +
      '<div class="mini muted" style="margin-bottom:8px">علاماتك: ' + n.length + ' — انسخ النص ده واحفظه، وبعد ما تعيد تثبيت التطبيق الصقه تحت واستورد. النسخة فيها كمان أرقام الصيام اللي عليك.</div>' +
      '<textarea id="bmOut" class="bm-ta" readonly>' + txt.replace(/</g, '&lt;') + '</textarea>' +
      '<div class="tsb-row" style="margin:8px 0 14px">' +
        '<button class="btn sm gold" data-act="bm-copy">نسخ</button>' +
        '<button class="btn sm ghost" data-act="bm-share">مشاركة</button>' +
      '</div>' +
      '<div class="mini muted" style="margin-bottom:6px">استيراد نسخة:</div>' +
      '<textarea id="bmIn" class="bm-ta" placeholder="الصق النسخة هنا"></textarea>' +
      '<div class="tsb-row" style="margin-top:8px">' +
        '<button class="btn sm gold" data-act="bm-import">استيراد</button>' +
      '</div>' +
      '<div class="mini muted" id="bmMsg" style="margin-top:8px;text-align:center"></div>';
  }

  function copyBackup() {
    var t = backupText();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(t);
        return 'اتنسخ — الصقه في أي مكان تحبه';
      }
    } catch (e) {}
    var ta = document.getElementById('bmOut');
    if (ta) { ta.focus(); ta.select(); try { document.execCommand('copy'); return 'اتنسخ'; } catch (e) {} }
    return 'حدد النص وانسخه يدويًا';
  }

  function shareBackup() {
    var t = backupText();
    if (navigator.share) {
      navigator.share({ title: 'نسخة احتياطية — نور القرآن', text: t }).catch(function () {});
      return 'اتفتح اختيار المشاركة';
    }
    return copyBackup();
  }

  function importFromSheet() {
    var ta = document.getElementById('bmIn');
    var msg = document.getElementById('bmMsg');
    if (!ta) return;
    var r = restore(ta.value || '');
    if (msg) msg.textContent = r.msg;
    if (r.ok && window.MU_REFRESH) setTimeout(function () { window.MU_REFRESH(); }, 600);
  }

  window.EXTRAS = {
    hijri: hijri,
    upcoming: upcoming,
    tasbihSheet: tasbihSheet,
    hijriSheet: hijriSheet,
    backupSheet: backupSheet,
    copyBackup: copyBackup,
    shareBackup: shareBackup,
    importFromSheet: importFromSheet,
    restore: restore,
    tap: tap,
    state: function () { return ts; },
    save: tsSave,
    refresh: function () {
      var n = document.getElementById('tsbNum');
      if (n) n.textContent = ts.count;
      var d = document.getElementById('tsbDhikr');
      if (d) d.textContent = DHIKR[ts.dhikr % DHIKR.length];
      var sub = document.querySelector('.tsb-sub');
      if (sub) sub.textContent = 'من ' + ts.target;
    },
    nextDhikr: function () { ts.dhikr++; tsSave(); },
    cycleTarget: function () { ts.target = ts.target === 33 ? 100 : (ts.target === 100 ? 1000 : 33); tsSave(); },
    reset: function () { ts.count = 0; ts.total = 0; tsSave(); }
  };
})();
