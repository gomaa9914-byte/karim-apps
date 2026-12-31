/* محرّك الدمج (Confluence): بياخد مؤشرات كل واحد لوحده ويحوّلها لقرار واحد.
   كود نقي من غير DOM — بيشتغل في المتصفح وفي node للاختبار.
   المؤشرات الأساسية هنا هي اللي في الصور اللي كريم بعتها:
     - Money Flow Index (MFI) بطول 22 ومستويات 80 / 50 / 20
     - Aroon بطول 14 (Aroon Up / Aroon Down)
   وبعدها بيتضاف: ADX، ATR، OBV، دايفرجنس، وقراءة إطار زمني أعلى.
   كل عامل بيصوّت بوزن معروف، والمجموع بيطلع درجة من 100 وقرار. */
(function (root) {
  'use strict';

  var E = root.MKT_ENGINE;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function nz(v, d) { return (v === null || v === undefined || isNaN(v)) ? d : v; }
  function last(a) { return (a && a.length) ? a[a.length - 1] : null; }
  function sign(v) { return v > 0 ? 1 : v < 0 ? -1 : 0; }

  /* ---------- Money Flow Index ----------
     نفس تعريف TradingView: السعر النموذجي (H+L+C)/3 × الحجم،
     والنسبة بين مجموع التدفق الموجب والسالب خلال آخر n شمعة. */
  function mfi(bars, n) {
    n = n || 22;
    var out = new Array(bars.length), i;
    for (i = 0; i < bars.length; i++) out[i] = null;
    if (bars.length < n + 1) return out;
    var tp = new Array(bars.length), flow = new Array(bars.length), anyVol = false;
    for (i = 0; i < bars.length; i++) {
      tp[i] = (bars[i].h + bars[i].l + bars[i].c) / 3;
      var v = bars[i].v || 0;
      if (v > 0) anyVol = true;
      flow[i] = tp[i] * v;
    }
    if (!anyVol) return out; // مفيش حجم — المؤشر مش محسوب أصلاً
    var pos = 0, neg = 0;
    for (i = 1; i < bars.length; i++) {
      if (tp[i] > tp[i - 1]) pos += flow[i];
      else if (tp[i] < tp[i - 1]) neg += flow[i];
      if (i > n) {
        var j = i - n;
        if (tp[j] > tp[j - 1]) pos -= flow[j];
        else if (tp[j] < tp[j - 1]) neg -= flow[j];
      }
      if (i >= n) out[i] = neg === 0 ? 100 : 100 - 100 / (1 + pos / neg);
    }
    return out;
  }

  /* ---------- Aroon ----------
     نفس تعريف TradingView: الطول 14 معناها نافذة 15 شمعة،
     Aroon Up = 100 × (14 − عدد الشموع من أعلى قمة) / 14. */
  function aroon(bars, n) {
    n = n || 14;
    var up = new Array(bars.length), down = new Array(bars.length), i, j;
    for (i = 0; i < bars.length; i++) { up[i] = null; down[i] = null; }
    for (i = n; i < bars.length; i++) {
      var hh = -Infinity, ll = Infinity, hi = i, li = i;
      for (j = i - n; j <= i; j++) {
        if (bars[j].h >= hh) { hh = bars[j].h; hi = j; }
        if (bars[j].l <= ll) { ll = bars[j].l; li = j; }
      }
      up[i] = 100 * (n - (i - hi)) / n;
      down[i] = 100 * (n - (i - li)) / n;
    }
    return { up: up, down: down };
  }

  /* ---------- OBV ---------- */
  function obv(bars) {
    var out = new Array(bars.length), acc = 0, i;
    for (i = 0; i < bars.length; i++) {
      if (i > 0) {
        if (bars[i].c > bars[i - 1].c) acc += (bars[i].v || 0);
        else if (bars[i].c < bars[i - 1].c) acc -= (bars[i].v || 0);
      }
      out[i] = acc;
    }
    return out;
  }

  /* ---------- الدايفرجنس ----------
     بيقارن آخر قاعين (أو قمتين) في السعر بقيمة المؤشر عندهم. */
  function divergence(bars, osc, lookback) {
    lookback = lookback || 90;
    var res = { bull: false, bear: false };
    if (!osc || bars.length < 20) return res;
    var start = Math.max(0, bars.length - lookback);
    var sw = E.swings(bars.slice(start), 2);
    var lows = sw.lows.map(function (x) { return { i: x.i + start, p: x.p }; });
    var highs = sw.highs.map(function (x) { return { i: x.i + start, p: x.p }; });
    if (lows.length >= 2) {
      var a = lows[lows.length - 2], b = lows[lows.length - 1];
      var oa = osc[a.i], ob = osc[b.i];
      if (oa != null && ob != null && b.p < a.p - 1e-9 && ob > oa + 1.5) res.bull = true;
    }
    if (highs.length >= 2) {
      var c = highs[highs.length - 2], d = highs[highs.length - 1];
      var oc = osc[c.i], od = osc[d.i];
      if (oc != null && od != null && d.p > c.p + 1e-9 && od < oc - 1.5) res.bear = true;
    }
    return res;
  }

  /* ---------- قراءة سريعة لإطار زمني (للإطار الأعلى) ---------- */
  function quickBias(bars) {
    if (!bars || bars.length < 40) return null;
    var closes = bars.map(function (b) { return b.c; });
    var price = last(closes);
    var e20 = nz(last(E.ema(closes, 20)), price);
    var e50 = nz(last(E.ema(closes, 50)), price);
    var e200 = nz(last(E.ema(closes, 200)), price);
    var r = nz(last(E.rsi(closes, 14)), 50);
    var ad = E.adx(bars, 14);
    var adxNow = nz(last(ad.adx), 0);
    var pdi = nz(last(ad.plusDI), 0), ndi = nz(last(ad.minusDI), 0);
    var v = 0;
    v += price > e20 ? 0.5 : -0.5;
    v += e20 > e50 ? 0.5 : -0.5;
    if (e200) v += price > e200 ? 0.5 : -0.5;
    v += (r - 50) / 50 * 0.6;
    if (adxNow >= 20) v += (pdi > ndi ? 0.5 : -0.5);
    v = clamp(v / 2.6, -1, 1);
    var m = mfi(bars, 22);
    var mNow = last(m);
    if (mNow != null) v = clamp(v + (mNow - 50) / 100, -1, 1);
    return { bias: v > 0.2 ? 'up' : v < -0.2 ? 'down' : 'flat', value: v, adx: adxNow, price: price };
  }


  /* ---------- التحليل الكامل ---------- */
  function analyze(bars, opts) {
    opts = opts || {};
    var dp = opts.dp == null ? 2 : opts.dp;
    var mkt = opts.market || 'global';
    var tick = opts.tick || (mkt === 'egx' ? 0.01 : 0.01);
    var waitClose = opts.waitClose !== false;
    if (!bars || bars.length < 60) {
      return { ok: false, reason: 'البيانات قليلة — محتاج 60 شمعة على الأقل عشان الدمج يبقى له معنى.' };
    }

    // "Wait for timeframe closes": المؤشرات بتتحسب على آخر شمعة مقفولة،
    // والسعر المعروض هو آخر شمعة زي ما هي.
    var calc = (waitClose && bars.length > 1) ? bars.slice(0, bars.length - 1) : bars;
    var priceLive = last(bars).c;
    var price = last(calc).c;
    var closes = calc.map(function (b) { return b.c; });
    var i;

    var e20 = E.ema(closes, 20), e50 = E.ema(closes, 50), e200 = E.ema(closes, 200);
    var rsiV = E.rsi(closes, 14);
    var mac = E.macd(closes);
    var atrV = E.atr(calc, 14);
    var ad = E.adx(calc, 14);
    var mf = mfi(calc, 22);
    var ar = aroon(calc, 14);
    var ob = obv(calc);

    var e20v = nz(last(e20), price), e50v = nz(last(e50), price), e200v = nz(last(e200), null);
    var rsiNow = nz(last(rsiV), 50);
    var macdHist = nz(last(mac.hist), 0);
    var macdHistPrev = nz(mac.hist[mac.hist.length - 2], 0);
    var A = nz(last(atrV), price * 0.01);
    var adxNow = nz(last(ad.adx), 0);
    var pdi = nz(last(ad.plusDI), 0), ndi = nz(last(ad.minusDI), 0);
    var mfiNow = last(mf), mfiPrev = mf.length > 4 ? mf[mf.length - 4] : null;
    var aroonUp = nz(last(ar.up), 50), aroonDn = nz(last(ar.down), 50);
    var aroonUpPrev = nz(ar.up[ar.up.length - 4], aroonUp);
    var aroonDnPrev = nz(ar.down[ar.down.length - 4], aroonDn);

    var vols = calc.map(function (b) { return b.v || 0; });
    var vol20 = nz(last(E.sma(vols, 20)), 0);
    var volNow = nz(last(vols), 0);
    var volRatio = vol20 ? volNow / vol20 : 1;

    var sr = E.supportResistance(calc, price, A);
    var stct = E.structure(calc);
    var div = divergence(calc, rsiV, 90);
    var mfiDiv = divergence(calc, mf, 90);

    var components = [];
    function add(key, arName, val, weight, vote, note) {
      vote = clamp(vote, -1, 1);
      components.push({
        key: key, ar: arName, val: val, weight: weight,
        vote: Math.round(vote * 100) / 100,
        pts: Math.round(vote * weight * 10) / 10,
        note: note
      });
    }

    /* 1) ترتيب المتوسطات — الاتجاه العام */
    var trendVote, trendNote;
    if (price > e20v && e20v > e50v && (!e200v || e50v > e200v)) {
      trendVote = 1; trendNote = 'السعر فوق EMA20 وفوق EMA50 والترتيب صاعد';
    } else if (price < e20v && e20v < e50v && (!e200v || e50v < e200v)) {
      trendVote = -1; trendNote = 'السعر تحت EMA20 وتحت EMA50 والترتيب هابط';
    } else {
      trendVote = (price > e50v ? 0.4 : -0.4) + (e20v > e50v ? 0.3 : -0.3) + (e200v ? (e50v > e200v ? 0.3 : -0.3) : 0);
      trendNote = 'المتوسطات مش مرتبة — السعر ' + (price > e50v ? 'فوق' : 'تحت') + ' EMA50';
    }
    add('trend', 'ترتيب المتوسطات EMA20/50/200', price > e50v ? 'صاعد' : 'هابط', 16, trendVote, trendNote);

    /* 2) ADX — قوة الاتجاه (مش اتجاه لوحده) */
    var adxStrength = clamp((adxNow - 15) / 20, 0, 1);
    var adxVote = adxNow < 15 ? 0 : (pdi > ndi ? 1 : -1) * adxStrength;
    add('adx', 'ADX 14 — قوة الاتجاه', Math.round(adxNow), 12, adxVote,
      adxNow < 15 ? 'قوة الاتجاه ' + Math.round(adxNow) + ' — مفيش اتجاه، السوق عرضي'
        : 'قوة الاتجاه ' + Math.round(adxNow) + (pdi > ndi ? ' — DI الموجب فوق السالب' : ' — DI السالب فوق الموجب'));

    /* 3) MFI — من صور كريم (طول 22، 80/50/20) */
    var mfiVote = 0, mfiNote;
    if (mfiNow == null) {
      mfiNote = 'مفيش حجم على الشموع دي، فـ MFI مش محسوب';
    } else {
      var slope = (mfiPrev != null) ? (mfiNow - mfiPrev) : 0;
      if (mfiNow >= 80) { mfiVote = 0.15; mfiNote = 'MFI عند ' + Math.round(mfiNow) + ' — فوق 80 (تشبع شرا، ممتد)'; }
      else if (mfiNow > 50) { mfiVote = 0.35 + (mfiNow - 50) / 60; mfiNote = 'MFI عند ' + Math.round(mfiNow) + ' — فوق 50، تدفق فلوس داخل'; }
      else if (mfiNow <= 20) { mfiVote = 0.35; mfiNote = 'MFI عند ' + Math.round(mfiNow) + ' — تحت 20 (تشبع بيع، ارتداد محتمل)'; }
      else { mfiVote = -0.35 - (50 - mfiNow) / 60; mfiNote = 'MFI عند ' + Math.round(mfiNow) + ' — تحت 50، تدفق فلوس خارج'; }
      mfiVote += clamp(slope / 12, -0.35, 0.35);
      if (mfiDiv.bull) { mfiVote += 0.35; mfiNote += ' + دايفرجنس صاعد'; }
      if (mfiDiv.bear) { mfiVote -= 0.35; mfiNote += ' + دايفرجنس هابط'; }
    }
    add('mfi', 'MFI 22 — تدفق الفلوس (صورتك)', mfiNow == null ? '—' : Math.round(mfiNow), 14, mfiVote, mfiNote);

    /* 4) Aroon — من صور كريم (طول 14) */
    var spreadA = aroonUp - aroonDn;
    var aroonVote = clamp(spreadA / 70, -1, 1);
    if (aroonUp >= 70 && aroonDn <= 30) aroonVote = clamp(aroonVote + 0.2, -1, 1);
    if (aroonDn >= 70 && aroonUp <= 30) aroonVote = clamp(aroonVote - 0.2, -1, 1);
    var aroonNote = 'صعود ' + Math.round(aroonUp) + ' · هبوط ' + Math.round(aroonDn) +
      (spreadA > 30 ? ' — قوة صاعدة' : spreadA < -30 ? ' — قوة هابطة' : ' — متقاربين');
    if (aroonUpPrev < aroonDnPrev && aroonUp > aroonDn) aroonNote += ' · تقاطع صاعد جديد';
    if (aroonDnPrev < aroonUpPrev && aroonDn > aroonUp) aroonNote += ' · تقاطع هابط جديد';
    add('aroon', 'Aroon 14 — صعود/هبوط (صورتك)', Math.round(aroonUp) + '/' + Math.round(aroonDn), 12, aroonVote, aroonNote);

    /* 5) MACD */
    var macdVote = (macdHist > 0 ? 0.6 : -0.6) + (macdHist >= macdHistPrev ? 0.4 : -0.4);
    add('macd', 'MACD 12/26/9', macdHist > 0 ? 'فوق' : 'تحت', 10, macdVote,
      macdHist > 0 ? (macdHist >= macdHistPrev ? 'فوق خط الإشارة وبيزيد' : 'فوق خط الإشارة بس بيقل')
        : (macdHist <= macdHistPrev ? 'تحت خط الإشارة وبينزل' : 'تحت خط الإشارة بس بيتحسن'));

    /* 6) RSI + دايفرجنس */
    var rsiVote = clamp((rsiNow - 50) / 20, -1, 1) * 0.7;
    var rsiNote = 'RSI عند ' + Math.round(rsiNow) + (rsiNow >= 70 ? ' — مشبع شرا' : rsiNow <= 30 ? ' — مشبع بيع' : ' — طبيعي');
    if (div.bull) { rsiVote += 0.3; rsiNote += ' + دايفرجنس صاعد'; }
    if (div.bear) { rsiVote -= 0.3; rsiNote += ' + دايفرجنس هابط'; }
    add('rsi', 'RSI 14 + دايفرجنس', Math.round(rsiNow), 8, rsiVote, rsiNote);

    /* 7) OBV — تأكيد الحجم */
    var obvVote = 0, obvNote = 'مفيش حجم كفاية';
    if (vol20 > 0 && ob.length > 21) {
      var obvDelta = ob[ob.length - 1] - ob[ob.length - 21];
      var norm = obvDelta / (vol20 * 20);
      obvVote = clamp(norm * 3, -1, 1);
      obvNote = 'OBV ' + (obvDelta > 0 ? 'صاعد' : 'هابط') + ' على 20 شمعة' +
        (volRatio > 1.2 ? ' · الحجم ' + Math.round(volRatio * 100) + '% من المتوسط' : '');
      if (volRatio > 1.3 && Math.abs(obvVote) < 0.4) obvNote += ' · الحجم مش مؤكد للحركة';
    }
    add('obv', 'OBV — تأكيد الحجم', obvVote > 0 ? '+' : obvVote < 0 ? '−' : '0', 10, obvVote, obvNote);

    /* 8) الهيكل + الموقع من الدعوم والمقاومات */
    var structVote = stct.dir * 0.7;
    var structNote = 'الهيكل: ' + stct.label;
    var nearRes = sr.resistances.length ? sr.resistances[0].p : null;
    var nearSup = sr.supports.length ? sr.supports[0].p : null;
    if (nearRes && (nearRes - price) < 0.6 * A) { structVote -= 0.4; structNote += ' · السعر لازق في مقاومة'; }
    if (nearSup && (price - nearSup) < 0.6 * A) { structVote += 0.4; structNote += ' · السعر على دعم'; }
    add('struct', 'الهيكل والدعوم/المقاومات', stct.dir > 0 ? 'صاعد' : stct.dir < 0 ? 'هابط' : 'عرضي', 10, structVote, structNote);

    /* 9) الإطار الأعلى */
    var mtfList = [];
    var mtfVote = 0, mtfNote = 'مفيش إطار أعلى متاح';
    if (opts.mtf && opts.mtf.length) {
      var sum = 0, cnt = 0;
      opts.mtf.forEach(function (m) {
        var q = m.bars && m.bars.length >= 40 ? quickBias(m.bars) : null;
        mtfList.push({ tf: m.tf, ar: m.ar || m.tf, bias: q ? q.bias : null, value: q ? q.value : 0 });
        if (q) { sum += q.value; cnt++; }
      });
      if (cnt) {
        mtfVote = clamp(sum / cnt, -1, 1);
        var top = mtfList[0];
        mtfNote = top.bias === 'up' ? 'الإطار ' + top.ar + ' صاعد — بيأكد'
          : top.bias === 'down' ? 'الإطار ' + top.ar + ' هابط — بيعارض'
            : 'الإطار ' + top.ar + ' عرضي — محايد';
      }
    }
    add('mtf', 'الإطار الزمني الأعلى', mtfList.length && mtfList[0].bias ? mtfList[0].bias : '—', 8, mtfVote, mtfNote);

    /* ---------- الحساب ---------- */
    var totalW = 0, totalPts = 0;
    components.forEach(function (c) { totalW += c.weight; totalPts += c.pts; });
    var net = totalW ? totalPts / totalW : 0;         // -1 .. 1
    var score = Math.round(clamp(50 + 50 * net, 0, 100));
    var dir = score >= 62 ? 'up' : score <= 38 ? 'down' : 'flat';
    var dirSign = dir === 'up' ? 1 : dir === 'down' ? -1 : 0;

    var agree = components.filter(function (c) { return dirSign && Math.sign(c.vote) === dirSign && Math.abs(c.vote) >= 0.15; });
    var against = components.filter(function (c) { return dirSign && Math.sign(c.vote) === -dirSign && Math.abs(c.vote) >= 0.15; });
    components.forEach(function (c) {
      c.side = !dirSign ? 'neutral' : (Math.sign(c.vote) === dirSign && Math.abs(c.vote) >= 0.15) ? 'with'
        : (Math.sign(c.vote) === -dirSign && Math.abs(c.vote) >= 0.15) ? 'against' : 'neutral';
    });

    /* ---------- الأسباب اللي بتمنع صفقة ---------- */
    var blockers = [];
    if (adxNow < 15) blockers.push('ADX ' + Math.round(adxNow) + ' — مفيش اتجاه، أي إشارة هنا ضوضاء');
    if (agree.length < 4) blockers.push('عوامل مؤيدة ' + agree.length + ' بس — الدمج محتاج 4 على الأقل');
    if (against.length >= 3) blockers.push(against.length + ' عوامل بتعارض القرار');
    if (mtfList.length && mtfList[0].bias && dirSign && mtfList[0].bias !== dir && mtfList[0].bias !== 'flat') {
      blockers.push('الإطار ' + mtfList[0].ar + ' عكس القرار — الإشارة على إطار واحد مش كفاية');
    }
    var verdictCode = dir === 'flat' || blockers.length ? 'no-trade' : dir === 'up' ? 'buy' : 'sell';

    /* ---------- الخطة ---------- */
    var plan = buildPlan({
      price: price, A: A, sr: sr, stct: stct, e20: e20v, dp: dp, mkt: mkt, tick: tick,
      dir: verdictCode === 'no-trade' ? (dir === 'flat' ? 'up' : dir) : dir,
      active: verdictCode !== 'no-trade',
      calc: calc, risk: opts.risk
    });

    var atrPct = price ? A / price * 100 : 0;
    var warnings = [];
    if (plan.rr != null && plan.rr < 1.5) warnings.push('المكافأة أقل من 1.5 ضعف المخاطرة — الصفقة مش تستاهل حتى لو الاتجاه صح');
    if (atrPct > 6) warnings.push('التقلب عالي (ATR ' + atrPct.toFixed(1) + '% من السعر) — قلل حجم المركز أو استنى');
    if (mkt === 'egx' && plan.band) {
      if (plan.t1 > plan.band.high) warnings.push('الهدف فوق حد الحركة اليومي (' + E.round(plan.band.high, dp) + ') — مش هيوصل النهاردة');
      if (plan.stop < plan.band.low) warnings.push('الوقف تحت حد الحركة اليومي — السهم ممكن يقفل على الحد وميوصلش للوقف');
    }

    return {
      ok: true,
      price: price, priceLive: priceLive, closedOnly: waitClose && calc.length !== bars.length,
      barT: last(calc).t, bars: calc.length,
      atr: A, atrPct: atrPct, adx: adxNow, pdi: pdi, ndi: ndi, rsi: rsiNow,
      mfi: { v: mfiNow, prev: mfiPrev, len: 22, hi: 80, mid: 50, lo: 20, available: mfiNow != null },
      aroon: { up: aroonUp, down: aroonDn, len: 14, spread: spreadA },
      obv: { vote: obvVote },
      ema: { e20: e20v, e50: e50v, e200: e200v },
      volRatio: volRatio,
      score: score, dir: dir, verdictCode: verdictCode,
      agree: agree.length, against: against.length,
      components: components, blockers: blockers, warnings: warnings,
      mtf: mtfList, plan: plan, dp: dp, market: mkt
    };
  }

  /* ---------- الخطة: دخول ووقف وأهداف من البيانات ---------- */
  function buildPlan(ctx) {
    var price = ctx.price, A = ctx.A, dp = ctx.dp, mkt = ctx.mkt, tick = ctx.tick || 0.01;
    var sr = ctx.sr, stct = ctx.stct;
    function r(v) { return Math.round(v / tick) * tick; }
    var out = {
      kind: 'long', entryLow: 0, entryHigh: 0, entryMid: 0, stop: 0, t1: 0, t2: 0,
      rr: null, basis: [], stopBasis: '', targetBasis: [], active: ctx.active, band: null, size: null
    };

    var sup = sr.supports.length ? sr.supports[0].p : null;
    var res = sr.resistances.length ? sr.resistances[0].p : null;
    var res2 = sr.resistances.length > 1 ? sr.resistances[1].p : null;
    var sup2 = sr.supports.length > 1 ? sr.supports[1].p : null;

    // حد الحركة اليومي في البورصة المصرية (±20%)
    if (mkt === 'egx' && ctx.calc && ctx.calc.length > 1) {
      var prevC = ctx.calc[ctx.calc.length - 2].c;
      out.band = { low: prevC * 0.8, high: prevC * 1.2, prev: prevC };
    }

    if (ctx.dir === 'down' && mkt === 'egx') {
      /* البورصة المصرية: مفيش بيع مكشوف. القرار الهبوطي = متشتريش، ولو حامل فده مستوى الخروج. */
      out.kind = 'exit';
      out.entryLow = r(price); out.entryHigh = r(price); out.entryMid = r(price);
      var invHigh = Math.min(stct.lastHigh || price + 1.5 * A, price + 2.5 * A);
      out.stop = r(invHigh + 0.3 * A);
      out.t1 = r(sup || price - 2 * A);
      out.t2 = r(sup2 || price - 3.5 * A);
      out.basis = ['السعر الحالي — الخروج من هنا أو على أي ارتداد لـ EMA20'];
      out.stopBasis = 'لو السعر قفل فوق أقرب قمة، سبب الهبوط بيبقى باطل — ساعتها القرار بيتلغى';
      out.targetBasis = ['أقرب دعم كمرجع للهبوط', 'الدعم اللي بعده'];
      out.rr = null;
      return out;
    }

    if (ctx.dir === 'down') {
      /* بيع — الأسواق العالمية */
      out.kind = 'short';
      var anchorS = null, basisS = [];
      if (res && res > price && res - price <= 3 * A) { anchorS = res; basisS.push('أقرب مقاومة ' + E.round(res, dp)); }
      if (ctx.e20 > price && (!anchorS || Math.abs(ctx.e20 - price) < Math.abs(anchorS - price))) {
        anchorS = ctx.e20; basisS.unshift('EMA20 ' + E.round(ctx.e20, dp));
      }
      if (!anchorS) { anchorS = price + 1.1 * A; basisS = ['مفيش مقاومة قريبة — المنطقة على 1.1×ATR فوق السعر']; }
      out.entryLow = r(Math.max(anchorS - 0.3 * A, price));
      out.entryHigh = r(anchorS + 0.3 * A);
      out.entryMid = (out.entryLow + out.entryHigh) / 2;
      var swHigh = stct.lastHigh || Math.max.apply(null, ctx.calc.slice(-30).map(function (b) { return b.h; }));
      var stopS = Math.max(swHigh + 0.3 * A, out.entryMid + 1.2 * A);
      if (stopS - out.entryMid > 3 * A) { stopS = out.entryMid + 3 * A; out.stopBasis = 'الوقف على 3×ATR — القمة بعيدة'; }
      else out.stopBasis = 'فوق أقرب قمة (' + E.round(swHigh, dp) + ') بـ 0.3×ATR';
      out.stop = r(stopS);
      var riskS = out.stop - out.entryMid;
      var cand1 = sup && sup < out.entryMid - 1.0 * riskS ? sup : null;
      out.t1 = r(cand1 || out.entryMid - 2 * riskS);
      out.t2 = r(sup2 && sup2 < out.t1 ? sup2 : out.entryMid - 3 * riskS);
      out.basis = basisS;
      out.targetBasis = ['هدف أول', 'هدف تاني'];
      out.rr = riskS > 0 ? (out.entryMid - out.t1) / riskS : null;
      return out;
    }

    /* شرا */
    out.kind = 'long';
    var cands = [];
    if (sup && sup < price - 0.1 * A) cands.push({ p: sup, why: 'أقرب دعم ' + E.round(sup, dp) });
    if (ctx.e20 && ctx.e20 < price - 0.1 * A) cands.push({ p: ctx.e20, why: 'EMA20 ' + E.round(ctx.e20, dp) });
    cands.sort(function (a, b) { return b.p - a.p; });
    var anchor, basis = [];
    if (cands.length && (price - cands[0].p) <= 3 * A) {
      anchor = cands[0].p; basis.push(cands[0].why);
      if (cands[1]) basis.push(cands[1].why);
    } else {
      anchor = price - 1.1 * A;
      basis.push('مفيش دعم قريب — المنطقة على 1.1×ATR تحت السعر');
    }
    out.entryLow = r(anchor - 0.3 * A);
    out.entryHigh = r(Math.min(anchor + 0.3 * A, price));
    if (out.entryHigh < out.entryLow) out.entryHigh = r(anchor);
    out.entryMid = (out.entryLow + out.entryHigh) / 2;
    var swLow = stct.lastLow || Math.min.apply(null, ctx.calc.slice(-30).map(function (b) { return b.l; }));
    var stopL = Math.min(swLow - 0.3 * A, out.entryMid - 1.2 * A);
    if (out.entryMid - stopL > 3 * A) { stopL = out.entryMid - 3 * A; out.stopBasis = 'الوقف على 3×ATR — القاع بعيد'; }
    else out.stopBasis = 'تحت أقرب قاع (' + E.round(swLow, dp) + ') بـ 0.3×ATR';
    out.stop = r(stopL);
    var riskL = out.entryMid - out.stop;
    out.t1 = r(res && res > out.entryMid + 1.0 * riskL ? res : out.entryMid + 2 * riskL);
    out.t2 = r(res2 && res2 > out.t1 ? res2 : out.entryMid + 3 * riskL);
    out.basis = basis;
    out.targetBasis = ['هدف أول', 'هدف تاني'];
    out.rr = riskL ? (out.t1 - out.entryMid) / riskL : null;

    // حجم المركز لو عنده رأس مال ومخاطرة محددة
    if (ctx.risk && ctx.risk.balance > 0 && riskL > 0) {
      var riskAmt = ctx.risk.balance * (ctx.risk.riskPct || 1) / 100;
      var shares = Math.floor(riskAmt / riskL);
      out.size = { shares: shares, amount: shares * out.entryMid, riskAmt: riskAmt };
    }
    return out;
  }

  root.MKT_CONFLUENCE = {
    mfi: mfi, aroon: aroon, obv: obv, divergence: divergence, quickBias: quickBias,
    analyze: analyze, buildPlan: buildPlan
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.MKT_CONFLUENCE;
})(typeof window !== 'undefined' ? window : this);
