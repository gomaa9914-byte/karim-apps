/* المنظومة: لوحة صاحب منصة متاجر — نسخة تجريبية للعرض.
   كل الأرقام والمتاجر وهمية وبتتولد عند كل فتح. مفيش سيرفر ومفيش بيانات حقيقية. */
(function () {
  'use strict';

  var I = window.I;
  var CREDIT = '<div class="credit"><button class="credit-btn" data-act="about"><span>Developed by Kareem Gomaa</span></button></div>';
  var FEE = 2;              // جنيه على كل أوردر (زي البوست)
  var PRO_EGP = 4800;       // اشتراك 100 دولار في الشهر
  var AFF = 0.20;           // 20% للمسوق من رسوم المتاجر اللي جابها

  var view = 'home';
  var storeFilter = 'all';

  /* ---------- توليد بيانات وهمية ---------- */
  var seed = 20261219;
  function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
  function ri(a, b) { return a + Math.floor(rnd() * (b - a + 1)); }
  function pick(a) { return a[Math.floor(rnd() * a.length)]; }

  var A = ['نور', 'ميرا', 'لوكر', 'كيدز', 'عطر', 'بيت', 'ستايل', 'فريش', 'جولدن', 'ريتيل', 'أوريجنال', 'توب', 'هوم', 'سبورت', 'مودرن', 'لمسة', 'دلتا', 'زهرة'];
  var B = ['ستور', 'براند', 'شوب', 'ماركت', 'لاند', 'هاوس', 'زون', 'بوتيك', 'كولكشن', 'ترايد'];
  var CITIES = ['القاهرة', 'الجيزة', 'الإسكندرية', 'المنصورة', 'طنطا', 'أسيوط', 'بورسعيد', 'الرياض', 'جدة', 'دبي'];

  var stores = [];
  var seen = {};
  for (var i = 0; i < 44; i++) {
    var name = pick(A) + ' ' + pick(B);
    var guard = 0;
    while (seen[name] && guard++ < 20) name = pick(A) + ' ' + pick(B);
    seen[name] = 1;
    var pro = rnd() < 0.18;
    var orders = pro ? ri(60, 900) : ri(0, 70);
    var products = orders === 0 ? ri(0, 6) : ri(4, 45);
    var stage;
    if (orders === 0) stage = products === 0 ? 'registered' : 'products';
    else if (orders < 10) stage = 'first_order';
    else if (orders < 60) stage = 'ten_orders';
    else stage = 'active';
    stores.push({
      id: 'st' + i,
      name: name,
      city: pick(CITIES),
      plan: pro ? 'pro' : 'free',
      joined: ri(10, 620),
      products: products,
      orders: orders,
      avg: ri(320, 950),
      stage: stage,
      active: orders >= 5,
      affiliate: rnd() < 0.35 ? ri(0, 5) : -1
    });
  }
  stores.sort(function (a, b) { return b.orders - a.orders; });

  var AFFILIATES = [
    { name: 'أكاديمية تعلّم تجارة', code: 'ACAD-01', stores: 9 },
    { name: 'محمد بيج (ميديا باير)', code: 'MB-77', stores: 6 },
    { name: 'قناة إلكترونيك', code: 'ELEC-4', stores: 5 },
    { name: 'حسام للتسويق', code: 'HS-12', stores: 3 },
    { name: 'سارة محتوى', code: 'SR-08', stores: 2 },
    { name: 'دروب شيبنج بالعربي', code: 'DS-21', stores: 1 }
  ];
  AFFILIATES.forEach(function (a, idx) {
    var list = stores.filter(function (s) { return s.affiliate === idx; });
    a.storeList = list;
    a.realStores = list.length;
    a.fees = list.reduce(function (x, s) { return x + s.orders * FEE; }, 0);
    a.commission = Math.round(a.fees * AFF);
  });

  var ORDER_ST = { new: 'جديد', confirmed: 'متأكد', shipped: 'اتشحن', delivered: 'اتسلم', returned: 'مرتجع' };
  var orders = [];
  var activeStores = stores.filter(function (s) { return s.orders > 0; });
  for (var k = 0; k < 60; k++) {
    var st = activeStores[ri(0, activeStores.length - 1)];
    orders.push({
      no: 48000 + k,
      store: st.name,
      at: Date.now() - ri(0, 6) * 86400000 - ri(0, 800) * 60000,
      total: ri(240, 1400),
      status: pick(['new', 'new', 'confirmed', 'shipped', 'shipped', 'delivered', 'delivered', 'delivered', 'returned'])
    });
  }
  orders.sort(function (a, b) { return b.at - a.at; });

  var totalOrdersMonth = stores.reduce(function (a, s) { return a + s.orders; }, 0);
  var proCount = stores.filter(function (s) { return s.plan === 'pro'; }).length;
  var feesMonth = totalOrdersMonth * FEE;
  var subsMonth = proCount * PRO_EGP;
  var commissionMonth = AFFILIATES.reduce(function (a, x) { return a + x.commission; }, 0);
  var revenueMonth = feesMonth + subsMonth;
  var netMonth = revenueMonth - commissionMonth;

  var months = ['يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var growth = [0.42, 0.53, 0.61, 0.74, 0.88, 1];
  var series = growth.map(function (g) { return Math.round(revenueMonth * g); });

  /* ---------- أدوات ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function n(v) { return Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 0 }); }
  function egp(v) { return n(v) + ' ج.م'; }
  function dshort(ts) {
    var d = new Date(ts);
    return d.getDate() + '/' + (d.getMonth() + 1) + ' · ' + d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function demoNote() {
    return '<div class="demo"><span class="tag">نسخة تجريبية</span><br>' +
      'المتاجر والأرقام كلها وهمية، بتتولد من جديد كل مرة تفتح التطبيق، ومش محفوظة في أي مكان.</div>';
  }
  function contactHTML() {
    return '<div class="contact">' +
      '<a href="tel:+201126214046">' + I('phone') + ' +20 112 621 4046</a>' +
      '<a href="mailto:gomaa9914@gmail.com">' + I('mail') + ' gomaa9914@gmail.com</a>' +
      '</div>';
  }

  /* ---------- رسم ---------- */
  function render() {
    document.getElementById('hSub').textContent = 'لوحة صاحب المنصة · ' + stores.length + ' متجر وهمي';
    document.querySelectorAll('#seg button').forEach(function (b) {
      b.classList.toggle('on', b.dataset.view === view);
    });
    var v = document.getElementById('view');
    if (view === 'home') v.innerHTML = viewHome();
    else if (view === 'stores') v.innerHTML = viewStores();
    else if (view === 'orders') v.innerHTML = viewOrders();
    else if (view === 'money') v.innerHTML = viewMoney();
    else if (view === 'affiliates') v.innerHTML = viewAffiliates();
    else v.innerHTML = viewJourney();
    if (view === 'money') wireCalc();
  }

  function viewHome() {
    var html = demoNote();
    var active = stores.filter(function (s) { return s.active; }).length;
    var idle = stores.length - active;
    var maxBar = Math.max.apply(null, series);

    html += '<div class="kpis">';
    html += '<div class="kpi purple"><div class="lbl">متاجر مسجلة</div><div class="val">' + stores.length + '</div>' +
      '<div class="lbl" style="margin-top:4px">' + active + ' نشط · ' + idle + ' واقف</div></div>';
    html += '<div class="kpi blue"><div class="lbl">أوردرات الشهر</div><div class="val">' + n(totalOrdersMonth) + '</div>' +
      '<div class="lbl" style="margin-top:4px">على كل المتاجر</div></div>';
    html += '<div class="kpi green"><div class="lbl">إيراد الشهر</div><div class="val">' + n(revenueMonth) + ' <small>ج.م</small></div>' +
      '<div class="lbl" style="margin-top:4px">رسوم + اشتراكات</div></div>';
    html += '<div class="kpi gold"><div class="lbl">صافي بعد عمولات المسوقين</div><div class="val">' + n(netMonth) + ' <small>ج.م</small></div>' +
      '<div class="lbl" style="margin-top:4px">عمولات ' + n(commissionMonth) + ' ج.م</div></div>';
    html += '</div>';

    html += '<div class="card"><h2>آخر 6 شهور</h2><div class="bars" style="direction:ltr">';
    series.forEach(function (v) {
      var idx = series.indexOf(v);
      html += '<div class="b"><i style="height:' + Math.max(4, Math.round((v / maxBar) * 100)) + '%"></i><span>' + months[idx].slice(0, 4) + '</span></div>';
    });
    html += '</div><div class="mini muted" style="margin-top:6px">الشهر ده ' + n(revenueMonth) + ' ج.م · الشهر اللي فات ' + n(series[4]) + ' ج.م</div></div>';

    var idleList = stores.filter(function (s) { return !s.active; });
    html += '<div class="card"><h2>' + I('warning', 'h-ico') + ' محتاج متابعة</h2>' +
      '<div class="list-row"><span class="k">متاجر مسجلة من غير ولا أوردر</span><b>' + stores.filter(function (s) { return s.orders === 0; }).length + '</b></div>' +
      '<div class="list-row"><span class="k">متاجر واقفة (أقل من 5 أوردرات)</span><b>' + idleList.length + '</b></div>' +
      '<div class="list-row"><span class="k">اشتراكات احترافية شغالة</span><b>' + proCount + '</b></div>' +
      '<button class="btn sm ghost block" style="margin-top:10px" data-act="go" data-view="journey">شوف مسار التاجر</button></div>';

    html += '<div class="card"><h2>إيه اللي بيحرك الإيراد</h2>' +
      '<div class="list-row"><span class="k">رسوم أوردرات (' + FEE + ' ج.م × ' + n(totalOrdersMonth) + ')</span><span class="v">' + egp(feesMonth) + '</span></div>' +
      '<div class="list-row"><span class="k">اشتراكات (' + proCount + ' متجر × ' + n(PRO_EGP) + ')</span><span class="v">' + egp(subsMonth) + '</span></div>' +
      '<div class="list-row total"><span class="k">إجمالي الشهر</span><span class="v">' + egp(revenueMonth) + '</span></div></div>';

    html += '<div class="card"><h2>علشان تبقى منظومة حقيقية</h2>' +
      '<div class="mini muted" style="line-height:1.8">النسخة اللي بتشوفها دي عرض للفكرة بس. تشغيلها بجد لآلاف التجار محتاج: سيرفر وقاعدة بيانات، حساب لكل تاجر، ربط مع شركات الشحن وبوابات الدفع، واشتراكات بتتحصّل. دي تكلفة شهرية وقرار لوحده.</div></div>';
    html += CREDIT;
    return html;
  }

  function viewStores() {
    var html = demoNote();
    var counts = {
      all: stores.length,
      active: stores.filter(function (s) { return s.active; }).length,
      idle: stores.filter(function (s) { return !s.active; }).length,
      pro: proCount
    };
    html += '<div class="chips">' +
      '<button class="chip' + (storeFilter === 'all' ? ' on' : '') + '" data-act="filter" data-f="all">الكل ' + counts.all + '</button>' +
      '<button class="chip' + (storeFilter === 'active' ? ' on' : '') + '" data-act="filter" data-f="active">نشط ' + counts.active + '</button>' +
      '<button class="chip' + (storeFilter === 'idle' ? ' on' : '') + '" data-act="filter" data-f="idle">واقف ' + counts.idle + '</button>' +
      '<button class="chip' + (storeFilter === 'pro' ? ' on' : '') + '" data-act="filter" data-f="pro">احترافي ' + counts.pro + '</button>' +
      '</div>';

    var list = stores.filter(function (s) {
      if (storeFilter === 'active') return s.active;
      if (storeFilter === 'idle') return !s.active;
      if (storeFilter === 'pro') return s.plan === 'pro';
      return true;
    });

    list.forEach(function (s) {
      html += '<button class="store" data-act="open-store" data-id="' + s.id + '">' +
        '<span class="av">' + esc(s.name.charAt(0)) + '</span>' +
        '<span class="nm"><b>' + esc(s.name) + '</b><span>' + esc(s.city) + ' · ' + s.orders + ' أوردر/شهر · ' + s.products + ' صنف</span></span>' +
        '<span class="plan ' + s.plan + '">' + (s.plan === 'pro' ? 'احترافي' : 'مجاني') + '</span></button>';
    });
    html += CREDIT;
    return html;
  }

  function viewOrders() {
    var html = demoNote();
    html += '<div class="card"><h2>آخر أوردرات على المنظومة</h2>' +
      '<div class="mini muted" style="margin-bottom:8px">عينة من الأوردرات اللي بتعدّي على المنصة. كل أوردر بيجيب ' + FEE + ' ج.م.</div>';
    orders.slice(0, 25).forEach(function (o) {
      html += '<div class="list-row"><span class="grow" style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' +
        '<b style="font-size:12.5px">' + esc(o.store) + '</b><div class="mini">#' + o.no + ' · ' + dshort(o.at) + '</div></span>' +
        '<span class="st ' + o.status + '">' + ORDER_ST[o.status] + '</span>' +
        '<span class="v" style="min-width:74px;text-align:left">' + n(o.total) + ' ج.م<div class="mini">رسوم ' + FEE + '</div></span></div>';
    });
    html += '</div>';
    html += CREDIT;
    return html;
  }

  function viewMoney() {
    var html = demoNote();
    html += '<div class="kpis">' +
      '<div class="kpi green"><div class="lbl">إيراد الشهر</div><div class="val">' + n(revenueMonth) + '</div><div class="lbl" style="margin-top:4px">ج.م</div></div>' +
      '<div class="kpi gold"><div class="lbl">صافي</div><div class="val">' + n(netMonth) + '</div><div class="lbl" style="margin-top:4px">بعد العمولات</div></div>' +
      '</div>';

    html += '<div class="card"><h2>منين بتيجي الفلوس</h2>' +
      '<div class="list-row"><span class="k">رسوم على الأوردرات</span><span class="v">' + egp(feesMonth) + '</span></div>' +
      '<div class="list-row"><span class="k">اشتراكات احترافية</span><span class="v">' + egp(subsMonth) + '</span></div>' +
      '<div class="list-row"><span class="k">عمولات المسوقين (بتتخصم)</span><span class="v" style="color:#ffb3b3">−' + egp(commissionMonth) + '</span></div>' +
      '<div class="list-row total"><span class="k">الصافي</span><span class="v">' + egp(netMonth) + '</span></div></div>';

    html += '<div class="card"><h2>احسب بنفسك</h2>' +
      '<div class="mini muted" style="margin-bottom:10px;line-height:1.7">غيّر الأرقام وشوف إيراد الشهر بيوصل كام. الحسبة على رسوم الأوردرات بس، من غير اشتراكات.</div>' +
      '<div class="calc">' +
      '<label class="field"><span>عدد المتاجر</span><input id="calcStores" type="number" inputmode="numeric" value="1000"></label>' +
      '<label class="field"><span>متوسط الأوردرات في اليوم لكل متجر</span><input id="calcOrders" type="number" inputmode="decimal" value="5"></label>' +
      '<label class="field"><span>رسوم الأوردر</span><input id="calcFee" type="number" inputmode="decimal" value="2"></label>' +
      '<div class="out"><b id="calcOut">300,000 ج.م</b><span>إيراد الشهر من الرسوم</span></div>' +
      '</div></div>';

    html += '<div class="card"><h2>الأرقام المعلنة في البوست</h2>' +
      '<div class="mini muted" style="line-height:1.9">البوست بيقول إن المنصة بتستقبل أكتر من 150 ألف أوردر في اليوم، و33% من شحنات التجارة الإلكترونية في مصر منها. بالحسبة: 150 ألف × 30 يوم × 2 جنيه = 9 مليون جنيه في الشهر من الرسوم بس.</div></div>';
    html += CREDIT;
    return html;
  }

  function viewAffiliates() {
    var html = demoNote();
    var totalComm = commissionMonth;
    html += '<div class="kpis">' +
      '<div class="kpi purple"><div class="lbl">مسوقين</div><div class="val">' + AFFILIATES.length + '</div><div class="lbl" style="margin-top:4px">على المنصة</div></div>' +
      '<div class="kpi gold"><div class="lbl">عمولات الشهر</div><div class="val">' + n(totalComm) + '</div><div class="lbl" style="margin-top:4px">20% من رسوم متاجرهم</div></div>' +
      '</div>';

    html += '<div class="card"><h2>المسوقين</h2>' +
      '<div class="mini muted" style="margin-bottom:8px">كل واحد فيهم بياخد 20% من رسوم المتاجر اللي جابها، طول ما المتاجر دي شغالة.</div>';
    AFFILIATES.forEach(function (a) {
      html += '<div class="list-row"><span class="grow" style="min-width:0"><b style="font-size:13px">' + esc(a.name) + '</b>' +
        '<div class="mini">' + a.realStores + ' متجر · كود ' + a.code + '</div></span>' +
        '<span class="v" style="text-align:left">' + egp(a.commission) + '<div class="mini">عمولة</div></span></div>';
    });
    html += '</div>';
    html += '<div class="card"><h2>ليه ده مهم</h2><div class="mini muted" style="line-height:1.8">المسوق اللي جاب تاجر عنده مصلحة إن التاجر ينجح ويكمل، فالعمولة بتشتغل كتسويق مستمر بدل إعلان مدفوع كل شهر.</div></div>';
    html += CREDIT;
    return html;
  }

  function viewJourney() {
    var html = demoNote();
    var steps = [
      { k: 'registered', t: 'سجّل على المنصة' },
      { k: 'products', t: 'ضاف منتجات' },
      { k: 'first_order', t: 'أول أوردر' },
      { k: 'ten_orders', t: '10 أوردرات' },
      { k: 'active', t: 'متجر نشط (60+)' }
    ];
    var counts = steps.map(function (s) {
      return stores.filter(function (x) { return x.stage === s.k; }).length;
    });
    // كل مرحلة بتشمل اللي بعدها في المسار
    var cumulative = [];
    var acc = 0;
    for (var idx = counts.length - 1; idx >= 0; idx--) { acc += counts[idx]; cumulative[idx] = acc; }
    var top = cumulative[0] || 1;

    html += '<div class="card"><h2>مسار التاجر</h2>' +
      '<div class="mini muted" style="margin-bottom:12px">من التسجيل لأول بيعة. الرقم اللي بيوقف هنا هو اللي محتاج شغل.</div><div class="funnel">';
    steps.forEach(function (s, idx) {
      var c = cumulative[idx];
      var pct = Math.round((c / top) * 100);
      html += '<div class="fstep"><div class="ft"><span>' + s.t + '</span><b>' + c + ' · ' + pct + '%</b></div>' +
        '<div class="fbar"><i style="width:' + Math.max(3, pct) + '%"></i></div></div>';
    });
    html += '</div></div>';

    var drop = cumulative[1] - cumulative[2];
    html += '<div class="card"><h2>أكبر تسريب</h2>' +
      '<div class="mini muted" style="line-height:1.8">' + (drop > 0 ? drop + ' متجر ضاف منتجات وعمره ما جاب أوردر. ده اللي محتاج متابعة: رسالة تأكيد، عرض مساعدة في أول أوردر، أو تدريب.' : 'مفيش تسريب واضح في العينة دي.') + '</div></div>';

    html += '<div class="card"><h2>الخلاصة</h2><div class="mini muted" style="line-height:1.8">' +
      'دي محاكاة لعرض الفكرة بس. الأرقام الحقيقية بتيجي من متاجر حقيقية على سيرفر حقيقي، والمسار ده بيتقاس من بيانات فعلية مش عينة.</div></div>';
    html += CREDIT;
    return html;
  }

  /* ---------- شيت المتجر ---------- */
  var sheetBack = document.getElementById('sheetBack');
  var sheet = document.getElementById('sheet');
  function openSheet(html) { sheet.innerHTML = html; sheetBack.classList.add('open'); sheet.scrollTop = 0; }
  function closeSheet() { sheetBack.classList.remove('open'); sheet.innerHTML = ''; }
  sheetBack.addEventListener('click', function (e) { if (e.target === sheetBack) closeSheet(); });

  function storeSheet(id) {
    var s = stores.filter(function (x) { return x.id === id; })[0];
    if (!s) return;
    var gmv = s.orders * s.avg;
    var fee = s.orders * FEE;
    var html = '<h3>' + esc(s.name) + '</h3>';
    html += '<div class="demo" style="margin-bottom:10px">متجر وهمي في نسخة تجريبية.</div>';
    html += '<div class="card" style="margin-bottom:10px">' +
      '<div class="list-row"><span class="k">المدينة</span><span class="v">' + esc(s.city) + '</span></div>' +
      '<div class="list-row"><span class="k">الباقة</span><span class="v">' + (s.plan === 'pro' ? 'احترافي' : 'مجاني') + '</span></div>' +
      '<div class="list-row"><span class="k">على المنصة من</span><span class="v">' + s.joined + ' يوم</span></div>' +
      '<div class="list-row"><span class="k">أصناف</span><span class="v">' + s.products + '</span></div>' +
      '<div class="list-row"><span class="k">أوردرات الشهر</span><span class="v">' + s.orders + '</span></div>' +
      '<div class="list-row"><span class="k">مبيعات المتجر (تقديري)</span><span class="v">' + egp(gmv) + '</span></div>' +
      '<div class="list-row total"><span class="k">رسوم المنصة منه</span><span class="v">' + egp(fee) + '</span></div>' +
      '</div>';
    html += '<div class="actions"><button class="btn ghost" data-act="close-sheet">تمام</button></div>';
    openSheet(html);
  }

  /* ---------- الحاسبة ---------- */
  function wireCalc() {
    var els = ['calcStores', 'calcOrders', 'calcFee'].map(function (id) { return document.getElementById(id); });
    if (!els[0]) return;
    var upd = function () {
      var st = Number(els[0].value || 0), or = Number(els[1].value || 0), fe = Number(els[2].value || 0);
      var out = document.getElementById('calcOut');
      if (out) out.textContent = egp(Math.round(st * or * 30 * fe));
    };
    els.forEach(function (el) { if (el) el.addEventListener('input', upd); });
    upd();
  }

  /* ---------- أحداث ---------- */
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
    if (act === 'go') { view = el.dataset.view; render(); return; }
    if (act === 'filter') { storeFilter = el.dataset.f; render(); return; }
    if (act === 'open-store') { storeSheet(el.dataset.id); return; }
    if (act === 'about') {
      openSheet('<h3>المنظومة · نسخة تجريبية</h3>' +
        '<div class="demo">دي محاكاة لعرض فكرة منصة متاجر: لوحة صاحب المنصة اللي بيدير آلاف المتاجر والاشتراكات والعمولات. مفيش أي بيانات حقيقية هنا.</div>' +
        '<div class="credit" style="border:0;margin:0;padding:2px 0"><span>Developed by Kareem Gomaa</span></div>' + contactHTML() +
        '<div class="actions" style="margin-top:14px"><button class="btn ghost" data-act="close-sheet">تمام</button></div>');
      return;
    }
  });

  sheet.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    if (el.dataset.act === 'close-sheet') closeSheet();
  });

  render();
})();
