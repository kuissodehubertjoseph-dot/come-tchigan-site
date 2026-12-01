/* =========================================================
   CÔME TCHIGAN — DONNÉES PARTAGÉES (site + tableau de bord)
   Commandes, carte, réglages et notifications.
   - Mode réel : Firebase (si firebase-config.js est rempli)
   - Mode démo : stockage du navigateur (tests sur un seul appareil)
   ========================================================= */
(function () {
  const cfg = window.FIREBASE_CONFIG;
  const FB = !!(cfg && cfg.apiKey);
  const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  let db, auth, readyP;

  const loadScript = src => new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.onload = res; s.onerror = () => rej(new Error('Chargement impossible : ' + src));
    document.head.append(s);
  });

  function init() {
    if (readyP) return readyP;
    readyP = FB ? (async () => {
      await loadScript(SDK + 'firebase-app-compat.js');
      await Promise.all([loadScript(SDK + 'firebase-firestore-compat.js'), loadScript(SDK + 'firebase-auth-compat.js')]);
      if (!firebase.apps.length) firebase.initializeApp(cfg);
      db = firebase.firestore(); auth = firebase.auth();
    })() : Promise.resolve();
    readyP.catch(() => { readyP = null; });
    return readyP;
  }

  /* ---------- Mode démo : localStorage + synchro entre onglets ---------- */
  const LS_O = 'ct_demo_orders', LS_C = 'ct_demo_config', LS_S = 'ct_demo_staff';
  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const subs = new Set();
  const emit = () => subs.forEach(f => f());
  const write = (k, v) => { localStorage.setItem(k, JSON.stringify(v)); emit(); };
  addEventListener('storage', e => { if (e.key === LS_O || e.key === LS_C || e.key === LS_S) emit(); });
  const sub = f => { subs.add(f); f(); return () => subs.delete(f); };
  const randomId = () => {
    const a = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    return [...crypto.getRandomValues(new Uint8Array(20))].map(x => a[x % a.length]).join('');
  };

  /* ---------- Statuts d'une commande ---------- */
  const STATUS = {
    nouvelle:    { label: 'Nouvelle',       client: 'Envoyée',        icon: 'fa-paper-plane',     title: 'Commande envoyée',   text: 'En attente de validation par le restaurant…' },
    recue:       { label: 'Validée',        client: 'Validée',        icon: 'fa-circle-check',    title: 'Commande validée ✅', text: 'Le restaurant a validé votre commande. Elle sera bientôt préparée.' },
    preparation: { label: 'En préparation', client: 'En préparation', icon: 'fa-fire-burner',     title: 'En cuisine 🔥',       text: 'Votre commande est en préparation.' },
    prete:       { label: 'Prête',          client: 'Prête',          icon: 'fa-bell-concierge',  title: 'Commande prête 🎉',   text: 'Votre commande est prête !' },
    livraison:   { label: 'En route',       client: 'En route',       icon: 'fa-motorcycle',      title: 'En route 🛵',         text: 'Votre commande est en chemin.' },
    terminee:    { label: 'Terminée',       client: 'Terminée',       icon: 'fa-heart',           title: 'Bon appétit ! 🙏',    text: 'Merci pour votre commande, à bientôt !' },
    annulee:     { label: 'Annulée',        client: 'Annulée',        icon: 'fa-circle-xmark',    title: 'Commande annulée',   text: 'Votre commande a été annulée.' },
  };
  const isFinal = s => s === 'terminee' || s === 'annulee';
  // Une commande partie chez le client (en route ou remise) ne peut plus être annulée
  const canCancel = s => !['livraison', 'terminee', 'annulee'].includes(s);
  const lastMessage = o => (o.history || []).filter(h => h.message).pop() || null;

  /* ---------- Paiement et reçu ---------- */
  const PAY_METHODS = {
    especes: { label: 'Espèces', icon: 'fa-money-bill-wave' },
    momo:    { label: 'Mobile Money', icon: 'fa-mobile-screen-button' },
    carte:   { label: 'Carte bancaire', icon: 'fa-credit-card' },
  };
  const payLabel = m => (PAY_METHODS[m] || { label: m || '—' }).label;
  // N° de reçu : R-AAAAMMJJ-CODE (unique, car le code vient de l'identifiant de la commande)
  const receiptNo = (id, at) => {
    const d = new Date(at), p = n => String(n).padStart(2, '0');
    return `R-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${String(id).slice(0, 5).toUpperCase()}`;
  };

  /* ---------- Notifications, son, vibration ---------- */
  let swReg = null;
  if ('serviceWorker' in navigator && isSecureContext) {
    navigator.serviceWorker.register('sw.js').then(r => { swReg = r; }).catch(() => {});
  }
  const notifSupported = () => 'Notification' in window;
  async function askNotifications() {
    if (!notifSupported()) return 'unsupported';
    if (Notification.permission !== 'default') return Notification.permission;
    try { return await Notification.requestPermission(); } catch (e) { return 'denied'; }
  }
  async function notify(title, body, url, tag) {
    const touched = !navigator.userActivation || navigator.userActivation.hasBeenActive;
    if (navigator.vibrate && touched) try { navigator.vibrate([180, 80, 180]); } catch (e) {}
    if (!notifSupported() || Notification.permission !== 'granted') return false;
    const opts = { body, tag: tag || 'ct', renotify: true, data: { url: url || location.href } };
    try {
      const reg = swReg || (navigator.serviceWorker && await navigator.serviceWorker.getRegistration());
      if (reg) { await reg.showNotification(title, opts); return true; }
      new Notification(title, opts); return true;
    } catch (e) { return false; }
  }
  let actx;
  function beep(notes = [880, 1175, 1568]) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      const t0 = actx.currentTime + 0.02;
      notes.forEach((f, i) => {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = 'sine'; o.frequency.value = f; o.connect(g); g.connect(actx.destination);
        const t = t0 + i * 0.17;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
        o.start(t); o.stop(t + 0.18);
      });
    } catch (e) {}
  }

  /* ---------- Commandes du client (gardées sur son téléphone) ---------- */
  const MINE = 'ct_my_orders';
  const myOrders = () => read(MINE, []);
  function rememberOrder(id) {
    const l = myOrders().filter(x => x.id !== id);
    l.unshift({ id, at: Date.now(), status: 'nouvelle', mAt: 0, paid: false });
    localStorage.setItem(MINE, JSON.stringify(l.slice(0, 10)));
  }
  // Retourne ce qui a changé depuis la dernière visite (statut et/ou message), et le mémorise
  function seeChange(o) {
    const l = myOrders(), m = l.find(x => x.id === o.id);
    if (!m) return null;
    const msg = lastMessage(o), mAt = msg ? msg.at : 0;
    const paid = !!o.payment;
    const change = { status: m.status !== o.status, message: !!msg && m.mAt !== mAt, paid: paid && !m.paid };
    if (!change.status && !change.message && !change.paid) return null;
    m.status = o.status; m.mAt = mAt; m.paid = paid;
    localStorage.setItem(MINE, JSON.stringify(l));
    return change;
  }
  function notifyClient(o, change) {
    const st = STATUS[o.status] || STATUS.nouvelle, msg = lastMessage(o);
    const url = 'suivi.html?id=' + encodeURIComponent(o.id);
    if (change.paid) {
      notify('Paiement reçu 🧾', 'Merci ! Votre reçu ' + o.payment.receiptNo + ' est prêt à télécharger.', 'recu.html?id=' + encodeURIComponent(o.id), 'ct-pay-' + o.id);
      beep([784, 988, 1319]);
      return;
    }
    if (change.status) {
      notify(st.title, (msg && change.message ? msg.message : st.text) + ' · Commande ' + code(o.id), url, 'ct-' + o.id);
    } else if (change.message) {
      notify('Message de Côme Tchigan', msg.message, url, 'ct-' + o.id);
    }
    beep(o.status === 'prete' ? [784, 988, 1175, 1568] : [880, 1175]);
  }

  const code = id => '#' + String(id).slice(0, 5).toUpperCase();
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- Authentification (gérant + employés) ----------
     Rôles : « admin » (gérant, accès complet) et « staff » (employé :
     commandes uniquement). Les employés sont listés dans la collection
     « staff » (id = e-mail). La vraie protection vient de firestore.rules. */
  const authCbs = new Set();
  const normEmail = e => String(e || '').trim().toLowerCase();
  // Les employés se connectent avec leur numéro de téléphone. Firebase exige un
  // e-mail : on en fabrique un interne à partir du numéro (jamais utilisé pour écrire).
  const STAFF_DOMAIN = 'equipe.come-tchigan.local';
  function phoneDigits(p) {
    let d = String(p || '').replace(/\D/g, '');
    if (d.startsWith('00')) d = d.slice(2);
    if (d.startsWith('229')) return d;
    if (d.length === 8) return '22901' + d;   // ancien format à 8 chiffres
    if (d.length === 10) return '229' + d;    // 01 XX XX XX XX
    return d;
  }
  const staffLoginId = phone => phoneDigits(phone) + '@' + STAFF_DOMAIN;
  // Champ de connexion : un e-mail (gérant) ou un numéro de téléphone (employé)
  const loginId = v => (String(v || '').includes('@') ? normEmail(v) : (String(v || '').replace(/\D/g, '') ? staffLoginId(v) : ''));
  const demoUser = () => {
    try { const u = JSON.parse(sessionStorage.getItem('ct_demo_user')); if (u && u.email) return u; } catch (e) {}
    return null;
  };
  async function sha256(txt) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  const authError = (code, message) => { const e = new Error(message); e.code = code; return e; };
  // Rôle d'un compte Firebase : employé s'il a une fiche « staff », sinon gérant
  async function fbRole(u) {
    const d = await db.doc('staff/' + normEmail(u.email)).get();
    if (!d.exists) return { email: u.email, role: 'admin' };
    const s = d.data();
    return s.active === false ? null : { email: u.email, role: 'staff', name: s.name || '', phone: s.phone || '' };
  }

  window.Store = {
    mode: FB ? 'firebase' : 'demo',
    STATUS, isFinal, canCancel, lastMessage, code, esc, PAY_METHODS, payLabel, receiptNo,
    init, notify, beep, askNotifications, notifSupported,
    myOrders, rememberOrder, seeChange, notifyClient,

    /* Réglages + carte (document unique « site/config ») */
    async getConfig() {
      await init();
      if (FB) { const d = await db.doc('site/config').get(); return d.exists ? d.data() : {}; }
      return read(LS_C, {});
    },
    watchConfig(cb) {
      let un = () => {};
      init().then(() => {
        un = FB ? db.doc('site/config').onSnapshot(d => cb(d.exists ? d.data() : {}), e => console.warn(e))
                : sub(() => cb(read(LS_C, {})));
      });
      return () => un();
    },
    async saveConfig(patch) {
      await init();
      patch = { ...patch, updatedAt: Date.now() };
      if (FB) return db.doc('site/config').set(patch, { merge: true });
      write(LS_C, { ...read(LS_C, {}), ...patch });
    },

    /* Commandes */
    async createOrder(o) {
      await init();
      const now = Date.now();
      const order = { ...o, status: 'nouvelle', message: '', createdAt: now, updatedAt: now, history: [{ status: 'nouvelle', at: now }] };
      if (FB) { const ref = db.collection('orders').doc(); await ref.set(order); return ref.id; }
      const id = randomId(), all = read(LS_O, {});
      all[id] = order; write(LS_O, all);
      return id;
    },
    watchOrder(id, cb) {
      let un = () => {};
      init().then(() => {
        un = FB ? db.collection('orders').doc(id).onSnapshot(d => cb(d.exists ? { id, ...d.data() } : null), e => cb(null, e))
                : sub(() => { const o = read(LS_O, {})[id]; cb(o ? { id, ...o } : null); });
      }).catch(e => cb(null, e));
      return () => un();
    },
    watchOrders(cb, onErr) {
      let un = () => {};
      init().then(() => {
        un = FB ? db.collection('orders').orderBy('createdAt', 'desc').limit(300)
                    .onSnapshot(s => cb(s.docs.map(d => ({ id: d.id, ...d.data() }))), onErr)
                : sub(() => cb(Object.entries(read(LS_O, {})).map(([id, o]) => ({ id, ...o })).sort((a, b) => b.createdAt - a.createdAt)));
      }).catch(onErr);
      return () => un();
    },
    async updateOrder(id, { status, message }) {
      await init();
      if (status === 'annulee') {
        const cur = FB ? (await db.collection('orders').doc(id).get()).data() : read(LS_O, {})[id];
        if (cur && !canCancel(cur.status)) throw new Error('Commande déjà livrée : annulation impossible');
      }
      const now = Date.now(), entry = { at: now }, patch = { updatedAt: now };
      if (status) { entry.status = status; patch.status = status; }
      if (message) { entry.message = message; patch.message = message; }
      if (FB) {
        patch.history = firebase.firestore.FieldValue.arrayUnion(entry);
        return db.collection('orders').doc(id).update(patch);
      }
      const all = read(LS_O, {}), o = all[id];
      if (!o) return;
      Object.assign(o, patch); o.history = [...(o.history || []), entry];
      write(LS_O, all);
    },
    /* Paiement
       - le client signale qu'il a payé (ou qu'il paie en espèces) : payRequest
       - le gérant / l'employé valide : payment (=> le reçu devient téléchargeable) */
    async requestPayment(id, { method, ref }) {
      await init();
      const now = Date.now(), patch = { payRequest: { method, ref: String(ref || '').trim().slice(0, 40), at: now }, updatedAt: now };
      if (FB) return db.collection('orders').doc(id).update(patch);
      const all = read(LS_O, {}); if (all[id]) { Object.assign(all[id], patch); write(LS_O, all); }
    },
    async payOrder(id, { method, amount, ref, by }) {
      await init();
      const now = Date.now();
      const payment = { method, amount: Math.max(0, Math.round(Number(amount) || 0)), ref: String(ref || '').trim().slice(0, 40),
        by: String(by || '').slice(0, 80), at: now, receiptNo: receiptNo(id, now) };
      const patch = { payment, updatedAt: now };
      if (FB) { await db.collection('orders').doc(id).update(patch); return payment; }
      const all = read(LS_O, {}); if (all[id]) { Object.assign(all[id], patch); write(LS_O, all); }
      return payment;
    },
    async cancelPayment(id) {
      await init();
      const now = Date.now();
      if (FB) return db.collection('orders').doc(id).update({ payment: firebase.firestore.FieldValue.delete(), payRequest: firebase.firestore.FieldValue.delete(), updatedAt: now });
      const all = read(LS_O, {}); if (all[id]) { delete all[id].payment; delete all[id].payRequest; all[id].updatedAt = now; write(LS_O, all); }
    },
    // Toutes les commandes créées entre deux dates (pour le bilan du mois)
    async listOrders(from, to) {
      await init();
      if (FB) {
        const q = await db.collection('orders').where('createdAt', '>=', from).where('createdAt', '<', to).orderBy('createdAt').get();
        return q.docs.map(d => ({ id: d.id, ...d.data() }));
      }
      return Object.entries(read(LS_O, {})).map(([id, o]) => ({ id, ...o }))
        .filter(o => o.createdAt >= from && o.createdAt < to).sort((a, b) => a.createdAt - b.createdAt);
    },
    async getOrder(id) {
      await init();
      if (FB) { const d = await db.collection('orders').doc(id).get(); return d.exists ? { id, ...d.data() } : null; }
      const o = read(LS_O, {})[id]; return o ? { id, ...o } : null;
    },

    async deleteOrder(id) {
      await init();
      if (FB) return db.collection('orders').doc(id).delete();
      const all = read(LS_O, {}); delete all[id]; write(LS_O, all);
    },
    clearDemo() { localStorage.removeItem(LS_O); emit(); },

    /* Connexion (gérant ou employé) */
    onAuth(cb) {
      authCbs.add(cb);
      init().then(() => {
        if (FB) auth.onAuthStateChanged(async u => {
          if (!u) return cb(null);
          try {
            const me = await fbRole(u);
            if (me) cb(me); else { await auth.signOut(); }
          } catch (e) { console.warn(e); cb({ email: u.email, role: 'admin' }); }
        });
        else cb(demoUser());
      }).catch(() => cb(null));
    },
    async login(email, pass) {
      await init();
      email = loginId(email);
      if (FB) {
        const cred = await auth.signInWithEmailAndPassword(email, pass);
        const me = await fbRole(cred.user).catch(() => ({}));
        if (!me) { await auth.signOut(); throw authError('auth/staff-disabled', 'Compte désactivé'); }
        return;
      }
      let me;
      if (!email) {
        if (pass !== 'admin') throw authError('auth/wrong-password', 'Mot de passe incorrect');
        me = { email: 'gérant (démo)', role: 'admin' };
      } else {
        const s = read(LS_S, {})[email];
        if (!s || s.hash !== await sha256(email + '|' + pass)) throw authError('auth/wrong-password', 'Mot de passe incorrect');
        if (s.active === false) throw authError('auth/staff-disabled', 'Compte désactivé');
        me = { email, role: 'staff', name: s.name || '', phone: s.phone || '' };
      }
      sessionStorage.setItem('ct_demo_user', JSON.stringify(me));
      authCbs.forEach(f => f(me));
    },
    async logout() {
      if (FB) { await init(); return auth.signOut(); }
      sessionStorage.removeItem('ct_demo_user');
      authCbs.forEach(f => f(null));
    },

    /* Comptes des employés (gérés par le gérant uniquement) */
    watchStaff(cb) {
      let un = () => {};
      const list = obj => Object.values(obj).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      init().then(() => {
        un = FB ? db.collection('staff').onSnapshot(q => cb(q.docs.map(d => ({ email: d.id, ...d.data() })).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))), e => console.warn(e))
                : sub(() => cb(list(read(LS_S, {}))));
      });
      return () => un();
    },
    staffLoginId,
    async createStaff({ name, phone, pass }) {
      await init();
      const email = staffLoginId(phone);
      const doc = { email, phone: String(phone).trim(), name, role: 'staff', active: true, createdAt: Date.now() };
      if (FB) {
        // Une 2e instance Firebase crée le compte sans déconnecter le gérant
        const sec = firebase.apps.find(a => a.name === 'staff-creator') || firebase.initializeApp(cfg, 'staff-creator');
        let existed = false;
        try { await sec.auth().createUserWithEmailAndPassword(email, pass); }
        catch (e) { if (e.code === 'auth/email-already-in-use') existed = true; else throw e; }
        finally { await sec.auth().signOut().catch(() => {}); }
        await db.doc('staff/' + email).set(doc);
        return { existed };
      }
      const all = read(LS_S, {});
      if (all[email]) throw authError('auth/email-already-in-use', 'Ce numéro a déjà un compte');
      all[email] = { ...doc, hash: await sha256(email + '|' + pass) };
      write(LS_S, all);
      return { existed: false };
    },
    async setStaffActive(email, active) {
      await init();
      if (FB) return db.doc('staff/' + email).update({ active });
      const all = read(LS_S, {}); if (all[email]) { all[email].active = active; write(LS_S, all); }
    },
    async deleteStaff(email) {
      await init();
      if (FB) return db.doc('staff/' + email).delete();
      const all = read(LS_S, {}); delete all[email]; write(LS_S, all);
    },
  };
})();
