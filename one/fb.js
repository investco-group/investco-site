/* fb.js: sign-in, and the link between the accounting screens and the company's Firebase project.
   The settings below only name the project. What protects the data is firestore.rules. */
(() => {
  'use strict';
  const CONFIG = { apiKey: 'AIzaSyD4XtGPu4DxNtQaARJhW1IgqzDO4u4UIZE', authDomain: 'investco-finance.firebaseapp.com', projectId: 'investco-finance', storageBucket: 'investco-finance.firebasestorage.app', messagingSenderId: '975950006313', appId: '1:975950006313:web:15e698b983c3e10796b438' };
  const $ = id => document.getElementById(id);
  firebase.initializeApp(CONFIG);
  const auth = firebase.auth(), fs = firebase.firestore(); auth.languageCode = 'ar';
  const ERR = { 'auth/invalid-email': 'صيغة البريد الإلكتروني غير صحيحة.', 'auth/too-many-requests': 'محاولات كثيرة. انتظر قليلاً ثم حاول مرة أخرى.', 'auth/network-request-failed': 'لا يوجد اتصال بالإنترنت.', 'auth/user-disabled': 'هذا الحساب موقوف. راجع مدير النظام.' };
  const say = (t, ok) => { $('l-msg').textContent = t || ''; $('l-msg').className = ok ? 'okmsg' : 'err'; };
  const show = id => { $('login').hidden = !id; $('app').hidden = !!id; for (const f of ['l-form', 'n-form', 'x-form']) $(f).hidden = f !== id; };
  let started = false, me = '';

  $('l-form').addEventListener('submit', async e => {
    e.preventDefault(); say(''); $('l-go').disabled = true;
    try {
      await auth.setPersistence($('l-keep').checked ? 'local' : 'session');
      await auth.signInWithEmailAndPassword($('l-email').value.trim(), $('l-pass').value);
    } catch (x) { say(ERR[x.code] || 'البريد الإلكتروني أو كلمة المرور غير صحيحة.'); }
    $('l-pass').value = ''; $('l-go').disabled = false;
  });
  $('l-forgot').addEventListener('click', async () => {
    const m = $('l-email').value.trim(); if (!m) return say('أدخل البريد الإلكتروني أولاً.');
    try { await auth.sendPasswordResetEmail(m); } catch (x) { if (ERR[x.code]) return say(ERR[x.code]); }
    say('إذا كان البريد مسجلاً، ستصل رسالة لتعيين كلمة المرور. تحقق من البريد غير المرغوب فيه أيضاً.', true);
  });
  const out = () => auth.signOut().then(() => location.reload());
  for (const b of document.querySelectorAll('[data-out]')) b.addEventListener('click', out);

  auth.onAuthStateChanged(async u => {
    if (!u) { if (started) location.reload(); return show('l-form'); }
    try {
      const s = await fs.doc('members/' + u.uid).get({ source: 'server' });
      if (s.exists) { me = s.data().name; return start(u); }
      show('n-form');
      $('n-form').onsubmit = async e => {
        e.preventDefault(); const name = $('n-name').value.trim(); if (name.length < 2) return;
        try { await fs.doc('members/' + u.uid).set({ name, email: u.email }); me = name; start(u); } catch (x) { $('n-msg').textContent = 'لم يتم الحفظ. حاول مرة أخرى.'; }
      };
    } catch (x) {
      if (x.code === 'permission-denied') { $('x-text').textContent = 'تم تسجيل الدخول، لكن هذا الحساب غير مصرّح له باستخدام النظام.'; $('x-uid').textContent = u.uid; }
      else { $('x-text').textContent = 'تعذّر الاتصال بقاعدة البيانات. تحقق من الإنترنت ثم حدّث الصفحة.'; $('x-uid').textContent = ''; }
      show('x-form');
    }
  });

  function start(u) {
    if (started) return; started = true;
    const db = {
      doc: p => fs.doc(p), collection: p => fs.collection(p),
      /* The number and the record are saved together or not at all: no repeats and no gaps. */
      numbered: (counter, coll, make, min, build) => fs.runTransaction(async t => {
        const c = fs.doc(counter), s = await t.get(c); let n = Math.max((s.exists && s.data().n) || 0, min) + 1;
        while ((await t.get(fs.doc(coll + '/' + make(n)))).exists) n++;
        t.set(fs.doc(coll + '/' + make(n)), build(make(n))); t.set(c, { n }); return make(n);
      }),
    };
    const ns = {
      db, assets: null,
      user: { id: async () => u.uid, can: async () => true, profiles: async () => { const r = {}; (await fs.collection('members').get()).docs.forEach(d => r[d.id] = { name: d.data().name }); return r; } },
      downloads: { async save({ filename, data }) {
        const a = document.createElement('a'), url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data]));
        a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); return { status: 'saved' };
      } },
    };
    window.XLSX_URL = 'lib/xlsx.full.min.js';
    window.claude = { use: async n => ns[n] || null, me: () => me, signOut: out };
    show(''); const s = document.createElement('script'); s.src = 'app.js?v=3'; document.body.append(s);
  }
})();
