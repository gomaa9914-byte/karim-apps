(function () {
  var APPS = {
    quran: { title: 'نور القرآن', src: 'apps/quran/index.html' },
    study: { title: 'نجوم المذاكرة', src: 'apps/study/index.html' },
    business: { title: 'ستوك', src: 'apps/business/index.html' },
    ai: { title: 'المساعد الذكي', src: 'apps/ai/index.html' },
    shop: { title: 'متجري', src: 'apps/shop/index.html' },
    market: { title: 'شارت', src: 'apps/market/index.html' },
    platform: { title: 'المنظومة', src: 'apps/platform/index.html' }
  };

  var home = document.getElementById('home');
  var wrap = document.getElementById('frameWrap');
  var titleEl = document.getElementById('appTitle');
  var frames = {};

  function route() {
    var hash = (location.hash || '#/').replace(/^#\/?/, '').replace(/\/$/, '');
    var key = APPS[hash] ? hash : null;

    document.querySelectorAll('.tab').forEach(function (t) {
      t.classList.toggle('active', (t.dataset.route === 'home' && !key) || t.dataset.route === key);
    });

    document.body.classList.toggle('in-app', !!key);

    if (!key) {
      home.hidden = false;
      wrap.hidden = true;
      titleEl.textContent = 'تطبيقاتي';
      document.title = 'تطبيقاتي';
      return;
    }

    home.hidden = true;
    wrap.hidden = false;
    titleEl.textContent = APPS[key].title;
    document.title = APPS[key].title;

    Object.keys(frames).forEach(function (k) {
      frames[k].style.display = (k === key) ? 'block' : 'none';
    });

    if (!frames[key]) {
      var f = document.createElement('iframe');
      f.src = APPS[key].src;
      f.title = APPS[key].title;
      f.setAttribute('allow', 'camera; microphone; clipboard-write');
      f.style.display = 'block';
      wrap.appendChild(f);
      frames[key] = f;
    }
  }

  // رسم الأيقونات
  document.querySelectorAll('[data-i]').forEach(function (el) {
    el.innerHTML = window.I(el.getAttribute('data-i'));
  });

  window.addEventListener('hashchange', route);
  route();

  // زر التثبيت (Chrome على أندرويد)
  var installBtn = document.getElementById('installBtn');
  var deferred = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
    installBtn.hidden = false;
  });
  installBtn.addEventListener('click', function () {
    if (!deferred) return;
    deferred.prompt();
    deferred.userChoice.then(function () { deferred = null; installBtn.hidden = true; });
  });
  window.addEventListener('appinstalled', function () { installBtn.hidden = true; });

  var swOK = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if ('serviceWorker' in navigator && swOK) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
