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
    lastLine: null,
    toolsOpen: false,   // شريط الأدوات فوق مفتوح
    toolsPinned: false  // مثبّت — ما يتقفلش لوحده
  };
  var SIZES = [21, 23, 25, 27, 30];

  function loadPrefs() {
    try {
      var p = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null');
      if (p) {
        if (p.page) st.page = Math.min(604, Math.max(1, p.page));
        if (typeof p.size === 'number') st.size = Math.min(SIZES.length - 1, Math.max(0, p.size));
        if (Array.isArray(p.bookmarks)) st.bookmarks = p.bookmarks;
        if (p.toolsPinned) st.toolsPinned = true;
      }
    } catch (e) {}
  }
  function savePrefs() {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify({ page: st.page, size: st.size, bookmarks: st.bookmarks, zoom: st.zoom || 1, toolsPinned: !!st.toolsPinned })); } catch (e) {}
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
        if (cur.length) { words.push(cur); cur = []; }
        continue;
      }
      while (si2 < spanList.length && spanList[si2][2] <= ci) si2++;
      var cls = null;
      if (si2 < spanList.length && spanList[si2][1] <= ci && ci < spanList[si2][2]) {
        cls = RULE_CLASS[Q.tr[spanList[si2][0]]] || null;
      }
      cur.push({ c: ch, cls: cls || null });
    }
    if (cur.length) words.push(cur);
    return words;
  }

  /* ---------- الكشيدة: تمديد الوصلات جوّه الكلمة بدل توسيع المسافات ----------
     المصحف المطبوع ما بيعدّلش المسافة بين الكلمات؛ بيمد الحرف المتصل باللي بعده.
     هنا بنحسب مواضع الكشيدة الجايزة جوّه كل كلمة، وبعدين نضيف ـ (U+0640) عندها. */
  var MARK_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08F0-\u08FF]/;
  var LETTER_RE = /[\u0621-\u063A\u0641-\u064A\u066E\u066F\u0671-\u06D3\u06FA-\u06FF]/;
  // حروف ما بتوصلش باللي بعدها
  var NO_FWD_RE = /[\u0621\u0622\u0623\u0624\u0625\u0627\u0629\u062F\u0630\u0631\u0632\u0648\u0649\u0671\u06D5]/;
  var ALEF_RE = /[\u0622\u0623\u0625\u0627\u0671]/;

  function wordHTML(chars) {
    var out = '';
    for (var i = 0; i < chars.length; i++) {
      var c = chars[i];
      if (c.cls) out += '<t class="tj-' + c.cls + '">' + esc(c.c) + '</t>';
      else out += esc(c.c);
    }
    return out;
  }

  /* مواضع الكشيدة: فهرس الحرف اللي بتتحط الكشيدة قبله */
  function kashidaPoints(chars) {
    var starts = [];
    for (var i = 0; i < chars.length; i++) if (!MARK_RE.test(chars[i].c)) starts.push(i);
    var pts = [];
    for (var s = 0; s + 1 < starts.length; s++) {
      var a = chars[starts[s]].c, b = chars[starts[s + 1]].c;
      if (!LETTER_RE.test(a) || !LETTER_RE.test(b)) continue;
      if (NO_FWD_RE.test(a)) continue;
      if (b === '\u0621') continue;
      // لا (لام + ألف) ربط إلزامي، الكشيدة بتكسره
      if (a === '\u0644' && ALEF_RE.test(b)) continue;
      pts.push(starts[s + 1]);
    }
    return pts;
  }

  function withKashida(chars, counts) {
    var out = [];
    for (var i = 0; i < chars.length; i++) {
      var n = counts[i] || 0;
      for (var k = 0; k < n; k++) out.push({ c: '\u0640', cls: i > 0 ? chars[i - 1].cls : null });
      out.push(chars[i]);
    }
    return out;
  }

  /* ---------- بناء أسطر الصفحة ---------- */
  var BASMALA = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
  // المسافة الطبيعية بين كلمتين (بالإيم). ثابتة: ممنوع تتوسع عشان تملا السطر
  var GAP = 0.22;

  function buildTokens(page) {
    var idx = verseAt(page);
    var tokens = [];
    for (var n = 0; n < idx.length; n++) {
      var vi = idx[n];
      var m = Q.m[vi];
      var s = m[0], a = m[1], ls = m[4], le = m[5];
      if (a === 1 && s > 1) {
        var pageTop = (n === 0 && ls > 2);
        var hline = (n === 0) ? 1 : Math.max(1, ls - 1);
        tokens.push({ type: 'header', surah: s, line: hline, ayah: null, pageTop: pageTop });
        // سورة بتبدأ أول الصفحة: سطر اسم السورة، وتحته سطر البسملة لوحدها، زي المطبوع
        if (pageTop) tokens.push({ type: 'basmala', surah: s, line: ls - 1 });
      }
      var ws = verseWords(vi);
      var ls2 = ls, le2 = le;
      for (var w = 0; w < ws.length; w++) {
        tokens.push({ type: 'word', chars: ws[w], html: wordHTML(ws[w]), verse: vi, surah: s, ayah: a, line: ls2, lastLine: le2, first: w === 0 });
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
      else if (t.type === 'basmala') { el.className = 'mbasmala'; el.textContent = BASMALA; }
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
    var drift = 0;
    var cur = 1, curW = 0;
    for (var t = 0; t < tokens.length; t++) {
      var tok = tokens[t];
      var w = widths[t * 2];
      if (tok.type === 'header') {
        if (lines[tok.line].length) { /* الصفحة فيها سطر جديد لسورة جديدة */ }
        lines[tok.line - 1].push({ type: 'header', surah: tok.surah, w: availWidth, pageTop: tok.pageTop });
        cur = Math.max(cur, tok.line + 1); curW = 0;
        continue;
      }
      if (tok.type === 'basmala') {
        lines[tok.line - 1].push({ type: 'basmala', w: availWidth });
        cur = Math.max(cur, tok.line + 1); curW = 0;
        continue;
      }
      if (tok.type === 'word' && tok.first) {
        // الآية تبدأ على سطرها المطبوع
        if (tok.line > cur) { cur = tok.line; curW = 0; }
      }
      var space = size * GAP;
      // الميدالية بتتحسب مع آخر كلمة في الآية كوحدة واحدة، عشان ما تفضلش لوحدها في سطر
      if (tok.type === 'num') continue;
      var nx = tokens[t + 1];
      var withNum = (tok.type === 'word' && nx && nx.type === 'num' && nx.verse === tok.verse);
      var numW = withNum ? widths[(t + 1) * 2] : 0;
      var wEff = w + (withNum ? space + numW : 0);
      if (curW > 0 && curW + wEff + space > availWidth && cur < tok.lastLine) {
        cur++; curW = 0;
      }
      var need = curW + wEff + (curW > 0 ? space : 0);
      if (need > availWidth + 0.5) overflow = true;
      if (cur > tok.lastLine) { overflow = true; cur = tok.lastLine; }
      lines[cur - 1].push({ type: tok.type, html: tok.type === 'word' ? tok.html : null, chars: tok.chars, num: tok.num, w: w, v: tok.verse });
      if (withNum) lines[cur - 1].push({ type: 'num', num: nx.num, w: numW, v: tok.verse });
      if (tok.type === 'word' && cur !== tok.line) drift++;
      curW = need;
    }
    var used = 0;
    for (var u = 0; u < 15; u++) if (lines[u].length) used = u + 1;
    return { lines: lines, overflow: overflow, used: used, drift: drift };
  }

  /* ---------- الأسطر من بيانات QUL المطبوعة (mushaf-lines.js) ---------- */
  var ML = window.MLAYOUT || null;

  function measureMany(htmls, size) {
    if (!htmls.length) return [];
    var box = document.createElement('div');
    box.className = 'mmeasure';
    box.style.fontSize = size + 'px';
    box.innerHTML = htmls.map(function (h) { return '<span class="mw">' + h + '</span>'; }).join('');
    document.body.appendChild(box);
    var kids = box.children, out = [];
    for (var i = 0; i < kids.length; i++) out.push(kids[i].getBoundingClientRect().width);
    document.body.removeChild(box);
    return out;
  }

  function layoutFromData(page, size, avail) {
    var data = ML && ML[page];
    if (!data) return null;
    // 1) نجمع كل الكلمات اللي في الصفحة ونقيسها مرة واحدة
    var htmls = [], keys = {}, order = [];
    for (var i = 0; i < data.length; i++) {
      var row = data[i];
      if (!row || row[0] !== 'a') continue;
      for (var g = 0; g < row[2].length; g++) {
        var seg = row[2][g], vi = seg[0], ws = verseWords(vi);
        for (var w = seg[1]; w <= seg[2]; w++) {
          if (!ws[w]) continue;
          var key = vi + ':' + w;
          if (!(key in keys)) { keys[key] = htmls.length; htmls.push(wordHTML(ws[w])); order.push([vi, w]); }
        }
      }
    }
    var widths = measureMany(htmls, size);
    var medW = measureMany(['<span class="mnum"><i>' + arNum(1) + '</i></span>'], size)[0] || size;
    // 2) نبني الأسطر بالترتيب المطبوع
    var lines = [], centered = [], used = 0, overflow = false, space = size * GAP;
    for (var l = 0; l < 15; l++) { lines.push([]); centered.push(0); }
    for (var r = 0; r < data.length && r < 15; r++) {
      var row2 = data[r];
      if (!row2) continue;
      var toks = lines[r];
      if (row2[0] === 'h') { toks.push({ type: 'header', surah: row2[1], pageTop: true, w: avail }); used = r + 1; continue; }
      if (row2[0] === 'b') { toks.push({ type: 'basmala', w: avail }); used = r + 1; continue; }
      centered[r] = row2[1] ? 1 : 0;
      var total = 0;
      for (var g2 = 0; g2 < row2[2].length; g2++) {
        var seg2 = row2[2][g2], vi2 = seg2[0], ws2 = verseWords(vi2);
        for (var w2 = seg2[1]; w2 <= seg2[2]; w2++) {
          var k2 = keys[vi2 + ':' + w2];
          if (k2 === undefined || !ws2[w2]) continue;
          var ww = widths[k2];
          toks.push({ type: 'word', chars: ws2[w2], html: htmls[k2], w: ww, v: vi2 });
          total += ww + (toks.length > 1 ? space : 0);
        }
        if (seg2[3]) {
          toks.push({ type: 'num', num: Q.m[vi2][1], w: medW, v: vi2 });
          total += medW + space;
        }
      }
      if (total > avail + 0.5) overflow = true;
      if (toks.length) used = r + 1;
    }
    return { lines: lines, centered: centered, overflow: overflow, used: used, fromData: true };
  }

  function fitPage(page, hostId, limit, rows) {
    var host = document.getElementById(hostId || 'mushafPage');
    if (!host) return null;
    var cs = getComputedStyle(host);
    var avail = (host.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) * 0.995;
    // أكبر خط ممكن: محصور بالعرض (سطر ما يفيش) وبالارتفاع (عدد سطور الصفحة)
    var innerH = host.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    var rowH = innerH / (rows || 15);
    var factor = [0.88, 0.94, 1, 1.07, 1.14][st.size];
    if (factor == null) factor = 1;
    var cap = Math.floor((rowH / 1.06) * factor);
    // بحث ثنائي على أكبر حجم مش بيطلع بره السطور المطبوعة
    var best = null;
    var lo = 11, hi = Math.min(cap, 64);
    if (limit) hi = Math.min(hi, limit);
    var useData = !!(ML && ML[page]);
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      var r = useData ? layoutFromData(page, mid, avail) : layoutPage(page, mid, avail);
      if (!r) r = layoutPage(page, mid, avail);
      if (r.overflow) { hi = mid - 1; }
      else { r.size = mid; best = r; lo = mid + 1; }
    }
    if (!best) { best = useData ? layoutFromData(page, 11, avail) : layoutPage(page, 11, avail); if (!best) best = layoutPage(page, 11, avail); best.size = 11; }
    best.avail = avail;
    try { host.dataset.dbg = 'avail=' + Math.round(avail) + ' size=' + best.size + ' used=' + best.used + ' ovf=' + best.overflow + ' drift=' + (best.drift || 0) + ' cap=' + cap; } catch (e) {}
    return best;
  }

  /* قياس مساحة رسمية جوّه الصفحة (مخفية) */
  function probeBox(htmlStr, size, spaceW) {
    var box = document.createElement('div');
    box.className = 'mmeasure';
    box.style.fontSize = size + 'px';
    box.style.display = 'flex';
    box.style.alignItems = 'center';
    box.style.gap = spaceW + 'px';
    box.innerHTML = htmlStr;
    document.body.appendChild(box);
    var w = box.getBoundingClientRect().width;
    document.body.removeChild(box);
    return w;
  }

  /* عرض كشيدة واحدة على الحجم الحالي */
  function kashidaWidth(size) {
    var w = probeBox('<span class="mw">بِسْـمِ</span>', size, 0) - probeBox('<span class="mw">بِسْمِ</span>', size, 0);
    return w > 0.5 ? w : size * 0.35;
  }

  /* تمديد سطر بالكشيدة لحد ما يقرب من عرض الصفحة — من غير أي تغيير في المسافات */
  function fillLine(line, size, avail, spaceW, kashW) {
    var words = [], nat = 0, i;
    for (i = 0; i < line.length; i++) {
      nat += line[i].w;
      if (line[i].type === 'word') words.push(line[i]);
    }
    nat += spaceW * Math.max(0, line.length - 1);
    var target = avail - 2;
    var need = target - nat;
    if (need < 3) return;
    var points = [];
    for (var wi = 0; wi < words.length; wi++) {
      var pts = kashidaPoints(words[wi].chars);
      for (var pi = 0; pi < pts.length; pi++) points.push({ wi: wi, at: pts[pi] });
    }
    if (!points.length) return;
    // لو السطر قصير أكتر من اللي الكشيدة تقدر تكمله (زي آخر سطر في السورة)
    // نسيبه بعرضه الطبيعي في النص، مفيش تمديد
    if (need > points.length * 3 * kashW) return;
    var counts = [];
    for (i = 0; i < points.length; i++) counts.push(0);
    var want = Math.min(points.length * 3, Math.round(need / kashW));
    if (want < 1) return;
    for (i = 0; i < want; i++) counts[i % counts.length]++;

    function render() {
      for (var w2 = 0; w2 < words.length; w2++) {
        var map = {};
        for (var p2 = 0; p2 < points.length; p2++) if (points[p2].wi === w2) map[points[p2].at] = counts[p2];
        words[w2].html = wordHTML(withKashida(words[w2].chars, map));
      }
      var parts = [];
      for (var l2 = 0; l2 < line.length; l2++) {
        var t2 = line[l2];
        if (t2.type === 'num') parts.push('<span class="mnum"><i>' + arNum(t2.num) + '</i></span>');
        else if (t2.type === 'word') parts.push('<span class="mw">' + t2.html + '</span>');
      }
      return parts.join('');
    }

    var html = render();
    var w = probeBox(html, size, spaceW);
    var round = 0;
    while (round++ < 3) {
      var resid = target - w;
      if (Math.abs(resid) <= Math.max(1.5, kashW * 0.5)) break;
      var dir = resid > 0 ? 1 : -1;
      var steps = Math.max(1, Math.round(Math.abs(resid) / kashW));
      var changed = 0;
      for (var s2 = 0; s2 < steps; s2++) {
        for (var q = 0; q < counts.length; q++) {
          var qi = (s2 + q) % counts.length;
          if (dir > 0 ? counts[qi] < 3 : counts[qi] > 0) { counts[qi] += dir; changed++; break; }
        }
      }
      if (!changed) break;
      html = render();
      w = probeBox(html, size, spaceW);
    }
    var guard = 0;
    while (w > target + 0.5 && guard++ < 14) {
      for (var r2 = counts.length - 1; r2 >= 0; r2--) if (counts[r2] > 0) { counts[r2]--; break; }
      html = render();
      w = probeBox(html, size, spaceW);
    }
  }

  function paintPage(page, hostId, limit, depth) {
    var host = document.getElementById(hostId || 'mushafPage');
    if (!host) return;
    depth = depth || 0;
    var res = fitPage(page, hostId, limit);
    if (!res) return;
    var size = res.size;
    var spaceW = Math.round(size * GAP * 100) / 100;
    var kashW = kashidaWidth(size);
    var html = '';
    var nLines = res.fromData ? Math.max(1, Math.min(15, res.used || 15)) : ((page <= 2 && res.used) ? Math.max(1, Math.min(15, res.used)) : 15);
    // صفحة قصيرة (١ و٢): نعيد القياس على عدد سطورها الفعلي بدل ما نكبّر الخط بتقدير
    if (nLines < 15 && !res.fromData) {
      var res2 = fitPage(page, hostId, limit, nLines);
      if (res2) res = res2;
      size = res.size;
      spaceW = Math.round(size * GAP * 100) / 100;
      kashW = kashidaWidth(size);
    }
    for (var i = 0; i < nLines; i++) {
      var ln = res.lines[i];
      html += '<div class="mline' + (ln.length ? '' : ' empty') + '" data-line="' + (i + 1) + '" style="gap:' + spaceW + 'px">';
      if (!ln.length) { html += '&nbsp;'; }
      else if (ln.length === 1 && ln[0].type === 'header') {
        html += surahBand(ln[0].surah, !ln[0].pageTop);
      } else if (ln.length === 1 && ln[0].type === 'basmala') {
        html += '<span class="mbasmala">' + BASMALA + '</span>';
      } else {
        // السطور اللي المطبوع بيوسّطها (زي بسملة الفاتحة) تفضل بعرضها الطبيعي في النص
        if (!(res.centered && res.centered[i])) fillLine(ln, size, res.avail, spaceW, kashW);
        ln.forEach(function (t) {
          if (t.type === 'num') html += '<span class="mnum" data-v="' + t.v + '"><i>' + arNum(t.num) + '</i></span>';
          else if (t.type === 'word') html += '<span class="mw" data-v="' + t.v + '">' + t.html + '</span>';
          else if (t.type === 'header') html += surahBand(t.surah, !t.pageTop);
          else if (t.type === 'basmala') html += '<span class="mbasmala">' + BASMALA + '</span>';
        });
      }
      html += '</div>';
    }
    host.innerHTML = html;
    host.style.fontSize = size + 'px';
    host.style.gridTemplateRows = 'repeat(' + nLines + ', minmax(0, 1fr))';
    host.dataset.fit = size;
    // حرس أخير: لو أي سطر طلع بره إطار الصفحة (خط لسه ما اتحملش مثلًا) نصغّر لحد ما يدخل
    if (depth < 4) {
      var over = 0;
      var els = host.querySelectorAll('.mline');
      for (var q = 0; q < els.length; q++) {
        var d = els[q].scrollWidth - els[q].clientWidth;
        if (d > over) over = d;
      }
      if (over > 1 && size > 11) {
        var cw = host.clientWidth || 1;
        var next = Math.max(11, Math.floor(size * cw / (cw + over)));
        paintPage(page, hostId, next, depth + 1);
      }
    }
  }

  function surahBand(s, withBasmala) {
    var meta = SURAHS[s - 1] || {};
    var basmala = (withBasmala !== false && s !== 1 && s !== 9) ? BASMALA : '';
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

  /* شريط الأدوات فوق المصحف: المزيد في الطرف، والتثبيت في الطرف التاني */
  function toolbarHTML() {
    return '<div class="mtool-strip">' +
      btn('search', 'بحث', 'search', 'بحث عن سورة') +
      btn('bookmark', 'علامة', 'book', 'حفظ علامة على الصفحة') +
      btn('goto-mark', 'للعلامة', 'target', 'انتقال للعلامة') +
      btn('page-index', 'الصفحات', 'book', 'فهرس الصفحات') +
      btn('juz-index', 'الأجزاء', 'list', 'الفهرس بالأجزاء') +
      btn('share', 'مشاركة', 'share', 'مشاركة الصفحة') +
      btn('adhkar', 'الأذكار', 'star', 'الأذكار') +
      btn('surah-index', 'السور', 'list', 'فهرس السور') +
      '</div>' +
      btn('tools-pin', '', 'lock', 'ثبّت الشريط مفتوح', 'mtool-pin');
  }
  function btn(act, label, icon, title, cls) {
    return '<button class="mtool' + (cls ? ' ' + cls : '') + '" data-act="' + act + '"' +
      (title ? ' title="' + title + '" aria-label="' + title + '"' : '') + '>' +
      '<span class="mtool-ic">' + (window.I ? window.I(icon) : '') + '</span>' +
      (label ? '<span>' + label + '</span>' : '') + '</button>';
  }

  /* فتح/قفل شريط الأدوات. الشريط طبقة فوق الصفحة، فإظهاره واخفاؤه ما بيحركش النص. */
  function placeTopbar() {
    var bar = document.getElementById('mtopbar');
    var v = document.getElementById('view');
    if (!bar || !v) return;
    var r = v.getBoundingClientRect();
    bar.style.top = Math.max(0, Math.round(r.top)) + 'px';
  }
  function setTools(open) {
    st.toolsOpen = !!open;
    var bar = document.getElementById('mtopbar');
    if (!bar) return;
    placeTopbar();
    bar.classList.toggle('on', st.toolsOpen);
    bar.classList.toggle('pinned', !!st.toolsPinned);
  }
  function togglePin() {
    st.toolsPinned = !st.toolsPinned;
    savePrefs();
    setTools(st.toolsPinned ? true : st.toolsOpen);
  }

  /* خانة البحث عن سورة — تُستخدم في القراءة والاستماع والتسميع */
  function searchHTML() {
    return '<div class="msearch">' +
      '<div class="msq-wrap">' +
        '<input class="msq-in" id="msq" type="search" inputmode="search" autocomplete="off" ' +
          'placeholder="ابحث عن سورة بالاسم أو الرقم" aria-label="بحث عن سورة">' +
        '<div class="msq-list" id="msqList" hidden></div>' +
      '</div>' +
      '<div class="mfont">' +
        '<button class="mfont-b" data-act="font-plus" aria-label="تكبير خط المصحف">+</button>' +
        '<button class="mfont-l" id="mfontLvl" data-act="font-reset" title="دوس ترجع لحجم الشاشة" aria-label="مستوى خط المصحف — دوس ترجع لحجم الشاشة">' + arNum(st.size + 1) + '</button>' +
        '<button class="mfont-b" data-act="font-minus" aria-label="تصغير خط المصحف">&minus;</button>' +
      '</div>' +
    '</div>';
  }

  /* حجم خط المصحف = تكبير الصفحة نفسها.
     الصفحة مطبوعة بـ15 سطر وبتتظبط على ارتفاع الشاشة، فتكبير الخط جوه صندوق ثابت
     مش بينفع — التكبير بيوسّع الصفحة كلها وبتتسحب، وده نفس مسار التكبير بالإيدين. */
  var FONT_STEPS = [1, 1.12, 1.26, 1.42, 1.6];
  function levelOf(s) {
    var best = 0, bd = 1e9;
    for (var i = 0; i < FONT_STEPS.length; i++) {
      var d = Math.abs(FONT_STEPS[i] - s);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  function syncFontLvl() {
    var i = levelOf(zs.s);
    var el = document.getElementById('mfontLvl');
    if (el) { el.textContent = arNum(i + 1) + (i > 0 ? ' \u21ba' : ''); el.classList.toggle('on', i > 0); }
    var mn = document.querySelector('[data-act=font-minus]');
    var mx = document.querySelector('[data-act=font-plus]');
    if (mn) mn.classList.toggle('dim', i <= 0);
    if (mx) mx.classList.toggle('dim', i >= FONT_STEPS.length - 1);
  }
  function setSize(i) {
    i = Math.min(FONT_STEPS.length - 1, Math.max(0, Number(i) || 0));
    st.size = i;
    zoomAnim();
    setZoom(FONT_STEPS[i], true);
    syncFontLvl();
    if (i > 0) zoomHint();
  }
  /* تلميح مرة واحدة إن الرقم بيرجّع لحجم الشاشة */
  function zoomHint() {
    try {
      if (localStorage.getItem('quran.zoomhint.v1')) return;
      localStorage.setItem('quran.zoomhint.v1', '1');
    } catch (e) { return; }
    var sub = document.getElementById('subLine');
    if (!sub) return;
    var old = sub.textContent;
    sub.textContent = 'حجم الصفحة ' + arNum(levelOf(zs.s) + 1) + ' — دوس على الرقم ترجع لحجم الشاشة';
    setTimeout(function () {
      var s2 = document.getElementById('subLine');
      if (s2 && s2.textContent.indexOf('دوس على الرقم') > -1) s2.textContent = old;
    }, 5200);
  }

  function view() {
    var page = st.page;
    return '<div class="mtopbar' + (st.toolsOpen ? ' on' : '') + (st.toolsPinned ? ' pinned' : '') + '" id="mtopbar">' +
        toolbarHTML() + '</div>' +
      '<div class="rchrome" id="rchrome">' +
        searchHTML() + headerHTML(page) +
      '</div>' +
      '<div class="rstage" id="rstage">' +
        '<div class="mpage" id="mushafPage"></div>' +
      '</div>' +
      '<div class="pbar" id="pbar">' +
        '<button class="btn sm ghost" data-act="prev-page">السابقة</button>' +
        '<span class="mpg">صفحة <b>' + arNum(page) + '</b> / ' + arNum(604) + '</span>' +
        '<button class="btn sm ghost" data-act="next-page">التالية</button>' +
        '<button class="btn sm ghost pfocus" data-act="focus-on" aria-label="ملء الشاشة">⤢</button>' +
      '</div>' +
      '<div id="rmore">' +
        hizbHTML(page) +
        '<div class="mlegend-mini" data-act="legend">مفتاح ألوان التجويد</div>' +
        '<div class="credit"><button class="credit-btn" data-act="about"><span>Developed by Kareem Gomaa</span></button></div>' +
      '</div>';
  }

  /* ارتفاع الصفحة بيتقاس بالبكسل من الشاشة نفسها — مش من dvh ولا sticky،
     عشان يشتغل زي ما هو في WebView الأندرويد */
  function sizePage() {
    var view = document.getElementById('view');
    var host = document.getElementById('mushafPage');
    var stage = document.getElementById('rstage');
    if (!view || !host) return;
    var cs = getComputedStyle(view);
    var used = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
    for (var i = 0; i < view.children.length; i++) {
      var el = view.children[i];
      if (el.id === 'rstage' || el.id === 'rmore' || el.id === 'mtopbar' || el.offsetParent === null) continue;
      var s = getComputedStyle(el);
      used += el.offsetHeight + (parseFloat(s.marginTop) || 0) + (parseFloat(s.marginBottom) || 0);
    }
    var avail = Math.max(240, view.clientHeight - used - 2);
    if (stage) stage.style.height = Math.round(avail) + 'px';
    // ما نمدش الصفحة أكتر من نسبة صفحة المصحف، عشان تباعد السطور ما يوسعش
    var maxH = Math.round(host.clientWidth * (document.body.classList.contains('focus') ? 1.95 : 1.58));
    host.style.height = Math.max(240, Math.round(Math.min(avail, maxH))) + 'px';
  }

  function afterRender() {
    sizePage(); paintPage(st.page); applyZoom(); bindStage(); bindChrome(); setTools(st.toolsOpen); syncFontLvl();
    // الخط لازم يكون محمّل قبل قياس الكلمات، وإلا القياس يطلع بالخط البديل والصفحة تفيض
    if (document.fonts && document.fonts.load) {
      try {
        document.fonts.load('20px QHafs').then(function () {
          if (document.getElementById('mushafPage')) { paintPage(st.page); applyZoom(); }
        }, function () {});
      } catch (e) {}
    }
  }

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

  /* ---------- تكبير الصفحة بالإيدين (تكبير الشكل مش إعادة ترتيب النص) ---------- */
  var zs = { s: 1, tx: 0, ty: 0 };
  try {
    var pz = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null');
    if (pz && pz.zoom) zs.s = Math.max(1, Math.min(3, Number(pz.zoom) || 1));
  } catch (e) {}
  st.zoom = zs.s;

  function clampZoom(v) { return Math.max(1, Math.min(3, Number(v) || 1)); }

  /* حدود السحب: الصفحة ما تتسحبش بعد حدودها، فما ينفعش تقف قدام فراغ */
  function panLimits() {
    var stg = document.getElementById('rstage');
    var host = document.getElementById('mushafPage');
    if (!stg || !host) return { ox: 0, oy: 0 };
    var sw = stg.clientWidth || 0, sh = stg.clientHeight || 0;
    var w = host.offsetWidth || 0, h = host.offsetHeight || 0;
    return {
      ox: Math.max(0, (w * zs.s - sw) / 2),
      oy: Math.max(0, (h * zs.s - sh) / 2)
    };
  }
  function clampPan() {
    var l = panLimits();
    if (zs.s <= 1.001) { zs.tx = 0; zs.ty = 0; return; }
    if (zs.tx > l.ox) zs.tx = l.ox;
    if (zs.tx < -l.ox) zs.tx = -l.ox;
    if (zs.ty > l.oy) zs.ty = l.oy;
    if (zs.ty < -l.oy) zs.ty = -l.oy;
  }
  function applyZoom() {
    var host = document.getElementById('mushafPage');
    if (!host) return;
    clampPan();
    host.style.transformOrigin = '50% 50%';
    if (zs.s <= 1.001 && !zs.tx && !zs.ty) { host.style.transform = ''; return; }
    host.style.transform = 'translate(' + zs.tx + 'px,' + zs.ty + 'px) scale(' + zs.s + ')';
  }
  /* حركة قصيرة عشان التغيير يبان مقصود */
  function zoomAnim() {
    var host = document.getElementById('mushafPage');
    if (!host) return;
    host.style.transition = 'transform .15s ease';
    if (zoomAnim.t) clearTimeout(zoomAnim.t);
    zoomAnim.t = setTimeout(function () {
      var h2 = document.getElementById('mushafPage');
      if (h2) h2.style.transition = '';
    }, 190);
  }
  function setZoom(s, save, ax, ay) {
    var prev = zs.s;
    var next = clampZoom(s);
    if (Math.abs(next - prev) > 0.0001) {
      if (typeof ax === 'number' && typeof ay === 'number') {
        /* نثبّت النقطة اللي تحت الصباع أو تحت نص الشاشة */
        var xa = (ax - zs.tx) / prev, ya = (ay - zs.ty) / prev;
        zs.tx = ax - xa * next;
        zs.ty = ay - ya * next;
      } else {
        zs.tx = zs.tx * (next / prev);
        zs.ty = zs.ty * (next / prev);
      }
    }
    zs.s = next;
    if (zs.s <= 1.001) { zs.tx = 0; zs.ty = 0; }
    st.zoom = zs.s;
    applyZoom();
    if (save !== false) savePrefs();
  }

  /* ---------- وضع ملء الشاشة ---------- */
  function setFocus(on) {
    document.body.classList.toggle('focus', !!on);
    st.focus = !!on;
    if (window.MU_REFRESH) window.MU_REFRESH();
    else { sizePage(); paintPage(st.page); applyZoom(); }
  }
  function isFocus() { return document.body.classList.contains('focus'); }

  /* ---------- قلب الصفحات باللمس: دوسة يمين/شمال + سحب ---------- */
  var tt = { on: false, x: 0, y: 0, lx: 0, ly: 0, pinch: false, d0: 0, s0: 1, moved: 0, last: 0 };
  function dist(t) {
    var dx = t[0].clientX - t[1].clientX, dy = t[0].clientY - t[1].clientY;
    return Math.sqrt(dx * dx + dy * dy) || 1;
  }
  function turn(d) {
    var p = st.page + d;
    if (p < 1 || p > 604) return;
    go(p);
    if (!st.toolsPinned && st.toolsOpen) setTools(false);
    if (window.MU_REFRESH) window.MU_REFRESH();
  }

  /* الدوسة على الصفحة بتقلب فورًا — من غير أي تأخير.
     الدوسة المزدوجة بقت على الشريط اللي فوق (اسم السورة ورقم الصفحة)، فمفيش تعارض. */
  function tapTurn(dir) {
    if (st.toolsOpen && !st.toolsPinned) { setTools(false); return; }
    turn(dir);
  }

  /* دوسة مزدوجة على الشريط العلوي تفتح شريط الأدوات */
  function bindChrome() {
    var ch = document.getElementById('rchrome');
    if (!ch || ch.dataset.dtap) return;
    ch.dataset.dtap = '1';
    var last = 0;
    ch.addEventListener('touchend', function (e) {
      var t = e.target;
      if (t && t.closest && t.closest('input,button,a')) return;
      var now = Date.now();
      if (now - last < 360) {
        last = 0;
        if (e.cancelable) e.preventDefault();
        setTools(true);
      } else last = now;
    }, { passive: false });
    ch.addEventListener('dblclick', function (e) {
      var t = e.target;
      if (t && t.closest && t.closest('input,button,a')) return;
      setTools(true);
    });
  }

  var lpTimer = null;
  function clearLong() { if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; } }
  function onTS(e) {
    if (e.touches.length >= 2) {
      tt.pinch = true; tt.d0 = dist(e.touches); tt.s0 = zs.s;
      return;
    }
    tt.on = true; tt.pinch = false; tt.moved = 0; tt.longFired = false;
    tt.x = tt.lx = e.touches[0].clientX;
    tt.y = tt.ly = e.touches[0].clientY;
    clearLong();
    lpTimer = setTimeout(function () {
      lpTimer = null;
      if (tt.on && tt.moved < 14 && !isFocus() && !st.toolsOpen) { tt.longFired = true; setTools(true); }
    }, 550);
  }
  function onTM(e) {
    if (tt.pinch && e.touches.length >= 2) {
      if (e.cancelable) e.preventDefault();
      var stg0 = document.getElementById('rstage');
      var mx = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      var my = (e.touches[0].clientY + e.touches[1].clientY) / 2;
      var rc0 = stg0 ? stg0.getBoundingClientRect() : null;
      var ax = rc0 ? mx - (rc0.left + rc0.width / 2) : 0;
      var ay = rc0 ? my - (rc0.top + rc0.height / 2) : 0;
      setZoom(tt.s0 * (dist(e.touches) / tt.d0), false, ax, ay);
      return;
    }
    if (!tt.on || !e.touches.length) return;
    var x = e.touches[0].clientX, y = e.touches[0].clientY;
    if (zs.s > 1.001) {
      if (e.cancelable) e.preventDefault();
      zs.tx += x - tt.lx; zs.ty += y - tt.ly;
      tt.lx = x; tt.ly = y;
      tt.moved = 99;
      clampPan();
      applyZoom();
      return;
    }
    tt.moved = Math.max(tt.moved, Math.abs(x - tt.x) + Math.abs(y - tt.y));
    if (tt.moved >= 14) clearLong();
  }
  function onTE(e) {
    tt.last = Date.now();
    clearLong();
    if (tt.pinch) {
      tt.pinch = false; tt.on = false;
      savePrefs();
      return;
    }
    if (!tt.on) return;
    tt.on = false;
    if (tt.longFired) { tt.longFired = false; return; }
    if (zs.s > 1.001) { savePrefs(); return; }
    var t = (e.changedTouches && e.changedTouches[0]) || null;
    if (!t) return;
    var dx = t.clientX - tt.x, dy = t.clientY - tt.y;
    if (dy > 45 && Math.abs(dy) > Math.abs(dx) * 1.4) { setTools(true); return; }
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      turn(dx < 0 ? 1 : -1);
      return;
    }
    if (Math.abs(dx) < 14 && Math.abs(dy) < 14) {
      if (isFocus()) { setFocus(false); return; }
      var stage = document.getElementById('rstage');
      var mid = stage ? stage.getBoundingClientRect().width / 2 : 0;
      // صفحة المصحف بتتقلب من الشمال لليمين: شمال = اللي بعدها، يمين = اللي قبلها
      tapTurn(t.clientX < (stage ? stage.getBoundingClientRect().left + mid : mid) ? 1 : -1);
    }
  }
  /* لو الجهاز ما بعتش لمس (ماوس/قلم) الدوسة بتتحسب من الكليك */
  function onStageClick(e) {
    if (Date.now() - tt.last < 800) return;
    if (isFocus()) { setFocus(false); return; }
    var stage = document.getElementById('rstage');
    if (!stage) return;
    var rc = stage.getBoundingClientRect();
    tapTurn(e.clientX < rc.left + rc.width / 2 ? 1 : -1);
  }
  function bindStage() {
    var stage = document.getElementById('rstage');
    if (!stage || stage.dataset.bound) return;
    stage.dataset.bound = '1';
    stage.addEventListener('touchstart', onTS, { passive: true });
    stage.addEventListener('touchmove', onTM, { passive: false });
    stage.addEventListener('touchend', onTE, { passive: true });
    stage.addEventListener('click', onStageClick);
    stage.addEventListener('touchcancel', function () { tt.on = false; tt.pinch = false; }, { passive: true });
  }
  function resize() {
    if (!document.getElementById('mushafPage')) return;
    sizePage(); paintPage(st.page); applyZoom();
  }

  window.MUSHAF_PAGE = {
    view: view,
    searchHTML: searchHTML,
    afterRender: afterRender,
    sizePage: sizePage,
    resize: resize,
    setFocus: setFocus,
    isFocus: isFocus,
    setZoom: setZoom,
    go: go,
    setTools: setTools,
    openTools: function () { setTools(true); },
    closeTools: function () { if (!st.toolsPinned) setTools(false); },
    togglePin: togglePin,
    toolsPinned: function () { return !!st.toolsPinned; },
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
    sizeUp: function () { setSize(levelOf(zs.s) + 1); },
    sizeDown: function () { setSize(levelOf(zs.s) - 1); },
    setSizeIndex: function (i) { setSize(i); },
    sizeIndex: function () { return st.size; }
  };
})();
