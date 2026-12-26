/* محرّك صفحة المصحف: 604 صفحة، 15 سطراً، نص عثماني، تجويد، أرقام آيات في ميداليات.
   يعتمد على quran-data.js (النص والصفحات والأجزاء والأرباع وتجريد التجويد). */
(function () {
  'use strict';

  var Q = window.QURAN;
  var SURAHS = window.SURAHS || [];
  var TAFSIR = window.TAFSIR;

  var JUZ_NAMES = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر',
    'الحادي عشر', 'الثاني عشر', 'الثالث عشر', 'الرابع عشر', 'الخامس عشر', 'السادس عشر', 'السابع عشر', 'الثامن عشر',
    'التاسع عشر', 'العشرون', 'الحادي والعشرون', 'الثاني والعشرون', 'الثالث والعشرون', 'الرابع والعشرون',
    'الخامس والعشرون', 'السادس والعشرون', 'السابع والعشرون', 'الثامن والعشرون', 'التاسع والعشرون', 'الثلاثون'];

  var RULE_CLASS = {
    madd_tabii: 'madd', madd_arid_lissukun: 'madd', madd_jaiz_munfasil: 'madd', madd_wajib_muttasil: 'madd',
    madd_lazim: 'madd', madd_leen: 'madd',
    noon_ghunnah: 'ghunnah', meem_ghunnah: 'ghunnah',
    ikhfaa_noon: 'ikhfa', ikhfaa_tanween: 'ikhfa', ikhfaa_shafawi: 'ikhfa',
    idgham_ghunnah_noon: 'idgham', idgham_ghunnah_tanween: 'idgham', idgham_bila_ghunnah_noon: 'idgham',
    idgham_bila_ghunnah_tanween: 'idgham', idgham_shafawi: 'idgham', idgham_mutamathilayn: 'idgham',
    idgham_mutajanisayn_kamil: 'idgham', idgham_mutajanisayn_naqis: 'idgham', idgham_mutaqaribayn: 'idgham',
    iqlab_noon: 'iqlab', iqlab_tanween: 'iqlab',
    qalqala_sughra: 'qalqala', qalqala_kubra: 'qalqala',
    tafkheem: 'tafkhim',
    hamza_wasl_silent: 'silent', hamza_wasl_fatha: 'silent', hamza_wasl_damma: 'silent', hamza_wasl_kasra: 'silent',
    lam_shamsiyah: 'silent', vowel_silent: 'silent', silent_iltiqaa_sakinayn: 'silent', iltiqaa_sakinayn_tanween: 'silent'
  };

  var LEGEND = [
    ['madd', 'المدود'],
    ['ghunnah', 'الغنة'],
    ['ikhfa', 'الإخفاء'],
    ['idgham', 'الإدغام'],
    ['iqlab', 'الإقلاب'],
    ['qalqala', 'القلقلة'],
    ['tafkhim', 'التفخيم'],
    ['silent', 'حروف لا تُلفظ']
  ];

  var PREFS_KEY = 'quran.page.v1';
  var st = {
    page: 1,
    size: 2,          // فهرس حجم الخط
    bookmarks: [],
    panel: null,      // 'tafsir' | 'adhkar' | 'duas' | 'legend' | null
    tafsirAyah: null, // [s,a]
    adhkarCat: null,
    search: '',
    lastLine: null
  };
  var SIZES = [21, 23, 25, 27, 30];

  function loadPrefs() {
    try {
      var p = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null');
      if (p) {
        if (p.page) st.page = Math.min(604, Math.max(1, p.page));
        if (typeof p.size === 'number') st.size = Math.min(SIZES.length - 1, Math.max(0, p.size));
        if (Array.isArray(p.bookmarks)) st.bookmarks = p.bookmarks;
      }
    } catch (e) {}
  }
  function savePrefs() {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify({ page: st.page, size: st.size, bookmarks: st.bookmarks })); } catch (e) {}
  }
  loadPrefs();
  try {
    var qs = new URLSearchParams(location.search);
    if (qs.get('page')) st.page = Math.min(604, Math.max(1, parseInt(qs.get('page'), 10) || 1));
  } catch (e) {}

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function arNum(n) {
    return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; });
  }

  /* ---------- الوصول للبيانات ---------- */
  var pageFirst = {}, pageLast = {};
  for (var i = 0; i < Q.m.length; i++) {
    var p = Q.m[i][2];
    if (!(p in pageFirst)) pageFirst[p] = i;
    pageLast[p] = i;
  }
  function verseAt(page) {
    var out = [];
    for (var k = pageFirst[page]; k <= pageLast[page]; k++) out.push(k);
    return out;
  }
  function surahOfPage(page) { return Q.m[pageFirst[page]][0]; }
  function juzOfPage(page) { return Q.m[pageFirst[page]][3]; }
  function rubOfPage(page) { var r = Q.rb[page - 1]; return Math.max(1, r - 1); }  // rb stores a 1-based rub' index; the rub' itself is r-1
  function hizbOfPage(page) { return Math.ceil(rubOfPage(page) / 4); }
  function quarterOfPage(page) { return ((rubOfPage(page) - 1) % 4) + 1; }

  function surahStartPage(s) {
    for (var i = 0; i < Q.m.length; i++) if (Q.m[i][0] === s) return Q.m[i][2];
    return 1;
  }

  function findPageOfAyah(s, a) {
    for (var k = 0; k < Q.m.length; k++) if (Q.m[k][0] === s && Q.m[k][1] === a) return Q.m[k][2];
    return 1;
  }

  /* ---------- كلمات الآية مع التجويد ---------- */
  function verseWords(vi) {
    var text = Q.v[vi];
    var spans = Q.tj[vi];
    var words = [], cur = [], pos = 0;
    var ruleAt = null, si = 0;
    var spanList = [];
    if (spans) for (var k = 0; k < spans.length; k += 3) spanList.push([spans[k], spans[k + 1], spans[k + 2]]);
    var si2 = 0;
    for (var ci = 0; ci < text.length; ci++) {
      var ch = text[ci];
      if (ch === ' ') {
        if (cur.length) { words.push(cur.join('')); cur = []; }
        continue;
      }
      while (si2 < spanList.length && spanList[si2][2] <= ci) si2++;
      var cls = null;
      if (si2 < spanList.length && spanList[si2][1] <= ci && ci < spanList[si2][2]) {
        cls = RULE_CLASS[Q.tr[spanList[si2][0]]] || null;
      }
      if (cls) cur.push('<t class="tj-' + cls + '">' + esc(ch) + '</t>');
      else cur.push(esc(ch));
    }
    if (cur.length) words.push(cur.join(''));
    return words;
  }

  /* ---------- بناء أسطر الصفحة ---------- */
  function buildTokens(page) {
    var idx = verseAt(page);
    var tokens = [];
    for (var n = 0; n < idx.length; n++) {
      var vi = idx[n];
      var m = Q.m[vi];
      var s = m[0], a = m[1], ls = m[4], le = m[5];
      if (a === 1 && s > 1) {
        var hline = (n === 0) ? 1 : Math.max(1, ls - 1);
        tokens.push({ type: 'header', surah: s, line: hline, ayah: null });
      }
      var ws = verseWords(vi);
      var ls2 = ls, le2 = le;
      if (n === 0 && a === 1 && s > 1 && ls > 2) { ls2 = ls - 1; le2 = Math.max(ls2, le - 1); }
      for (var w = 0; w < ws.length; w++) {
        tokens.push({ type: 'word', html: ws[w], verse: vi, surah: s, ayah: a, line: ls2, lastLine: le2, first: w === 0 });
      }
      tokens.push({ type: 'num', num: a, verse: vi, surah: s, ayah: a, line: le2, lastLine: le2 });
    }
    return tokens;
  }

  function measureTokens(tokens, size) {
    var box = document.createElement('div');
    box.className = 'mmeasure';
    box.style.fontSize = size + 'px';
    var spans = [];
    tokens.forEach(function (t, i) {
      var el = document.createElement('span');
      if (t.type === 'header') { el.className = 'mhdr-probe'; el.textContent = 'سورة'; }
      else if (t.type === 'num') { el.className = 'mnum'; }
      else el.className = 'mw';
      el.innerHTML = t.type === 'word' ? t.html : el.innerHTML || esc(el.textContent);
      if (t.type === 'num') el.innerHTML = '<i>' + arNum(t.num) + '</i>';
      box.appendChild(el);
      spans.push(el);
      var sp = document.createElement('span');
      sp.className = 'msp';
      sp.innerHTML = '&nbsp;';
      box.appendChild(sp);
      spans.push(sp);
    });
    document.body.appendChild(box);
    var widths = spans.map(function (el) { return el.getBoundingClientRect().width; });
    document.body.removeChild(box);
    return widths;
  }

  /* يوزّع الكلمات على 15 سطراً حسب السطور المطبوعة، مع ضبط الطرفين */
  function layoutPage(page, size, availWidth) {
    var tokens = buildTokens(page);
    var widths = measureTokens(tokens, size);
    var lines = [];
    for (var i = 1; i <= 15; i++) lines.push([]);
    var overflow = false;
    var cur = 1, curW = 0;
    for (var t = 0; t < tokens.length; t++) {
      var tok = tokens[t];
      var w = widths[t * 2];
      if (tok.type === 'header') {
        if (lines[tok.line].length) { /* الصفحة فيها سطر جديد لسورة جديدة */ }
        lines[tok.line - 1].push({ type: 'header', surah: tok.surah, w: availWidth });
        cur = Math.max(cur, tok.line + 1); curW = 0;
        continue;
      }
      if (tok.type === 'word' && tok.first) {
        // الآية تبدأ على سطرها المطبوع
        if (tok.line > cur) { cur = tok.line; curW = 0; }
      }
      var space = widths[t * 2 + 1];
      if (curW > 0 && curW + w + space > availWidth && cur < tok.lastLine) {
        cur++; curW = 0;
      }
      var need = curW + w + (curW > 0 ? space : 0);
      if (need > availWidth + 0.5) overflow = true;
      if (cur > tok.lastLine) { overflow = true; cur = tok.lastLine; }
      lines[cur - 1].push({ type: tok.type, html: tok.type === 'word' ? tok.html : null, num: tok.num, w: w, v: tok.verse });
      curW = need;
    }
    var used = 0;
    for (var u = 0; u < 15; u++) if (lines[u].length) used = u + 1;
    return { lines: lines, overflow: overflow, used: used };
  }

  function fitPage(page, hostId) {
    var host = document.getElementById(hostId || 'mushafPage');
    if (!host) return null;
    var cs = getComputedStyle(host);
    var avail = (host.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) * 0.995;
    var best = null;
    // نبدأ من حجم المستخدم، ونصغّر بس لو الصفحة فاضت
    for (var sz = SIZES[st.size]; sz >= 13; sz--) {
      var r = layoutPage(page, sz, avail);
      if (!r.overflow) { best = r; best.size = sz; break; }
    }
    if (!best) { best = layoutPage(page, 15, avail); best.size = 15; }
    best.avail = avail;
    try { host.dataset.dbg = 'avail=' + Math.round(avail) + ' size=' + best.size + ' used=' + best.used + ' ovf=' + best.overflow + ' cw=' + host.clientWidth; } catch (e) {}
    return best;
  }

  function paintPage(page, hostId) {
    var host = document.getElementById(hostId || 'mushafPage');
    if (!host) return;
    var res = fitPage(page, hostId);
    if (!res) return;
    var html = '';
    var nLines = (page <= 2 && res.used) ? Math.max(1, Math.min(15, res.used)) : 15;
    for (var i = 0; i < nLines; i++) {
      var ln = res.lines[i];
      html += '<div class="mline' + (ln.length ? '' : ' empty') + '" data-line="' + (i + 1) + '">';
      if (!ln.length) { html += '&nbsp;'; }
      else if (ln.length === 1 && ln[0].type === 'header') {
        html += surahBand(ln[0].surah);
      } else {
        ln.forEach(function (t) {
          if (t.type === 'num') html += '<span class="mnum" data-v="' + t.v + '"><i>' + arNum(t.num) + '</i></span>';
          else if (t.type === 'word') html += '<span class="mw" data-v="' + t.v + '">' + t.html + '</span>';
          else if (t.type === 'header') html += surahBand(t.surah);
        });
      }
      html += '</div>';
    }
    host.innerHTML = html;
    var size = res.size;
    if (nLines < 12) size = Math.min(size * 1.45, 34);
    host.style.fontSize = size + 'px';
    host.style.gridTemplateRows = 'repeat(' + nLines + ', minmax(0, 1fr))';
    host.dataset.fit = size;
  }

  function surahBand(s) {
    var meta = SURAHS[s - 1] || {};
    var basmala = s === 1 || s === 9 ? '' : 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
    return '<span class="mband"><b>' + esc(meta.ar || ('سورة ' + s)) + '</b>' +
      (basmala ? '<i>' + basmala + '</i>' : '') + '</span>';
  }

  /* ---------- الواجهة ---------- */
  function headerHTML(page) {
    var s = surahOfPage(page);
    var j = juzOfPage(page);
    var meta = SURAHS[s - 1] || {};
    return '<div class="mphead">' +
      '<div class="mph-r">الجزء ' + (JUZ_NAMES[j - 1] || j) + '</div>' +
      '<div class="mph-c">' + arNum(page) + '</div>' +
      '<div class="mph-l">سورة ' + esc(meta.ar || s) + '</div>' +
      '</div>';
  }

  function hizbHTML(page) {
    return '<div class="mhizb">' + arNum(quarterOfPage(page)) + '/' + arNum(4) + ' · الحزب ' + arNum(hizbOfPage(page)) + '</div>';
  }

  function toolbarHTML() {
    return '<div class="mtools">' +
      btn('search', 'بحث', 'search') +
      btn('bookmark', 'حفظ علامة', 'book') +
      btn('goto-mark', 'انتقال للعلامة', 'target') +
      btn('juz-index', 'الفهرس بالأجزاء', 'list') +
      btn('page-index', 'الصفحات', 'book') +
      btn('share', 'مشاركة', 'share') +
      btn('adhkar', 'الأذكار', 'star') +
      btn('more', 'المزيد', 'more') +
      '</div>';
  }
  function btn(act, label, icon) {
    return '<button class="mtool" data-act="' + act + '"><span class="mtool-ic">' + (window.I ? window.I(icon) : '') + '</span><span>' + label + '</span></button>';
  }

  /* خانة البحث عن سورة — تُستخدم في القراءة والاستماع والتسميع */
  function searchHTML() {
    return '<div class="msearch">' +
      '<div class="msq-wrap">' +
        '<input class="msq-in" id="msq" type="search" inputmode="search" autocomplete="off" ' +
          'placeholder="ابحث عن سورة بالاسم أو الرقم" aria-label="بحث عن سورة">' +
        '<div class="msq-list" id="msqList" hidden></div>' +
      '</div>' +
    '</div>';
  }

  function view() {
    var page = st.page;
    return searchHTML() +
      headerHTML(page) +
      '<div class="mwrap">' +
        '<div class="mpage" id="mushafPage"></div>' +
        hizbHTML(page) +
      '</div>' +
      '<div class="mlegend-mini" data-act="legend">مفتاح ألوان التجويد</div>' +
      toolbarHTML() +
      '<div class="mnav mnav-sticky">' +
        '<button class="btn sm ghost" data-act="prev-page">السابقة</button>' +
        '<span class="mpg">صفحة <b>' + arNum(page) + '</b> / ' + arNum(604) + '</span>' +
        '<button class="btn sm ghost" data-act="next-page">التالية</button>' +
      '</div>' +
      '<div class="credit"><button class="credit-btn" data-act="about"><span>Developed by Kareem Gomaa</span></button></div>';
  }

  function afterRender() { paintPage(st.page); }

  function go(page) {
    st.page = Math.min(604, Math.max(1, page));
    savePrefs();
  }

  /* صندوق صفحة مستقل — يُستخدم داخل قسم الاستماع */
  function pageBox(page, id) {
    return '<div class="mwrap mwrap-embed">' +
      '<div class="mpage" id="' + id + '"></div>' +
      hizbHTML(page) +
      '</div>';
  }
  function highlightVerse(vi, hostId) {
    var host = document.getElementById(hostId || 'mushafPage');
    if (!host) return;
    var old = host.querySelectorAll('.mv-cur');
    for (var i = 0; i < old.length; i++) old[i].classList.remove('mv-cur');
    if (vi == null) return;
    var els = host.querySelectorAll('[data-v="' + vi + '"]');
    for (var j = 0; j < els.length; j++) els[j].classList.add('mv-cur');
  }

  window.MUSHAF_PAGE = {
    view: view,
    searchHTML: searchHTML,
    afterRender: afterRender,
    go: go,
    state: st,
    page: function () { return st.page; },
    paint: paintPage,
    pageBox: pageBox,
    highlightVerse: highlightVerse,
    findPageOfAyah: findPageOfAyah,
    surahOfPage: surahOfPage,
    juzOfPage: juzOfPage,
    hizbOfPage: hizbOfPage,
    quarterOfPage: quarterOfPage,
    legend: LEGEND,
    arNum: arNum,
    esc: esc,
    verseAt: verseAt,
    surahBand: surahBand,
    sizeUp: function () { st.size = Math.min(SIZES.length - 1, st.size + 1); savePrefs(); paintPage(st.page); },
    sizeDown: function () { st.size = Math.max(0, st.size - 1); savePrefs(); paintPage(st.page); }
  };
})();
