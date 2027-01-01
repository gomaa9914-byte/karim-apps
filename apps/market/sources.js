/* مصدر البيانات الأونلاين: ملفات جاهزة على فرع market-data في نفس المستودع،
   بيحدّثها GitHub Action كل شوية من Yahoo Finance.
   ليه كده؟ لأن Yahoo مبيديش CORS، فالمتصفح مش يقدر ينده عليه مباشرة —
   لكن raw.githubusercontent.com بيدي CORS، فالتطبيق بيقرا ملف جاهز بدل ما ينده على المصدر.
   مفيش مفتاح ولا حساب، والملفات صغيرة: quotes.json للأسعار، وbars/<الرمز>.json للشموع. */
(function (root) {
  'use strict';

  var BASE = 'https://raw.githubusercontent.com/gomaa9914-byte/karim-apps/market-data/';
  var LSQ = 'mkt.feed.q.v2';
  var LSB = 'mkt.feed.bars.v2.';

  var feed = {
    quotes: null,      // {ID:{px,prev,cur,dp,t,bars,y}}
    at: 0,             // وقت آخر تحديث من المصدر (ms)
    delay: '',
    src: 'Yahoo Finance',
    miss: {},          // ID -> why
    bars: {},          // ID -> {bars, at}
    loadingQuotes: false,
    lastError: null,
    lastTry: 0
  };

  function readLS(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function writeLS(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  // استرجاع آخر نسخة محفوظة عشان التطبيق يفتح فورًا من غير نت
  (function restore() {
    var q = readLS(LSQ);
    if (q && q.q) {
      feed.quotes = q.q; feed.at = q.at || 0; feed.delay = q.delay || ''; feed.src = q.src || feed.src;
      if (q.miss) q.miss.forEach(function (m) { feed.miss[m.id] = m.why; });
    }
  })();

  function updatedAt() { return feed.at; }
  function has(id) { return !!(feed.quotes && feed.quotes[id]); }
  function quote(id) { return (feed.quotes && feed.quotes[id]) || null; }
  function missing(id) { return !!feed.miss[id]; }
  function barsOf(id) { return feed.bars[id] || null; }
  function isFresh(maxAgeMs) { return feed.at && (Date.now() - feed.at) < maxAgeMs; }

  function loadQuotes(force) {
    if (feed.loadingQuotes) return Promise.resolve(feed.quotes);
    if (!force && isFresh(4 * 60 * 1000)) return Promise.resolve(feed.quotes);
    feed.loadingQuotes = true;
    feed.lastTry = Date.now();
    return fetch(BASE + 'quotes.json?t=' + Math.floor(Date.now() / 60000), { mode: 'cors' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (j) {
        if (!j || !j.q) throw new Error('ملف غير متوقع');
        feed.quotes = j.q;
        feed.at = j.at || Date.now();
        feed.delay = j.delay || '';
        feed.src = j.src || 'Yahoo Finance';
        feed.miss = {};
        (j.miss || []).forEach(function (m) { feed.miss[m.id] = m.why || 'not_found'; });
        feed.lastError = null;
        writeLS(LSQ, { q: feed.quotes, at: feed.at, delay: feed.delay, src: feed.src, miss: j.miss || [] });
        return feed.quotes;
      })
      .catch(function (e) {
        feed.lastError = (e && e.message) ? e.message : 'خطأ';
        return feed.quotes;
      })
      .then(function (q) { feed.loadingQuotes = false; return q; });
  }

  function loadBars(id) {
    var have = feed.bars[id];
    if (have && isFresh(6 * 60 * 60 * 1000)) return Promise.resolve(have);
    var cached = readLS(LSB + id);
    if (cached && cached.bars && cached.bars.length) {
      feed.bars[id] = cached;
      if (cached.at && (Date.now() - cached.at) < 30 * 60 * 1000) return Promise.resolve(cached);
    }
    var file = 'bars/' + String(id).replace(/[^A-Za-z0-9._-]/g, '_') + '.json';
    return fetch(BASE + file, { mode: 'cors' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) {
        if (!j || !j.bars || !j.bars.length) throw new Error('ملف شموع فاضي');
        var bars = j.bars.map(function (b) {
          return { t: b[0] * 86400000, o: b[1], h: b[2], l: b[3], c: b[4], v: b[5] || 0 };
        });
        var tail = bars.slice(-30);
        var flat = tail.length > 5 && tail.every(function (b) { return b.c === tail[0].c; });
        var rec = { bars: bars, at: j.at || Date.now(), y: j.y, dead: flat };
        feed.bars[id] = rec;
        writeLS(LSB + id, rec);
        return rec;
      })
      .catch(function () { return have || null; });
  }

  root.MKT_FEED = {
    BASE: BASE,
    loadQuotes: loadQuotes, loadBars: loadBars,
    quote: quote, has: has, missing: missing, barsOf: barsOf,
    updatedAt: updatedAt, isFresh: isFresh,
    state: feed
  };
})(typeof window !== 'undefined' ? window : this);
