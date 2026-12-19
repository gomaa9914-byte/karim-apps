/* تطبيق مدرستي: مهام، نقاط، مكافآت، ولوحة للوالدين.
   كل البيانات محفوظة على الموبايل (localStorage) ومش بتروح لأي مكان. */
(function () {
  'use strict';

  var KEY = 'study.v1';
  var I = window.I;
  var CREDIT = '<div class="credit"><button class="credit-btn" data-act="about"><span>Developed by Kareem Gomaa</span></button></div>';

  var ICO_CHOICES = [
    ['book', 'كتاب'], ['pen', 'قلم'], ['letters', 'حروف'], ['calc', 'حساب'],
    ['flask', 'علوم'], ['heart', 'قلب'], ['star', 'نجمة'], ['gift', 'هدية'],
    ['candy', 'حلويات'], ['film', 'فيلم'], ['gamepad', 'لعبة'], ['ticket', 'خروجة'],
    ['money', 'فلوس'], ['cart', 'تسوق'], ['bell', 'تنبيه'], ['box', 'صندوق']
  ];

  function icoOptions(sel) {
    return ICO_CHOICES.map(function (c) {
      return '<option value="' + c[0] + '"' + (c[0] === sel ? ' selected' : '') + '>' + c[1] + '</option>';
    }).join('');
  }

  var DEFAULTS = {
    child: 'يا بطل',
    points: 0,
    streak: { last: null, count: 0 },
    done: {},
    subjects: [
      { id: 's1', name: 'قرآن', ico: 'book', tasks: [
        { id: 't1', title: 'تسميع السورة', points: 10 },
        { id: 't2', title: 'مراجعة الحفظ', points: 5 }
      ]},
      { id: 's2', name: 'عربي', ico: 'pen', tasks: [
        { id: 't3', title: 'قراءة صفحة بصوت عالي', points: 5 },
        { id: 't4', title: 'كتابة الواجب', points: 10 }
      ]},
      { id: 's3', name: 'إنجليزي', ico: 'letters', tasks: [
        { id: 't5', title: '٥ كلمات جديدة', points: 5 },
        { id: 't6', title: 'سماع وترديد', points: 5 }
      ]},
      { id: 's4', name: 'رياضيات', ico: 'calc', tasks: [
        { id: 't7', title: 'حل الواجب', points: 10 },
        { id: 't8', title: 'جدول الضرب', points: 5 }
      ]},
      { id: 's5', name: 'علوم', ico: 'flask', tasks: [
        { id: 't9', title: 'مذاكرة الدرس', points: 5 }
      ]},
      { id: 's6', name: 'سلوك حلو', ico: 'heart', tasks: [
        { id: 't10', title: 'ترتيب غرفتي', points: 5 },
        { id: 't11', title: 'أساعد ماما', points: 5 }
      ]}
    ],
    rewards: [
      { id: 'r1', name: 'حاجة حلوة', ico: 'candy', cost: 20 },
      { id: 'r2', name: 'فيلم كرتون', ico: 'film', cost: 40 },
      { id: 'r3', name: 'كتاب جديد', ico: 'book', cost: 80 },
      { id: 'r4', name: 'لعبة جديدة', ico: 'gamepad', cost: 120 },
      { id: 'r5', name: 'خروجة وفيسحة', ico: 'ticket', cost: 150 }
    ],
    claims: [],
    log: [],
    pin: '1234',
    version: 1
  };

  var state = load();
  var view = 'tasks';
  var unlocked = false;

  function contactHTML() {
    return '<div class="contact">' +
      '<a href="tel:+201126214046">' + I('phone') + ' +20 112 621 4046</a>' +
      '<a href="mailto:gomaa9914@gmail.com">' + I('mail') + ' gomaa9914@gmail.com</a>' +
      /* مكان لينكدإن — يتحط هنا لما يجهز */
    '</div>';
  }
  function aboutHTML() {
    return '<div class="credit" style="border:0;margin:0;padding:2px 0"><span>Developed by Kareem Gomaa</span></div>' + contactHTML();
  }

  function uid(p) { return p + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3); }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return JSON.parse(JSON.stringify(DEFAULTS));
      var s = JSON.parse(raw);
      // دمج آمن مع أي حقول جديدة
      var base = JSON.parse(JSON.stringify(DEFAULTS));
      Object.keys(base).forEach(function (k) { if (s[k] === undefined) s[k] = base[k]; });
      if (!Array.isArray(s.subjects)) s.subjects = base.subjects;
      if (!Array.isArray(s.rewards)) s.rewards = base.rewards;
      if (!Array.isArray(s.claims)) s.claims = [];
      if (!Array.isArray(s.log)) s.log = [];
      if (!s.streak) s.streak = { last: null, count: 0 };
      if (!s.done) s.done = {};
      (s.subjects || []).forEach(function (x) { if (!x.ico) x.ico = 'book'; });
      (s.rewards || []).forEach(function (x) { if (!x.ico) x.ico = 'gift'; });
      (s.claims || []).forEach(function (x) { if (!x.ico) x.ico = 'gift'; });
      return s;
    } catch (e) {
      return JSON.parse(JSON.stringify(DEFAULTS));
    }
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  function todayKey(d) {
    d = d || new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }
  function dayBefore(key) {
    var p = key.split('-').map(Number);
    var d = new Date(p[0], p[1] - 1, p[2]);
    d.setDate(d.getDate() - 1);
    return todayKey(d);
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(n) { return Number(n || 0).toLocaleString('en-US'); }

  function doneToday() {
    var k = todayKey();
    if (!state.done[k]) state.done[k] = {};
    return state.done[k];
  }

  function isDone(taskId) { return !!doneToday()[taskId]; }

  function addPoints(n, reason) {
    state.points = Math.max(0, state.points + n);
    state.log.unshift({ at: Date.now(), points: n, reason: reason });
    state.log = state.log.slice(0, 200);
  }

  function touchStreak() {
    var t = todayKey();
    if (state.streak.last === t) return;
    state.streak.count = (state.streak.last === dayBefore(t)) ? (state.streak.count || 0) + 1 : 1;
    state.streak.last = t;
  }

  function toggleTask(subjectId, taskId) {
    var subj = state.subjects.find(function (s) { return s.id === subjectId; });
    if (!subj) return;
    var task = subj.tasks.find(function (t) { return t.id === taskId; });
    if (!task) return;
    var dt = doneToday();
    if (dt[taskId]) {
      delete dt[taskId];
      addPoints(-task.points, 'تراجع عن: ' + task.title);
    } else {
      dt[taskId] = true;
      addPoints(task.points, task.title);
      touchStreak();
    }
    save();
    render();
  }

  function nextReward() {
    var sorted = state.rewards.slice().sort(function (a, b) { return a.cost - b.cost; });
    for (var i = 0; i < sorted.length; i++) if (sorted[i].cost > state.points) return sorted[i];
    return sorted.length ? sorted[sorted.length - 1] : null;
  }

  function render() {
    document.getElementById('pointsBadge').innerHTML = I('star') + ' ' + num(state.points);
    var d = new Date();
    var days = ['الأحد', 'الاتنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    var months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    document.getElementById('dateLine').textContent = state.child + ' · ' + days[d.getDay()] + ' ' + d.getDate() + ' ' + months[d.getMonth()];

    document.querySelectorAll('#seg button').forEach(function (b) {
      b.classList.toggle('on', b.dataset.view === view);
    });

    var v = document.getElementById('view');
    if (view === 'tasks') v.innerHTML = viewTasks();
    else if (view === 'rewards') v.innerHTML = viewRewards();
    else v.innerHTML = unlocked ? viewParent() : viewLock();
  }

  function viewTasks() {
    var dt = doneToday();
    var total = 0, done = 0;
    state.subjects.forEach(function (s) {
      s.tasks.forEach(function (t) { total++; if (dt[t.id]) done++; });
    });

    var nr = nextReward();
    var pct = 0, txt = '';
    if (nr) {
      var from = 0;
      var sorted = state.rewards.slice().sort(function (a, b) { return a.cost - b.cost; });
      for (var i = 0; i < sorted.length; i++) {
        if (sorted[i].cost <= state.points) from = sorted[i].cost;
      }
      var span = Math.max(1, nr.cost - from);
      pct = Math.min(100, Math.round(((state.points - from) / span) * 100));
      txt = 'فاضل ' + num(Math.max(0, nr.cost - state.points)) + ' نقطة على ' + I(nr.ico || 'gift') + ' ' + esc(nr.name);
    } else {
      pct = 100; txt = 'مفيش مكافآت متاحة، خلي ماما تضيف';
    }

    var html = '';
    html += '<div class="hero">';
    html += '<div class="pts">' + num(state.points) + ' <small>نقطة</small></div>';
    html += '<div class="streak">' + I('flame') + ' ' + num(state.streak.count || 0) + ' يوم ورا بعض · خلصت ' + done + ' من ' + total + ' مهمة النهاردة</div>';
    html += '<div class="bar"><i style="width:' + pct + '%"></i></div>';
    html += '<div class="streak">' + txt + '</div>';
    html += '</div>';

    if (!state.subjects.length) {
      html += '<div class="empty">مفيش مواد لسه.<br>افتح "للوالدين" وزوّد المواد والمهام.</div>';
    }

    state.subjects.forEach(function (s) {
      html += '<div class="subject">';
      html += '<div class="subject-h"><span class="sh-ico">' + I(s.ico || 'book') + '</span><span>' + esc(s.name) + '</span></div>';
      if (!s.tasks.length) html += '<div class="mini" style="margin:0 4px 8px">مفيش مهام في المادة دي</div>';
      s.tasks.forEach(function (t) {
        var dn = !!dt[t.id];
        html += '<div class="task' + (dn ? ' done' : '') + '">' +
          '<button class="tick" data-act="toggle" data-subject="' + s.id + '" data-task="' + t.id + '" aria-label="' + (dn ? 'تراجع' : 'خلصت') + '">' + (dn ? I('check') : I('circle')) + '</button>' +
          '<div class="t-name">' + esc(t.title) + '</div>' +
          '<div class="t-pts">+' + num(t.points) + '</div>' +
          '</div>';
      });
      html += '</div>';
    });
    html += CREDIT;
    return html;
  }

  function viewRewards() {
    var html = '';
    html += '<div class="card"><div class="row between"><div><b>رصيدك</b><div class="mini">كل ما تخلص مهام أكتر، تقدر تاخد مكافآت أحلى</div></div>' +
      '<div class="badge gold">' + I('star') + ' ' + num(state.points) + '</div></div></div>';

    var pending = state.claims.filter(function (c) { return c.status === 'pending'; });
    if (pending.length) {
      html += '<div class="card"><h2>طلبات مستنية موافقة</h2>';
      pending.forEach(function (c) {
        html += '<div class="claim"><span class="big-ico">' + I(c.ico || 'gift') + '</span>' +
          '<div class="grow"><div style="font-weight:700">' + esc(c.name) + '</div>' +
          '<div class="mini">' + num(c.cost) + ' نقطة · مستنية ماما توافق</div></div>' +
          '<span class="badge">' + I('bell') + ' مستنية</span></div>';
      });
      html += '</div>';
    }

    html += '<div class="card"><h2>اختار مكافأتك</h2>';
    if (!state.rewards.length) html += '<div class="empty">مفيش مكافآت. ماما تضيفها من "للوالدين".</div>';
    state.rewards.slice().sort(function (a, b) { return a.cost - b.cost; }).forEach(function (r) {
      var can = state.points >= r.cost;
      var already = pending.some(function (c) { return c.rewardId === r.id; });
      html += '<div class="reward' + (can ? '' : ' locked') + '">' +
        '<span class="r-ico">' + I(r.ico || 'gift') + '</span>' +
        '<div class="r-name">' + esc(r.name) + '<div class="mini">' + num(r.cost) + ' نقطة</div></div>' +
        '<button class="btn sm ' + (can ? 'gold' : 'ghost') + '" data-act="claim" data-reward="' + r.id + '"' +
        (can && !already ? '' : ' disabled') + '>' + (already ? 'مستنية' : (can ? 'أطلبها' : 'ناقص')) + '</button>' +
        '</div>';
    });
    html += '</div>';
    html += CREDIT;
    return html;
  }

  function viewLock() {
    return '<div class="card center" style="margin-top:18px">' +
      '<div class="lock-ico">' + I('lock') + '</div>' +
      '<h2>لوحة الوالدين</h2>' +
      '<div class="mini" style="margin-bottom:14px">اكتب الرقم السري (الافتراضي 1234)</div>' +
      '<label class="field"><input id="pinInput" type="password" inputmode="numeric" placeholder="••••" autocomplete="off"></label>' +
      '<button class="btn primary block" data-act="unlock">فتح</button>' +
      '<div class="mini" id="pinErr" style="color:#ff9d9d;margin-top:8px;min-height:16px"></div>' +
      '</div>';
  }

  function viewParent() {
    var html = '';
    html += '<div class="card"><h2>الاسم والرصيد</h2>' +
      '<label class="field"><span>اسم الطفل/الطفلة</span><input id="childName" value="' + esc(state.child) + '"></label>' +
      '<div class="row" style="margin-bottom:10px"><button class="btn sm" data-act="save-child">حفظ الاسم</button>' +
      '<button class="btn sm ghost" data-act="pts" data-delta="5">+5</button>' +
      '<button class="btn sm ghost" data-act="pts" data-delta="-5">-5</button>' +
      '<span class="badge gold">' + I('star') + ' ' + num(state.points) + '</span></div>' +
      '<div class="mini">تعديل النقاط يدوي لو حصلت مكافأة أو خصم من برة التطبيق.</div></div>';

    html += '<div class="card"><h2>طلبات المكافآت</h2>';
    var pending = state.claims.filter(function (c) { return c.status === 'pending'; });
    if (!pending.length) html += '<div class="mini">مفيش طلبات مستنية.</div>';
    pending.forEach(function (c) {
      html += '<div class="claim"><span class="big-ico">' + I(c.ico || 'gift') + '</span>' +
        '<div class="grow"><div style="font-weight:700">' + esc(c.name) + '</div><div class="mini">' + num(c.cost) + ' نقطة</div></div>' +
        '<button class="btn sm primary" data-act="approve" data-claim="' + c.id + '">موافقة</button>' +
        '<button class="btn sm danger" data-act="reject" data-claim="' + c.id + '">رفض</button></div>';
    });
    html += '</div>';

    html += '<div class="card"><h2>المواد والمهام</h2>';
    state.subjects.forEach(function (s) {
      html += '<div style="margin-bottom:12px"><div class="row between" style="margin-bottom:6px">' +
        '<b>' + I(s.ico || 'book') + ' ' + esc(s.name) + '</b>' +
        '<button class="btn sm danger" data-act="del-subject" data-subject="' + s.id + '">حذف المادة</button></div>';
      s.tasks.forEach(function (t) {
        html += '<div class="row between" style="padding:6px 0;border-top:1px solid var(--line)">' +
          '<span class="grow">' + esc(t.title) + ' <span class="mini">(' + num(t.points) + ' نقطة)</span></span>' +
          '<button class="btn sm ghost" data-act="del-task" data-subject="' + s.id + '" data-task="' + t.id + '">' + I('close') + '</button></div>';
      });
      html += '<div class="row" style="margin-top:8px;gap:6px">' +
        '<input placeholder="مهمة جديدة" id="nt-' + s.id + '" style="flex:2">' +
        '<input placeholder="نقاط" id="np-' + s.id + '" inputmode="numeric" style="flex:1;min-width:64px">' +
        '<button class="btn sm primary" data-act="add-task" data-subject="' + s.id + '">+</button></div>';
      html += '</div>';
    });
    html += '<div class="divider"></div><div class="row" style="gap:6px">' +
      '<input placeholder="اسم مادة جديدة" id="newSubjectName" style="flex:2">' +
      '<select id="newSubjectIco" style="flex:1;min-width:92px">' + icoOptions('book') + '</select>' +
      '<button class="btn sm primary" data-act="add-subject">+</button></div></div>';

    html += '<div class="card"><h2>المكافآت</h2>';
    state.rewards.forEach(function (r) {
      html += '<div class="row between" style="padding:6px 0;border-top:1px solid var(--line)">' +
        '<span class="grow">' + I(r.ico || 'gift') + ' ' + esc(r.name) + ' <span class="mini">(' + num(r.cost) + ' نقطة)</span></span>' +
        '<button class="btn sm ghost" data-act="del-reward" data-reward="' + r.id + '">' + I('close') + '</button></div>';
    });
    html += '<div class="row" style="margin-top:8px;gap:6px">' +
      '<input placeholder="مكافأة جديدة" id="newRewardName" style="flex:2">' +
      '<select id="newRewardIco" style="flex:1;min-width:92px">' + icoOptions('gift') + '</select>' +
      '<input placeholder="نقاط" id="newRewardCost" inputmode="numeric" style="flex:1;min-width:64px">' +
      '<button class="btn sm primary" data-act="add-reward">+</button></div></div>';

    html += '<div class="card"><h2>آخر الحركات</h2>';
    if (!state.log.length) html += '<div class="mini">لسه مفيش حركات.</div>';
    state.log.slice(0, 12).forEach(function (l) {
      var d = new Date(l.at);
      html += '<div class="row between small" style="padding:4px 0"><span class="grow ellipsis">' + esc(l.reason) + '</span>' +
        '<span class="' + (l.points >= 0 ? 'badge green' : 'badge red') + '">' + (l.points >= 0 ? '+' : '') + num(l.points) + '</span>' +
        '<span class="mini">' + d.getDate() + '/' + (d.getMonth() + 1) + '</span></div>';
    });
    html += '</div>';

    html += '<div class="card"><h2>الإعدادات</h2>' +
      '<label class="field"><span>الرقم السري الجديد للوالدين</span><input id="newPin" inputmode="numeric" placeholder="4 أرقام" maxlength="8"></label>' +
      '<button class="btn sm" data-act="save-pin">حفظ الرقم السري</button>' +
      '<div class="divider"></div>' +
      '<button class="btn sm danger" data-act="reset">مسح كل البيانات والرجوع للافتراضي</button>' +
      '<div class="mini" style="margin-top:8px">البيانات كلها على الموبايل بس. مسح بيانات المتصفح بيمسحها.</div></div>';
    html += CREDIT;
    return html;
  }

  /* ------- الأحداث ------- */
  document.getElementById('seg').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-view]');
    if (!b) return;
    view = b.dataset.view;
    render();
  });

  document.getElementById('view').addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var act = el.dataset.act;

    if (act === 'toggle') { toggleTask(el.dataset.subject, el.dataset.task); return; }

    if (act === 'claim') {
      var r = state.rewards.find(function (x) { return x.id === el.dataset.reward; });
      if (!r || state.points < r.cost) return;
      if (state.claims.some(function (c) { return c.rewardId === r.id && c.status === 'pending'; })) return;
      state.claims.unshift({ id: uid('c'), rewardId: r.id, name: r.name, ico: r.ico, cost: r.cost, status: 'pending', at: Date.now() });
      save();
      render();
      toast('طلبك اتبعت لماما');
      return;
    }

    if (act === 'unlock') {
      var pin = (document.getElementById('pinInput') || {}).value || '';
      if (pin === state.pin) { unlocked = true; render(); }
      else {
        var err = document.getElementById('pinErr');
        if (err) err.textContent = 'الرقم غلط، جرب تاني';
      }
      return;
    }

    if (act === 'save-child') {
      var nm = (document.getElementById('childName') || {}).value || '';
      state.child = nm.trim() || 'يا بطل';
      save(); render(); return;
    }

    if (act === 'pts') {
      addPoints(Number(el.dataset.delta || 0), 'تعديل يدوي من الوالدين');
      save(); render(); return;
    }

    if (act === 'approve') {
      var c = state.claims.find(function (x) { return x.id === el.dataset.claim; });
      if (c && c.status === 'pending') {
        if (state.points < c.cost) { alert('النقاط مش كفاية للموافقة على المكافأة دي.'); return; }
        c.status = 'approved';
        addPoints(-c.cost, 'مكافأة: ' + c.name);
        save(); render();
      }
      return;
    }

    if (act === 'reject') {
      var c2 = state.claims.find(function (x) { return x.id === el.dataset.claim; });
      if (c2 && c2.status === 'pending') { c2.status = 'rejected'; save(); render(); }
      return;
    }

    if (act === 'del-subject') {
      if (!confirm('حذف المادة وكل مهامها؟')) return;
      state.subjects = state.subjects.filter(function (s) { return s.id !== el.dataset.subject; });
      save(); render(); return;
    }

    if (act === 'del-task') {
      var sid = el.dataset.subject;
      var subj = state.subjects.find(function (s) { return s.id === sid; });
      if (!subj) return;
      subj.tasks = subj.tasks.filter(function (t) { return t.id !== el.dataset.task; });
      save(); render(); return;
    }

    if (act === 'add-task') {
      var sid2 = el.dataset.subject;
      var s2 = state.subjects.find(function (s) { return s.id === sid2; });
      var nameEl = document.getElementById('nt-' + sid2);
      var ptsEl = document.getElementById('np-' + sid2);
      var name = (nameEl && nameEl.value || '').trim();
      var pts = Number(ptsEl && ptsEl.value || 0);
      if (!name) return;
      s2.tasks.push({ id: uid('t'), title: name, points: pts > 0 ? Math.round(pts) : 5 });
      save(); render(); return;
    }

    if (act === 'add-subject') {
      var nmEl = document.getElementById('newSubjectName');
      var emEl = document.getElementById('newSubjectIco');
      var nm2 = (nmEl && nmEl.value || '').trim();
      if (!nm2) return;
      state.subjects.push({ id: uid('s'), name: nm2, ico: (emEl && emEl.value) || 'book', tasks: [] });
      save(); render(); return;
    }

    if (act === 'del-reward') {
      if (!confirm('حذف المكافأة؟')) return;
      state.rewards = state.rewards.filter(function (r2) { return r2.id !== el.dataset.reward; });
      save(); render(); return;
    }

    if (act === 'add-reward') {
      var rn = document.getElementById('newRewardName');
      var re = document.getElementById('newRewardIco');
      var rc = document.getElementById('newRewardCost');
      var name3 = (rn && rn.value || '').trim();
      var cost = Number(rc && rc.value || 0);
      if (!name3 || !(cost > 0)) return;
      state.rewards.push({ id: uid('r'), name: name3, ico: (re && re.value) || 'gift', cost: Math.round(cost) });
      save(); render(); return;
    }

    if (act === 'save-pin') {
      var np = (document.getElementById('newPin') || {}).value || '';
      if (np.length < 4) { alert('خلي الرقم 4 أرقام على الأقل'); return; }
      state.pin = np; save(); toast('اتحفظ الرقم السري'); return;
    }

    if (act === 'reset') {
      if (!confirm('هيتسحل كل حاجة: النقاط والمهام والمكافآت. متأكد؟')) return;
      state = JSON.parse(JSON.stringify(DEFAULTS));
      save(); unlocked = false; view = 'tasks'; render(); return;
    }
  });

  document.getElementById('view').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target && e.target.id === 'pinInput') {
      var b = document.querySelector('[data-act="unlock"]');
      if (b) b.click();
    }
  });

  function toast(msg) {
    var t = document.createElement('div');
    t.textContent = msg;
    t.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#12605a;color:#fff;padding:11px 18px;border-radius:999px;font-size:13px;z-index:99;box-shadow:0 6px 20px rgba(0,0,0,.35)';
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 1800);
  }

  var sheetBack = document.getElementById('sheetBack');
  var sheet = document.getElementById('sheet');
  function closeAbout() { sheetBack.classList.remove('open'); sheet.innerHTML = ''; }
  function openAbout() {
    sheet.innerHTML = '<h3>عن التطبيق</h3>' + aboutHTML() +
      '<div class="actions" style="margin-top:14px"><button class="btn ghost" data-act="close-about">تمام</button></div>';
    sheetBack.classList.add('open');
  }
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    if (el.dataset.act === 'about') openAbout();
    else if (el.dataset.act === 'close-about') closeAbout();
  });
  sheetBack.addEventListener('click', function (e) { if (e.target === sheetBack) closeAbout(); });

  document.querySelectorAll('[data-i]').forEach(function (el) { el.innerHTML = I(el.getAttribute('data-i')); });
  render();
})();
