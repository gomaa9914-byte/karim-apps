/* قائمة الأسواق والأدوات + مولّد بيانات تجريبية.
   البيانات التجريبية بتتولّد بنفس الشكل كل مرة (seed ثابت لكل رمز) عشان الأرقام
   متتغيرش كل ما تفتح التطبيق. مش أسعار حقيقية ومكتوب عليها كده في كل شاشة. */
(function (root) {
  'use strict';

  // آخر شمعة في البيانات التجريبية: الجمعة 18 ديسمبر 2026، 21:00 UTC
  var ASOF = Date.UTC(2026, 11, 18, 21, 0, 0);

  var MARKETS = [
    { id: 'egx', ar: 'البورصة المصرية' },
    { id: 'us', ar: 'أمريكا' },
    { id: 'eu', ar: 'أوروبا' },
    { id: 'asia', ar: 'آسيا' },
    { id: 'gulf', ar: 'الخليج' },
    { id: 'index', ar: 'مؤشرات' },
    { id: 'fx', ar: 'عملات' },
    { id: 'cmdty', ar: 'سلع' },
    { id: 'crypto', ar: 'كريبتو' }
  ];

  /* الرموز: base سعر بداية تجريبي، vol تقلب سنوي %، trend ميل عام (-1..1)،
     dp عدد الخانات العشرية، cur العملة، sess جلسة التداول بالساعات UTC. */
  var SYMBOLS = [
    // البورصة المصرية
    { id: 'COMI', ar: 'البنك التجاري الدولي', en: 'Commercial International Bank', mkt: 'egx', type: 'stock', cur: 'EGP', dp: 2, base: 78.5, vol: 26, trend: 0.35, sess: [8, 12.5] },
    { id: 'HRHO', ar: 'المجموعة المالية هيرميس', en: 'EFG Hermes', mkt: 'egx', type: 'stock', cur: 'EGP', dp: 2, base: 22.4, vol: 34, trend: 0.2, sess: [8, 12.5] },
    { id: 'ETEL', ar: 'المصرية للاتصالات', en: 'Telecom Egypt', mkt: 'egx', type: 'stock', cur: 'EGP', dp: 2, base: 38.2, vol: 24, trend: -0.15, sess: [8, 12.5] },
    { id: 'SWDY', ar: 'السويدي إليكتريك', en: 'Elsewedy Electric', mkt: 'egx', type: 'stock', cur: 'EGP', dp: 2, base: 62.0, vol: 30, trend: 0.5, sess: [8, 12.5] },
    { id: 'TMGH', ar: 'طلعت مصطفى', en: 'Talaat Moustafa', mkt: 'egx', type: 'stock', cur: 'EGP', dp: 2, base: 45.6, vol: 32, trend: 0.1, sess: [8, 12.5] },
    { id: 'EGX30', ar: 'مؤشر EGX30', en: 'EGX 30 Index', mkt: 'egx', type: 'index', cur: 'EGP', dp: 0, base: 31200, vol: 18, trend: 0.3, sess: [8, 12.5] },

    // أمريكا
    { id: 'AAPL', ar: 'أبل', en: 'Apple Inc.', mkt: 'us', type: 'stock', cur: 'USD', dp: 2, base: 195.4, vol: 26, trend: 0.15, sess: [14.5, 21] },
    { id: 'MSFT', ar: 'مايكروسوفت', en: 'Microsoft Corp.', mkt: 'us', type: 'stock', cur: 'USD', dp: 2, base: 432.8, vol: 24, trend: 0.3, sess: [14.5, 21] },
    { id: 'NVDA', ar: 'إنفيديا', en: 'NVIDIA Corp.', mkt: 'us', type: 'stock', cur: 'USD', dp: 2, base: 136.2, vol: 48, trend: 0.6, sess: [14.5, 21] },
    { id: 'TSLA', ar: 'تسلا', en: 'Tesla Inc.', mkt: 'us', type: 'stock', cur: 'USD', dp: 2, base: 248.7, vol: 55, trend: -0.2, sess: [14.5, 21] },
    { id: 'AMZN', ar: 'أمازون', en: 'Amazon.com', mkt: 'us', type: 'stock', cur: 'USD', dp: 2, base: 205.3, vol: 30, trend: 0.25, sess: [14.5, 21] },
    { id: 'GOOGL', ar: 'جوجل', en: 'Alphabet Inc.', mkt: 'us', type: 'stock', cur: 'USD', dp: 2, base: 186.9, vol: 27, trend: 0.1, sess: [14.5, 21] },
    { id: 'META', ar: 'ميتا', en: 'Meta Platforms', mkt: 'us', type: 'stock', cur: 'USD', dp: 2, base: 588.4, vol: 32, trend: 0.35, sess: [14.5, 21] },
    { id: 'SPY', ar: 'SPY صندوق S&P500', en: 'SPDR S&P 500 ETF', mkt: 'us', type: 'etf', cur: 'USD', dp: 2, base: 562.1, vol: 15, trend: 0.2, sess: [14.5, 21] },
    { id: 'QQQ', ar: 'QQQ صندوق ناسداك', en: 'Invesco QQQ Trust', mkt: 'us', type: 'etf', cur: 'USD', dp: 2, base: 481.6, vol: 19, trend: 0.25, sess: [14.5, 21] },

    // مؤشرات عالمية
    { id: 'SPX', ar: 'S&P 500', en: 'S&P 500 Index', mkt: 'index', type: 'index', cur: 'USD', dp: 1, base: 5712, vol: 14, trend: 0.22, sess: [14.5, 21] },
    { id: 'NDX', ar: 'ناسداك 100', en: 'Nasdaq 100', mkt: 'index', type: 'index', cur: 'USD', dp: 1, base: 20140, vol: 18, trend: 0.28, sess: [14.5, 21] },
    { id: 'DJI', ar: 'داو جونز', en: 'Dow Jones Industrial', mkt: 'index', type: 'index', cur: 'USD', dp: 1, base: 42180, vol: 12, trend: 0.12, sess: [14.5, 21] },
    { id: 'DAX', ar: 'داكس الألماني', en: 'DAX 40', mkt: 'eu', type: 'index', cur: 'EUR', dp: 1, base: 18460, vol: 15, trend: 0.18, sess: [8, 16.5] },
    { id: 'FTSE', ar: 'فوتسي البريطاني', en: 'FTSE 100', mkt: 'eu', type: 'index', cur: 'GBP', dp: 1, base: 8215, vol: 13, trend: 0.05, sess: [8, 16.5] },
    { id: 'N225', ar: 'نيكاي الياباني', en: 'Nikkei 225', mkt: 'asia', type: 'index', cur: 'JPY', dp: 1, base: 39120, vol: 19, trend: -0.1, sess: [0, 6] },
    { id: 'HSI', ar: 'هانج سنج', en: 'Hang Seng', mkt: 'asia', type: 'index', cur: 'HKD', dp: 1, base: 19480, vol: 24, trend: -0.25, sess: [1.5, 8] },

    // الخليج
    { id: '2222.SR', ar: 'أرامكو', en: 'Saudi Aramco', mkt: 'gulf', type: 'stock', cur: 'SAR', dp: 2, base: 27.8, vol: 20, trend: -0.1, sess: [7, 12] },
    { id: '1120.SR', ar: 'الراجحي', en: 'Al Rajhi Bank', mkt: 'gulf', type: 'stock', cur: 'SAR', dp: 2, base: 86.4, vol: 22, trend: 0.3, sess: [7, 12] },
    { id: 'TASI', ar: 'تاسي السعودي', en: 'Tadawul All Share', mkt: 'gulf', type: 'index', cur: 'SAR', dp: 1, base: 11840, vol: 16, trend: 0.14, sess: [7, 12] },

    // عملات
    { id: 'EURUSD', ar: 'يورو/دولار', en: 'EUR/USD', mkt: 'fx', type: 'fx', cur: 'USD', dp: 4, base: 1.0865, vol: 7, trend: -0.1, sess: [0, 24] },
    { id: 'GBPUSD', ar: 'جنيه إسترليني/دولار', en: 'GBP/USD', mkt: 'fx', type: 'fx', cur: 'USD', dp: 4, base: 1.2735, vol: 8, trend: 0.05, sess: [0, 24] },
    { id: 'USDJPY', ar: 'دولار/ين', en: 'USD/JPY', mkt: 'fx', type: 'fx', cur: 'JPY', dp: 3, base: 152.35, vol: 9, trend: 0.2, sess: [0, 24] },
    { id: 'USDEGP', ar: 'دولار/جنيه مصري', en: 'USD/EGP', mkt: 'fx', type: 'fx', cur: 'EGP', dp: 3, base: 49.65, vol: 11, trend: 0.3, sess: [0, 24] },
    { id: 'USDSAR', ar: 'دولار/ريال سعودي', en: 'USD/SAR', mkt: 'fx', type: 'fx', cur: 'SAR', dp: 4, base: 3.7502, vol: 1, trend: 0, sess: [0, 24] },

    // سلع
    { id: 'XAUUSD', ar: 'الذهب', en: 'Gold Spot', mkt: 'cmdty', type: 'cmdty', cur: 'USD', dp: 2, base: 2648, vol: 15, trend: 0.28, sess: [0, 24] },
    { id: 'XAGUSD', ar: 'الفضة', en: 'Silver Spot', mkt: 'cmdty', type: 'cmdty', cur: 'USD', dp: 3, base: 30.85, vol: 24, trend: 0.15, sess: [0, 24] },
    { id: 'WTI', ar: 'خام برنت الأمريكي', en: 'WTI Crude', mkt: 'cmdty', type: 'cmdty', cur: 'USD', dp: 2, base: 71.2, vol: 32, trend: -0.2, sess: [0, 24] },
    { id: 'BRENT', ar: 'خام برنت', en: 'Brent Crude', mkt: 'cmdty', type: 'cmdty', cur: 'USD', dp: 2, base: 75.4, vol: 30, trend: -0.18, sess: [0, 24] },
    { id: 'NG', ar: 'الغاز الطبيعي', en: 'Natural Gas', mkt: 'cmdty', type: 'cmdty', cur: 'USD', dp: 3, base: 3.18, vol: 55, trend: 0.1, sess: [0, 24] },

    // كريبتو
    { id: 'BTCUSD', ar: 'بيتكوين', en: 'Bitcoin', mkt: 'crypto', type: 'crypto', cur: 'USD', dp: 1, base: 96400, vol: 52, trend: 0.4, sess: [0, 24], live: 'BTC-USD' },
    { id: 'ETHUSD', ar: 'إيثريوم', en: 'Ethereum', mkt: 'crypto', type: 'crypto', cur: 'USD', dp: 2, base: 3320, vol: 62, trend: 0.25, sess: [0, 24], live: 'ETH-USD' },
    { id: 'SOLUSD', ar: 'سولانا', en: 'Solana', mkt: 'crypto', type: 'crypto', cur: 'USD', dp: 2, base: 188.5, vol: 85, trend: 0.5, sess: [0, 24], live: 'SOL-USD' },
    { id: 'BNBUSD', ar: 'بينانس كوين', en: 'BNB', mkt: 'crypto', type: 'crypto', cur: 'USD', dp: 2, base: 642, vol: 58, trend: 0.1, sess: [0, 24], live: 'BNB-USD' },
    { id: 'XRPUSD', ar: 'ريبل', en: 'XRP', mkt: 'crypto', type: 'crypto', cur: 'USD', dp: 4, base: 2.31, vol: 90, trend: -0.15, sess: [0, 24], live: 'XRP-USD' }
  ];

  var TFS = [
    { k: '5m', ar: '٥د', min: 5, fam: 'intraday' },
    { k: '15m', ar: '١٥د', min: 15, fam: 'intraday' },
    { k: '1h', ar: 'ساعة', min: 60, fam: 'intraday' },
    { k: '4h', ar: '٤س', min: 240, fam: 'intraday' },
    { k: '1d', ar: 'يوم', min: 1440, fam: 'daily' },
    { k: '1w', ar: 'أسبوع', min: 10080, fam: 'daily' },
    { k: '1M', ar: 'شهر', min: 43200, fam: 'daily' }
  ];


  /* ---------- جلسات الأسواق ----------
     الأوقات بالساعة المحلية للسوق. offset هو فرق التوقيت عن UTC في ديسمبر ٢٠٢٦.
     مصر: شتاءً +٢ (التوقيت الصيفي المصري ٢٤ أبريل – ٢٩ أكتوبر).
     المصدر: EGX ودليل تداول EFG Hermes — الجلسة ١٠:٠٠–١٤:١٥ ثم مزاد إغلاق لحد ١٤:٣٠،
     الأحد–الخميس. العطلات الرسمية مش محسوبة هنا. */
  var SESSIONS = {
    egx: { days: [0, 1, 2, 3, 4], offset: 2, pre: [9.5, 10], cont: [10, 14.25], auction: [14.25, 14.5], tzAr: 'القاهرة', note: 'الأحد–الخميس · ١٠:٠٠–١٤:١٥' },
    gulf: { days: [0, 1, 2, 3, 4], offset: 3, cont: [10, 15], tzAr: 'الرياض', note: 'الأحد–الخميس · ١٠:٠٠–١٥:٠٠' },
    us: { days: [1, 2, 3, 4, 5], offset: -5, cont: [9.5, 16], tzAr: 'نيويورك', note: 'الاثنين–الجمعة · ٠٩:٣٠–١٦:٠٠' },
    eu: { days: [1, 2, 3, 4, 5], offset: 0, cont: [8, 16.5], tzAr: 'لندن', note: 'الاثنين–الجمعة · ٠٨:٠٠–١٦:٣٠' },
    asia: { days: [1, 2, 3, 4, 5], offset: 9, cont: [9, 15], tzAr: 'طوكيو', note: 'الاثنين–الجمعة' },
    index: { days: [1, 2, 3, 4, 5], offset: -5, cont: [9.5, 16], tzAr: 'نيويورك', note: 'حسب البورصة الأم' },
    fx: { days: [1, 2, 3, 4, 5], offset: 0, cont: [0, 24], tzAr: 'UTC', note: '٢٤ ساعة · الاثنين–الجمعة' },
    cmdty: { days: [1, 2, 3, 4, 5], offset: 0, cont: [0, 24], tzAr: 'UTC', note: '٢٤ ساعة · الاثنين–الجمعة' },
    crypto: { days: [0, 1, 2, 3, 4, 5, 6], offset: 0, cont: [0, 24], tzAr: 'UTC', note: '٢٤/٧' }
  };

  var AR_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

  function sessionInfo(mkt, nowMs) {
    var S = SESSIONS[mkt] || SESSIONS.us;
    nowMs = nowMs || Date.now();
    var off = S.offset * 3600000;
    var localNow = nowMs + off;
    var ld = new Date(localNow);
    var lday = ld.getUTCDay(), lhour = ld.getUTCHours() + ld.getUTCMinutes() / 60;

    function dayStartUTC(dayOffset) {
      var d = new Date(localNow + dayOffset * 86400000);
      return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - off;
    }
    function isTrading(dayOffset) {
      var d = new Date(localNow + dayOffset * 86400000);
      return S.days.indexOf(d.getUTCDay()) >= 0;
    }
    var open = false, phase = 'closed';
    if (S.days.indexOf(lday) >= 0) {
      if (S.pre && lhour >= S.pre[0] && lhour < S.pre[1]) { open = true; phase = 'pre'; }
      else if (lhour >= S.cont[0] && lhour < S.cont[1]) { open = true; phase = 'cont'; }
      else if (S.auction && lhour >= S.auction[0] && lhour < S.auction[1]) { open = true; phase = 'auction'; }
    }
    // الجلسة الجاية
    var nextOpen = null, nextDay = null;
    for (var k = 0; k < 8 && nextOpen === null; k++) {
      if (!isTrading(k)) continue;
      var st = dayStartUTC(k) + S.cont[0] * 3600000;
      if (st > nowMs) { nextOpen = st; nextDay = new Date(localNow + k * 86400000).getUTCDay(); }
    }
    var msToClose = null;
    if (open) {
      var closeAt = dayStartUTC(0) + ((S.auction ? S.auction[1] : S.cont[1]) % 24) * 3600000;
      if (S.cont[1] >= 24) closeAt = dayStartUTC(1);
      msToClose = closeAt - nowMs;
    }
    return {
      open: open, phase: phase, tzAr: S.tzAr, note: S.note, days: S.days,
      nextOpen: nextOpen, nextOpenDayAr: nextDay === null ? null : AR_DAYS[nextDay],
      nextOpenHourAr: nextOpen ? fmtHourAr(new Date(nextOpen + off).getUTCHours(), new Date(nextOpen + off).getUTCMinutes()) : null,
      msToClose: msToClose
    };
  }
  function fmtHourAr(h, m) {
    function two(x) { return (x < 10 ? '0' : '') + x; }
    function ar(s) { return s.replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }); }
    return ar(two(h)) + ':' + ar(two(m));
  }

  /* أقل حركة سعرية: مصر ٠٫٠١ جنيه للأسهم فوق ٢ جنيه و٠٫٠٠١ تحت كده
     (دليل تداول EFG Hermes)، وغيرها تقديري حسب السوق. */
  function tickFor(s) {
    if (s.mkt === 'egx') return s.base >= 2 ? 0.01 : 0.001;
    if (s.type === 'index') return 0.1;
    if (s.mkt === 'fx') return s.base >= 20 ? 0.001 : 0.0001;
    if (s.mkt === 'crypto') return s.base >= 1000 ? 0.1 : 0.01;
    return 0.01;
  }

  SYMBOLS.forEach(function (s) {
    s.wd = SESSIONS[s.mkt] ? SESSIONS[s.mkt].days : [1, 2, 3, 4, 5];
    s.tick = tickFor(s);
  });

  /* ---------- مولّد شبه عشوائي ثابت ---------- */
  function hash(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a += 0x6D2B79F5;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(r) {
    var u = 0, v = 0;
    while (u === 0) u = r();
    while (v === 0) v = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  /* ---------- توليد الشموع ---------- */
  function isTradingDay(sym, ts) { var d = new Date(ts).getUTCDay(); return sym.wd.indexOf(d) >= 0; }

  function mulberry(seed) {
    var a = seed >>> 0;
    return function () {
      a += 0x6D2B79F5;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(r) {
    var u = 0, v = 0;
    while (u === 0) u = r();
    while (v === 0) v = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  function dpRound(v, dp) { var p = Math.pow(10, dp); return Math.round(v * p) / p; }

  function is24h(sym) { return sym.mkt === 'crypto' || (sym.sess && sym.sess[0] === 0 && sym.sess[1] >= 24); }

  /* أوقات الشموع اليومية: أيام التداول بس، عند ساعة إغلاق السوق */
  function dailyTimes(sym, count) {
    var out = [], t = Date.UTC(2026, 11, 18, 0, 0, 0);
    var closeHour = is24h(sym) ? 0 : Math.floor(sym.sess[1]);
    var guard = 0;
    while (out.length < count && guard < count * 4) {
      guard++;
      if (is24h(sym) || isTradingDay(sym, t)) out.push(t + closeHour * 3600000);
      t -= 86400000;
    }
    return out.reverse();
  }

  /* سلسلة يومية واحدة مستمرة لكل رمز — كل الفريمات مبنية عليها */
  function dailyBars(sym) {
    var times = dailyTimes(sym, 420);
    var r = mulberry(hash(sym.id + '|day'));
    var n = times.length;
    var perYear = is24h(sym) ? 365 : 252;
    var sigma = (sym.vol / 100) / Math.sqrt(perYear);
    var drift = (sym.trend * (sym.vol / 100)) / perYear * 0.55;
    var regimes = [];
    for (var g = 0; g < 4; g++) regimes.push({ start: Math.floor(n * g / 4), dir: (r() < 0.45 ? 1 : -1) * (0.5 + r() * 1.1), mult: 0.5 + r() * 1.3 });
    var price = sym.base * (0.90 + r() * 0.20);
    var out = [], avgVol = 1e6 * (0.4 + r() * 2.4);
    for (var i = 0; i < n; i++) {
      var reg = regimes[0];
      for (var k = 0; k < regimes.length; k++) if (i >= regimes[k].start) reg = regimes[k];
      var vol = sigma * reg.mult;
      var ret = drift * reg.dir + vol * gauss(r);
      if (r() < 0.02) ret *= 2.6;
      var open = price, close = open * (1 + ret);
      var wick = Math.abs(ret) * (0.7 + r() * 1.5) + vol * (0.4 + r() * 0.7);
      var high = Math.max(open, close) * (1 + wick * (0.35 + r() * 0.7));
      var low = Math.min(open, close) * (1 - wick * (0.35 + r() * 0.7));
      out.push({
        t: times[i], o: dpRound(open, sym.dp), h: dpRound(high, sym.dp),
        l: dpRound(low, sym.dp), c: dpRound(close, sym.dp),
        v: Math.round(avgVol * (0.5 + r() * 1.1) * (1 + Math.abs(ret) / (vol + 1e-9) * 0.3))
      });
      price = close;
    }
    out.forEach(function (b) {
      b.h = Math.max(b.h, b.o, b.c); b.l = Math.min(b.l, b.o, b.c);
    });
    return out;
  }

  var dailyCache = {};
  function daily(sym) {
    if (!dailyCache[sym.id]) dailyCache[sym.id] = dailyBars(sym);
    return dailyCache[sym.id];
  }

  /* شموع داخل اليوم: جسر بين افتتاح واغلاق اليوم، وبيلمس أعلى وأدنى اليوم فعلاً */
  function intradayBars(sym, days) {
    var d = daily(sym);
    var tail = d.slice(-days);
    var r = mulberry(hash(sym.id + '|5m'));
    var out = [];
    tail.forEach(function (day) {
      var startHour = is24h(sym) ? 0 : sym.sess[0];
      var endHour = is24h(sym) ? 24 : sym.sess[1];
      var mins = (endHour - startHour) * 60;
      var step = 5;
      var m = Math.max(6, Math.round(mins / step));
      var span = day.h - day.l;
      var steps = [], sum = 0, i;
      for (i = 0; i < m; i++) { var x = gauss(r) * span * 0.22; steps.push(x); sum += x; }
      var fix = ((day.c - day.o) - sum) / m;
      var p = day.o, path = [p];
      for (i = 0; i < m; i++) { p += steps[i] + fix; path.push(p); }
      path[m] = day.c;
      var weights = [], wsum = 0;
      for (i = 0; i < m; i++) { var w = 0.5 + r(); weights.push(w); wsum += w; }
      var dd = new Date(day.t);
      var dayStart = Date.UTC(dd.getUTCFullYear(), dd.getUTCMonth(), dd.getUTCDate()) + startHour * 3600000;
      var base = out.length;
      for (i = 0; i < m; i++) {
        var o = path[i], c = path[i + 1];
        var wig = span * (0.02 + r() * 0.05);
        var hi = Math.max(o, c) + wig * r();
        var lo = Math.min(o, c) - wig * r();
        out.push({
          t: dayStart + i * step * 60000,
          o: dpRound(o, sym.dp), h: dpRound(Math.min(hi, day.h), sym.dp),
          l: dpRound(Math.max(lo, day.l), sym.dp), c: dpRound(c, sym.dp),
          v: Math.round(day.v * weights[i] / wsum)
        });
      }
      var hiIdx = 0, loIdx = 0;
      for (i = 1; i < m; i++) {
        if (out[base + i].h > out[base + hiIdx].h) hiIdx = i;
        if (out[base + i].l < out[base + loIdx].l) loIdx = i;
      }
      out[base + hiIdx].h = day.h;
      out[base + loIdx].l = day.l;
    });
    out.forEach(function (b) {
      b.h = Math.max(b.h, b.o, b.c); b.l = Math.min(b.l, b.o, b.c);
    });
    return out;
  }

  /* تجميع شموع: بنفس اليوم، أو بنفس الأسبوع/الشهر */
  function aggregate(bars, factor, by) {
    if (factor <= 1) return bars.slice();
    var out = [], cur = null, count = 0, key = null;
    bars.forEach(function (b) {
      var d = new Date(b.t), k;
      if (by === 'month') k = d.getUTCFullYear() + '-' + d.getUTCMonth();
      else if (by === 'week') {
        var day = (d.getUTCDay() + 6) % 7;
        var mon = new Date(b.t - day * 86400000);
        k = mon.getUTCFullYear() + '-' + mon.getUTCMonth() + '-' + mon.getUTCDate();
      } else k = d.getUTCFullYear() + '-' + d.getUTCMonth() + '-' + d.getUTCDate();
      if (!cur || count >= factor || k !== key) {
        if (cur) out.push(cur);
        cur = { t: b.t, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v };
        count = 1; key = k;
      } else {
        cur.h = Math.max(cur.h, b.h); cur.l = Math.min(cur.l, b.l);
        cur.c = b.c; cur.v += b.v; count++;
      }
    });
    if (cur) out.push(cur);
    return out;
  }

  var cache = {};
  var INTRADAY_DAYS = { '5m': 6, '15m': 6, '1h': 20, '4h': 40 };

  function series(symId, tf) {
    var key = symId + '|' + tf;
    if (cache[key]) return cache[key];
    var sym = null;
    for (var i = 0; i < SYMBOLS.length; i++) if (SYMBOLS[i].id === symId) sym = SYMBOLS[i];
    if (!sym) return { bars: [], asOf: ASOF };
    var bars;
    if (tf === '5m') bars = intradayBars(sym, INTRADAY_DAYS['5m']);
    else if (tf === '15m') bars = aggregate(intradayBars(sym, INTRADAY_DAYS['15m']), 3, 'day');
    else if (tf === '1h') bars = aggregate(intradayBars(sym, INTRADAY_DAYS['1h']), 12, 'day');
    else if (tf === '4h') bars = aggregate(intradayBars(sym, INTRADAY_DAYS['4h']), 48, 'day');
    else if (tf === '1d') bars = daily(sym);
    else if (tf === '1w') bars = aggregate(daily(sym), 5, 'week');
    else if (tf === '1M') bars = aggregate(daily(sym), 21, 'month');
    else bars = daily(sym);
    var res = { bars: bars, asOf: bars.length ? bars[bars.length - 1].t : ASOF };
    cache[key] = res;
    return res;
  }

  root.MKT_DATA = {
    ASOF: ASOF,
    NOTE: 'بيانات تجريبية مولّدة للعرض — مش أسعار السوق.',
    MARKETS: MARKETS,
    SYMBOLS: SYMBOLS,
    TFS: TFS,
    series: series,
    aggregate: aggregate,
    sessionInfo: sessionInfo,
    SESSIONS: SESSIONS
  };
})(typeof window !== 'undefined' ? window : this);
