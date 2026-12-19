/* محرّك التحليل الفني: مؤشرات + قراءة.
   كود نقي من غير DOM، بيشتغل في المتصفح وفي node للاختبار.
   كل حاجة محسوبة من الشموع اللي بتوصل له — مفيش أرقام مخزّنة ولا توصيات جاهزة. */
(function (root) {
  'use strict';

  /* ---------- أدوات صغيرة ---------- */
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function nz(v, d) { return (v === null || v === undefined || isNaN(v)) ? d : v; }
  function last(a) { return (a && a.length) ? a[a.length - 1] : null; }
  function round(v, dp) { var p = Math.pow(10, dp == null ? 2 : dp); return Math.round(v * p) / p; }

  /* ---------- المتوسطات ---------- */
  function sma(vals, n) {
    var out = new Array(vals.length), sum = 0, i;
    for (i = 0; i < vals.length; i++) {
      sum += vals[i];
      if (i >= n) sum -= vals[i - n];
      out[i] = (i >= n - 1) ? sum / n : null;
    }
    return out;
  }

  function ema(vals, n) {
    var out = new Array(vals.length), i, k = 2 / (n + 1), prev;
    for (i = 0; i < vals.length; i++) out[i] = null;
    if (vals.length < n) return out;
    var seed = 0;
    for (i = 0; i < n; i++) seed += vals[i];
    prev = seed / n;
    out[n - 1] = prev;
    for (i = n; i < vals.length; i++) { prev = vals[i] * k + prev * (1 - k); out[i] = prev; }
    return out;
  }

  function rsi(closes, n) {
    n = n || 14;
    var out = new Array(closes.length), i;
    for (i = 0; i < closes.length; i++) out[i] = null;
    if (closes.length <= n) return out;
    var gain = 0, loss = 0;
    for (i = 1; i <= n; i++) {
      var d = closes[i] - closes[i - 1];
      if (d >= 0) gain += d; else loss -= d;
    }
    var ag = gain / n, al = loss / n;
    out[n] = al === 0 ? 100 : 100 - 100 / (1 + ag / al);
    for (i = n + 1; i < closes.length; i++) {
      var ch = closes[i] - closes[i - 1];
      var g = ch > 0 ? ch : 0, l = ch < 0 ? -ch : 0;
      ag = (ag * (n - 1) + g) / n;
      al = (al * (n - 1) + l) / n;
      out[i] = al === 0 ? 100 : 100 - 100 / (1 + ag / al);
    }
    return out;
  }

  function macd(closes, f, s, sig) {
    f = f || 12; s = s || 26; sig = sig || 9;
    var ef = ema(closes, f), es = ema(closes, s);
    var line = closes.map(function (_, i) {
      return (ef[i] === null || es[i] === null) ? null : ef[i] - es[i];
    });
    var compact = line.filter(function (v) { return v !== null; });
    var sigCompact = ema(compact, sig);
    var signal = new Array(closes.length), hist = new Array(closes.length);
    var offset = closes.length - compact.length, i;
    for (i = 0; i < closes.length; i++) { signal[i] = null; hist[i] = null; }
    for (i = 0; i < compact.length; i++) {
      signal[offset + i] = sigCompact[i];
      if (sigCompact[i] !== null) hist[offset + i] = compact[i] - sigCompact[i];
    }
    return { line: line, signal: signal, hist: hist };
  }

  function bollinger(closes, n, k) {
    n = n || 20; k = k || 2;
    var mid = sma(closes, n);
    var up = new Array(closes.length), lo = new Array(closes.length),
        pctB = new Array(closes.length), bw = new Array(closes.length);
    for (var i = 0; i < closes.length; i++) {
      if (mid[i] === null) { up[i] = lo[i] = pctB[i] = bw[i] = null; continue; }
      var sum = 0;
      for (var j = i - n + 1; j <= i; j++) sum += Math.pow(closes[j] - mid[i], 2);
      var sd = Math.sqrt(sum / n);
      up[i] = mid[i] + k * sd;
      lo[i] = mid[i] - k * sd;
      var span = up[i] - lo[i];
      pctB[i] = span ? (closes[i] - lo[i]) / span : 0.5;
      bw[i] = mid[i] ? span / mid[i] * 100 : 0;
    }
    return { mid: mid, up: up, lo: lo, pctB: pctB, bw: bw };
  }

  /* ---------- التقلب ---------- */
  function trueRange(bars) {
    var out = new Array(bars.length);
    for (var i = 0; i < bars.length; i++) {
      if (i === 0) { out[i] = bars[i].h - bars[i].l; continue; }
      var pc = bars[i - 1].c;
      out[i] = Math.max(bars[i].h - bars[i].l, Math.abs(bars[i].h - pc), Math.abs(bars[i].l - pc));
    }
    return out;
  }

  function atr(bars, n) {
    n = n || 14;
    var tr = trueRange(bars), out = new Array(bars.length), i;
    for (i = 0; i < bars.length; i++) out[i] = null;
    if (bars.length < n) return out;
    var sum = 0;
    for (i = 0; i < n; i++) sum += tr[i];
    var prev = sum / n;
    out[n - 1] = prev;
    for (i = n; i < bars.length; i++) { prev = (prev * (n - 1) + tr[i]) / n; out[i] = prev; }
    return out;
  }

  /* ---------- ADX / DI ---------- */
  function adx(bars, n) {
    n = n || 14;
    var len = bars.length, out = { adx: new Array(len), plusDI: new Array(len), minusDI: new Array(len) };
    var i;
    for (i = 0; i < len; i++) { out.adx[i] = null; out.plusDI[i] = null; out.minusDI[i] = null; }
    if (len < n * 2) return out;
    var tr = trueRange(bars);
    var pdm = new Array(len).fill(0), ndm = new Array(len).fill(0);
    for (i = 1; i < len; i++) {
      var upMove = bars[i].h - bars[i - 1].h;
      var dnMove = bars[i - 1].l - bars[i].l;
      pdm[i] = (upMove > dnMove && upMove > 0) ? upMove : 0;
      ndm[i] = (dnMove > upMove && dnMove > 0) ? dnMove : 0;
    }
    var atrS = 0, pS = 0, nS = 0, dxs = [];
    for (i = 1; i <= n; i++) { atrS += tr[i]; pS += pdm[i]; nS += ndm[i]; }
    var smoothTR = atrS, smoothP = pS, smoothN = nS;
    for (i = n + 1; i < len; i++) {
      smoothTR = smoothTR - smoothTR / n + tr[i];
      smoothP = smoothP - smoothP / n + pdm[i];
      smoothN = smoothN - smoothN / n + ndm[i];
      var pdi = smoothTR ? 100 * smoothP / smoothTR : 0;
      var ndi = smoothTR ? 100 * smoothN / smoothTR : 0;
      var dx = (pdi + ndi) ? 100 * Math.abs(pdi - ndi) / (pdi + ndi) : 0;
      out.plusDI[i] = pdi; out.minusDI[i] = ndi;
      dxs.push(dx);
      if (dxs.length >= n) {
        var tail = dxs.slice(-n), s2 = 0;
        for (var j = 0; j < n; j++) s2 += tail[j];
        out.adx[i] = s2 / n;
      }
    }
    return out;
  }

  function stochastic(bars, k, d) {
    k = k || 14; d = d || 3;
    var kv = new Array(bars.length), dv = new Array(bars.length), i, j;
    for (i = 0; i < bars.length; i++) {
      if (i < k - 1) { kv[i] = null; dv[i] = null; continue; }
      var hh = -Infinity, ll = Infinity;
      for (j = i - k + 1; j <= i; j++) { hh = Math.max(hh, bars[j].h); ll = Math.min(ll, bars[j].l); }
      kv[i] = hh === ll ? 50 : (bars[i].c - ll) / (hh - ll) * 100;
    }
    var valid = kv.filter(function (v) { return v !== null; });
    var ds = sma(valid, d), off = bars.length - valid.length;
    for (i = 0; i < bars.length; i++) dv[i] = null;
    for (i = 0; i < valid.length; i++) dv[off + i] = ds[i];
    return { k: kv, d: dv };
  }

  function roc(closes, n) {
    n = n || 10;
    var out = new Array(closes.length);
    for (var i = 0; i < closes.length; i++) {
      out[i] = (i >= n && closes[i - n]) ? (closes[i] / closes[i - n] - 1) * 100 : null;
    }
    return out;
  }

  /* ---------- VWAP ---------- */
  function vwapSeries(bars, n) {
    n = n || 20;
    var out = new Array(bars.length), pv = 0, vv = 0, i;
    for (i = 0; i < bars.length; i++) {
      var tp = (bars[i].h + bars[i].l + bars[i].c) / 3;
      var v = bars[i].v || 0;
      pv += tp * v; vv += v;
      if (i >= n) {
        var old = bars[i - n];
        var otp = (old.h + old.l + old.c) / 3;
        pv -= otp * (old.v || 0); vv -= (old.v || 0);
      }
      out[i] = (i >= n - 1 && vv > 0) ? pv / vv : null;
    }
    return out;
  }

  /* ---------- بروفايل الحجم ---------- */
  function volumeProfile(bars, bins) {
    bins = bins || 24;
    if (!bars.length) return null;
    var hi = -Infinity, lo = Infinity, i;
    for (i = 0; i < bars.length; i++) { hi = Math.max(hi, bars[i].h); lo = Math.min(lo, bars[i].l); }
    if (!(hi > lo)) return null;
    var step = (hi - lo) / bins;
    var rows = [];
    for (i = 0; i < bins; i++) rows.push({ lo: lo + i * step, hi: lo + (i + 1) * step, v: 0 });
    bars.forEach(function (b) {
      var mid = (b.h + b.l + b.c) / 3;
      var idx = clamp(Math.floor((mid - lo) / step), 0, bins - 1);
      rows[idx].v += (b.v || 0);
    });
    var total = rows.reduce(function (a, r) { return a + r.v; }, 0);
    var poc = rows.reduce(function (a, r) { return r.v > a.v ? r : a; }, rows[0]);
    // منطقة القيمة: 70% من الحجم حوالين POC
    var order = rows.slice().sort(function (a, b) { return b.v - a.v; });
    var acc = 0, keep = [];
    for (i = 0; i < order.length && acc < total * 0.7; i++) { acc += order[i].v; keep.push(order[i]); }
    var vaHigh = Math.max.apply(null, keep.map(function (r) { return r.hi; }));
    var vaLow = Math.min.apply(null, keep.map(function (r) { return r.lo; }));
    return { rows: rows, poc: (poc.lo + poc.hi) / 2, vaHigh: vaHigh, vaLow: vaLow, total: total };
  }

  /* ---------- نقاط البيفوت ---------- */
  function pivots(prevBar, mode) {
    if (!prevBar) return null;
    var h = prevBar.h, l = prevBar.l, c = prevBar.c;
    var pp = (h + l + c) / 3;
    var r1 = 2 * pp - l, s1 = 2 * pp - h;
    var r2 = pp + (h - l), s2 = pp - (h - l);
    var r3 = h + 2 * (pp - l), s3 = l - 2 * (h - pp);
    return {
      mode: mode || 'classic', pp: pp,
      r1: r1, r2: r2, r3: r3, s1: s1, s2: s2, s3: s3,
      from: prevBar.t
    };
  }

  /* ---------- فيبوناتشي ---------- */
  function fibLevels(bars, lookback) {
    lookback = lookback || 80;
    var slice = bars.slice(-lookback);
    if (slice.length < 10) return null;
    var hi = -Infinity, lo = Infinity, hiAt = 0, loAt = 0, i;
    for (i = 0; i < slice.length; i++) {
      if (slice[i].h > hi) { hi = slice[i].h; hiAt = i; }
      if (slice[i].l < lo) { lo = slice[i].l; loAt = i; }
    }
    var up = hiAt > loAt; // الحركة الأخيرة صاعدة لو القمة بعد القاع
    var span = hi - lo;
    var lv = function (r) { return up ? hi - span * r : lo + span * r; };
    return {
      high: hi, low: lo, up: up,
      levels: [
        { r: 0, p: lv(0) }, { r: 0.236, p: lv(0.236) }, { r: 0.382, p: lv(0.382) },
        { r: 0.5, p: lv(0.5) }, { r: 0.618, p: lv(0.618) }, { r: 0.786, p: lv(0.786) },
        { r: 1, p: lv(1) }
      ]
    };
  }

  /* ---------- القمم والقيعان (fractals) ---------- */
  function swings(bars, k) {
    k = k || 3;
    var highs = [], lows = [], i, j;
    for (i = k; i < bars.length - k; i++) {
      var isHigh = true, isLow = true;
      for (j = i - k; j <= i + k; j++) {
        if (j === i) continue;
        if (bars[j].h >= bars[i].h) isHigh = false;
        if (bars[j].l <= bars[i].l) isLow = false;
      }
      if (isHigh) highs.push({ i: i, t: bars[i].t, p: bars[i].h });
      if (isLow) lows.push({ i: i, t: bars[i].t, p: bars[i].l });
    }
    return { highs: highs, lows: lows };
  }

  /* ---------- الدعوم والمقاومات ---------- */
  function supportResistance(bars, price, atrVal) {
    var sw = swings(bars, 3);
    var tol = Math.max(atrVal * 0.45, price * 0.0025);
    var pts = [];
    sw.highs.forEach(function (h) { pts.push({ p: h.p, v: (bars[h.i].v || 0) }); });
    sw.lows.forEach(function (l) { pts.push({ p: l.p, v: (bars[l.i].v || 0) }); });
    if (!pts.length) return { supports: [], resistances: [] };

    // تجميع المستويات القريبة من بعض في مستوى واحد
    pts.sort(function (a, b) { return a.p - b.p; });
    var clusters = [];
    pts.forEach(function (pt) {
      var c = clusters[clusters.length - 1];
      if (c && Math.abs(pt.p - c.sum / c.n) <= tol) {
        c.sum += pt.p; c.n++; c.vol += pt.v; c.lastAt = Math.max(c.lastAt, 0);
      } else {
        clusters.push({ sum: pt.p, n: 1, vol: pt.v, lastAt: 0 });
      }
    });
    var levels = clusters.map(function (c) {
      return { p: c.sum / c.n, touches: c.n, strength: c.n * 1 + Math.min(3, c.vol / 1e6) };
    });

    var supports = levels.filter(function (l) { return l.p < price * 0.998; })
      .sort(function (a, b) { return b.p - a.p; }).slice(0, 4);
    var resistances = levels.filter(function (l) { return l.p > price * 1.002; })
      .sort(function (a, b) { return a.p - b.p; }).slice(0, 4);
    return { supports: supports, resistances: resistances };
  }

  /* ---------- هيكل السوق ---------- */
  function structure(bars) {
    var sw = swings(bars, 3);
    var hs = sw.highs.slice(-2), ls = sw.lows.slice(-2);
    var label = 'مش واضح', dir = 0;
    if (hs.length === 2 && ls.length === 2) {
      if (hs[1].p > hs[0].p && ls[1].p > ls[0].p) { label = 'قمم وقيعان صاعدة'; dir = 1; }
      else if (hs[1].p < hs[0].p && ls[1].p < ls[0].p) { label = 'قمم وقيعان هابطة'; dir = -1; }
      else label = 'عرضي';
    }
    var lastLow = ls.length ? ls[ls.length - 1].p : null;
    var lastHigh = hs.length ? hs[hs.length - 1].p : null;
    return { label: label, dir: dir, lastLow: lastLow, lastHigh: lastHigh };
  }

  /* ---------- التحليل الكامل ---------- */
  function analyze(bars, opts) {
    opts = opts || {};
    var tf = opts.tf || '1d';
    var dp = opts.dp == null ? 2 : opts.dp;
    if (!bars || bars.length < 40) {
      return { ok: false, reason: 'البيانات قليلة — محتاج 40 شمعة على الأقل عشان أحسب مؤشرات.' };
    }
    var closes = bars.map(function (b) { return b.c; });
    var price = closes[closes.length - 1];
    var i;
    var e20 = ema(closes, 20), e50 = ema(closes, 50), e200 = ema(closes, 200);
    var s20 = sma(closes, 20);
    var rsiV = rsi(closes, 14);
    var mac = macd(closes);
    var bb = bollinger(closes, 20, 2);
    var atrV = atr(bars, 14);
    var ad = adx(bars, 14);
    var st = stochastic(bars, 14, 3);
    var rc = roc(closes, 10);
    var vw = vwapSeries(bars, 20);
    var prof = volumeProfile(bars.slice(-120), 24);
    var stct = structure(bars);
    var A = nz(last(atrV), price * 0.01);
    var sr = supportResistance(bars, price, A);

    var rsiNow = nz(last(rsiV), 50);
    var rsiPrev = nz(rsiV[rsiV.length - 2], rsiNow);
    var macdLine = nz(last(mac.line), 0), macdSig = nz(last(mac.signal), 0), macdHist = nz(last(mac.hist), 0);
    var macdHistPrev = nz(mac.hist[mac.hist.length - 2], 0);
    var adxNow = nz(last(ad.adx), 0), pdi = nz(last(ad.plusDI), 0), ndi = nz(last(ad.minusDI), 0);
    var stochK = nz(last(st.k), 50);
    var rocNow = nz(last(rc), 0);
    var vwapNow = nz(last(vw), price);
    var ema20Now = nz(last(e20), price), ema50Now = nz(last(e50), price), ema200Now = nz(last(e200), price);
    var atrPct = price ? A / price * 100 : 0;
    var chg = closes.length > 1 ? (price / closes[closes.length - 2] - 1) * 100 : 0;

    // حجم: متوسط آخر 5 مقابل آخر 20
    var vols = bars.map(function (b) { return b.v || 0; });
    var v5 = sma(vols, 5), v20 = sma(vols, 20);
    var volNow = nz(last(vols), 0), vol5 = nz(last(v5), 0), vol20 = nz(last(v20), 0);
    var volRatio = vol20 ? vol5 / vol20 : 1;

    /* ---- الأسباب والأوزان ---- */
    var reasons = [];
    function add(key, text, value, pts, weight) {
      reasons.push({ key: key, text: text, value: value, pts: Math.round(pts), weight: weight });
      return pts;
    }

    var score = 0;

    // 1) ترتيب المتوسطات
    var stackPts = 0, stackTxt;
    if (ema200Now && price > ema20Now && ema20Now > ema50Now && ema50Now > ema200Now) { stackPts = 26; stackTxt = 'السعر فوق EMA20 وEMA50 وEMA200 — ترتيب صاعد'; }
    else if (ema200Now && price < ema20Now && ema20Now < ema50Now && ema50Now < ema200Now) { stackPts = -26; stackTxt = 'السعر تحت EMA20 وEMA50 وEMA200 — ترتيب هابط'; }
    else if (price > ema50Now) { stackPts = 10; stackTxt = 'السعر فوق EMA50 بس المتوسطات مش مرتبة صاعد'; }
    else { stackPts = -10; stackTxt = 'السعر تحت EMA50 والمتوسطات مش مرتبة هابط'; }
    score += add('trend', stackTxt, null, stackPts, 26);

    // 2) ميل EMA20
    var e20back = nz(e20[e20.length - 11], ema20Now);
    var slope = e20back ? (ema20Now / e20back - 1) * 100 : 0;
    var slopePts = slope > 0.4 ? 8 : slope < -0.4 ? -8 : 0;
    score += add('slope', 'ميل EMA20 خلال 10 شموع ' + round(slope, 2) + '%',
      round(slope, 2) + '%', slopePts, 8);

    // 3) RSI
    var rsiPts = 0, rsiTxt;
    if (rsiNow >= 75) { rsiPts = -6; rsiTxt = 'RSI ' + round(rsiNow, 0) + ' — تشبع شراء'; }
    else if (rsiNow >= 55) { rsiPts = 9; rsiTxt = 'RSI ' + round(rsiNow, 0) + ' — زخم شراء'; }
    else if (rsiNow <= 25) { rsiPts = 5; rsiTxt = 'RSI ' + round(rsiNow, 0) + ' — تشبع بيع (ارتداد محتمل)'; }
    else if (rsiNow <= 45) { rsiPts = -9; rsiTxt = 'RSI ' + round(rsiNow, 0) + ' — ضعف'; }
    else { rsiPts = 0; rsiTxt = 'RSI ' + round(rsiNow, 0) + ' — محايد'; }
    score += add('rsi', rsiTxt, round(rsiNow, 1), rsiPts, 9);

    // 4) MACD
    var macdPts, macdTxt;
    if (macdHist > 0 && macdHist >= macdHistPrev) { macdPts = 12; macdTxt = 'MACD فوق خط الإشارة وبيزيد'; }
    else if (macdHist > 0) { macdPts = 5; macdTxt = 'MACD فوق خط الإشارة بس بيقل'; }
    else if (macdHist < 0 && macdHist <= macdHistPrev) { macdPts = -12; macdTxt = 'MACD تحت خط الإشارة وبينزل'; }
    else { macdPts = -5; macdTxt = 'MACD تحت خط الإشارة بس بيتحسن'; }
    score += add('macd', macdTxt, round(macdHist, dp), macdPts, 12);

    // 5) ADX / DI
    var adxPts = 0, adxTxt;
    if (adxNow >= 25 && pdi > ndi) { adxPts = 11; adxTxt = 'ADX ' + round(adxNow, 0) + ' — اتجاه صاعد قوي (+DI غالب)'; }
    else if (adxNow >= 25 && ndi > pdi) { adxPts = -11; adxTxt = 'ADX ' + round(adxNow, 0) + ' — اتجاه هابط قوي (-DI غالب)'; }
    else if (adxNow < 18) { adxPts = 0; adxTxt = 'ADX ' + round(adxNow, 0) + ' — مفيش اتجاه، السوق عرضي'; }
    else { adxPts = pdi > ndi ? 5 : -5; adxTxt = 'ADX ' + round(adxNow, 0) + ' — اتجاه بيتكوّن'; }
    score += add('adx', adxTxt, round(adxNow, 1), adxPts, 11);

    // 6) VWAP
    var vwPts = price > vwapNow ? 6 : -6;
    score += add('vwap', (price > vwapNow ? 'السعر فوق VWAP' : 'السعر تحت VWAP') + ' (' + round(vwapNow, dp) + ')',
      round(vwapNow, dp), vwPts, 6);

    // 7) الموقع في النطاق (Stochastic)
    var stPts = 0, stTxt;
    if (stochK > 90) { stPts = -6; stTxt = 'Stochastic ' + round(stochK, 0) + ' — في آخر النطاق (ممتد لفوق)'; }
    else if (stochK < 10) { stPts = 5; stTxt = 'Stochastic ' + round(stochK, 0) + ' — في آخر النطاق (ممتد لتحت)'; }
    else { stPts = 0; stTxt = 'Stochastic ' + round(stochK, 0) + ' — وسط النطاق'; }
    score += add('stoch', stTxt, round(stochK, 1), stPts, 6);

    // 8) الحجم
    var volPts = 0, volTxt = 'الحجم ' + round(volRatio * 100, 0) + '% من متوسط 20 شمعة';
    if (volRatio > 1.3) { volPts = chg >= 0 ? 6 : -6; volTxt += chg >= 0 ? ' — الشمعة الصاعدة بحجم أعلى' : ' — الشمعة الهابطة بحجم أعلى'; }
    score += add('vol', volTxt, round(volRatio * 100, 0) + '%', volPts, 6);

    // 9) الهيكل
    var stcPts = stct.dir * 8;
    score += add('struct', 'الهيكل: ' + stct.label, null, stcPts, 8);

    // 10) موقع السعر من البولينجر
    var pctB = nz(last(bb.pctB), 0.5);
    var bbPts = pctB > 0.95 ? -5 : pctB < 0.05 ? 4 : 0;
    score += add('bb', '%B = ' + round(pctB, 2) + ' (موقع السعر من حدود بولينجر)', round(pctB, 2), bbPts, 5);

    score = clamp(score, -100, 100);
    var bias = score >= 22 ? 'up' : score <= -22 ? 'down' : 'flat';

    /* ---- الزخم ---- */
    var momentumState, momentumAr;
    if (adxNow < 18) { momentumState = 'range'; momentumAr = 'عرضي — مفيش زخم اتجاهي'; }
    else if (bias === 'up') {
      if (adxNow >= 28 && rocNow > 0 && macdHist > 0) { momentumState = 'strong-up'; momentumAr = 'صاعد قوي'; }
      else { momentumState = 'up'; momentumAr = 'صاعد بس مش حاد'; }
    } else if (bias === 'down') {
      if (adxNow >= 28 && rocNow < 0 && macdHist < 0) { momentumState = 'strong-down'; momentumAr = 'هابط قوي'; }
      else { momentumState = 'down'; momentumAr = 'هابط بس مش حاد'; }
    } else { momentumState = 'flat'; momentumAr = 'متعادل'; }

    /* ---- مناطق الدخول والخروج ---- */
    var dirUp = bias !== 'down';
    var nearestSup = sr.supports.length ? sr.supports[0].p : null;
    var nearestRes = sr.resistances.length ? sr.resistances[0].p : null;
    var fib = fibLevels(bars, 80);
    var fib382 = null, fib618 = null;
    if (fib) {
      var f = fib.levels.filter(function (l) { return Math.abs(l.r - 0.382) < 0.001 || Math.abs(l.r - 0.618) < 0.001; });
      fib382 = f[0] ? f[0].p : null; fib618 = f[1] ? f[1].p : null;
    }

    var entryLow, entryHigh, entryBasis = [];
    if (dirUp) {
      var cands = [];
      if (nearestSup && nearestSup < price) cands.push({ p: nearestSup, why: 'أقرب دعم (' + round(nearestSup, dp) + ')' });
      if (ema20Now < price) cands.push({ p: ema20Now, why: 'متوسط EMA20 (' + round(ema20Now, dp) + ')' });
      if (fib618 && fib618 < price && fib618 > price - 3 * A) cands.push({ p: fib618, why: 'فيبوناتشي 0.618 (' + round(fib618, dp) + ')' });
      if (fib382 && fib382 < price && fib382 > price - 3 * A) cands.push({ p: fib382, why: 'فيبوناتشي 0.382 (' + round(fib382, dp) + ')' });
      if (prof && prof.poc < price) cands.push({ p: prof.poc, why: 'POC بروفايل الحجم (' + round(prof.poc, dp) + ')' });
      cands = cands.filter(function (c) { return c.p > price - 3.5 * A; });
      cands.sort(function (a, b) { return b.p - a.p; });
      var anchor = cands.length ? cands[0].p : price - 1.2 * A;
      entryBasis = cands.slice(0, 2).map(function (c) { return c.why; });
      if (!entryBasis.length) entryBasis = ['مفيش دعم قريب — المنطقة محسوبة على 1.2×ATR تحت السعر'];
      entryLow = anchor - 0.55 * A;
      entryHigh = Math.min(anchor + 0.35 * A, price);
    } else {
      var cands2 = [];
      if (nearestRes && nearestRes > price) cands2.push({ p: nearestRes, why: 'أقرب مقاومة (' + round(nearestRes, dp) + ')' });
      if (ema20Now > price) cands2.push({ p: ema20Now, why: 'متوسط EMA20 (' + round(ema20Now, dp) + ')' });
      if (fib618 && fib618 > price && fib618 < price + 3 * A) cands2.push({ p: fib618, why: 'فيبوناتشي 0.618 (' + round(fib618, dp) + ')' });
      if (prof && prof.poc > price) cands2.push({ p: prof.poc, why: 'POC بروفايل الحجم (' + round(prof.poc, dp) + ')' });
      cands2 = cands2.filter(function (c) { return c.p < price + 3.5 * A; });
      cands2.sort(function (a, b) { return a.p - b.p; });
      var anchor2 = cands2.length ? cands2[0].p : price + 1.2 * A;
      entryBasis = cands2.slice(0, 2).map(function (c) { return c.why; });
      if (!entryBasis.length) entryBasis = ['مفيش مقاومة قريبة — المنطقة محسوبة على 1.2×ATR فوق السعر'];
      entryHigh = anchor2 + 0.55 * A;
      entryLow = Math.max(anchor2 - 0.35 * A, price);
    }

    var t1, t2, exitBasis = [];
    if (dirUp) {
      var res1 = sr.resistances.length ? sr.resistances[0].p : null;
      var res2 = sr.resistances.length > 1 ? sr.resistances[1].p : null;
      t1 = res1 && res1 > price + 0.6 * A ? res1 : price + 1.8 * A;
      t2 = res2 && res2 > t1 + 0.4 * A ? res2 : t1 + 1.6 * A;
      if (res1 && res1 > price) exitBasis.push('أقرب مقاومة ' + round(res1, dp));
      exitBasis.push('الهدف التاني على ' + round((t2 - price) / A, 1) + '×ATR من السعر');
    } else {
      var sup1 = sr.supports.length ? sr.supports[0].p : null;
      var sup2 = sr.supports.length > 1 ? sr.supports[1].p : null;
      t1 = sup1 && sup1 < price - 0.6 * A ? sup1 : price - 1.8 * A;
      t2 = sup2 && sup2 < t1 - 0.4 * A ? sup2 : t1 - 1.6 * A;
      if (sup1 && sup1 < price) exitBasis.push('أقرب دعم ' + round(sup1, dp));
      exitBasis.push('الهدف التاني على ' + round((price - t2) / A, 1) + '×ATR من السعر');
    }

    var invalid;
    if (dirUp) {
      var swingLow = stct.lastLow || Math.min.apply(null, bars.slice(-30).map(function (b) { return b.l; }));
      invalid = Math.min(entryLow - 0.45 * A, swingLow - 0.25 * A);
    } else {
      var swingHigh = stct.lastHigh || Math.max.apply(null, bars.slice(-30).map(function (b) { return b.h; }));
      invalid = Math.max(entryHigh + 0.45 * A, swingHigh + 0.25 * A);
    }

    var entryMid = (entryLow + entryHigh) / 2;
    var riskPerUnit = Math.abs(entryMid - invalid);
    var reward = Math.abs(t1 - entryMid);
    var rr = riskPerUnit ? reward / riskPerUnit : 0;

    /* ---- الحكم ---- */
    var inZone = dirUp ? (price >= entryLow && price <= entryHigh) : (price >= entryLow && price <= entryHigh);
    var tooFar = dirUp ? (price - entryHigh > 2.2 * A) : (entryLow - price > 2.2 * A);
    var brokeInvalid = dirUp ? price < invalid : price > invalid;
    var verdict, verdictCode;
    if (bias === 'flat') { verdictCode = 'no-trade'; verdict = 'مفيش صفقة واضحة'; }
    else if (brokeInvalid) { verdictCode = 'invalidated'; verdict = 'الإشارة اتلغت'; }
    else if (inZone) { verdictCode = dirUp ? 'enter-long' : 'enter-short'; verdict = dirUp ? 'دلوقتي في منطقة دخول (شرا)' : 'دلوقتي في منطقة دخول (بيع)'; }
    else if (tooFar) { verdictCode = 'late'; verdict = 'متأخر — استنى رجوع'; }
    else { verdictCode = 'wait'; verdict = 'استنى — السعر لسه بره المنطقة'; }

    // إشارة خروج لو انت داخل شرا
    var exitNow = dirUp ? (price < ema50Now && macdHist < 0 && rsiNow < 45) : (price > ema50Now && macdHist > 0 && rsiNow > 55);

    /* ---- قوة الإشارة (مش احتمال) ---- */
    var strength = clamp(Math.abs(score) * 0.75 + (adxNow >= 25 ? 12 : 0) + (rr >= 2 ? 10 : 0), 5, 92);

    /* ---- القراءة بالعربي ---- */
    var read = [];
    read.push('السعر ' + round(price, dp) + ' ' + (dirUp ? 'فوق' : 'تحت') + ' EMA20 (' + round(ema20Now, dp) + ') و' +
      (price > ema50Now ? 'فوق' : 'تحت') + ' EMA50 (' + round(ema50Now, dp) + ').');
    read.push('الزخم: ' + momentumAr + ' — RSI ' + round(rsiNow, 0) + '، MACD ' + (macdHist > 0 ? 'فوق' : 'تحت') +
      ' خط الإشارة، ADX ' + round(adxNow, 0) + '.');
    read.push('التقلب: ATR ' + round(A, dp) + ' يعني ' + round(atrPct, 2) + '% من السعر — ' +
      (atrPct > 3 ? 'تقلب عالي، قلل حجم المركز' : atrPct > 1.2 ? 'تقلب متوسط' : 'تقلب هادي'));
    if (nearestSup) read.push('أقرب دعم ' + round(nearestSup, dp) + (nearestRes ? ' وأقرب مقاومة ' + round(nearestRes, dp) : '') + '.');
    if (prof) read.push('POC (أكتر سعر اتداول عليه) ' + round(prof.poc, dp) + '، ومنطقة القيمة ' + round(prof.vaLow, dp) + ' – ' + round(prof.vaHigh, dp) + '.');
    read.push('الهيكل ' + stct.label + '. الحجم الحالي ' + round(volRatio * 100, 0) + '% من متوسط 20 شمعة.');

    return {
      ok: true,
      tf: tf, dp: dp, bars: bars.length,
      price: price, changePct: chg, at: bars[bars.length - 1].t,
      atr: A, atrPct: atrPct, volRatio: volRatio,
      ema: { e20: ema20Now, e50: ema50Now, e200: ema200Now || null, s20: nz(last(s20), null) },
      rsi: rsiNow, rsiPrev: rsiPrev, macd: { line: macdLine, signal: macdSig, hist: macdHist },
      bb: { up: nz(last(bb.up), null), mid: nz(last(bb.mid), null), lo: nz(last(bb.lo), null), pctB: pctB, bw: nz(last(bb.bw), 0) },
      adx: adxNow, plusDI: pdi, minusDI: ndi, stochK: stochK, roc: rocNow, vwap: vwapNow,
      profile: prof, fib: fib, pivots: null,
      sr: sr, structure: stct,
      score: score, bias: bias, strength: strength,
      momentum: { state: momentumState, label: momentumAr },
      entry: { low: entryLow, high: entryHigh, mid: entryMid, basis: entryBasis },
      exit: { t1: t1, t2: t2, basis: exitBasis },
      invalidation: invalid, rr: rr,
      verdict: verdict, verdictCode: verdictCode, dirUp: dirUp,
      exitNow: exitNow,
      reasons: reasons,
      read: read,
      // سلاسل للرسم
      series: { ema20: e20, ema50: e50, ema200: e200, bbUp: bb.up, bbLo: bb.lo, vwap: vw, rsi: rsiV, macdHist: mac.hist, macdLine: mac.line, macdSignal: mac.signal, atr: atrV }
    };
  }

  /* ملخص سريع للماسح */
  function summarize(bars, opts) {
    var a = analyze(bars, opts);
    if (!a.ok) return null;
    return {
      price: a.price, chg: a.changePct, rsi: a.rsi, adx: a.adx, atrPct: a.atrPct,
      score: a.score, bias: a.bias, momentum: a.momentum.label, verdict: a.verdict,
      verdictCode: a.verdictCode, rr: a.rr, strength: a.strength
    };
  }

  var API = {
    sma: sma, ema: ema, rsi: rsi, macd: macd, bollinger: bollinger,
    trueRange: trueRange, atr: atr, adx: adx, stochastic: stochastic, roc: roc,
    vwapSeries: vwapSeries, volumeProfile: volumeProfile, pivots: pivots,
    fibLevels: fibLevels, swings: swings, supportResistance: supportResistance,
    structure: structure, analyze: analyze, summarize: summarize, round: round, clamp: clamp
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.MKT_ENGINE = API;
})(typeof window !== 'undefined' ? window : this);
