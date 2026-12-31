/* قسم الاستماع: تلاوة آية بآية مع متابعة الصفحة.
   الصوت من Al Quran Cloud CDN (cdn.islamic.network) — ملف لكل آية،
   فالصفحة تتبع الملف اللي شغال، من غير أي بيانات توقيت.
   قسم القراءة مش متأثر: ده كله جوه الاستماع. */
(function () {
  'use strict';

  var Q = window.QURAN;
  var MP = window.MUSHAF_PAGE;

  /* مصدر الآية-بآية لكل قارئ في التطبيق: everyayah.com، ملف mp3 لكل آية باسم SSSAAA.mp3.
     كل مجلد هنا اتأكدنا إن فيه 001001.mp3 و114006.mp3 فعلاً (اتجربوا بالشبكة).
     اللي مش في القايمة دي مفيش له تسجيل آية بآية في أي مصدر اتفحص
     (everyayah.com و islamic.network و quran.com) — ساعتها بنقولها له بصراحة. */
  var AYAH_SRC = {
    1: 'Ibrahim_Akhdar_32kbps',
    4: 'Abu_Bakr_Ash-Shaatree_128kbps',
    5: 'Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net',
    9: 'Ahmed_Neana_128kbps',
    10: 'Akram_AlAlaqimy_128kbps',
    21: 'Khaalid_Abdullaah_al-Qahtaanee_192kbps',
    24: 'khalefa_al_tunaiji_64kbps',
    30: 'Ghamadi_40kbps',
    31: 'Saood_ash-Shuraym_128kbps',
    32: 'Sahl_Yassin_128kbps',
    43: 'Salah_Al_Budair_128kbps',
    46: 'Salaah_AbdulRahman_Bukhatir_128kbps',
    51: { d: 'Abdul_Basit_Murattal_192kbps', j: 'Abdul_Basit_Mujawwad_128kbps' },
    54: 'Abdurrahmaan_As-Sudais_192kbps',
    59: 'Abdullah_Matroud_128kbps',
    60: 'Abdullah_Basfar_192kbps',
    62: 'Abdullaah_3awwaad_Al-Juhaynee_128kbps',
    67: 'Muhsin_Al_Qasim_192kbps',
    74: 'Hudhaify_128kbps',
    76: 'Ali_Jaber_64kbps',
    77: 'Ali_Hajjaj_AlSuesy_128kbps',
    81: 'Fares_Abbad_64kbps',
    86: 'Nasser_Alqatami_128kbps',
    87: 'Nabil_Rifa3i_48kbps',
    89: 'Hani_Rifai_192kbps',
    92: 'Yasser_Ad-Dussary_128kbps',
    102: 'MaherAlMuaiqly128kbps',
    106: 'Mohammad_al_Tablaway_128kbps',
    109: 'Muhammad_Ayyoub_128kbps',
    111: 'Muhammad_Jibreel_128kbps',
    112: { d: 'Minshawy_Murattal_128kbps', j: 'Minshawy_Mujawwad_192kbps', m: 'Minshawy_Teacher_128kbps' },
    115: 'Muhammad_AbdulKareem_128kbps',
    118: { d: 'Husary_128kbps', j: 'Husary_128kbps_Mujawwad', m: 'Husary_Muallim_128kbps' },
    121: 'mahmoud_ali_al_banna_32kbps',
    123: 'Alafasy_128kbps',
    125: 'Mustafa_Ismail_48kbps',
    152: 'Yaser_Salamah_128kbps',
    21203: 'Ayman_Sowaid_64kbps'
  };

  var st = {
    on: false,
    vi: 0,          // فهرس الآية العام (0..6235)
    playing: false,
    follow: true,
    page: 1,
    src: null,
    rate: 1
  };
  /* ٣ عناصر صوت: واحد شغال واتنين محضّرين للآيات اللي بعدها.
     كده لما الآية تخلص، اللي بعدها بتبقى متحملة وجاهزة، والانتقال بيبقى
     نداء تشغيل مش تحميل من الشبكة — من غير الفصلة اللي بين الآيات. */
  var POOL = [];
  var act = null;   // العنصر اللي شغال دلوقتي

  function mkEl() {
    var a = new Audio();
    a.preload = 'auto';
    a.addEventListener('ended', function () { if (a === act) next(); });
    /* التظليل والصفحة بيتحركوا لما الصوت يبدأ فعلاً، مش بمجرد استدعاء التشغيل */
    a.addEventListener('playing', function () { if (a === act) { st.playing = true; sync(); } });
    a.addEventListener('pause', function () { if (a === act) { st.playing = false; sync(); } });
    a.addEventListener('error', function () {
      if (a !== act) return;
      st.playing = false; sync();
      setMsg('مش قادر يشغّل التلاوة — اتأكد من الاتصال');
    });
    return a;
  }
  function pool() {
    if (!POOL.length) { POOL.push(mkEl()); POOL.push(mkEl()); POOL.push(mkEl()); }
    return POOL;
  }
  function slot(vi) { return pool()[vi % 3]; }
  function load(el, vi) {
    var u = urlFor(vi, st.src);
    if (el.dataset.url === u) return el;
    el.dataset.url = u;
    el.src = u;
    try { el.load(); } catch (e) {}
    return el;
  }
  /* تحميل الآيتين اللي بعد الحالية في الخلفية */
  function prefetch() {
    for (var k = 1; k <= 2; k++) {
      var vi = st.vi + k;
      if (vi >= Q.m.length) break;
      load(slot(vi), vi);
    }
  }
  function startAt(vi) {
    var el = slot(vi);
    load(el, vi);
    act = el;
    var p = el.play();
    if (p && p.catch) p.catch(function () { st.playing = false; sync(); });
    prefetch();
  }

  function reciterServerSlug() {
    try {
      var r = window.RECITERS || [];
      var id = (JSON.parse(localStorage.getItem('quran.prefs') || '{}').reciter) || null;
      return null;
    } catch (e) { return null; }
  }

  /* نوع التلاوة من اسم المصحف: مجود / معلم / مرتل */
  function styleOf(moshaf) {
    var n = (moshaf && moshaf.name) || '';
    if (n.indexOf('مجود') >= 0) return 'j';
    if (n.indexOf('معلم') >= 0) return 'm';
    return 'd';
  }
  /* كل مصادرنا حفص عن عاصم: لو المصحف المختار رواية تانية مش بنخدع المستخدم */
  function isHafs(moshaf) {
    if (!moshaf || !moshaf.name) return true;
    return moshaf.name.indexOf('حفص') >= 0;
  }
  /* مصدر الآية-بآية للقارئ، أو null لو مفيش */
  function sourceFor(reciter, moshaf) {
    if (!reciter) return null;
    var v = AYAH_SRC[reciter.id];
    if (!v) return null;
    if (!moshaf) moshaf = (reciter.moshaf && reciter.moshaf[0]) || null;
    if (!isHafs(moshaf)) return null;
    var folder = typeof v === 'string' ? v : (v[styleOf(moshaf)] || v.d || null);
    return folder ? { kind: 'everyayah', folder: folder } : null;
  }
  /* أول مصحف حفص للقارئ (فهرسه)، أو -1 */
  function hafsIdx(reciter) {
    if (!reciter || !reciter.moshaf) return -1;
    for (var i = 0; i < reciter.moshaf.length; i++) {
      if (isHafs(reciter.moshaf[i]) && sourceFor(reciter, reciter.moshaf[i])) return i;
    }
    return -1;
  }
  function supports(reciter, moshaf) { return !!sourceFor(reciter, moshaf); }

  function pageOfVerse(vi) { return Q.m[vi][2]; }
  function surahOfVerse(vi) { return Q.m[vi][0]; }
  function ayahOfVerse(vi) { return Q.m[vi][1]; }

  function pad3(n) { n = String(n); while (n.length < 3) n = '0' + n; return n; }
  function urlFor(vi, src) {
    var v = Q.m[vi];
    return 'https://everyayah.com/data/' + encodeURIComponent(src.folder) + '/' + pad3(v[0]) + pad3(v[1]) + '.mp3';
  }

  function setMsg(t) {
    var m = document.getElementById('lfMsg');
    if (m) m.textContent = t || '';
  }

  function start(reciter, moshaf) {
    var src = sourceFor(reciter, moshaf);
    if (!src) { setMsg('القارئ ده مالوش تسجيل آية بآية'); return false; }
    st.src = src;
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
    for (var i = 0; i < POOL.length; i++) { try { POOL[i].pause(); } catch (e) {} }
    act = null;
  }

  function play() { startAt(st.vi); }

  function toggle() {
    if (!st.on) return;
    if (!act) { startAt(st.vi); return; }
    if (act.paused) { var p = act.play(); if (p && p.catch) p.catch(function () {}); }
    else act.pause();
  }

  function next() {
    if (st.vi >= Q.m.length - 1) { stop(); sync(); return; }
    st.vi++;
    if (st.follow) st.page = pageOfVerse(st.vi);
    /* العنصر ده اتحضّر قبل ما الآية تخلص، فالتشغيل بيبدأ على طول */
    startAt(st.vi);
  }

  function prev() {
    if (st.vi <= 0) return;
    st.vi--;
    if (st.follow) st.page = pageOfVerse(st.vi);
    startAt(st.vi);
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
    startAt(st.vi);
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
    sourceFor: sourceFor,
    supports: supports,
    hafsIdx: hafsIdx,
    pageOfVerse: pageOfVerse
  };
})();
