/* تطبيق تجارتي: أصناف، مخزون، مبيعات، مرتجعات.
   كل البيانات على الموبايل (localStorage). */
(function () {
  'use strict';

  var KEY = 'biz.v1';
  var I = window.I;
  var CREDIT = '<div class="credit"><button class="credit-btn" data-act="about"><span>Developed by Kareem Gomaa</span></button></div>';
  var DEFAULTS = { items: [], sales: [], moves: [], returns: [], version: 1 };

  var state = load();
  var view = 'home';
  var formPhoto = '';

  function contactHTML() {
    return '<div class="contact">' +
      '<a href="tel:+201126214046">' + I('phone') + ' +20 112 621 4046</a>' +
      '<a href="mailto:gomaa9914@gmail.com">' + I('mail') + ' gomaa9914@gmail.com</a>' +
      /* مكان لينكدإن، يتحط هنا لما يجهز */
    '</div>';
  }
  function aboutHTML() {
    return '<div class="credit" style="border:0;margin:0;padding:2px 0"><span>Developed by Kareem Gomaa</span></div>' + contactHTML();
  }

  function uid(p) { return p + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3); }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!s) return JSON.parse(JSON.stringify(DEFAULTS));
      ['items', 'sales', 'moves', 'returns'].forEach(function (k) { if (!Array.isArray(s[k])) s[k] = []; });
      return s;
    } catch (e) { return JSON.parse(JSON.stringify(DEFAULTS)); }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { try { toast('مساحة الجهاز اتملّت، شيل صور قديمة أو نزّل نسخة احتياطية'); } catch (e2) {} } }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function n(v) { var x = Number(v || 0); return x.toLocaleString('en-US', { maximumFractionDigits: 2 }); }
  function money(v) { return n(v) + ' ج.م'; }
  function startOfDay(d) { var x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); }
  function startOfMonth(d) { var x = new Date(d); x.setDate(1); x.setHours(0, 0, 0, 0); return x.getTime(); }
  function itemById(id) { return state.items.find(function (i) { return i.id === id; }); }
  function findItem() { return null; }

  function sum(arr, f) { return arr.reduce(function (a, b) { return a + Number(f(b) || 0); }, 0); }
  function salesSince(ts) { return state.sales.filter(function (s) { return s.at >= ts; }); }
  function returnsSince(ts) { return state.returns.filter(function (r) { return r.at >= ts; }); }

  function render() {
    var d = new Date();
    var days = ['الأحد', 'الاتنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    document.getElementById('todayLine').textContent = days[d.getDay()] + ' ' + d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear();
    var lowN = lowItems().length;
    document.getElementById('stockBadge').textContent = state.items.length + ' صنف' + (lowN ? ' · ' + lowN + ' تحت الحد' : '');
    document.getElementById('stockBadge').className = 'badge ' + (lowN ? 'red' : 'blue');
    document.querySelectorAll('#seg button').forEach(function (b) { b.classList.toggle('on', b.dataset.view === view); });

    var v = document.getElementById('view');
    if (view === 'home') v.innerHTML = viewHome();
    else if (view === 'sell') v.innerHTML = viewSell();
    else if (view === 'stockin') v.innerHTML = viewStockIn();
    else if (view === 'items') v.innerHTML = viewItems();
    else if (view === 'returns') v.innerHTML = viewReturns();
    else v.innerHTML = viewScan();

    if (view === 'sell' || view === 'stockin') wireSelects();
    if (view === 'scan') startScan();
    else stopScan();
    var pin = document.getElementById('photoIn');
    if (pin) pin.addEventListener('change', function () { onPhotoEntry(this.files && this.files[0]); });
    var rf = document.getElementById('restoreFile');
    if (rf) rf.addEventListener('change', function () { restoreFromFile(this.files && this.files[0]); });
  }

  function lowItems() {
    return state.items.filter(function (i) { return Number(i.qty) <= Number(i.low || 0); });
  }

  function viewHome() {
    var t0 = startOfDay(new Date()), m0 = startOfMonth(new Date());
    var sToday = salesSince(t0), sMonth = salesSince(m0);
    var rToday = returnsSince(t0), rMonth = returnsSince(m0);
    var salesT = sum(sToday, function (s) { return s.total; });
    var profitT = sum(sToday, function (s) { return (s.price - s.cost) * s.qty; });
    var salesM = sum(sMonth, function (s) { return s.total; });
    var profitM = sum(sMonth, function (s) { return (s.price - s.cost) * s.qty; });
    var retT = sum(rToday, function (r) { return r.qty * r.price; });
    var retM = sum(rMonth, function (r) { return r.qty * r.price; });

    var html = '<div class="kpis">';
    html += '<div class="kpi blue"><div class="lbl">مبيعات النهاردة</div><div class="val">' + n(salesT) + ' <small>ج.م</small></div>' +
      '<div class="lbl" style="margin-top:4px">صافي بعد المرتجعات: ' + money(salesT - retT) + '</div></div>';
    html += '<div class="kpi green"><div class="lbl">أرباح النهاردة</div><div class="val">' + n(profitT) + ' <small>ج.م</small></div>' +
      '<div class="lbl" style="margin-top:4px">' + sToday.length + ' عملية بيع</div></div>';
    html += '<div class="kpi"><div class="lbl">مبيعات الشهر</div><div class="val">' + n(salesM) + ' <small>ج.م</small></div>' +
      '<div class="lbl" style="margin-top:4px">مرتجعات: ' + money(retM) + '</div></div>';
    html += '<div class="kpi"><div class="lbl">أرباح الشهر</div><div class="val">' + n(profitM) + ' <small>ج.م</small></div>' +
      '<div class="lbl" style="margin-top:4px">' + sMonth.length + ' عملية</div></div>';
    html += '</div>';

    var low = lowItems();
    if (low.length) {
      html += '<div class="lowbox"><div class="row between" style="margin-bottom:6px"><b class="h-ico">' + I('warning') + ' أصناف قرّبت تخلص</b><span class="badge red">' + low.length + '</span></div>';
      low.slice(0, 8).forEach(function (i) {
        html += '<div class="lowrow"><span>' + esc(i.name) + '</span><span style="color:#ffb3b3">باقي ' + n(i.qty) + ' ' + esc(i.unit || '') + '</span></div>';
      });
      html += '<button class="btn sm block ghost" style="margin-top:8px" data-act="go" data-view="stockin">زوّد المخزون</button></div>';
    } else if (state.items.length) {
      html += '<div class="card okbox" style="border-color:rgba(126,217,87,.3);background:rgba(126,217,87,.08)"><b>' + I('check') + ' المخزون كله فوق الحد</b></div>';
    }

    html += '<div class="card"><h2>آخر عمليات البيع</h2>';
    if (!state.sales.length) html += '<div class="mini muted">لسه مفيش مبيعات. اضغط "بيع" وسجّل أول عملية.</div>';
    state.sales.slice(0, 6).forEach(function (s) {
      var dt = new Date(s.at);
      html += '<div class="list-row"><span class="grow ellipsis">' + esc(s.name) + ' × ' + n(s.qty) + '</span>' +
        '<span>' + money(s.total) + '</span><span class="mini">' + dt.getHours() + ':' + String(dt.getMinutes()).padStart(2, '0') + '</span></div>';
    });
    html += '</div>';

    html += '<div class="card"><h2>نسخة احتياطية</h2>' +
      '<div class="mini muted" style="margin-bottom:10px">نزّل ملف فيه كل الأصناف والمبيعات والمرتجعات، وارجعه في أي وقت أو على موبايل تاني.</div>' +
      '<div class="row" style="gap:8px"><button class="btn sm primary grow" data-act="backup">تنزيل نسخة</button>' +
      '<button class="btn sm ghost grow" data-act="restore">استرجاع من ملف</button></div>' +
      '<input type="file" id="restoreFile" accept="application/json,.json" hidden>' +
      '<div class="mini" id="backupNote" style="margin-top:8px;min-height:14px"></div></div>';

    if (!state.items.length) {
      html += '<div class="card"><b>ابدأ من هنا</b><div class="mini muted" style="margin:6px 0 10px">ضيف أصنافك الأول: الاسم، الوحدة، سعر الشراء، سعر البيع، والكمية.</div>' +
        '<button class="btn primary block" data-act="go" data-view="items">إضافة الأصناف</button></div>';
    }
    html += CREDIT;
    return html;
  }

  function itemOptions(selected) {
    if (!state.items.length) return '<option value="">مفيش أصناف، ضيفها الأول</option>';
    return state.items.map(function (i) {
      return '<option value="' + i.id + '"' + (i.id === selected ? ' selected' : '') + '>' + esc(i.name) + ' (' + n(i.qty) + ' ' + esc(i.unit || '') + ')</option>';
    }).join('');
  }

  function viewSell() {
    var html = '<div class="card"><h2>تسجيل بيع</h2>' +
      '<label class="field"><span>الصنف</span><select id="sellItem">' + itemOptions() + '</select></label>' +
      '<div class="row" style="gap:8px"><label class="field grow"><span>الكمية</span><input id="sellQty" type="number" inputmode="decimal" value="1"></label>' +
      '<label class="field grow"><span>سعر الوحدة</span><input id="sellPrice" type="number" inputmode="decimal" placeholder="0"></label></div>' +
      '<div class="row between" style="margin:4px 0 12px"><span class="muted">الإجمالي</span><span class="big-total" id="sellTotal">0</span></div>' +
      '<button class="btn primary block" data-act="do-sell">تم البيع</button></div>';

    var t0 = startOfDay(new Date());
    var today = salesSince(t0);
    html += '<div class="card"><h2>مبيعات النهاردة (' + money(sum(today, function (s) { return s.total; })) + ')</h2>';
    if (!today.length) html += '<div class="mini muted">مفيش مبيعات النهاردة لسه.</div>';
    today.slice().reverse().forEach(function (s) {
      var dt = new Date(s.at);
      html += '<div class="list-row"><span class="grow ellipsis">' + esc(s.name) + ' × ' + n(s.qty) + '</span>' +
        '<span>' + money(s.total) + '</span><span class="mini">' + dt.getHours() + ':' + String(dt.getMinutes()).padStart(2, '0') + '</span></div>';
    });
    html += '</div>';
    html += CREDIT;
    return html;
  }

  function viewStockIn() {
    var html = '<div class="card"><h2>تزويد مخزون</h2>' +
      '<label class="field"><span>الصنف</span><select id="inItem">' + itemOptions() + '</select></label>' +
      '<div class="row" style="gap:8px"><label class="field grow"><span>الكمية الواردة</span><input id="inQty" type="number" inputmode="decimal" value="1"></label>' +
      '<label class="field grow"><span>سعر الشراء للوحدة</span><input id="inCost" type="number" inputmode="decimal" placeholder="0"></label></div>' +
      '<button class="btn primary block" data-act="do-stockin">إضافة للمخزون</button></div>';

    html += '<div class="card"><h2>آخر عمليات التزويد</h2>';
    if (!state.moves.length) html += '<div class="mini muted">مفيش عمليات تزويد لسه.</div>';
    state.moves.slice(-8).reverse().forEach(function (m) {
      var dt = new Date(m.at);
      html += '<div class="list-row"><span class="grow ellipsis">' + esc(m.name) + ' +' + n(m.qty) + '</span>' +
        '<span>' + money(m.cost) + '</span><span class="mini">' + dt.getDate() + '/' + (dt.getMonth() + 1) + '</span></div>';
    });
    html += '</div>';
    html += CREDIT;
    return html;
  }

  function viewItems() {
    var html = '<div class="row between" style="margin-bottom:10px"><b>الأصناف (' + state.items.length + ')</b>' +
      '<button class="btn sm primary" data-act="new-item">+ صنف جديد</button></div>';
    if (!state.items.length) return html + '<div class="empty">مفيش أصناف. اضغط "صنف جديد" وابدأ.</div>' + CREDIT;
    state.items.forEach(function (i) {
      var low = Number(i.qty) <= Number(i.low || 0);
      html += '<div class="item" style="flex-wrap:wrap">' +
        (i.photo ? '<img class="thumb" src="' + i.photo + '" alt="">' : '') +
        '<div class="nm"><b>' + esc(i.name) + '</b><span>شراء ' + n(i.cost) + ' · بيع ' + n(i.price) + ' · حد ' + n(i.low) + '</span></div>' +
        '<div class="qty' + (low ? ' low' : '') + '">' + n(i.qty) + '<div class="mini">' + esc(i.unit || '') + '</div></div>' +
        '<div class="acts" style="display:flex;gap:6px;flex:1 1 100%;margin-top:8px">' +
        '<button class="btn sm gold grow" data-act="quick-sell" data-id="' + i.id + '">بيع</button>' +
        '<button class="btn sm ghost grow" data-act="edit-item" data-id="' + i.id + '">تعديل</button></div></div>';
    });
    html += CREDIT;
    return html;
  }

  function viewReturns() {
    var html = '<div class="card"><h2>تسجيل مرتجع</h2>' +
      '<div class="mini muted" style="margin-bottom:10px">المرتجع بيتسجل لوحده ومش بيغيّر المخزون غير لو فعّلت "رجّعها للمخزون".</div>' +
      '<label class="field"><span>الصنف</span><select id="retItem">' + itemOptions() + '</select></label>' +
      '<div class="row" style="gap:8px"><label class="field grow"><span>الكمية</span><input id="retQty" type="number" inputmode="decimal" value="1"></label>' +
      '<label class="field grow"><span>سعر الاسترداد للوحدة</span><input id="retPrice" type="number" inputmode="decimal" placeholder="0"></label></div>' +
      '<label class="field"><span>السبب</span><input id="retReason" placeholder="مثال: عيب صناعة / العميل رجعها"></label>' +
      '<label class="row" style="gap:8px;margin-bottom:12px"><input type="checkbox" id="retRestock" style="width:20px;height:20px;flex:0 0 20px"><span class="small">رجّعها للمخزون (تزيد الكمية)</span></label>' +
      '<button class="btn primary block" data-act="do-return">تسجيل المرتجع</button></div>';

    var t0 = startOfDay(new Date()), m0 = startOfMonth(new Date());
    var rt = returnsSince(t0), rm = returnsSince(m0);
    html += '<div class="card"><h2>مرتجعات النهاردة (' + money(sum(rt, function (r) { return r.qty * r.price; })) + ')</h2>' +
      '<div class="mini muted">مرتجعات الشهر: ' + money(sum(rm, function (r) { return r.qty * r.price; })) + ' · ' + rm.length + ' مرتجع</div>';
    if (!rm.length) html += '<div class="mini muted" style="margin-top:8px">مفيش مرتجعات.</div>';
    rm.slice().reverse().slice(0, 10).forEach(function (r) {
      var dt = new Date(r.at);
      html += '<div class="list-row"><span class="grow ellipsis">' + esc(r.name) + ' × ' + n(r.qty) + (r.reason ? '، ' + esc(r.reason) : '') + '</span>' +
        '<span>' + money(r.qty * r.price) + '</span><span class="mini">' + (r.restocked ? 'للمخزن' : 'بدون مخزون') + '</span></div>';
    });
    html += '</div>';
    return html;
  }

  function viewScan() {
    var html = '<div class="card"><h2>باركود</h2>' +
      '<div class="mini muted" style="margin-bottom:10px">اكتب رقم الباركود، أو صوّره بكاميرا الموبايل. القراءة بتحصل على الجهاز من غير نت.</div>' +
      '<div class="row" style="gap:8px"><input id="bcInput" placeholder="رقم الباركود" inputmode="numeric" style="flex:1">' +
      '<button class="btn primary" data-act="bc-find">بحث</button></div>' +
      '<div id="bcResult" style="margin-top:10px"></div>' +
      '<button class="btn block ghost" style="margin-top:10px" id="scanBtn" data-act="scan-cam" hidden>' + I('camera') + ' امسح بالكاميرا</button>' +
      '<video id="scanVideo" style="width:100%;border-radius:14px;margin-top:10px;display:none" playsinline muted></video>' +
      '<div class="mini muted" id="scanNote" style="margin-top:8px"></div>' +
      '</div>';
    html += '<div class="card"><h2>صنف جديد بالصورة</h2>' +
      '<div class="mini muted" style="margin-bottom:10px">صوّر الصنف أو علبته. الصورة بتتحفظ مع الصنف، ولو الباركود ظاهر في الصورة بيتقرا لوحده ويتحط في الخانة، والباقي بتكتبه انت.</div>' +
      '<button class="btn primary block" data-act="photo-entry">' + I('camera') + ' صوّر وصنّف</button>' +
      '<input type="file" id="photoIn" accept="image/*" capture="environment" hidden>' +
      '<div class="mini" id="photoEntryNote" style="margin-top:8px;min-height:14px"></div>' +
      '<div class="mini muted" style="margin-top:8px">قراءة الاسم والسعر من الصورة نفسها (OCR) محتاجة خدمة مدفوعة على النت، الشاشة دي مش بتوعد بيها، وبتقرا الباركود بس.</div></div>';
    html += CREDIT;
    return html;
  }

  /* ---------- منطق ---------- */
  function doSell() {
    var id = (document.getElementById('sellItem') || {}).value;
    var qty = Number((document.getElementById('sellQty') || {}).value || 0);
    var price = Number((document.getElementById('sellPrice') || {}).value || 0);
    var it = itemById(id);
    if (!it) { alert('اختار صنف الأول'); return; }
    if (!(qty > 0)) { alert('الكمية لازم تكون أكبر من صفر'); return; }
    if (!(price > 0)) { alert('اكتب سعر البيع'); return; }
    if (qty > Number(it.qty)) {
      if (!confirm('الكمية أكبر من الموجود في المخزون (' + n(it.qty) + '). أسجلها برضه؟')) return;
    }
    state.sales.push({ id: uid('sl'), itemId: it.id, name: it.name, qty: qty, price: price, cost: Number(it.cost || 0), total: qty * price, at: Date.now() });
    it.qty = Number(it.qty) - qty;
    save();
    toast('اتسجل بيع ' + money(qty * price));
    render();
  }

  function doStockIn() {
    var id = (document.getElementById('inItem') || {}).value;
    var qty = Number((document.getElementById('inQty') || {}).value || 0);
    var cost = Number((document.getElementById('inCost') || {}).value || 0);
    var it = itemById(id);
    if (!it) { alert('اختار صنف الأول'); return; }
    if (!(qty > 0)) { alert('الكمية لازم تكون أكبر من صفر'); return; }
    it.qty = Number(it.qty) + qty;
    if (cost > 0) it.cost = cost;
    state.moves.push({ id: uid('mv'), itemId: it.id, name: it.name, qty: qty, cost: cost || Number(it.cost || 0), at: Date.now() });
    save();
    toast('اتزود ' + n(qty) + ' ' + (it.unit || ''));
    render();
  }

  function doReturn() {
    var id = (document.getElementById('retItem') || {}).value;
    var qty = Number((document.getElementById('retQty') || {}).value || 0);
    var price = Number((document.getElementById('retPrice') || {}).value || 0);
    var reason = ((document.getElementById('retReason') || {}).value || '').trim();
    var restock = !!(document.getElementById('retRestock') || {}).checked;
    var it = itemById(id);
    if (!it) { alert('اختار صنف الأول'); return; }
    if (!(qty > 0)) { alert('الكمية لازم تكون أكبر من صفر'); return; }
    state.returns.push({ id: uid('rt'), itemId: it.id, name: it.name, qty: qty, price: price, reason: reason, restocked: restock, at: Date.now() });
    if (restock) it.qty = Number(it.qty) + qty;
    save();
    toast('اتسجل المرتجع');
    render();
  }

  function wireSelects() {
    var sel = document.getElementById('sellItem');
    if (sel) {
      var upd = function () {
        var it = itemById(sel.value);
        var priceEl = document.getElementById('sellPrice');
        if (it && priceEl) priceEl.value = it.price;
        updTotal();
      };
      sel.addEventListener('change', upd);
      var q = document.getElementById('sellQty');
      if (q) q.addEventListener('input', updTotal);
      var p = document.getElementById('sellPrice');
      if (p) p.addEventListener('input', updTotal);
      upd();
    }
    var sel2 = document.getElementById('inItem');
    if (sel2) {
      sel2.addEventListener('change', function () {
        var it = itemById(sel2.value);
        var c = document.getElementById('inCost');
        if (it && c) c.value = it.cost;
      });
      var it0 = itemById(sel2.value);
      var c0 = document.getElementById('inCost');
      if (it0 && c0) c0.value = it0.cost;
    }
    var sel3 = document.getElementById('retItem');
    if (sel3) {
      sel3.addEventListener('change', function () {
        var it = itemById(sel3.value);
        var pr = document.getElementById('retPrice');
        if (it && pr) pr.value = it.price;
      });
    }
  }

  function updTotal() {
    var q = Number((document.getElementById('sellQty') || {}).value || 0);
    var p = Number((document.getElementById('sellPrice') || {}).value || 0);
    var el = document.getElementById('sellTotal');
    if (el) el.textContent = money(q * p);
  }

  /* ---------- شيت إضافة/تعديل صنف ---------- */
  var sheetBack = document.getElementById('sheetBack');
  var sheet = document.getElementById('sheet');

  function openSheet(html) {
    sheet.innerHTML = html;
    sheetBack.classList.add('open');
    var fp = document.getElementById('fPhoto');
    if (fp) fp.addEventListener('change', function () {
      var f = this.files && this.files[0];
      if (!f) return;
      var note = document.getElementById('photoNote');
      shrinkImage(f, 560, 0.6).then(function (d) {
        formPhoto = d;
        var old = sheet.querySelector('.photoPrev');
        if (old) old.remove();
        var im = document.createElement('img');
        im.className = 'photoPrev'; im.src = d; im.alt = 'صورة الصنف';
        if (note && note.parentNode) note.parentNode.appendChild(im);
        if (note) note.textContent = 'الصورة جاهزة (' + Math.round(d.length / 1400) + ' كيلو تقريباً)، هتتحفظ مع الصنف.';
      }).catch(function () { if (note) note.textContent = 'مش قادر أقرا الصورة'; });
    });
  }
  function closeSheet() { sheetBack.classList.remove('open'); sheet.innerHTML = ''; }
  sheetBack.addEventListener('click', function (e) { if (e.target === sheetBack) closeSheet(); });

  function itemForm(it, photoOverride) {
    var isNew = !it;
    it = it || { name: '', unit: 'قطعة', cost: '', price: '', qty: 0, low: 5, barcode: '', photo: '' };
    formPhoto = photoOverride !== undefined ? photoOverride : (it.photo || '');
    return '<h3>' + (isNew ? 'صنف جديد' : 'تعديل الصنف') + '</h3>' +
      '<label class="field"><span>اسم الصنف</span><input id="fName" value="' + esc(it.name) + '"></label>' +
      '<div class="row" style="gap:8px"><label class="field grow"><span>الوحدة</span><input id="fUnit" value="' + esc(it.unit || '') + '" placeholder="قطعة / كرتونة / كيلو"></label>' +
      '<label class="field grow"><span>الكمية الحالية</span><input id="fQty" type="number" inputmode="decimal" value="' + esc(it.qty) + '"></label></div>' +
      '<div class="row" style="gap:8px"><label class="field grow"><span>سعر الشراء</span><input id="fCost" type="number" inputmode="decimal" value="' + esc(it.cost) + '"></label>' +
      '<label class="field grow"><span>سعر البيع</span><input id="fPrice" type="number" inputmode="decimal" value="' + esc(it.price) + '"></label></div>' +
      '<div class="row" style="gap:8px"><label class="field grow"><span>حد التنبيه (يطلع تحذير لو الكمية وصلت له)</span><input id="fLow" type="number" inputmode="decimal" value="' + esc(it.low) + '"></label></div>' +
      '<label class="field"><span>باركود (اختياري)</span><input id="fBarcode" inputmode="numeric" value="' + esc(it.barcode || '') + '"></label>' +
      '<div class="field"><span>صورة الصنف (اختياري)</span>' +
        '<div class="row" style="gap:8px"><button type="button" class="btn sm ghost grow" data-act="pick-photo">' + I('camera') + ' صوّر الصنف</button>' +
        '<button type="button" class="btn sm ghost" data-act="clear-photo">شيل الصورة</button></div>' +
        '<input type="file" id="fPhoto" accept="image/*" capture="environment" hidden>' +
        '<div class="mini muted" id="photoNote" style="margin-top:6px">الصورة بتتحفظ على الجهاز وبتتصغّر أوتوماتيك.</div>' +
        (formPhoto ? '<img class="photoPrev" src="' + formPhoto + '" alt="صورة الصنف">' : '') +
      '</div>' +
      '<div class="actions"><button class="btn ghost" data-act="close-sheet">إلغاء</button>' +
      '<button class="btn primary" data-act="save-item" data-id="' + (it.id || '') + '">حفظ</button></div>' +
      (isNew ? '' : '<button class="btn sm danger block" style="margin-top:10px" data-act="del-item" data-id="' + it.id + '">حذف الصنف</button>');
  }

  function saveItemForm(id) {
    var name = ((document.getElementById('fName') || {}).value || '').trim();
    if (!name) { alert('اكتب اسم الصنف'); return; }
    var data = {
      name: name,
      unit: ((document.getElementById('fUnit') || {}).value || '').trim() || 'قطعة',
      qty: Number((document.getElementById('fQty') || {}).value || 0),
      cost: Number((document.getElementById('fCost') || {}).value || 0),
      price: Number((document.getElementById('fPrice') || {}).value || 0),
      low: Number((document.getElementById('fLow') || {}).value || 0),
      barcode: ((document.getElementById('fBarcode') || {}).value || '').trim(),
      photo: formPhoto || ''
    };
    if (id) {
      var it = itemById(id);
      if (it) Object.assign(it, data);
    } else {
      data.id = uid('it');
      state.items.push(data);
    }
    save(); closeSheet(); render();
  }

  /* ---------- صور ---------- */
  function shrinkImage(file, max, quality) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () {
        var img = new Image();
        img.onload = function () {
          var w = img.width, h = img.height;
          var sc = Math.min(1, max / Math.max(w, h));
          var cv = document.createElement('canvas');
          cv.width = Math.max(1, Math.round(w * sc)); cv.height = Math.max(1, Math.round(h * sc));
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          res(cv.toDataURL('image/jpeg', quality));
        };
        img.onerror = function () { rej(new Error('الصورة مش مقروءة')); };
        img.src = fr.result;
      };
      fr.onerror = function () { rej(new Error('مش قادر أقرا الملف')); };
      fr.readAsDataURL(file);
    });
  }

  function onPhotoEntry(file) {
    if (!file) return;
    var note = document.getElementById('photoEntryNote');
    if (note) note.textContent = 'بجهّز الصورة…';
    shrinkImage(file, 900, 0.72).then(function (big) {
      var det = ('BarcodeDetector' in window) ? new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'code_128', 'upc_a', 'upc_e', 'qr_code', 'itf'] }) : null;
      var step = det ? fetch(big).then(function (r) { return r.blob(); })
        .then(function (b) { return createImageBitmap(b); })
        .then(function (bm) { return det.detect(bm); }) : Promise.resolve([]);
      return step.catch(function () { return []; }).then(function (codes) {
        var code = (codes && codes.length) ? String(codes[0].rawValue || '') : '';
        return shrinkImage(file, 560, 0.6).then(function (small) {
          var found = code ? state.items.find(function (i) { return (i.barcode || '') === code; }) : null;
          if (found) {
            if (note) note.textContent = 'الباركود ' + code + ' مسجّل بالفعل: ' + found.name + '، الصورة هتتحدث عليه.';
            openSheet(itemForm(found, small));
            return;
          }
          openSheet(itemForm(null, small));
          var bc = document.getElementById('fBarcode');
          if (bc && code) bc.value = code;
          if (note) note.textContent = code ? ('اتقرأ باركود ' + code + '، كمّل الاسم والسعر') : 'الصورة اتاخدت. الباركود مش ظاهر فيها، اكتبه لو محتاج.';
        });
      });
    }).catch(function (e) {
      if (note) note.textContent = 'مش قادر أقرا الصورة: ' + (e && e.message ? e.message : 'خطأ');
    });
  }
  var scanStream = null, scanTimer = null;

  function bcFind() {
    var code = ((document.getElementById('bcInput') || {}).value || '').trim();
    var box = document.getElementById('bcResult');
    if (!code) return;
    var it = state.items.find(function (i) { return (i.barcode || '') === code; }) ||
      state.items.find(function (i) { return i.name.indexOf(code) !== -1; });
    if (!it) { box.innerHTML = '<div class="mini" style="color:#ffb3b3">مفيش صنف بالباركود ده. ضيفه من الأصناف.</div>'; return; }
    box.innerHTML = '<div class="item"><div class="nm"><b>' + esc(it.name) + '</b><span>باقي ' + n(it.qty) + ' ' + esc(it.unit || '') + ' · بيع ' + n(it.price) + '</span></div>' +
      '<button class="btn sm gold" data-act="quick-sell" data-id="' + it.id + '">بيع</button></div>';
  }

  function startScan() {
    var btn = document.getElementById('scanBtn');
    var note = document.getElementById('scanNote');
    if (!btn) return;
    var supported = ('BarcodeDetector' in window) && navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
    if (!supported) {
      if (note) note.textContent = 'الكاميرا للمسح مش متاحة على المتصفح ده. اكتب الرقم يدوي.';
      return;
    }
    btn.hidden = false;
  }

  function stopScan() {
    if (scanStream) { scanStream.getTracks().forEach(function (t) { t.stop(); }); scanStream = null; }
    if (scanTimer) { clearInterval(scanTimer); scanTimer = null; }
  }

  function startCamera() {
    var video = document.getElementById('scanVideo');
    var note = document.getElementById('scanNote');
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(function (stream) {
      scanStream = stream;
      video.srcObject = stream;
      video.style.display = 'block';
      video.play();
      var det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'code_128', 'upc_a', 'upc_e', 'qr_code'] });
      scanTimer = setInterval(function () {
        det.detect(video).then(function (codes) {
          if (codes && codes.length) {
            var val = codes[0].rawValue;
            stopScan();
            video.style.display = 'none';
            var input = document.getElementById('bcInput');
            if (input) input.value = val;
            bcFind();
            if (note) note.textContent = 'اتقرأ باركود: ' + val;
          }
        }).catch(function () {});
      }, 600);
    }).catch(function (err) {
      if (note) note.textContent = 'مش قادر أفتح الكاميرا: ' + (err && err.message ? err.message : 'مرفوضة');
    });
  }

  function downloadBackup() {
    var data = JSON.stringify({ app: 'stock', version: 1, exportedAt: new Date().toISOString(), items: state.items, sales: state.sales, moves: state.moves, returns: state.returns }, null, 2);
    var blob = new Blob([data], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var d = new Date();
    var name = 'stock-backup-' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + '.json';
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
        if (!data || !Array.isArray(data.items)) throw new Error('الملف مش نسخة احتياطية صحيحة');
        if (!confirm('هيتم استبدال كل البيانات الحالية بالنسخة دي (' + data.items.length + ' صنف). متأكد؟')) return;
        state.items = data.items || [];
        state.sales = Array.isArray(data.sales) ? data.sales : [];
        state.moves = Array.isArray(data.moves) ? data.moves : [];
        state.returns = Array.isArray(data.returns) ? data.returns : [];
        save(); render();
        var n2 = document.getElementById('backupNote');
        if (n2) n2.textContent = 'اترجعت النسخة: ' + state.items.length + ' صنف';
      } catch (e) {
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
    if (act === 'about') { openSheet('<h3>عن التطبيق</h3>' + aboutHTML() + '<div class="actions" style="margin-top:14px"><button class="btn ghost" data-act="close-sheet">تمام</button></div>'); return; }
    if (act === 'go') { view = el.dataset.view; render(); return; }
    if (act === 'do-sell') { doSell(); return; }
    if (act === 'do-stockin') { doStockIn(); return; }
    if (act === 'do-return') { doReturn(); return; }
    if (act === 'new-item') { openSheet(itemForm(null)); return; }
    if (act === 'edit-item') { var it = itemById(el.dataset.id); openSheet(itemForm(it)); return; }
    if (act === 'close-sheet') { closeSheet(); return; }
    if (act === 'save-item') { saveItemForm(el.dataset.id || null); return; }
    if (act === 'del-item') {
      if (!confirm('حذف الصنف؟')) return;
      state.items = state.items.filter(function (i) { return i.id !== el.dataset.id; });
      save(); closeSheet(); render(); return;
    }
    if (act === 'backup') { downloadBackup(); return; }
    if (act === 'restore') {
      var inp = document.getElementById('restoreFile');
      if (inp) { inp.value = ''; inp.click(); }
      return;
    }
    if (act === 'bc-find') { bcFind(); return; }
    if (act === 'scan-cam') { startCamera(); return; }
    if (act === 'photo-entry') { var pi = document.getElementById('photoIn'); if (pi) { pi.value = ''; pi.click(); } return; }
    if (act === 'quick-sell') {
      var it2 = itemById(el.dataset.id);
      if (!it2) return;
      view = 'sell';
      render();
      var sel = document.getElementById('sellItem');
      if (sel) { sel.value = it2.id; sel.dispatchEvent(new Event('change')); }
      return;
    }
  });

  sheet.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var act = el.dataset.act;
    if (act === 'close-sheet') closeSheet();
    else if (act === 'save-item') saveItemForm(el.dataset.id || null);
    else if (act === 'pick-photo') { var fp = document.getElementById('fPhoto'); if (fp) { fp.value = ''; fp.click(); } }
    else if (act === 'clear-photo') { formPhoto = ''; var pv = sheet.querySelector('.photoPrev'); if (pv) pv.remove(); var pn = document.getElementById('photoNote'); if (pn) pn.textContent = 'الصورة اتشالت.'; }
    else if (act === 'del-item') {
      if (!confirm('حذف الصنف؟')) return;
      state.items = state.items.filter(function (i) { return i.id !== el.dataset.id; });
      save(); closeSheet(); render();
    }
  });

  render();
})();
