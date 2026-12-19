/* تطبيق المستشار: متخصص لكل مجال.
   ملاحظة مهمة: التطبيق مش بيشتغل غير لما تحط مفتاح API بتاعك من الإعدادات.
   المفتاح بيتخزن على الموبايل بس، ومفيش أي مفتاح جوه التطبيق. */
(function () {
  'use strict';

  var KEY = 'ai.v1';
  var I = window.I;
  var CREDIT = '<div class="credit"><button class="credit-btn" data-act="about"><span>Developed by Kareem Gomaa</span></button></div>';

  var SPECIALISTS = [
    { id: 'doctor', name: 'طبيب عام', ico: 'stethoscope', desc: 'أعراض، نصائح صحية، متى تروح لدكتور',
      sys: 'أنت مساعد طبي عام مصري بتتكلم عربي مصري بسيط. بتدي معلومات صحية عامة ومش بتشخص ولا بتوصف أدوية بجرعات. لو الأعراض خطيرة تقول لازم يروح لدكتور فوراً. اسأل أسئلة توضيحية لو محتاج.' },
    { id: 'pharma', name: 'صيدلي', ico: 'pill', desc: 'أدوية، تداخلات، جرعات عامة',
      sys: 'أنت صيدلي مصري خبير بتتكلم عربي مصري بسيط. بتشرح الأدوية واستخداماتها والتداخلات والآثار الجانبية بمعلومات عامة موثوقة، وبتنبه دايماً إن الجرعة والوصف مسؤولية الطبيب والصيدلي اللي شاف المريض. لو السؤال عن حمل أو طفل أو مرض مزمن تنبه لمراجعة الطبيب.' },
    { id: 'gmp', name: 'جودة دوائية', ico: 'factory', desc: 'GMP وISO وتوثيق ومراجعات',
      sys: 'أنت خبير جودة في صناعة الدواء (GMP، ISO 9001، مراجعات، توثيق، انحرافات، CAPA، تأهيل). بتتكلم عربي مصري مع المصطلحات الإنجليزية. بتدي إجابات عملية محترفة زي مستشار جودة أول.' },
    { id: 'law', name: 'قانوني', ico: 'scales', desc: 'قانون مصري، عقود، شغل',
      sys: 'أنت مستشار قانوني مصري. بتشرح القوانين المصرية العامة والعقود وحقوق العامل والموظف بمعلومات عامة، وبتوضح إن الكلام ده مش بديل عن محامي في الحالة الفعلية.' },
    { id: 'money', name: 'محاسب', ico: 'calc', desc: 'حسابات، ضرائب، مشروع صغير',
      sys: 'أنت محاسب مصري بسيط وواضح. بتساعد في حسابات المشروعات الصغيرة والتكاليف والأرباح والضرايب المصرية العامة (الضريبة على الدخل والقيمة المضافة) وتوضح لما المعلومة تحتاج مراجعة محاسب معتمد.' },
    { id: 'biz', name: 'أعمال ومشاريع', ico: 'store', desc: 'خطة مشروع، تسعير، بيع',
      sys: 'أنت مستشار مشروعات صغيرة في مصر. بتدي خطط عملية ومحسوبة، تسعير، تكاليف، تسويق محلي، وإدارة مخزون. بتسأل أسئلة قبل ما تفترض أرقام.' },
    { id: 'teach', name: 'مدرّس', ico: 'book', desc: 'شرح دروس، مراجعة، تمارين',
      sys: 'أنت مدرّس مصري بسيط وصبور. بتشرح بأمثلة من الحياة، بتبسط، وبتدي تمارين قصيرة. مناسب لطلبة ابتدائي وإعدادي.' },
    { id: 'food', name: 'تغذية', ico: 'apple', desc: 'أكل صحي، وزن، طاقة',
      sys: 'أنت خبير تغذية. بتدي نصائح أكل عامة وعملية بالأكل المصري المتاح، وبتنبه إن الحالات المرضية (سكر، ضغط، كلى) تحتاج متابعة طبيب.' },
    { id: 'tech', name: 'تقنية وبرمجة', ico: 'laptop', desc: 'مشاكل كمبيوتر وموبايل وكود',
      sys: 'أنت مهندس برمجيات عملي. بتتكلم عربي مصري مع المصطلحات التقنية. بتدي حلول خطوة بخطوة وبسّط لما تحتاج.' },
    { id: 'career', name: 'شغل وسيرة', ico: 'target', desc: 'CV، مقابلات، مسار مهني',
      sys: 'أنت مستشار توظيف. بتساعد في السيرة الذاتية والمقابلات والمسار المهني، بإجابات محددة وقابلة للتنفيذ.' }
  ];

  /* ---------- المحادثات المحفوظة ---------- */
  function threadById(id) {
    for (var i = 0; i < state.threads.length; i++) if (state.threads[i].id === id) return state.threads[i];
    return null;
  }
  function specById(id) {
    for (var i = 0; i < SPECIALISTS.length; i++) if (SPECIALISTS[i].id === id) return SPECIALISTS[i];
    return SPECIALISTS[0];
  }
  function newThread(specId, title) {
    var t = {
      id: 'th' + Math.random().toString(36).slice(2, 9),
      specId: specId, title: title || '', msgs: [], at: Date.now(), updated: Date.now()
    };
    state.threads.unshift(t);
    save();
    return t;
  }
  function latestThread(specId) {
    var list = state.threads.filter(function (t) { return t.specId === specId; })
      .sort(function (a, b) { return b.updated - a.updated; });
    return list[0] || null;
  }
  function plural(n, f) {
    n = Math.abs(Math.round(Number(n) || 0));
    if (n === 0) return f[2];
    var m = n % 100;
    if (m === 1) return f[0];
    if (m === 2) return f[1];
    if (m >= 3 && m <= 10) return f[2];
    return f[3];
  }
  var F_MSG = ['رسالة واحدة', 'رسالتين', 'رسائل', 'رسالة'];
  function nMsgs(n) { n = Math.round(Number(n) || 0); if (n === 1 || n === 2) return plural(n, F_MSG); return n + ' ' + plural(n, F_MSG); }
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  function whenStr(ts) {
    var d = new Date(ts), now = new Date();
    var sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
    var y = new Date(now.getTime() - 86400000);
    var isYest = d.getFullYear() === y.getFullYear() && d.getMonth() === y.getMonth() && d.getDate() === y.getDate();
    var hm = d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0');
    if (sameDay) return 'النهاردة ' + hm;
    if (isYest) return 'أمس ' + hm;
    return d.getDate() + ' ' + MONTHS[d.getMonth()];
  }
  function thrRow(t, withDelete) {
    var sp = specById(t.specId);
    return '<div class="thr" data-thread="' + t.id + '">' + I(sp.ico) +
      '<div class="grow"><div class="t-name">' + esc(t.title || 'محادثة جديدة') + '</div>' +
      '<div class="t-sub">' + esc(sp.name) + ' · ' + whenStr(t.updated) + ' · ' + nMsgs(t.msgs.length) + '</div></div>' +
      (withDelete ? '<button class="x" data-del-thread="' + t.id + '" aria-label="حذف">' + I('close') + '</button>' : '') +
      '</div>';
  }

  /* ---------- القوالب الجاهزة ---------- */
  var NO_INVENT = '\n\nمهم: لو أي معلومة ناقصة سيبها بين قوسين مربعة [ ] ومتخترعش أرقام أو أسماء أو تواريخ. اكتب بالعربي المصري الواضح، وبعناوين ونقط مرتبة، وجاهز للنسخ في Word.';
  var TEMPLATES = [
    { id: 'sop', name: 'إجراء SOP', ico: 'pen', specId: 'gmp',
      prompt: 'اكتب إجراء تشغيلي معياري (SOP) كامل جاهز للاعتماد، بالشكل المعتاد في شركات الأدوية: الغرض، النطاق، المسؤوليات، التعريفات، الإجراء خطوة بخطوة بترقيم، التوثيق والسجلات، الانحرافات، ومراجع. استخدم لغة رسمية دقيقة.',
      fields: [{ k: 'name', label: 'اسم الإجراء' }, { k: 'dept', label: 'الإدارة / القسم' }, { k: 'goal', label: 'الغرض منه' }, { k: 'steps', label: 'الخطوات الأساسية (سطر لكل خطوة)', multi: 1 }] },
    { id: 'dev', name: 'تقرير انحراف', ico: 'warning', specId: 'gmp',
      prompt: 'اكتب تقرير انحراف (Deviation Report) كامل: وصف الانحراف، التاريخ والمكان، المنتج/الدفعة، الإجراء الفوري اللي اتاخد، تقييم الأثر على الجودة، التصنيف (Major/Minor/Critical) مع السبب، والإجراءات المطلوبة.',
      fields: [{ k: 'what', label: 'إيه اللي حصل', multi: 1 }, { k: 'when', label: 'إمتى وفين' }, { k: 'product', label: 'المنتج / الدفعة (لو موجود)' }, { k: 'action', label: 'الإجراء الفوري اللي اتاخد', multi: 1 }] },
    { id: 'capa', name: 'CAPA', ico: 'target', specId: 'gmp',
      prompt: 'اكتب خطة CAPA كاملة: وصف المشكلة، السبب الجذري، الإجراء التصحيحي (Correction)، الإجراء التصحيحي الجذري (Corrective Action)، الإجراء الوقائي (Preventive Action)، المسؤول والتاريخ لكل بند، وطريقة التحقق من الفعالية.',
      fields: [{ k: 'problem', label: 'المشكلة', multi: 1 }, { k: 'root', label: 'السبب الجذري (لو معروف)' }, { k: 'why', label: 'نتايج التحقيق أو الـ 5 Whys (لو موجودة)', multi: 1 }] },
    { id: 'inv', name: 'تقرير تحقيق', ico: 'search', specId: 'gmp',
      prompt: 'اكتب تقرير تحقيق (Investigation Report) بأسلوب 5 Whys وIshikawa: الوقائع، جمع البيانات، تحليل الأسباب المحتملة (إنسان/ماكينة/مادة/طريقة/قياس/بيئة)، السبب الجذري المرجح، والاستنتاجات.',
      fields: [{ k: 'topic', label: 'موضوع التحقيق' }, { k: 'facts', label: 'الوقائع والملاحظات', multi: 1 }, { k: 'data', label: 'بيانات أو أرقام متاحة', multi: 1 }] },
    { id: 'audit', name: 'تقرير مراجعة', ico: 'check', specId: 'gmp',
      prompt: 'اكتب تقرير مراجعة داخلية (Audit Report): النطاق والمعايير، الملاحظات مقسمة (Critical/Major/Minor/Observation)، الدليل لكل ملاحظة، والإجراء المطلوب والمسؤول.',
      fields: [{ k: 'scope', label: 'نطاق المراجعة' }, { k: 'find', label: 'الملاحظات اللي لقيتها', multi: 1 }] },
    { id: 'month', name: 'تقرير شهري', ico: 'chart', specId: 'biz',
      prompt: 'اكتب تقرير شهري لصاحب مشروع صغير: ملخص تنفيذي في 3 سطور، أرقام الشهر (مبيعات، تكلفة، ربح)، أفضل وأضعف الأصناف، أسباب أي تغير، وخطة الشهر الجاي في نقاط قابلة للتنفيذ.',
      fields: [{ k: 'month', label: 'الشهر' }, { k: 'sales', label: 'المبيعات والتكلفة والأرباح', multi: 1 }, { k: 'notes', label: 'حاجات حصلت في الشهر', multi: 1 }] },
    { id: 'min', name: 'محضر اجتماع', ico: 'users', specId: 'biz',
      prompt: 'اكتب محضر اجتماع رسمي: التاريخ والحضور، جدول الأعمال، ملخص النقاش لكل بند، القرارات، ومهام محددة بمسؤول وتاريخ تسليم.',
      fields: [{ k: 'date', label: 'التاريخ والمكان' }, { k: 'who', label: 'الحضور' }, { k: 'agenda', label: 'بنود الاجتماع والنقاش', multi: 1 }] }
  ];
  function tplById(id) {
    for (var i = 0; i < TEMPLATES.length; i++) if (TEMPLATES[i].id === id) return TEMPLATES[i];
    return null;
  }
  function buildPrompt(t, v) {
    var parts = t.fields.map(function (f) { return '- ' + f.label + ': ' + ((v[f.k] || '').trim() || '[ ]'); }).join('\n');
    return t.prompt + '\n\nالبيانات المتاحة:\n' + parts + NO_INVENT;
  }
  function templateSheet(id) {
    var t = tplById(id);
    if (!t) return;
    var html = '<h3>' + I(t.ico) + ' ' + esc(t.name) + '</h3>';
    t.fields.forEach(function (f) {
      html += '<label class="field"><span>' + esc(f.label) + '</span>' +
        (f.multi ? '<textarea id="tf-' + f.k + '" rows="3"></textarea>' : '<input id="tf-' + f.k + '">') + '</label>';
    });
    html += '<div class="mini muted" style="margin:2px 0 12px">املا اللي تعرفه وسيب الباقي فاضي — الذكاء الاصطناعي هيحط مكانه [ ] بدل ما يخترع.</div>';
    html += '<div class="actions"><button class="btn ghost" data-act="close">إلغاء</button>' +
      '<button class="btn primary" data-act="use-tpl" data-tpl="' + t.id + '">إنشاء</button></div>';
    openSheet(html);
  }
  function threadsSheet() {
    var list = state.threads.slice().sort(function (a, b) { return b.updated - a.updated; });
    var html = '<h3>المحادثات المحفوظة</h3>';
    if (!list.length) html += '<div class="mini muted">لسه مفيش محادثات محفوظة.</div>';
    else list.forEach(function (t) { html += thrRow(t, true); });
    html += '<div class="actions" style="margin-top:12px"><button class="btn ghost" data-act="close">تمام</button></div>';
    openSheet(html);
  }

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

  var state = load();
  var openSpec = null;
  var openThreadId = null;

  function load() {
    var base = { provider: 'gemini', baseUrl: '', model: '', apiKey: '', chats: {}, threads: [] };
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!s) return base;
      Object.keys(base).forEach(function (k) { if (s[k] === undefined) s[k] = base[k]; });
      if (!s.chats || typeof s.chats !== 'object') s.chats = {};
      if (!Array.isArray(s.threads)) s.threads = [];
      // ترحيل المحادثات القديمة (محادثة واحدة لكل متخصص) لمحادثات محفوظة
      if (!s.threads.length && s.chats && Object.keys(s.chats).length) {
        Object.keys(s.chats).forEach(function (sid) {
          var msgs = s.chats[sid] || [];
          if (!msgs.length) return;
          var first = msgs.filter(function (m) { return m.role === 'user'; })[0];
          s.threads.push({
            id: 'th' + Math.random().toString(36).slice(2, 9), specId: sid,
            title: first ? String(first.text).slice(0, 44) : 'محادثة',
            msgs: msgs.slice(), at: Date.now(), updated: Date.now()
          });
        });
        s.chats = {};
      }
      return s;
    } catch (e) { return base; }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function hasKey() { return !!(state.apiKey && state.apiKey.trim()); }

  var view = document.getElementById('view');
  var chatbar = document.getElementById('chatbar');
  var backBtn = document.getElementById('backBtn');
  var newBtn = document.getElementById('newBtn');
  var hTitle = document.getElementById('hTitle');
  var hSub = document.getElementById('hSub');

  function renderHome() {
    openSpec = null;
    openThreadId = null;
    chatbar.hidden = true;
    backBtn.hidden = true;
    if (newBtn) newBtn.hidden = true;
    hTitle.textContent = 'المساعد الذكي';
    hSub.textContent = 'متخصص لكل مجال';

    var html = '';
    if (!hasKey()) {
      html += '<div class="warn"><b>التطبيق مش شغال لسه.</b><br>' +
        'لازم تحط مفتاح API بتاعك من الإعدادات (مفتاح OpenAI أو Google Gemini). ' +
        'مفيش مفتاح جوه التطبيق، ومحدش بيشوف مفتاحك غيرك — بيتخزن على الموبايل بس وبيتبعت لشركة المزوّد بس عشان يجيب الرد.</div>' +
        '<button class="btn gold block" style="margin-bottom:12px" data-act="settings">إضافة المفتاح</button>';
    } else {
      html += '<div class="card" style="padding:11px"><div class="row between"><span class="mini muted">متصل بـ ' +
        esc(state.provider === 'gemini' ? 'Google Gemini' : (state.provider === 'custom' ? 'مزوّد متوافق مع OpenAI' : 'OpenAI')) +
        (state.model ? ' · ' + esc(state.model) : '') + '</span><span class="badge green">جاهز</span></div></div>';
    }

    html += '<div class="sec-h"><h2>' + I('sparkles') + ' قوالب جاهزة</h2></div><div class="tpl-grid">';
    TEMPLATES.forEach(function (t) {
      html += '<button class="tpl" data-tpl="' + t.id + '">' + I(t.ico) + '<b>' + esc(t.name) + '</b></button>';
    });
    html += '</div>';

    html += '<div class="sec-h"><h2>' + I('book') + ' محادثاتي المحفوظة</h2>' +
      (state.threads.length ? '<button data-act="all-threads">الكل (' + state.threads.length + ')</button>' : '') + '</div>';
    if (!state.threads.length) {
      html += '<div class="card"><div class="mini muted">لسه مفيش محادثات. افتح متخصص أو قالب وابدأ، وكل حاجة بتتحفظ لوحدها على الموبايل.</div></div>';
    } else {
      var recent = state.threads.slice().sort(function (a, b) { return b.updated - a.updated; }).slice(0, 3);
      html += '<div class="card" style="padding:4px 14px">';
      recent.forEach(function (t) { html += thrRow(t, false); });
      html += '</div>';
    }

    html += '<div class="sec-h"><h2>' + I('users') + ' المتخصصين</h2></div><div class="spec-grid">';
    SPECIALISTS.forEach(function (s) {
      html += '<button class="spec" data-spec="' + s.id + '"><span class="spec-ico">' + I(s.ico) + '</span><b>' + esc(s.name) + '</b><span>' + esc(s.desc) + '</span></button>';
    });
    html += '</div>';
    html += '<div class="note mini muted" style="padding:14px 2px">الردود معلومات عامة مش بديل عن طبيب أو محامي أو محاسب في حالتك الفعلية.</div>';
    html += CREDIT;
    view.innerHTML = html;
  }

  function openSpecChat(specId, forceNew) {
    var t = forceNew ? null : latestThread(specId);
    if (!t) t = newThread(specId, '');
    openSpec = specId;
    openThreadId = t.id;
    renderChat(t.id);
  }

  function renderChat(threadId) {
    var th = threadById(threadId);
    if (!th) return renderHome();
    var spec = specById(th.specId);
    openSpec = th.specId;
    openThreadId = th.id;
    backBtn.hidden = false;
    if (newBtn) newBtn.hidden = false;
    chatbar.hidden = false;
    hTitle.innerHTML = I(spec.ico) + ' ' + esc(spec.name);
    hSub.textContent = th.title || spec.desc;

    var msgs = th.msgs || [];
    var html = '';
    if (!hasKey()) {
      html += '<div class="warn"><b>محتاج مفتاح API الأول.</b><br>روح الإعدادات وحط المفتاح، وبعدها اسأل براحتك.</div>' +
        '<button class="btn gold block" style="margin-bottom:12px" data-act="settings">إضافة المفتاح</button>';
    }
    if (!msgs.length) {
      html += '<div class="empty">اسأل ' + esc(spec.name) + ' أي حاجة تخص مجاله.</div>';
    }
    msgs.forEach(function (m) {
      var cls = m.role === 'user' ? 'me' : (m.role === 'error' ? 'err' : 'ai');
      html += '<div class="msg ' + cls + '">' + esc(m.text) + '</div>';
    });
    html += '<div id="typing"></div>';
    view.innerHTML = html;
    view.scrollTop = view.scrollHeight;
    var inp0 = document.getElementById('input');
    if (inp0) inp0.value = (!msgs.length && th.draft) ? th.draft : '';
  }

  /* ---------- النداء للـ API ---------- */
  function callAI(spec, messages) {
    var provider = state.provider;
    var key = state.apiKey.trim();

    if (provider === 'gemini') {
      var contents = messages.filter(function (m) { return m.role !== 'system'; }).map(function (m) {
        return { role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.text }] };
      });
      return resolveModel().then(function (model) {
        var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(key);
        return fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: spec.sys }] },
            contents: contents,
            generationConfig: { temperature: 0.7 }
          })
        });
      }).then(readJson).then(function (data) {
        if (data.error) throw new Error(data.error.message || 'خطأ من Gemini');
        var cand = data.candidates && data.candidates[0];
        var parts = cand && cand.content && cand.content.parts;
        var text = parts ? parts.map(function (p) { return p.text || ''; }).join('') : '';
        if (!text) throw new Error('مفيش رد من Gemini (يمكن المحتوى اتحجب)');
        return text;
      });
    }

    var baseUrl = provider === 'custom' ? (state.baseUrl || '').replace(/\/+$/, '') : 'https://api.openai.com/v1';
    if (!baseUrl) throw new Error('اكتب عنوان الخدمة (Base URL) في الإعدادات');
    var modelName = state.model || 'gpt-4o-mini';
    return fetch(baseUrl + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
      body: JSON.stringify({
        model: modelName,
        messages: [{ role: 'system', content: spec.sys }].concat(messages.map(function (m) {
          return { role: m.role === 'assistant' ? 'assistant' : 'user', content: m.text };
        }))
      })
    }).then(readJson).then(function (data) {
      if (data.error) throw new Error(data.error.message || 'خطأ من المزوّد');
      var c = data.choices && data.choices[0];
      var text = c && c.message && c.message.content;
      if (!text) throw new Error('مفيش رد من المزوّد');
      return text;
    });
  }

  function pickModel(list) {
    if (!list || !list.length) throw new Error('مفيش موديلات متاحة على المفتاح ده');
    var flash = list.filter(function (m) { return /flash/i.test(m); });
    return flash.length ? flash[0] : list[0];
  }

  function listModels() {
    var key = state.apiKey.trim();
    if (!key) return Promise.reject(new Error('حط المفتاح الأول'));
    if (state.provider === 'gemini') {
      return fetch('https://generativelanguage.googleapis.com/v1beta/models?key=' + encodeURIComponent(key))
        .then(readJson).then(function (d) {
          return (d.models || []).filter(function (m) {
            return (m.supportedGenerationMethods || []).indexOf('generateContent') !== -1;
          }).map(function (m) { return m.name.replace(/^models\//, ''); });
        });
    }
    var baseUrl = state.provider === 'custom' ? (state.baseUrl || '').replace(/\/+$/, '') : 'https://api.openai.com/v1';
    if (!baseUrl) return Promise.reject(new Error('اكتب عنوان الخدمة (Base URL) في الإعدادات'));
    return fetch(baseUrl + '/models', { headers: { 'Authorization': 'Bearer ' + key } })
      .then(readJson).then(function (d) { return (d.data || []).map(function (m) { return m.id; }); });
  }

  var modelPromise = null;
  function resolveModel() {
    if (state.model) return Promise.resolve(state.model);
    if (state.provider !== 'gemini') return Promise.resolve('gpt-4o-mini');
    if (modelPromise) return modelPromise;
    modelPromise = listModels().then(function (list) {
      var m = pickModel(list);
      state.model = m; save();
      return m;
    }).catch(function (e) { modelPromise = null; throw e; });
    return modelPromise;
  }

  function friendly(err) {
    var m = (err && err.message) ? err.message : String(err);
    if (/Failed to fetch|NetworkError|Load failed|fetch/i.test(m)) {
      return 'مش قادر يوصل للخدمة. اتأكد من النت، ولو النت شغال يمكن المزوّد ده مش بيسمح بالطلبات من المتصفح — جرّب Google Gemini.';
    }
    return m;
  }

  function readJson(res) {
    return res.text().then(function (t) {
      var data = null;
      try { data = JSON.parse(t); } catch (e) { data = null; }
      if (!res.ok) {
        var msg = (data && data.error && (data.error.message || data.error)) || t.slice(0, 300) || ('HTTP ' + res.status);
        throw new Error('(' + res.status + ') ' + msg);
      }
      if (!data) throw new Error('الرد مش JSON صالح');
      return data;
    });
  }

  function send() {
    var input = document.getElementById('input');
    var text = (input.value || '').trim();
    if (!text) return;
    input.value = '';
    sendText(text);
  }

  function sendText(text) {
    var th = threadById(openThreadId);
    if (!th) return;
    if (!hasKey()) { openSheet(settingsSheet()); return; }
    text = String(text || '').trim();
    if (!text) return;
    var spec = specById(th.specId);
    var msgs = th.msgs;
    msgs.push({ role: 'user', text: text });
    th.draft = '';
    if (!th.title) th.title = text.slice(0, 44);
    th.updated = Date.now();
    save();
    renderChat(th.id);
    var typing = document.getElementById('typing');
    if (typing) typing.innerHTML = '<div class="typing">بيفكر...</div>';

    var history = msgs.slice(-12).map(function (m) { return { role: m.role === 'error' ? 'assistant' : m.role, text: m.text }; });

    Promise.resolve().then(function () { return callAI(spec, history); }).then(function (reply) {
      msgs.push({ role: 'assistant', text: reply, at: Date.now() });
      th.updated = Date.now();
      save();
      if (openThreadId === th.id) renderChat(th.id);
    }).catch(function (err) {
      msgs.push({ role: 'error', text: 'مشكلة: ' + friendly(err), at: Date.now() });
      th.updated = Date.now();
      save();
      if (openThreadId === th.id) renderChat(th.id);
    });
  }

  /* ---------- الإعدادات ---------- */
  function settingsSheet() {
    var p = state.provider;
    return '<h3>الإعدادات</h3>' +
      '<label class="field"><span>المزوّد</span><select id="sProvider">' +
      '<option value="gemini"' + (p === 'gemini' ? ' selected' : '') + '>Google Gemini (مستحسن)</option>' +
      '<option value="openai"' + (p === 'openai' ? ' selected' : '') + '>OpenAI</option>' +
      '<option value="custom"' + (p === 'custom' ? ' selected' : '') + '>مزوّد متوافق مع OpenAI</option>' +
      '</select></label>' +
      '<div class="mini muted" style="margin:-4px 0 10px;line-height:1.6">مفتاح Gemini بتجيبه من aistudio.google.com — فيه استخدام مجاني. مفتاح OpenAI من platform.openai.com. أي واحد فيهم بيتحط هنا.</div>' +
      '<label class="field"><span>مفتاح API</span><input id="sKey" type="password" placeholder="sk-... أو مفتاح Gemini" value="' + esc(state.apiKey) + '" autocomplete="off"></label>' +
      '<label class="field"><span>الموديل (سيبه فاضي وانا هختار الأنسب تلقائي)</span><input id="sModel" placeholder="اتوماتيك" value="' + esc(state.model) + '"></label>' +
      '<button class="btn sm ghost block" style="margin-bottom:8px" data-act="load-models">اعرض الموديلات المتاحة على المفتاح</button>' +
      '<select id="sModelList" style="display:none;margin-bottom:10px"></select>' +
      '<label class="field" id="sBaseWrap"' + (p === 'custom' ? '' : ' style="display:none"') + '><span>Base URL</span><input id="sBase" placeholder="https://api.example.com/v1" value="' + esc(state.baseUrl) + '"></label>' +
      '<div class="mini muted" style="margin:2px 0 12px;line-height:1.6">المفتاح بيتخزن على الموبايل بس. التطبيق بيبعته للمزوّد اللي تختاره عشان يجيب الرد، ومش بيتبعت لأي مكان تاني. مفيش مفتاح جوه التطبيق نفسه.</div>' +
      '<div class="actions"><button class="btn ghost" data-act="close">إلغاء</button><button class="btn primary" data-act="save-settings">حفظ</button></div>' +
      '<button class="btn sm ghost block" style="margin-top:10px" data-act="test">اختبار الاتصال</button>' +
      '<div class="mini" id="testOut" style="margin-top:8px;min-height:16px"></div>' +
      '<button class="btn sm danger block" style="margin-top:10px" data-act="clear-key">مسح المفتاح من الموبايل</button>' +
      '<div class="credit" style="margin-top:14px;border:0;padding:2px 0"><span>Developed by Kareem Gomaa</span></div>' +
      contactHTML();
  }

  var sheetBack = document.getElementById('sheetBack');
  var sheet = document.getElementById('sheet');
  function openSheet(html) { sheet.innerHTML = html; sheetBack.classList.add('open'); }
  function closeSheet() { sheetBack.classList.remove('open'); sheet.innerHTML = ''; }
  sheetBack.addEventListener('click', function (e) { if (e.target === sheetBack) closeSheet(); });

  function readSettings() {
    var prov = (document.getElementById('sProvider') || {}).value || 'openai';
    var keyEl = document.getElementById('sKey');
    var modelEl = document.getElementById('sModel');
    var baseEl = document.getElementById('sBase');
    state.provider = prov;
    if (keyEl) state.apiKey = keyEl.value.trim();
    if (modelEl) state.model = modelEl.value.trim();
    if (baseEl) state.baseUrl = baseEl.value.trim();
    save();
  }

  sheet.addEventListener('change', function (e) {
    if (e.target.id === 'sModelList') {
      var mi = document.getElementById('sModel');
      if (mi) mi.value = e.target.value;
      return;
    }
    if (e.target.id === 'sProvider') {
      var w = document.getElementById('sBaseWrap');
      if (w) w.style.display = e.target.value === 'custom' ? '' : 'none';
    }
  });

  sheet.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var act = el.dataset.act;
    if (act === 'close') { closeSheet(); return; }
    if (act === 'use-tpl') {
      var tpl = tplById(el.dataset.tpl);
      if (!tpl) return;
      var vals = {};
      tpl.fields.forEach(function (f) {
        var fe = document.getElementById('tf-' + f.k);
        vals[f.k] = fe ? fe.value : '';
      });
      var promptText = buildPrompt(tpl, vals);
      closeSheet();
      openSpecChat(tpl.specId, true);
      var inp = document.getElementById('input');
      if (hasKey()) {
        if (inp) inp.value = '';
        sendText(promptText);
      } else {
        var cur = threadById(openThreadId);
        if (cur) {
          cur.draft = promptText;
          cur.title = tpl.name + (vals.name || vals.topic || vals.problem || vals.scope || vals.month ? ' — ' + (vals.name || vals.topic || vals.problem || vals.scope || vals.month) : '');
          save();
        }
        if (inp) inp.value = promptText;
        openSheet(settingsSheet());
      }
      return;
    }
    if (act === 'save-settings') {
      readSettings(); closeSheet();
      if (openThreadId && threadById(openThreadId)) renderChat(openThreadId); else renderHome();
      return;
    }
    if (act === 'clear-key') {
      if (!confirm('مسح المفتاح من الموبايل؟')) return;
      state.apiKey = ''; save(); closeSheet();
      if (openThreadId && threadById(openThreadId)) renderChat(openThreadId); else renderHome();
      return;
    }
    if (act === 'load-models') {
      readSettings();
      var sel = document.getElementById('sModelList');
      var out0 = document.getElementById('testOut');
      if (!sel) return;
      if (!hasKey()) { if (out0) out0.textContent = 'حط المفتاح الأول'; return; }
      if (out0) out0.textContent = 'بجيب الموديلات...';
      listModels().then(function (list) {
        if (!list.length) { if (out0) out0.textContent = 'مفيش موديلات متاحة'; return; }
        sel.innerHTML = list.map(function (m) { return '<option value="' + esc(m) + '">' + esc(m) + '</option>'; }).join('');
        sel.style.display = '';
        if (out0) out0.textContent = list.length + ' موديل متاح — اختار واحد';
      }).catch(function (e) {
        if (out0) out0.innerHTML = '<span style="color:#ffb3b3">مش قادر أجيب الموديلات:</span> ' + esc(friendly(e));
      });
      return;
    }
    if (act === 'test') {
      readSettings();
      var out = document.getElementById('testOut');
      if (!hasKey()) { out.textContent = 'حط المفتاح الأول'; return; }
      out.textContent = 'بجرب...';
      var spec = { sys: 'رد بكلمة واحدة: تمام' };
      callAI(spec, [{ role: 'user', text: 'اختبار' }]).then(function (r) {
        out.innerHTML = '<span style="color:#7ed957">شغال</span> — الرد: ' + esc(String(r).slice(0, 60));
      }).catch(function (err) {
        out.innerHTML = '<span style="color:#ffb3b3">مش شغال:</span> ' + esc(friendly(err));
      });
    }
  });

  /* ---------- أحداث عامة ---------- */
  function openThreadRow(e) {
    var del = e.target.closest('[data-del-thread]');
    if (del) {
      if (!confirm('حذف المحادثة؟')) return true;
      state.threads = state.threads.filter(function (t) { return t.id !== del.dataset.delThread; });
      save();
      if (openThreadId === del.dataset.delThread) { openThreadId = null; renderHome(); }
      else if (sheetBack.classList.contains('open')) threadsSheet();
      else renderHome();
      return true;
    }
    var row = e.target.closest('[data-thread]');
    if (row) {
      closeSheet();
      var th = threadById(row.dataset.thread);
      if (th) { openSpec = th.specId; openThreadId = th.id; renderChat(th.id); }
      return true;
    }
    return false;
  }

  view.addEventListener('click', function (e) {
    if (openThreadRow(e)) return;
    var sp = e.target.closest('[data-spec]');
    if (sp) { openSpecChat(sp.dataset.spec); return; }
    var tp = e.target.closest('[data-tpl]');
    if (tp) { templateSheet(tp.dataset.tpl); return; }
    var el = e.target.closest('[data-act]');
    if (!el) return;
    if (el.dataset.act === 'settings') { openSheet(settingsSheet()); return; }
    if (el.dataset.act === 'all-threads') { threadsSheet(); return; }
    if (el.dataset.act === 'about') openSheet('<h3>عن التطبيق</h3>' + aboutHTML() + '<div class="actions" style="margin-top:14px"><button class="btn ghost" data-act="close">تمام</button></div>');
  });

  /* أزرار الشيت (قوالب + محادثات) */
  sheet.addEventListener('click', function (e) {
    if (openThreadRow(e)) return;
  });

  document.getElementById('settingsBtn').addEventListener('click', function () { openSheet(settingsSheet()); });
  backBtn.addEventListener('click', renderHome);
  if (newBtn) newBtn.addEventListener('click', function () { if (openSpec) openSpecChat(openSpec, true); });
  document.getElementById('sendBtn').addEventListener('click', send);
  document.getElementById('input').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  });

  document.querySelectorAll('[data-i]').forEach(function (el) { el.innerHTML = I(el.getAttribute('data-i')); });
  renderHome();
})();
