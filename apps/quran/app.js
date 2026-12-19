/* تطبيق القرآن: 7 قراء، 114 سورة، تشغيل مع تخزين للسور للعمل بدون إنترنت.
   الصوت من mp3quran.net. */
(function () {
  'use strict';

  var SURAHS = window.SURAHS || [];
  var RECITERS = window.RECITERS || [];
  var CACHE = 'quran-audio-v1';
  var I = window.I;
  var CREDIT = '<div class="credit"><button class="credit-btn" data-act="about"><span>Developed by Kareem Gomaa</span></button></div>';
  var PREF = 'quran.pref.v1';

  var audio = new Audio();
  audio.preload = 'none';
  audio.style.display = 'none';
  document.body.appendChild(audio);

  var prefs = loadPrefs();
  var current = null;      // {surah, reciterId}
  var cached = {};         // url -> true
  var blobUrls = {};
  var pending = {};

  function loadPrefs() {
    try {
      var p = JSON.parse(localStorage.getItem(PREF) || '{}');
      if (!p.reciterId && RECITERS.length) p.reciterId = RECITERS[0].id;
      return p;
    } catch (e) { return { reciterId: RECITERS.length ? RECITERS[0].id : '' }; }
  }
  function savePrefs() { try { localStorage.setItem(PREF, JSON.stringify(prefs)); } catch (e) {} }
  function reciter() {
    return RECITERS.find(function (r) { return r.id === prefs.reciterId; }) || RECITERS[0];
  }
  function urlFor(surahN, reciterId) {
    var r = RECITERS.find(function (x) { return x.id === (reciterId || prefs.reciterId); }) || RECITERS[0];
    if (!r) return '';
    return r.base + String(surahN).padStart(3, '0') + '.mp3';
  }
  function contactHTML() {
    return '<div class="contact">' +
      '<a href="tel:+201126214046">' + I('phone') + ' +20 112 621 4046</a>' +
      '<a href="mailto:gomaa9914@gmail.com">' + I('mail') + ' gomaa9914@gmail.com</a>' +
      '<a href="https://www.youtube.com/@kareemgomaa11" target="_blank" rel="noopener">' + I('youtube') + ' youtube.com/@kareemgomaa11</a>' +
      /* مكان لينكدإن — يتحط هنا لما يجهز */
    '</div>';
  }
  function aboutHTML() {
    return '<div class="credit" style="border:0;margin:0;padding:2px 0"><span>Developed by Kareem Gomaa</span></div>' + contactHTML();
  }

  function fmt(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return m + ':' + String(s).padStart(2, '0');
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- العرض ---------- */
  var reciterSel = document.getElementById('reciterSel');
  RECITERS.forEach(function (r) {
    var o = document.createElement('option');
    o.value = r.id; o.textContent = r.name;
    reciterSel.appendChild(o);
  });
  reciterSel.value = prefs.reciterId;
  reciterSel.addEventListener('change', function () {
    prefs.reciterId = reciterSel.value;
    savePrefs();
    renderList();
    if (current) {
      // نفس السورة بصوت القارئ الجديد
      playSurah(current.n, true);
    }
  });

  document.getElementById('q').addEventListener('input', renderList);

  function renderList() {
    var q = (document.getElementById('q').value || '').trim();
    var list = SURAHS;
    if (q) {
      list = SURAHS.filter(function (s) {
        return s.ar.indexOf(q) !== -1 || String(s.n) === q || (s.en || '').toLowerCase().indexOf(q.toLowerCase()) !== -1;
      });
    }
    var html = '';
    if (!list.length) html = '<div class="empty">مفيش سورة بالاسم ده</div>';
    list.forEach(function (s) {
      var isCur = current && current.n === s.n;
      var isCached = !!cached[urlFor(s.n)];
      html += '<div class="surah' + (isCur ? ' active' : '') + '">' +
        '<div class="no">' + s.n + '</div>' +
        '<div class="info"><b>' + esc(s.ar) + '</b><span>' + s.ayahs + ' آية · ' + esc(s.type) +
        (isCached ? ' · <span class="off">متاحة بدون نت</span>' : '') + '</span></div>' +
        '<button class="play" data-play="' + s.n + '" aria-label="تشغيل ' + esc(s.ar) + '">' + (isCur && !audio.paused ? I('pause') : I('play')) + '</button>' +
        '</div>';
    });
    html += CREDIT;
    document.getElementById('view').innerHTML = html;
    document.getElementById('subLine').textContent = SURAHS.length + ' سورة · ' + (reciter() ? reciter().name : '');
  }

  /* ---------- التشغيل ---------- */
  function playSurah(n, force) {
    var s = SURAHS.find(function (x) { return x.n === n; });
    if (!s) return;
    var url = urlFor(n);
    if (current && current.n === n && !force && audio.src) {
      togglePlay();
      return;
    }
    current = { n: n, name: s.ar };
    document.getElementById('nowTitle').innerHTML = esc(s.ar) + '<small id="nowSub">' + esc(reciter().name) + '</small>';
    audio.pause();

    if (cached[url]) {
      getBlobUrl(url).then(function (u) {
        audio.src = u;
        audio.play().catch(function () {});
      });
    } else {
      audio.src = url;
      audio.play().catch(function (e) { setTitle('مش قادر يشغل: ' + (e && e.message ? e.message : '')); });
      cacheAudio(url);
    }
    updatePlayBtn();
    renderList();
  }

  function getBlobUrl(url) {
    if (blobUrls[url]) return Promise.resolve(blobUrls[url]);
    return caches.open(CACHE).then(function (c) { return c.match(url); }).then(function (res) {
      if (!res) return url;
      return res.blob().then(function (b) {
        blobUrls[url] = URL.createObjectURL(b);
        return blobUrls[url];
      });
    }).catch(function () { return url; });
  }

  function cacheAudio(url) {
    if (!('caches' in window) || cached[url] || pending[url]) return;
    pending[url] = true;
    fetch(url, { mode: 'cors' }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return caches.open(CACHE).then(function (c) { return c.put(url, res); });
    }).then(function () {
      cached[url] = true;
      pending[url] = false;
      renderList();
    }).catch(function () { pending[url] = false; });
  }

  function togglePlay() {
    if (!current) { playSurah(1); return; }
    if (audio.paused) audio.play().catch(function () {}); else audio.pause();
  }

  function updatePlayBtn() {
    document.getElementById('playBtn').innerHTML = audio.paused ? I('play') : I('pause');
  }

  function setTitle(t) {
    var el = document.getElementById('nowSub');
    if (el) el.textContent = t;
  }

  audio.addEventListener('play', updatePlayBtn);
  audio.addEventListener('pause', updatePlayBtn);
  audio.addEventListener('timeupdate', function () {
    var d = audio.duration || 0;
    document.getElementById('seekFill').style.width = d ? ((audio.currentTime / d) * 100) + '%' : '0%';
    document.getElementById('curTime').textContent = fmt(audio.currentTime);
    document.getElementById('durTime').textContent = fmt(d);
  });
  audio.addEventListener('ended', function () {
    if (current && current.n < 114) playSurah(current.n + 1);
    else updatePlayBtn();
  });
  audio.addEventListener('error', function () {
    setTitle('فيه مشكلة في التحميل — اتأكد من النت');
    updatePlayBtn();
  });

  document.getElementById('playBtn').addEventListener('click', togglePlay);
  document.getElementById('prevBtn').addEventListener('click', function () {
    if (current && current.n > 1) playSurah(current.n - 1);
  });
  document.getElementById('nextBtn').addEventListener('click', function () {
    if (current && current.n < 114) playSurah(current.n + 1);
  });
  document.getElementById('dlBtn').addEventListener('click', function () {
    if (!current) { alert('اختار سورة الأول'); return; }
    var url = urlFor(current.n);
    if (cached[url]) { alert('السورة متاحة بدون نت بالفعل'); return; }
    setTitle('جاري التحميل...');
    cacheAudio(url);
    var iv = setInterval(function () {
      if (cached[url]) { clearInterval(iv); setTitle('اتحملت — متاحة بدون نت'); }
    }, 500);
  });

  document.getElementById('seek').addEventListener('click', function (e) {
    var r = this.getBoundingClientRect();
    var x = e.clientX - r.left;
    // الشريط في واجهة عربية بيبدأ من اليمين
    var pct = Math.max(0, Math.min(1, 1 - (x / r.width)));
    if (audio.duration) audio.currentTime = pct * audio.duration;
  });

  document.getElementById('view').addEventListener('click', function (e) {
    var b = e.target.closest('[data-play]');
    if (!b) return;
    var n = Number(b.dataset.play);
    if (current && current.n === n) togglePlay();
    else playSurah(n);
  });

  /* ---------- السور المحفوظة ---------- */
  if ('caches' in window) {
    caches.open(CACHE).then(function (c) { return c.keys(); }).then(function (keys) {
      keys.forEach(function (req) { cached[req.url] = true; });
      renderList();
    }).catch(function () {});
  }

  var sheetBack = document.getElementById('sheetBack');
  var sheet = document.getElementById('sheet');
  function closeAbout() { sheetBack.classList.remove('open'); sheet.innerHTML = ''; }
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    if (el.dataset.act === 'about') {
      sheet.innerHTML = '<h3>عن التطبيق</h3>' + aboutHTML() +
        '<div class="actions" style="margin-top:14px"><button class="btn ghost" data-act="close-about">تمام</button></div>';
      sheetBack.classList.add('open');
    } else if (el.dataset.act === 'close-about') closeAbout();
  });
  sheetBack.addEventListener('click', function (e) { if (e.target === sheetBack) closeAbout(); });

  document.querySelectorAll('[data-i]').forEach(function (el) { el.innerHTML = I(el.getAttribute('data-i')); });
  updatePlayBtn();
  renderList();
})();
