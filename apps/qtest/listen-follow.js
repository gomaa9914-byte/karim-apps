/* قسم الاستماع: تلاوة آية بآية مع متابعة الصفحة.
   الصوت من Al Quran Cloud CDN (cdn.islamic.network) — ملف لكل آية،
   فالصفحة تتبع الملف اللي شغال، من غير أي بيانات توقيت.
   قسم القراءة مش متأثر: ده كله جوه الاستماع. */
(function () {
  'use strict';

  var Q = window.QURAN;
  var MP = window.MUSHAF_PAGE;

  /* إصدارات الآية-بآية على cdn.islamic.network، مربوطة بقراء التطبيق */
  var EDITIONS = [
    [/alafasy/, 'ar.alafasy'],
    [/husarymujawwad|husary.*mujawwad/, 'ar.husarymujawwad'],
    [/husary/, 'ar.husary'],
    [/minshawimujawwad/, 'ar.minshawimujawwad'],
    [/minshawi/, 'ar.minshawi'],
    [/abdulbasit.*mujawwad/, 'ar.abdulsamad'],
    [/abdulbasit/, 'ar.abdulbasitmurattal'],
    [/sudais/, 'ar.abdurrahmaansudais'],
    [/maher/, 'ar.mahermuaiqly'],
    [/shaatree|shatri/, 'ar.shaatree'],
    [/hudhaify/, 'ar.hudhaify'],
    [/shuraym|shuraim/, 'ar.saoodshuraym'],
    [/ayyoub/, 'ar.muhammadayyoub'],
    [/jibreel/, 'ar.muhammadjibreel'],
    [/swoid|suwaid/, 'ar.aymanswoaid'],
    [/ajamy|ajmi/, 'ar.ahmedajamy'],
    [/basfar/, 'ar.abdullahbasfar'],
    [/rifai/, 'ar.hanirifai']
  ];

  var st = {
    on: false,
    vi: 0,          // فهرس الآية العام (0..6235)
    playing: false,
    follow: true,
    page: 1,
    edition: null,
    rate: 1
  };
  var el = null;    // <audio> خاص بالاستماع

  function audioEl() {
    if (!el) {
      el = new Audio();
      el.preload = 'auto';
      el.addEventListener('ended', function () { next(); });
      el.addEventListener('play', function () { st.playing = true; sync(); });
      el.addEventListener('pause', function () { st.playing = false; sync(); });
      el.addEventListener('error', function () { st.playing = false; sync(); setMsg('مش قادر يشغّل التلاوة — اتأكد من الاتصال'); });
    }
    return el;
  }

  function reciterServerSlug() {
    try {
      var r = window.RECITERS || [];
      var id = (JSON.parse(localStorage.getItem('quran.prefs') || '{}').reciter) || null;
      return null;
    } catch (e) { return null; }
  }

  /* الإصدار المتاح للقارئ المختار في التطبيق */
  function editionFor(reciter) {
    if (!reciter || !reciter.moshaf || !reciter.moshaf.length) return null;
    var server = reciter.moshaf[0].server || '';
    for (var i = 0; i < EDITIONS.length; i++) {
      if (EDITIONS[i][0].test(server)) return EDITIONS[i][1];
    }
    return null;
  }

  function pageOfVerse(vi) { return Q.m[vi][2]; }
  function surahOfVerse(vi) { return Q.m[vi][0]; }
  function ayahOfVerse(vi) { return Q.m[vi][1]; }

  function urlFor(vi, edition) {
    return 'https://cdn.islamic.network/quran/audio/128/' + edition + '/' + (vi + 1) + '.mp3';
  }

  function setMsg(t) {
    var m = document.getElementById('lfMsg');
    if (m) m.textContent = t || '';
  }

  function start(reciter) {
    var ed = editionFor(reciter);
    if (!ed) { setMsg('القارئ ده مش متاح آية بآية — استخدم مشغل السورة'); return false; }
    st.edition = ed;
    st.on = true;
    st.follow = true;
    // ابدأ من أول آية في الصفحة المعروضة حاليًا
    var page = MP.page();
    for (var i = 0; i < Q.m.length; i++) { if (Q.m[i][2] === page) { st.vi = i; break; } }
    st.page = pageOfVerse(st.vi);
    play();
    return true;
  }

  function stop() {
    st.on = false;
    st.playing = false;
    try { audioEl().pause(); audioEl().removeAttribute('src'); } catch (e) {}
  }

  function play() {
    var a = audioEl();
    a.src = urlFor(st.vi, st.edition);
    var p = a.play();
    if (p && p.catch) p.catch(function () { st.playing = false; sync(); });
  }

  function toggle() {
    var a = audioEl();
    if (!st.on) return;
    if (a.paused) { if (!a.src) play(); else a.play().catch(function () {}); }
    else a.pause();
  }

  function next() {
    if (st.vi >= Q.m.length - 1) { stop(); sync(); return; }
    st.vi++;
    if (st.follow) st.page = pageOfVerse(st.vi);
    play();
    sync();
  }

  function prev() {
    if (st.vi <= 0) return;
    st.vi--;
    if (st.follow) st.page = pageOfVerse(st.vi);
    play();
    sync();
  }

  /* قلب الصفحة بالإيد أثناء التلاوة: يوقف المتابعة عشان الصفحة تثبت مكانها،
     وزرار «متابعة التلاوة» يرجعها للآية اللي بتتقرا */
  function pageBy(d) {
    if (!st.on) return;
    st.follow = false;
    st.page = Math.max(1, Math.min(604, st.page + (Number(d) || 0)));
    var host = document.getElementById('lfPage');
    if (host) {
      MP.paint(st.page, 'lfPage');
      host.dataset.page = st.page;
      MP.highlightVerse(null, 'lfPage');
    }
    sync();
  }

  function jumpTo(vi) {
    st.vi = Math.max(0, Math.min(Q.m.length - 1, vi));
    st.page = pageOfVerse(st.vi);
    play();
    sync();
  }

  /* رسم الصفحة + تظليل الآية الحالية */
  function sync() {
    if (!st.on) return;
    var host = document.getElementById('lfPage');
    if (host) {
      if (Number(host.dataset.page) !== st.page) {
        MP.paint(st.page, 'lfPage');
        host.dataset.page = st.page;
      }
      MP.highlightVerse(st.vi, 'lfPage');
    }
    var t = document.getElementById('lfNow');
    if (t) {
      var s = (window.SURAHS || [])[surahOfVerse(st.vi) - 1] || {};
      t.textContent = (s.ar || ('سورة ' + surahOfVerse(st.vi))) + ' · ' + ayahOfVerse(st.vi);
    }
    var b = document.getElementById('lfPlayBtn');
    if (b) b.innerHTML = st.playing ? '❚❚' : '▶';
    var chip = document.getElementById('lfChip');
    if (chip) chip.hidden = st.follow;
    var pg = document.getElementById('lfPageNo');
    if (pg) pg.textContent = MP.arNum(st.page);
    var pg2 = document.getElementById('lfPg2');
    if (pg2) pg2.textContent = MP.arNum(st.page);
  }

  /* يُنادى من صفحة الاستماع بعد الرسم */
  function mount() {
    var host = document.getElementById('lfPage');
    if (!host) return;
    MP.paint(st.page, 'lfPage');
    host.dataset.page = st.page;
    MP.highlightVerse(st.vi, 'lfPage');
    sync();
  }

  function active() { return st.on; }
  function state() { return st; }

  /* زر/شريط التحكم */
  function barHTML() {
    return '<div class="lf-bar">' +
      '<button class="lf-btn" data-act="lf-prev" aria-label="الآية السابقة">⏮</button>' +
      '<button class="lf-btn lf-main" id="lfPlayBtn" data-act="lf-play" aria-label="تشغيل أو إيقاف">' + (st.playing ? '❚❚' : '▶') + '</button>' +
      '<button class="lf-btn" data-act="lf-next" aria-label="الآية التالية">⏭</button>' +
      '<div class="lf-now"><span id="lfNow"></span><small>صفحة <span id="lfPageNo"></span></small></div>' +
      '<button class="lf-chip" id="lfChip" data-act="lf-follow" hidden>متابعة التلاوة</button>' +
      '<button class="lf-close" data-act="lf-close" aria-label="إغلاق">✕</button>' +
      '</div>' +
      '<div class="lf-msg" id="lfMsg"></div>';
  }

  function panelHTML() {
    return '<div class="lf">' + barHTML() +
      '<div class="mnav lf-pnav">' +
        '<button class="btn sm ghost" data-act="lf-page-prev">السابقة</button>' +
        '<span class="mpg">صفحة <b id="lfPg2">' + MP.arNum(st.page) + '</b> / ' + MP.arNum(604) + '</span>' +
        '<button class="btn sm ghost" data-act="lf-page-next">التالية</button>' +
      '</div>' +
      MP.pageBox(st.page, 'lfPage') +
      '</div>';
  }

  window.LISTEN_FOLLOW = {
    start: start,
    stop: stop,
    toggle: toggle,
    next: next,
    prev: prev,
    pageBy: pageBy,
    jumpTo: jumpTo,
    mount: mount,
    sync: sync,
    active: active,
    state: state,
    panelHTML: panelHTML,
    editionFor: editionFor,
    pageOfVerse: pageOfVerse
  };
})();
