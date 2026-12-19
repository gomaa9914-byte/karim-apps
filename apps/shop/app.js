/* تطبيق متجري: أوردرات متجر أونلاين، شحن، عملاء، وربح حقيقي.
   كل البيانات على الموبايل (localStorage). مفيش سيرفر ومفيش حساب. */
(function () {
  'use strict';

  var KEY = 'shop.v1';
  var I = window.I;
  var CREDIT = '<div class="credit"><button class="credit-btn" data-act="about"><span>Developed by Kareem Gomaa</span></button></div>';
  var ST = {
    new: 'جديد',
    confirmed: 'متأكد',
    shipped: 'اتشحن',
    delivered: 'اتسلم',
    returned: 'مرتجع',
    cancelled: 'ملغي'
  };
  var ORDER = ['new', 'confirmed', 'shipped', 'delivered', 'returned', 'cancelled'];
  var DEFAULTS = {
    version: 1,
    settings: { store: '', currency: 'ج.م', fee: 2, seq: 1000, phone: '' },
    products: [],
    orders: [],
    couriers: []
  };

  var state = load();
  var view = 'home';
  var orderFilter = 'all';
  var search = '';
  var draft = null;

  /* ---------- أدوات ---------- */
  function contactHTML() {
    return '<div class="contact">' +
      '<a href="tel:+201126214046">' + I('phone') + ' +20 112 621 4046</a>' +
      '<a href="mailto:gomaa9914@gmail.com">' + I('mail') + ' gomaa9914@gmail.com</a>' +
      '</div>';
  }
  function aboutHTML() {
    return '<div class="credit" style="border:0;margin:0;padding:2px 0"><span>Developed by Kareem Gomaa</span></div>' + contactHTML();
  }
  function uid(p) { return p + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!s) return clone(DEFAULTS);
      ['products', 'orders', 'couriers'].forEach(function (k) { if (!Array.isArray(s[k])) s[k] = []; });
      if (!s.settings || typeof s.settings !== 'object') s.settings = clone(DEFAULTS.settings);
      if (s.settings.fee == null) s.settings.fee = 2;
      if (s.settings.currency == null) s.settings.currency = 'ج.م';
      if (s.settings.seq == null) s.settings.seq = 1000;
      return s;
    } catch (e) { return clone(DEFAULTS); }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function n(v) { var x = Number(v || 0); return x.toLocaleString('en-US', { maximumFractionDigits: 2 }); }
  function money(v) { return n(v) + ' ' + (state.settings.currency || 'ج.م'); }
  function sum(arr, f) { return arr.reduce(function (a, b) { return a + Number(f(b) || 0); }, 0); }
  function startOfDay(d) { var x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); }
  function startOfMonth(d) { var x = new Date(d); x.setDate(1); x.setHours(0, 0, 0, 0); return x.getTime(); }
  function days(ts) { return ['الأحد', 'الاتنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'][new Date(ts).getDay()]; }
  function dshort(ts) {
    var d = new Date(ts);
    return d.getDate() + '/' + (d.getMonth() + 1) + ' · ' + d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function ago(ts) {
    var m = Math.floor((Date.now() - ts) / 60000);
    if (m < 60) return 'من ' + Math.max(1, m) + ' دقيقة';
    var h = Math.floor(m / 60);
    if (h < 24) return 'من ' + h + ' ساعة';
    return 'من ' + Math.floor(h / 24) + ' يوم';
  }

  /* ---------- حسابات الأوردر ---------- */
  function oGoods(o) { return sum(o.items || [], function (it) { return Number(it.price) * Number(it.qty); }); }
  function oCogs(o) { return sum(o.items || [], function (it) { return Number(it.cost || 0) * Number(it.qty); }); }
  function oShipCharge(o) { return Number(o.shipCharge || 0); }
  function oShipCost(o) { return Number(o.shipCost || 0); }
  function oDiscount(o) { return Number(o.discount || 0); }
  function oTotal(o) { return oGoods(o) + oShipCharge(o) - oDiscount(o); }
  function oFee(o) { return Number(o.fee != null ? o.fee : state.settings.fee || 0); }
  function oProfitExpected(o) {
    return oGoods(o) - oDiscount(o) + oShipCharge(o) - oCogs(o) - oShipCost(o) - oFee(o);
  }
  function oProfit(o) {
    if (o.status === 'delivered') return oProfitExpected(o);
    if (o.status === 'returned') return -(oShipCost(o) + oFee(o));
    return 0;
  }
  function oQty(o) { return sum(o.items || [], function (it) { return Number(it.qty); }); }
  function orderById(id) { return state.orders.filter(function (o) { return o.id === id; })[0]; }
  function productById(id) { return state.products.filter(function (p) { return p.id === id; })[0]; }
  function ordersSince(ts) { return state.orders.filter(function (o) { return o.at >= ts; }); }
  function byStatus(list, s) { return list.filter(function (o) { return o.status === s; }); }

  function deliveredStats(list) {
    var del = byStatus(list, 'delivered');
    var ret = byStatus(list, 'returned');
    var closed = del.length + ret.length;
    return {
      delivered: del.length,
      returned: ret.length,
      sales: sum(del, oTotal),
      profit: sum(list, oProfit),
      fees: sum(list.filter(function (o) { return o.status === 'delivered' || o.status === 'returned'; }), oFee),
      cogs: sum(del, oCogs),
      ship: sum(del, oShipCost),
      rate: closed ? Math.round((del.length / closed) * 100) : 0,
      retRate: closed ? Math.round((ret.length / closed) * 100) : 0
    };
  }

  function fakeCount(list) {
    return list.filter(function (o) { return o.flag === 'fake' || o.flag === 'noanswer'; }).length;
  }

  /* ---------- رسم ---------- */
  function render() {
    var d = new Date();
    document.getElementById('hSub').textContent =
      (state.settings.store ? state.settings.store + ' · ' : '') + days(d.getTime()) + ' ' + d.getDate() + '/' + (d.getMonth() + 1);
    document.querySelectorAll('#seg button').forEach(function (b) {
      b.classList.toggle('on', b.dataset.view === view);
    });
    var v = document.getElementById('view');
    if (view === 'home') v.innerHTML = viewHome();
    else if (view === 'orders') v.innerHTML = viewOrders();
    else if (view === 'items') v.innerHTML = viewItems();
    else if (view === 'customers') v.innerHTML = viewCustomers();
    else if (view === 'reports') v.innerHTML = viewReports();
    else v.innerHTML = viewSettings();
    var si = document.getElementById('searchBox');
    if (si) si.value = search;
  }

  function viewHome() {
    var t0 = startOfDay(new Date()), m0 = startOfMonth(new Date());
    var today = ordersSince(t0), month = ordersSince(m0);
    var needConfirm = byStatus(state.orders, 'new');
    var ms = deliveredStats(month);
    var stale = needConfirm.filter(function (o) { return Date.now() - o.at > 86400000; });
    var low = state.products.filter(function (p) { return Number(p.qty) <= Number(p.low || 0); });
    var flagged = state.orders.filter(function (o) { return o.flag === 'fake' || o.flag === 'noanswer'; });

    var html = '';
    if (!state.settings.store && !state.products.length && !state.orders.length) {
      html += '<div class="card"><b>أهلاً بيك في متجري</b>' +
        '<div class="mini muted" style="margin:6px 0 12px;line-height:1.7">التطبيق بيمسك أوردرات المتجر: العملاء، الشحن، التحصيل عند الاستلام، وربح كل أوردر بعد تكلفة البضاعة والشحن ورسوم المنصة. ابدأ باسم المتجر وأصنافك.</div>' +
        '<button class="btn primary block" data-act="go" data-view="settings">اسم المتجر</button>' +
        '<button class="btn ghost block" style="margin-top:8px" data-act="new-item">أول صنف</button></div>';
    }

    html += '<div class="kpis">';
    html += '<div class="kpi coral tap" data-act="go" data-view="orders" data-filter="new"><div class="lbl">مستنية تأكيد</div>' +
      '<div class="val">' + needConfirm.length + ' <small>أوردر</small></div>' +
      '<div class="lbl" style="margin-top:4px">' + (stale.length ? stale.length + ' من أكتر من يوم' : 'كله متتابع') + '</div></div>';
    html += '<div class="kpi blue"><div class="lbl">أوردرات النهاردة</div><div class="val">' + today.length + ' <small>أوردر</small></div>' +
      '<div class="lbl" style="margin-top:4px">إجمالي ' + money(sum(today, oTotal)) + '</div></div>';
    html += '<div class="kpi green"><div class="lbl">مبيعات الشهر (اتسلّم)</div><div class="val">' + n(ms.sales) + ' <small>' + esc(state.settings.currency) + '</small></div>' +
      '<div class="lbl" style="margin-top:4px">' + ms.delivered + ' أوردر مسلّم</div></div>';
    html += '<div class="kpi gold"><div class="lbl">ربح الشهر</div><div class="val">' + n(ms.profit) + ' <small>' + esc(state.settings.currency) + '</small></div>' +
      '<div class="lbl" style="margin-top:4px">بعد الشحن ورسوم المنصة</div></div>';
    html += '</div>';

    if (stale.length || low.length || flagged.length) {
      html += '<div class="card"><h2>' + I('warning', 'h-ico') + ' محتاج وقفة</h2>';
      if (stale.length) {
        html += '<div class="lowrow"><span>أوردرات مستنية تأكيد من أكتر من يوم</span><b style="color:#ffb3b3">' + stale.length + '</b></div>';
      }
      if (flagged.length) {
        html += '<div class="lowrow"><span>أوردرات معمول عليها "مش بيرد" أو "وهمي"</span><b style="color:#ffb3b3">' + flagged.length + '</b></div>';
      }
      if (low.length) {
        html += '<div class="lowrow"><span>أصناف قربت تخلص من المخزون</span><b style="color:#ffb3b3">' + low.length + '</b></div>';
      }
      html += '</div>';
    }

    var top = topProducts(month, 3);
    if (top.length) {
      html += '<div class="card"><h2>أشهر أصناف الشهر</h2>';
      top.forEach(function (t) {
        html += '<div class="list-row"><span class="grow ellipsis">' + esc(t.name) + '</span>' +
          '<span class="mini">' + t.qty + ' قطعة</span><span class="v">' + money(t.sales) + '</span></div>';
      });
      html += '</div>';
    }

    html += '<div class="card"><h2>آخر الأوردرات</h2>';
    if (!state.orders.length) {
      html += '<div class="mini muted" style="margin-bottom:10px">لسه مفيش أوردرات. سجّل أول أوردر لما يجيلك.</div>' +
        '<button class="btn primary block" data-act="new-order">تسجيل أوردر</button>';
    } else {
      state.orders.slice().sort(function (a, b) { return b.at - a.at; }).slice(0, 5).forEach(function (o) {
        html += '<div class="list-row"><span class="grow ellipsis">#' + o.no + ' ' + esc(o.customer.name) + '</span>' +
          '<span class="st ' + o.status + '">' + ST[o.status] + '</span><span class="v">' + money(oTotal(o)) + '</span></div>';
      });
      html += '<button class="btn ghost block" style="margin-top:10px" data-act="go" data-view="orders">كل الأوردرات</button>';
    }
    html += '</div>';
    html += CREDIT;
    return html;
  }

  function topProducts(list, limit) {
    var map = {};
    list.forEach(function (o) {
      if (o.status !== 'delivered') return;
      (o.items || []).forEach(function (it) {
        var k = it.pid || it.name;
        if (!map[k]) map[k] = { name: it.name, qty: 0, sales: 0, profit: 0 };
        map[k].qty += Number(it.qty);
        map[k].sales += Number(it.price) * Number(it.qty);
        map[k].profit += (Number(it.price) - Number(it.cost || 0)) * Number(it.qty);
      });
    });
    return Object.keys(map).map(function (k) { return map[k]; })
      .sort(function (a, b) { return b.sales - a.sales; })
      .slice(0, limit || 5);
  }

  function viewOrders() {
    var list = state.orders.slice().sort(function (a, b) { return b.at - a.at; });
    if (search.trim()) {
      var q = search.trim().toLowerCase();
      list = list.filter(function (o) {
        return String(o.no).indexOf(q) !== -1 ||
          (o.customer.name || '').toLowerCase().indexOf(q) !== -1 ||
          (o.customer.phone || '').indexOf(q) !== -1;
      });
    }
    var counts = { all: list.length };
    ORDER.forEach(function (s) { counts[s] = byStatus(list, s).length; });

    var html = '<div class="row" style="gap:8px;margin-bottom:10px">' +
      '<input id="searchBox" placeholder="دور برقم الأوردر أو اسم العميل أو التليفون" value="' + esc(search) + '">' +
      '</div>';

    html += '<div class="chips">';
    html += '<button class="chip' + (orderFilter === 'all' ? ' on' : '') + '" data-act="filter" data-filter="all">الكل <span class="cnt">' + counts.all + '</span></button>';
    ORDER.forEach(function (s) {
      if (s === 'cancelled' && !counts[s]) return;
      html += '<button class="chip' + (orderFilter === s ? ' on' : '') + '" data-act="filter" data-filter="' + s + '">' + ST[s] + ' <span class="cnt">' + counts[s] + '</span></button>';
    });
    html += '</div>';

    if (orderFilter !== 'all') list = byStatus(list, orderFilter);
    if (!list.length) {
      html += '<div class="empty">مفيش أوردرات هنا.</div>' + CREDIT;
      return html;
    }
    list.forEach(function (o) {
      var late = o.status === 'new' && Date.now() - o.at > 86400000;
      html += '<button class="ord' + (late ? ' warn' : '') + (o.flag === 'fake' || o.flag === 'noanswer' ? ' flag' : '') + '" data-act="open-order" data-id="' + o.id + '">' +
        '<div class="top"><span class="st ' + o.status + '">' + ST[o.status] + '</span>' +
        '<span class="who">' + esc(o.customer.name) + '</span>' +
        '<span class="mini">#' + o.no + '</span></div>' +
        '<div class="meta"><span>' + esc(o.customer.area || '') + (o.customer.area ? ' · ' : '') + oQty(o) + ' قطعة</span>' +
        '<b>' + money(oTotal(o)) + '</b></div>' +
        '<div class="meta" style="margin-top:3px"><span>' + dshort(o.at) + '</span>' +
        '<span>' + (o.flag === 'fake' ? 'معلّم وهمي' : o.flag === 'noanswer' ? 'مش بيرد' : (o.courierName || '')) + '</span></div>' +
        '</button>';
    });
    html += CREDIT;
    return html;
  }

  function viewItems() {
    var html = '<div class="row between" style="margin-bottom:10px"><b>الأصناف (' + state.products.length + ')</b>' +
      '<button class="btn sm primary" data-act="new-item">+ صنف جديد</button></div>';
    if (!state.products.length) {
      html += '<div class="empty">مفيش أصناف. ضيف اللي بتبيعه: التكلفة، سعر البيع، والكمية.</div>' + CREDIT;
      return html;
    }
    state.products.forEach(function (p) {
      var low = Number(p.qty) <= Number(p.low || 0);
      var margin = Number(p.price) - Number(p.cost);
      html += '<div class="item">' +
        '<div class="qty' + (low ? ' low' : '') + '">' + n(p.qty) + '<div class="mini">' + esc(p.unit || 'قطعة') + '</div></div>' +
        '<div class="nm"><b>' + esc(p.name) + '</b><span>تكلفة ' + n(p.cost) + ' · بيع ' + n(p.price) + ' · مكسب ' + n(margin) + '</span></div>' +
        '<button class="btn sm ghost" data-act="edit-item" data-id="' + p.id + '">تعديل</button></div>';
    });
    html += CREDIT;
    return html;
  }

  /* ---------- العملاء ---------- */
  function customerList() {
    var map = {};
    state.orders.forEach(function (o) {
      var k = String(o.customer.phone || o.customer.name || '').trim();
      if (!k) return;
      if (!map[k]) {
        map[k] = { key: k, name: o.customer.name, phone: o.customer.phone || '', area: o.customer.area || '', orders: 0, delivered: 0, returned: 0, spent: 0, last: 0 };
      }
      var c = map[k];
      c.orders++;
      if (o.status === 'delivered') { c.delivered++; c.spent += oTotal(o); }
      if (o.status === 'returned') c.returned++;
      if (o.at >= c.last) { c.last = o.at; c.name = o.customer.name || c.name; c.area = o.customer.area || c.area; }
    });
    return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return b.last - a.last; });
  }

  function viewCustomers() {
    var list = customerList();
    var html = '<div class="row between" style="margin-bottom:10px"><b>العملاء (' + list.length + ')</b>' +
      '<span class="mini">اللي طلبوا منك مرة على الأقل</span></div>';
    if (!list.length) {
      html += '<div class="empty">لسه مفيش عملاء. أول ما تسجّل أوردر هيظهر هنا بكل تاريخه.</div>' + CREDIT;
      return html;
    }
    list.forEach(function (c) {
      var repeat = c.orders > 1;
      html += '<button class="cust" data-act="open-customer" data-key="' + esc(c.key) + '">' +
        '<span class="av">' + esc((c.name || '؟').trim().charAt(0)) + '</span>' +
        '<span class="nm"><b>' + esc(c.name) + '</b><span>' + esc(c.phone || 'بدون رقم') + ' · ' + c.orders + ' أوردر' + (repeat ? ' · عميل متكرر' : '') + '</span></span>' +
        '<span style="text-align:left"><b style="font-size:13.5px">' + money(c.spent) + '</b>' +
        '<div class="mini">' + (c.area ? esc(c.area) : '') + '</div></span>' +
        '</button>';
    });
    html += CREDIT;
    return html;
  }

  function customerOrders(key) {
    return state.orders.filter(function (o) {
      return String(o.customer.phone || o.customer.name || '').trim() === key;
    }).sort(function (a, b) { return b.at - a.at; });
  }

  function customerSheet(key) {
    var list = customerOrders(key);
    if (!list.length) return;
    var c = list[0].customer;
    var del = byStatus(list, 'delivered'), ret = byStatus(list, 'returned');
    var spent = sum(del, oTotal);
    var html = '<h3>' + esc(c.name) + '</h3>';
    html += '<div class="card" style="margin-bottom:10px">';
    html += '<div class="list-row"><span class="k">التليفون</span><span class="v" style="direction:ltr">' + esc(c.phone || '—') + '</span></div>';
    html += '<div class="list-row"><span class="k">المكان</span><span class="v">' + esc(c.area || '—') + '</span></div>';
    if (c.addr) html += '<div class="list-row"><span class="k">العنوان</span><span class="v" style="font-weight:500;font-size:12.5px">' + esc(c.addr) + '</span></div>';
    html += '<div class="list-row"><span class="k">أوردرات</span><span class="v">' + list.length + '</span></div>';
    html += '<div class="list-row"><span class="k">اتسلّم / رجع</span><span class="v">' + del.length + ' / ' + ret.length + '</span></div>';
    html += '<div class="list-row total"><span class="k">إجمالي اشترى</span><span class="v">' + money(spent) + '</span></div>';
    html += '</div>';
    if (c.phone) {
      html += '<div class="actions2" style="margin-bottom:10px">' +
        '<a class="btn wa" href="' + waLink(c.phone, waText('repeat', { name: c.name, store: state.settings.store })) + '" target="_blank" rel="noopener">' + I('phone') + ' واتساب</a>' +
        '<a class="btn ghost" href="tel:' + esc(c.phone) + '">اتصال</a></div>';
    }
    html += '<div class="card"><h2>كل أوردراته</h2>';
    list.forEach(function (o) {
      html += '<button class="list-row" style="width:100%;background:none;border:0;border-top:1px solid var(--line);color:inherit;text-align:right;padding:9px 0" data-act="open-order" data-id="' + o.id + '">' +
        '<span class="grow ellipsis">#' + o.no + ' · ' + dshort(o.at) + '</span>' +
        '<span class="st ' + o.status + '">' + ST[o.status] + '</span>' +
        '<span class="v">' + money(oTotal(o)) + '</span></button>';
    });
    html += '</div>';
    html += '<div class="actions"><button class="btn ghost" data-act="close-sheet">تمام</button></div>';
    openSheet(html);
  }

  /* ---------- التقارير ---------- */
  var monthOffset = 0;

  function monthRange(off) {
    var d = new Date();
    var from = new Date(d.getFullYear(), d.getMonth() + off, 1).getTime();
    var to = new Date(d.getFullYear(), d.getMonth() + off + 1, 1).getTime();
    var lbl = new Date(from).toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' });
    return { from: from, to: to, label: lbl };
  }

  function viewReports() {
    var r = monthRange(monthOffset);
    var list = state.orders.filter(function (o) { return o.at >= r.from && o.at < r.to; });
    var s = deliveredStats(list);
    var total = list.length;

    var html = '<div class="row between" style="margin-bottom:10px">' +
      '<button class="btn sm ghost" data-act="month" data-off="' + (monthOffset - 1) + '">‹ السابق</button>' +
      '<b>' + esc(r.label) + '</b>' +
      '<button class="btn sm ghost" data-act="month" data-off="' + (monthOffset + 1) + '"' + (monthOffset >= 0 ? ' disabled' : '') + '>التالي ›</button></div>';

    if (!total) {
      html += '<div class="empty">مفيش أوردرات في الشهر ده.</div>' + CREDIT;
      return html;
    }

    html += '<div class="kpis">';
    html += '<div class="kpi"><div class="lbl">أوردرات</div><div class="val">' + total + '</div><div class="lbl" style="margin-top:4px">' + byStatus(list, 'new').length + ' لسه جديد</div></div>';
    html += '<div class="kpi green"><div class="lbl">مبيعات محصّلة</div><div class="val">' + n(s.sales) + '</div><div class="lbl" style="margin-top:4px">' + s.delivered + ' أوردر مسلّم</div></div>';
    html += '<div class="kpi gold"><div class="lbl">ربح</div><div class="val">' + n(s.profit) + '</div><div class="lbl" style="margin-top:4px">صافي بعد كل المصاريف</div></div>';
    html += '<div class="kpi blue"><div class="lbl">رسوم المنصة</div><div class="val">' + n(s.fees) + '</div><div class="lbl" style="margin-top:4px">' + n(state.settings.fee) + ' لكل أوردر</div></div>';
    html += '</div>';

    html += '<div class="card"><h2>معدلات</h2>' +
      '<div class="list-row"><span class="k">نسبة التسليم</span><span class="v" style="color:#c8f7b0">' + s.rate + '%</span></div>' +
      '<div class="list-row"><span class="k">نسبة المرتجعات</span><span class="v" style="color:#ffb3b3">' + s.retRate + '%</span></div>' +
      '<div class="list-row"><span class="k">أوردرات وهمية أو مش بترد</span><span class="v">' + fakeCount(list) + '</span></div>' +
      '<div class="list-row"><span class="k">متوسط قيمة الأوردر</span><span class="v">' + money(s.delivered ? s.sales / s.delivered : 0) + '</span></div>' +
      '</div>';

    html += '<div class="card"><h2>فلوس الشهر</h2>' +
      '<div class="list-row"><span class="k">بضاعة محصّلة</span><span class="v">' + money(s.sales) + '</span></div>' +
      '<div class="list-row"><span class="k">تكلفة البضاعة</span><span class="v">−' + money(s.cogs) + '</span></div>' +
      '<div class="list-row"><span class="k">تكلفة الشحن</span><span class="v">−' + money(s.ship) + '</span></div>' +
      '<div class="list-row"><span class="k">رسوم المنصة</span><span class="v">−' + money(s.fees) + '</span></div>' +
      '<div class="list-row profit total"><span class="k">الربح الصافي</span><span class="v">' + money(s.profit) + '</span></div>' +
      '</div>';

    var top = topProducts(list, 5);
    if (top.length) {
      html += '<div class="card"><h2>أصناف بتبيع</h2>';
      top.forEach(function (t) {
        html += '<div class="list-row"><span class="grow ellipsis">' + esc(t.name) + '</span>' +
          '<span class="mini">' + t.qty + ' ×</span><span class="v">' + money(t.sales) + '</span></div>';
      });
      html += '</div>';
    }

    var byCourier = {};
    list.forEach(function (o) {
      var k = o.courierName || 'من غير شركة شحن';
      if (!byCourier[k]) byCourier[k] = { name: k, n: 0, del: 0, ret: 0 };
      byCourier[k].n++;
      if (o.status === 'delivered') byCourier[k].del++;
      if (o.status === 'returned') byCourier[k].ret++;
    });
    html += '<div class="card"><h2>شركات الشحن</h2>';
    Object.keys(byCourier).forEach(function (k) {
      var c = byCourier[k];
      var closed = c.del + c.ret;
      var rate = closed ? Math.round((c.del / closed) * 100) : 0;
      html += '<div class="list-row"><span class="grow ellipsis">' + esc(c.name) + '</span>' +
        '<span class="mini">' + c.n + ' أوردر</span>' +
        '<span class="v" style="color:' + (rate >= 80 ? '#c8f7b0' : rate >= 50 ? '#ffd875' : '#ffb3b3') + '">' + (closed ? rate + '% تسليم' : '—') + '</span></div>';
    });
    html += '</div>';
    html += CREDIT;
    return html;
  }

  /* ---------- الإعدادات ---------- */
  function viewSettings() {
    var s = state.settings;
    var html = '<div class="card"><h2>المتجر</h2>' +
      '<label class="field"><span>اسم المتجر</span><input id="setStore" value="' + esc(s.store) + '" placeholder="مثال: متجر كريم"></label>' +
      '<div class="row" style="gap:8px">' +
      '<label class="field grow"><span>العملة</span><input id="setCurrency" value="' + esc(s.currency) + '"></label>' +
      '<label class="field grow"><span>رسوم المنصة للأوردر</span><input id="setFee" type="number" inputmode="decimal" value="' + esc(s.fee) + '"></label>' +
      '</div>' +
      '<div class="mini muted" style="margin:-4px 0 10px;line-height:1.6">رسوم المنصة هي اللي بتتخصم من كل أوردر (زي 2 جنيه على منصات المتاجر). بتتحسب في ربح كل أوردر وفي تقارير الشهر.</div>' +
      '<button class="btn primary block" data-act="save-settings">حفظ</button></div>';

    html += '<div class="row between" style="margin-bottom:8px"><b>شركات الشحن</b>' +
      '<button class="btn sm ghost" data-act="new-courier">+ شركة</button></div>';
    if (!state.couriers.length) {
      html += '<div class="mini muted" style="margin-bottom:12px">ضيف شركات الشحن اللي بتتعامل معاها وتكلفة الشحن عندها، وتختارها في كل أوردر.</div>';
    } else {
      state.couriers.forEach(function (c) {
        html += '<div class="item"><div class="nm"><b>' + esc(c.name) + '</b><span>الشحن ' + money(c.cost) + '</span></div>' +
          '<button class="btn sm ghost" data-act="edit-courier" data-id="' + c.id + '">تعديل</button></div>';
      });
    }

    html += '<div class="card" style="margin-top:6px"><h2>نسخة احتياطية</h2>' +
      '<div class="mini muted" style="margin-bottom:10px">نزّل ملف فيه الأصناف والأوردرات والعملاء، وارجعه في أي وقت أو على موبايل تاني.</div>' +
      '<div class="row" style="gap:8px"><button class="btn sm primary grow" data-act="backup">تنزيل نسخة</button>' +
      '<button class="btn sm ghost grow" data-act="restore">استرجاع من ملف</button></div>' +
      '<input type="file" id="restoreFile" accept="application/json,.json" hidden>' +
      '<div class="mini" id="backupNote" style="margin-top:8px;min-height:14px"></div></div>';

    html += '<div class="card"><h2>عن التطبيق</h2>' +
      '<div class="mini muted" style="line-height:1.7;margin-bottom:6px">متجري بيمسك أوردرات متجر أونلاين من غير سيرفر: أصناف ومخزون، أوردرات وحالاتها، شحن وتحصيل عند الاستلام، وربح كل أوردر بعد تكلفة البضاعة والشحن ورسوم المنصة. كل حاجة محفوظة على الموبايل.</div>' +
      '<button class="btn sm ghost block" data-act="about">التواصل</button>' +
      '<button class="btn sm danger block" style="margin-top:8px" data-act="reset">مسح كل البيانات</button></div>';
    html += CREDIT;
    return html;
  }

  /* ---------- واتساب ---------- */
  function waPhone(p) {
    var d = String(p || '').replace(/[^\d]/g, '');
    if (!d) return '';
    if (d.indexOf('00') === 0) d = d.slice(2);
    if (d.indexOf('20') === 0) return d;
    if (d.charAt(0) === '0') return '20' + d.slice(1);
    if (d.length === 10) return '20' + d;
    return d;
  }
  function waText(kind, v) {
    var store = v.store || 'المتجر';
    if (kind === 'confirm') return 'أهلاً ' + v.name + '، معاك ' + store + '. بنأكد أوردر #' + v.no + ' بإجمالي ' + v.total + '. نحضّره ونبعتهولك؟';
    if (kind === 'ship') return v.name + '، أوردرك #' + v.no + ' اتحرك' + (v.courier ? ' مع ' + v.courier : '') + ' وبيوصلك قريب. الإجمالي ' + v.total + ' عند الاستلام.';
    if (kind === 'delivered') return 'شكراً ' + v.name + '! أوردر #' + v.no + ' وصل. لو عايز حاجة تانية أنا موجود.';
    if (kind === 'noanswer') return v.name + '، حاولنا نكلمك على أوردر #' + v.no + ' ومعرفناش نوصلّك. ردّ عليّا هنا ونأكده.';
    return v.name + '، عندنا جديد في ' + store + '. تحب أبعتلك اللي نزل؟';
  }
  function waLink(phone, text) {
    var p = waPhone(phone);
    if (!p) return '#';
    return 'https://wa.me/' + p + '?text=' + encodeURIComponent(text);
  }
  function orderWa(o, kind) {
    return waLink(o.customer.phone, waText(kind, {
      name: o.customer.name, no: o.no, total: money(oTotal(o)),
      store: state.settings.store, courier: o.courierName
    }));
  }

  /* ---------- الشيت ---------- */
  var sheetBack = document.getElementById('sheetBack');
  var sheet = document.getElementById('sheet');

  function openSheet(html) {
    sheet.innerHTML = html;
    sheetBack.classList.add('open');
    sheet.scrollTop = 0;
  }
  function closeSheet() { sheetBack.classList.remove('open'); sheet.innerHTML = ''; }
  sheetBack.addEventListener('click', function (e) { if (e.target === sheetBack) closeSheet(); });

  function orderSheet(id) {
    var o = orderById(id);
    if (!o) return;
    var stage = ORDER.indexOf(o.status);
    var html = '<h3>أوردر #' + o.no + ' <span class="st ' + o.status + '">' + ST[o.status] + '</span></h3>';
    html += '<div class="prog">';
    ['new', 'confirmed', 'shipped', 'delivered'].forEach(function (s, i) {
      html += '<i class="' + (o.status !== 'returned' && o.status !== 'cancelled' && stage >= i ? 'on' : '') + '"></i>';
    });
    html += '</div>';

    html += '<div class="card" style="margin:10px 0"><div class="row between"><b>' + esc(o.customer.name) + '</b>' +
      '<span class="mini">' + dshort(o.at) + ' · ' + ago(o.at) + '</span></div>' +
      '<div class="mini" style="margin-top:4px;line-height:1.7">' +
      (o.customer.phone ? '<span style="direction:ltr;display:inline-block">' + esc(o.customer.phone) + '</span>' : '') +
      (o.customer.area ? ' · ' + esc(o.customer.area) : '') +
      (o.customer.addr ? '<br>' + esc(o.customer.addr) : '') + '</div></div>';

    if (o.customer.phone) {
      html += '<div class="actions2" style="margin-bottom:10px">' +
        '<a class="btn wa" href="' + orderWa(o, o.status === 'new' ? 'confirm' : o.status === 'shipped' ? 'ship' : 'delivered') + '" target="_blank" rel="noopener">' + I('phone') + ' واتساب</a>' +
        '<a class="btn ghost" href="tel:' + esc(o.customer.phone) + '">اتصال</a></div>';
    }

    html += '<div class="card" style="margin-bottom:10px"><h2>الأصناف</h2>';
    (o.items || []).forEach(function (it) {
      html += '<div class="list-row"><span class="grow ellipsis">' + esc(it.name) + ' × ' + it.qty + '</span>' +
        '<span class="mini">' + n(it.price) + ' للقطعة</span><span class="v">' + money(Number(it.price) * Number(it.qty)) + '</span></div>';
    });
    html += '</div>';

    html += '<div class="card" style="margin-bottom:10px"><h2>الحساب</h2>' +
      '<div class="list-row"><span class="k">البضاعة</span><span class="v">' + money(oGoods(o)) + '</span></div>' +
      '<div class="list-row"><span class="k">الشحن (بيتحصّل من العميل)</span><span class="v">' + money(oShipCharge(o)) + '</span></div>' +
      (oDiscount(o) ? '<div class="list-row"><span class="k">خصم</span><span class="v">−' + money(oDiscount(o)) + '</span></div>' : '') +
      '<div class="list-row total"><span class="k">الإجمالي عند الاستلام</span><span class="v">' + money(oTotal(o)) + '</span></div>' +
      '<div class="divider"></div>' +
      '<div class="list-row"><span class="k">تكلفة البضاعة</span><span class="v">−' + money(oCogs(o)) + '</span></div>' +
      '<div class="list-row"><span class="k">تكلفة الشحن' + (o.courierName ? ' (' + esc(o.courierName) + ')' : '') + '</span><span class="v">−' + money(oShipCost(o)) + '</span></div>' +
      '<div class="list-row"><span class="k">رسوم المنصة</span><span class="v">−' + money(oFee(o)) + '</span></div>' +
      '<div class="list-row profit total"><span class="k">' + (o.status === 'delivered' ? 'الربح الفعلي' : o.status === 'returned' ? 'الخسارة' : 'الربح المتوقع') + '</span>' +
      '<span class="v">' + money(o.status === 'delivered' || o.status === 'returned' ? oProfit(o) : oProfitExpected(o)) + '</span></div>' +
      (o.status === 'returned' ? '<div class="mini muted" style="margin-top:6px">المرتجع بيرجع البضاعة للمخزون، والشحن ورسوم المنصة بتتحسب خسارة.</div>' : '') +
      '</div>';

    if (o.note) html += '<div class="card" style="margin-bottom:10px"><div class="mini muted">ملاحظة: ' + esc(o.note) + '</div></div>';

    html += '<div class="actions2" style="flex-wrap:wrap">';
    if (o.status === 'new') {
      html += '<button class="btn primary grow" data-act="set-status" data-id="' + o.id + '" data-st="confirmed">تأكيد الأوردر</button>';
      html += '<button class="btn ghost grow" data-act="flag" data-id="' + o.id + '" data-flag="noanswer">مش بيرد</button>';
    } else if (o.status === 'confirmed') {
      html += '<button class="btn primary grow" data-act="set-status" data-id="' + o.id + '" data-st="shipped">اتشحن</button>';
    } else if (o.status === 'shipped') {
      html += '<button class="btn primary grow" data-act="set-status" data-id="' + o.id + '" data-st="delivered">اتسلّم</button>';
      html += '<button class="btn danger grow" data-act="set-status" data-id="' + o.id + '" data-st="returned">مرتجع</button>';
    } else {
      html += '<button class="btn ghost grow" data-act="set-status" data-id="' + o.id + '" data-st="confirmed">رجّعه لحالة متأكد</button>';
    }
    html += '</div>';
    html += '<div class="actions2" style="margin-top:8px;flex-wrap:wrap">' +
      '<button class="btn ghost grow" data-act="flag" data-id="' + o.id + '" data-flag="fake">أوردر وهمي</button>' +
      (o.status !== 'cancelled' ? '<button class="btn ghost grow" data-act="set-status" data-id="' + o.id + '" data-st="cancelled">إلغاء</button>' : '') +
      '</div>';
    html += '<div class="actions" style="margin-top:10px"><button class="btn ghost" data-act="close-sheet">تمام</button>' +
      '<button class="btn danger" data-act="del-order" data-id="' + o.id + '">حذف</button></div>';
    openSheet(html);
  }

  /* ---------- أوردر جديد ---------- */
  function newDraft() {
    return { customer: { name: '', phone: '', area: '', addr: '' }, items: [], shipCharge: '', shipCost: '', courierId: '', discount: '', note: '' };
  }
  function draftItem(pid) { return draft.items.filter(function (i) { return i.pid === pid; })[0]; }
  function draftTotal() {
    var goods = sum(draft.items, function (i) { return Number(i.price) * Number(i.qty); });
    return goods + Number(draft.shipCharge || 0) - Number(draft.discount || 0);
  }

  function syncDraft() {
    var g = function (id) { var el = document.getElementById(id); return el ? el.value : ''; };
    if (document.getElementById('nName')) {
      draft.customer.name = g('nName').trim();
      draft.customer.phone = g('nPhone').trim();
      draft.customer.area = g('nArea').trim();
      draft.customer.addr = g('nAddr').trim();
      draft.shipCharge = g('nShip');
      draft.discount = g('nDisc');
      draft.note = g('nNote');
      var c = g('nCourier');
      draft.courierId = c;
      var cc = state.couriers.filter(function (x) { return x.id === c; })[0];
      if (cc) draft.shipCost = cc.cost;
    }
  }

  function courierOptions(sel) {
    if (!state.couriers.length) return '<option value="">من غير شركة</option>';
    return '<option value="">من غير شركة</option>' + state.couriers.map(function (c) {
      return '<option value="' + c.id + '"' + (c.id === sel ? ' selected' : '') + '>' + esc(c.name) + ' (' + n(c.cost) + ')</option>';
    }).join('');
  }

  function orderForm() {
    syncDraft();
    var html = '<h3>أوردر جديد</h3>';
    html += '<label class="field"><span>اسم العميل</span><input id="nName" value="' + esc(draft.customer.name) + '" placeholder="الاسم"></label>' +
      '<div class="row" style="gap:8px"><label class="field grow"><span>التليفون</span><input id="nPhone" inputmode="tel" value="' + esc(draft.customer.phone) + '" placeholder="01xxxxxxxxx"></label>' +
      '<label class="field grow"><span>المنطقة</span><input id="nArea" value="' + esc(draft.customer.area) + '" placeholder="المعادي"></label></div>' +
      '<label class="field"><span>العنوان</span><input id="nAddr" value="' + esc(draft.customer.addr) + '" placeholder="الشارع والعمارة"></label>';

    html += '<div class="divider"></div><b class="small">الأصناف</b>';
    if (!state.products.length) {
      html += '<div class="mini muted" style="margin:8px 0 10px">ضيف أصناف الأول من تاب "الأصناف".</div>';
    } else {
      html += '<div style="margin:6px 0 10px">';
      state.products.forEach(function (p) {
        var it = draftItem(p.id);
        var q = it ? it.qty : 0;
        html += '<div class="pick"><span class="nm">' + esc(p.name) + '<div class="mini">' + money(p.price) + ' · مخزون ' + n(p.qty) + '</div></span>' +
          '<span class="stepper"><button data-act="step" data-id="' + p.id + '" data-d="1">+</button>' +
          '<span>' + q + '</span>' +
          '<button data-act="step" data-id="' + p.id + '" data-d="-1">−</button></span></div>';
      });
      html += '</div>';
    }

    html += '<div class="divider"></div>';
    html += '<label class="field"><span>شركة الشحن</span><select id="nCourier">' + courierOptions(draft.courierId) + '</select></label>';
    html += '<div class="row" style="gap:8px">' +
      '<label class="field grow"><span>الشحن اللي بيدفعه العميل</span><input id="nShip" type="number" inputmode="decimal" value="' + esc(draft.shipCharge) + '" placeholder="0"></label>' +
      '<label class="field grow"><span>خصم</span><input id="nDisc" type="number" inputmode="decimal" value="' + esc(draft.discount) + '" placeholder="0"></label></div>';
    html += '<label class="field"><span>ملاحظة (اختياري)</span><input id="nNote" value="' + esc(draft.note) + '" placeholder="وقت التوصيل، لون، مقاس..."></label>';

    var goods = sum(draft.items, function (i) { return Number(i.price) * Number(i.qty); });
    html += '<div class="row between" style="margin:6px 0 12px"><span class="muted">الإجمالي عند الاستلام</span>' +
      '<span class="big" style="font-size:22px">' + money(draftTotal()) + '</span></div>';
    html += '<div class="mini muted" style="margin-bottom:10px">بضاعة ' + money(goods) + ' · شحن ' + money(draft.shipCharge) + ' · رسوم المنصة ' + money(state.settings.fee) + '</div>';

    html += '<div class="actions"><button class="btn ghost" data-act="close-sheet">إلغاء</button>' +
      '<button class="btn primary" data-act="save-order">حفظ الأوردر</button></div>';
    openSheet(html);
  }

  function stepItem(pid, d) {
    syncDraft();
    var p = productById(pid);
    if (!p) return;
    var it = draftItem(pid);
    if (!it) {
      if (d < 0) return;
      draft.items.push({ pid: p.id, name: p.name, price: Number(p.price), cost: Number(p.cost || 0), qty: 1 });
    } else {
      it.qty += d;
      if (it.qty <= 0) draft.items = draft.items.filter(function (x) { return x.pid !== pid; });
    }
    orderForm();
  }

  function saveOrder() {
    syncDraft();
    if (!draft.items.length) { alert('اختار صنف واحد على الأقل'); return; }
    if (!draft.customer.name && !draft.customer.phone) { alert('اكتب اسم العميل أو تليفونه'); return; }
    var cc = state.couriers.filter(function (c) { return c.id === draft.courierId; })[0];
    var o = {
      id: uid('or'),
      no: ++state.settings.seq,
      at: Date.now(),
      customer: clone(draft.customer),
      items: clone(draft.items),
      shipCharge: Number(draft.shipCharge || 0),
      shipCost: Number(draft.shipCost || 0),
      courierId: cc ? cc.id : '',
      courierName: cc ? cc.name : '',
      discount: Number(draft.discount || 0),
      note: draft.note || '',
      status: 'new',
      flag: 'none',
      fee: Number(state.settings.fee || 0)
    };
    o.items.forEach(function (it) {
      var p = productById(it.pid);
      if (p) p.qty = Number(p.qty) - Number(it.qty);
    });
    state.orders.push(o);
    save();
    draft = null;
    closeSheet();
    view = 'orders';
    orderFilter = 'all';
    render();
    toast('اتسجل أوردر #' + o.no + ' بـ ' + money(oTotal(o)));
  }

  function setStatus(id, st) {
    var o = orderById(id);
    if (!o) return;
    var was = o.status;
    if (st === 'returned' || st === 'cancelled') {
      if (!o.restocked) {
        o.items.forEach(function (it) {
          var p = productById(it.pid);
          if (p) p.qty = Number(p.qty) + Number(it.qty);
        });
        o.restocked = true;
      }
    } else if ((was === 'returned' || was === 'cancelled') && o.restocked) {
      o.items.forEach(function (it) {
        var p = productById(it.pid);
        if (p) p.qty = Number(p.qty) - Number(it.qty);
      });
      o.restocked = false;
    }
    o.status = st;
    if (st === 'delivered') o.flag = 'none';
    save();
    closeSheet();
    render();
    toast('الأوردر #' + o.no + ': ' + ST[st]);
  }

  /* ---------- صنف / شركة شحن ---------- */
  function itemForm(p) {
    var isNew = !p;
    p = p || { name: '', unit: 'قطعة', cost: '', price: '', qty: 0, low: 3 };
    return '<h3>' + (isNew ? 'صنف جديد' : 'تعديل الصنف') + '</h3>' +
      '<label class="field"><span>اسم الصنف</span><input id="pName" value="' + esc(p.name) + '"></label>' +
      '<div class="row" style="gap:8px"><label class="field grow"><span>الوحدة</span><input id="pUnit" value="' + esc(p.unit || '') + '" placeholder="قطعة"></label>' +
      '<label class="field grow"><span>الكمية</span><input id="pQty" type="number" inputmode="decimal" value="' + esc(p.qty) + '"></label></div>' +
      '<div class="row" style="gap:8px"><label class="field grow"><span>تكلفة الشراء</span><input id="pCost" type="number" inputmode="decimal" value="' + esc(p.cost) + '"></label>' +
      '<label class="field grow"><span>سعر البيع</span><input id="pPrice" type="number" inputmode="decimal" value="' + esc(p.price) + '"></label></div>' +
      '<label class="field"><span>تنبيه لو الكمية وصلت لكام</span><input id="pLow" type="number" inputmode="decimal" value="' + esc(p.low) + '"></label>' +
      '<div class="actions"><button class="btn ghost" data-act="close-sheet">إلغاء</button>' +
      '<button class="btn primary" data-act="save-item" data-id="' + (p.id || '') + '">حفظ</button></div>' +
      (isNew ? '' : '<button class="btn sm danger block" style="margin-top:10px" data-act="del-item" data-id="' + p.id + '">حذف الصنف</button>');
  }

  function saveItemForm(id) {
    var name = ((document.getElementById('pName') || {}).value || '').trim();
    if (!name) { alert('اكتب اسم الصنف'); return; }
    var data = {
      name: name,
      unit: ((document.getElementById('pUnit') || {}).value || '').trim() || 'قطعة',
      qty: Number((document.getElementById('pQty') || {}).value || 0),
      cost: Number((document.getElementById('pCost') || {}).value || 0),
      price: Number((document.getElementById('pPrice') || {}).value || 0),
      low: Number((document.getElementById('pLow') || {}).value || 0)
    };
    if (id) {
      var p = productById(id);
      if (p) Object.assign(p, data);
    } else {
      data.id = uid('pd');
      state.products.push(data);
    }
    save(); closeSheet(); render();
  }

  function courierForm(c) {
    var isNew = !c;
    c = c || { name: '', cost: '' };
    return '<h3>' + (isNew ? 'شركة شحن جديدة' : 'تعديل شركة الشحن') + '</h3>' +
      '<label class="field"><span>اسم الشركة</span><input id="cName" value="' + esc(c.name) + '" placeholder="أرامكس"></label>' +
      '<label class="field"><span>تكلفة الشحن للأوردر</span><input id="cCost" type="number" inputmode="decimal" value="' + esc(c.cost) + '" placeholder="0"></label>' +
      '<div class="actions"><button class="btn ghost" data-act="close-sheet">إلغاء</button>' +
      '<button class="btn primary" data-act="save-courier" data-id="' + (c.id || '') + '">حفظ</button></div>' +
      (isNew ? '' : '<button class="btn sm danger block" style="margin-top:10px" data-act="del-courier" data-id="' + c.id + '">حذف الشركة</button>');
  }

  function saveCourierForm(id) {
    var name = ((document.getElementById('cName') || {}).value || '').trim();
    if (!name) { alert('اكتب اسم الشركة'); return; }
    var cost = Number((document.getElementById('cCost') || {}).value || 0);
    if (id) {
      var c = state.couriers.filter(function (x) { return x.id === id; })[0];
      if (c) { c.name = name; c.cost = cost; }
    } else {
      state.couriers.push({ id: uid('cr'), name: name, cost: cost });
    }
    save(); closeSheet(); render();
  }

  /* ---------- نسخة احتياطية ---------- */
  function downloadBackup() {
    var data = JSON.stringify({ app: 'shop', version: 1, exportedAt: new Date().toISOString(), settings: state.settings, products: state.products, orders: state.orders, couriers: state.couriers }, null, 2);
    var blob = new Blob([data], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var d = new Date();
    var name = 'matgary-backup-' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + '.json';
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    var note = document.getElementById('backupNote');
    if (note) note.textContent = 'اتنزل الملف: ' + name;
  }

  function restoreFromFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(String(reader.result));
        if (!data || !Array.isArray(data.products)) throw new Error('الملف مش نسخة من متجري');
        if (!confirm('هيتم استبدال كل البيانات الحالية (' + data.products.length + ' صنف). متأكد؟')) return;
        state.settings = data.settings || clone(DEFAULTS.settings);
        state.products = data.products || [];
        state.orders = Array.isArray(data.orders) ? data.orders : [];
        state.couriers = Array.isArray(data.couriers) ? data.couriers : [];
        save(); render();
        var n2 = document.getElementById('backupNote');
        if (n2) n2.textContent = 'اترجعت النسخة: ' + state.products.length + ' صنف و' + state.orders.length + ' أوردر';
      } catch (e) {
        var note = document.getElementById('backupNote');
        if (note) note.textContent = 'مش قادر أقرا الملف: ' + (e && e.message ? e.message : '');
      }
    };
    reader.readAsText(file);
  }

  function toast(msg) {
    var t = document.createElement('div');
    t.textContent = msg;
    t.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#12605a;color:#fff;padding:11px 18px;border-radius:999px;font-size:13px;z-index:99;box-shadow:0 6px 20px rgba(0,0,0,.35)';
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 1800);
  }

  /* ---------- الأحداث ---------- */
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
    if (act === 'go') {
      view = el.dataset.view;
      if (el.dataset.filter) orderFilter = el.dataset.filter;
      render(); return;
    }
    if (act === 'filter') { orderFilter = el.dataset.filter; render(); return; }
    if (act === 'open-order') { orderSheet(el.dataset.id); return; }
    if (act === 'new-order') { draft = newDraft(); orderForm(); return; }
    if (act === 'new-item') { openSheet(itemForm(null)); return; }
    if (act === 'edit-item') { openSheet(itemForm(productById(el.dataset.id))); return; }
    if (act === 'open-customer') { customerSheet(el.dataset.key); return; }
    if (act === 'month') { monthOffset = Number(el.dataset.off); render(); return; }
    if (act === 'new-courier') { openSheet(courierForm(null)); return; }
    if (act === 'edit-courier') {
      openSheet(courierForm(state.couriers.filter(function (c) { return c.id === el.dataset.id; })[0]));
      return;
    }
    if (act === 'save-settings') {
      state.settings.store = ((document.getElementById('setStore') || {}).value || '').trim();
      state.settings.currency = ((document.getElementById('setCurrency') || {}).value || '').trim() || 'ج.م';
      state.settings.fee = Number((document.getElementById('setFee') || {}).value || 0);
      save(); render(); toast('اتحفظت الإعدادات'); return;
    }
    if (act === 'backup') { downloadBackup(); return; }
    if (act === 'restore') {
      var inp = document.getElementById('restoreFile');
      if (inp) { inp.value = ''; inp.click(); }
      return;
    }
    if (act === 'about') {
      openSheet('<h3>متجري</h3>' + aboutHTML() + '<div class="actions" style="margin-top:14px"><button class="btn ghost" data-act="close-sheet">تمام</button></div>');
      return;
    }
    if (act === 'reset') {
      if (!confirm('هيتم مسح كل الأصناف والأوردرات من على الموبايل. متأكد؟')) return;
      state = clone(DEFAULTS); save(); render(); toast('اتمسحت البيانات'); return;
    }
  });

  document.querySelector('.hdr').addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    if (el.dataset.act === 'new-order') { draft = newDraft(); orderForm(); }
  });

  document.getElementById('view').addEventListener('input', function (e) {
    if (e.target && e.target.id === 'searchBox') {
      search = e.target.value;
      render();
      var si = document.getElementById('searchBox');
      if (si) { si.focus(); si.setSelectionRange(si.value.length, si.value.length); }
    }
  });

  document.getElementById('view').addEventListener('change', function (e) {
    if (e.target && e.target.id === 'restoreFile') restoreFromFile(e.target.files && e.target.files[0]);
  });

  document.getElementById('sheet').addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var act = el.dataset.act;
    if (act === 'close-sheet') { closeSheet(); return; }
    if (act === 'set-status') { setStatus(el.dataset.id, el.dataset.st); return; }
    if (act === 'flag') {
      var o = orderById(el.dataset.id);
      if (!o) return;
      o.flag = o.flag === el.dataset.flag ? 'none' : el.dataset.flag;
      save(); orderSheet(o.id); render();
      return;
    }
    if (act === 'del-order') {
      var o2 = orderById(el.dataset.id);
      if (!o2) return;
      if (!confirm('حذف الأوردر #' + o2.no + '؟')) return;
      if (!o2.restocked) {
        o2.items.forEach(function (it) {
          var p = productById(it.pid);
          if (p) p.qty = Number(p.qty) + Number(it.qty);
        });
      }
      state.orders = state.orders.filter(function (x) { return x.id !== o2.id; });
      save(); closeSheet(); render(); toast('اتحذف الأوردر'); return;
    }
    if (act === 'step') { stepItem(el.dataset.id, Number(el.dataset.d)); return; }
    if (act === 'save-order') { saveOrder(); return; }
    if (act === 'save-item') { saveItemForm(el.dataset.id || null); return; }
    if (act === 'del-item') {
      if (!confirm('حذف الصنف؟')) return;
      state.products = state.products.filter(function (p) { return p.id !== el.dataset.id; });
      save(); closeSheet(); render(); return;
    }
    if (act === 'save-courier') { saveCourierForm(el.dataset.id || null); return; }
    if (act === 'del-courier') {
      if (!confirm('حذف الشركة؟')) return;
      state.couriers = state.couriers.filter(function (c) { return c.id !== el.dataset.id; });
      save(); closeSheet(); render(); return;
    }
  });

  document.getElementById('sheet').addEventListener('change', function (e) {
    if (e.target && e.target.id === 'nCourier') {
      syncDraft();
      var cc = state.couriers.filter(function (c) { return c.id === draft.courierId; })[0];
      var sc = document.getElementById('nShip');
      if (cc && sc) { sc.value = cc.cost; draft.shipCharge = cc.cost; }
      orderForm();
    }
  });

  render();
})();
