/* app.js: screens, forms and saving. Rules of accounting live in ledger.js, PDF drawing in pdf.js.
   Data: books/main/<list> is the real set of books, books/train/<list> is the practice copy. */
{
const L = window.Ledger, $ = s => document.querySelector(s), money = L.money, fils = L.toFils;
const COLLS = ['parties', 'deals', 'invoices', 'vouchers', 'expenses', 'journals', 'accounts', 'events'];
const DEFAULTS = { name: 'شركة شتوتغارت لحلول الأعمال والخدمات التقييمية', nameEn: 'Stuttgart for Business Solutions and Assessment Services · INVESTCO GROUP', phone: '+962 79 534 0107', email: 'info@investco-group.com', site: 'investco-group.com', address: '', taxNo: '', regNo: '', bank: '', taxRate: 16, dueDays: 14, lockDate: '' };
let db, assets, dl, user, uid = '', canWrite = true, mode = 'main', S, unsub = [], loaded = {}, stale = false, chart, ents, open, F = null, names = {}, filter = {}, per = {};
try { if (localStorage.getItem('acct-mode') === 'train') mode = 'train'; } catch (e) {}

/* ---------- small helpers ---------- */
function h(tag, at, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(at || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v;
    else if (k === 'value') e.value = v; else if (k === 'checked') e.checked = !!v; else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(9)) if (k != null && k !== false) e.append(k.nodeType ? k : String(k));
  return e;
}
const pad = n => String(n).padStart(2, '0'), iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => iso(new Date());
const shift = (s, y, m, d) => { const [a, b, c] = s.split('-').map(Number), last = new Date(a + y, b + (m || 0), 0).getDate(); return iso(new Date(a + y, b - 1 + (m || 0), Math.min(c, last) + (d || 0))); };
const nice = s => s ? s.split('-').reverse().join('/') : '';
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const party = id => S.parties.find(p => p.id === id), pname = id => (party(id) || {}).name || '';
const acc = c => chart.find(a => a.code === c) || { code: c, name: c, type: '' };
const customers = () => S.parties.filter(p => p.type === 'customer'), suppliers = () => S.parties.filter(p => p.type === 'supplier');
const plain = n => n == null || isNaN(n) ? '' : String(n / 1000);
let tt; function toast(m) { $('#toast').textContent = m; clearTimeout(tt); tt = setTimeout(() => $('#toast').textContent = '', 5000); }
const why = e => ({ quota_exceeded: 'امتلأت مساحة التخزين. يرجى التواصل مع مسؤول النظام.', revoked: 'انقطع الاتصال بقاعدة البيانات. يرجى تحديث الصفحة.', invalid_argument: 'لم يتم الحفظ. قد لا تملك صلاحية التعديل.', 'permission-denied': 'رُفض الحفظ. قد يكون السجل مقفلاً أو عدّله مستخدم آخر. أغلقه ثم افتحه مرة أخرى.', unavailable: 'لا يوجد اتصال بالإنترنت. لم يتم الحفظ.' }[e && e.code] || (e && e.ar) || 'لم يتم الحفظ. تحقق من الاتصال بالإنترنت ثم حاول مرة أخرى.');
const fail = m => { throw { ar: m }; };
const locked = d => S.settings.lockDate && d <= S.settings.lockDate;
const STATUS = { draft: 'مسودة', sent: 'مرسلة', signed: 'موقّعة', done: 'مكتملة', lost: 'ملغية' };
const KIND = { invoice: 'فاتورة ضريبية', credit: 'إشعار دائن', receipt: 'سند قبض', payment: 'سند صرف', transfer: 'تحويل', expense: 'مصروف', journal: 'قيد يومية', opening: 'رصيد افتتاحي' };
const PREFIX = { invoice: 'INV', credit: 'CN', receipt: 'RV', payment: 'PV', transfer: 'TR', expense: 'EX', journal: 'JV' };

/* ---------- saving ---------- */
const path = c => 'books/' + mode + '/' + c;
const col = c => db.collection(path(c));
const LABEL = { name: 'الاسم', nameEn: 'الاسم بالإنجليزية', contact: 'الشخص المسؤول', position: 'المنصب', mobile: 'الهاتف المحمول', phone: 'الهاتف', email: 'البريد الإلكتروني', city: 'المدينة', address: 'العنوان', taxNo: 'الرقم الضريبي', natNo: 'الرقم الوطني', regNo: 'السجل التجاري', regExpiry: 'انتهاء السجل', sector: 'القطاع', owner: 'الموظف المسؤول', notes: 'ملاحظات', note: 'ملاحظات', party: 'العميل / المورد', no: 'الرقم', date: 'التاريخ', due: 'الاستحقاق', status: 'الحالة', unit: 'الوحدة', standards: 'الخدمة', net: 'المبلغ قبل الضريبة', amount: 'المبلغ', taxRate: 'الضريبة %', start: 'بداية العقد', years: 'المدة', s1: 'المراقبة الأولى', s2: 'المراقبة الثانية', desc: 'البيان', acc: 'الحساب', paid: 'طريقة الدفع', claimTax: 'خصم الضريبة', ext: 'رقم فاتورة المورد', jo: 'رقم جوفوتارا', title: 'الموعد', time: 'الساعة', done: 'منجز', bank: 'البنك', dueDays: 'مهلة الدفع', lockDate: 'الإقفال حتى', void: 'سبب الإلغاء' };
const known = (c, id) => c === 'meta' ? (id === 'settings' ? S.settings : null) : (S[c] || []).find(x => (c === 'accounts' ? x.code : ['parties', 'deals', 'events'].includes(c) ? x.id : x.no) === id);
/* What changed, in words, so the log can say more than "edited". */
function changes(old, now) {
  if (!old) return [];
  const show = (k, v) => v == null || v === '' ? 'فارغ' : ['net', 'amount', 's1', 's2'].includes(k) ? money(v) : k === 'party' ? pname(v) || v : k === 'acc' || (k === 'paid' && v !== 'credit') ? acc(v).name : k === 'paid' ? 'آجل' : k === 'status' ? STATUS[v] : v === true ? 'نعم' : v === false ? 'لا' : /^\d{4}-\d\d-\d\d$/.test(v) ? nice(v) : String(v).slice(0, 80);
  const out = Object.keys(LABEL).filter(k => (old[k] == null ? '' : old[k]) !== (now[k] == null ? '' : now[k])).map(k => ({ f: LABEL[k], o: show(k, old[k]), n: show(k, now[k]) }));
  if (old.lines && now.lines && JSON.stringify(old.lines) !== JSON.stringify(now.lines)) out.push({ f: 'البنود', o: money(L.invoiceTotals(old).total), n: money(L.invoiceTotals(now).total) });
  if (old.inst && now.inst && JSON.stringify(old.inst.map(i => [i.label, i.amount, i.due])) !== JSON.stringify(now.inst.map(i => [i.label, i.amount, i.due]))) out.push({ f: 'الدفعات', o: old.inst.map(i => money(i.amount)).join(' + '), n: now.inst.map(i => money(i.amount)).join(' + ') });
  return out.slice(0, 20);
}
function stamped(c, id, doc, action) {
  const d = JSON.parse(JSON.stringify(doc)), ch = changes(id && known(c, id), d), e = { at: Date.now(), by: uid, a: action };
  if (ch.length) e.c = ch; d.hist = [...(d.hist || []), e]; return d;
}
async function put(c, id, doc, action) {
  if (!db) fail('لم يكتمل الاتصال بقاعدة البيانات بعد.');
  await col(c).doc(id).set(stamped(c, id, doc, action));
}
/* Two people must never get the same number. Firebase does the number and the save in one
   transaction; elsewhere a short lease on the counter does the same job. */
const HOLDER = newId();
async function numbered(key, make, c, build) {
  const ids = S[c].map(x => x.id && c === 'parties' ? x.id : x.no), min = ids.reduce((m, id) => { const n = +((/(\d+)$/.exec(id || '') || [])[1] || 0); return n && make(n) === id ? Math.max(m, n) : m; }, 0);
  if (!db) fail('لم يكتمل الاتصال بقاعدة البيانات بعد.');
  if (db.numbered) return db.numbered(path('counters') + '/' + key, path(c), make, min, build);
  const ref = col('counters').doc(key);
  for (let i = 0; ; i++) {
    const r = await ref.acquire({ holder: HOLDER, ttlMs: 8000 });
    if (r.acquired) break;
    if (i > 7) fail('يقوم مستخدم آخر بالحفظ الآن. حاول مرة أخرى بعد ثوانٍ.');
    await new Promise(z => setTimeout(z, 1200));
  }
  const snap = await ref.get(); let n = Math.max((snap.exists && snap.data().n) || 0, min) + 1;
  while ((await col(c).doc(make(n)).get()).exists) n++;
  await col(c).doc(make(n)).set(build(make(n))); await ref.set({ n }); return make(n);
}
async function create(c, kind, doc, action) {
  const y = doc.date.slice(0, 4), t = mode === 'train' ? 'T-' : '';
  return numbered(kind + '-' + y, n => t + PREFIX[kind] + '-' + y + '-' + String(n).padStart(4, '0'), c, no => stamped(c, '', { ...doc, no }, action || 'إنشاء'));
}
const createParty = p => numbered('party-' + p.type, n => (p.type === 'customer' ? 'C-' : 'S-') + String(n).padStart(3, '0'), 'parties', id => stamped('parties', '', { ...p, id, code: id }, 'إنشاء'));

/* ---------- loading ---------- */
function blank() { S = { settings: { ...DEFAULTS } }; for (const c of COLLS) S[c] = []; loaded = {}; calc(); }
function calc() {
  chart = [...L.CHART]; for (const a of S.accounts) { const i = chart.findIndex(x => x.code === a.code); if (i < 0) chart.push(a); else chart[i] = { ...chart[i], name: a.name }; }
  chart.sort((a, b) => a.code < b.code ? -1 : 1);
  ents = L.entries(S); open = L.openInvoices(S, ents);
}
function subscribe() {
  unsub.forEach(u => u()); unsub = []; blank();
  const m = mode, err = e => { stale = true; render(); };
  const late = setTimeout(() => { if (COLLS.some(c => !loaded[c])) { stale = true; render(); } }, 10000);
  for (const c of COLLS) unsub.push(col(c).onSnapshot(q => {
    if (m !== mode) return;
    S[c] = q.docs.map(d => ({ ...d.data() })); if (!q.metadata.fromCache) loaded[c] = 1;
    if (COLLS.every(x => loaded[x])) { clearTimeout(late); stale = false; }
    calc(); soon();
    if (COLLS.every(x => loaded[x]) && !subscribe.done) { subscribe.done = 1; if (hot && hot.ready) hot.ready(reopen); }
  }, err));
  unsub.push(col('meta').onSnapshot(q => { const d = q.docs.find(x => x.id === 'settings'); S.settings = { ...DEFAULTS, ...(d ? d.data() : {}) }; const b = q.docs.find(x => x.id === 'backup'); S.backup = b ? b.data() : null; S.metaReady = !q.metadata.fromCache; soon(); }, err));
}
let rq; const soon = () => { cancelAnimationFrame(rq); rq = requestAnimationFrame(render); };
function setMode(m) { mode = m; try { localStorage.setItem('acct-mode', m); } catch (e) {} subscribe(); render(); }

/* ---------- tables, shared by screen, PDF and Excel ---------- */
/* rep: {title, sub, cols:[{t,w,m}], rows:[{c:[],b,h,x,go}]} */
function table(rep, empty) {
  if (!rep.rows.length) return empty || h('div', { class: 'empty' }, h('p', {}, 'لا توجد بيانات بعد.'));
  return h('div', { class: 'scroll' }, h('table', { class: 'stack' }, h('thead', {}, h('tr', {}, rep.cols.map(k => h('th', { class: k.m && 'm' }, k.t)))),
    h('tbody', {}, rep.rows.map(r => h('tr', { class: [r.b && 'b', r.h && 'h', r.x && 'x', r.go && 'go'].filter(Boolean).join(' '), onclick: r.go, tabindex: r.go && 0, onkeydown: r.go && (e => { if (e.key === 'Enter') r.go(); }) },
      r.h ? h('td', { colspan: rep.cols.length }, r.c[0]) : rep.cols.map((k, i) => { const v = r.c[i]; return h('td', { class: k.m && 'm', 'data-l': k.t }, v == null || v === '' ? null : k.m && typeof v === 'number' ? money(v) : v); }))))));
}
const cellText = v => v == null ? '' : v.nodeType ? v.textContent : v;
const when = at => new Date(at).toLocaleString('ar-JO-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short' }), person = id => !id ? 'النظام' : names[id] || (id === uid ? 'أنت' : 'مستخدم سابق');
const flat = rep => ({ ...rep, rows: rep.rows.filter(r => !r.x).map(r => ({ ...r, c: rep.cols.map((_, i) => cellText(r.c[i])) })) });
async function save(name, data) {
  if (!dl) return toast('التنزيل غير متاح في هذا العرض.');
  try { await dl.save({ filename: name.replace(/[^\p{L}\p{N} ._-]/gu, ' '), data }); toast('تم تجهيز الملف.'); return true; } catch (e) { if (e.code !== 'declined') toast('تعذّر التنزيل: ' + (e.code === 'rate_limited' ? 'انتظر قليلاً ثم حاول مرة أخرى.' : 'حاول مرة أخرى.')); }
}
async function repPDF(rep, before) {
  rep = flat(rep); const p = await PDF.begin(S.settings); p.title(rep.title, rep.sub); if (before) before(p); p.table(rep.cols, rep.rows); if (rep.note) p.note(rep.note);
  if (mode === 'train') p.stamp('نسخة تدريبية'); save(rep.title + '.pdf', await p.blob());
}
let xl; const loadX = () => xl || (xl = new Promise((r, j) => { const s = h('script', { src: window.XLSX_URL || 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js' }); s.onload = () => r(window.XLSX); s.onerror = () => { xl = null; j(); }; document.head.append(s); }));
async function repXLSX(name, reps) {
  let X; try { X = await loadX(); } catch (e) { return toast('تعذّر تحميل أداة Excel. حاول مرة أخرى.'); }
  const wb = X.utils.book_new(); wb.Workbook = { Views: [{ RTL: true }] };
  reps.map(flat).forEach((r, i) => {
    const aoa = [[r.title], [r.sub || ''], [], r.cols.map(k => k.t), ...r.rows.map(x => x.c.map((v, n) => r.cols[n].m && typeof v === 'number' ? v / 1000 : v))];
    const ws = X.utils.aoa_to_sheet(aoa); ws['!cols'] = r.cols.map(k => ({ wch: Math.round(10 * (k.w || 1) + 6) }));
    for (const k in ws) if (k[0] !== '!' && ws[k].t === 'n') ws[k].z = '#,##0.000';
    X.utils.book_append_sheet(wb, ws, (r.sheet || r.title).replace(/[\\/?*[\]:]/g, ' ').slice(0, 28) || 'ورقة' + i);
  });
  save(name + '.xlsx', new Blob([X.write(wb, { type: 'array', bookType: 'xlsx' })]));
}
const exports_ = rep => rep.rows.length ? h('div', { class: 'acts' }, h('button', { onclick: () => repPDF(rep) }, 'PDF'), h('button', { onclick: () => repXLSX(rep.title, [rep]) }, 'Excel')) : null;

/* ---------- forms ---------- */
/* spec: {title, fields:[{k,label,type,opts,req,hint,show,wide}], model, save(model), sum(model), ok} */
function form(spec) { F = spec; F.err = ''; drawForm(); const d = $('#dlg'); if (!d.open) d.showModal(); d.scrollTop = 0; }
function closeForm() { F = null; $('#dlg').close(); render(); }
function control(f, m, id) {
  const set = (v, redraw) => { m[f.k] = v; if (f.change) f.change(v, F.model, m); if (redraw) drawForm(); else sums(); };
  if (f.type === 'select') { const o = typeof f.opts === 'function' ? f.opts(F.model, m) : f.opts; if (m[f.k] == null) m[f.k] = o.length && !f.blank ? o[0][0] : ''; return h('select', { id, onchange: e => set(e.target.value, true) }, f.blank && h('option', { value: '' }, f.blank), o.map(([v, t]) => h('option', { value: v, selected: v === m[f.k] }, t))); }
  if (f.type === 'area') return h('textarea', { id, value: m[f.k] || '', oninput: e => set(e.target.value) }, );
  if (f.type === 'check') return h('input', { id, type: 'checkbox', checked: m[f.k], onchange: e => set(e.target.checked, true) });
  if (f.type === 'date') return h('input', { id, type: 'date', value: m[f.k] || '', onchange: e => set(e.target.value) });
  return h('input', { id, type: f.type === 'time' ? 'time' : 'text', inputmode: f.type === 'num' ? 'decimal' : null, dir: f.type === 'num' || f.ltr ? 'ltr' : 'auto', placeholder: f.ph, value: m[f.k] == null ? '' : m[f.k], oninput: e => set(e.target.value) });
}
function sums() { const s = $('#fsum'); if (s && F) s.textContent = F.sum ? F.sum(F.model) : ''; }
function drawForm() {
  const act = document.activeElement && document.activeElement.id, m = F.model, sc = $('#dlg .body') ? $('#dlg .body').scrollTop : 0;
  const body = F.fields.filter(f => !f.show || f.show(m)).map(f => {
    const id = 'f-' + f.k;
    if (f.type === 'rows') {
      m[f.k] = m[f.k] && m[f.k].length ? m[f.k] : [f.blankRow(m)];
      return h('div', { class: 'f w' }, h('label', {}, f.label), f.hint && h('small', {}, f.hint), h('div', { class: 'rows' }, m[f.k].map((r, i) =>
        h('div', { class: 'row', style: 'grid-template-columns:' + f.cols.filter(c => !c.show || c.show(m, r)).map(c => c.w || '1fr').join(' ') + ' auto' },
          f.cols.filter(c => !c.show || c.show(m, r)).map(c => h('div', { class: c.w2 && 'w2' }, h('label', { for: id + '-' + i + '-' + c.k }, c.label), control(c, r, id + '-' + i + '-' + c.k))),
          h('button', { type: 'button', class: 'bad s', 'aria-label': 'حذف السطر ' + (i + 1), onclick: () => { m[f.k].splice(i, 1); drawForm(); } }, 'حذف')))),
        h('button', { type: 'button', class: 's', style: 'margin-top:8px', onclick: () => { m[f.k].push(f.blankRow(m)); drawForm(); } }, f.add || 'إضافة سطر'));
    }
    if (f.type === 'check') return h('div', { class: 'f' + (f.wide ? ' w' : '') }, h('label', { for: id }, control(f, m, id), f.label), f.hint && h('small', {}, f.hint));
    if (f.type === 'text!') return h('p', { class: 'w' }, typeof f.label === 'function' ? f.label(m) : f.label);
    return h('div', { class: 'f' + (f.wide || f.type === 'area' ? ' w' : '') }, h('label', { for: id, class: f.req && 'req' }, f.label), control(f, m, id), f.hint && h('small', {}, f.hint));
  });
  const btn = h('button', { class: 'p', type: 'submit', disabled: !canWrite }, F.ok || 'حفظ');
  $('#dlg').replaceChildren(h('form', { onsubmit: async e => {
    e.preventDefault(); if (btn.disabled) return; const cur = F, er = $('#ferr');
    try {
      for (const f of F.fields) if (f.req && (!f.show || f.show(m)) && (m[f.k] == null || String(m[f.k]).trim() === '')) fail('حقل مطلوب: ' + f.label);
      btn.disabled = true; btn.textContent = 'جارٍ الحفظ…'; er.textContent = '';
      const msg = await F.save(m); if (F === cur) closeForm(); toast(msg || 'تم الحفظ.');
    } catch (x) { if (!x || (!x.ar && !x.code)) console.error(x); btn.disabled = false; btn.textContent = F.ok || 'حفظ'; er.textContent = why(x); }
  } }, h('header', {}, h('h2', { style: 'margin:0' }, F.title), h('button', { type: 'button', class: 's', onclick: closeForm }, 'إغلاق')),
    h('div', { class: 'body' }, F.intro && h('p', {}, F.intro), h('div', { class: 'grid' }, body)),
    h('footer', {}, h('span', { id: 'fsum', class: 'sum' }), h('span', { id: 'ferr', class: 'err', role: 'alert' }), btn)));
  sums(); $('#dlg .body').scrollTop = sc; if (act) { const a = document.getElementById(act); if (a) a.focus({ preventScroll: true }); }
}
const amt = (v, label, zero) => { const n = fils(v); if (isNaN(n) || n < 0 || (!zero && !n)) fail('المبلغ غير صحيح: ' + label); return n; };
const opt = (list, f) => list.map(f), accOpts = types => () => chart.filter(a => types.includes(a.type) && !a.role).map(a => [a.code, a.code + ' ' + a.name]);
const cashOpts = () => chart.filter(a => a.role === 'cash').map(a => [a.code, a.name]);
const partyOpts = t => () => (t === 'customer' ? customers() : suppliers()).filter(p => !p.archived).map(p => [p.id, p.code + ' ' + p.name]);
const unitOpts = L.UNITS.map(u => [u, u]), taxOpts = () => [...new Set([+S.settings.taxRate, 0, 16, 8, 4, 2])].sort((a, b) => b - a).map(r => [String(r), r ? r + '%' : 'بدون ضريبة']);
const checkDate = (d, old) => { if (!/^\d{4}-\d\d-\d\d$/.test(d || '')) fail('اختر التاريخ.'); if (locked(d) || (old && locked(old))) fail('الفترة حتى ' + nice(S.settings.lockDate) + ' مقفلة، ولا يمكن الإضافة إليها أو تعديلها.'); };
const reFetch = async (c, id, was) => { const s = await col(c).doc(id).get(); if (s.exists && (s.data().hist || []).length !== (was || []).length) fail('عدّل مستخدم آخر هذا السجل. أغلقه ثم افتحه مرة أخرى.'); };

const F_ = {
  party(p, type, after) {
    const m = p ? { ...p } : { type }, cust = m.type === 'customer';
    form({ title: p ? 'تعديل ' + p.name : cust ? 'عميل جديد' : 'مورد جديد', model: m, intro: p ? null : 'يُنشأ رمز السجل تلقائياً. الاسم فقط إلزامي، ويمكن استكمال باقي البيانات لاحقاً.', fields: [
      { k: 'name', label: 'الاسم الرسمي', req: 1, wide: 1 }, { k: 'nameEn', label: 'الاسم بالإنجليزية', ltr: 1 }, { k: 'contact', label: 'الشخص المسؤول' }, { k: 'position', label: 'المنصب' },
      { k: 'mobile', label: 'الهاتف المحمول', ltr: 1 }, { k: 'phone', label: 'هاتف المكتب', ltr: 1 }, { k: 'email', label: 'البريد الإلكتروني', ltr: 1 }, { k: 'city', label: 'المدينة' }, { k: 'address', label: 'العنوان', wide: 1 },
      { k: 'taxNo', label: 'الرقم الضريبي', ltr: 1 }, { k: 'natNo', label: 'الرقم الوطني للمنشأة', ltr: 1 }, { k: 'regNo', label: 'رقم السجل التجاري', ltr: 1 }, { k: 'regExpiry', label: 'انتهاء السجل / الرخصة', type: 'date' },
      { k: 'sector', label: 'القطاع' }, { k: 'owner', label: 'الموظف المسؤول لدينا' }, { k: 'notes', label: 'ملاحظات', type: 'area' }],
    async save(m) {
      const dup = S.parties.find(x => x.type === m.type && x.id !== m.id && x.name.trim() === m.name.trim()); if (dup) fail('يوجد سجل بالاسم نفسه: ' + dup.code);
      if (p) { await reFetch('parties', p.id, p.hist); await put('parties', p.id, m, 'تعديل'); } else { const id = await createParty(m); if (after) { setTimeout(() => after(id)); return 'تمت الإضافة بالرمز ' + id; } location.hash = 'party-' + id; return 'تمت الإضافة بالرمز ' + id; }
    } });
  },
  deal(d, pid) {
    const m = d ? { ...d, net: plain(d.net), s1: plain(d.s1), s2: plain(d.s2), taxRate: String(d.taxRate), inst: d.inst.map(x => ({ ...x, amount: plain(x.amount) })) } : { party: pid || '', date: today(), unit: 'Cert', status: 'draft', taxRate: String(S.settings.taxRate), years: '3', inst: [{ label: 'عند التوقيع' }, { label: 'عند إصدار الشهادة' }] };
    form({ title: d ? 'تعديل اتفاقية ' + d.no : 'اتفاقية جديدة', model: m, intro: 'لا تؤثر الاتفاقية في الدفاتر المحاسبية. القيد يُسجَّل عند إصدار الفاتورة.', fields: [
      { k: 'party', label: 'العميل', type: 'select', opts: partyOpts('customer'), blank: 'اختر', req: 1 }, { k: 'no', label: 'رقم الاتفاقية', req: 1, ltr: 1 }, { k: 'date', label: 'تاريخ الاتفاقية', type: 'date', req: 1 }, { k: 'status', label: 'الحالة', type: 'select', opts: Object.entries(STATUS) },
      { k: 'unit', label: 'الوحدة', type: 'select', opts: unitOpts }, { k: 'standards', label: 'الخدمة / المواصفات', wide: 1 }, { k: 'net', label: 'القيمة قبل الضريبة', type: 'num', req: 1 }, { k: 'taxRate', label: 'الضريبة', type: 'select', opts: taxOpts },
      { k: 'inst', label: 'الدفعات (قبل الضريبة)', type: 'rows', add: 'دفعة جديدة', blankRow: () => ({ label: '', amount: '' }), cols: [{ k: 'label', label: 'موعد الاستحقاق', w: '2fr', w2: 1 }, { k: 'amount', label: 'المبلغ', type: 'num' }, { k: 'due', label: 'التاريخ (إن وُجد)', type: 'date' }] },
      { k: 'start', label: 'بداية العقد', type: 'date', hint: 'تُحتسب منه مواعيد زيارات المراقبة' }, { k: 'years', label: 'مدة الشهادة (بالسنوات)', type: 'num' }, { k: 's1', label: 'رسوم المراقبة الأولى', type: 'num' }, { k: 's2', label: 'رسوم المراقبة الثانية', type: 'num' }, { k: 'notes', label: 'ملاحظات', type: 'area' }],
    sum: m => { const s = m.inst.reduce((t, x) => t + (fils(x.amount) || 0), 0), n = fils(m.net) || 0; return 'مجموع الدفعات ' + money(s) + (s === n ? ' = قيمة العقد' : '، وقيمة العقد ' + money(n)); },
    async save(m) {
      const o = { ...m, net: amt(m.net, 'القيمة'), taxRate: +m.taxRate, s1: amt(m.s1 || 0, 'المراقبة الأولى', 1), s2: amt(m.s2 || 0, 'المراقبة الثانية', 1), inst: m.inst.map(x => ({ ...x, amount: amt(x.amount, 'دفعة ' + x.label) })) };
      if (o.inst.reduce((t, x) => t + x.amount, 0) !== o.net) fail('يجب أن يساوي مجموع الدفعات قيمة العقد.');
      if (S.deals.some(x => x.no === o.no && x.id !== o.id)) fail('رقم الاتفاقية مستخدم مسبقاً.');
      if (d) await reFetch('deals', d.id, d.hist); o.id = o.id || newId(); await put('deals', o.id, o, d ? 'تعديل' : 'إنشاء');
    } });
  },
  invoice(v, pre) {
    const m = v ? { ...v, taxRate: String(v.taxRate), lines: v.lines.map(l => ({ ...l, qty: String(l.qty), price: plain(l.price) })) } : { date: today(), due: shift(today(), 0, 0, +S.settings.dueDays || 0), taxRate: String(S.settings.taxRate), ...pre };
    const credit = m.kind === 'credit';
    form({ title: v ? 'تعديل ' + v.no : credit ? 'إشعار دائن على ' + m.ref : 'فاتورة ضريبية جديدة', model: m, ok: 'حفظ وترحيل',
      intro: credit ? 'يُخصم المبلغ من حساب العميل. يجب إصدار الإشعار نفسه على نظام جوفوتارا.' : 'بعد الحفظ، أصدر الفاتورة على نظام جوفوتارا ثم سجّل رقمها هنا.', fields: [
      { k: 'party', label: 'العميل', type: 'select', opts: partyOpts('customer'), blank: 'اختر', req: 1 }, { k: 'date', label: 'تاريخ الفاتورة', type: 'date', req: 1 }, { k: 'due', label: 'تاريخ الاستحقاق', type: 'date', show: () => !credit }, { k: 'taxRate', label: 'ضريبة المبيعات', type: 'select', opts: taxOpts },
      { k: 'lines', label: 'البنود', type: 'rows', add: 'بند جديد', blankRow: () => ({ qty: '1', acc: '4101', unit: 'Cert' }), cols: [{ k: 'desc', label: 'الوصف', w: '2.4fr', w2: 1 }, { k: 'acc', label: 'نوع الإيراد', type: 'select', opts: () => accOpts('I')().filter(a => a[0] !== '4201'), w: '1.5fr' }, { k: 'unit', label: 'الوحدة', type: 'select', opts: unitOpts }, { k: 'qty', label: 'الكمية', type: 'num', w: '.6fr' }, { k: 'price', label: 'السعر', type: 'num' }] },
      { k: 'note', label: 'ملاحظة تظهر على الفاتورة', type: 'area' }],
    sum: m => { const t = L.invoiceTotals({ taxRate: m.taxRate, lines: m.lines.map(l => ({ qty: l.qty, price: fils(l.price) || 0 })) }); return 'قبل الضريبة ' + money(t.net) + ' + ضريبة ' + money(t.tax) + ' = ' + money(t.total) + ' د.أ'; },
    async save(m) {
      checkDate(m.date, v && v.date);
      const o = { ...m, taxRate: +m.taxRate, lines: m.lines.map(l => { const q = fils(l.qty) / 1000; if (!(q > 0)) fail('الكمية غير صحيحة.'); if (!(l.desc || '').trim()) fail('يجب إدخال وصف لكل بند.'); return { ...l, qty: q, price: amt(l.price, l.desc) }; }) };
      if (credit) { const src = S.invoices.find(x => x.no === o.ref), used = S.invoices.filter(x => x.kind === 'credit' && x.ref === o.ref && !x.void && x.no !== o.no).reduce((t, x) => t + L.invoiceTotals(x).total, 0); if (L.invoiceTotals(o).total + used > L.invoiceTotals(src).total) fail('قيمة الإشعار أكبر من قيمة الفاتورة.'); if (o.party !== src.party) fail('يجب أن يكون الإشعار للعميل نفسه.'); }
      if (v) { if (S.invoices.some(x => x.kind === 'credit' && x.ref === v.no && !x.void)) fail('يوجد إشعار دائن مرتبط بهذه الفاتورة. يجب إلغاء الإشعار أولاً.'); if (o.party !== v.party && S.vouchers.some(x => x.inv === v.no && !x.void)) fail('يوجد سند قبض مرتبط بهذه الفاتورة لعميل آخر.'); await reFetch('invoices', v.no, v.hist); await put('invoices', v.no, o, 'تعديل'); return; }
      const no = await create('invoices', credit ? 'credit' : 'invoice', o);
      if (o.deal != null) { const dd = S.deals.find(x => x.id === o.deal); if (dd) { const c = JSON.parse(JSON.stringify(dd)); if (o.inst != null) c.inst[o.inst].inv = no; if (o.visit) c['v' + o.visit] = no; await put('deals', c.id, c, 'فاتورة ' + no); } }
      setTimeout(() => view(no)); return 'تم الحفظ برقم ' + no;
    } });
  },
  voucher(kind, pre) {
    const R = kind === 'receipt', T = kind === 'transfer', m = { kind, date: today(), cash: T ? '1103' : '1102', to: '1102', ...pre };
    form({ title: R ? 'سند قبض من عميل' : T ? 'تحويل بين الصندوق والبنك' : 'سند صرف لمورد', model: m, ok: 'حفظ وترحيل', fields: [
      ...(T ? [] : [{ k: 'party', label: R ? 'العميل' : 'المورد', type: 'select', opts: partyOpts(R ? 'customer' : 'supplier'), blank: 'اختر', req: 1, change: (v, m) => m.inv = '' }]),
      { k: 'date', label: 'التاريخ', type: 'date', req: 1 }, { k: 'amount', label: 'المبلغ', type: 'num', req: 1 }, { k: 'cash', label: R ? 'حساب القبض' : T ? 'من' : 'حساب الصرف', type: 'select', opts: cashOpts }, ...(T ? [{ k: 'to', label: 'إلى', type: 'select', opts: cashOpts }] : []),
      ...(R ? [{ k: 'inv', label: 'الفاتورة المرتبطة', type: 'select', blank: 'بدون تحديد (تُسدَّد أقدم فاتورة أولاً، أو تُسجَّل دفعة مقدمة)', wide: 1, opts: m => Object.values(open).filter(o => o.inv.party === m.party && o.open).map(o => [o.inv.no, o.inv.no + '، المتبقي ' + money(o.open)]), change: (v, m) => { if (v && !m.amount) m.amount = plain(open[v].open); } }] : []),
      { k: 'chq', label: 'رقم الشيك', ltr: 1, show: m => m.cash === '1103' && !T }, { k: 'chqDate', label: 'تاريخ استحقاق الشيك', type: 'date', show: m => m.cash === '1103' && !T }, { k: 'ref', label: 'رقم الحوالة / المرجع', ltr: 1 }, { k: 'note', label: 'البيان', wide: 1 }],
    sum: m => R && m.party ? 'رصيد العميل الحالي: ' + money(L.partyBalances(ents, '1201')[m.party] || 0) : !R && !T && m.party ? 'المستحق للمورد: ' + money(-(L.partyBalances(ents, '2101')[m.party] || 0)) : '',
    async save(m) {
      checkDate(m.date); if (T && m.cash === m.to) fail('يجب اختيار حسابين مختلفين.');
      const { clear, ...rest } = m, no = await create('vouchers', kind, { ...rest, amount: amt(m.amount, 'السند') });
      if (clear) { const c = S.vouchers.find(x => x.no === clear); if (c) await put('vouchers', clear, { ...c, cleared: no }, 'تم تحصيل الشيك'); }
      setTimeout(() => view(no)); return 'تم الحفظ برقم ' + no;
    } });
  },
  expense(x, pre) {
    const m = x ? { ...x, net: plain(x.net), taxRate: String(x.taxRate) } : { date: today(), acc: '6901', unit: 'عام', taxRate: '0', paid: '1102', party: '', ...pre };
    form({ title: x ? 'تعديل ' + x.no : 'مصروف أو فاتورة مورد', model: m, ok: 'حفظ وترحيل', fields: [
      { k: 'desc', label: 'البيان', req: 1, wide: 1, ph: 'مثال: إنترنت المكتب لشهر 12' }, { k: 'date', label: 'التاريخ', type: 'date', req: 1 }, { k: 'acc', label: 'النوع', type: 'select', opts: () => chart.filter(a => 'XE'.includes(a.type) || ['1401', '1501'].includes(a.code)).map(a => [a.code, a.code + ' ' + a.name]) }, { k: 'unit', label: 'الوحدة', type: 'select', opts: unitOpts },
      { k: 'net', label: 'المبلغ قبل الضريبة', type: 'num', req: 1 }, { k: 'taxRate', label: 'الضريبة', type: 'select', opts: taxOpts }, { k: 'claimTax', label: 'توجد فاتورة ضريبية رسمية وتُخصم ضريبتها', type: 'check', show: m => +m.taxRate > 0, hint: 'في حال عدم التأكد، اتركه فارغاً واستشر المحاسب' },
      { k: 'paid', label: 'طريقة الدفع', type: 'select', opts: () => [...cashOpts(), ['credit', 'آجل (غير مدفوع)']] }, { k: 'party', label: 'المورد', type: 'select', opts: partyOpts('supplier'), blank: 'بدون' , hint: 'إلزامي عند الدفع الآجل' }, { k: 'ext', label: 'رقم فاتورة المورد', ltr: 1 }, { k: 'note', label: 'ملاحظات', type: 'area' }],
    sum: m => 'المجموع ' + money(L.expenseTotals({ net: fils(m.net) || 0, taxRate: m.taxRate }).total) + ' د.أ',
    async save(m) {
      checkDate(m.date, x && x.date); if (m.paid === 'credit' && !m.party) fail('يجب اختيار المورد عند الدفع الآجل.');
      const o = { ...m, net: amt(m.net, 'المصروف'), taxRate: +m.taxRate, claimTax: !!m.claimTax && +m.taxRate > 0 };
      if (x) { await reFetch('expenses', x.no, x.hist); await put('expenses', x.no, o, 'تعديل'); return; }
      const no = await create('expenses', 'expense', o); return 'تم الحفظ برقم ' + no;
    } });
  },
  journal(opening) {
    const m = { date: opening ? today().slice(0, 4) + '-01-01' : today(), opening: !!opening, desc: opening ? 'أرصدة افتتاحية' : '', lines: [{}, {}] };
    form({ title: opening ? 'أرصدة افتتاحية' : 'قيد يومية يدوي', model: m, ok: 'ترحيل القيد', intro: opening ? 'الأرصدة القائمة قبل بدء العمل على النظام: البنك، والصندوق، وذمم العملاء، والالتزامات. يُسجَّل الفرق على رأس المال أو الأرباح المدورة. يُنصح بإدخالها بالتنسيق مع المحاسب.' : 'يُستخدم للعمليات التي ليس لها شاشة خاصة: الإهلاك، ورأس المال، ومسحوبات الشركاء، والتصحيحات. يجب أن يتساوى المدين والدائن.', fields: [
      { k: 'date', label: 'التاريخ', type: 'date', req: 1 }, { k: 'desc', label: 'البيان', req: 1 },
      { k: 'lines', label: 'بنود القيد', type: 'rows', blankRow: () => ({}), cols: [{ k: 'acc', label: 'الحساب', type: 'select', w: '2fr', w2: 1, blank: 'اختر', opts: () => chart.map(a => [a.code, a.code + ' ' + a.name]), change: (v, m, r) => r.party = '' }, { k: 'party', label: 'الاسم', type: 'select', w: '1.5fr', w2: 1, blank: 'اختر', show: (m, r) => r.acc === '1201' || r.acc === '2101', opts: (m, r) => partyOpts(r.acc === '1201' ? 'customer' : 'supplier')() }, { k: 'd', label: 'مدين', type: 'num' }, { k: 'c', label: 'دائن', type: 'num' }] }],
    sum: m => { const d = m.lines.reduce((s, l) => s + (fils(l.d) || 0), 0), c = m.lines.reduce((s, l) => s + (fils(l.c) || 0), 0); return 'مدين ' + money(d) + ' | دائن ' + money(c) + (d === c ? ' | متوازن' : ' | الفرق ' + money(Math.abs(d - c))); },
    async save(m) {
      checkDate(m.date);
      const lines = m.lines.filter(l => l.acc || l.d || l.c).map(l => { const d = l.d ? amt(l.d, 'مدين') : 0, c = l.c ? amt(l.c, 'دائن') : 0; if (!l.acc) fail('يجب اختيار حساب لكل سطر.'); if (!!d === !!c) fail('يجب أن يكون كل سطر مديناً أو دائناً، وليس كليهما.'); if (['1201', '2101'].includes(l.acc) && !l.party) fail('يجب اختيار اسم العميل أو المورد.'); return { acc: l.acc, party: l.party || '', d, c }; });
      if (lines.length < 2) fail('يجب أن يتضمن القيد سطرين على الأقل.'); if (lines.reduce((s, l) => s + l.d - l.c, 0)) fail('القيد غير متوازن. يجب أن يساوي المدين الدائن.');
      const no = await create('journals', 'journal', { ...m, lines }); setTimeout(() => view(no)); return 'تم ترحيل القيد ' + no;
    } });
  },
  account() {
    form({ title: 'حساب جديد', model: { type: 'E' }, fields: [{ k: 'name', label: 'اسم الحساب', req: 1 }, { k: 'code', label: 'الرقم (4 أرقام)', req: 1, ltr: 1, hint: '1 أصول، 2 التزامات، 3 حقوق ملكية، 4 إيرادات، 5 تكلفة، 6 مصاريف' }, { k: 'bank', label: 'حساب بنك أو صندوق', type: 'check', show: m => /^1/.test(m.code || '') }],
    async save(m) { const c = String(m.code).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).trim(); if (!/^[1-6]\d{3}$/.test(c)) fail('يجب أن يتكون الرقم من 4 خانات وأن يبدأ برقم من 1 إلى 6.'); if (chart.some(a => a.code === c)) fail('الرقم مستخدم مسبقاً.'); await put('accounts', c, { code: c, name: m.name, type: { 1: 'A', 2: 'L', 3: 'Q', 4: 'I', 5: 'X', 6: 'E' }[c[0]], role: m.bank && c[0] === '1' ? 'cash' : '' }, 'إنشاء'); } });
  },
  event(e, pid) {
    form({ title: e ? 'تعديل موعد' : 'موعد جديد', model: e ? { ...e } : { date: today(), party: pid || '' }, fields: [{ k: 'title', label: 'عنوان الموعد', req: 1, wide: 1 }, { k: 'date', label: 'التاريخ', type: 'date', req: 1 }, { k: 'time', label: 'الساعة', type: 'time' }, { k: 'party', label: 'العميل', type: 'select', opts: partyOpts('customer'), blank: 'بدون' }, { k: 'note', label: 'ملاحظات', type: 'area' }],
    async save(m) { m.id = m.id || newId(); await put('events', m.id, m, e ? 'تعديل' : 'إنشاء'); } });
  },
  file(c, id, doc) {
    const m = { kind: 'السجل التجاري' }; let file;
    form({ title: 'وثيقة جديدة', model: m, fields: [{ k: 'kind', label: 'نوع الوثيقة', type: 'select', opts: ['السجل التجاري', 'رخصة المهن', 'شهادة التسجيل الضريبي', 'اتفاقية موقّعة', 'شهادة ISO', 'فاتورة جوفوتارا', 'فاتورة مورد', 'إيصال', 'أخرى'].map(x => [x, x]) }, { k: 'name', label: 'وصف (اختياري)' }, { k: 'url', label: 'رابط Google Drive', ltr: 1, wide: 1, hint: assets ? 'أو ارفع الملف من الحقل أدناه' : 'الرفع المباشر غير متاح لحسابك. يرجى إدخال رابط.' }],
    async save(m) {
      let x = { kind: m.kind, name: m.name || '', date: today() };
      if (file) { let r; try { r = await assets.upload(file); } catch (e) { fail(e.code === 'unsupported_type' ? 'نوع الملف غير مدعوم. يرجى رفع ملف PDF أو صورة.' : 'تعذّر رفع الملف. ' + (e.message || '')); } x.asset = r.id; x.name = x.name || file.name; } else if (/^https:\/\//.test(m.url || '')) x.url = m.url; else fail('يرجى رفع ملف أو إدخال رابط يبدأ بـ https://');
      const cur = S[c].find(z => (z.no || z.id) === id) || doc; await put(c, id, { ...cur, docs: [...(cur.docs || []), x] }, 'وثيقة: ' + m.kind);
    } });
    if (assets) $('#dlg .body').append(h('div', { class: 'f', style: 'margin-top:14px' }, h('label', { for: 'f-file' }, 'الملف'), h('input', { id: 'f-file', type: 'file', accept: 'application/pdf,image/*', onchange: e => file = e.target.files[0] })));
  },
  ask(title, label, ok, run) { form({ title, model: {}, ok, fields: [{ k: 'v', label, req: 1, wide: 1 }], save: m => run(m.v.trim()) }); },
};
/* If a new version of the page loads while a form is open, open it again with what was typed. */
let call = null;
for (const k of ['party', 'deal', 'invoice', 'voucher', 'expense', 'journal', 'account', 'event']) { const f = F_[k]; F_[k] = (...a) => { f(...a); call = { k, a: a.filter(x => typeof x !== 'function') }; F.call = call; }; }
const hot = window.claude && claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => F && F.call ? JSON.parse(JSON.stringify({ call: F.call, model: F.model })) : {});
const reopen = d => { if (d && d.call && F_[d.call.k]) { F_[d.call.k](...d.call.a); F.model = d.model; drawForm(); } };
const docLinks = list => (list || []).length ? h('ul', { class: 'steps' }, list.map(d => h('li', {}, d.asset || /^https:\/\//.test(d.url || '') ? h('a', { href: d.asset ? '/_blob/' + encodeURIComponent(d.asset) : d.url, target: '_blank', rel: 'noopener' }, d.kind + (d.name ? ': ' + d.name : '')) : d.kind, ' ', h('small', {}, nice(d.date))))) : h('p', { style: 'color:var(--soft)' }, 'لا توجد وثائق بعد.');

/* ---------- one document, opened ---------- */
const collOf = no => ['invoices', 'vouchers', 'expenses', 'journals'].find(c => S[c].some(x => x.no === no));
function view(no) {
  const c = collOf(no); if (!c) return; const d = S[c].find(x => x.no === no), kind = c === 'invoices' ? d.kind === 'credit' ? 'credit' : 'invoice' : c === 'expenses' ? 'expense' : c === 'journals' ? d.opening ? 'opening' : 'journal' : d.kind;
  const e = ents.find(x => x.no === no), t = c === 'invoices' ? L.invoiceTotals(d) : c === 'expenses' ? L.expenseTotals(d) : null, lk = locked(d.date);
  const row = (k, v) => v ? [h('dt', {}, k), h('dd', {}, v)] : null, can = canWrite && !d.void && !lk;
  const acts = [];
  if (c === 'invoices') acts.push(h('button', { class: 'p', onclick: () => invoicePDF(d) }, 'تنزيل PDF'));
  if (c === 'vouchers' && kind !== 'transfer') acts.push(h('button', { class: 'p', onclick: () => voucherPDF(d) }, 'تنزيل PDF'));
  if (kind === 'invoice' && !d.void && canWrite) {
    if (open[no] && open[no].open) acts.push(h('button', { onclick: () => F_.voucher('receipt', { party: d.party, inv: no, amount: plain(open[no].open) }) }, 'تسجيل دفعة'));
    acts.push(h('button', { onclick: () => F_.invoice(null, { kind: 'credit', ref: no, party: d.party, taxRate: String(d.taxRate), lines: d.lines.map(l => ({ ...l, qty: String(l.qty), price: plain(l.price) })) }) }, 'إشعار دائن'));
  }
  if (c === 'invoices' && !d.void && !d.jo && canWrite) acts.push(h('button', { onclick: () => F_.ask('رقم الفاتورة على جوفوتارا', 'الرقم كما يظهر في نظام الفوترة الوطني', 'حفظ الرقم', async v => { await put('invoices', no, { ...d, jo: v, joDate: today() }, 'رقم جوفوتارا'); return 'تم الحفظ. أصبحت الفاتورة مقفلة أمام التعديل.'; }) }, 'تسجيل رقم جوفوتارا'));
  if (can && c === 'invoices' && !d.jo) acts.push(h('button', { onclick: () => F_.invoice(d) }, 'تعديل'));
  if (can && c === 'expenses') acts.push(h('button', { onclick: () => F_.expense(d) }, 'تعديل'));
  if (kind === 'receipt' && d.cash === '1103' && !d.cleared && can) acts.push(h('button', { onclick: () => F_.voucher('transfer', { cash: '1103', to: '1102', amount: plain(d.amount), clear: no, note: 'تحصيل شيك ' + (d.chq || no) }) }, 'تحصيل الشيك'));
  if (canWrite && c !== 'journals') acts.push(h('button', { onclick: () => F_.file(c, no, d) }, 'إرفاق وثيقة'));
  if (can && !d.jo && !d.cleared) acts.push(h('button', { class: 'bad', onclick: () => F_.ask('إلغاء ' + no, 'سبب الإلغاء', 'تأكيد الإلغاء', async v => {
    if (kind === 'invoice' && S.invoices.some(x => x.ref === no && !x.void)) fail('يوجد إشعار دائن مرتبط بهذه الفاتورة. يجب إلغاء الإشعار أولاً.');
    if (kind === 'invoice' && S.vouchers.some(x => x.inv === no && !x.void)) fail('يوجد سند قبض مرتبط بهذه الفاتورة. يجب إلغاء السند أولاً.');
    await put(c, no, { ...d, void: v }, 'إلغاء: ' + v);
    for (const x of S.deals) { const k = JSON.parse(JSON.stringify(x)); let hit = 0; k.inst.forEach(i => { if (i.inv === no) { delete i.inv; hit = 1; } }); for (const a of ['v1', 'v2']) if (k[a] === no) { delete k[a]; hit = 1; } if (hit) await put('deals', k.id, k, 'إلغاء الفاتورة ' + no); }
    for (const x of S.vouchers) if (x.cleared === no) { const { cleared, ...k } = x; await put('vouchers', x.no, k, 'إلغاء تحصيل الشيك'); }
    return 'تم الإلغاء مع الاحتفاظ بالسجل.'; }) }, 'إلغاء'));
  who((d.hist || []).map(x => x.by));
  $('#dlg').replaceChildren(h('form', { onsubmit: e => e.preventDefault() }, h('header', {}, h('h2', { style: 'margin:0' }, KIND[kind] + ' ' + no), h('button', { type: 'button', class: 's', onclick: closeForm }, 'إغلاق')),
    h('div', { class: 'body' }, d.void && h('div', { class: 'warn' }, h('p', {}, 'ملغي: ' + d.void + '. لا يؤثر في الدفاتر المحاسبية.')), kind === 'invoice' && !d.jo && !d.void && h('div', { class: 'warn' }, h('p', {}, 'لم تصدر هذه الفاتورة على نظام جوفوتارا بعد، ولا تُعد فاتورة ضريبية رسمية. أصدرها على النظام الوطني ثم سجّل رقمها هنا.')), lk && h('p', {}, 'الفترة مقفلة ولا يمكن التعديل.'),
      h('div', { class: 'acts', style: 'margin-bottom:16px' }, acts.map(a => (a.type = 'button', a))),
      h('dl', {}, row(d.party && kind !== 'expense' ? (kind === 'payment' ? 'المورد' : 'العميل') : 'المورد', pname(d.party)), row('التاريخ', nice(d.date)), row('الاستحقاق', nice(d.due)), row('على فاتورة', d.ref && kind === 'credit' ? d.ref : d.inv), row('رقم جوفوتارا', d.jo), row('المبلغ', d.amount ? money(d.amount) : ''), row('قبل الضريبة', t && money(t.net)), row('الضريبة', t && money(t.tax) + (d.taxRate ? ' (' + d.taxRate + '%)' : '')), row('المجموع', t && money(t.total) + ' د.أ'), row('المبلغ المتبقي', kind === 'invoice' && open[no] ? money(open[no].open) : ''), row('من/إلى', d.cash && acc(d.cash).name + (d.to && kind === 'transfer' ? ' ← ' + acc(d.to).name : '')), row('شيك', d.chq && d.chq + ' ' + nice(d.chqDate) + (d.cleared ? ' (تم التحصيل)' : '')), row('المرجع', d.ref && kind !== 'credit' ? d.ref : d.ext), row('البيان', d.desc || d.note)),
      c === 'invoices' && [h('h3', {}, 'البنود'), table({ cols: [{ t: 'الوصف' }, { t: 'الوحدة' }, { t: 'الكمية', m: 1 }, { t: 'السعر', m: 1 }, { t: 'المجموع', m: 1 }], rows: d.lines.map(l => ({ c: [l.desc, l.unit, String(l.qty), l.price, L.lineNet(l)] })) })],
      e && [h('h3', {}, 'القيد المحاسبي'), table({ cols: [{ t: 'الحساب' }, { t: 'مدين', m: 1 }, { t: 'دائن', m: 1 }], rows: e.lines.map(l => ({ c: [l.acc + ' ' + acc(l.acc).name + (l.party ? ' (' + pname(l.party) + ')' : ''), l.d || '', l.c || ''] })) })],
      c !== 'journals' && [h('h3', {}, 'الوثائق'), docLinks(d.docs)],
      h('h3', {}, 'سجل الحركات'), h('ul', { class: 'steps' }, (d.hist || []).map(x => h('li', {}, new Date(x.at).toLocaleString('ar-JO-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short' }) + ': ' + x.a, ' ', h('span', { 'data-who': x.by }, '(' + person(x.by) + ')'), (x.c || []).map(z => h('div', { style: 'color:var(--soft);font-size:14px' }, z.f + ': من ' + z.o + ' إلى ' + z.n))))))));
  F = null; const g = $('#dlg'); if (!g.open) g.showModal();
}
const asked = {};
async function who(ids, redraw) { ids = [...new Set(ids.filter(i => i && !asked[i]))]; if (!user || !ids.length) return; ids.forEach(i => asked[i] = 1); try { const p = await user.profiles(ids); ids.forEach(i => names[i] = (p[i] && p[i].name) || ''); if (redraw) return soon(); document.querySelectorAll('[data-who]').forEach(e => e.textContent = '(' + person(e.dataset.who) + ')'); } catch (e) {} }

/* ---------- PDFs ---------- */
const who_ = p => p ? [['السادة', p.name], ['الرقم الضريبي', p.taxNo], ['العنوان', [p.address, p.city].filter(Boolean).join('، ')], ['الهاتف المحمول', p.mobile]] : [];
async function invoicePDF(v) {
  const t = L.invoiceTotals(v), credit = v.kind === 'credit', p = await PDF.begin(S.settings);
  p.title(credit ? 'إشعار دائن' : 'فاتورة ضريبية', v.jo ? '' : 'مسودة غير صادرة عن نظام الفوترة الوطني');
  p.pairs(who_(party(v.party)), [['رقم الفاتورة', v.no], ['التاريخ', nice(v.date)], ['الاستحقاق', nice(v.due)], ['رقم جوفوتارا', v.jo], ['على فاتورة', credit ? v.ref : '']]);
  p.table([{ t: 'الوصف', w: 4 }, { t: 'الكمية', w: .8, m: 1 }, { t: 'السعر', w: 1.2, m: 1 }, { t: 'المجموع', w: 1.3, m: 1 }], v.lines.map(l => ({ c: [l.desc, String(l.qty), l.price, L.lineNet(l)] })));
  p.totals([['المجموع قبل الضريبة', money(t.net)], ['ضريبة المبيعات ' + v.taxRate + '%', money(t.tax)], ['المجموع الكلي (د.أ)', money(t.total), true]]);
  if (v.note) p.note(v.note, { color: '#1d2521' }); if (S.settings.bank && !credit) p.note('الدفع: ' + S.settings.bank, { w: 600, color: '#1d2521' });
  p.note(v.jo ? 'النسخة الرسمية التي تحمل رمز QR هي الصادرة عن نظام الفوترة الوطني بالرقم المذكور أعلاه.' : 'هذه النسخة للمراجعة فقط، ولا تغني عن الفاتورة الصادرة عن نظام الفوترة الوطني.');
  if (v.void) p.stamp('ملغية'); else if (mode === 'train') p.stamp('نسخة تدريبية'); else if (!v.jo) p.stamp('مسودة');
  save(v.no + ' ' + pname(v.party) + '.pdf', await p.blob());
}
async function voucherPDF(v) {
  const p = await PDF.begin(S.settings); p.title(KIND[v.kind], '');
  p.pairs([[v.kind === 'receipt' ? 'استلمنا من' : 'دُفع إلى', pname(v.party)], ['وذلك عن', v.note || (v.inv ? 'فاتورة ' + v.inv : '')]], [['رقم السند', v.no], ['التاريخ', nice(v.date)], ['الطريقة', acc(v.cash).name], ['رقم الشيك', v.chq], ['المرجع', v.ref]]);
  p.totals([['المبلغ (د.أ)', money(v.amount), true]]); p.note('\n\nتوقيع المستلم: ..............................................', { color: '#1d2521' });
  if (v.void) p.stamp('ملغي'); else if (mode === 'train') p.stamp('نسخة تدريبية'); save(v.no + '.pdf', await p.blob());
}

/* ---------- agenda ---------- */
function agenda() {
  const a = [], add = (date, title, p, go, x) => date && a.push({ date, title, party: p, go, ...x });
  for (const o of Object.values(open)) if (o.open && o.inv.due) add(o.inv.due, 'استحقاق ' + o.inv.no + ' (' + money(o.open) + ')', o.inv.party, () => view(o.inv.no));
  for (const d of S.deals) if (d.status === 'signed' || d.status === 'done') {
    const go = () => location.hash = 'party-' + d.party;
    d.inst.forEach(i => { if (!i.inv && i.due) add(i.due, 'دفعة مستحقة الفوترة: ' + i.label + ' (' + money(i.amount) + ')', d.party, go); });
    if (d.start) { if (!d.v1 && +d.years > 1) add(shift(d.start, 1), 'زيارة المراقبة الأولى' + (d.s1 ? ' (' + money(d.s1) + ')' : ''), d.party, go); if (!d.v2 && +d.years > 2) add(shift(d.start, 2), 'زيارة المراقبة الثانية' + (d.s2 ? ' (' + money(d.s2) + ')' : ''), d.party, go); if (+d.years) add(shift(d.start, +d.years), 'انتهاء الشهادة: ' + (d.standards || d.no), d.party, go); }
  }
  for (const p of S.parties) if (!p.archived) add(p.regExpiry, 'انتهاء السجل / الرخصة', p.id, () => location.hash = 'party-' + p.id);
  for (const v of S.vouchers) if (!v.void && v.chqDate && !v.cleared) add(v.chqDate, 'شيك ' + (v.chq || '') + ' (' + money(v.amount) + ')', v.party, () => view(v.no));
  for (const e of S.events) if (!e.done) add(e.date, (e.time ? e.time + ' ' : '') + e.title, e.party, () => F_.event(e), { ev: e });
  return a.sort((x, y) => x.date < y.date ? -1 : 1);
}
const agendaRep = (list, title) => ({ title: title || 'المواعيد', cols: [{ t: 'التاريخ' }, { t: 'الموعد', w: 3 }, { t: 'العميل', w: 2 }, { t: '', w: .8 }], rows: list.map(x => ({ go: x.go, c: [h('span', { class: x.date < today() ? 'tag bad' : '' }, nice(x.date) + (x.date < today() ? ' متأخر' : '')), x.title, pname(x.party), x.ev && canWrite ? h('button', { class: 's', onclick: async e => { e.stopPropagation(); try { await put('events', x.ev.id, { ...x.ev, done: true }, 'تم'); } catch (z) { toast(why(z)); } } }, 'تم') : ''] })) });

/* ---------- reports ---------- */
const P = () => { const y = today().slice(0, 4); per.from = per.from == null ? y + '-01-01' : per.from; per.to = per.to || today(); return per; };
const range = () => 'من ' + (nice(per.from) || 'البداية') + ' إلى ' + nice(per.to);
const heading = (list, f) => list.flatMap(f);
const REPORTS = {
  income: ['الأرباح والخسائر', 'نتيجة الأعمال خلال الفترة', () => { P(); const r = L.income(ents, chart, per.from, per.to, per.unit); const g = (t, l) => l.length ? [{ h: 1, c: [t] }, ...l.map(x => ({ c: [x.acc.code + ' ' + x.acc.name, x.v], go: () => location.hash = 'ledger-' + x.acc.code }))] : [];
    return { title: 'قائمة الأرباح والخسائر', sub: range() + (per.unit ? ' | وحدة ' + per.unit : ''), cols: [{ t: 'البند', w: 3 }, { t: 'المبلغ', m: 1 }], rows: r.inc.length + r.direct.length + r.exp.length ? [...g('الإيرادات', r.inc), { b: 1, c: ['مجموع الإيرادات', r.I] }, ...g('التكلفة المباشرة', r.direct), { b: 1, c: ['مجمل الربح', r.gross] }, ...g('المصاريف', r.exp), { b: 1, c: ['مجموع المصاريف', r.E] }, { b: 1, c: [r.net < 0 ? 'صافي الخسارة' : 'صافي الربح', r.net] }] : [] }; }, 'unit'],
  balance: ['الميزانية العمومية', 'المركز المالي للشركة', () => { P(); const r = L.balanceSheet(ents, chart, per.to), g = (t, l, s) => [{ h: 1, c: [t] }, ...l.map(x => ({ c: [x.name, x.v] })), { b: 1, c: ['مجموع ' + t, s] }]; return { title: 'الميزانية العمومية', sub: 'كما هي بتاريخ ' + nice(per.to), cols: [{ t: 'البند', w: 3 }, { t: 'المبلغ', m: 1 }], rows: ents.length ? [...g('الأصول', r.A, r.tA), ...g('الالتزامات', r.L, r.tL), ...g('حقوق الملكية', r.Q, r.tQ), { b: 1, c: ['الالتزامات + حقوق الملكية', r.tL + r.tQ] }] : [], note: r.ok ? 'الميزانية متوازنة.' : 'تنبيه: الميزانية غير متوازنة. يرجى مراجعة مسؤول النظام.' }; }, 'to'],
  trial: ['ميزان المراجعة', 'أرصدة جميع الحسابات', () => { P(); const r = L.trial(ents, chart, '', per.to); return { title: 'ميزان المراجعة', sub: 'حتى ' + nice(per.to), cols: [{ t: 'الرقم', w: .7 }, { t: 'الحساب', w: 3 }, { t: 'مدين', m: 1 }, { t: 'دائن', m: 1 }], rows: r.rows.length ? [...r.rows.map(x => ({ c: [x.acc.code, x.acc.name, x.d || '', x.c || ''], go: () => location.hash = 'ledger-' + x.acc.code })), { b: 1, c: ['', 'المجموع', r.d, r.c] }] : [] }; }, 'to'],
  vat: ['ضريبة المبيعات', 'بيانات الإقرار الضريبي', () => { P(); const r = L.vat(S, per.from, per.to), g = (t, s, tot) => { const l = r.rows.filter(x => x.side === s); return [{ h: 1, c: [t] }, ...l.map(x => ({ c: [nice(x.date), x.no, x.ext, pname(x.party), x.net, x.tax], go: () => view(x.no) })), { b: 1, c: ['', '', '', 'المجموع', l.reduce((a, x) => a + x.net, 0), tot] }]; }; return { title: 'كشف ضريبة المبيعات', sub: range(), cols: [{ t: 'التاريخ' }, { t: 'الرقم', w: 1.4 }, { t: 'رقم خارجي', w: 1.2 }, { t: 'الاسم', w: 2 }, { t: 'قبل الضريبة', m: 1, w: 1.2 }, { t: 'الضريبة', m: 1 }], rows: r.rows.length ? [...g('ضريبة المبيعات (المخرجات)', 'out', r.out), ...g('ضريبة المشتريات القابلة للخصم (المدخلات)', 'in', r.in), { b: 1, c: ['', '', '', r.due < 0 ? 'رصيد دائن لصالح الشركة' : 'المستحق للدائرة', '', r.due] }] : [] }; }],
  aging: ['أعمار الذمم', 'المبالغ المتأخرة حسب المدة', () => { const now = today(), b = {}, bal = L.partyBalances(ents, '1201'); for (const o of Object.values(open)) if (o.open) { const d = Math.floor((new Date(now) - new Date(o.inv.due || o.inv.date)) / 864e5), i = d <= 0 ? 0 : d <= 30 ? 1 : d <= 60 ? 2 : d <= 90 ? 3 : 4; (b[o.inv.party] = b[o.inv.party] || [0, 0, 0, 0, 0])[i] += o.open; }
    const ids = Object.keys(bal).filter(k => bal[k]), rows = ids.map(k => { const x = b[k] || [0, 0, 0, 0, 0], s = x.reduce((a, c) => a + c, 0); return { v: [...x, bal[k] - s, bal[k]], k }; }); const tot = rows.reduce((t, r) => t.map((n, i) => n + r.v[i]), [0, 0, 0, 0, 0, 0, 0]);
    return { title: 'أعمار ذمم العملاء', sub: 'بتاريخ ' + nice(now), cols: [{ t: 'العميل', w: 2.4 }, { t: 'غير مستحق بعد', m: 1, w: 1.2 }, { t: '1-30 يوم', m: 1 }, { t: '31-60', m: 1 }, { t: '61-90', m: 1 }, { t: '+90', m: 1 }, { t: 'أرصدة أخرى', m: 1, w: 1.1 }, { t: 'المجموع', m: 1, w: 1.1 }], rows: rows.length ? [...rows.map(r => ({ c: [pname(r.k), ...r.v.map(n => n || '')], go: () => location.hash = 'party-' + r.k })), { b: 1, c: ['المجموع', ...tot] }] : [] }; }, 'none'],
  units: ['الربح حسب الوحدة', 'مقارنة أداء الوحدات', () => { P(); const rows = L.UNITS.map(u => [u, L.income(ents, chart, per.from, per.to, u)]).filter(x => x[1].I || x[1].X || x[1].E), t = L.income(ents, chart, per.from, per.to); return { title: 'الربح حسب الوحدة', sub: range(), cols: [{ t: 'الوحدة' }, { t: 'الإيراد', m: 1 }, { t: 'التكلفة المباشرة', m: 1 }, { t: 'المصاريف', m: 1 }, { t: 'الربح', m: 1 }], rows: rows.length ? [...rows.map(([u, r]) => ({ c: [u, r.I, r.X, r.E, r.net] })), { b: 1, c: ['المجموع', t.I, t.X, t.E, t.net] }] : [] }; }],
};
function stmtRep(p, from, to) {
  const c = p.type === 'customer', s = L.statement(ents, c ? '1201' : '2101', p.id, from, to), g = c ? 1 : -1;
  return { title: 'كشف حساب ' + p.name, sub: 'من ' + (nice(from) || 'البداية') + ' إلى ' + nice(to), cols: [{ t: 'التاريخ' }, { t: 'الرقم', w: 1.4 }, { t: 'البيان', w: 2.6 }, { t: 'مدين', m: 1 }, { t: 'دائن', m: 1 }, { t: 'الرصيد', m: 1 }],
    rows: [{ c: ['', '', 'رصيد سابق', '', '', g * s.open] }, ...s.rows.map(r => ({ c: [nice(r.date), r.no, KIND[r.kind] + (r.title && r.title !== KIND[r.kind] ? ': ' + r.title : ''), r.d || '', r.c || '', g * r.bal], go: () => view(r.no) })), { b: 1, c: ['', '', c ? (s.close < 0 ? 'رصيد دائن لصالح العميل' : 'الرصيد المستحق') : 'المستحق للمورد', s.d, s.c, g * s.close] }] };
}
function ledgerRep(code) { P(); const a = acc(code), g = L.debitSide(a.type) ? 1 : -1, s = L.statement(ents, code, null, per.from, per.to); return { title: 'دفتر الأستاذ: ' + a.code + ' ' + a.name, sub: range(), cols: [{ t: 'التاريخ' }, { t: 'الرقم', w: 1.4 }, { t: 'البيان', w: 2.6 }, { t: 'مدين', m: 1 }, { t: 'دائن', m: 1 }, { t: 'الرصيد', m: 1 }], rows: [{ c: ['', '', 'رصيد سابق', '', '', g * s.open] }, ...s.rows.map(r => ({ c: [nice(r.date), r.no, r.title, r.d || '', r.c || '', g * r.bal], go: () => view(r.no) })), { b: 1, c: ['', '', 'المجموع', s.d, s.c, g * s.close] }] }; }
function journalRep() { P(); return { title: 'دفتر اليومية', sub: range(), cols: [{ t: 'التاريخ' }, { t: 'الرقم', w: 1.4 }, { t: 'الحساب', w: 3 }, { t: 'مدين', m: 1 }, { t: 'دائن', m: 1 }], rows: ents.filter(e => (!per.from || e.date >= per.from) && e.date <= per.to).flatMap(e => e.lines.map((l, i) => ({ go: () => view(e.no), c: [i ? '' : nice(e.date), i ? '' : e.no, l.acc + ' ' + acc(l.acc).name + (l.party ? ' (' + pname(l.party) + ')' : ''), l.d || '', l.c || ''] }))) }; }
const periodBar = kind => { P(); const f = (k, t) => h('label', {}, t, h('input', { type: 'date', id: 'per-' + k, value: per[k] || '', onchange: e => { per[k] = e.target.value; render(); } })); return kind === 'none' ? null : h('div', { class: 'tools' }, kind !== 'to' && f('from', 'من'), f('to', 'إلى'), kind === 'unit' && h('label', {}, 'الوحدة', h('select', { id: 'per-u', onchange: e => { per.unit = e.target.value; render(); } }, h('option', { value: '' }, 'الكل'), L.UNITS.map(u => h('option', { value: u, selected: per.unit === u }, u))))); };

/* ---------- lists ---------- */
const head = (t, sub, ...acts) => h('div', { class: 'head' }, h('div', {}, h('h1', {}, t), sub && h('p', {}, sub)), h('div', { class: 'acts' }, canWrite || !acts.length ? acts : acts.filter(a => a && a.dataset && a.dataset.r)));
const btn = (t, f, p) => h('button', { class: p && 'p', onclick: f }, t);
const search = (key, ph) => h('div', { class: 'tools' }, h('label', { style: 'flex:1 1 260px' }, 'بحث', h('input', { id: 'q-' + key, type: 'search', style: 'width:100%', placeholder: ph, value: filter[key] || '', oninput: e => { filter[key] = e.target.value; soon(); } })));
const hit = (key, ...s) => { const q = (filter[key] || '').trim().toLowerCase(); return !q || s.join(' ').toLowerCase().includes(q); };
const invState = v => { if (v.void) return h('span', { class: 'tag bad' }, 'ملغية'); if (v.kind === 'credit') return h('span', { class: 'tag' }, 'إشعار دائن'); const o = open[v.no]; return !o.open ? h('span', { class: 'tag ok' }, 'مدفوعة') : v.due && v.due < today() ? h('span', { class: 'tag bad' }, 'متأخرة') : o.open < o.total ? h('span', { class: 'tag' }, 'مدفوعة جزئياً') : h('span', { class: 'tag' }, 'غير مدفوعة'); };
const byDate = (a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : a.no < b.no ? 1 : -1;
const invRep = list => ({ title: 'الفواتير', cols: [{ t: 'الرقم', w: 1.4 }, { t: 'التاريخ' }, { t: 'العميل', w: 2 }, { t: 'رقم جوفوتارا', w: 1.2 }, { t: 'الحالة' }, { t: 'المجموع', m: 1 }, { t: 'المتبقي', m: 1 }], rows: [...list].sort(byDate).map(v => ({ x: 0, go: () => view(v.no), c: [v.no, nice(v.date), pname(v.party), v.jo || h('span', { class: 'tag bad' }, 'غير مسجّل'), invState(v), L.invoiceTotals(v).total * (v.kind === 'credit' ? -1 : 1), open[v.no] ? open[v.no].open || '' : ''] })) });
const vouRep = list => ({ title: 'السندات', cols: [{ t: 'الرقم', w: 1.4 }, { t: 'التاريخ' }, { t: 'النوع' }, { t: 'الاسم', w: 2 }, { t: 'الحساب', w: 1.3 }, { t: 'المبلغ', m: 1 }], rows: [...list].sort(byDate).map(v => ({ go: () => view(v.no), c: [v.no, nice(v.date), KIND[v.kind] + (v.void ? ' (ملغي)' : ''), pname(v.party) || v.note, acc(v.cash).name, v.amount] })) });
const expRep = list => ({ title: 'المصاريف', cols: [{ t: 'الرقم', w: 1.4 }, { t: 'التاريخ' }, { t: 'البيان', w: 2.2 }, { t: 'النوع', w: 1.6 }, { t: 'الدفع', w: 1.2 }, { t: 'المجموع', m: 1 }], rows: [...list].sort(byDate).map(x => ({ go: () => view(x.no), c: [x.no + (x.void ? ' (ملغي)' : ''), nice(x.date), x.desc, acc(x.acc).name, x.paid === 'credit' ? 'آجل: ' + pname(x.party) : acc(x.paid).name, L.expenseTotals(x).total] })) });
const partyRep = type => { const b = L.partyBalances(ents, type === 'customer' ? '1201' : '2101'), g = type === 'customer' ? 1 : -1; return { title: type === 'customer' ? 'العملاء' : 'الموردون', cols: [{ t: 'الرمز', w: .8 }, { t: 'الاسم', w: 2.6 }, { t: 'الشخص المسؤول', w: 1.4 }, { t: 'الهاتف المحمول', w: 1.2 }, { t: 'المدينة' }, { t: 'الرصيد', m: 1 }], rows: S.parties.filter(p => p.type === type && hit(type, p.code, p.name, p.nameEn, p.contact, p.mobile, p.city, p.taxNo, p.regNo)).sort((a, b) => a.code < b.code ? -1 : 1).map(p => ({ go: () => location.hash = 'party-' + p.id, c: [p.code, p.name, p.contact, p.mobile, p.city, g * (b[p.id] || 0)] })) }; };
function dealCard(d) {
  const inv = (pre) => F_.invoice(null, { party: d.party, taxRate: String(d.taxRate), deal: d.id, ...pre }), on = canWrite && ['signed', 'done'].includes(d.status), wait = d.status === 'lost' ? 'ملغية' : canWrite && !on ? 'بانتظار التوقيع' : '';
  const mk = (desc, amount, a, x) => () => inv({ lines: [{ desc, qty: '1', price: plain(amount), acc: a, unit: d.unit }], ...x });
  return h('section', { class: 'card' }, h('div', { class: 'head', style: 'margin-bottom:10px' }, h('div', {}, h('h2', { style: 'margin:0' }, d.no), h('p', {}, pname(d.party) + (d.standards ? ' | ' + d.standards : ''))), h('div', { class: 'acts' }, h('span', { class: 'tag' }, STATUS[d.status]), canWrite && h('button', { class: 's', onclick: () => F_.deal(d) }, 'تعديل'))),
    table({ cols: [{ t: 'الدفعة' }, { t: 'التاريخ' }, { t: 'قبل الضريبة', m: 1 }, { t: 'الفاتورة' }], rows: [...d.inst.map((i, n) => ({ c: [i.label, nice(i.due), i.amount, i.inv ? h('button', { class: 's', onclick: () => view(i.inv) }, i.inv) : on ? h('button', { class: 's', onclick: mk((d.standards || 'خدمات') + ' - دفعة ' + i.label, i.amount, d.unit === 'Cert' ? '4101' : '4103', { inst: n }) }, 'إنشاء فاتورة') : wait] })), ...[1, 2].filter(n => d['s' + n]).map(n => ({ c: ['زيارة المراقبة ' + (n === 1 ? 'الأولى' : 'الثانية'), d.start ? nice(shift(d.start, n)) : 'بعد بداية العقد', d['s' + n], d['v' + n] ? h('button', { class: 's', onclick: () => view(d['v' + n]) }, d['v' + n]) : on ? h('button', { class: 's', onclick: mk('زيارة المراقبة ' + (n === 1 ? 'الأولى' : 'الثانية'), d['s' + n], '4102', { visit: n }) }, 'إنشاء فاتورة') : wait] })), { b: 1, c: ['قيمة العقد', nice(d.date), d.net, 'مع الضريبة ' + money(L.expenseTotals(d).total)] }] }));
}

/* ---------- pages ---------- */
const PAGES = {
  home() {
    const t = today(), y = t.slice(0, 4), b = L.balances(ents, '', t), cash = chart.filter(a => a.role === 'cash').reduce((s, a) => s + (b[a.code] ? b[a.code].d - b[a.code].c : 0), 0), inc = L.income(ents, chart, y + '-01-01', t), ar = Object.values(L.partyBalances(ents, '1201')).reduce((s, v) => s + Math.max(v, 0), 0), ap = Object.values(L.partyBalances(ents, '2101')).reduce((s, v) => s + Math.max(-v, 0), 0);
    const ms = [...Array(6)].map((_, i) => { const m = shift(t.slice(0, 8) + '01', 0, i - 5).slice(0, 7), r = L.income(ents, chart, m + '-01', m + '-31'); return { m, i: r.I, e: r.X + r.E }; }), mx = Math.max(1, ...ms.map(m => Math.max(m.i, m.e)));
    const ag = agenda().filter(x => x.date <= shift(t, 0, 0, 45)), nojo = S.invoices.filter(v => !v.void && !v.jo).length, k = (n, v, go, c) => h('a', { href: '#' + go, class: c }, h('span', {}, n), h('b', { class: 'big' }, money(v)));
    const todo = [!S.settings.taxNo && ['إدخال الرقم الضريبي للشركة وعنوانها في الإعدادات', 'company'], !S.journals.some(j => j.opening) && !ents.length && ['إدخال الأرصدة الافتتاحية بالتنسيق مع المحاسب', 'company'], S.metaReady && S.parties.length && mode === 'main' && (!S.backup || Date.now() - S.backup.at > 864e5) && ['تنزيل ملف الاسترجاع: لم تُحفظ نسخة احتياطية خلال آخر 24 ساعة', 'company'], nojo && ['فواتير لم يُسجَّل لها رقم جوفوتارا: ' + nojo, 'invoices']].filter(Boolean);
    return [head('الرئيسية', 'المبالغ بالدينار الأردني', btn('فاتورة ضريبية', () => F_.invoice(), 1), btn('سند قبض', () => F_.voucher('receipt')), btn('مصروف', () => F_.expense())),
      h('div', { class: 'kpi' }, k('صافي ربح ' + y, inc.net, 'r-income', 'hero'), k('النقد في الصندوق والبنك', cash, 'accounts'), k('المستحق من العملاء', ar, 'r-aging'), k('المستحق للموردين', ap, 'suppliers')),
      todo.length ? h('div', { class: 'warn' }, h('b', {}, 'إجراءات مطلوبة'), h('ul', { class: 'steps' }, todo.map(([a, l]) => h('li', {}, h('a', { href: '#' + l }, a))))) : null,
      h('div', { class: 'two' }, h('section', { class: 'card' }, h('h2', {}, 'المواعيد القادمة والمتأخرة'), table(agendaRep(ag.slice(0, 8)), h('p', { class: 'empty' }, 'لا توجد مواعيد خلال الأيام الـ 45 القادمة.'))),
        h('section', { class: 'card' }, h('h2', {}, 'آخر 6 أشهر'), h('p', { style: 'color:var(--soft);font-size:14px' }, 'الأخضر: الإيرادات، والذهبي: التكاليف والمصاريف'), ms.map(m => h('div', { class: 'bar' }, h('span', {}, m.m.split('-').reverse().join('/')), h('div', {}, h('i', { style: 'width:' + Math.max(0, m.i / mx * 100) + '%' }), h('i', { style: 'width:' + Math.max(0, m.e / mx * 100) + '%' })), h('span', { dir: 'ltr' }, money(m.i - m.e))))))];
  },
  customers() { const r = partyRep('customer'); return [head('العملاء', 'عدد العملاء: ' + customers().length, btn('عميل جديد', () => F_.party(null, 'customer'), 1)), search('customer', 'الاسم، الرمز، الهاتف، السجل التجاري'), h('section', { class: 'card' }, table(r)), exports_(r)]; },
  suppliers() { const r = partyRep('supplier'); return [head('الموردون', 'جهات المنح والمدققون ومزودو الخدمات', btn('مورد جديد', () => F_.party(null, 'supplier'), 1), btn('سند صرف', () => F_.voucher('payment'))), search('supplier', 'الاسم أو الرمز'), h('section', { class: 'card' }, table(r)), exports_(r)]; },
  party(id) {
    const p = party(id); if (!p) return [head('السجل غير موجود')]; const c = p.type === 'customer', b = (L.partyBalances(ents, c ? '1201' : '2101')[id] || 0) * (c ? 1 : -1); P(); const st = stmtRep(p, per.from, per.to), dd = (k, v) => v ? [h('dt', {}, k), h('dd', {}, v)] : null, ag = agenda().filter(x => x.party === id);
    return [head(p.name, p.code + (p.nameEn ? ' | ' + p.nameEn : ''), ...(c ? [btn('فاتورة', () => F_.invoice(null, { party: id }), 1), btn('سند قبض', () => F_.voucher('receipt', { party: id })), btn('اتفاقية', () => F_.deal(null, id)), btn('موعد', () => F_.event(null, id))] : [btn('فاتورة مورد', () => F_.expense(null, { party: id, paid: 'credit' }), 1), btn('سند صرف', () => F_.voucher('payment', { party: id }))]), btn('تعديل', () => F_.party(p))),
      h('div', { class: 'two' }, h('section', { class: 'card' }, h('h2', {}, 'الملف'), h('dl', {}, dd('الرصيد', h('b', {}, money(b) + ' د.أ')), dd('المسؤول', [p.contact, p.position].filter(Boolean).join('، ')), dd('الهاتف المحمول', p.mobile && h('bdi', { dir: 'ltr' }, p.mobile)), dd('الهاتف', p.phone && h('bdi', { dir: 'ltr' }, p.phone)), dd('البريد الإلكتروني', p.email), dd('العنوان', [p.address, p.city].filter(Boolean).join('، ')), dd('الرقم الضريبي', p.taxNo), dd('الرقم الوطني', p.natNo), dd('السجل التجاري', p.regNo && p.regNo + (p.regExpiry ? ' (ينتهي في ' + nice(p.regExpiry) + ')' : '')), dd('القطاع', p.sector), dd('الموظف المسؤول', p.owner), dd('ملاحظات', p.notes))),
        h('section', { class: 'card' }, h('div', { class: 'head', style: 'margin-bottom:8px' }, h('h2', { style: 'margin:0' }, 'الوثائق'), canWrite && h('button', { class: 's', onclick: () => F_.file('parties', id, p) }, 'إضافة وثيقة')), docLinks(p.docs), c && [h('h2', { style: 'margin-top:20px' }, 'المواعيد'), table(agendaRep(ag), h('p', { style: 'color:var(--soft)' }, 'لا توجد مواعيد.'))])),
      h('section', { class: 'card' }, h('div', { class: 'head', style: 'margin-bottom:8px' }, h('h2', { style: 'margin:0' }, 'كشف الحساب'), exports_(st)), periodBar(), table(st)),
      c && S.deals.filter(d => d.party === id).map(dealCard),
      c ? h('section', { class: 'card' }, h('h2', {}, 'الفواتير'), table(invRep(S.invoices.filter(v => v.party === id)))) : h('section', { class: 'card' }, h('h2', {}, 'فواتير المورد'), table(expRep(S.expenses.filter(v => v.party === id))))];
  },
  deals() { const l = S.deals.filter(d => hit('deals', d.no, pname(d.party), d.standards)).sort(byDate); return [head('الاتفاقيات', 'يظهر زر إنشاء الفاتورة لكل دفعة بعد تغيير حالة الاتفاقية إلى موقّعة', btn('اتفاقية جديدة', () => F_.deal(), 1)), search('deals', 'رقم الاتفاقية أو العميل'), l.length ? l.map(dealCard) : table({ rows: [] })]; },
  invoices() { const r = invRep(S.invoices.filter(v => hit('invoices', v.no, v.jo, pname(v.party)))); return [head('الفواتير الضريبية', 'تصبح الفاتورة رسمية بعد إصدارها على نظام جوفوتارا وتسجيل رقمها', btn('فاتورة جديدة', () => F_.invoice(), 1)), search('invoices', 'الرقم أو العميل'), h('section', { class: 'card' }, table(r)), exports_(r)]; },
  vouchers() { const r = vouRep(S.vouchers.filter(v => hit('vouchers', v.no, pname(v.party), v.note, v.chq, v.ref))); return [head('سندات القبض والصرف', 'جميع المقبوضات والمدفوعات', btn('سند قبض', () => F_.voucher('receipt'), 1), btn('سند صرف', () => F_.voucher('payment')), btn('تحويل', () => F_.voucher('transfer'))), search('vouchers', 'الرقم، الاسم، الشيك'), h('section', { class: 'card' }, table(r)), exports_(r)]; },
  expenses() { const r = expRep(S.expenses.filter(x => hit('expenses', x.no, x.desc, pname(x.party), acc(x.acc).name))); return [head('المصاريف', 'المصاريف المدفوعة والآجلة', btn('مصروف جديد', () => F_.expense(), 1)), search('expenses', 'البيان، النوع، المورد'), h('section', { class: 'card' }, table(r)), exports_(r)]; },
  events() { const r = agendaRep(agenda()); return [head('المواعيد', 'تُضاف الاستحقاقات وزيارات المراقبة وانتهاء الشهادات تلقائياً من الاتفاقيات والفواتير', btn('موعد جديد', () => F_.event(), 1)), h('section', { class: 'card' }, table(r)), exports_(r)]; },
  journal() { const r = journalRep(); return [head('دفتر اليومية', 'تُرحَّل جميع الفواتير والسندات والمصاريف تلقائياً', btn('قيد يدوي', () => F_.journal(), 1)), periodBar(), h('section', { class: 'card' }, table(r)), exports_(r)]; },
  accounts() { const b = L.balances(ents, '', today()); let last; const rows = chart.flatMap(a => { const v = b[a.code] ? (b[a.code].d - b[a.code].c) * (L.debitSide(a.type) ? 1 : -1) : 0, r = { c: [a.code, a.name, v], go: () => location.hash = 'ledger-' + a.code }; return a.type !== last ? (last = a.type, [{ h: 1, c: [L.TYPES[a.type]] }, r]) : [r]; }), r = { title: 'شجرة الحسابات', cols: [{ t: 'الرقم', w: .6 }, { t: 'الحساب', w: 3 }, { t: 'الرصيد', m: 1 }], rows }; return [head('شجرة الحسابات', 'اضغط على أي حساب لعرض دفتر الأستاذ الخاص به', btn('حساب جديد', () => F_.account(), 1)), h('section', { class: 'card' }, table(r)), exports_(r)]; },
  ledger(code) { const r = ledgerRep(code); return [head('دفتر الأستاذ', code + ' ' + acc(code).name), periodBar(), h('section', { class: 'card' }, table(r)), exports_(r)]; },
  reports() { return [head('التقارير', 'يمكن تنزيل كل تقرير بصيغة PDF أو Excel'), h('div', { class: 'kpi' }, Object.entries(REPORTS).map(([k, r]) => h('a', { href: '#r-' + k }, h('b', { style: 'font-size:18px' }, r[0]), h('span', {}, r[1]))), h('a', { href: '#customers' }, h('b', { style: 'font-size:18px' }, 'كشف حساب عميل'), h('span', {}, 'متوفر داخل ملف كل عميل')))]; },
  r(k) { const R = REPORTS[k]; if (!R) return PAGES.reports(); const rep = R[2](); return [head(R[0], rep.sub), periodBar(R[3]), h('section', { class: 'card' }, table(rep), rep.note && rep.rows.length ? h('p', { style: 'margin:12px 0 0' }, rep.note) : null), exports_(rep)]; },
  company() {
    const s = S.settings, set = (title, fields) => () => form({ title, model: { ...s }, fields, async save(m) { const o = { ...m, taxRate: +m.taxRate, dueDays: +m.dueDays }; if (!(o.taxRate >= 0 && o.taxRate <= 100) || !(o.dueDays >= 0)) fail('يرجى التحقق من نسبة الضريبة وعدد الأيام.'); delete o.hist; await put('meta', 'settings', { ...o, hist: s.hist }, title); } });
    return [head('الإعدادات'),
      h('div', { class: 'two' }, h('section', { class: 'card' }, h('h2', {}, 'بيانات الشركة'), h('dl', {}, [['الاسم', s.name], ['الرقم الضريبي', s.taxNo || 'غير مدخل'], ['السجل التجاري', s.regNo || 'غير مدخل'], ['العنوان', s.address || 'غير مدخل'], ['الهاتف', h('bdi', { dir: 'ltr' }, s.phone)], ['البريد الإلكتروني', s.email], ['حساب البنك', s.bank || 'غير مدخل'], ['الضريبة الافتراضية', s.taxRate + '%'], ['مهلة الدفع', s.dueDays + ' يوماً']].map(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])), h('p', {}), canWrite && btn('تعديل', set('بيانات الشركة', [{ k: 'name', label: 'الاسم الرسمي', req: 1, wide: 1 }, { k: 'nameEn', label: 'بالإنجليزية', wide: 1, ltr: 1 }, { k: 'taxNo', label: 'الرقم الضريبي', ltr: 1 }, { k: 'regNo', label: 'السجل التجاري', ltr: 1 }, { k: 'phone', label: 'الهاتف', ltr: 1 }, { k: 'email', label: 'البريد الإلكتروني', ltr: 1 }, { k: 'address', label: 'العنوان', wide: 1 }, { k: 'bank', label: 'البنك ورقم الآيبان (يظهر على الفاتورة)', wide: 1 }, { k: 'taxRate', label: 'الضريبة الافتراضية %', type: 'num', hint: 'أدخل 0 إذا لم تكن الشركة مسجلة في ضريبة المبيعات' }, { k: 'dueDays', label: 'مهلة الدفع (بالأيام)', type: 'num' }]), 1)),
        h('div', {}, h('section', { class: 'card' }, h('h2', {}, 'الأرصدة الافتتاحية'), h('p', {}, 'الأرصدة القائمة قبل بدء العمل على النظام.'), canWrite && btn('إدخال الأرصدة', () => F_.journal(true))),
          h('section', { class: 'card' }, h('h2', {}, 'إقفال الفترة'), h('p', {}, s.lockDate ? 'مقفل حتى ' + nice(s.lockDate) + '. لا يمكن الإضافة أو التعديل قبل هذا التاريخ.' : 'بعد مراجعة المحاسب لكل شهر، يُنصح بإقفاله لمنع أي تعديل عليه.'), canWrite && btn('تحديد تاريخ الإقفال', set('إقفال الفترة', [{ k: 'lockDate', label: 'مقفل حتى (اتركه فارغاً لإلغاء الإقفال)', type: 'date' }]))),
          h('section', { class: 'card' }, h('h2', {}, 'نسخة احتياطية'), h('p', {}, 'يُنصح بتنزيلها يومياً وحفظها على Google Drive. لا تشمل النسخة الوثائق المرفوعة.'), h('div', { class: 'acts' }, btn('Excel كامل', () => backup('x')), btn('ملف الاسترجاع', () => backup('j')), canWrite && btn('استرجاع من ملف', restore)), S.backup ? h('p', { style: 'margin-top:10px;color:var(--soft)' }, 'آخر ملف استرجاع: ' + when(S.backup.at)) : null),
          mode === 'train' && canWrite && h('section', { class: 'card' }, h('h2', {}, 'النسخة التدريبية'), h('div', { class: 'acts' }, btn('إضافة بيانات تجريبية', sample, 1), h('button', { class: 'bad', onclick: wipe }, 'حذف بيانات التدريب')))))];
  },
  log() {
    const T_ = { parties: 'عميل / مورد', deals: 'اتفاقية', invoices: 'فاتورة', vouchers: 'سند', expenses: 'مصروف', journals: 'قيد', accounts: 'حساب', events: 'موعد', meta: 'الإعدادات' }, all = [];
    const add = (c, x, ref, go) => (x.hist || []).forEach(e => all.push({ ...e, t: T_[c], ref, go }));
    for (const c of COLLS) for (const x of S[c]) add(c, x, c === 'parties' ? x.code + ' ' + x.name : c === 'accounts' ? x.code + ' ' + x.name : c === 'events' ? x.title : x.no, c === 'parties' ? () => location.hash = 'party-' + x.id : c === 'deals' ? () => location.hash = 'party-' + x.party : collOf(x.no) ? () => view(x.no) : null);
    add('meta', S.settings, '', () => location.hash = 'company'); if (S.backup) add('meta', S.backup, '', null);
    const users = [...new Set(all.map(e => e.by || ''))]; who(users, true); all.sort((a, b) => b.at - a.at);
    const rows = all.filter(e => (filter.who == null || filter.who === '' || (e.by || '-') === filter.who) && hit('log', e.ref, e.a, e.t, person(e.by)));
    const r = { title: 'سجل التعديلات', cols: [{ t: 'الوقت', w: 1.5 }, { t: 'المستخدم', w: 1.2 }, { t: 'النوع' }, { t: 'السجل', w: 1.8 }, { t: 'الإجراء', w: 1.5 }, { t: 'التفاصيل', w: 3 }], rows: rows.slice(0, 500).map(e => ({ go: e.go, c: [when(e.at), person(e.by), e.t, e.ref, e.a, (e.c || []).map(x => x.f + ': من ' + x.o + ' إلى ' + x.n).join('، ')] })) };
    return [head('سجل التعديلات', 'من أضاف أو عدّل أو ألغى، ومتى'), h('div', { class: 'tools' }, h('label', { style: 'flex:1 1 260px' }, 'بحث', h('input', { id: 'q-log', type: 'search', style: 'width:100%', placeholder: 'الرقم أو الاسم أو الإجراء', value: filter.log || '', oninput: e => { filter.log = e.target.value; soon(); } })), h('label', {}, 'المستخدم', h('select', { id: 'log-who', onchange: e => { filter.who = e.target.value; render(); } }, h('option', { value: '' }, 'الكل'), users.map(u => h('option', { value: u || '-', selected: filter.who === (u || '-') }, person(u)))))), h('section', { class: 'card' }, table(r), rows.length > 500 && h('p', {}, 'يُعرض أحدث 500 إجراء.')), exports_(r)];
  },
  learn() {
    const st = (t, ...li) => h('section', { class: 'card' }, h('h2', {}, t), h('ol', { class: 'steps' }, li.map(x => h('li', {}, x))));
    return [head('دليل الاستخدام', 'يُنصح بالبدء بالنسخة التدريبية، فهي لا تؤثر في البيانات الفعلية', mode === 'main' ? btn('فتح النسخة التدريبية', () => { setMode('train'); location.hash = 'company'; }, 1) : btn('العودة إلى الدفاتر الفعلية', () => setMode('main'), 1)),
      h('div', { class: 'two' },
        st('تسجيل عميل جديد', 'من صفحة "العملاء"، اضغط "عميل جديد" وأدخل بياناته. يُنشأ الرمز تلقائياً.', 'من ملف العميل، اضغط "إضافة وثيقة" وارفع السجل التجاري والاتفاقية.', 'أضف الاتفاقية بقيمتها ودفعاتها وتاريخ بداية العقد. تُضاف المواعيد تلقائياً.'),
        st('الفاتورة الضريبية', 'بعد توقيع الاتفاقية، غيّر حالتها إلى "موقّعة"، ثم اضغط "إنشاء فاتورة" بجانب الدفعة.', 'تحقق من المبلغ والضريبة ثم احفظ. تُرحَّل الفاتورة إلى الدفاتر مباشرة.', 'أصدر الفاتورة نفسها على نظام جوفوتارا.', 'سجّل رقم جوفوتارا على الفاتورة وأرفق نسختها الرسمية. بعد ذلك لا يمكن تعديلها، ويكون التصحيح بإشعار دائن.'),
        st('تسجيل دفعة من عميل', 'افتح الفاتورة واضغط "تسجيل دفعة".', 'اختر البنك أو الصندوق أو الشيكات.', 'نزّل سند القبض بصيغة PDF وأرسله إلى العميل.', 'عند تحصيل الشيك، افتح السند واضغط "تحصيل الشيك".'),
        st('كشف حساب', 'افتح ملف العميل.', 'حدد بداية الفترة ونهايتها.', 'نزّل الكشف بصيغة PDF أو Excel وأرسله.'),
        st('مصروف أو فاتورة مورد', 'من صفحة "المصاريف"، اضغط "مصروف جديد".', 'اختر النوع والوحدة وطريقة الدفع.', 'إذا لم يُدفع المبلغ بعد، اختر "آجل" وحدد المورد. عند الدفع، أنشئ سند صرف.'),
        st('إجراءات نهاية الشهر', 'طابق رصيد البنك في النظام مع كشف الحساب البنكي.', 'راجع أعمار الذمم وتابع المبالغ المتأخرة.', 'أرسل ميزان المراجعة وكشف الضريبة إلى المحاسب.', 'بعد اعتماد المحاسب، أقفل الشهر من الإعدادات ونزّل نسخة احتياطية.')),
      h('section', { class: 'card' }, h('div', { class: 'head', style: 'margin-bottom:8px' }, h('h2', { style: 'margin:0' }, 'للمحاسب: أسس عمل النظام والنقاط المطلوب اعتمادها'), btn('تنزيل PDF', async () => { const p = await PDF.begin(S.settings); p.title('ورقة تقييم النظام للمحاسب', nice(today())); p.table([{ t: 'آلية العمل', w: 3 }, { t: 'رأي المحاسب (موافق / تعديل)', w: 2 }], REVIEW.map(x => ({ c: [x, ''] }))); save('ورقة تقييم المحاسب.pdf', await p.blob()); })), h('ol', { class: 'steps' }, REVIEW.map(x => h('li', {}, x))))];
  },
};
const REVIEW = [
  'القيد المزدوج: تُنشئ كل فاتورة وسند ومصروف قيداً متوازناً تلقائياً، ولا يُحفظ القيد اليدوي ما لم يكن متوازناً.',
  'يُسجَّل الإيراد بتاريخ الفاتورة وليس بتاريخ الدفع، وتُسجَّل الدفعة الأولى (50%) إيراداً عند فوترتها. هل يجب تأجيلها حتى إصدار الشهادة؟',
  'تُحتسب ضريبة المبيعات على مجموع الفاتورة وتُقرَّب إلى أقرب فلس. النسبة الافتراضية 16%. هل الشركة مسجلة في ضريبة المبيعات؟',
  'تُخصم ضريبة المشتريات فقط عند وجود فاتورة ضريبية رسمية، وإلا تُضاف إلى قيمة المصروف.',
  'تُسجَّل الدفعة المستلمة قبل الفاتورة في حساب العميل، وتظهر في الميزانية ضمن "دفعات مقدمة من العملاء".',
  'يُسدِّد سند القبض الفاتورة المحددة أولاً، ثم يُوزَّع المتبقي على أقدم الفواتير.',
  'لا تُحذف السجلات. يزيل الإلغاء أثرها من الدفاتر مع الاحتفاظ بالسبب والتاريخ. بعد تسجيل رقم جوفوتارا يكون التصحيح بإشعار دائن فقط.',
  'تُحتسب أرباح السنوات السابقة تلقائياً في الميزانية دون قيد إقفال سنوي.',
  'يُسجَّل الإهلاك والرواتب والضمان الاجتماعي وضريبة الدخل وفروقات العملة بقيود يدوية، ولا يحتسبها النظام تلقائياً.',
  'شجرة الحسابات وأرقامها: ما الإضافات أو التعديلات المطلوبة؟',
  'النظام غير مرتبط مباشرة بنظام جوفوتارا. تصدر الفاتورة على النظام الوطني ثم يُسجَّل رقمها هنا.'];

async function backup(k) {
  if (stale || COLLS.some(c => !loaded[c])) return toast('يرجى الانتظار حتى يكتمل تحميل البيانات.');
  const n = 'نسخة احتياطية ' + today() + (mode === 'train' ? ' تدريبية' : '');
  if (k === 'j') { const o = { made: new Date().toISOString(), mode, settings: S.settings }; COLLS.forEach(c => o[c] = S[c]); if (await save(n + '.json', JSON.stringify(o, null, 1)) && canWrite) await put('meta', 'backup', { at: Date.now(), hist: (S.backup || {}).hist }, 'تنزيل ملف الاسترجاع').catch(() => {}); return; }
  /* The search boxes and report dates must not cut anything out of a backup. */
  const keep = { ...per }, kept = filter; per = { from: '', to: '9999-12-31' }; filter = {};
  const all = r => ({ ...r, sub: 'جميع الفترات حتى ' + nice(today()) }), t = (title, cols, rows) => ({ title, cols: cols.map(c => typeof c === 'string' ? { t: c, w: 1.6 } : c), rows: rows.map(c => ({ c })) }), m = x => ({ t: x, m: 1 });
  const parties = (type, title) => { const bal = L.partyBalances(ents, type === 'customer' ? '1201' : '2101'), g = type === 'customer' ? 1 : -1; return t(title, ['الرمز', 'الاسم', 'بالإنجليزية', 'الشخص المسؤول', 'المنصب', 'الهاتف المحمول', 'الهاتف', 'البريد الإلكتروني', 'المدينة', 'العنوان', 'الرقم الضريبي', 'الرقم الوطني', 'السجل التجاري', 'انتهاء السجل', 'القطاع', 'الموظف المسؤول', 'ملاحظات', 'الوثائق', m('الرصيد')], S.parties.filter(x => x.type === type).map(x => [x.code, x.name, x.nameEn, x.contact, x.position, x.mobile, x.phone, x.email, x.city, x.address, x.taxNo, x.natNo, x.regNo, nice(x.regExpiry), x.sector, x.owner, x.notes, (x.docs || []).map(d => d.kind + (d.url ? ' ' + d.url : d.name ? ' ' + d.name : '')).join(' | '), g * (bal[x.id] || 0)])); };
  const c = S.settings, reps = [parties('customer', 'العملاء'), parties('supplier', 'الموردون'),
    t('الاتفاقيات', ['الرقم', 'التاريخ', 'العميل', 'الخدمة', 'الوحدة', 'الحالة', 'بداية العقد', 'المدة (بالسنوات)', m('القيمة'), 'الضريبة %', m('مع الضريبة'), m('مراقبة أولى'), m('مراقبة ثانية'), 'ملاحظات'], S.deals.map(d => [d.no, nice(d.date), pname(d.party), d.standards, d.unit, STATUS[d.status], nice(d.start), d.years, d.net, String(d.taxRate), L.expenseTotals(d).total, d.s1 || 0, d.s2 || 0, d.notes])),
    t('دفعات الاتفاقيات', ['الاتفاقية', 'العميل', 'الدفعة', 'التاريخ', m('قبل الضريبة'), 'الفاتورة'], S.deals.flatMap(d => d.inst.map(i => [d.no, pname(d.party), i.label, nice(i.due), i.amount, i.inv]))),
    invRep(S.invoices),
    t('بنود الفواتير', ['الفاتورة', 'الوصف', 'الحساب', 'الوحدة', 'الكمية', m('السعر'), m('المجموع'), 'الضريبة %', 'سبب الإلغاء'], S.invoices.flatMap(v => v.lines.map(l => [v.no, l.desc, l.acc + ' ' + acc(l.acc).name, l.unit, String(l.qty), l.price, L.lineNet(l), String(v.taxRate), v.void]))),
    vouRep(S.vouchers), expRep(S.expenses), t('المواعيد', ['التاريخ', 'الساعة', 'الموعد', 'العميل', 'ملاحظات', 'تم'], S.events.map(e => [nice(e.date), e.time, e.title, pname(e.party), e.note, e.done ? 'تم' : ''])),
    all(journalRep()), all(REPORTS.trial[2]()), t('الإعدادات', ['البند', { t: 'القيمة', w: 4 }], [['الاسم', c.name], ['بالإنجليزية', c.nameEn], ['الرقم الضريبي', c.taxNo], ['السجل التجاري', c.regNo], ['العنوان', c.address], ['الهاتف', c.phone], ['البريد الإلكتروني', c.email], ['البنك', c.bank], ['الضريبة الافتراضية %', String(c.taxRate)], ['مهلة الدفع (بالأيام)', String(c.dueDays)], ['مقفل حتى', nice(c.lockDate)]])];
  per = keep; filter = kept;
  repXLSX(n, reps);
}
/* Puts back what a recovery file holds. Records that are not in the file stay as they are. */
function restore() {
  if (stale || COLLS.some(c => !loaded[c])) return toast('يرجى الانتظار حتى يكتمل تحميل البيانات.');
  let o = null; const idOf = (c, x) => c === 'accounts' ? x.code : ['parties', 'deals', 'events'].includes(c) ? x.id : x.no;
  form({ title: 'استرجاع البيانات من ملف', model: {}, ok: 'استرجاع', intro: 'اختر ملف الاسترجاع (json). تُعاد السجلات الموجودة في الملف إلى حالتها وقت حفظه، ولا تُحذف السجلات التي أُضيفت بعده.', fields: [{ k: 'v', label: 'للتأكيد، اكتب كلمة: استرجاع', req: 1, wide: 1 }], sum: () => o ? 'العملاء والموردون ' + o.parties.length + '، الاتفاقيات ' + o.deals.length + '، الفواتير ' + o.invoices.length + '، السندات ' + o.vouchers.length + '، المصاريف ' + o.expenses.length : '',
    async save(m) {
      if (!o) fail('يرجى اختيار ملف استرجاع صالح.'); if (m.v.trim() !== 'استرجاع') fail('يجب كتابة كلمة "استرجاع" للتأكيد.');
      const strip = x => { const { hist, ...r } = x; return JSON.stringify(Object.entries(r).sort()); }; let done = 0; const bad = [];
      for (const c of COLLS) for (const x of o[c]) {
        const id = idOf(c, x), cur = known(c, id); if (cur && strip(cur) === strip(x)) continue;
        const d = { ...x, hist: [...((cur ? cur.hist : x.hist) || []), { at: Date.now(), by: uid, a: 'استرجاع من نسخة احتياطية' }] };
        try { await col(c).doc(id).set(d); done++; $('#fsum').textContent = 'تم استرجاع ' + done; } catch (e) { bad.push(id); }
      }
      if (strip(o.settings) !== strip(S.settings)) try { await put('meta', 'settings', { ...o.settings, hist: S.settings.hist }, 'استرجاع من نسخة احتياطية'); } catch (e) { bad.push('الإعدادات'); }
      if (bad.length) fail('تم استرجاع ' + done + ' سجلاً، وتعذّر استرجاع: ' + bad.slice(0, 8).join('، ') + (bad.length > 8 ? '…' : ''));
      return 'تم استرجاع ' + done + ' سجلاً.';
    } });
  $('#dlg .body').append(h('div', { class: 'f', style: 'margin-top:14px' }, h('label', { for: 'f-file' }, 'ملف الاسترجاع'), h('input', { id: 'f-file', type: 'file', accept: '.json,application/json', onchange: async e => {
    o = null; const er = $('#ferr'); er.textContent = '';
    try { const x = JSON.parse(await e.target.files[0].text()); if (!x.settings || COLLS.some(c => !Array.isArray(x[c]) || x[c].some(r => !/^[\w.-]{1,80}$/.test(idOf(c, r) || '')))) throw 0; if (x.mode !== mode) { er.textContent = x.mode === 'train' ? 'هذا الملف من النسخة التدريبية.' : 'هذا الملف من الدفاتر الفعلية. انتقل إليها أولاً.'; return; } o = x; sums(); } catch (z) { er.textContent = 'الملف غير صالح.'; }
  } })));
}
async function sample() {
  if (S.parties.length) return toast('توجد بيانات في النسخة التدريبية. يجب حذفها أولاً.');
  toast('جارٍ إضافة البيانات التجريبية…');
  try {
    const y = today().slice(0, 4), c1 = await createParty({ type: 'customer', name: 'شركة المثال للأغذية', contact: 'سامر', mobile: '0790000000', city: 'عمان', regNo: '12345' }), c2 = await createParty({ type: 'customer', name: 'مصنع التجربة', city: 'الزرقاء' }), s1 = await createParty({ type: 'supplier', name: 'جهة منح (مثال)' });
    await create('journals', 'journal', { date: y + '-01-01', opening: true, desc: 'أرصدة افتتاحية', lines: [{ acc: '1102', party: '', d: 5e6, c: 0 }, { acc: '3101', party: '', d: 0, c: 5e6 }] });
    const id = newId(), i1 = await create('invoices', 'invoice', { party: c1, date: y + '-02-10', due: y + '-02-24', taxRate: 16, deal: id, inst: 0, lines: [{ desc: 'ISO 22000 - دفعة عند التوقيع', acc: '4101', unit: 'Cert', qty: 1, price: 1e6 }] });
    await put('deals', id, { id, no: 'T-AGR-001', party: c1, date: y + '-02-01', start: y + '-02-10', status: 'signed', unit: 'Cert', standards: 'ISO 22000', net: 2e6, taxRate: 16, years: '3', s1: 25e4, s2: 25e4, inst: [{ label: 'عند التوقيع', amount: 1e6, inv: i1 }, { label: 'عند إصدار الشهادة', amount: 1e6, due: today() }] }, 'إنشاء');
    await create('vouchers', 'receipt', { kind: 'receipt', party: c1, date: y + '-02-15', cash: '1102', amount: 1160000, inv: i1, note: 'الدفعة الأولى' });
    await create('invoices', 'invoice', { party: c2, date: y + '-03-01', due: y + '-03-15', taxRate: 16, lines: [{ desc: 'استشارة', acc: '4103', unit: 'Tech', qty: 1, price: 5e5 }] });
    await create('expenses', 'expense', { desc: 'رسوم إصدار شهادة', date: y + '-02-20', acc: '5101', unit: 'Cert', net: 4e5, taxRate: 0, paid: 'credit', party: s1 });
    await create('expenses', 'expense', { desc: 'إنترنت المكتب', date: y + '-02-25', acc: '6203', unit: 'عام', net: 25e3, taxRate: 16, claimTax: true, paid: '1102', party: '' });
    toast('تمت إضافة البيانات التجريبية.'); location.hash = 'home';
  } catch (e) { toast(why(e)); }
}
function wipe() { if (mode !== 'train') return; F_.ask('حذف بيانات النسخة التدريبية', 'للتأكيد، اكتب كلمة: حذف', 'حذف البيانات', async v => { if (v !== 'حذف' || mode !== 'train') fail('يجب كتابة كلمة "حذف" للتأكيد.'); for (const c of [...COLLS, 'counters']) for (const d of (await col(c).get()).docs) await col(c).doc(d.id).delete(); return 'تم حذف بيانات التدريب.'; }); }

/* ---------- frame ---------- */
const NAV = [['home', 'الرئيسية'], ['customers', 'العملاء'], ['deals', 'الاتفاقيات'], ['invoices', 'الفواتير الضريبية'], ['vouchers', 'القبض والصرف'], ['expenses', 'المصاريف'], ['suppliers', 'الموردون'], ['events', 'المواعيد'], 0, ['reports', 'التقارير'], ['journal', 'دفتر اليومية'], ['accounts', 'شجرة الحسابات'], ['log', 'سجل التعديلات'], 0, ['learn', 'دليل الاستخدام'], ['company', 'الإعدادات']];
let shown = '';
function render() {
  const [pg, ...r] = decodeURIComponent(location.hash.slice(1) || 'home').split('-'), arg = r.join('-'), name = Object.hasOwn(PAGES, pg) ? pg : 'home';
  const cur = { r: 'reports', ledger: 'accounts', party: (party(arg) || {}).type === 'supplier' ? 'suppliers' : 'customers' }[name] || name;
  $('#nav').replaceChildren(...NAV.map(n => n ? h('a', { href: '#' + n[0], 'aria-current': n[0] === cur && 'page' }, n[1]) : h('hr')), ...(window.claude && claude.signOut ? [h('hr'), h('div', { class: 'me' }, h('span', {}, claude.me()), h('button', { class: 's', onclick: claude.signOut }, 'تسجيل الخروج'))] : []));
  $('#train').replaceChildren(...(mode === 'train' ? [h('div', { class: 'train' }, h('span', {}, 'النسخة التدريبية: جميع البيانات هنا غير فعلية'), h('button', { class: 's', onclick: () => setMode('main') }, 'العودة إلى الدفاتر الفعلية'))] : []));
  const a = document.activeElement, id = a && a.closest('#main') && a.id, pos = id && a.type === 'search' ? a.selectionStart : null, wait = db && !stale && COLLS.some(c => !loaded[c]);
  if (!db && !PAGES.offline) { $('#main').replaceChildren(h('p', {}, 'جارٍ فتح النظام…')); return; }
  $('#main').replaceChildren(...[wait && h('p', {}, 'جارٍ تحميل البيانات…'), stale && h('div', { class: 'warn' }, h('p', {}, 'توجد مشكلة في الاتصال، وقد تكون الأرقام ناقصة أو غير محدّثة. تحقق من الإنترنت قبل الاعتماد عليها.')), !canWrite && h('div', { class: 'warn' }, h('p', {}, 'صلاحية حسابك للعرض فقط. اطلب صلاحية التعديل من مدير النظام.')), ...PAGES[name](arg)].flat(9).filter(Boolean));
  if (id) { const n = document.getElementById(id); if (n) { n.focus({ preventScroll: true }); if (pos != null) n.setSelectionRange(pos, pos); } }
  if (shown !== name + arg) { shown = name + arg; scrollTo(0, 0); $('#side').classList.remove('open'); $('#menu').setAttribute('aria-expanded', 'false'); }
}
addEventListener('hashchange', () => { if ($('#dlg').open) { F = null; $('#dlg').close(); } render(); });
$('#menu').addEventListener('click', () => $('#menu').setAttribute('aria-expanded', $('#side').classList.toggle('open')));
$('#dlg').addEventListener('cancel', e => { e.preventDefault(); if (!F) closeForm(); });

blank(); render();
(async () => {
  const use = n => window.claude && claude.use ? claude.use(n).catch(() => null) : Promise.resolve(null);
  const slow = setTimeout(() => { if (!db) $('#main').replaceChildren(h('div', { class: 'warn' }, h('p', {}, 'تعذّر فتح النظام. تحقق من الاتصال وتسجيل الدخول ثم حدّث الصفحة.'))); }, 15000);
  use('downloads').then(x => dl = x); use('assets').then(x => { assets = x; });
  user = await use('user'); if (user) { uid = (await user.id()) || ''; if ((await user.can('data.write')) === false) canWrite = false; }
  db = await use('db'); if (!db) return; clearTimeout(slow); subscribe(); render();
})();
}
