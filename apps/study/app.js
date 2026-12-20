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
    grade: 'الصف الثاني الابتدائي',
    subjects: [
      { id: 's1', name: 'رياضيات', ico: 'calc', tasks: [
        { id: 't1', title: 'حل واجب الرياضيات', points: 10 },
        { id: 't2', title: 'عدّ من 1 لـ 100', points: 5 },
        { id: 't3', title: 'جمع وطرح بالأصابع', points: 5 }
      ]},
      { id: 's2', name: 'عربي', ico: 'pen', tasks: [
        { id: 't4', title: 'قراءة صفحة بصوت عالي', points: 5 },
        { id: 't5', title: 'كتابة الواجب', points: 10 },
        { id: 't6', title: 'إملاء 5 كلمات', points: 5 }
      ]},
      { id: 's3', name: 'إنجليزي', ico: 'letters', tasks: [
        { id: 't7', title: '5 كلمات جديدة', points: 5 },
        { id: 't8', title: 'سماع وترديد', points: 5 },
        { id: 't9', title: 'كتابة الحروف', points: 5 }
      ]}
    ],
    rewards: [
      { id: 'r1', name: 'حاجة حلوة', ico: 'candy', cost: 20 },
      { id: 'r2', name: 'فيلم كرتون', ico: 'film', cost: 40 },
      { id: 'r3', name: 'لعبة صغيرة', ico: 'gamepad', cost: 60 },
      { id: 'r4', name: 'خروجة وفيسحة', ico: 'ticket', cost: 100 }
    ],
    claims: [],
    log: [],
    pin: '1234',
    timerCfg: { rate: 10, pts: 5, defMinutes: 25 },
    sessions: [],
    run: null,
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
      if (!s.grade) s.grade = base.grade;
      if (!s.timerCfg) s.timerCfg = { rate: 10, pts: 5, defMinutes: 25 };
      if (!Array.isArray(s.sessions)) s.sessions = [];
      if (s.run === undefined) s.run = null;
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

  /* جمع عربي صح: واحد، اتنين، 3-10 جمع قلة، 11+ مفرد */
  function plural(n, f) {
    n = Math.abs(Math.round(Number(n) || 0));
    if (n === 0) return f[2];
    var m = n % 100;
    if (m === 1) return f[0];
    if (m === 2) return f[1];
    if (m >= 3 && m <= 10) return f[2];
    return f[3];
  }
  var F_TASK = ['مهمة واحدة', 'مهمتين', 'مهام', 'مهمة'];
  var F_MIN = ['دقيقة واحدة', 'دقيقتين', 'دقائق', 'دقيقة'];
  var F_PT = ['نقطة واحدة', 'نقطتين', 'نقاط', 'نقطة'];
  var F_DAY = ['يوم واحد', 'يومين', 'أيام', 'يوم'];
  function nTasks(n) { n = Math.round(Number(n) || 0); if (n === 1 || n === 2) return plural(n, F_TASK); return num(n) + ' ' + plural(n, F_TASK); }
  function nMin(n) { n = Math.round(Number(n) || 0); if (n === 1 || n === 2) return plural(n, F_MIN); return num(n) + ' ' + plural(n, F_MIN); }
  function nPts(n) { n = Math.round(Number(n) || 0); if (n === 1 || n === 2) return plural(n, F_PT); return num(n) + ' ' + plural(n, F_PT); }
  function nDays(n) { n = Math.round(Number(n) || 0); if (n === 1 || n === 2) return plural(n, F_DAY); return num(n) + ' ' + plural(n, F_DAY); }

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
    else if (view === 'timer') v.innerHTML = viewTimer();
    else if (view === 'rewards') v.innerHTML = viewRewards();
    else v.innerHTML = unlocked ? viewParent() : viewLock();
    var rf = document.getElementById('restoreFile');
    if (rf) rf.addEventListener('change', function () { restoreFromFile(this.files && this.files[0]); });
    syncTick();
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
    html += '<div class="streak">' + I('flame') + ' ' + nDays(state.streak.count || 0) + ' ورا بعض · خلصت ' + done + ' من ' + nTasks(total) + ' النهاردة</div>';
    html += '<div class="streak">' + I('clock') + ' مذاكرة النهاردة ' + nMin(minsToday()) + '</div>';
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
    var html = weekHTML();
    html += '<div class="card"><h2>الصف والمواد</h2>' +
      '<label class="field"><span>الصف الدراسي</span><input id="gradeInput" value="' + esc(state.grade || '') + '"></label>' +
      '<button class="btn sm" data-act="save-grade">حفظ الصف</button>' +
      '<div class="divider"></div>' +
      '<div class="mini" style="margin-bottom:8px">مواد الصف الثاني الابتدائي الجاهزة: رياضيات، عربي، إنجليزي — بتحل محل المواد الحالية.</div>' +
      '<button class="btn sm ghost" data-act="apply-preset">استخدم مواد الصف الثاني</button>' +
      '</div>';

    html += '<div class="card"><h2>الاسم والرصيد</h2>' +
      '<div class="mini" style="margin:-4px 0 8px">' + esc(state.grade || '') + '</div>' +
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

    html += '<div class="card"><h2>نسخة احتياطية</h2>' +
      '<div class="mini" style="margin-bottom:10px">نزّل ملف فيه كل حاجة: النقاط والمهام والمكافآت وجلسات المذاكرة. لو بيانات المتصفح اتسمحت أو الموبايل اتغير، ارجع الملف ده وهترجع كل حاجة زي ما هي. الرقم السري مش بيتحفظ في الملف.</div>' +
      '<div class="row" style="gap:8px"><button class="btn sm primary grow" data-act="backup">تنزيل نسخة</button>' +
      '<button class="btn sm ghost grow" data-act="restore">استرجاع من ملف</button></div>' +
      '<input type="file" id="restoreFile" accept="application/json,.json" hidden>' +
      '<div class="mini" id="backupNote" style="margin-top:8px;min-height:14px"></div></div>';

    html += '<div class="card"><h2>الإعدادات</h2>' +
      '<label class="field"><span>الرقم السري الجديد للوالدين</span><input id="newPin" inputmode="numeric" placeholder="4 أرقام" maxlength="8"></label>' +
      '<button class="btn sm" data-act="save-pin">حفظ الرقم السري</button>' +
      '<div class="divider"></div>' +
      '<div class="row" style="gap:6px">' +
        '<label class="field" style="flex:1;margin:0"><span>نقطة لكل كام دقيقة</span><input id="cfgRate" inputmode="numeric" value="' + timerCfg().rate + '"></label>' +
        '<label class="field" style="flex:1;margin:0"><span>كام نقطة</span><input id="cfgPts" inputmode="numeric" value="' + timerCfg().pts + '"></label>' +
      '</div>' +
      '<button class="btn sm" style="margin-top:8px" data-act="save-timer-cfg">حفظ نقاط المؤقت</button>' +
      '<div class="divider"></div>' +
      '<button class="btn sm danger" data-act="reset">مسح كل البيانات والرجوع للافتراضي</button>' +
      '<div class="mini" style="margin-top:8px">البيانات كلها على الموبايل بس. مسح بيانات المتصفح بيمسحها.</div></div>';
    html += CREDIT;
    return html;
  }

  /* ================= المؤقت ================= */
  var DAYN = ['الأحد', 'الاتنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var DAYS = ['أحد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة', 'سبت'];
  var MONTHN = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var RING_C = 326.73;
  var tSel = { minutes: 25, subjectId: '', custom: '' };
  var timerInt = null;
  var audioCtx = null;
  var wakeLock = null;

  function timerCfg() {
    var c = state.timerCfg || {};
    return { rate: Number(c.rate) > 0 ? Number(c.rate) : 10, pts: Number(c.pts) >= 0 ? Number(c.pts) : 5 };
  }
  function timerPoints(min) {
    var c = timerCfg();
    var m = Number(min);
    if (!(m > 0) || !(c.pts > 0)) return 0;
    // نسبة طردية، وبحد أدنى نقطة واحدة عشان الجلسة القصيرة متطلعش صفر
    return Math.max(1, Math.round((m / c.rate) * c.pts));
  }
  function mmss(ms) {
    var t = Math.max(0, Math.ceil(ms / 1000));
    var m = Math.floor(t / 60), s = t % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }
  function remainingMs() {
    var r = state.run;
    if (!r) return 0;
    if (r.pausedAt) return Math.max(0, r.pausedLeft || 0);
    return Math.max(0, r.endAt - Date.now());
  }
  function subjectName(id) {
    var s = state.subjects.find(function (x) { return x.id === id; });
    return s ? s.name : 'مذاكرة عامة';
  }
  function minsToday() {
    var k = todayKey(), t = 0;
    state.sessions.forEach(function (s) { if (todayKey(new Date(s.at)) === k) t += s.minutes; });
    if (state.run) t += Math.round((state.run.totalMs - remainingMs()) / 60000);
    return t;
  }

  function primeAudio() {
    try {
      var A = window.AudioContext || window.webkitAudioContext;
      if (!A) return;
      if (!audioCtx) audioCtx = new A();
      if (audioCtx.state === 'suspended') audioCtx.resume();
    } catch (e) {}
  }
  function beep() {
    try {
      if (!audioCtx) return;
      var c = audioCtx, t0 = c.currentTime;
      [0, 0.24, 0.48].forEach(function (d, i) {
        var o = c.createOscillator(), g = c.createGain();
        o.type = 'sine';
        o.frequency.value = i === 1 ? 1180 : 880;
        g.gain.setValueAtTime(0.0001, t0 + d);
        g.gain.exponentialRampToValueAtTime(0.22, t0 + d + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.19);
        o.connect(g); g.connect(c.destination);
        o.start(t0 + d); o.stop(t0 + d + 0.21);
      });
    } catch (e) {}
  }
  function buzz() {
    try { if (navigator.vibrate) navigator.vibrate([180, 90, 180]); } catch (e) {}
  }
  function keepAwake(on) {
    try {
      if (on) {
        if (!navigator.wakeLock || wakeLock) return;
        navigator.wakeLock.request('screen').then(function (l) {
          wakeLock = l;
          l.addEventListener('release', function () { wakeLock = null; });
        }, function () { wakeLock = null; });
      } else if (wakeLock) {
        var l2 = wakeLock; wakeLock = null;
        try { l2.release(); } catch (e) {}
      }
    } catch (e) { wakeLock = null; }
  }

  function startTimer(minutes, subjectId) {
    var totalMs = Math.round(minutes * 60000);
    var now = Date.now();
    state.run = {
      startAt: now, endAt: now + totalMs, totalMs: totalMs,
      subjectId: subjectId || '', pausedAt: 0, pausedLeft: 0,
      points: timerPoints(minutes)
    };
    save();
    keepAwake(true);
    render();
    toast('المؤقت بدأ · ' + nMin(minutes));
  }
  function pauseTimer() {
    var r = state.run;
    if (!r || r.pausedAt) return;
    r.pausedLeft = Math.max(0, r.endAt - Date.now());
    r.pausedAt = Date.now();
    save(); keepAwake(false); render();
  }
  function resumeTimer() {
    var r = state.run;
    if (!r || !r.pausedAt) return;
    var left = r.pausedLeft || 0;
    if (left <= 0) { finishTimer(true); return; }
    r.endAt = Date.now() + left;
    r.pausedAt = 0; r.pausedLeft = 0;
    save(); keepAwake(true); render();
  }
  function cancelTimer() {
    state.run = null;
    save(); keepAwake(false); render();
    toast('اتلغى المؤقت، مفيش نقاط');
  }
  function finishTimer(auto) {
    var r = state.run;
    if (!r) return;
    var mins = Math.round(r.totalMs / 60000);
    var pts = r.points || 0;
    state.sessions.unshift({
      id: uid('ss'), subjectId: r.subjectId || '', minutes: mins,
      points: pts, at: r.startAt, doneAt: Date.now()
    });
    state.sessions = state.sessions.slice(0, 400);
    if (pts > 0) addPoints(pts, 'مذاكرة: ' + subjectName(r.subjectId) + ' ' + nMin(mins));
    state.run = null;
    save(); keepAwake(false);
    beep(); buzz();
    render();
    toast((auto ? 'المؤقت خلص' : 'خلصت') + ' · +' + nPts(pts));
  }
  function checkRun() {
    var r = state.run;
    if (!r) return;
    if (!r.pausedAt && Date.now() >= r.endAt) finishTimer(true);
  }
  function syncTick() {
    if (timerInt) { clearInterval(timerInt); timerInt = null; }
    if (state.run) timerInt = setInterval(tick, 500);
  }
  function tick() {
    var r = state.run;
    if (!r) { syncTick(); return; }
    if (!r.pausedAt && Date.now() >= r.endAt) { finishTimer(true); return; }
    var c = document.getElementById('tClock');
    if (c) c.textContent = mmss(remainingMs());
    var ring = document.getElementById('tRing');
    if (ring && r.totalMs) {
      var frac = Math.max(0, Math.min(1, remainingMs() / r.totalMs));
      ring.setAttribute('stroke-dashoffset', String(RING_C * (1 - frac)));
    }
  }

  function ringHTML() {
    var r = state.run;
    var frac = r && r.totalMs ? Math.max(0, Math.min(1, remainingMs() / r.totalMs)) : 1;
    return '<div class="ring">' +
      '<svg viewBox="0 0 120 120">' +
      '<defs><linearGradient id="tgrad" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="#f0c65e"/><stop offset="1" stop-color="#7ed957"/>' +
      '</linearGradient></defs>' +
      '<circle class="bg" cx="60" cy="60" r="52"/>' +
      '<circle class="fg" id="tRing" cx="60" cy="60" r="52" transform="rotate(-90 60 60)" ' +
      'stroke-dasharray="' + RING_C + '" stroke-dashoffset="' + (RING_C * (1 - frac)) + '"/>' +
      '</svg>' +
      '<div class="ring-txt"><div id="tClock">' + (r ? mmss(remainingMs()) : mmss(tSel.minutes * 60000)) + '</div>' +
      '<div class="mini">' + (r ? esc(subjectName(r.subjectId)) : esc(nMin(tSel.minutes) + ' مذاكرة')) + '</div></div>' +
      '</div>';
  }

  function viewTimer() {
    var r = state.run;
    var html = '<div class="card center timer-card">' + ringHTML();

    if (r) {
      html += '<div class="row" style="justify-content:center;gap:8px">' +
        '<button class="btn sm ' + (r.pausedAt ? 'gold' : 'ghost') + '" data-act="' + (r.pausedAt ? 't-resume' : 't-pause') + '">' +
        I(r.pausedAt ? 'play' : 'pause') + ' ' + (r.pausedAt ? 'كمّل' : 'وقفة') + '</button>' +
        '<button class="btn sm danger" data-act="t-cancel">' + I('close') + ' إلغاء</button></div>' +
        '<div class="mini" style="margin-top:10px">' + (r.pausedAt ? 'المؤقت واقف مؤقتًا' : 'المؤقت شغّال') +
        ' · هتاخد ' + nPts(r.points) + ' لما يخلص</div>';
    } else {
      html += '<div class="chips">' +
        '<button class="chip' + (tSel.subjectId === '' ? ' on' : '') + '" data-act="t-subj" data-subject="">مذاكرة عامة</button>';
      state.subjects.forEach(function (s) {
        html += '<button class="chip' + (tSel.subjectId === s.id ? ' on' : '') + '" data-act="t-subj" data-subject="' + s.id + '">' + esc(s.name) + '</button>';
      });
      html += '</div><div class="chips dur">';
      [10, 15, 25, 45].forEach(function (m) {
        html += '<button class="chip' + (tSel.minutes === m ? ' on' : '') + '" data-act="t-min" data-min="' + m + '">' + nMin(m) + '</button>';
      });
      html += '</div>' +
        '<div class="row" style="gap:6px;margin-top:10px">' +
        '<input id="tCustom" inputmode="numeric" placeholder="دقايق مخصصة" value="' + esc(tSel.custom) + '" style="flex:1">' +
        '<button class="btn sm" data-act="t-custom">استخدم</button></div>' +
        '<button class="btn gold block" style="margin-top:12px" data-act="t-start">' + I('play') + ' ابدأ المذاكرة</button>' +
        '<div class="mini" style="margin-top:10px">هتاخد ' + nPts(timerPoints(tSel.minutes)) + ' · النسبة ' +
        nPts(timerCfg().pts) + ' لكل ' + nMin(timerCfg().rate) + ' مذاكرة</div>';
    }
    html += '</div>';

    var k = todayKey(), tMin = 0, tPts = 0;
    state.sessions.forEach(function (s) { if (todayKey(new Date(s.at)) === k) { tMin += s.minutes; tPts += s.points; } });
    html += '<div class="card"><h2>مذاكرة النهاردة</h2>' +
      '<div class="row between"><div><b style="font-size:24px;color:#ffd875">' + num(tMin) + '</b> <span class="mini">' + plural(tMin, F_MIN) + '</span></div>' +
      '<div class="badge gold">' + I('star') + ' ' + nPts(tPts) + '</div></div>';
    var mine = state.sessions.filter(function (s) { return todayKey(new Date(s.at)) === k; });
    if (!mine.length) html += '<div class="mini" style="margin-top:8px">لسه مفيش جلسات النهاردة. اختار مادة ودوس ابدأ.</div>';
    else mine.slice(0, 6).forEach(function (s) {
      var d = new Date(s.at);
      html += '<div class="sess">' + I('clock') + '<span class="grow">' + esc(subjectName(s.subjectId)) + '</span>' +
        '<span class="mini">' + nMin(s.minutes) + '</span><span class="badge green">+' + nPts(s.points) + '</span>' +
        '<span class="mini">' + d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0') + '</span></div>';
    });
    html += '<div class="mini" style="margin-top:10px">لو قفلت التطبيق والمؤقت شغّال، الوقت بيكمل من ساعة الموبايل والنقاط بتتحسب أول ما تفتحه تاني. الصوت والاهتزاز عند الخلاص بيشتغلوا والتطبيق مفتوح.</div>';
    html += '</div>' + CREDIT;
    return html;
  }

  /* ================= تقرير الأسبوع ================= */
  function weekDays() {
    var out = [];
    for (var i = 6; i >= 0; i--) {
      var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i);
      var k = todayKey(d);
      var tasksDone = Object.keys(state.done[k] || {}).length;
      var pts = 0, mins = 0, sess = 0;
      state.log.forEach(function (l) {
        if (l.points > 0 && todayKey(new Date(l.at)) === k) pts += l.points;
      });
      state.sessions.forEach(function (s) {
        if (todayKey(new Date(s.at)) === k) { mins += s.minutes; sess++; }
      });
      out.push({ k: k, d: d, tasks: tasksDone, pts: pts, mins: mins, sess: sess });
    }
    return out;
  }
  function weekStats() {
    var days = weekDays();
    var totT = 0, totP = 0, totM = 0, active = 0;
    days.forEach(function (d) { totT += d.tasks; totP += d.pts; totM += d.mins; if (d.tasks || d.mins) active++; });

    var bySubj = {};
    state.subjects.forEach(function (s) { bySubj[s.id] = { name: s.name, ico: s.ico || 'book', mins: 0, tasks: 0 }; });
    var taskSubj = {};
    state.subjects.forEach(function (s) { s.tasks.forEach(function (t) { taskSubj[t.id] = s.id; }); });
    var keySet = {};
    days.forEach(function (d) { keySet[d.k] = true; });
    days.forEach(function (d) {
      Object.keys(state.done[d.k] || {}).forEach(function (tid) {
        var sid = taskSubj[tid];
        if (sid && bySubj[sid]) bySubj[sid].tasks++;
      });
    });
    state.sessions.forEach(function (s) {
      if (keySet[todayKey(new Date(s.at))] && bySubj[s.subjectId]) bySubj[s.subjectId].mins += s.minutes;
    });
    return { days: days, totT: totT, totP: totP, totM: totM, active: active, bySubj: bySubj };
  }

  function weekHTML() {
    var w = weekStats(), days = w.days;
    var maxT = 1;
    days.forEach(function (d) { if (d.tasks > maxT) maxT = d.tasks; });

    var best = null;
    days.forEach(function (d) {
      if (!d.tasks && !d.mins) return;
      if (!best || (d.tasks * 100 + d.mins) >= (best.tasks * 100 + best.mins)) best = d;
    });

    var html = '<div class="card"><h2>' + I('chart') + ' تقرير الأسبوع</h2>';
    html += '<div class="mini" style="margin-bottom:10px">آخر ٧ أيام · من ' + days[0].d.getDate() + ' ' + MONTHN[days[0].d.getMonth()] +
      ' لحد ' + days[6].d.getDate() + ' ' + MONTHN[days[6].d.getMonth()] + '</div>';
    html += '<div class="row" style="gap:8px;margin-bottom:12px">' +
      '<div class="kpi"><b>' + num(w.totT) + '</b><span>مهام اتخلصت</span></div>' +
      '<div class="kpi"><b>' + num(w.totM) + '</b><span>دقايق مذاكرة</span></div>' +
      '<div class="kpi"><b>' + num(w.active) + '</b><span>أيام فيها نشاط</span></div>' +
      '</div>';

    html += '<div class="wk">';
    days.forEach(function (d) {
      var h = Math.round((d.tasks / maxT) * 100);
      var isToday = d.k === todayKey();
      html += '<div class="wb' + (isToday ? ' today' : '') + '"><b>' + (d.tasks ? num(d.tasks) : '') + '</b>' +
        '<i style="height:' + (d.tasks ? Math.max(8, h) : 4) + '%' + (d.tasks ? '' : ';background:rgba(255,255,255,.10)') + '"></i>' +
        '<span>' + DAYS[d.d.getDay()] + '</span></div>';
    });
    html += '</div>';
    html += '<div class="mini" style="margin-top:8px">طول العمود = عدد المهام اللي خلصت، والعمود المضيء هو النهاردة. ' +
      (best ? 'أحسن يوم: ' + DAYN[best.d.getDay()] + ' (' + nTasks(best.tasks) + ' و ' + nMin(best.mins) + ' مذاكرة).'
            : 'لسه مفيش نشاط في الأسبوع ده.') + '</div>';

    var rows = Object.keys(w.bySubj).map(function (k) { return w.bySubj[k]; })
      .filter(function (r) { return r.tasks || r.mins; })
      .sort(function (a, b) { return (b.tasks * 100 + b.mins) - (a.tasks * 100 + a.mins); });
    if (rows.length) {
      html += '<div class="divider"></div><div class="mini" style="margin-bottom:4px">لكل مادة</div>';
      rows.forEach(function (r) {
        html += '<div class="subj-row">' + I(r.ico) + '<span class="grow">' + esc(r.name) + '</span>' +
          '<span class="mini">' + (r.tasks ? nTasks(r.tasks) : '') + '</span>' +
          (r.mins ? '<span class="badge">' + nMin(r.mins) + '</span>' : '') + '</div>';
      });
      var weak = Object.keys(w.bySubj).map(function (k) { return w.bySubj[k]; })
        .filter(function (r) { return !r.tasks && !r.mins; });
      if (weak.length) {
        html += '<div class="mini" style="margin-top:8px">مواد ملهاش نشاط الأسبوع ده: ' +
          weak.map(function (r) { return esc(r.name); }).join('، ') + '</div>';
      }
    } else {
      html += '<div class="divider"></div><div class="mini">مفيش بيانات كفاية لتحليل المواد.</div>';
    }

    html += '<div class="row" style="gap:8px;margin-top:12px">' +
      '<button class="btn sm" data-act="copy-report">' + I('copy') + ' نسخ التقرير كنص</button></div>';
    html += '</div>';
    return html;
  }

  function weekText() {
    var w = weekStats(), days = w.days;
    var L = [];
    L.push('تقرير الأسبوع · نجوم المذاكرة');
    L.push(days[0].d.getDate() + '/' + (days[0].d.getMonth() + 1) + ' — ' + days[6].d.getDate() + '/' + (days[6].d.getMonth() + 1));
    L.push('مهام اتخلصت: ' + w.totT + ' · مذاكرة: ' + nMin(w.totM) + ' · نشاط في ' + nDays(w.active) + ' من 7');
    L.push('نقاط اتكسبت: ' + nPts(w.totP) + ' · الرصيد الحالي: ' + nPts(state.points));
    L.push('');
    days.forEach(function (d) {
      L.push(DAYN[d.d.getDay()] + ': ' + nTasks(d.tasks) + ' · ' + nMin(d.mins));
    });
    var rows = Object.keys(w.bySubj).map(function (k) { return w.bySubj[k]; }).filter(function (r) { return r.tasks || r.mins; });
    if (rows.length) {
      L.push('');
      L.push('لكل مادة:');
      rows.forEach(function (r) { L.push('- ' + r.name + ': ' + nTasks(r.tasks) + ' · ' + nMin(r.mins)); });
    }
    return L.join('\n');
  }
  function copyReport() {
    var txt = weekText();
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = txt;
        ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        toast('اتنسخ التقرير');
      } catch (e) { alert(txt); }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { toast('اتنسخ التقرير'); }, fallback);
    } else fallback();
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

    if (act === 't-subj') { tSel.subjectId = el.dataset.subject || ''; render(); return; }
    if (act === 't-min') { tSel.minutes = Number(el.dataset.min || 25); tSel.custom = ''; render(); return; }
    if (act === 't-custom') {
      var cv = Number((document.getElementById('tCustom') || {}).value || 0);
      if (!(cv > 0) || cv > 240) { alert('اكتب عدد دقايق بين ١ و ٢٤٠'); return; }
      tSel.minutes = Math.round(cv); tSel.custom = String(tSel.minutes); render(); return;
    }
    if (act === 't-start') { primeAudio(); startTimer(tSel.minutes, tSel.subjectId); return; }
    if (act === 't-pause') { pauseTimer(); return; }
    if (act === 't-resume') { resumeTimer(); return; }
    if (act === 't-cancel') {
      if (!confirm('تلغي المؤقت؟ النقاط مش هتتحسب.')) return;
      cancelTimer(); return;
    }
    if (act === 'copy-report') { copyReport(); return; }

    if (act === 'save-timer-cfg') {
      var rt = Number((document.getElementById('cfgRate') || {}).value || 0);
      var pt = Number((document.getElementById('cfgPts') || {}).value || 0);
      if (!(rt > 0)) { alert('عدد الدقايق لازم يكون أكبر من صفر'); return; }
      if (!(pt >= 0)) { alert('النقاط مش ممكن تكون بالسالب'); return; }
      state.timerCfg = { rate: Math.round(rt), pts: Math.round(pt), defMinutes: (state.timerCfg || {}).defMinutes || 25 };
      tSel.minutes = state.timerCfg.defMinutes;
      save(); render(); toast('اتحفظت نقاط المؤقت'); return;
    }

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

    if (act === 'save-grade') {
      var g = (document.getElementById('gradeInput') || {}).value || '';
      state.grade = g.trim();
      save(); render(); toast('اتحفظ الصف'); return;
    }
    if (act === 'apply-preset') {
      if (!confirm('هتتبدل المواد والمهام الحالية بمواد الصف الثاني (رياضيات، عربي، إنجليزي). النقاط والسجل مش هيتلمسوا. متأكد؟')) return;
      var base2 = JSON.parse(JSON.stringify(DEFAULTS));
      state.subjects = base2.subjects;
      state.rewards = base2.rewards;
      state.grade = base2.grade;
      save(); render(); toast('اتطبقت مواد الصف الثاني'); return;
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

    if (act === 'backup') { downloadBackup(); return; }
    if (act === 'restore') {
      var inp = document.getElementById('restoreFile');
      if (inp) { inp.value = ''; inp.click(); }
      return;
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

  /* ---------- النسخة الاحتياطية ---------- */
  function downloadBackup() {
    var data = JSON.stringify({
      app: 'study', version: 1, exportedAt: new Date().toISOString(),
      child: state.child, points: state.points, streak: state.streak,
      done: state.done, subjects: state.subjects, rewards: state.rewards,
      claims: state.claims, log: state.log, timerCfg: state.timerCfg,
      sessions: state.sessions, run: state.run
    }, null, 2);
    var blob = new Blob([data], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var d = new Date();
    var name = 'study-backup-' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + '.json';
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    var note = document.getElementById('backupNote');
    if (note) note.textContent = 'اتنزل الملف: ' + name;
  }

  function restoreFromFile(file) {
    var note = document.getElementById('backupNote');
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(String(reader.result));
        if (!data || data.app !== 'study' || !Array.isArray(data.subjects)) throw new Error('الملف مش نسخة احتياطية من نجوم المذاكرة');
        if (!confirm('هيتم استبدال كل البيانات الحالية بالنسخة دي (' + nTasks((data.subjects || []).reduce(function (a, x) { return a + (x.tasks || []).length; }, 0)) + ' و ' + nPts(data.points || 0) + '). متأكد؟')) return;
        state.child = data.child || 'يا بطل';
        state.points = Number(data.points) || 0;
        state.streak = data.streak && typeof data.streak === 'object' ? data.streak : { last: null, count: 0 };
        state.done = data.done && typeof data.done === 'object' ? data.done : {};
        state.subjects = data.subjects;
        state.rewards = Array.isArray(data.rewards) ? data.rewards : [];
        state.claims = Array.isArray(data.claims) ? data.claims : [];
        state.log = Array.isArray(data.log) ? data.log : [];
        state.timerCfg = data.timerCfg || { rate: 10, pts: 5, defMinutes: 25 };
        state.sessions = Array.isArray(data.sessions) ? data.sessions : [];
        state.run = data.run || null;
        save(); render();
        var n2 = document.getElementById('backupNote');
        if (n2) n2.textContent = 'اترجعت النسخة · ' + nPts(state.points) + ' و ' + nTasks((state.subjects || []).reduce(function (a, x) { return a + (x.tasks || []).length; }, 0));
      } catch (e) {
        if (note) note.textContent = 'مش قادر أقرا الملف: ' + (e && e.message ? e.message : '');
      }
    };
    reader.readAsText(file);
  }

  function toast(msg) {
    var t = document.createElement('div');
    t.textContent = msg;
    t.style.cssText = 'position:fixed;left:50%;top:calc(128px + env(safe-area-inset-top));transform:translateX(-50%);background:#12605a;color:#fff;padding:11px 18px;border-radius:999px;font-size:13px;z-index:99;box-shadow:0 6px 20px rgba(0,0,0,.35);max-width:88vw;text-align:center;pointer-events:none';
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
  tSel.minutes = timerCfg().defMinutes || 25;
  checkRun();
  render();
})();
