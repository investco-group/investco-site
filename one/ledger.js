/* ledger.js: the accounting rules. No page code here, so it can be tested alone.
   Every amount is a whole number of fils (1 JOD = 1000 fils), so sums never drift. */
(function (root) {
  'use strict';

  /* type: A asset, L liability, Q equity, I income, X direct cost, E expense */
  const CHART = [
    ['1101', 'الصندوق (نقد)', 'A', 'cash'],
    ['1102', 'البنك', 'A', 'cash'],
    ['1103', 'شيكات برسم التحصيل', 'A', 'cash'],
    ['1201', 'ذمم العملاء', 'A', 'party'],
    ['1301', 'ضريبة مبيعات مدفوعة على المشتريات', 'A'],
    ['1401', 'مصاريف مدفوعة مقدماً', 'A'],
    ['1501', 'أثاث وأجهزة', 'A'],
    ['1509', 'مجمع الإهلاك', 'A'],
    ['2101', 'ذمم الموردين', 'L', 'party'],
    ['2201', 'ضريبة مبيعات مستحقة', 'L'],
    ['2202', 'ضريبة دخل مستحقة', 'L'],
    ['2203', 'ضمان اجتماعي مستحق', 'L'],
    ['2401', 'قروض', 'L'],
    ['3101', 'رأس المال', 'Q'],
    ['3201', 'الحساب الجاري للشريك 1', 'Q'],
    ['3202', 'الحساب الجاري للشريك 2', 'Q'],
    ['3203', 'الحساب الجاري للشريك 3', 'Q'],
    ['3301', 'أرباح مدورة (أرصدة افتتاحية)', 'Q'],
    ['4101', 'إيراد شهادات', 'I'],
    ['4102', 'إيراد زيارات المراقبة', 'I'],
    ['4103', 'إيراد استشارات وتدريب', 'I'],
    ['4109', 'إيرادات أخرى', 'I'],
    ['4201', 'إشعارات دائنة ومردودات', 'I'],
    ['5101', 'رسوم جهة المنح', 'X'],
    ['5102', 'أتعاب المدققين', 'X'],
    ['5103', 'عمولات مبيعات', 'X'],
    ['6101', 'رواتب', 'E'],
    ['6102', 'ضمان اجتماعي (حصة الشركة)', 'E'],
    ['6201', 'إيجار', 'E'],
    ['6202', 'كهرباء ومياه', 'E'],
    ['6203', 'إنترنت واتصالات', 'E'],
    ['6301', 'تسويق وإعلان', 'E'],
    ['6401', 'مواصلات وسفر', 'E'],
    ['6501', 'قرطاسية وطباعة', 'E'],
    ['6502', 'برامج واشتراكات', 'E'],
    ['6503', 'رسوم حكومية وتراخيص', 'E'],
    ['6504', 'أتعاب محاسبة وقانون', 'E'],
    ['6505', 'عمولات بنكية', 'E'],
    ['6506', 'ضيافة', 'E'],
    ['6601', 'إهلاك', 'E'],
    ['6901', 'مصاريف أخرى', 'E'],
  ].map(([code, name, type, role]) => ({ code, name, type, role: role || '', builtin: true }));

  const TYPES = { A: 'أصول', L: 'التزامات', Q: 'حقوق ملكية', I: 'إيرادات', X: 'تكلفة مباشرة', E: 'مصاريف' };
  const UNITS = ['Cert', 'Tech', 'Mark', 'Safe', 'F&B', 'Trade', 'عام'];
  const debitSide = t => t === 'A' || t === 'X' || t === 'E';

  function toFils(v) {
    if (typeof v === 'number') return Math.round(v * 1000);
    let s = String(v == null ? '' : v).trim()
      .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
      .replace(/٫/g, '.').replace(/[٬,\s]/g, '');
    if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return NaN;
    return Math.round(parseFloat(s) * 1000);
  }
  function money(f) {
    f = Math.round(f || 0);
    const neg = f < 0, a = Math.abs(f), whole = Math.floor(a / 1000), r = a % 1000;
    let dec = String(r).padStart(3, '0');
    if (dec[2] === '0') dec = dec.slice(0, 2);
    const s = String(whole).replace(/\B(?=(\d{3})+$)/g, ',') + '.' + dec;
    return neg ? '(' + s + ')' : s;
  }

  const lineNet = l => Math.round((Number(l.qty) || 0) * (l.price || 0));
  function invoiceTotals(inv) {
    const net = (inv.lines || []).reduce((s, l) => s + lineNet(l), 0);
    const tax = Math.round(net * (Number(inv.taxRate) || 0) / 100);
    return { net, tax, total: net + tax };
  }
  function expenseTotals(x) {
    const net = x.net || 0, tax = Math.round(net * (Number(x.taxRate) || 0) / 100);
    return { net, tax, total: net + tax };
  }

  /* Turns every live document into one balanced entry. */
  function entries(data) {
    const out = [];
    const add = (doc, kind, title, lines) => {
      lines = lines.filter(l => (l.d || 0) || (l.c || 0))
        .map(l => ({ acc: l.acc, party: l.party || '', unit: l.unit || '', d: l.d || 0, c: l.c || 0, memo: l.memo || '' }));
      out.push({ no: doc.no, date: doc.date, kind, title, party: doc.party || '', lines });
    };
    for (const v of data.invoices || []) {
      if (v.void) continue;
      const t = invoiceTotals(v), credit = v.kind === 'credit';
      const by = {};
      for (const l of v.lines) {
        const k = (credit ? '4201' : l.acc) + '|' + (l.unit || '');
        by[k] = (by[k] || 0) + lineNet(l);
      }
      const inc = Object.entries(by).map(([k, n]) => {
        const [acc, unit] = k.split('|');
        return credit ? { acc, unit, d: n } : { acc, unit, c: n };
      });
      if (credit) add(v, 'credit', 'إشعار دائن على ' + (v.ref || ''), [...inc, { acc: '2201', d: t.tax }, { acc: '1201', party: v.party, c: t.total }]);
      else add(v, 'invoice', v.lines.map(l => l.desc).filter(Boolean).join('، ') || 'فاتورة', [{ acc: '1201', party: v.party, d: t.total }, ...inc, { acc: '2201', c: t.tax }]);
    }
    for (const v of data.vouchers || []) {
      if (v.void) continue;
      if (v.kind === 'receipt') add(v, 'receipt', v.note || 'سند قبض', [{ acc: v.cash, d: v.amount }, { acc: '1201', party: v.party, c: v.amount }]);
      else if (v.kind === 'payment') add(v, 'payment', v.note || 'سند صرف لمورد', [{ acc: '2101', party: v.party, d: v.amount }, { acc: v.cash, c: v.amount }]);
      else if (v.kind === 'transfer') add(v, 'transfer', v.note || 'تحويل', [{ acc: v.to, d: v.amount }, { acc: v.cash, c: v.amount }]);
    }
    for (const x of data.expenses || []) {
      if (x.void) continue;
      const t = expenseTotals(x), claim = x.claimTax && t.tax;
      const cost = claim ? t.net : t.total;
      add(x, 'expense', x.desc || 'مصروف', [
        { acc: x.acc, unit: x.unit, d: cost }, { acc: '1301', d: claim ? t.tax : 0 },
        x.paid === 'credit' ? { acc: '2101', party: x.party, c: t.total } : { acc: x.paid, c: t.total }]);
    }
    for (const j of data.journals || []) if (!j.void) add(j, j.opening ? 'opening' : 'journal', j.desc || 'قيد يومية', j.lines);
    const rank = { opening: 0, invoice: 1, expense: 1, journal: 2, credit: 3 }, rk = e => e.kind in rank ? rank[e.kind] : 4;
    return out.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : rk(a) !== rk(b) ? rk(a) - rk(b) : a.no < b.no ? -1 : a.no > b.no ? 1 : 0);
  }

  const inRange = (e, from, to) => (!from || e.date >= from) && (!to || e.date <= to);

  function balances(ents, from, to, unit) {
    const m = {};
    for (const e of ents) if (inRange(e, from, to)) for (const l of e.lines) {
      if (unit && (l.unit || 'عام') !== unit) continue;
      const b = m[l.acc] || (m[l.acc] = { d: 0, c: 0 });
      b.d += l.d; b.c += l.c;
    }
    return m;
  }
  /* Net per party on a control account, debit positive. */
  function partyBalances(ents, acc, to) {
    const m = {};
    for (const e of ents) if (inRange(e, '', to)) for (const l of e.lines)
      if (l.acc === acc) m[l.party] = (m[l.party] || 0) + l.d - l.c;
    return m;
  }

  function trial(ents, chart, from, to) {
    const b = balances(ents, from, to);
    const rows = chart.filter(a => b[a.code]).map(a => {
      const n = b[a.code].d - b[a.code].c;
      return { acc: a, d: n > 0 ? n : 0, c: n < 0 ? -n : 0 };
    }).filter(r => r.d || r.c);
    return { rows, d: rows.reduce((s, r) => s + r.d, 0), c: rows.reduce((s, r) => s + r.c, 0) };
  }

  function income(ents, chart, from, to, unit) {
    const b = balances(ents, from, to, unit);
    const pick = (t, sign) => chart.filter(a => a.type === t && b[a.code]).map(a => ({ acc: a, v: sign * (b[a.code].d - b[a.code].c) })).filter(r => r.v);
    const sum = r => r.reduce((s, x) => s + x.v, 0);
    const inc = pick('I', -1), direct = pick('X', 1), exp = pick('E', 1);
    const I = sum(inc), X = sum(direct), E = sum(exp);
    return { inc, direct, exp, I, X, E, gross: I - X, net: I - X - E };
  }

  function balanceSheet(ents, chart, to) {
    const b = balances(ents, '', to), yearStart = to.slice(0, 4) + '-01-01';
    const net = c => b[c] ? b[c].d - b[c].c : 0;
    const A = [], L = [], Q = [];
    const split = acc => {
      let deb = 0, cre = 0;
      for (const v of Object.values(partyBalances(ents, acc, to))) v > 0 ? deb += v : cre -= v;
      return [deb, cre];
    };
    for (const a of chart) {
      if (a.code === '1201') {
        const [d, c] = split('1201');
        if (d) A.push({ name: a.name, v: d });
        if (c) L.push({ name: 'دفعات مقدمة من العملاء', v: c });
      } else if (a.code === '2101') {
        const [d, c] = split('2101');
        if (c) L.push({ name: a.name, v: c });
        if (d) A.push({ name: 'دفعات مقدمة لموردين', v: d });
      } else if (net(a.code)) {
        if (a.type === 'A') A.push({ name: a.name, v: net(a.code) });
        if (a.type === 'L') L.push({ name: a.name, v: -net(a.code) });
        if (a.type === 'Q') Q.push({ name: a.name, v: -net(a.code) });
      }
    }
    const cur = income(ents, chart, yearStart, to).net, all = income(ents, chart, '', to).net;
    if (all - cur) Q.push({ name: 'أرباح سنوات سابقة', v: all - cur });
    Q.push({ name: 'ربح (خسارة) السنة حتى تاريخه', v: cur });
    const s = r => r.reduce((t, x) => t + x.v, 0);
    return { A, L, Q, tA: s(A), tL: s(L), tQ: s(Q), ok: s(A) === s(L) + s(Q) };
  }

  /* What is still open on each invoice: linked receipts and credit notes first,
     then the customer's other credits, oldest invoice first. */
  function openInvoices(data, ents) {
    const res = {}, byParty = {};
    for (const v of data.invoices || []) if (!v.void && v.kind !== 'credit') {
      const total = invoiceTotals(v).total;
      res[v.no] = { inv: v, total, open: total };
      (byParty[v.party] = byParty[v.party] || []).push(v);
    }
    const linked = {};
    const link = (no, amt) => { if (res[no]) linked[no] = (linked[no] || 0) + amt; };
    for (const r of data.vouchers || []) if (!r.void && r.kind === 'receipt' && r.inv) link(r.inv, r.amount);
    for (const v of data.invoices || []) if (!v.void && v.kind === 'credit' && v.ref) link(v.ref, invoiceTotals(v).total);
    const bal = partyBalances(ents, '1201');
    for (const [p, list] of Object.entries(byParty)) {
      list.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.no < b.no ? -1 : 1);
      for (const v of list) res[v.no].open = Math.max(0, res[v.no].total - (linked[v.no] || 0));
      let extra = list.reduce((s, v) => s + res[v.no].open, 0) - (bal[p] || 0);
      for (const v of list) { if (extra <= 0) break; const u = Math.min(extra, res[v.no].open); res[v.no].open -= u; extra -= u; }
    }
    return res;
  }

  function statement(ents, acc, party, from, to) {
    let open = 0; const rows = [];
    for (const e of ents) for (const l of e.lines) {
      if (l.acc !== acc || (party != null && l.party !== party)) continue;
      if (from && e.date < from) { open += l.d - l.c; continue; }
      if (to && e.date > to) continue;
      rows.push({ date: e.date, no: e.no, title: l.memo || e.title, kind: e.kind, d: l.d, c: l.c });
    }
    let run = open;
    for (const r of rows) r.bal = run += r.d - r.c;
    return { open, rows, close: run, d: rows.reduce((s, r) => s + r.d, 0), c: rows.reduce((s, r) => s + r.c, 0) };
  }

  function vat(data, from, to) {
    const rows = [];
    for (const v of data.invoices || []) if (!v.void && inRange(v, from, to)) {
      const t = invoiceTotals(v), s = v.kind === 'credit' ? -1 : 1;
      rows.push({ side: 'out', date: v.date, no: v.no, ext: v.jo || '', party: v.party, net: s * t.net, tax: s * t.tax });
    }
    for (const x of data.expenses || []) if (!x.void && x.claimTax && inRange(x, from, to)) {
      const t = expenseTotals(x);
      if (t.tax) rows.push({ side: 'in', date: x.date, no: x.no, ext: x.ext || '', party: x.party, net: t.net, tax: t.tax });
    }
    const s = side => rows.filter(r => r.side === side).reduce((t, r) => t + r.tax, 0);
    return { rows: rows.sort((a, b) => a.date < b.date ? -1 : 1), out: s('out'), in: s('in'), due: s('out') - s('in') };
  }

  root.Ledger = { CHART, TYPES, UNITS, debitSide, toFils, money, lineNet, invoiceTotals, expenseTotals, entries, balances, partyBalances, trial, income, balanceSheet, openInvoices, statement, vat };
  if (typeof module !== 'undefined') module.exports = root.Ledger;
})(typeof window !== 'undefined' ? window : globalThis);
