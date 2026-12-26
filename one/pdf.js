/* pdf.js: draws A4 pages on a canvas (so Arabic letters join correctly) and wraps them in a PDF. */
(function () {
  'use strict';
  const S = 2, W = 794, H = 1123, M = 46;           /* A4 at 96 dpi, drawn at double size */
  const G = '#0b3d2e', GOLD = '#a97f35', INK = '#1d2521', SOFT = '#5d6862', LINE = '#d9d5c8';
  const FA = '"IBM Plex Sans Arabic","Tajawal",sans-serif';
  let logo;
  const loadLogo = () => logo || (logo = new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = 'logo.jpg'; }));

  async function begin(co) {
    await Promise.all(['400 14px', '600 14px', '700 14px'].map(f => document.fonts.load(f + ' "IBM Plex Sans Arabic"', 'فاتورة 123').catch(() => 0)));
    const img = await loadLogo(), pages = [];
    let c, y;
    const font = (sz, w) => { c.font = (w || 400) + ' ' + sz + 'px ' + FA; };
    function text(s, x, yy, o) {
      o = o || {}; font(o.size || 13, o.w); c.fillStyle = o.color || INK;
      c.textAlign = o.al || 'right'; c.direction = o.ltr ? 'ltr' : 'rtl'; c.fillText(String(s == null ? '' : s), x, yy);
    }
    function wrap(s, w, sz, wt) {
      font(sz || 13, wt); const out = [];
      for (const para of String(s || '').split('\n')) {
        let line = '';
        for (const word of para.split(/\s+/)) {
          const t = line ? line + ' ' + word : word;
          if (line && c.measureText(t).width > w) { out.push(line); line = word; } else line = t;
        }
        out.push(line);
      }
      return out;
    }
    function page() {
      const cv = document.createElement('canvas'); cv.width = W * S; cv.height = H * S;
      c = cv.getContext('2d'); c.scale(S, S); c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); pages.push(cv);
      if (img) c.drawImage(img, W - M - 58, 34, 58, 58);
      const x = W - M - (img ? 72 : 0);
      text(co.name || '', x, 54, { size: 16, w: 700, color: G });
      text(co.nameEn || '', x, 72, { size: 10.5, color: SOFT });
      text([co.taxNo && 'الرقم الضريبي: ' + co.taxNo, co.regNo && 'السجل التجاري: ' + co.regNo].filter(Boolean).join('   '), x, 89, { size: 10.5, color: SOFT });
      [co.phone, co.email, co.address].filter(Boolean).forEach((s, i) => text(s, M, 54 + i * 17, { size: 10.5, color: SOFT, al: 'left', ltr: i < 2 }));
      c.fillStyle = G; c.fillRect(M, 106, W - 2 * M, 2); c.fillStyle = GOLD; c.fillRect(M, 110, W - 2 * M, 1);
      y = 144;
    }
    const need = n => { if (y + n > H - 70) { page(); return true; } return false; };
    page();
    const api = {
      title(t, sub) { text(t, W - M, y, { size: 20, w: 700, color: G }); y += 22; if (sub) { text(sub, W - M, y, { size: 12, color: SOFT }); y += 20; } y += 6; },
      pairs(right, left) {
        const col = (rows, x) => { let yy = y; for (const [k, v] of rows) { if (v == null || v === '') continue; text(k + ':', x, yy, { size: 11.5, color: SOFT }); const ls = wrap(v, 225, 12.5, 600); ls.forEach((l, i) => text(l, x - 98, yy + i * 17, { size: 12.5, w: 600 })); yy += 17 * ls.length + 4; } return yy; };
        y = Math.max(col(right, W - M), col(left || [], W / 2 - 10)) + 12;
      },
      /* cols: {t, w (share), m: money} ; rows: {c: [...], b: bold, h: heading} */
      table(cols, rows) {
        const tw = W - 2 * M, sum = cols.reduce((s, k) => s + (k.w || 1), 0), ws = cols.map(k => tw * (k.w || 1) / sum);
        const head = () => {
          c.fillStyle = G; c.fillRect(M, y - 4, tw, 26); let x = W - M;
          cols.forEach((k, i) => { text(k.t, k.m ? x - ws[i] + 8 : x - 8, y + 13, { size: 11.5, w: 600, color: '#fff', al: k.m ? 'left' : 'right' }); x -= ws[i]; }); y += 30;
        };
        need(70); head();
        for (const r of rows) {
          const cells = cols.map((k, i) => k.m ? [r.c[i] === '' || r.c[i] == null ? '' : typeof r.c[i] === 'number' ? Ledger.money(r.c[i]) : r.c[i]] : wrap(r.c[i], (r.h ? tw : ws[i]) - 14, 11.5, r.b || r.h ? 600 : 400));
          const hh = Math.max(...cells.map(z => z.length)) * 16 + 9;
          if (need(hh)) head();
          if (r.b) { c.fillStyle = '#f4f0e4'; c.fillRect(M, y - 4, tw, hh); }
          let x = W - M;
          cells.forEach((ls, i) => { ls.forEach((l, n) => text(l, cols[i].m ? x - ws[i] + 8 : x - 8, y + 11 + n * 16, { size: 11.5, w: r.b || r.h ? 600 : 400, color: r.h ? GOLD : INK, al: cols[i].m ? 'left' : 'right', ltr: !!cols[i].m })); x -= ws[i]; });
          y += hh; c.fillStyle = LINE; c.fillRect(M, y - 5, tw, .7);
        }
        y += 14;
      },
      totals(rows) {
        need(rows.length * 26 + 10);
        rows.forEach(([k, v, strong]) => {
          if (strong) { c.fillStyle = G; c.fillRect(M, y - 5, 300, 28); }
          text(k, M + 290, y + 13, { size: 12.5, w: 600, color: strong ? '#fff' : SOFT });
          text(v, M + 10, y + 13, { size: strong ? 14 : 12.5, w: 700, color: strong ? '#fff' : INK, al: 'left', ltr: true }); y += strong ? 32 : 24;
        }); y += 12;
      },
      note(s, o) { for (const l of wrap(s, W - 2 * M, 11.5, (o || {}).w)) { need(18); text(l, W - M, y + 6, { size: 11.5, color: (o || {}).color || SOFT, w: (o || {}).w }); y += 18; } y += 6; },
      stamp(s) { for (const cv of pages) { const k = cv.getContext('2d'); k.save(); k.translate(W / 2, H / 2); k.rotate(-.5); k.globalAlpha = .09; k.fillStyle = '#a4262c'; k.font = '700 74px ' + FA; k.textAlign = 'center'; k.direction = 'rtl'; k.fillText(s, 0, 0); k.restore(); } },
      async blob() {
        pages.forEach((cv, i) => { c = cv.getContext('2d'); c.fillStyle = LINE; c.fillRect(M, H - 46, W - 2 * M, .7); text('صفحة ' + (i + 1) + ' من ' + pages.length, W - M, H - 28, { size: 10, color: SOFT }); text(co.site || '', M, H - 28, { size: 10, color: SOFT, al: 'left', ltr: true }); });
        const js = await Promise.all(pages.map(cv => new Promise(r => cv.toBlob(r, 'image/jpeg', .92)).then(b => b.arrayBuffer())));
        const enc = new TextEncoder(), parts = [], off = []; let len = 0;
        const put = b => { if (typeof b === 'string') b = enc.encode(b); parts.push(b); len += b.byteLength; };
        const obj = (n, f) => { off[n] = len; put(n + ' 0 obj\n'); f(); put('\nendobj\n'); };
        put('%PDF-1.4\n');
        obj(1, () => put('<</Type/Catalog/Pages 2 0 R>>'));
        obj(2, () => put('<</Type/Pages/Count ' + js.length + '/Kids[' + js.map((_, i) => 3 + i * 3 + ' 0 R').join(' ') + ']>>'));
        js.forEach((b, i) => {
          const n = 3 + i * 3, st = 'q 595.28 0 0 841.89 0 0 cm /I Do Q';
          obj(n, () => put('<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources<</XObject<</I ' + (n + 1) + ' 0 R>>>>/Contents ' + (n + 2) + ' 0 R>>'));
          obj(n + 1, () => { put('<</Type/XObject/Subtype/Image/Width ' + W * S + '/Height ' + H * S + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + b.byteLength + '>>stream\n'); put(new Uint8Array(b)); put('\nendstream'); });
          obj(n + 2, () => put('<</Length ' + st.length + '>>stream\n' + st + '\nendstream'));
        });
        const x = len; put('xref\n0 ' + off.length + '\n0000000000 65535 f \n' + off.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer<</Size ' + off.length + '/Root 1 0 R>>\nstartxref\n' + x + '\n%%EOF');
        return new Blob(parts, { type: 'application/pdf' });
      },
    };
    return api;
  }
  window.PDF = { begin };
})();
