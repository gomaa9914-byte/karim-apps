/* شارت — تحليل فني للأسواق.
   كل حاجة بتتحسب على الجهاز من الشموع. مفيش سيرفر ولا حساب.
   الأسعار: بيانات تجريبية مولّدة، أو أسعار بتدخلها/تستوردها، أو كريبتو من Coinbase العامة. */
(function () {
  'use strict';

  var I = window.I;
  var E = window.MKT_ENGINE;
  var D = window.MKT_DATA;
  var U = window.MKT_UNIVERSE || [];
  var F = window.MKT_FEED;
  var KEY = 'mkt.v1';

  var VIEWS = [
    { k: 'analyze', ar: 'التحليل' },
    { k: 'decide', ar: 'القرار' },
    { k: 'chart', ar: 'الشارت' },
    { k: 'screener', ar: 'الماسح' },
    { k: 'watch', ar: 'المراقبة' },
    { k: 'risk', ar: 'المخاطرة' },
    { k: 'journal', ar: 'اليومية' },
    { k: 'data', ar: 'البيانات' }
  ];

  var DEFAULTS = {
    sym: 'COMI', tf: '1d', view: 'analyze',
    watch: ['COMI', 'SWDY', 'AAPL', 'BTCUSD', 'XAUUSD', 'USDEGP'],
    live: false,
    risk: { balance: 50000, riskPct: 1, cur: 'EGP' },
    custom: {},
    conf: { waitClose: true },
    ind: { ema20: true, ema50: true, ema200: false, bb: false, vwap: true, sr: true, fib: false, piv: false, profile: false, zones: true },
    sub: 'rsi',
    zoom: 120,
    journal: [], ledger: [], lastBT: null,
    recent: ['COMI', 'SWDY', 'AAPL', 'BTCUSD', 'XAUUSD'], q: ''
  };

  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!s) return JSON.parse(JSON.stringify(DEFAULTS));
      var d = JSON.parse(JSON.stringify(DEFAULTS));
      for (var k in d) if (s[k] === undefined) s[k] = d[k];
      if (!s.risk) s.risk = d.risk;
      if (!s.ind) s.ind = d.ind;
      if (!s.conf) s.conf = d.conf;
      if (!Array.isArray(s.watch)) s.watch = d.watch;
      if (!s.custom) s.custom = {};
      return s;
    } catch (e) { return JSON.parse(JSON.stringify(DEFAULTS)); }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  var state = load();

  var liveCache = {};   // 'SYM|tf' -> {bars, src:'live', at}
  var anCache = {};     // 'SYM|tf|v' -> analysis
  var cacheVersion = 0;

  /* ---------- أدوات ---------- */
  function fmtText(s) {
    return esc(s).replace(/([%+\-]?[A-Za-z][A-Za-z0-9._%+\-]*|[+\-]?\d+(?:[.,]\d+)?%?)/g, '<span dir="ltr" class="lt">$1</span>');
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function withFeed(s) {
    var q = F && F.quote(s.id);
    if (!q) return s;
    var o = Object.create(s);
    o.cur = q.cur || s.cur || 'EGP';
    o.dp = q.dp != null ? q.dp : (s.dp == null ? 2 : s.dp);
    o.mkt = s.mkt || 'egx';
    o.tick = s.tick || 0.01;
    o.hasData = true;
    o.feedY = q.y;
    return o;
  }
  function sym(id) {
    for (var i = 0; i < D.SYMBOLS.length; i++) if (D.SYMBOLS[i].id === id) return D.SYMBOLS[i];
    for (var j = 0; j < U.length; j++) if (U[j].id === id) return withFeed(U[j]);
    return withFeed(D.SYMBOLS[0]);
  }
  // رموز الدليل اللي عندها بيانات أونلاين (عشان الماسح والبحث)
  function feedSymbols() {
    if (!F || !F.state.quotes) return [];
    return Object.keys(F.state.quotes).filter(function (id) {
      for (var i = 0; i < D.SYMBOLS.length; i++) if (D.SYMBOLS[i].id === id) return false;
      return true;
    }).map(function (id) { return withFeed({ id: id, ar: (function () {
      for (var j = 0; j < U.length; j++) if (U[j].id === id) return U[j].ar;
      return id;
    })(), en: id, mkt: 'egx', cur: 'EGP', dp: 2 }); });
  }
  function hasSeries(id) {
    for (var i = 0; i < D.SYMBOLS.length; i++) if (D.SYMBOLS[i].id === id) return true;
    for (var k in (state.custom || {})) if (k.split('|')[0] === id) return true;
    return false;
  }
  function mktName(id) {
    for (var i = 0; i < D.MARKETS.length; i++) if (D.MARKETS[i].id === id) return D.MARKETS[i].ar;
    return id;
  }
  var AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var AR_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  function arDigits(s) { return String(s).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }); }
  function n(v, dp) {
    if (v === null || v === undefined || isNaN(v)) return '—';
    return Number(v).toLocaleString('en-US', { minimumFractionDigits: dp == null ? 2 : dp, maximumFractionDigits: dp == null ? 2 : dp });
  }
  function px(s, v) { return n(v, s ? s.dp : 2); }
  function pct(v) { if (v === null || v === undefined || isNaN(v)) return '—'; return (v > 0 ? '+' : '') + n(v, 2) + '%'; }
  function fmtTs(ts) {
    var d = new Date(ts);
    // شموع المصدر الأونلاين بتبقى بداية يوم UTC — نعرض التاريخ بس من غير ساعة
    if (ts % 86400000 === 0) return arDigits(d.getUTCDate()) + ' ' + AR_MONTHS[d.getUTCMonth()];
    return arDigits(d.getDate()) + ' ' + AR_MONTHS[d.getMonth()] + ' · ' + arDigits(String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'));
  }
  function fmtTsShort(ts) {
    var d = new Date(ts);
    return arDigits(d.getDate()) + ' ' + AR_MONTHS[d.getMonth()] + ' ' + arDigits(d.getFullYear());
  }
  function ago(ts) {
    var mins = Math.round((Date.now() - ts) / 60000);
    if (mins < 1) return 'دلوقتي';
    if (mins < 60) return 'قبل ' + arDigits(mins) + ' دقيقة';
    var h = Math.round(mins / 60);
    if (h < 24) return 'قبل ' + arDigits(h) + ' ساعة';
    return 'قبل ' + arDigits(Math.round(h / 24)) + ' يوم';
  }
  function srcLabel(src) {
    if (src === 'none') return 'مفيش بيانات';
    return src === 'live' ? 'مباشر' : src === 'csv' ? 'مستورد' : src === 'manual' ? 'إدخال يدوي' : 'تجريبي';
  }
  function srcClass(src) { return src === 'live' ? 'green' : src === 'csv' || src === 'manual' ? 'blue' : 'gold'; }
  function srcName(src) {
    if (src === 'none') return 'مفيش بيانات';
    return src === 'live' ? 'بيانات مباشرة' : src === 'csv' ? 'بيانات مستوردة' : src === 'manual' ? 'بيانات مدخلة يدوي' : 'بيانات تجريبية';
  }
  // القراءة بتتقال على قد البيانات: على غير المباشر مفيش صيغة أمر (ادخل/اخرج)
  function neutralVerdict(a) {
    if (a.verdictCode === 'enter-long') return 'السعر في منطقة دخول شرا';
    if (a.verdictCode === 'enter-short') return 'السعر في منطقة دخول بيع';
    if (a.verdictCode === 'late') return 'السعر بعيد عن منطقة الدخول';
    if (a.verdictCode === 'invalidated') return 'مستوى الإلغاء اتكسر — القراءة باطلة';
    return 'مفيش اتجاه واضح';
  }
  function verdictLabel(a) { return a.src === 'live' ? a.verdict : neutralVerdict(a); }

  /* ---------- البيانات ---------- */
  function feedSeries(symId, tf) {
    if (!F || !F.barsOf(symId)) return null;
    var rec = F.barsOf(symId);
    if (rec.dead) return null;
    var bars = rec.bars;
    if (tf === '1w') bars = D.aggregate(bars, 5, 'week');
    else if (tf === '1M') bars = D.aggregate(bars, 21, 'month');
    else if (tf !== '1d') return null;   // المصدر بيدي شموع يومية بس
    if (!bars || bars.length < 30) return null;
    return {
      bars: bars, src: 'live', at: F.updatedAt(),
      barT: bars[bars.length - 1].t, via: 'feed'
    };
  }

  function getSeries(symId, tf) {
    var key = symId + '|' + tf;
    var fed = feedSeries(symId, tf);
    if (fed) return fed;
    if (state.custom[key] && state.custom[key].bars && state.custom[key].bars.length) {
      var cst = state.custom[key];
      return {
        bars: cst.bars, src: cst.src || 'manual',
        at: cst.at || cst.bars[cst.bars.length - 1].t,
        barT: cst.barT || cst.bars[cst.bars.length - 1].t
      };
    }
    if (liveCache[key]) return liveCache[key];
    var known = false;
    for (var i = 0; i < D.SYMBOLS.length; i++) if (D.SYMBOLS[i].id === symId) known = true;
    if (!known) return { bars: [], src: 'none', at: null, barT: null };
    var d = D.series(symId, tf);
    return { bars: d.bars, src: 'demo', at: d.asOf, barT: d.asOf };
  }
  function analyze(symId, tf) {
    var key = symId + '|' + tf + '|' + cacheVersion;
    if (anCache[key]) return anCache[key];
    var s = sym(symId), ser = getSeries(symId, tf);
    var a = E.analyze(ser.bars, { tf: tf, dp: s.dp });
    a.src = ser.src; a.srcAt = ser.at; a.barT = ser.barT || ser.at; a.symbol = s; a.via = ser.via || null;
    anCache[key] = a;
    return a;
  }
  function clearCache() { anCache = {}; cacheVersion++; }

  function ensureBars(id) {
    if (!F || !F.has(id) || F.barsOf(id)) return Promise.resolve();
    return F.loadBars(id).then(function () { clearCache(); render(); }).catch(function () {});
  }

  function bootFeed() {
    if (!F) return;
    F.loadQuotes(false).then(function () {
      clearCache(); render();
      return ensureBars(state.sym);
    });
    setInterval(function () {
      if (document.hidden) return;
      F.loadQuotes(true).then(function (q) {
        if (!q) return;
        clearCache(); render();
      });
    }, 5 * 60 * 1000);
  }

  /* ---------- تنسيق مشترك ---------- */
  function creditHTML() {
    return '<div class="credit" style="border:0;margin:0;padding:2px 0"><span>Developed by Kareem Gomaa</span></div>' +
      '<div class="contact">' +
      '<a href="tel:+201126214046">' + I('phone') + ' +20 112 621 4046</a>' +
      '<a href="mailto:gomaa9914@gmail.com">' + I('mail') + ' gomaa9914@gmail.com</a>' +
      '</div>';
  }
  var CREDIT = '<div class="credit"><button class="credit-btn" data-act="about"><span>Developed by Kareem Gomaa</span></button></div>';

  function noticeHTML(a) {
    var live = a.src === 'live';
    var txt;
    if (live && a.via === 'feed') {
      txt = '<b>أسعار من Yahoo Finance — متأخرة دقايق، مش لحظية.</b> آخر تحديث للملف ' + fmtTs(a.srcAt) + ' (' + ago(a.srcAt) + ')' +
        ' · آخر شمعة ' + fmtTs(a.barT) + ' (' + ago(a.barT) + '). الملف بيتحدّث تلقائيًا من GitHub، والجدولة الفعلية بين نص ساعة وساعة (GitHub بيأخر المهام المجانية).' +
        (feedStale() ? ' <b>البيانات دلوقتي متأخرة عن كده — خد بالك.</b>' : '');
    } else if (live) {
      txt = '<b>مباشر من Coinbase Exchange — كريبتو بس.</b> آخر تحديث ' + fmtTs(a.srcAt) + ' (' + ago(a.srcAt) + ')' +
        ' · آخر شمعة ' + fmtTs(a.barT) + ' (' + ago(a.barT) + '). مش تغذية لحظية: البيانات بتتأخر دقايق، ومفيش مصدر مجاني لحظي للأسهم.';
    } else if (a.src === 'csv' || a.src === 'manual') {
      txt = '<b>البيانات دي اللي انت دخلتها.</b> آخر شمعة ' + fmtTs(a.barT) + ' (' + ago(a.barT) + ')' +
        ' · آخر تحديث للبيانات ' + fmtTs(a.srcAt) + ' (' + ago(a.srcAt) + '). التحليل بيتحسب عليها زي ما هي، ومش إشارة تداول.';
    } else {
      txt = '<b>دي بيانات تجريبية مولّدة، مش أسعار السوق.</b> آخر شمعة ' + fmtTs(a.barT) + '. التحليل هنا بيوريك إزاي القواعد بتشتغل — مش إشارة تداول. عشان تحلل سعر حقيقي: تبويب البيانات (إدخال يدوي أو CSV) أو مصدر الكريبتو المباشر.';
    }
    return '<div class="notice ' + (live ? 'ok' : '') + '">' + I(live ? 'check' : 'warning') + '<span>' + txt + '</span></div>';
  }

  /* ---------- بطاقة الجلسة ---------- */
  function sessionHTML(s) {
    var info = D.sessionInfo(s.mkt, Date.now());
    var stateAr = info.open
      ? (info.phase === 'pre' ? 'مزاد الافتتاح' : info.phase === 'auction' ? 'مزاد الإغلاق' : 'الجلسة شغالة')
      : 'السوق مقفول';
    var right = '';
    if (s.mkt === 'crypto') {
      return '<div class="sess"><div class="row between"><span class="badge green">' + I('clock') + ' السوق شغال ٢٤/٧</span>' +
        '<span class="mini muted">كريبتو — مفيش جلسة ولا إغلاق</span></div>' +
        '<div class="mini" style="margin-top:6px">الأسعار بتتداول على مدار الساعة، فمفيش وقت إغلاق تحسب عليه.</div></div>';
    }
    if (info.open && info.msToClose) {
      var mins = Math.max(0, Math.round(info.msToClose / 60000));
      right = 'باقي ' + arDigits(Math.floor(mins / 60)) + ':' + arDigits(String(mins % 60).padStart(2, '0')) + ' على الإغلاق';
    } else if (!info.open && info.nextOpen) {
      var hrs = Math.max(0, Math.round((info.nextOpen - Date.now()) / 3600000));
      right = 'يفتح ' + info.nextOpenDayAr + ' ' + info.nextOpenHourAr + ' ' + info.tzAr +
        (hrs >= 24 ? ' (بعد ' + arDigits(Math.round(hrs / 24)) + ' يوم)' : ' (بعد ' + arDigits(hrs) + ' ساعة)');
    }
    return '<div class="sess">' +
      '<div class="row between"><span class="badge ' + (info.open ? 'green' : '') + '">' + I('clock') + ' ' + stateAr + '</span>' +
      '<span class="mini muted">' + info.note + '</span></div>' +
      '<div class="mini" style="margin-top:6px">' + right + ' · توقيت ' + info.tzAr + '</div>' +
      '<div class="tiny muted" style="margin-top:3px">العطلات الرسمية مش محسوبة في الساعة دي.</div>' +
      '</div>';
  }

  /* ---------- تحليل متعدد الأطر ---------- */
  var MTF = ['15m', '1h', '4h', '1d', '1w'];
  function mtfRead(symId, mainTf) {
    return MTF.map(function (tf) {
      var a = analyze(symId, tf);
      if (!a.ok) return { tf: tf, ok: false };
      return { tf: tf, ok: true, bias: a.bias, score: a.score, mom: a.momentum.label, rsi: a.rsi, price: a.price, main: tf === mainTf };
    });
  }
  function agreement(mtf, bias) {
    var valid = mtf.filter(function (m) { return m.ok; });
    if (!valid.length) return 0;
    var same = valid.filter(function (m) { return m.bias === bias; }).length;
    return Math.round(same / valid.length * 100);
  }

  /* ---------- شاشة التحليل ---------- */
  function viewAnalyze() {
    var s = sym(state.sym), a = analyze(state.sym, state.tf);
    var html = '';
    html += symbolBar(s);

    if (!a.ok) {
      if (a.src === 'none') return html + noDataCard(s) + CREDIT;
      return html + '<div class="card"><b>مش قادر أحلل</b><div class="mini muted" style="margin-top:6px">' + esc(a.reason) + '</div></div>' + CREDIT;
    }
    var mtf = mtfRead(state.sym, state.tf);
    var agree = agreement(mtf, a.bias);
    var strength = Math.round(Math.min(92, Math.abs(a.score) * 0.6 + agree * 0.4));

    // السعر
    var chgCls = a.changePct >= 0 ? 'up' : 'down';
    html += '<div class="card price-card">' +
      '<div class="row between" style="align-items:flex-start">' +
        '<div><div class="pnow">' + px(s, a.price) + ' <span class="cur">' + s.cur + '</span></div>' +
        '<div class="chg ' + chgCls + '">' + pct(a.changePct) + ' <span class="mini muted">على شمعة ' + tfAr(state.tf) + '</span></div></div>' +
        '<div class="right-col"><span class="badge ' + srcClass(a.src) + '">' + srcLabel(a.src) + '</span>' +
        '<div class="tiny muted" style="margin-top:5px">آخر شمعة: ' + fmtTs(a.barT) + '</div>' +
        '<div class="tiny muted">' + ago(a.barT) + '</div>' +
        (a.src === 'demo' ? '<div class="tiny muted">مولّدة على الجهاز</div>'
          : '<div class="tiny muted" style="margin-top:3px">آخر تحديث: ' + fmtTs(a.srcAt) + ' · ' + ago(a.srcAt) + '</div>') +
        '</div>' +
      '</div>' + noticeHTML(a) + '</div>';

    // الحكم
    var vc = a.verdictCode;
    var gated = a.src !== 'live';
    var vcls = gated ? 'gated' : (vc === 'enter-long' ? 'good' : vc === 'enter-short' ? 'bad' : vc === 'invalidated' ? 'bad' : vc === 'late' ? 'warn' : '');
    html += '<div class="card verdict ' + vcls + '">' +
      '<div class="row between"><span class="vlabel">' + esc(verdictLabel(a)) + '</span>' +
      '<span class="badge ' + (a.bias === 'up' ? 'green' : a.bias === 'down' ? 'red' : '') + '">' +
      (a.bias === 'up' ? 'ميل صاعد' : a.bias === 'down' ? 'ميل هابط' : 'عرضي') + '</span></div>' +
      (gated ? '<div class="gate">' + I('warning') + '<span>القراءة دي على <b>' + srcName(a.src) + '</b> — مش إشارة تداول، ومفيش هنا "ادخل" أو "اخرج". المستويات والزخم اتحسبوا بنفس القواعد اللي هتشتغل على أسعار حقيقية.</span></div>' : '') +
      '<div class="meter"><i style="width:' + strength + '%"></i></div>' +
      '<div class="row between mini muted"><span>قوة الإشارة ' + arDigits(strength) + '٪</span><span>إجماع الأطر ' + arDigits(agree) + '٪</span></div>' +
      '<div class="tiny muted" style="margin-top:6px">قوة الإشارة مش احتمال ولا نسبة نجاح — دي درجة اتفاق العوامل اللي تحت.</div>' +
      (a.exitNow && !gated ? '<div class="exitwarn">' + I('warning') + ' لو انت داخل في اتجاه ' + (a.dirUp ? 'شرا' : 'بيع') + ': السعر كسر EMA50 والزخم عكسك — دي إشارة خروج.</div>' : '') +
      '</div>';

    html += scoreCardHTML(a);

    // المناطق
    html += '<div class="card"><h2>' + I('target') + ' المناطق</h2>' +
      '<div class="zones">' +
        '<div class="zone entry"><span class="zl">منطقة الدخول</span><b>' + px(s, a.entry.low) + ' – ' + px(s, a.entry.high) + '</b>' +
          '<span class="zs">' + a.entry.basis.map(esc).join(' + ') + '</span></div>' +
        '<div class="zone exit"><span class="zl">الهدف الأول / التاني</span><b>' + px(s, a.exit.t1) + ' / ' + px(s, a.exit.t2) + '</b>' +
          '<span class="zs">' + a.exit.basis.map(esc).join(' · ') + '</span></div>' +
        '<div class="zone stop"><span class="zl">مستوى الإلغاء</span><b>' + px(s, a.invalidation) + '</b>' +
          '<span class="zs">' + (a.dirUp
            ? 'تحت أقرب قاع (' + px(s, a.structure.lastLow) + ') ناقص ٠٫٢٥ ATR — لو السعر قفل تحته القراءة بتبقى غلط'
            : 'فوق أقرب قمة (' + px(s, a.structure.lastHigh) + ') زائد ٠٫٢٥ ATR — لو السعر قفل فوقها القراءة بتبقى غلط') + '</span></div>' +
      '</div>' +
      '<div class="row between" style="margin-top:10px"><span class="mini muted">المكافأة لكل وحدة مخاطرة (من نص المنطقة)</span>' +
      '<b dir="ltr" class="' + (a.rr >= 1.5 ? 'ok' : 'warn') + '">' + arDigits(a.rr.toFixed(2)) + '×</b></div>' +
      (a.rr < 1.5 ? '<div class="mini warnbox">' + I('warning') + ' المكافأة أقل من ١٫٥ ضعف المخاطرة — الصفقة دي مش تستاهل حتى لو الإشارة صح.</div>' : '') +
      '</div>';

    // الزخم
    html += '<div class="card"><h2>' + I('flame') + ' الزخم</h2>' +
      '<div class="mom">' + esc(a.momentum.label) + '</div>' +
      '<div class="grid2">' +
        metric('RSI ١٤', arDigits(a.rsi.toFixed(0)), a.rsi > 70 ? 'مشبع شرا' : a.rsi < 30 ? 'مشبع بيع' : 'طبيعي') +
        metric('MACD', (a.macd.hist > 0 ? '+' : '') + n(a.macd.hist, s.dp), a.macd.hist > 0 ? 'فوق الإشارة' : 'تحت الإشارة') +
        metric('ADX ١٤', arDigits(a.adx.toFixed(0)), a.adx >= 25 ? 'اتجاه قوي' : a.adx < 18 ? 'عرضي' : 'اتجاه بيتكوّن') +
        metric('ATR ١٤', n(a.atr, s.dp), arDigits(a.atrPct.toFixed(2)) + '٪ من السعر') +
        metric('Stochastic', arDigits(a.stochK.toFixed(0)), a.stochK > 80 ? 'فوق' : a.stochK < 20 ? 'تحت' : 'وسط') +
        metric('الحجم', arDigits(Math.round(a.volRatio * 100)) + '٪', 'من متوسط ٢٠ شمعة') +
      '</div></div>';

    // القراءة
    html += '<div class="card"><h2>' + I('pen') + ' القراءة</h2>';
    html += '<div class="read">' + a.read.map(function (t) { return '<p>' + fmtText(t) + '</p>'; }).join('') + '</div>';
    html += '</div>';

    // الأسباب
    html += '<div class="card"><h2>' + I('check') + ' الأسباب بالأرقام</h2>' +
      '<div class="mini muted" style="margin-bottom:8px">كل عامل بياخد نقاط بوزن معروف. مجموع النقاط هو الميل اللي فوق.</div>';
    a.reasons.forEach(function (r) {
      var cls = r.pts > 0 ? 'pos' : r.pts < 0 ? 'neg' : 'zero';
      html += '<div class="reason"><span class="rp ' + cls + '">' + (r.pts > 0 ? '+' : '') + arDigits(r.pts) + '</span>' +
        '<span class="rt"><b>' + fmtText(r.text) + '</b><span class="tiny muted">وزن العامل ' + arDigits(r.weight) + '</span></span></div>';
    });
    html += '<div class="row between" style="margin-top:10px;border-top:1px solid var(--line);padding-top:9px">' +
      '<b>المجموع</b><b dir="ltr" class="' + (a.score > 0 ? 'ok' : a.score < 0 ? 'warn' : '') + '">' + (a.score > 0 ? '+' : '') + arDigits(a.score) + ' / ١٠٠</b></div>';
    html += '</div>';

    // تعدد الأطر
    html += '<div class="card"><h2>' + I('layers') + ' قراءة الأطر الزمنية</h2>' +
      '<div class="mini muted" style="margin-bottom:8px">نفس الحساب على كل إطار. الاتفاق بينهم بيقوّي الإشارة، والاختلاف معناه استنى.</div>';
    mtf.forEach(function (m) {
      if (!m.ok) return;
      var b = m.bias === 'up' ? 'green' : m.bias === 'down' ? 'red' : '';
      html += '<div class="mtfrow' + (m.main ? ' main' : '') + '">' +
        '<span class="mtf-tf">' + tfAr(m.tf) + (m.main ? ' <span class="tiny muted">(الحالي)</span>' : '') + '</span>' +
        '<span class="badge ' + b + '">' + (m.bias === 'up' ? 'صاعد' : m.bias === 'down' ? 'هابط' : 'عرضي') + '</span>' +
        '<span class="mtf-mom mini muted">' + esc(m.mom) + '</span>' +
        '<span dir="ltr" class="mtf-sc ' + (m.score > 0 ? 'ok' : m.score < 0 ? 'warn' : '') + '">' + (m.score > 0 ? '+' : '') + arDigits(m.score) + '</span></div>';
    });
    html += '</div>';

    // المستويات
    html += levelsCard(s, a);

    // ملاحظة السوق (مصر: حدود الحركة)
    if (s.mkt === 'egx') {
      var prev = a.price / (1 + a.changePct / 100);
      html += '<div class="card"><h2>' + I('scales') + ' قواعد البورصة المصرية</h2>' +
        '<div class="list-row"><span class="k">حد الحركة اليومي</span><span class="v">±٢٠٪ من الإغلاق السابق</span></div>' +
        '<div class="list-row"><span class="k">الحد الأعلى / الأدنى النهاردة</span><span class="v" dir="ltr">' + px(s, prev * 1.2) + ' / ' + px(s, prev * 0.8) + '</span></div>' +
        '<div class="list-row"><span class="k">أقل حركة سعرية</span><span class="v" dir="ltr">' + s.tick + '</span></div>' +
        '<div class="tiny muted" style="margin-top:6px">الحدود محسوبة من الإغلاق السابق في الشمعة اللي قبل الأخيرة. إيقاف التداول ٣٠ دقيقة عند ±١٠٪. المصدر: دليل تداول <span dir="ltr">EFG Hermes</span>.</div>' +
        '</div>';
    }

    html += '<div class="card disc">' + I('warning') + '<div><b>ده تحليل، مش توصية.</b> الأرقام كلها محسوبة من الشموع اللي فوق بقواعد ثابتة ومكتوبة، ومفيش هنا ذكاء اصطناعي بيتنبأ. السوق ممكن يعمل عكس التحليل، ومفيش نسبة نجاح مضمونة.</div></div>';
    html += CREDIT;
    return html;
  }

  function metric(label, val, sub) {
    return '<div class="met"><span class="ml">' + label + '</span><b dir="ltr">' + val + '</b><span class="ms">' + sub + '</span></div>';
  }

  function levelsCard(s, a) {
    var html = '<div class="card"><h2>' + I('chart') + ' المستويات</h2>';
    html += '<div class="lvl-h">مقاومات</div>';
    if (!a.sr.resistances.length) html += '<div class="mini muted">مفيش مقاومة واضحة فوق السعر في آخر ٢٠٠ شمعة.</div>';
    a.sr.resistances.slice(0, 3).forEach(function (l) {
      html += '<div class="lvl"><b>' + px(s, l.p) + '</b><span class="mini muted">' + arDigits(l.touches) + ' لمسة · قوة ' + arDigits(Math.round(l.strength)) + '</span></div>';
    });
    html += '<div class="lvl-h">دعوم</div>';
    if (!a.sr.supports.length) html += '<div class="mini muted">مفيش دعم واضح تحت السعر.</div>';
    a.sr.supports.slice(0, 3).forEach(function (l) {
      html += '<div class="lvl"><b>' + px(s, l.p) + '</b><span class="mini muted">' + arDigits(l.touches) + ' لمسة · قوة ' + arDigits(Math.round(l.strength)) + '</span></div>';
    });
    html += '<div class="divider"></div>';
    html += '<div class="list-row"><span class="k">VWAP</span><span class="v" dir="ltr">' + px(s, a.vwap) + '</span></div>';
    if (a.profile) {
      html += '<div class="list-row"><span class="k">POC <span class="tiny muted">(أكتر سعر اتداول)</span></span><span class="v" dir="ltr">' + px(s, a.profile.poc) + '</span></div>' +
        '<div class="list-row"><span class="k">منطقة القيمة ٧٠٪</span><span class="v" dir="ltr">' + px(s, a.profile.vaLow) + ' – ' + px(s, a.profile.vaHigh) + '</span></div>';
    }
    if (a.fib) {
      html += '<div class="list-row"><span class="k">فيبوناتشي <span class="tiny muted">(آخر ٨٠ شمعة)</span></span><span class="v">' +
        a.fib.levels.slice(1, 5).map(function (l) {
          return '<span dir="ltr">' + px(s, l.p) + '</span> <span class="tiny muted">(' + arDigits(l.r.toFixed(3)).replace('.', '٫') + ')</span>';
        }).join(' · ') + '</span></div>';
    }
    html += '</div>';
    return html;
  }

  function tfAr(k) {
    for (var i = 0; i < D.TFS.length; i++) if (D.TFS[i].k === k) return D.TFS[i].ar;
    return k;
  }


  /* ---------- البحث ---------- */
  function normAr(s) {
    return String(s || '').toLowerCase()
      .replace(/[\u064B-\u065F\u0670]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/[ىي]/g, 'ي')
      .replace(/\s+/g, ' ').trim();
  }
  function searchPool() {
    var pool = [], seen = {}, umap = {};
    U.forEach(function (u) { umap[u.id] = u; });
    D.SYMBOLS.forEach(function (s) {
      var u = umap[s.id] || {};
      pool.push({
        id: s.id, ar: s.ar || u.ar || null, en: s.en || u.en || null,
        al: (s.al || []).concat(u.al || []), mkt: s.mkt, cur: s.cur, dp: s.dp, hasData: true
      });
      seen[s.id] = 1;
    });
    U.forEach(function (s) { if (!seen[s.id]) pool.push(s); });
    return pool;
  }
  function scoreMatch(s, q, ql) {
    var sc = 0, id = s.id.toLowerCase();
    if (id === ql) sc = 100;
    else if (id.indexOf(ql) === 0) sc = 86;
    else if (id.indexOf(ql) > 0) sc = 58;
    if (s.ar) {
      var ar = normAr(s.ar);
      if (ar === q) sc = Math.max(sc, 96);
      else if (ar.indexOf(q) === 0) sc = Math.max(sc, 82);
      else if (ar.indexOf(q) > 0) sc = Math.max(sc, 56);
    }
    if (s.en) {
      var en = s.en.toLowerCase();
      if (en.indexOf(ql) === 0) sc = Math.max(sc, 72);
      else if (en.indexOf(ql) > 0) sc = Math.max(sc, 46);
    }
    (s.al || []).forEach(function (x) {
      var al = normAr(x);
      if (al === q) sc = Math.max(sc, 92);
      else if (al.indexOf(q) === 0) sc = Math.max(sc, 78);
      else if (al.indexOf(q) > 0) sc = Math.max(sc, 52);
    });
    if (sc && s.mkt === 'egx') sc += 6;   // المصري الأول عند التساوي
    return sc;
  }
  function searchResults(q) {
    var query = normAr(q);
    if (!query) return [];
    var ql = query;
    var out = [];
    searchPool().forEach(function (s) {
      var sc = scoreMatch(s, query, ql);
      if (sc > 0) out.push({ s: s, sc: sc });
    });
    out.sort(function (a, b) { return b.sc - a.sc || (a.s.id > b.s.id ? 1 : -1); });
    return out.slice(0, 14);
  }
  function lastPriceOf(id) {
    if (!hasSeries(id)) return null;
    var ser = getSeries(id, state.tf);
    if (!ser.bars || !ser.bars.length) return null;
    return { p: ser.bars[ser.bars.length - 1].c, src: ser.src };
  }
  function searchResultsHTML(q) {
    var rows = searchResults(q);
    if (!q.trim()) return recentsHTML();
    if (!rows.length) return '<div class="sempty">مفيش رمز بالاسم ده. جرّب الرمز الإنجليزي (مثال: COMI) أو اسم الشركة.</div>';
    return rows.map(function (r) {
      var s = r.s, lp = lastPriceOf(s.id);
      var exch = s.mkt === 'egx' ? 'البورصة المصرية' : mktName(s.mkt);
      return '<button class="srow" data-act="sr-pick" data-id="' + s.id + '">' +
        '<span class="srow-id">' + esc(s.id) + '</span>' +
        '<span class="srow-nm"><b>' + esc(s.ar || s.en || s.id) + '</b>' +
          '<span class="tiny muted">' + (s.ar && s.en ? esc(s.en) + ' · ' : '') + esc(exch) + '</span></span>' +
        '<span class="srow-px">' + (lp ? px(s, lp.p) + ' <span class="tiny muted">' + s.cur + '</span>' : '<span class="tiny muted">مفيش بيانات</span>') + '</span>' +
        '</button>';
    }).join('');
  }
  function recentsHTML() {
    var rec = (state.recent || []).filter(function (id) { return true; }).slice(0, 8);
    if (!rec.length) {
      return '<div class="sempty">اكتب رمز أو اسم شركة — بالعربي أو بالإنجليزي. عندنا ' + arDigits(searchPool().length) + ' رمز، منهم ' + arDigits(U.length) + ' من البورصة المصرية.</div>';
    }
    return '<div class="tiny muted" style="margin:8px 2px 4px">آخر اللي فتحته</div>' +
      '<div class="chips">' + rec.map(function (id) {
        var s = sym(id);
        return '<button class="chip' + (id === state.sym ? ' on' : '') + '" data-act="sr-pick" data-id="' + id + '">' + esc(s.id) + '</button>';
      }).join('') + '</div>';
  }

  /* ---------- شريط الرمز ---------- */
  function symbolBar(s) {
    var chips = (state.recent || []).slice(0, 6).map(function (id) {
      var x = sym(id);
      return '<button class="chip' + (id === state.sym ? ' on' : '') + '" data-act="pick" data-id="' + id + '">' + esc(x.id) + '</button>';
    }).join('');
    return '<div class="symbar">' +
      '<div class="row between" style="margin-bottom:9px"><div><b class="symname">' + esc(s.ar || s.en || s.id) + '</b>' +
      '<span class="mini muted"> · ' + esc(s.id) + ' · ' + mktName(s.mkt) + '</span></div>' +
      feedBadge(s) +
      '</div>' +
      '<div class="searchbox"><span class="sicon">' + I('search') + '</span>' +
      '<input id="symQ" type="search" autocomplete="off" spellcheck="false" placeholder="ابحث: COMI أو البنك التجاري أو كومي" value="' + esc(state.q || '') + '"></div>' +
      '<div id="sres" class="sres">' + searchResultsHTML(state.q || '') + '</div>' +
      '<div class="chips" id="recChips" style="margin-top:9px' + ((state.q || '').trim() ? ';display:none' : '') + '">' + chips + '</div>' +
      '<div class="chips">' + D.TFS.map(function (t) {
        return '<button class="chip sm' + (t.k === state.tf ? ' on' : '') + '" data-act="tf" data-tf="' + t.k + '">' + t.ar + '</button>';
      }).join('') + '</div>' +
      feedLine(s) +
      sessionHTML(s) +
      '</div>';
  }

  /* ---------- حالة المصدر الأونلاين ---------- */
  function feedBadge(s) {
    if (s.hasData === false) return '<span class="badge">مفيش بيانات</span>';
    var ser = getSeries(s.id, state.tf);
    var html = '<span class="badge ' + srcClass(ser.src) + '">' + srcLabel(ser.src) + '</span>';
    if (ser.via === 'feed') html += '<div class="tiny muted" style="margin-top:4px">' + ago(F.updatedAt()) + '</div>';
    else if (F && F.missing(s.id)) html += '<div class="tiny muted" style="margin-top:4px">مش عند المصدر</div>';
    return '<div class="right-col">' + html + '</div>';
  }

  var FEED_STALE_MIN = 90;
  function feedStale() {
    return !!(F && F.updatedAt() && (Date.now() - F.updatedAt()) > FEED_STALE_MIN * 60000);
  }

  function feedStatusText() {
    if (!F) return 'المصدر الأونلاين مش متاح في النسخة دي';
    if (F.state.loadingQuotes) return 'بيجيب الأسعار دلوقتي…';
    if (F.state.lastError && !F.updatedAt()) return 'المصدر مش راضي يرد (' + esc(F.state.lastError) + ') — بتشتغل على بياناتك المحفوظة';
    if (F.updatedAt()) {
      var line = 'آخر تحديث للأسعار: ' + fmtTs(F.updatedAt()) + ' · ' + ago(F.updatedAt());
      if (feedStale()) line = 'الأسعار متأخرة (' + ago(F.updatedAt()) + ') — المصدر بيحدّث كل نص ساعة لساعة · ' + line;
      return line;
    }
    return 'لسه مفيش تحديث من المصدر';
  }

  function feedLine(s) {
    var q = F && F.quote(s.id);
    var html = '<div class="row between" style="margin-top:8px;border-top:1px solid var(--line);padding-top:8px">' +
      '<span class="tiny muted" style="flex:1;min-width:0">' + feedStatusText() + '</span>' +
      '<button class="chip sm" data-act="feed-refresh">تحديث</button></div>';
    if (q && F.missing(s.id) === false && !F.barsOf(s.id)) {
      html += '<div class="tiny muted" style="margin-top:4px">بيجيب شموع ' + esc(s.id) + '…</div>';
    }
    if (F && F.missing(s.id)) {
      html += '<div class="tiny muted" style="margin-top:4px">الرمز ' + esc(s.id) + ' مش موجود في مصدر البيانات — استخدم إدخال يدوي أو CSV.</div>';
    }
    return html;
  }

  /* ---------- مفيش بيانات للرمز ---------- */
  function noDataCard(s) {
    var why = '';
    if (F && F.quote(s.id) && F.barsOf(s.id) && F.barsOf(s.id).dead) {
      why = 'المصدر بيرجع للرمز ده سعر ثابت من غير تداول (شموع كلها بنفس السعر) — يعني مفيش شموع صالحة للتحليل.';
    } else if (F && F.missing(s.id)) {
      why = 'الرمز ده مش موجود في مصدر البيانات (مش كل أسهم البورصة المصرية عند Yahoo).';
    } else if (F && F.quote(s.id)) {
      why = 'فيه سعر للرمز ده، بس الشموع لسه بتتحمّل.';
    } else {
      why = 'الرمز موجود في الدليل، بس مفيش عليه شموع محفوظة، فالتحليل مش هيقول حاجة مفيدة.';
    }
    return '<div class="card"><h2>' + I('warning') + ' مفيش بيانات لـ' + esc(s.id) + ' لسه</h2>' +
      '<div class="mini muted" style="line-height:1.8">' + why + ' اختار طريقة تدخّل بيها بياناته:</div>' +
      '<div class="contact" style="margin-top:10px">' +
      '<button class="btn sm primary block" data-act="go-data" data-k="csv">استيراد تاريخ من CSV</button>' +
      '<button class="btn sm ghost block" data-act="go-data" data-k="manual">إدخال شمعة يدوي</button>' +
      (s.live ? '<button class="btn sm ghost block" data-act="go-data" data-k="live">جيب من المصدر المباشر</button>' : '') +
      '</div>' +
      '<div class="tiny muted" style="margin-top:10px">الرموز اللي عندها بيانات جاهزة في التطبيق: ' + arDigits(D.SYMBOLS.length) + ' أداة (مصر، أمريكا، مؤشرات، خليج، عملات، سلع، كريبتو).</div>' +
      '</div>';
  }

  /* ---------- الشارت ---------- */
  var chartEnd = null, chartDrag = null, crosshair = null;

  /* ---------- شاشة القرار (الدمج) ---------- */
  var CF = window.MKT_CONFLUENCE;
  var CONF_TFS = { '5m': '15m', '15m': '1h', '1h': '4h', '4h': '1d', '1d': '1w', '1w': '1M', '1M': null };

  function confAnalyze(symId, tf) {
    var s = sym(symId), ser = getSeries(symId, tf);
    var out = { ok: false, src: ser.src, srcAt: ser.at, symbol: s, higher: null };
    if (!ser.bars || ser.bars.length < 60) { out.reason = 'البيانات قليلة — محتاج 60 شمعة على الأقل.'; return out; }
    var hiTf = CONF_TFS[tf];
    var mtf = [];
    if (hiTf) {
      var hs = getSeries(symId, hiTf);
      // الإطار الأعلى لازم يكون من نفس مصدر البيانات — مينفعش تقارن فريم حقيقي بفريم تجريبي
      if (hs.bars && hs.bars.length >= 40 && hs.src === ser.src) {
        mtf.push({ tf: hiTf, ar: tfAr(hiTf), bars: hs.bars });
        out.higher = hiTf;
      } else {
        out.higherSkip = hiTf;
      }
    }
    var a = CF.analyze(ser.bars, {
      market: s.mkt, dp: s.dp, tick: s.tick, waitClose: state.conf.waitClose,
      mtf: mtf, risk: state.risk
    });
    a.src = ser.src; a.srcAt = ser.at; a.symbol = s; a.tf = tf; a.via = ser.via || null;
    return a;
  }

  function confTradeable(src) { return src === 'live' || src === 'manual' || src === 'csv'; }

  function confRules(s) {
    var info = D.sessionInfo(s.mkt, Date.now());
    if (s.mkt === 'egx') {
      return {
        title: 'قواعد البورصة المصرية',
        lines: [
          ['الجلسة', 'الأحد–الخميس 10:00–14:15 بتوقيت القاهرة (مزاد إغلاق لحد 14:30)'],
          ['حد الحركة اليومي', '±20% من إغلاق اليوم اللي قبله · إيقاف 30 دقيقة عند ±10%'],
          ['أقل حركة سعرية', s.tick + ' ' + s.cur],
          ['البيع المكشوف', 'مش متاح — القرار الهابط معناه متشتريش أو خفّف، مش بيع على المكشوف'],
          ['التسوية', 'T+2 — الكاش بيتحجز قبل ما تقدر تبيع']
        ]
      };
    }
    if (s.mkt === 'crypto') {
      return {
        title: 'قواعد سوق الكريبتو',
        lines: [
          ['الجلسة', '24 ساعة · 7 أيام — مفيش إغلاق ولا مزاد'],
          ['حد الحركة', 'مفيش حد يومي'],
          ['البيع المكشوف', 'مش متاح في السوق الفوري — محتاج عقود آجلة أو رافعة من المنصة'],
          ['ملاحظة', 'الحجم في الكريبتو بيختلف بين المنصات، وده بيأثر على MFI وOBV']
        ]
      };
    }
    return {
      title: 'قواعد السوق (' + mktName(s.mkt) + ')',
      lines: [
        ['الجلسة', info.note + ' · ' + info.tzAr],
        ['حد الحركة', 'بيختلف حسب البورصة — التطبيق مش بيحسبه للأسواق دي'],
        ['البيع المكشوف', 'متاح أو لأ حسب الوسيط بتاعك — التطبيق مش بيفترض إنه متاح'],
        ['الفجوات', 'الأسهم العالمية بتفتح بفجوة بعد الإغلاق، فالوقف ممكن يتنفذ على سعر أبعد']
      ]
    };
  }

  function viewDecide() {
    var s = sym(state.sym), a = confAnalyze(state.sym, state.tf);
    var html = symbolBar(s);
    if (!a.ok) {
      if (a.src === 'none') return html + noDataCard(s) + CREDIT;
      return html + '<div class="card"><b>مش قادر أدمج المؤشرات</b><div class="mini muted" style="margin-top:6px">' + esc(a.reason) + '</div></div>' + CREDIT;
    }

    html += '<div class="chips" style="margin-bottom:8px">' +
      '<button class="chip sm ' + (state.conf.waitClose ? 'on' : '') + '" data-act="conf-wait">' +
      (state.conf.waitClose ? 'المؤشرات على آخر شمعة مقفولة ✓' : 'المؤشرات بتتحدث مع الشمعة اللي بتتكوّن') + '</button></div>';

    var tradeable = confTradeable(a.src);
    var up = a.dir === 'up', dn = a.dir === 'down';
    var egx = s.mkt === 'egx';

    /* --- شريط البيانات: أمانة المصدر --- */
    if (a.src === 'demo') {
      html += '<div class="notice">' + I('warning') + '<span><b>دي بيانات تجريبية مولّدة، مش أسعار سوق.</b> ' +
        'القرار تحت محسوب على أرقام وهمية — <b>مش إشارة تداول</b>، وبيوريك بس إزاي محرّك الدمج بيحسب. ' +
        'عشان يبقى له معنى: تبويب البيانات (إدخال يدوي أو CSV) أو كريبتو مباشر.</span></div>';
    } else if (a.src === 'live' && a.via === 'feed') {
      html += '<div class="notice' + (feedStale() ? '' : ' ok') + '">' + I(feedStale() ? 'warning' : 'check') +
        '<span><b>أسعار Yahoo Finance — مش لحظية.</b> ' +
        'آخر تحديث للملف ' + fmtTs(a.srcAt) + ' (' + ago(a.srcAt) + ') · آخر شمعة ' + fmtTs(a.barT) + ' (' + ago(a.barT) + '). ' +
        (feedStale() ? '<b>البيانات متأخرة أكتر من ساعة ونص — راجع السعر قبل أي قرار.</b>' : 'الجدولة الفعلية بين نص ساعة وساعة.') + '</span></div>';
    } else if (a.src === 'live') {
      html += '<div class="notice ok">' + I('check') + '<span><b>بيانات مباشرة من Coinbase — كريبتو بس، متأخرة دقايق مش لحظية.</b> ' +
        'آخر شمعة ' + fmtTs(a.barT) + ' (' + ago(a.barT) + ').</span></div>';
    } else {
      var staleDays = Math.round((Date.now() - a.barT) / 86400000);
      html += '<div class="notice">' + I('warning') + '<span><b>البيانات دي اللي انت دخلتها.</b> آخر شمعة ' + fmtTs(a.barT) + ' (' + ago(a.barT) + ')' +
        (staleDays >= 3 ? ' — <b>قديمة بـ ' + staleDays + ' يوم، راجعها قبل ما تعتمد على المستويات</b>' : '') + '.</span></div>';
    }

    /* --- القرار --- */
    var label, vcls;
    if (!tradeable) {
      label = up ? 'ميل صاعد (مش إشارة)' : dn ? 'ميل هابط (مش إشارة)' : 'مفيش اتجاه (مش إشارة)';
      vcls = 'gated';
    } else if (a.verdictCode === 'buy') { label = 'قرار: شرا'; vcls = 'good'; }
    else if (a.verdictCode === 'sell') { label = egx ? 'قرار: تجنّب الشراء' : 'قرار: بيع'; vcls = 'bad'; }
    else { label = 'مفيش صفقة'; vcls = 'warn'; }

    html += '<div class="card verdict ' + vcls + '">' +
      '<div class="row between" style="align-items:flex-start">' +
        '<div><span class="vlabel">' + esc(label) + '</span>' +
        '<div class="tiny muted" style="margin-top:4px">' + s.ar + ' · ' + tfAr(state.tf) +
        (a.higher ? ' · مع الإطار ' + tfAr(a.higher) : '') + '</div></div>' +
        '<div class="right-col"><div class="pnow" dir="ltr">' + a.score + '<span class="cur"> / 100</span></div>' +
        '<div class="tiny muted">درجة الدمج</div></div>' +
      '</div>' +
      '<div class="gauge" dir="ltr"><i style="left:50%"></i><b style="left:' + clampPct(a.score) + '%"></b></div>' +
      '<div class="row between tiny muted" dir="ltr"><span>0 هابط</span><span>50 محايد</span><span>100 صاعد</span></div>' +
      '<div class="row between" style="margin-top:8px">' +
        '<span class="badge green">' + a.agree + ' مؤيد</span>' +
        '<span class="badge red">' + a.against + ' معارض</span>' +
        '<span class="badge">' + (a.components.length - a.agree - a.against) + ' محايد</span>' +
      '</div>' +
      (a.blockers.length ? '<div class="gate">' + I('warning') + '<span><b>اللي بيمنع صفقة:</b> ' + a.blockers.map(esc).join(' · ') + '</span></div>' : '') +
      (tradeable ? '' : '<div class="gate">' + I('warning') + '<span>القراءة دي على ' + srcName(a.src) + ' — مش إشارة تداول، ومفيش هنا "ادخل" أو "اخرج". المستويات محسوبة بنفس القواعد اللي هتشتغل على أسعار حقيقية.</span></div>') +
      '</div>';

    /* --- الخطة: المخاطرة/المكافأة الأول --- */
    var p = a.plan;
    var rrTxt = p.rr == null ? '—' : p.rr.toFixed(2) + ' : 1';
    html += '<div class="card"><h2>' + I('target') + ' الخطة</h2>';
    html += '<div class="row between" style="align-items:baseline">' +
      '<span class="mini muted">المكافأة لكل وحدة مخاطرة (R:R)</span>' +
      '<b dir="ltr" style="font-size:22px" class="' + (p.rr != null && p.rr >= 1.5 ? 'ok' : 'warn') + '">' + rrTxt + '</b></div>';
    if (p.rr != null) {
      html += '<div class="tiny muted" style="margin-top:2px">الهدف الأول ' + px(s, p.t1) + ' والمخاطرة ' + px(s, Math.abs(p.entryMid - p.stop)) + ' من نص منطقة الدخول.</div>';
    } else if (p.kind === 'exit') {
      html += '<div class="tiny muted" style="margin-top:2px">مفيش صفقة شرا هنا — دي مستويات خروج/تجنّب، مش صفقة بمخاطرة ومكافأة.</div>';
    }
    html += '<div class="zones" style="margin-top:9px">';
    if (p.kind === 'exit') {
      html += '<div class="zone stop"><span class="zl">مستوى الخروج (لو حامل)</span><b>' + px(s, p.entryMid) + '</b><span class="zs">' + p.basis.map(esc).join(' · ') + '</span></div>' +
        '<div class="zone exit"><span class="zl">دعوم مرجعية تحت</span><b>' + px(s, p.t1) + ' / ' + px(s, p.t2) + '</b><span class="zs">' + p.targetBasis.map(esc).join(' · ') + '</span></div>' +
        '<div class="zone entry"><span class="zl">إلغاء القرار</span><b>' + px(s, p.stop) + '</b><span class="zs">' + esc(p.stopBasis) + '</span></div>';
    } else {
      html += '<div class="zone entry"><span class="zl">منطقة الدخول (' + (p.kind === 'short' ? 'بيع' : 'شرا') + ')</span><b>' + px(s, p.entryLow) + ' – ' + px(s, p.entryHigh) + '</b><span class="zs">' + p.basis.map(esc).join(' + ') + '</span></div>' +
        '<div class="zone stop"><span class="zl">الوقف</span><b>' + px(s, p.stop) + '</b><span class="zs">' + esc(p.stopBasis) + ' · لو السعر قفل ورا المستوى ده القرار باطل</span></div>' +
        '<div class="zone exit"><span class="zl">الأهداف</span><b>' + px(s, p.t1) + ' / ' + px(s, p.t2) + '</b><span class="zs">الأول على ' + (p.kind === 'short' ? 'أقرب دعم أو 2R' : 'أقرب مقاومة أو 2R') + '، والتاني 3R أو المستوى اللي بعده</span></div>';
    }
    html += '</div>';
    if (p.size && p.size.shares > 0 && s.cur === state.risk.cur) {
      html += '<div class="met" style="margin-top:9px"><span class="ml">حجم المركز لو مخاطرتك ' + state.risk.riskPct + '% من ' + n(state.risk.balance, 0) + ' ' + state.risk.cur + '</span>' +
        '<b>' + p.size.shares + ' سهم</b>' +
        '<span class="ms">بقيمة ' + n(p.size.amount, 0) + ' ' + s.cur + ' · المخاطرة ' + n(p.size.riskAmt, 0) + ' ' + state.risk.cur + '</span></div>';
    } else if (p.size && s.cur !== state.risk.cur) {
      html += '<div class="tiny muted" style="margin-top:8px">حجم المركز مش محسوب: رأس المال والمخاطرة بعملة ' + state.risk.cur + ' والسهم بعملة ' + s.cur + ' — حوّل بسعر الصرف الأول.</div>';
    }
    if (!p.active) html += '<div class="mini warnbox" style="margin-top:8px">' + I('warning') + ' الخطة دي <b>مش مفعّلة</b> — القرار فوق مش صفقة. المستويات مكتوبة عشان تشوف الشكل اللي هيبقى لو الشرط اتغيّر.</div>';
    if (!tradeable) html += '<div class="tiny muted" style="margin-top:6px">المستويات دي محسوبة على بيانات مش مباشرة — متحطهاش كأوامر في السوق.</div>';
    html += '</div>';

    /* --- العوامل --- */
    html += '<div class="card"><h2>' + I('layers') + ' العوامل والأوزان</h2>' +
      '<div class="mini muted" style="margin-bottom:8px">كل مؤشر بيصوّت بوزن. المجموع من 100 هو الدرجة اللي فوق. ' +
      'العوامل اللي بتعارض القرار مكتوبة ومش مخفية.</div>';
    a.components.forEach(function (c) {
      var cls = c.pts > 0 ? 'pos' : c.pts < 0 ? 'neg' : 'zero';
      var tag = c.side === 'against' ? '<span class="badge red" style="font-size:9.5px;padding:2px 5px">معارض</span>' : '';
      html += '<div class="reason"><span class="rp ' + cls + '">' + (c.pts > 0 ? '+' : '') + c.pts + '</span>' +
        '<span class="rt"><b>' + fmtText(c.ar) + ' ' + tag + '</b>' +
        '<span class="tiny muted">' + fmtText(c.note) + '</span>' +
        '<span class="tiny muted">وزن ' + c.weight + ' · قيمة ' + fmtText(String(c.val)) + '</span></span></div>';
    });
    html += '<div class="row between" style="margin-top:10px;border-top:1px solid var(--line);padding-top:9px">' +
      '<b>درجة الدمج</b><b dir="ltr" class="' + (a.score > 50 ? 'ok' : a.score < 50 ? 'warn' : '') + '">' + a.score + ' / 100</b></div>';
    html += '</div>';

    /* --- الإطار الأعلى --- */
    if (!a.mtf.length && a.higherSkip) {
      html += '<div class="card"><h2>' + I('chart') + ' الإطار الأعلى</h2>' +
        '<div class="mini muted">مفيش بيانات لإطار ' + tfAr(a.higherSkip) + ' من نفس المصدر، فمفيش تأكيد من الإطار الأعلى هنا. ' +
        'الدرجة اتحسبت من غير العامل ده، وده بيقلل ثقتها مش بيزودها.</div></div>';
    }
    if (a.mtf.length) {
      html += '<div class="card"><h2>' + I('chart') + ' الإطار الأعلى</h2>' +
        '<div class="mini muted" style="margin-bottom:8px">إشارة على فريم لوحدها مش كفاية. لو الإطار الأعلى عكس القرار، القرار بيتلغى.</div>';
      a.mtf.forEach(function (m) {
        var b = m.bias === 'up' ? 'green' : m.bias === 'down' ? 'red' : '';
        html += '<div class="mtfrow main"><span class="mtf-tf">' + tfAr(m.tf) + '</span>' +
          '<span class="badge ' + b + '">' + (m.bias === 'up' ? 'صاعد' : m.bias === 'down' ? 'هابط' : 'عرضي') + '</span>' +
          '<span class="mtf-mom mini muted">' + (m.bias && a.dir !== 'flat' && m.bias !== a.dir ? 'بيعارض القرار' : 'متوافق أو محايد') + '</span>' +
          '<span dir="ltr" class="mtf-sc">' + (m.value > 0 ? '+' : '') + m.value.toFixed(2) + '</span></div>';
      });
      html += '</div>';
    }

    /* --- المؤشرات --- */
    html += '<div class="card"><h2>' + I('flame') + ' المؤشرات المستخدمة</h2>' +
      '<div class="mini muted" style="margin-bottom:8px">MFI وAroon هما اللي في صورك، والبقية اتضافت عشان تضيف معلومة مش تتكرر. ' +
      'المؤشرات بتتحسب على آخر شمعة مقفولة' + (a.closedOnly ? ' — والشمعة اللي بتتكوّن دلوقتي مستبعدة (زي إعداد "Wait for timeframe closes" في صورك)' : '') + '.</div>' +
      '<div class="grid2">' +
        metric('MFI 22', a.mfi.available ? Math.round(a.mfi.v) : '—', a.mfi.available ? (a.mfi.v >= 80 ? 'فوق 80' : a.mfi.v <= 20 ? 'تحت 20' : a.mfi.v > 50 ? 'فوق 50' : 'تحت 50') : 'مفيش حجم') +
        metric('Aroon Up', Math.round(a.aroon.up) + ' ↑', 'الهبوط ' + Math.round(a.aroon.down) + ' ↓') +
        metric('ADX 14', Math.round(a.adx), a.adx >= 25 ? 'اتجاه قوي' : a.adx < 18 ? 'عرضي' : 'بيتكوّن') +
        metric('ATR 14', n(a.atr, s.dp), a.atrPct.toFixed(2) + '% من السعر') +
        metric('RSI 14', Math.round(a.rsi), a.rsi > 70 ? 'مشبع شرا' : a.rsi < 30 ? 'مشبع بيع' : 'طبيعي') +
        metric('الحجم', Math.round(a.volRatio * 100) + '%', 'من متوسط 20 شمعة') +
      '</div></div>';

    /* --- قواعد السوق --- */
    var rules = confRules(s);
    html += '<div class="card"><h2>' + I('scales') + ' ' + esc(rules.title) + '</h2>';
    rules.lines.forEach(function (l) {
      html += '<div class="list-row"><span class="k">' + esc(l[0]) + '</span><span class="v">' + fmtText(l[1]) + '</span></div>';
    });
    if (a.plan.band) {
      html += '<div class="list-row"><span class="k">حد الحركة النهاردة</span><span class="v" dir="ltr">' +
        px(s, a.plan.band.low) + ' – ' + px(s, a.plan.band.high) + '</span></div>';
    }
    html += sessionHTML(s) + '</div>';

    /* --- التحذيرات والمخاطرة --- */
    if (a.warnings.length) {
      html += '<div class="card"><h2>' + I('warning') + ' تحذيرات</h2>';
      a.warnings.forEach(function (w) { html += '<div class="reason"><span class="rp neg">!</span><span class="rt"><b>' + fmtText(w) + '</b></span></div>'; });
      html += '</div>';
    }

    html += '<div class="card disc">' + I('warning') + '<div><b>ده تحليل، مش توصية، ومفيش أي وعد بربح.</b> ' +
      'كل رقم هنا محسوب من الشموع بقواعد ثابتة ومكتوبة فوق. السوق ممكن يعمل عكس أي إشارة، ' +
      'والمؤشرات بتتأخر بطبيعتها. اللي بيحدد النتيجة هو إدارة المخاطرة: وقف واضح وحجم مركز مش أكبر من قدرتك على الخسارة.</div></div>';
    html += CREDIT;
    return html;
  }

  function clampPct(v) { return Math.max(1, Math.min(99, v)); }

  function viewChart() {
    var s = sym(state.sym), a = analyze(state.sym, state.tf);
    if (!a.ok) return symbolBar(s) + (a.src === 'none' ? noDataCard(s) : '<div class="card"><b>مش قادر أرسم</b><div class="mini muted">' + esc(a.reason) + '</div></div>') + CREDIT;
    var inds = [
      ['ema20', 'EMA20'], ['ema50', 'EMA50'], ['ema200', 'EMA200'], ['bb', 'بولينجر'],
      ['vwap', 'VWAP'], ['sr', 'دعم/مقاومة'], ['fib', 'فيبوناتشي'], ['piv', 'بيفوت'],
      ['profile', 'بروفايل الحجم'], ['zones', 'مناطق التحليل']
    ];
    var html = symbolBar(s);
    html += noticeHTML(a);
    html += '<div class="chips">' + inds.map(function (x) {
      return '<button class="chip sm' + (state.ind[x[0]] ? ' on' : '') + '" data-act="ind" data-k="' + x[0] + '">' + x[1] + '</button>';
    }).join('') + '</div>';
    html += '<div class="chartwrap"><div class="chart-hd" id="chartHd">—</div>' +
      '<canvas id="cv"></canvas>' +
      '<div class="chart-ft"><div class="row" style="gap:6px">' +
      '<button class="btn sm ghost" data-act="zoom" data-d="-1">−</button>' +
      '<button class="btn sm ghost" data-act="zoom" data-d="1">+</button>' +
      '<button class="btn sm ghost" data-act="zoomreset">آخر الشموع</button>' +
      '</div><div class="row" style="gap:6px">' +
      '<button class="btn sm ghost" data-act="sub" data-k="rsi">RSI</button>' +
      '<button class="btn sm ghost" data-act="sub" data-k="macd">MACD</button>' +
      '<button class="btn sm ghost" data-act="sub" data-k="atr">ATR</button>' +
      '</div></div></div>';
    html += '<div class="card" style="margin-top:10px"><h2>ملخص سريع</h2>' +
      '<div class="row between"><span class="mini muted">الميل</span><b>' + (a.bias === 'up' ? 'صاعد' : a.bias === 'down' ? 'هابط' : 'عرضي') + '</b></div>' +
      '<div class="row between"><span class="mini muted">القراءة</span><b>' + esc(verdictLabel(a)) + '</b></div>' +
      '<div class="row between"><span class="mini muted">منطقة الدخول</span><b>' + px(s, a.entry.low) + ' – ' + px(s, a.entry.high) + '</b></div>' +
      '<div class="row between"><span class="mini muted">الإلغاء</span><b>' + px(s, a.invalidation) + '</b></div>' +
      '</div>';
    html += CREDIT;
    setTimeout(function () { drawChart(); }, 0);
    return html;
  }

  function chartGeometry() {
    var cv = document.getElementById('cv');
    if (!cv) return null;
    var box = cv.parentNode;
    var W = box.clientWidth || 340, H = 400;
    var dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    var g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    var axisW = 58, padB = 20, padT = 6, subH = 54, volH = 32, gap = 8;
    var plotW = W - axisW;
    var plotH = H - padT - padB - subH - volH - gap * 2;
    return {
      cv: cv, g: g, W: W, H: H, axisW: axisW, plotL: 0, plotW: plotW, plotT: padT, plotH: plotH,
      volT: padT + plotH + gap, volH: volH,
      subT: padT + plotH + gap + volH + gap, subH: subH,
      axisT: padT + plotH + gap + volH + gap + subH, padB: padB
    };
  }

  function drawChart() {
    var geo = chartGeometry();
    if (!geo) return;
    var s = sym(state.sym), a = analyze(state.sym, state.tf);
    if (!a.ok) return;
    var bars = getSeries(state.sym, state.tf).bars;
    if (chartEnd === null || chartEnd > bars.length) chartEnd = bars.length;
    var count = Math.min(state.zoom, chartEnd);
    var start = chartEnd - count;
    var vis = bars.slice(start, chartEnd);
    if (!vis.length) return;

    var g = geo.g, geoW = geo.plotW;
    g.clearRect(0, 0, geo.W, geo.H);
    g.fillStyle = '#08231f'; g.fillRect(0, 0, geo.W, geo.H);

    var lo = Infinity, hi = -Infinity;
    vis.forEach(function (b) { lo = Math.min(lo, b.l); hi = Math.max(hi, b.h); });
    function seriesSlice(arr) { return arr ? arr.slice(start, chartEnd) : []; }
    var overlays = [];
    if (state.ind.bb) { overlays.push(seriesSlice(a.series.bbUp)); overlays.push(seriesSlice(a.series.bbLo)); }
    if (state.ind.ema20) overlays.push(seriesSlice(a.series.ema20));
    if (state.ind.ema50) overlays.push(seriesSlice(a.series.ema50));
    if (state.ind.ema200) overlays.push(seriesSlice(a.series.ema200));
    overlays.forEach(function (arr) { arr.forEach(function (v) { if (v != null) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }); });
    if (state.ind.zones) {
      var span0 = hi - lo || 1;
      [a.entry.low, a.entry.high, a.invalidation, a.exit.t1, a.exit.t2].forEach(function (v) {
        if (v == null) return;
        if (v >= lo - span0 * 0.8 && v <= hi + span0 * 0.8) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
      });
    }
    var padRange = (hi - lo) * 0.06 || 1;
    lo -= padRange; hi += padRange;
    var bw = geoW / count;
    function X(i) { return geo.plotL + (i + 0.5) * bw; }
    function Y(v) { return geo.plotT + (hi - v) / (hi - lo) * geo.plotH; }

    g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 1;
    g.font = '10px system-ui'; g.fillStyle = 'rgba(159,196,187,.85)'; g.textAlign = 'left';
    for (var i = 0; i <= 4; i++) {
      var v = lo + (hi - lo) * i / 4, y = Y(v);
      g.beginPath(); g.moveTo(0, y); g.lineTo(geoW, y); g.stroke();
      g.fillText(fmtAxis(v, s.dp), geoW + 5, y + 3);
    }

    if (state.ind.zones) {
      g.fillStyle = 'rgba(126,217,87,.13)';
      var y1 = Y(a.entry.high), y2 = Y(a.entry.low);
      g.fillRect(0, Math.min(y1, y2), geoW, Math.abs(y2 - y1));
      g.strokeStyle = 'rgba(126,217,87,.6)'; g.setLineDash([4, 3]);
      g.beginPath(); g.moveTo(0, Y(a.invalidation)); g.lineTo(geoW, Y(a.invalidation)); g.stroke();
      g.strokeStyle = 'rgba(90,178,255,.65)';
      g.beginPath(); g.moveTo(0, Y(a.exit.t1)); g.lineTo(geoW, Y(a.exit.t1)); g.stroke();
      g.strokeStyle = 'rgba(90,178,255,.4)';
      g.beginPath(); g.moveTo(0, Y(a.exit.t2)); g.lineTo(geoW, Y(a.exit.t2)); g.stroke();
      g.setLineDash([]);
      g.font = '9px system-ui'; g.fillStyle = 'rgba(200,247,176,.9)';
      g.fillText('دخول', 3, (y1 + y2) / 2 + 3);
      g.fillStyle = 'rgba(255,179,179,.9)'; g.fillText('إلغاء ' + px(s, a.invalidation), 3, Y(a.invalidation) - 3);
      g.fillStyle = 'rgba(159,211,255,.9)'; g.fillText('هدف ' + px(s, a.exit.t1), 3, Y(a.exit.t1) - 3);
    }

    if (state.ind.sr) {
      a.sr.resistances.slice(0, 2).forEach(function (l) {
        if (l.p < lo || l.p > hi) return;
        g.strokeStyle = 'rgba(255,107,107,.35)'; g.setLineDash([2, 3]);
        g.beginPath(); g.moveTo(0, Y(l.p)); g.lineTo(geoW, Y(l.p)); g.stroke();
      });
      a.sr.supports.slice(0, 2).forEach(function (l) {
        if (l.p < lo || l.p > hi) return;
        g.strokeStyle = 'rgba(126,217,87,.35)'; g.setLineDash([2, 3]);
        g.beginPath(); g.moveTo(0, Y(l.p)); g.lineTo(geoW, Y(l.p)); g.stroke();
      });
      g.setLineDash([]);
    }

    if (state.ind.fib && a.fib) {
      g.font = '9px system-ui';
      a.fib.levels.forEach(function (l) {
        if (l.p < lo || l.p > hi) return;
        g.strokeStyle = 'rgba(233,185,73,.28)';
        g.beginPath(); g.moveTo(0, Y(l.p)); g.lineTo(geoW, Y(l.p)); g.stroke();
        g.fillStyle = 'rgba(233,185,73,.8)';
        g.fillText(String(l.r), geoW + 5, Y(l.p) + 3);
      });
    }

    if (state.ind.piv && a.pivots) {
      [['pp', 'rgba(196,140,255,.7)'], ['r1', 'rgba(255,107,107,.5)'], ['s1', 'rgba(126,217,87,.5)']].forEach(function (x) {
        var v = a.pivots[x[0]];
        if (v == null || v < lo || v > hi) return;
        g.strokeStyle = x[1]; g.setLineDash([5, 4]);
        g.beginPath(); g.moveTo(0, Y(v)); g.lineTo(geoW, Y(v)); g.stroke();
        g.setLineDash([]);
      });
    }

    var cw = Math.max(1.4, bw * 0.62);
    vis.forEach(function (b, i) {
      var up = b.c >= b.o;
      g.strokeStyle = up ? '#4fd18b' : '#ff6b6b';
      g.fillStyle = up ? '#4fd18b' : '#ff6b6b';
      var x = X(i);
      g.beginPath(); g.moveTo(x, Y(b.h)); g.lineTo(x, Y(b.l)); g.stroke();
      var yo = Y(b.o), yc = Y(b.c);
      var top = Math.min(yo, yc), hgt = Math.max(1, Math.abs(yc - yo));
      g.fillRect(x - cw / 2, top, cw, hgt);
    });

    function line(arr, color, width, dash) {
      g.strokeStyle = color; g.lineWidth = width || 1.4; g.setLineDash(dash || []);
      g.beginPath();
      var started = false;
      arr.forEach(function (v, i) {
        if (v == null) return;
        if (!started) { g.moveTo(X(i), Y(v)); started = true; } else g.lineTo(X(i), Y(v));
      });
      g.stroke(); g.setLineDash([]); g.lineWidth = 1;
    }
    if (state.ind.bb) {
      line(seriesSlice(a.series.bbUp), 'rgba(90,178,255,.55)', 1);
      line(seriesSlice(a.series.bbLo), 'rgba(90,178,255,.55)', 1);
    }
    if (state.ind.ema20) line(seriesSlice(a.series.ema20), '#e9b949', 1.4);
    if (state.ind.ema50) line(seriesSlice(a.series.ema50), '#5ab2ff', 1.4);
    if (state.ind.ema200) line(seriesSlice(a.series.ema200), '#c48cff', 1.4);
    if (state.ind.vwap) line(seriesSlice(a.series.vwap), '#ff9d5c', 1.2, [4, 3]);

    var vmax = 0;
    vis.forEach(function (b) { vmax = Math.max(vmax, b.v || 0); });
    vis.forEach(function (b, i) {
      var h = vmax ? (b.v || 0) / vmax * geo.volH : 0;
      g.fillStyle = b.c >= b.o ? 'rgba(79,209,139,.45)' : 'rgba(255,107,107,.45)';
      g.fillRect(X(i) - cw / 2, geo.volT + geo.volH - h, cw, h);
    });
    g.fillStyle = 'rgba(159,196,187,.7)'; g.font = '9px system-ui'; g.textAlign = 'left';
    g.fillText('الحجم', 3, geo.volT + 10);

    var sub = state.sub;
    var arr = sub === 'rsi' ? seriesSlice(a.series.rsi) : sub === 'macd' ? seriesSlice(a.series.macdHist) : seriesSlice(a.series.atr);
    var smin = Infinity, smax = -Infinity;
    arr.forEach(function (v) { if (v != null) { smin = Math.min(smin, v); smax = Math.max(smax, v); } });
    if (!isFinite(smin)) { smin = 0; smax = 1; }
    if (sub === 'rsi') { smin = 0; smax = 100; }
    if (smax === smin) { smax = smin + 1; }
    var pad2 = (smax - smin) * 0.08; smin -= pad2; smax += pad2;
    function Y2(v) { return geo.subT + (smax - v) / (smax - smin) * geo.subH; }
    g.strokeStyle = 'rgba(255,255,255,.06)';
    g.beginPath(); g.moveTo(0, geo.subT); g.lineTo(geoW, geo.subT); g.stroke();
    if (sub === 'rsi') {
      g.strokeStyle = 'rgba(255,255,255,.14)'; g.setLineDash([3, 3]);
      [30, 70].forEach(function (lvl) { g.beginPath(); g.moveTo(0, Y2(lvl)); g.lineTo(geoW, Y2(lvl)); g.stroke(); });
      g.setLineDash([]);
      g.strokeStyle = '#e9b949'; g.beginPath();
      var st2 = false;
      arr.forEach(function (v, i) { if (v == null) return; if (!st2) { g.moveTo(X(i), Y2(v)); st2 = true; } else g.lineTo(X(i), Y2(v)); });
      g.stroke();
      g.fillStyle = 'rgba(159,196,187,.8)'; g.fillText('RSI ١٤', 3, geo.subT + 10);
    } else if (sub === 'macd') {
      var zero = Y2(0);
      arr.forEach(function (v, i) {
        if (v == null) return;
        g.fillStyle = v >= 0 ? 'rgba(79,209,139,.7)' : 'rgba(255,107,107,.7)';
        var y0 = Math.min(zero, Y2(v)), hh = Math.max(1, Math.abs(Y2(v) - zero));
        g.fillRect(X(i) - cw / 2, y0, cw, hh);
      });
      g.strokeStyle = 'rgba(255,255,255,.2)';
      g.beginPath(); g.moveTo(0, zero); g.lineTo(geoW, zero); g.stroke();
      g.fillStyle = 'rgba(159,196,187,.8)'; g.fillText('MACD', 3, geo.subT + 10);
    } else {
      line(arr, '#c48cff', 1.4);
      g.fillStyle = 'rgba(159,196,187,.8)'; g.fillText('ATR', 3, geo.subT + 10);
    }

    g.fillStyle = 'rgba(159,196,187,.8)'; g.textAlign = 'center';
    for (var t = 0; t < 4; t++) {
      var idx = Math.floor((count - 1) * t / 3);
      var b = vis[idx]; if (!b) continue;
      var d = new Date(b.t);
      var lab = (d.getMonth() + 1) + '/' + d.getDate();
      if (state.tf === '5m' || state.tf === '15m' || state.tf === '1h' || state.tf === '4h') lab += ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
      g.fillText(lab, X(idx), geo.H - 6);
    }

    var lastBar = vis[vis.length - 1];
    var yLast = Y(lastBar.c);
    g.strokeStyle = lastBar.c >= lastBar.o ? '#4fd18b' : '#ff6b6b';
    g.setLineDash([2, 2]); g.beginPath(); g.moveTo(0, yLast); g.lineTo(geoW, yLast); g.stroke(); g.setLineDash([]);
    g.fillStyle = lastBar.c >= lastBar.o ? '#4fd18b' : '#ff6b6b';
    g.fillRect(geoW + 1, yLast - 7, geo.axisW - 2, 14);
    g.fillStyle = '#08231f'; g.textAlign = 'left'; g.font = 'bold 10px system-ui';
    g.fillText(px(s, lastBar.c), geoW + 5, yLast + 3);

    if (crosshair && crosshair.x >= 0 && crosshair.x <= geoW) {
      var ci = Math.floor(crosshair.x / bw);
      ci = Math.max(0, Math.min(vis.length - 1, ci));
      var cb = vis[ci];
      var cx = X(ci);
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.setLineDash([3, 3]);
      g.beginPath(); g.moveTo(cx, geo.plotT); g.lineTo(cx, geo.subT + geo.subH); g.stroke();
      g.beginPath(); g.moveTo(0, crosshair.y); g.lineTo(geoW, crosshair.y); g.stroke();
      g.setLineDash([]);
      var pv = hi - (crosshair.y - geo.plotT) / geo.plotH * (hi - lo);
      g.fillStyle = 'rgba(255,255,255,.9)';
      g.fillRect(geoW + 1, crosshair.y - 7, geo.axisW - 2, 14);
      g.fillStyle = '#08231f'; g.textAlign = 'left';
      g.fillText(fmtAxis(pv, s.dp), geoW + 5, crosshair.y + 3);
      var hd = document.getElementById('chartHd');
      if (hd && cb) {
        hd.innerHTML = '<span>' + fmtTs(cb.t) + '</span>' +
          '<span>افتتاح <b>' + px(s, cb.o) + '</b></span><span>أعلى <b>' + px(s, cb.h) + '</b></span>' +
          '<span>أدنى <b>' + px(s, cb.l) + '</b></span><span>إغلاق <b>' + px(s, cb.c) + '</b></span>';
      }
    } else {
      var hd2 = document.getElementById('chartHd');
      if (hd2 && lastBar) {
        hd2.innerHTML = '<span>' + fmtTs(lastBar.t) + '</span>' +
          '<span>افتتاح <b>' + px(s, lastBar.o) + '</b></span><span>أعلى <b>' + px(s, lastBar.h) + '</b></span>' +
          '<span>أدنى <b>' + px(s, lastBar.l) + '</b></span><span>إغلاق <b>' + px(s, lastBar.c) + '</b></span>';
      }
    }

    if (!geo.cv.dataset.bound) {
      geo.cv.dataset.bound = '1';
      bindChart(geo.cv);
    }
  }

  function fmtAxis(v, dp) {
    var d = dp == null ? 2 : dp;
    if (Math.abs(v) >= 1000) return v.toFixed(0);
    if (Math.abs(v) >= 10) return v.toFixed(d > 1 ? 1 : 0);
    return v.toFixed(d);
  }

  function bindChart(cv) {
    cv.style.touchAction = 'none';
    cv.addEventListener('pointerdown', function (e) {
      var r = cv.getBoundingClientRect();
      chartDrag = { x: e.clientX, end: chartEnd, moved: false, left: e.clientX - r.left, top: e.clientY - r.top };
      try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    });
    cv.addEventListener('pointermove', function (e) {
      var r = cv.getBoundingClientRect();
      var lx = e.clientX - r.left, ly = e.clientY - r.top;
      if (chartDrag) {
        var dx = e.clientX - chartDrag.x;
        if (Math.abs(dx) > 6) chartDrag.moved = true;
        var bars = getSeries(state.sym, state.tf).bars;
        var shift = Math.round(-dx / (r.width / state.zoom));
        chartEnd = Math.max(20, Math.min(bars.length, chartDrag.end + shift));
        drawChart();
      } else {
        crosshair = { x: lx, y: ly };
        drawChart();
      }
    });
    function end() {
      if (chartDrag && !chartDrag.moved) {
        crosshair = crosshair ? null : { x: chartDrag.left, y: chartDrag.top };
      }
      chartDrag = null;
      drawChart();
    }
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', function () { chartDrag = null; drawChart(); });
    cv.addEventListener('pointerleave', function () { if (!chartDrag) { crosshair = null; drawChart(); } });
  }

  /* ---------- الماسح ---------- */
  var screenerMarket = 'all';
  function viewScreener() {
    var tf = state.tf;
    var list = D.SYMBOLS.filter(function (s) { return screenerMarket === 'all' || s.mkt === screenerMarket; });
    if (screenerMarket === 'all' || screenerMarket === 'egx') list = list.concat(feedSymbols());
    var rows = list.map(function (s) {
      var a = analyze(s.id, tf);
      return { s: s, a: a };
    }).filter(function (r) { return r.a.ok; });
    rows.sort(function (x, y) { return y.a.score - x.a.score; });

    var html = '<div class="chips">' + [{ id: 'all', ar: 'الكل' }].concat(D.MARKETS).map(function (m) {
      return '<button class="chip sm' + (screenerMarket === m.id ? ' on' : '') + '" data-act="scr-mkt" data-k="' + m.id + '">' + m.ar + '</button>';
    }).join('') + '</div>';
    html += '<div class="chips">' + D.TFS.map(function (t) {
      return '<button class="chip sm' + (t.k === tf ? ' on' : '') + '" data-act="tf" data-tf="' + t.k + '">' + t.ar + '</button>';
    }).join('') + '</div>';
    html += '<div class="mini muted" style="margin:0 2px 8px">' + arDigits(rows.length) + ' أداة · مرتبة بميل التحليل على إطار ' + tfAr(tf) + '. الأرقام محسوبة على الجهاز من بيانات ' + srcLabel(analyze(state.sym, tf).src) + '.</div>';
    html += '<div class="scr-head"><span>الرمز</span><span>السعر</span><span>RSI</span><span>الميل</span><span>النقاط</span></div>';
    rows.forEach(function (r) {
      var a = r.a, s = r.s;
      html += '<button class="scr-row" data-act="open" data-id="' + s.id + '">' +
        '<span class="scr-sym"><b>' + esc(s.id) + '</b><span class="tiny muted">' + esc(s.ar) + '</span></span>' +
        '<span class="scr-px">' + px(s, a.price) + '<span class="tiny ' + (a.changePct >= 0 ? 'ok' : 'warn') + '">' + pct(a.changePct) + '</span></span>' +
        '<span class="scr-rsi">' + arDigits(a.rsi.toFixed(0)) + '</span>' +
        '<span class="badge ' + (a.bias === 'up' ? 'green' : a.bias === 'down' ? 'red' : '') + '">' + (a.bias === 'up' ? 'صاعد' : a.bias === 'down' ? 'هابط' : 'عرضي') + '</span>' +
        '<span dir="ltr" class="scr-sc ' + (a.score > 0 ? 'ok' : a.score < 0 ? 'warn' : '') + '">' + (a.score > 0 ? '+' : '') + arDigits(a.score) + '</span>' +
        '</button>';
    });
    html += '<div class="card disc">' + I('warning') + '<div>الماسح بيطبّق نفس القواعد على كل أداة. مفيش هنا ترتيب "أفضل الأسهم" — الترتيب حسب درجة التحليل، والقرار قرارك.</div></div>';
    html += CREDIT;
    return html;
  }

  /* ---------- المراقبة ---------- */
  function sparkline(bars, w, h) {
    var arr = bars.slice(-40).map(function (b) { return b.c; });
    if (arr.length < 2) return '';
    var lo = Math.min.apply(null, arr), hi = Math.max.apply(null, arr);
    var span = hi - lo || 1;
    var pts = arr.map(function (v, i) {
      return (i / (arr.length - 1) * w).toFixed(1) + ',' + (h - (v - lo) / span * h).toFixed(1);
    }).join(' ');
    var up = arr[arr.length - 1] >= arr[0];
    return '<svg class="spark" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">' +
      '<polyline points="' + pts + '" fill="none" stroke="' + (up ? '#4fd18b' : '#ff6b6b') + '" stroke-width="1.6"/></svg>';
  }

  function viewWatch() {
    var html = '<div class="row between" style="margin-bottom:10px"><b>قايمة المراقبة</b>' +
      '<button class="btn sm primary" data-act="search">+ ضيف رمز</button></div>';
    if (!state.watch.length) return html + '<div class="empty">القايمة فاضية. ضيف رموز من "كل الأسواق".</div>' + CREDIT;
    state.watch.forEach(function (id) {
      var s = sym(id), a = analyze(id, state.tf);
      if (!a.ok) return;
      var bars = getSeries(id, state.tf).bars;
      html += '<div class="wrow">' +
        '<button class="wmain" data-act="open" data-id="' + id + '">' +
          '<span class="wsym"><b>' + esc(s.id) + '</b><span class="tiny muted">' + esc(s.ar) + '</span></span>' +
          sparkline(bars, 64, 24) +
          '<span class="wpx">' + px(s, a.price) + '<span class="tiny ' + (a.changePct >= 0 ? 'ok' : 'warn') + '">' + pct(a.changePct) + '</span></span>' +
          '<span class="badge ' + (a.bias === 'up' ? 'green' : a.bias === 'down' ? 'red' : '') + '">' + (a.bias === 'up' ? 'صاعد' : a.bias === 'down' ? 'هابط' : 'عرضي') + '</span>' +
        '</button>' +
        '<button class="wdel" data-act="unwatch" data-id="' + id + '">' + I('close') + '</button>' +
        '</div>';
    });
    html += CREDIT;
    return html;
  }

  /* ---------- حاسبة المخاطرة ---------- */
  function viewRisk() {
    var r = state.risk, a = analyze(state.sym, state.tf), s = sym(state.sym);
    var html = '<div class="card"><h2>' + I('calc') + ' حجم المركز من المخاطرة</h2>' +
      '<div class="mini muted" style="margin-bottom:10px">بتحدد تخسر كام لو السعر ضرب الإلغاء، والتطبيق بيقولك حجم المركز اللي يخلي الخسارة دي بالظبط.</div>' +
      '<div class="row" style="gap:8px">' +
        '<label class="field grow"><span>رأس المال</span><input id="rkBal" type="number" inputmode="decimal" value="' + r.balance + '"></label>' +
        '<label class="field" style="width:88px"><span>العملة</span><select id="rkCur">' +
          ['EGP', 'USD', 'SAR', 'EUR', 'AED'].map(function (c) { return '<option' + (c === r.cur ? ' selected' : '') + '>' + c + '</option>'; }).join('') +
        '</select></label>' +
      '</div>' +
      '<label class="field"><span>نسبة المخاطرة من رأس المال (%)</span><input id="rkPct" type="number" inputmode="decimal" value="' + r.riskPct + '"></label>' +
      '<div class="row" style="gap:8px">' +
        '<label class="field grow"><span>الدخول</span><input id="rkEntry" type="number" inputmode="decimal" value="' + (a.ok ? n(a.entry.mid, s.dp).replace(/,/g, '') : '') + '"></label>' +
        '<label class="field grow"><span>الإلغاء (وقف)</span><input id="rkStop" type="number" inputmode="decimal" value="' + (a.ok ? n(a.invalidation, s.dp).replace(/,/g, '') : '') + '"></label>' +
      '</div>' +
      '<label class="field"><span>الهدف</span><input id="rkTarget" type="number" inputmode="decimal" value="' + (a.ok ? n(a.exit.t1, s.dp).replace(/,/g, '') : '') + '"></label>' +
      '<button class="btn sm ghost block" data-act="rk-fill">املأ من تحليل ' + esc(s.id) + '</button>' +
      '</div>' +
      '<div id="rkOut" class="card rkout"></div>';
    html += '<div class="card"><h2>قواعد المخاطرة</h2>' +
      '<div class="mini muted">١٪ مخاطرة لكل صفقة = تخسر ١٪ من رأس المال في أسوأ حالة. أغلب اللي بيخسروا في السوق مش بسبب التحليل، بسبب حجم مركز كبير على صفقة واحدة.</div>' +
      '<div class="divider"></div>' +
      '<div class="list-row"><span class="k">مخاطرة ١٪</span><span class="v" dir="ltr">' + n(r.balance * 0.01, 0) + ' ' + r.cur + '</span></div>' +
      '<div class="list-row"><span class="k">مخاطرة ٢٪</span><span class="v" dir="ltr">' + n(r.balance * 0.02, 0) + ' ' + r.cur + '</span></div>' +
      '<div class="list-row"><span class="k">مخاطرة ٥٪</span><span class="v" dir="ltr">' + n(r.balance * 0.05, 0) + ' ' + r.cur + '</span></div>' +
      '</div>' + CREDIT;
    setTimeout(riskCalc, 0);
    return html;
  }

  function riskCalc() {
    var bal = Number((document.getElementById('rkBal') || {}).value || 0);
    var pctv = Number((document.getElementById('rkPct') || {}).value || 0);
    var entry = Number((document.getElementById('rkEntry') || {}).value || 0);
    var stop = Number((document.getElementById('rkStop') || {}).value || 0);
    var target = Number((document.getElementById('rkTarget') || {}).value || 0);
    var cur = (document.getElementById('rkCur') || {}).value || 'EGP';
    var out = document.getElementById('rkOut');
    if (!out) return;
    if (!(bal > 0) || !(entry > 0) || !(stop > 0) || entry === stop) {
      out.innerHTML = '<div class="mini muted">اكتب رأس المال والدخول والإلغاء عشان أحسب.</div>';
      return;
    }
    var riskAmt = bal * pctv / 100;
    var perUnit = Math.abs(entry - stop);
    var units = riskAmt / perUnit;
    var value = units * entry;
    var lev = value / bal;
    var rr = target > 0 ? Math.abs(target - entry) / perUnit : null;
    var reward = target > 0 ? units * Math.abs(target - entry) : null;
    var s = sym(state.sym);
    out.innerHTML = '<div class="grid2">' +
      metric('حجم المركز', n(units, units < 10 ? 2 : 0) + ' وحدة', 'بسعر ' + n(entry, s.dp)) +
      metric('قيمة المركز', n(value, 0) + ' ' + cur, 'من رأس مال ' + n(bal, 0)) +
      metric('خسارة لو ضرب الإلغاء', n(riskAmt, 0) + ' ' + cur, '= ' + n(pctv, 1) + '٪ من رأس المال') +
      metric('ربح لو وصل الهدف', reward == null ? '—' : n(reward, 0) + ' ' + cur, rr == null ? 'حدد هدف' : 'R:R = ' + n(rr, 2)) +
      '</div>' +
      (lev > 5 ? '<div class="mini warnbox">' + I('warning') + ' قيمة المركز ' + n(lev, 1) + '× رأس مالك — ده رافعة عالية. لو السوق فتح بفجوة، خسارتك ممكن تعدي اللي حسبته.</div>' : '') +
      '<div class="tiny muted" style="margin-top:8px">الحساب مش بيحسب عمولة ولا فرق سعر الشراء/البيع. ضيفهم لو بيفرقوا معاك.</div>';
  }

  /* ---------- اليومية ---------- */
  function jStats() {
    var closed = state.journal.filter(function (t) { return t.status === 'closed'; });
    var st = { n: closed.length, wins: 0, losses: 0, sumWin: 0, sumLoss: 0, net: 0, rs: [], followed: 0, plannedRR: [], maxDD: 0 };
    var eq = 0, peak = 0;
    closed.slice().sort(function (a, b) { return (a.exitAt || 0) - (b.exitAt || 0); }).forEach(function (t) {
      var pnl = jPnl(t);
      st.net += pnl;
      eq += pnl; peak = Math.max(peak, eq);
      st.maxDD = Math.max(st.maxDD, peak - eq);
      if (pnl >= 0) { st.wins++; st.sumWin += pnl; } else { st.losses++; st.sumLoss += Math.abs(pnl); }
      st.rs.push(jR(t));
      if (t.followedPlan === true) st.followed++;
      var risk = Math.abs(t.entryPrice - t.plannedStop) || 1;
      st.plannedRR.push(Math.abs(t.plannedTarget - t.entryPrice) / risk);
    });
    st.winRate = st.n ? st.wins / st.n * 100 : 0;
    st.avgWin = st.wins ? st.sumWin / st.wins : 0;
    st.avgLoss = st.losses ? st.sumLoss / st.losses : 0;
    st.expectancy = st.n ? st.net / st.n : 0;
    st.pf = st.sumLoss ? st.sumWin / st.sumLoss : (st.sumWin ? Infinity : 0);
    st.avgR = st.rs.length ? st.rs.reduce(function (a, b) { return a + b; }, 0) / st.rs.length : 0;
    st.adherence = closed.length ? st.followed / closed.length * 100 : 0;
    return st;
  }
  function jPnl(t) {
    var dir = t.dir === 'short' ? -1 : 1;
    var gross = (Number(t.exitPrice) - Number(t.entryPrice)) * Number(t.size) * dir;
    return gross - (Number(t.feeIn) || 0) - (Number(t.feeOut) || 0);
  }
  function jR(t) {
    var dir = t.dir === 'short' ? -1 : 1;
    var risk = Math.abs(Number(t.entryPrice) - Number(t.plannedStop));
    if (!risk) return 0;
    return (Number(t.exitPrice) - Number(t.entryPrice)) * dir / risk;
  }

  function viewJournal() {
    var st = jStats(), open = state.journal.filter(function (t) { return t.status === 'open'; });
    var html = '<div class="row between" style="margin-bottom:10px"><b>اليومية</b>' +
      '<button class="btn sm primary" data-act="j-new">+ صفقة</button></div>';
    html += '<div class="card"><h2>' + I('ledger') + ' أداؤك</h2>';
    if (!st.n) {
      html += '<div class="mini muted" style="line-height:1.8">لسه مفيش صفقات مقفولة. سجّل أول صفقة وابدأ تقيس نفسك بالأرقام مش بالإحساس.<br>' +
        'بتسجّل: الرمز، دخول فعلي، كمية، الوقف والهدف اللي كنت مخطط لهم، والإعداد اللي دخلت عليه. وبعد ما تقفل، التطبيق بيحسب نسبة الفوز والتوقع وأقصى تراجع، وبيقارن الخطة باللي حصل فعلاً.</div>';
    } else {
      html += '<div class="grid2">' +
        metric('نسبة الفوز', arDigits(st.winRate.toFixed(0)) + '٪', arDigits(st.wins) + ' من ' + arDigits(st.n)) +
        metric('التوقع/صفقة', (st.expectancy >= 0 ? '+' : '') + n(st.expectancy, 0), 'متوسط صافي الربح') +
        metric('متوسط الربح', n(st.avgWin, 0), 'للصفقات الرابحة') +
        metric('متوسط الخسارة', n(st.avgLoss, 0), 'للصفقات الخاسرة') +
        metric('معامل الربح', st.pf === Infinity ? '∞' : n(st.pf, 2), 'إجمالي الربح ÷ الخسارة') +
        metric('أقصى تراجع', n(st.maxDD, 0), 'من قمة منحنى الرصيد') +
        metric('متوسط R', (st.avgR >= 0 ? '+' : '') + n(st.avgR, 2), 'لكل صفقة مقفولة') +
        metric('الالتزام بالخطة', arDigits(st.adherence.toFixed(0)) + '٪', arDigits(st.followed) + ' من ' + arDigits(st.n)) +
      '</div>';
      html += equitySVG();
    }
    html += '</div>';

    if (open.length) {
      html += '<div class="card"><h2>صفقات مفتوحة (' + arDigits(open.length) + ')</h2>';
      open.forEach(function (t) { html += jRow(t); });
      html += '</div>';
    }

    var closed = state.journal.filter(function (t) { return t.status === 'closed'; });
    html += '<div class="card"><h2>الخطة مقابل اللي حصل</h2>' +
      '<div class="mini muted" style="margin-bottom:8px">كل صفقة: الـR اللي كنت مخطط له مقابل الـR اللي طلع فعلاً، وهل التزمت بالخطة.</div>';
    if (!closed.length) html += '<div class="mini muted">مفيش صفقات مقفولة لسه.</div>';
    closed.slice().reverse().slice(0, 20).forEach(function (t) {
      var risk = Math.abs(Number(t.entryPrice) - Number(t.plannedStop)) || 1;
      var planned = Math.abs(Number(t.plannedTarget) - Number(t.entryPrice)) / risk;
      var got = jR(t);
      var dir = t.dir === 'short' ? -1 : 1;
      var hitTarget = (Number(t.exitPrice) - Number(t.entryPrice)) * dir >= Math.abs(Number(t.plannedTarget) - Number(t.entryPrice)) * 0.98;
      var hitStop = (Number(t.exitPrice) - Number(t.entryPrice)) * dir <= -risk * 0.98;
      html += '<div class="jcmp">' +
        '<div class="row between"><b>' + esc(sym(t.sym).id) + ' · ' + (t.dir === 'short' ? 'بيع' : 'شرا') + '</b>' +
        '<span class="mini ' + (jPnl(t) >= 0 ? 'ok' : 'warn') + '">' + (jPnl(t) >= 0 ? '+' : '') + n(jPnl(t), 0) + '</span></div>' +
        '<div class="tiny muted">خطة R ' + n(planned, 2) + ' ← نتيجة R ' + (got >= 0 ? '+' : '') + n(got, 2) +
        ' · ' + (hitTarget ? 'وصل الهدف' : hitStop ? 'ضرب الوقف' : 'خرج قبل المستويين') +
        ' · ' + (t.followedPlan ? 'التزمت' : 'خرجت عن الخطة') + '</div>' +
        (t.note ? '<div class="tiny muted">ملاحظة: ' + esc(t.note) + '</div>' : '') +
        '</div>';
    });
    html += '</div>';
    html += CREDIT;
    return html;
  }

  function equitySVG() {
    var closed = state.journal.filter(function (t) { return t.status === 'closed'; })
      .sort(function (a, b) { return (a.exitAt || 0) - (b.exitAt || 0); });
    if (closed.length < 2) return '';
    var eq = 0, pts = [0];
    closed.forEach(function (t) { eq += jPnl(t); pts.push(eq); });
    var lo = Math.min.apply(null, pts), hi = Math.max.apply(null, pts);
    var span = hi - lo || 1, W = 300, H = 60;
    var poly = pts.map(function (v, i) {
      return (i / (pts.length - 1) * W).toFixed(1) + ',' + (H - (v - lo) / span * H).toFixed(1);
    }).join(' ');
    return '<div style="margin-top:10px"><div class="tiny muted" style="margin-bottom:3px">منحنى الرصيد (تراكمي)</div>' +
      '<svg width="100%" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none">' +
      '<polyline points="' + poly + '" fill="none" stroke="#7ed957" stroke-width="1.8"/></svg></div>';
  }

  function jRow(t) {
    var s = sym(t.sym);
    var pnl = t.status === 'closed' ? jPnl(t) : null;
    return '<button class="jrow" data-act="j-open" data-id="' + t.id + '">' +
      '<span class="jsym"><b>' + esc(s.id) + '</b><span class="tiny muted">' + (t.dir === 'short' ? 'بيع' : 'شرا') + ' · ' + arDigits(t.size) + '</span></span>' +
      '<span class="jpx tiny">دخول ' + n(t.entryPrice, s.dp) + '<br>وقف ' + n(t.plannedStop, s.dp) + '</span>' +
      (pnl === null ? '<span class="badge">مفتوحة</span>' : '<span class="badge ' + (pnl >= 0 ? 'green' : 'red') + '">' + (pnl >= 0 ? '+' : '') + n(pnl, 0) + '</span>') +
      '</button>';
  }

  /* ---------- سجل الإشارات: التطبيق بيقيّم نفسه ---------- */
  function recordCall(symId, tf, a) {
    if (!a.ok || a.bias === 'flat') return;
    if (!state.ledger) state.ledger = [];
    var pair = state.ledger.filter(function (c) { return c.sym === symId && c.tf === tf; });
    var lastC = pair[pair.length - 1];
    if (lastC && lastC.barT >= a.at) return; // إشارة واحدة لكل شمعة
    state.ledger.push({
      id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      t: Date.now(), barT: a.at, sym: symId, tf: tf, bias: a.bias,
      verdict: a.verdict, e1: a.entry.low, e2: a.entry.high, inv: a.invalidation,
      t1: a.exit.t1, score: a.score, src: a.src, status: 'open', r: null
    });
    if (state.ledger.length > 400) state.ledger = state.ledger.slice(-400);
    save();
  }

  function gradeLedger() {
    var changed = false;
    (state.ledger || []).forEach(function (c) {
      if (c.status !== 'open') return;
      var bars = getSeries(c.sym, c.tf).bars;
      var idx = -1;
      for (var i = bars.length - 1; i >= 0; i--) if (bars[i].t === c.barT) { idx = i; break; }
      if (idx < 0) return;
      var long = c.bias === 'up';
      var entryMid = (c.e1 + c.e2) / 2;
      var risk = Math.abs(entryMid - c.inv) || 1;
      for (var j = idx + 1; j < bars.length && j <= idx + 60; j++) {
        var b = bars[j];
        var hitStop = long ? b.l <= c.inv : b.h >= c.inv;
        var hitTarget = long ? b.h >= c.t1 : b.l <= c.t1;
        if (hitStop) { c.status = 'closed'; c.result = 'loss'; c.r = -1; c.closedT = b.t; changed = true; break; }
        if (hitTarget) { c.status = 'closed'; c.result = 'win'; c.r = Math.abs(c.t1 - entryMid) / risk; c.closedT = b.t; changed = true; break; }
        if (j === idx + 60) {
          var mark = (b.c - entryMid) * (long ? 1 : -1) / risk;
          c.status = 'expired'; c.result = mark >= 0 ? 'win' : 'loss'; c.r = mark; c.closedT = b.t; changed = true;
        }
      }
    });
    if (changed) save();
  }

  function ledgerStats() {
    var all = state.ledger || [];
    var done = all.filter(function (c) { return c.status !== 'open'; });
    var wins = done.filter(function (c) { return c.result === 'win'; });
    var rSum = done.reduce(function (a, c) { return a + (c.r || 0); }, 0);
    return {
      total: all.length, done: done.length, wins: wins.length,
      losses: done.length - wins.length,
      hit: done.length ? wins.length / done.length * 100 : 0,
      avgR: done.length ? rSum / done.length : 0,
      open: all.filter(function (c) { return c.status === 'open'; }).length
    };
  }

  function backtest(symId, tf, maxCalls) {
    var key = symId + '|' + tf + '|' + (maxCalls || 200) + '|' + cacheVersion;
    if (anCache['bt:' + key]) return anCache['bt:' + key];
    var s = sym(symId), bars = getSeries(symId, tf).bars;
    var n = Math.min(maxCalls || 200, Math.max(0, bars.length - 70));
    if (n < 20) return { ok: false, reason: 'البيانات قليلة للاختبار على التاريخ.' };
    var start = bars.length - n - 40;
    var res = { ok: true, calls: 0, wins: 0, losses: 0, expired: 0, rSum: 0, up: { w: 0, l: 0 }, down: { w: 0, l: 0 }, from: bars[start].t, to: bars[bars.length - 1].t };
    for (var i = Math.max(60, start); i < bars.length - 1; i++) {
      var a = E.analyze(bars.slice(0, i + 1), { tf: tf, dp: s.dp });
      if (!a.ok || a.bias === 'flat') continue;
      var long = a.bias === 'up';
      var entryMid = (a.entry.low + a.entry.high) / 2;
      var risk = Math.abs(entryMid - a.invalidation) || 1;
      var rr = Math.abs(a.exit.t1 - entryMid) / risk;
      var out = null;
      for (var j = i + 1; j < bars.length && j <= i + 40; j++) {
        var b = bars[j];
        var hs = long ? b.l <= a.invalidation : b.h >= a.invalidation;
        var ht = long ? b.h >= a.exit.t1 : b.l <= a.exit.t1;
        if (hs) { out = { r: -1, k: 'loss' }; break; }
        if (ht) { out = { r: rr, k: 'win' }; break; }
        if (j === i + 40) out = { r: (b.c - entryMid) * (long ? 1 : -1) / risk, k: 'expired' };
      }
      if (!out) continue;
      res.calls++;
      res.rSum += out.r;
      if (out.k === 'win') { res.wins++; long ? res.up.w++ : res.down.w++; }
      else if (out.k === 'loss') { res.losses++; long ? res.up.l++ : res.down.l++; }
      else res.expired++;
    }
    res.hit = res.calls ? res.wins / res.calls * 100 : 0;
    res.avgR = res.calls ? res.rSum / res.calls : 0;
    anCache['bt:' + key] = res;
    return res;
  }

  function scoreCardHTML(a) {
    var st = ledgerStats();
    var html = '<div class="card score"><div class="row between"><b>' + I('ledger') + ' التطبيق بيقيّم نفسه</b>' +
      '<span class="badge">' + arDigits(st.total) + ' إشارة</span></div>';
    html += '<div class="mini muted" style="margin:6px 0 8px">كل قراءة بيسجلها التطبيق بتتقيّم لوحدها بعد كده: هل السعر وصل الهدف قبل الإلغاء؟ الأرقام دي مش من عندنا — دي سجل التطبيق على نفسه.</div>';
    if (st.done) {
      html += '<div class="grid3">' +
        metric('نسبة الإصابة', arDigits(st.hit.toFixed(0)) + '٪', arDigits(st.wins) + ' صح / ' + arDigits(st.losses) + ' غلط') +
        metric('متوسط R', (st.avgR >= 0 ? '+' : '') + n(st.avgR, 2), 'لكل إشارة محسومة') +
        metric('مفتوحة', arDigits(st.open), 'بتتحسب لما السعر يتحرك') +
        '</div>';
    } else {
      html += '<div class="mini muted">لسه مفيش إشارة محسومة' + (st.open ? ' (' + arDigits(st.open) + ' مفتوحة)' : '') + '. كل ما تستخدم التطبيق على بيانات بتتحدث، السجل بيكبر لوحده.</div>';
    }
    var bt = state.lastBT && state.lastBT.sym === state.sym && state.lastBT.tf === state.tf ? state.lastBT : null;
    html += '<button class="btn sm ghost block" style="margin-top:8px" data-act="bt-run">اختبر نفس القواعد على آخر ٢٠٠ شمعة</button>';
    if (bt) {
      html += '<div class="btres"><div class="row between"><b>نتيجة الاختبار التاريخي</b><span class="tiny muted">' + fmtTsShort(bt.from) + ' → ' + fmtTsShort(bt.to) + '</span></div>' +
        '<div class="grid2" style="margin-top:6px">' +
        metric('إشارات', arDigits(bt.calls), 'على إطار ' + tfAr(bt.tf)) +
        metric('نسبة الإصابة', arDigits(bt.hit.toFixed(0)) + '٪', arDigits(bt.wins) + ' صح / ' + arDigits(bt.losses) + ' غلط') +
        metric('متوسط R', (bt.avgR >= 0 ? '+' : '') + n(bt.avgR, 2), 'لكل إشارة') +
        metric('انتهت بالمدة', arDigits(bt.expired), 'من غير هدف ولا وقف') +
        '</div>' +
        '<div class="tiny muted" style="margin-top:6px">الاختبار ده على بيانات ' + srcLabel(bt.src || a.src) + ' بس، ومش بيحسب عمولة ولا فرق سعر. مش وعد بأي نتيجة جاية.' +
        ((bt.src || a.src) === 'demo' ? '<br><b>النتيجة دي على البيانات التجريبية مش معناها حاجة</b> — البيانات مولّدة عشوائية، فمفيش فيها أي نمط حقيقي يستغله التحليل. القيمة الحقيقية للاختبار تظهر لما تحمّل أسعار حقيقية.' : '') + '</div>' +
        '</div>';
    }
    html += '</div>';
    return html;
  }

  /* ---------- البيانات ---------- */
  function viewData() {
    var s = sym(state.sym);
    var html = '<div class="card"><h2>' + I('download') + ' مصدر الأسعار</h2>' +
      '<div class="mini muted" style="margin-bottom:10px">مفيش مصدر مجاني لحظي لكل أسواق العالم — البورصات بتبيع بياناتها. اللي متاح هنا بالظبط:</div>' +
      '<div class="list-row"><span class="k">الأسهم المصرية والعالمية والمؤشرات والسلع والعملات</span><span class="v">' +
        (F && F.updatedAt() ? 'Yahoo Finance · ' + ago(F.updatedAt()) : 'Yahoo Finance (لسه)') + '</span></div>' +
      '<div class="list-row"><span class="k">كريبتو (BTC، ETH، SOL، BNB، XRP)</span><span class="v">نفس المصدر + Coinbase اختياري</span></div>' +
      '<div class="list-row"><span class="k">أسهم مش عند المصدر</span><span class="v">' + (F ? Object.keys(F.state.miss).length : 0) + ' رمز — إدخال يدوي</span></div>' +
      '<div class="mini muted" style="margin:8px 0 4px">' + feedStatusText() + '</div>' +
      '<button class="btn sm primary block" data-act="feed-refresh">تحديث كل الأسعار دلوقتي</button>' +
      '<div class="divider"></div>' +
      '<label class="row between" style="cursor:pointer"><span>تشغيل مصدر الكريبتو المباشر</span>' +
      '<input type="checkbox" id="liveChk" style="width:auto"' + (state.live ? ' checked' : '') + '></label>' +
      '<div class="mini muted" style="margin:6px 0 10px">المصدر: Coinbase Exchange API العامة (بدون مفتاح، بدون حساب). بيانات متأخرة دقايق، مش لحظية. التطبيق بيطلبها من جهازك بس.</div>' +
      (s.live
        ? '<button class="btn sm primary block" data-act="live-refresh">تحديث ' + esc(s.id) + ' من المصدر المباشر</button>'
        : '<div class="mini muted">الرمز المختار (' + esc(s.id) + ') مش كريبتو — مفيش له مصدر مجاني بدون مفتاح. اختار BTCUSD أو ETHUSD من قايمة الرموز عشان تجيب بيانات مباشرة.</div>') +
      '<div class="mini" id="liveNote" style="margin-top:8px;min-height:14px"></div>' +
      '</div>';

    html += '<div class="card"><h2>' + I('pen') + ' إدخال سعر يدوي</h2>' +
      '<div class="mini muted" style="margin-bottom:8px">اكتب شمعة واحدة (افتتاح/أعلى/أدنى/إغلاق) وهتتضاف لسلسلة الرمز على الإطار اللي تختاره. لو أول شمعة بتدخلها، اكتب تاريخ قديم شوية وكرر.</div>' +
      '<div class="row" style="gap:8px">' +
      '<label class="field grow"><span>الرمز</span><select id="mnSym">' + D.SYMBOLS.map(function (x) {
        return '<option value="' + x.id + '"' + (x.id === state.sym ? ' selected' : '') + '>' + esc(x.id) + '</option>';
      }).join('') + '</select></label>' +
      '<label class="field grow"><span>الإطار</span><select id="mnTf">' + D.TFS.map(function (t) {
        return '<option value="' + t.k + '"' + (t.k === state.tf ? ' selected' : '') + '>' + t.ar + '</option>';
      }).join('') + '</select></label></div>' +
      '<label class="field"><span>وقت الشمعة</span><input id="mnT" type="datetime-local"></label>' +
      '<div class="row" style="gap:8px">' +
      '<label class="field grow"><span>افتتاح</span><input id="mnO" type="number" inputmode="decimal"></label>' +
      '<label class="field grow"><span>أعلى</span><input id="mnH" type="number" inputmode="decimal"></label></div>' +
      '<div class="row" style="gap:8px">' +
      '<label class="field grow"><span>أدنى</span><input id="mnL" type="number" inputmode="decimal"></label>' +
      '<label class="field grow"><span>إغلاق</span><input id="mnC" type="number" inputmode="decimal"></label></div>' +
      '<label class="field"><span>الحجم (اختياري)</span><input id="mnV" type="number" inputmode="decimal"></label>' +
      '<button class="btn sm primary block" data-act="mn-save">أضف الشمعة</button>' +
      '<div class="mini" id="mnNote" style="margin-top:8px;min-height:14px"></div>' +
      '</div>';

    html += '<div class="card"><h2>' + I('download') + ' استيراد CSV</h2>' +
      '<div class="mini muted" style="margin-bottom:8px">سطر لكل شمعة: <b>التاريخ,افتتاح,أعلى,أدنى,إغلاق,حجم</b>. التاريخ يقبل <b>2026-12-18</b> أو <b>2026-12-18 14:30</b>. لو فيه سطر عنوان (date,open…) هيتشال لوحده. الاستيراد بيستبدل سلسلة الرمز على الإطار المختار.</div>' +
      '<label class="field"><span>الرمز والإطار</span><select id="csvSym">' + D.SYMBOLS.map(function (x) {
        return '<option value="' + x.id + '"' + (x.id === state.sym ? ' selected' : '') + '>' + esc(x.id) + '</option>';
      }).join('') + '</select></label>' +
      '<label class="field"><span>الإطار</span><select id="csvTf">' + D.TFS.map(function (t) {
        return '<option value="' + t.k + '"' + (t.k === state.tf ? ' selected' : '') + '>' + t.ar + '</option>';
      }).join('') + '</select></label>' +
      '<textarea id="csvBox" rows="5" placeholder="2026-12-01,195.4,197.2,194.8,196.5,1200000"></textarea>' +
      '<button class="btn sm primary block" style="margin-top:8px" data-act="csv-import">استورد</button>' +
      '<div class="mini" id="csvNote" style="margin-top:8px;min-height:14px"></div>' +
      '</div>';

    var customs = Object.keys(state.custom || {});
    html += '<div class="card"><h2>بياناتك</h2>' +
      '<div class="list-row"><span class="k">سلاسل مستوردة أو مدخلة</span><span class="v">' + arDigits(customs.length) + '</span></div>' +
      '<div class="list-row"><span class="k">إشارات مسجلة</span><span class="v">' + arDigits((state.ledger || []).length) + '</span></div>' +
      '<div class="list-row"><span class="k">صفقات في اليومية</span><span class="v">' + arDigits((state.journal || []).length) + '</span></div>' +
      '<div class="row" style="gap:8px;margin-top:10px">' +
      '<button class="btn sm ghost grow" data-act="export">تنزيل نسخة</button>' +
      '<button class="btn sm danger grow" data-act="reset">مسح بياناتي</button></div>' +
      '<div class="tiny muted" style="margin-top:8px">كل حاجة محفوظة على الموبايل. مفيش سيرفر ولا حساب، ومفيش حاجة بتطلع من الجهاز غير طلب الكريبتو لو شغّلته.</div>' +
      '</div>';
    html += CREDIT;
    return html;
  }

  /* ---------- شيتات ---------- */
  function openSheet(html) {
    var back = document.getElementById('sheetBack');
    document.getElementById('sheet').innerHTML = html;
    back.classList.add('open');
  }
  function closeSheet() { document.getElementById('sheetBack').classList.remove('open'); }

  function aboutSheet() {
    return '<h3>عن التطبيق</h3>' +
      '<div class="mini" style="line-height:1.8">' +
      '<b>شارت</b> — تحليل فني للأسواق على الموبايل. كل المؤشرات والحسابات بتشتغل على الجهاز من غير إنترنت، ومن غير حساب.<br><br>' +
      '<b>الأسعار:</b> بيانات تجريبية مولّدة، أو أسعار بتدخلها/تستوردها، أو كريبتو مباشر من Coinbase العامة. مفيش مصدر مجاني لحظي لكل أسواق العالم.<br><br>' +
      '<b>التحليل:</b> قواعد ثابتة ومكتوبة بأرقام، وكل عامل بياخد وزن معروف. مفيش هنا ذكاء اصطناعي بيتنبأ، ومفيش نسبة نجاح مضمونة. التطبيق بيسجل إشاراته وبيقيّم نفسه عشان تشوف أداءه بنفسك.<br><br>' +
      '<b>مصادر القواعد:</b> جلسات EGX من البورصة المصرية ودليل تداول EFG Hermes (الأحد–الخميس ١٠:٠٠–١٤:١٥، حد ±٢٠٪، tick ٠٫٠١ جنيه).<br><br>' +
      'البيانات والصفقات محفوظة على الموبايل بس. مسح بيانات المتصفح بيمسحها.' +
      '</div>' + creditHTML();
  }

  function searchSheet() {
    var list = '';
    D.MARKETS.forEach(function (m) {
      var items = D.SYMBOLS.filter(function (s) { return s.mkt === m.id; });
      if (!items.length) return;
      list += '<div class="tiny muted" style="margin:10px 0 4px">' + m.ar + '</div>';
      items.forEach(function (s) {
        list += '<button class="pickrow" data-act="sym-pick" data-id="' + s.id + '"><b>' + esc(s.id) + '</b><span class="mini muted">' + esc(s.ar) + '</span></button>';
      });
    });
    return '<h3>كل الأسواق (' + arDigits(D.SYMBOLS.length) + ')</h3>' +
      '<input id="symQ" placeholder="دور بالرمز أو الاسم…" oninput="(function(v){document.querySelectorAll(\'.pickrow\').forEach(function(b){b.style.display=b.textContent.toLowerCase().indexOf(v.toLowerCase())<0?\'none\':\'\'})})(this.value)">' +
      '<div style="max-height:56vh;overflow:auto;margin-top:8px">' + list + '</div>';
  }

  function journalForm() {
    return '<h3>صفقة جديدة</h3>' +
      '<div class="row" style="gap:8px">' +
      '<label class="field grow"><span>الرمز</span><select id="jSym">' + D.SYMBOLS.map(function (x) {
        return '<option value="' + x.id + '"' + (x.id === state.sym ? ' selected' : '') + '>' + esc(x.id) + '</option>';
      }).join('') + '</select></label>' +
      '<label class="field grow"><span>الاتجاه</span><select id="jDir"><option value="long">شرا</option><option value="short">بيع</option></select></label>' +
      '</div>' +
      '<div class="row" style="gap:8px">' +
      '<label class="field grow"><span>دخول فعلي</span><input id="jEntry" type="number" inputmode="decimal"></label>' +
      '<label class="field grow"><span>الكمية</span><input id="jSize" type="number" inputmode="decimal"></label>' +
      '</div>' +
      '<div class="row" style="gap:8px">' +
      '<label class="field grow"><span>الوقف (خطة)</span><input id="jStop" type="number" inputmode="decimal"></label>' +
      '<label class="field grow"><span>الهدف (خطة)</span><input id="jTarget" type="number" inputmode="decimal"></label>' +
      '</div>' +
      '<label class="field"><span>الإعداد اللي دخلت عليه</span><select id="jSetup">' +
      ['ارتداد من دعم', 'كسر مقاومة', 'مع الاتجاه', 'ارتداد فيبوناتشي', 'اختراق نطاق', 'منطقة قيمة', 'غير كده'].map(function (x) { return '<option>' + x + '</option>'; }).join('') +
      '</select></label>' +
      '<label class="field"><span>ليه دخلت؟ (بكلامك)</span><textarea id="jReason" rows="2" placeholder="مثال: ارتد من EMA20 فوق دعم ٧٨ مع حجم أعلى من المتوسط"></textarea></label>' +
      '<label class="field"><span>عمولة الدخول</span><input id="jFee" type="number" inputmode="decimal" value="0"></label>' +
      '<div class="mini" id="jErr" style="min-height:14px;margin-bottom:6px"></div>' +
      '<button class="btn primary block" data-act="j-save">سجّل الصفقة</button>' +
      '<button class="btn ghost block" style="margin-top:8px" data-act="close-sheet">إلغاء</button>';
  }

  function closeForm(id) {
    var t = (state.journal || []).filter(function (x) { return x.id === id; })[0];
    if (!t) return '<h3>مش لاقي الصفقة</h3>';
    var s = sym(t.sym);
    return '<h3>إغلاق ' + esc(s.id) + ' · ' + (t.dir === 'short' ? 'بيع' : 'شرا') + '</h3>' +
      '<div class="mini muted" style="margin-bottom:8px">دخول ' + n(t.entryPrice, s.dp) + ' · وقف ' + n(t.plannedStop, s.dp) + ' · هدف ' + n(t.plannedTarget, s.dp) + '</div>' +
      '<label class="field"><span>سعر الخروج</span><input id="jcExit" type="number" inputmode="decimal" value="' + n(t.entryPrice, s.dp).replace(/,/g, '') + '"></label>' +
      '<label class="field"><span>عمولة الخروج</span><input id="jcFee" type="number" inputmode="decimal" value="0"></label>' +
      '<label class="field"><span>التزمت بالخطة؟</span><select id="jcPlan"><option value="1">أيوه — خرجت عند الوقف أو الهدف</option><option value="0">لأ — خرجت قبل أو عدّلت</option></select></label>' +
      '<label class="field"><span>ملاحظة (إيه اللي حصل؟)</span><textarea id="jcNote" rows="2"></textarea></label>' +
      '<button class="btn primary block" data-act="j-close-save" data-id="' + id + '">اقفل الصفقة</button>' +
      '<button class="btn ghost block" style="margin-top:8px" data-act="close-sheet">إلغاء</button>';
  }

  /* ---------- أفعال ---------- */
  function note(id, msg, ok) {
    var el = document.getElementById(id);
    if (el) { el.textContent = msg; el.className = 'mini ' + (ok ? 'ok' : 'warn'); }
  }

  function pickSymbol(id) {
    state.sym = id; chartEnd = null; crosshair = null; state.q = '';
    state.recent = [id].concat((state.recent || []).filter(function (x) { return x !== id; })).slice(0, 10);
    save(); render(); ensureBars(id);
  }

  function refreshLive() {
    var s = sym(state.sym);
    if (!s.live) { note('liveNote', 'الرمز ده مفيش له مصدر مباشر مجاني — الكريبتو بس اللي متاح بدون مفتاح.', false); return; }
    var tf = state.tf;
    var gran = { '5m': 300, '15m': 900, '1h': 3600, '4h': 21600, '1d': 86400, '1w': 86400, '1M': 86400 }[tf];
    note('liveNote', 'بيجيب من Coinbase…', true);
    fetch('https://api.exchange.coinbase.com/products/' + s.live + '/candles?granularity=' + gran, { mode: 'cors' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (rows) {
        var bars = rows.map(function (row) {
          return { t: row[0] * 1000, o: +row[3], h: +row[2], l: +row[1], c: +row[4], v: +row[5] };
        }).sort(function (a, b) { return a.t - b.t; });
        if (bars.length < 30) throw new Error('رجعت شموع قليلة');
        if (tf === '1w') bars = D.aggregate(bars, 5, 'week');
        if (tf === '1M') bars = D.aggregate(bars, 21, 'month');
        state.custom = state.custom || {};
        state.custom[s.id + '|' + tf] = { bars: bars, src: 'live', at: Date.now(), barT: bars[bars.length - 1].t };
        save(); clearCache(); render();
      })
      .catch(function (e) {
        note('liveNote', 'المصدر مش راضي يرد (' + (e && e.message ? e.message : 'خطأ') + '). ممكن الشبكة أو إن الخدمة مش متاحة من مكانك — باقي التطبيق شغال عادي ببياناتك.', false);
      });
  }

  function manualSave() {
    var symId = (document.getElementById('mnSym') || {}).value;
    var tf = (document.getElementById('mnTf') || {}).value;
    var tRaw = (document.getElementById('mnT') || {}).value;
    var o = Number((document.getElementById('mnO') || {}).value || 0);
    var h = Number((document.getElementById('mnH') || {}).value || 0);
    var l = Number((document.getElementById('mnL') || {}).value || 0);
    var c = Number((document.getElementById('mnC') || {}).value || 0);
    var v = Number((document.getElementById('mnV') || {}).value || 0);
    if (!symId || !tf || !tRaw || !(c > 0)) { note('mnNote', 'اكتب الوقت والإغلاق على الأقل.', false); return; }
    var t = new Date(tRaw).getTime();
    if (isNaN(t)) { note('mnNote', 'صيغة الوقت مش مفهومة.', false); return; }
    if (!(h >= Math.max(o, c)) || !(l <= Math.min(o, c)) || !(l > 0)) { note('mnNote', 'أعلى سعر لازم يكون ≥ الافتتاح والإغلاق، وأدنى سعر ≤ الاتنين.', false); return; }
    var key = symId + '|' + tf;
    var entry = state.custom[key];
    var bars = entry && entry.bars ? entry.bars.slice() : [];
    var existing = bars.filter(function (b) { return b.t === t; })[0];
    if (existing) { existing.o = o; existing.h = h; existing.l = l; existing.c = c; existing.v = v; }
    else bars.push({ t: t, o: o, h: h, l: l, c: c, v: v });
    bars.sort(function (a, b) { return a.t - b.t; });
    state.custom[key] = { bars: bars, src: 'manual', at: Date.now(), barT: bars[bars.length - 1].t };
    save(); clearCache(); render();
    note('mnNote', 'اتضافت. السلسلة دلوقتي ' + arDigits(bars.length) + ' شمعة' + (bars.length < 40 ? ' — التحليل محتاج ٤٠ على الأقل، استورد تاريخ من CSV.' : '.'), bars.length >= 40);
  }

  function csvImport() {
    var symId = (document.getElementById('csvSym') || {}).value;
    var tf = (document.getElementById('csvTf') || {}).value;
    var txt = (document.getElementById('csvBox') || {}).value || '';
    var lines = txt.split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean);
    var bars = [], bad = 0;
    lines.forEach(function (ln, i) {
      if (i === 0 && /date|open|افتتاح/i.test(ln) && !/\d{4}/.test(ln.split(',')[0])) return;
      var p = ln.split(/[,;\t]/).map(function (x) { return x.trim(); });
      if (p.length < 5) { bad++; return; }
      var t = new Date(p[0].replace(' ', 'T')).getTime();
      if (isNaN(t)) t = Number(p[0]);
      var o = +p[1], h = +p[2], l = +p[3], c = +p[4], v = p[5] ? +p[5] : 0;
      if (!(t > 0) || !(c > 0) || !isFinite(o) || !isFinite(h) || !isFinite(l)) { bad++; return; }
      bars.push({ t: t, o: o, h: Math.max(h, o, c), l: Math.min(l, o, c), c: c, v: v });
    });
    if (bars.length < 5) { note('csvNote', 'مفيش صفوف صالحة كفاية (' + arDigits(bars.length) + ' سطر). شوف الصيغة.', false); return; }
    bars.sort(function (a, b) { return a.t - b.t; });
    state.custom[symId + '|' + tf] = { bars: bars, src: 'csv', at: Date.now(), barT: bars[bars.length - 1].t };
    save(); clearCache(); render();
    note('csvNote', 'اتستورد ' + arDigits(bars.length) + ' شمعة لـ' + symId + ' على ' + tfAr(tf) + (bad ? ' · ' + arDigits(bad) + ' سطر اتجاهل' : '') + '.', true);
  }

  function exportData() {
    var blob = new Blob([JSON.stringify({ custom: state.custom, journal: state.journal, ledger: state.ledger, risk: state.risk }, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'chart-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
  }

  function saveJournal() {
    var symId = (document.getElementById('jSym') || {}).value;
    var dir = (document.getElementById('jDir') || {}).value || 'long';
    var entry = Number((document.getElementById('jEntry') || {}).value || 0);
    var size = Number((document.getElementById('jSize') || {}).value || 0);
    var stop = Number((document.getElementById('jStop') || {}).value || 0);
    var target = Number((document.getElementById('jTarget') || {}).value || 0);
    var fee = Number((document.getElementById('jFee') || {}).value || 0);
    var setup = (document.getElementById('jSetup') || {}).value || '';
    var reason = (document.getElementById('jReason') || {}).value || '';
    var err = '';
    if (!(entry > 0) || !(size > 0) || !(stop > 0)) err = 'اكتب الدخول والكمية والوقف.';
    else if (dir === 'long' && !(stop < entry)) err = 'في صفقة شرا الوقف لازم يكون تحت الدخول.';
    else if (dir === 'long' && target && !(target > entry)) err = 'في صفقة شرا الهدف لازم يكون فوق الدخول.';
    else if (dir === 'short' && !(stop > entry)) err = 'في صفقة بيع الوقف لازم يكون فوق الدخول.';
    else if (dir === 'short' && target && !(target < entry)) err = 'في صفقة بيع الهدف لازم يكون تحت الدخول.';
    if (err) {
      var box = document.getElementById('jErr');
      if (box) { box.textContent = err; box.className = 'mini warn'; }
      return;
    }
    state.journal = state.journal || [];
    state.journal.push({
      id: 't' + Date.now().toString(36), sym: symId, dir: dir, size: size,
      entryPrice: entry, plannedStop: stop, plannedTarget: target || null,
      feeIn: fee, feeOut: 0, setup: setup, reason: reason,
      entryAt: Date.now(), status: 'open'
    });
    save(); closeSheet(); render();
  }

  function closeTrade(id) {
    var t = (state.journal || []).filter(function (x) { return x.id === id; })[0];
    if (!t) return;
    var exit = Number((document.getElementById('jcExit') || {}).value || 0);
    var fee = Number((document.getElementById('jcFee') || {}).value || 0);
    var plan = (document.getElementById('jcPlan') || {}).value === '1';
    var noteTxt = (document.getElementById('jcNote') || {}).value || '';
    if (!(exit > 0)) return;
    t.exitPrice = exit; t.feeOut = fee; t.followedPlan = plan; t.note = noteTxt;
    t.exitAt = Date.now(); t.status = 'closed';
    save(); closeSheet(); render();
  }

  /* ---------- الرسم والتنقل ---------- */
  function viewHTML() {
    if (state.view === 'decide') return viewDecide();
    if (state.view === 'chart') return viewChart();
    if (state.view === 'screener') return viewScreener();
    if (state.view === 'watch') return viewWatch();
    if (state.view === 'risk') return viewRisk();
    if (state.view === 'journal') return viewJournal();
    if (state.view === 'data') return viewData();
    return viewAnalyze();
  }

  function render() {
    var seg = document.getElementById('seg');
    Array.prototype.forEach.call(seg.querySelectorAll('button'), function (b) {
      b.classList.toggle('on', b.dataset.view === state.view);
    });
    var el = document.getElementById('view');
    el.innerHTML = viewHTML();
    el.scrollTop = 0;
    if (state.view === 'chart') setTimeout(drawChart, 0);
    if (state.view === 'risk') setTimeout(riskCalc, 0);

    var s = sym(state.sym);
    var src = getSeries(state.sym, state.tf).src;
    document.getElementById('hSub').textContent = s.ar + ' · ' + mktName(s.mkt) + ' · ' + tfAr(state.tf) + ' · ' + srcLabel(src);

    if (state.view === 'analyze') {
      var a = analyze(state.sym, state.tf);
      recordCall(state.sym, state.tf, a);
      gradeLedger();
    }
  }

  /* ---------- الأحداث ---------- */
  document.getElementById('seg').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-view]');
    if (!b) return;
    state.view = b.dataset.view; save();
    try { history.replaceState(null, '', '#' + state.view); } catch (err) {}
    if (state.view === 'analyze') chartEnd = null;
    render();
  });

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var act = el.dataset.act;
    if (act === 'about') { openSheet(aboutSheet()); return; }
    if (act === 'close-sheet') { closeSheet(); return; }
    if (act === 'pick') { pickSymbol(el.dataset.id); return; }
    if (act === 'sr-pick') { pickSymbol(el.dataset.id); return; }
    if (act === 'go-data') {
      state.view = 'data';
      try { history.replaceState(null, '', '#data'); } catch (err) {}
      save(); render();
      setTimeout(function () {
        var sel = el.dataset.k === 'csv' ? document.getElementById('csvSym') : document.getElementById('mnSym');
        if (sel) { sel.value = state.sym; }
      }, 60);
      return;
    }
    if (act === 'open') { state.sym = el.dataset.id; state.view = 'analyze'; chartEnd = null; save(); render(); ensureBars(state.sym); return; }
    if (act === 'sym-pick') { pickSymbol(el.dataset.id); closeSheet(); return; }
    if (act === 'tf') { state.tf = el.dataset.tf; chartEnd = null; save(); render(); return; }
    if (act === 'search') { openSheet(searchSheet()); return; }
    if (act === 'scr-mkt') { screenerMarket = el.dataset.k; render(); return; }
    if (act === 'ind') { state.ind[el.dataset.k] = !state.ind[el.dataset.k]; save(); render(); return; }
    if (act === 'conf-wait') { state.conf.waitClose = !state.conf.waitClose; save(); render(); return; }
    if (act === 'sub') { state.sub = el.dataset.k; save(); render(); return; }
    if (act === 'zoom') {
      state.zoom = Math.max(30, Math.min(300, state.zoom + (el.dataset.d === '1' ? 30 : -30)));
      save(); drawChart(); return;
    }
    if (act === 'zoomreset') { chartEnd = null; state.zoom = 120; crosshair = null; save(); drawChart(); return; }
    if (act === 'unwatch') {
      state.watch = state.watch.filter(function (x) { return x !== el.dataset.id; });
      save(); render(); return;
    }
    if (act === 'rk-fill') {
      var a = analyze(state.sym, state.tf);
      if (a.ok) {
        document.getElementById('rkEntry').value = n(a.entry.mid, sym(state.sym).dp).replace(/,/g, '');
        document.getElementById('rkStop').value = n(a.invalidation, sym(state.sym).dp).replace(/,/g, '');
        document.getElementById('rkTarget').value = n(a.exit.t1, sym(state.sym).dp).replace(/,/g, '');
        riskCalc();
      }
      return;
    }
    if (act === 'bt-run') {
      var bt = backtest(state.sym, state.tf, 200);
      if (bt.ok) { bt.sym = state.sym; bt.tf = state.tf; bt.src = getSeries(state.sym, state.tf).src; state.lastBT = bt; save(); }
      render(); return;
    }
    if (act === 'j-new') { openSheet(journalForm()); return; }
    if (act === 'j-save') { saveJournal(); return; }
    if (act === 'j-open') { openSheet(closeForm(el.dataset.id)); return; }
    if (act === 'j-close-save') { closeTrade(el.dataset.id); return; }
    if (act === 'live-refresh') { refreshLive(); return; }
    if (act === 'feed-refresh') {
      if (!F) return;
      clearCache();
      render();
      F.loadQuotes(true).then(function () { clearCache(); render(); return ensureBars(state.sym); }).then(function () { render(); });
      return;
    }
    if (act === 'mn-save') { manualSave(); return; }
    if (act === 'csv-import') { csvImport(); return; }
    if (act === 'export') { exportData(); return; }
    if (act === 'reset') {
      if (!confirm('هيمسح كل بياناتك: الأسعار اللي دخلتها، سجل الإشارات، واليومية. متأكد؟')) return;
      state.custom = {}; state.ledger = []; state.journal = []; state.lastBT = null;
      save(); clearCache(); render(); return;
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.target && e.target.id === 'symQ' && e.key === 'Enter') {
      var first = document.querySelector('.srow');
      if (first) { e.preventDefault(); pickSymbol(first.dataset.id); }
    }
  });
  document.addEventListener('input', function (e) {
    if (e.target && e.target.id === 'symQ') {
      state.q = e.target.value;
      var box = document.getElementById('sres');
      if (box) box.innerHTML = searchResultsHTML(state.q);
      var rc = document.getElementById('recChips');
      if (rc) rc.style.display = (state.q || '').trim() ? 'none' : '';
      return;
    }
    if (e.target && /^rk(Bal|Pct|Entry|Stop|Target)$/.test(e.target.id)) {
      state.risk.balance = Number((document.getElementById('rkBal') || {}).value || 0);
      state.risk.riskPct = Number((document.getElementById('rkPct') || {}).value || 0);
      save(); riskCalc();
    }
    if (e.target && e.target.id === 'liveChk') { state.live = e.target.checked; save(); }
  });
  document.addEventListener('change', function (e) {
    if (e.target && e.target.id === 'liveChk') { state.live = e.target.checked; save(); }
    if (e.target && e.target.id === 'rkCur') { state.risk.cur = e.target.value; save(); riskCalc(); }
  });

  document.getElementById('sheetBack').addEventListener('click', function (e) {
    if (e.target.id === 'sheetBack') closeSheet();
  });

  /* ---------- بداية ---------- */
  if (!state.journal) state.journal = [];
  if (!state.ledger) state.ledger = [];
  var hashView = (location.hash || '').replace('#', '').split('?')[0];
  if (hashView) {
    for (var vi = 0; vi < VIEWS.length; vi++) if (VIEWS[vi].k === hashView) state.view = hashView;
  }
  render();
  gradeLedger();
  render();
  bootFeed();
})();
