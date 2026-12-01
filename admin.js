/* =========================================================
   CÔME TCHIGAN — TABLEAU DE BORD DU GÉRANT
   Commandes en direct, carte, réglages.
   ========================================================= */
(function () {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const S = window.Store, esc = S.esc, ST = S.STATUS;
  const money = n => (Number(n) || 0).toLocaleString('fr-FR').replace(/ | /g, ' ') + ' F';
  const hhmm = t => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const ago = t => {
    const m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return 'à l’instant';
    if (m < 60) return `il y a ${m} min`;
    if (m < 24 * 60) return `il y a ${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
    return new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ' · ' + hhmm(t);
  };
  // Numéro béninois -> format WhatsApp (229 + 10 chiffres)
  const waNumber = p => {
    let d = String(p || '').replace(/\D/g, '');
    if (d.startsWith('00')) d = d.slice(2);
    if (d.startsWith('229')) return d;
    if (d.length === 8) return '22901' + d;
    if (d.length === 10) return '229' + d;
    return d;
  };

  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    $('span', t).textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  /* ---------- Thème ---------- */
  $('#themeToggle').addEventListener('click', () => {
    const dark = document.documentElement.getAttribute('data-theme') !== 'dark';
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  });

  // Le navigateur n'autorise le son qu'après un premier geste : on prépare l'audio au premier clic
  document.addEventListener('pointerdown', () => S.beep([]), { once: true });

  /* =========================================================
     CONNEXION
     ========================================================= */
  const demo = S.mode === 'demo';
  if (demo) $('#demoHint').hidden = false;
  let isAdmin = false; // gérant = accès complet ; employé = commandes uniquement
  let me = null;
  let started = false;
  S.onAuth(user => {
    if (user) startApp(user);
    else if (started) location.reload();
    else { $('#loginView').hidden = false; $('#appView').hidden = true; setTimeout(() => (demo ? $('#lgPass') : $('#lgEmail')).focus(), 50); }
  });

  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const err = $('#loginErr'), btn = $('#loginBtn'), html = btn.innerHTML;
    err.hidden = true;
    const email = $('#lgEmail').value.trim(), pass = $('#lgPass').value;
    if ((!demo && !email) || !pass) { err.textContent = 'Entrez votre téléphone (ou e-mail) et votre mot de passe.'; err.hidden = false; return; }
    btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Connexion…';
    try {
      await S.login(email, pass);
    } catch (ex) {
      const c = ex.code || '';
      err.textContent =
        /wrong-password|invalid-credential|user-not-found|invalid-email|invalid-login/.test(c) ? 'Identifiant ou mot de passe incorrect.' :
        /staff-disabled/.test(c) ? 'Ce compte a été désactivé par le gérant.' :
        /too-many-requests/.test(c) ? 'Trop d’essais. Patientez quelques minutes.' :
        /network/.test(c) ? 'Pas de connexion internet.' : 'Connexion impossible : ' + (ex.message || c);
      err.hidden = false;
      btn.disabled = false; btn.innerHTML = html;
    }
  });
  $('#logoutBtn').addEventListener('click', () => {
    if (menuDirty && !confirm('La carte a des modifications non enregistrées. Se déconnecter quand même ?')) return;
    S.logout();
  });

  /* =========================================================
     DÉMARRAGE
     ========================================================= */
  function startApp(user) {
    if (started) return;
    started = true;
    me = user;
    isAdmin = user.role !== 'staff';
    document.body.classList.toggle('is-staff', !isAdmin);
    $$('[data-admin-only]').forEach(el => { el.hidden = !isAdmin; });
    $('#roleLabel').textContent = isAdmin ? 'Espace gérant' : 'Espace équipe';
    $('#accountRole').textContent = isAdmin ? 'Gérant — accès complet' : 'Employé — commandes uniquement';
    $('#loginView').hidden = true;
    $('#appView').hidden = false;
    $('#demoBanner').hidden = !demo;
    $('#clearDemo').hidden = !demo || !isAdmin;
    $('#accountEmail').textContent = user.name ? `${user.name} · ${user.phone || user.email}` : user.email;
    $('#accountMode').textContent = demo ? 'Mode démo (stockage de ce navigateur)' : 'Firebase — en ligne, temps réel';
    const h = new Date().getHours();
    $('#hello').textContent = (h < 18 ? 'Bonjour' : 'Bonsoir') + ' 👋 Les commandes arrivent ici en direct.';
    if (!demo || !isAdmin) $('#hello').textContent += ' · ' + (user.name || user.email);
    openView((location.hash || '#orders').slice(1));
    refreshNotifUI();
    S.watchOrders(onOrders, onError);
    S.watchConfig(onConfig);
    if (isAdmin) S.watchStaff(renderStaff);
    const tick = () => {
      $('#clock').textContent = hhmm(Date.now());
      const d = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
      $('#today').textContent = d.charAt(0).toUpperCase() + d.slice(1);
    };
    tick(); setInterval(tick, 5000);
    setInterval(() => { if (!document.hidden) renderOrders(); }, 30000);
    setInterval(ringIfPending, 20000);
  }

  function onError(e) {
    console.warn(e);
    const b = $('#errBanner');
    b.hidden = false;
    $('#liveChip').classList.add('off');
    b.innerHTML = /permission/i.test(e && (e.code || e.message))
      ? '<i class="fas fa-lock"></i> Ce compte n’a pas accès aux commandes. Vérifiez l’e-mail du gérant dans les règles Firebase (GUIDE-ADMIN.md).'
      : '<i class="fas fa-wifi"></i> Connexion perdue. Les commandes reprendront dès le retour d’internet.';
  }

  /* ---------- Navigation ---------- */
  const titles = { orders: 'Commandes', report: 'Bilan du mois', menu: 'Carte & prix', team: 'Équipe', settings: 'Réglages' };
  const ADMIN_VIEWS = ['report', 'menu', 'team'];
  function openView(v) {
    if (!titles[v] || (!isAdmin && ADMIN_VIEWS.includes(v))) v = 'orders';
    $$('.adm-tab').forEach(t => t.classList.toggle('active', t.dataset.view === v));
    $$('.view').forEach(s => { s.hidden = s.id !== 'view-' + v; });
    $('#viewTitle').textContent = titles[v];
    history.replaceState(null, '', '#' + v);
    scrollTo({ top: 0 });
    if (v === 'report' && window.Bilan) window.Bilan.open();
  }
  $$('.adm-tab').forEach(t => t.addEventListener('click', () => openView(t.dataset.view)));

  /* =========================================================
     COMMANDES
     ========================================================= */
  let orders = [], known = null, knownPay = null, filter = 'live', query = '';
  const flashIds = new Set();
  const GROUPS = {
    live: ['nouvelle', 'recue', 'preparation', 'prete', 'livraison'],
    todo: ['nouvelle', 'recue', 'preparation'],
    ready: ['prete', 'livraison'],
    done: ['terminee'],
    cancel: ['annulee'],
    all: null,
  };

  function onOrders(list) {
    $('#errBanner').hidden = true;
    $('#liveChip').classList.remove('off');
    if (known) {
      const fresh = list.filter(o => !known.has(o.id));
      if (fresh.length) newOrders(fresh);
      const payNow = list.filter(o => o.payRequest && !o.payment && knownPay && !knownPay.has(o.id) && known.has(o.id));
      payNow.forEach(o => {
        flashIds.add(o.id);
        S.notify(`💰 Paiement à valider ${S.code(o.id)}`, `${o.table ? 'Table ' + o.table + ' · ' : ''}${o.name} · ${S.payLabel(o.payRequest.method)}${o.payRequest.ref ? ' · envoyé par ' + o.payRequest.ref : ''}`, 'admin.html#orders', 'adm-pay-' + o.id);
      });
      if (payNow.length) {
        if (soundOn()) S.beep([1319, 1047, 1319, 1568]);
        toast(`💰 ${payNow[0].name}${payNow[0].table ? ' (table ' + payNow[0].table + ')' : ''} : paiement à valider`);
      }
    }
    known = new Set(list.map(o => o.id));
    knownPay = new Set(list.filter(o => o.payRequest).map(o => o.id));
    orders = list;
    renderOrders();
  }

  function newOrders(fresh) {
    fresh.forEach(o => {
      flashIds.add(o.id);
      S.notify(`🛎️ Nouvelle commande ${S.code(o.id)}`, `${o.table ? 'Table ' + o.table + ' · ' : ''}${o.name} · ${money(o.total)} · ${o.mode}`, 'admin.html#orders', 'adm-' + o.id);
    });
    if (soundOn()) S.beep([988, 1319, 1568, 1319, 1568]);
    toast(fresh.length > 1 ? `${fresh.length} nouvelles commandes !` : `Nouvelle commande de ${fresh[0].name}${fresh[0].table ? ' (table ' + fresh[0].table + ')' : ''} !`);
    if (filter !== 'live' && filter !== 'all') setFilter('live');
  }

  // Sonnerie répétée tant qu'une commande attend d'être validée
  function ringIfPending() {
    if (soundOn() && orders.some(o => o.status === 'nouvelle')) S.beep([988, 1319, 1568]);
  }

  function setFilter(f) {
    filter = f;
    $$('.o-filter').forEach(b => b.classList.toggle('active', b.dataset.filter === f));
    renderOrders();
  }
  $$('.o-filter').forEach(b => b.addEventListener('click', () => setFilter(b.dataset.filter)));
  $('#orderSearch').addEventListener('input', e => { query = e.target.value.trim().toLowerCase(); renderOrders(); });

  function renderStats() {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const today = orders.filter(o => o.createdAt >= start.getTime());
    $('#stToday').textContent = today.length;
    $('#stRevenue').textContent = money(today.filter(o => o.status !== 'annulee').reduce((s, o) => s + (o.total || 0), 0));
    const inG = g => orders.filter(o => GROUPS[g].includes(o.status)).length;
    $('#stTodo').textContent = inG('todo');
    $('#stReady').textContent = inG('ready');
    Object.keys(GROUPS).forEach(g => { const el = $(`[data-count="${g}"]`); if (el) el.textContent = g === 'all' ? orders.length : inG(g); });
    $('#stTodo').closest('.stat').classList.toggle('hot', orders.some(o => o.status === 'nouvelle'));
    const n = orders.filter(o => o.status === 'nouvelle').length;
    $('#newBadge').hidden = !n;
    $('#newBadge').textContent = n;
    document.title = (n ? `(${n}) Nouvelle commande · ` : '') + 'Tableau de bord | Côme Tchigan';
  }

  const NEXT = {
    nouvelle: o => [['recue', 'Valider la commande', 'fa-circle-check', 'go']],
    recue: o => [['preparation', 'En préparation', 'fa-fire-burner', ''], ['prete', 'Commande prête', 'fa-bell-concierge', 'ready']],
    preparation: o => [['prete', 'Commande prête', 'fa-bell-concierge', 'ready']],
    prete: o => o.mode === 'Livraison' ? [['livraison', 'Partie en livraison', 'fa-motorcycle', 'go']] : [['terminee', 'Récupérée par le client', 'fa-check-double', 'go']],
    livraison: o => [['terminee', 'Livrée', 'fa-check-double', 'go']],
  };
  const QUICK = ['Prête dans 10 min', 'Prête dans 20 min', 'Prête dans 30 min', 'Nous allons vous appeler', 'Ce poisson n’est plus disponible, nous vous appelons', 'Merci, à bientôt !'];
  const modeIcon = m => m === 'Livraison' ? 'fa-motorcycle' : m === 'À emporter' ? 'fa-bag-shopping' : 'fa-chair';

  // Temps d'attente du client : vert < 10 min, orange < 20 min, rouge au-delà
  function timer(o) {
    const m = Math.max(0, Math.floor((Date.now() - o.createdAt) / 60000));
    const lvl = m < 10 ? 'ok' : m < 20 ? 'warn' : 'late';
    const txt = m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
    return `<span class="o-timer ${lvl}" title="Temps d’attente du client"><i class="fas fa-stopwatch"></i>${txt}</span>`;
  }
  const openMsg = new Set();

  function card(o) {
    const st = ST[o.status] || ST.nouvelle, final = S.isFinal(o.status);
    const last = S.lastMessage(o);
    const actions = (NEXT[o.status] || (() => []))(o);
    return `<article class="o-card st-${esc(o.status)}${flashIds.has(o.id) ? ' flash' : ''}" data-id="${esc(o.id)}">
      <header class="o-head">
        <div class="o-code"><strong>${S.code(o.id)}</strong><span title="${new Date(o.createdAt).toLocaleString('fr-FR')}">${hhmm(o.createdAt)} · ${ago(o.createdAt)}</span></div>
        ${final ? '' : timer(o)}
        <span class="o-status st-${esc(o.status)}"><i class="fas ${st.icon}"></i>${st.label}</span>
      </header>
      <div class="o-client">
        <div><strong>${esc(o.name)}</strong>${o.phone ? `<a class="o-phone" href="tel:${esc(o.phone)}">${esc(o.phone)}</a>` : ''}</div>
        ${o.phone ? `<div class="o-links">
          <a href="tel:${esc(o.phone)}" title="Appeler"><i class="fas fa-phone"></i></a>
          <a class="wa" href="https://wa.me/${waNumber(o.phone)}?text=${encodeURIComponent(`Bonjour ${o.name}, c'est Côme Tchigan à propos de votre commande ${S.code(o.id)}.`)}" target="_blank" rel="noopener" title="WhatsApp"><i class="fab fa-whatsapp"></i></a>
        </div>` : ''}
      </div>
      <div class="o-mode"><i class="fas ${modeIcon(o.mode)}"></i>${esc(o.mode)}${o.table ? ' · <b>Table ' + esc(o.table) + '</b>' : ''}${o.address ? ' · ' + esc(o.address) : ''}</div>
      <ul class="o-items">${(o.items || []).map(i => `<li><b>${Number(i.qty) || 0}×</b><span>${esc(i.name)}${i.sized ? ` <small>(taille ${money(i.price)})</small>` : ''}</span><span class="p">${money((i.qty || 0) * (i.price || 0))}</span></li>`).join('')}</ul>
      ${o.note ? `<p class="o-note"><i class="fas fa-comment"></i> ${esc(o.note)}</p>` : ''}
      <div class="o-total"><span>Total estimé</span><strong>${money(o.total)}</strong></div>
      ${last ? `<p class="o-sent"><i class="fas fa-check"></i> Message envoyé à ${hhmm(last.at)} : « ${esc(last.message)} »</p>` : ''}
      ${payBlock(o)}
      ${final ? '' : `
        <div class="o-actions">
          ${actions.map(([to, label, icon, cls]) => `<button class="o-btn ${cls}" data-to="${to}"><i class="fas ${icon}"></i>${label}</button>`).join('')}
          ${S.canCancel(o.status) ? `<button class="o-btn danger" data-to="annulee" title="Annuler la commande"><i class="fas fa-xmark"></i>${o.status === 'nouvelle' ? 'Refuser' : 'Annuler'}</button>` : ''}
        </div>
        <details class="o-msg"${openMsg.has(o.id) ? ' open' : ''}>
          <summary><i class="fas fa-comment-dots"></i> Message au client<i class="fas fa-chevron-down chev"></i></summary>
          <div class="o-quick">${QUICK.map(q => `<button type="button" class="o-chip">${esc(q)}</button>`).join('')}</div>
          <form class="o-msg-form"><input type="text" maxlength="300" placeholder="Écrire un message au client…" aria-label="Message au client"><button type="submit" title="Envoyer le message"><i class="fas fa-paper-plane"></i></button></form>
        </details>`}
      <footer class="o-foot">
        <select aria-label="Changer le statut">${Object.keys(ST).map(k => `<option value="${k}"${k === o.status ? ' selected' : ''}>${ST[k].label}</option>`).join('')}</select>
        ${isAdmin ? '<button class="o-del" title="Supprimer définitivement"><i class="fas fa-trash-can"></i></button>' : ''}
      </footer>
    </article>`;
  }

  // Paiement : payé (reçu) / signalé par le client / à encaisser
  function payBlock(o) {
    if (o.payment) {
      const p = o.payment;
      return `<div class="o-pay paid">
        <div><i class="fas fa-circle-check"></i><b>Payé</b> · ${money(p.amount)} · ${esc(S.payLabel(p.method))}${p.ref ? ' · envoyé par ' + esc(p.ref) : ''}<small>Reçu ${esc(p.receiptNo)} · ${hhmm(p.at)}${p.by ? ' · ' + esc(p.by) : ''}</small></div>
        <div class="o-pay-btns">
          <a class="o-btn" href="recu.html?id=${encodeURIComponent(o.id)}&print=1" target="_blank" rel="noopener"><i class="fas fa-print"></i>Imprimer le reçu</a>
          ${isAdmin ? '<button class="o-btn danger" data-unpay title="Annuler le paiement (erreur de saisie)"><i class="fas fa-rotate-left"></i></button>' : ''}
        </div>
      </div>`;
    }
    if (o.status === 'annulee') return '';
    if (o.payRequest) {
      const r = o.payRequest;
      return `<div class="o-pay ask">
        <div><i class="fas fa-sack-dollar"></i><b>Paiement à valider</b> · ${esc(S.payLabel(r.method))}${r.ref ? ' · envoyé par <b>' + esc(r.ref) + '</b>' : ''}<small>${r.method === 'especes' ? 'Le client attend qu’on vienne encaisser' : 'Vérifiez ce nom sur le message « Transfert reçu »'} · ${hhmm(r.at)}</small></div>
        <button class="o-btn go" data-pay><i class="fas fa-check"></i>Valider le paiement</button>
      </div>`;
    }
    if (o.status === 'nouvelle') return '';
    return `<div class="o-pay"><button class="o-btn" data-pay><i class="fas fa-cash-register"></i>Encaisser et faire le reçu</button></div>`;
  }

  // Fenêtre « Encaisser »
  const payDlg = $('#payDialog');
  let payId = null;
  function openPay(id) {
    const o = orders.find(x => x.id === id); if (!o) return;
    payId = id;
    const r = o.payRequest || {};
    $('#payTitle').textContent = `Encaisser ${S.code(id)} · ${o.name}${o.table ? ' · Table ' + o.table : ''}`;
    $('#payMethod').value = r.method || 'especes';
    $('#payRefIn').value = r.ref || '';
    $('#payEst').textContent = money(o.total);
    payDlg.showModal();
  }
  $('#payCancel').addEventListener('click', () => payDlg.close());
  $('#payForm').addEventListener('submit', async e => {
    e.preventDefault();
    const o = orders.find(x => x.id === payId); if (!o) return;
    const amount = Math.round(Number(o.total) || 0); // toujours le total de la commande, sans ajustement
    const btn = $('#payOk'), html = btn.innerHTML;
    btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
    try {
      const p = await S.payOrder(payId, { method: $('#payMethod').value, amount, ref: $('#payRefIn').value, by: (me && (me.name || me.email)) || '' });
      payDlg.close();
      toast(`Paiement validé · reçu ${p.receiptNo} envoyé au client`);
      if ($('#payPrint').checked) open(`recu.html?id=${encodeURIComponent(payId)}&print=1`, '_blank');
    } catch (err) {
      console.warn(err);
      toast(/permission/i.test(err && (err.code || err.message)) ? 'Refusé : mettez à jour les règles Firebase (GUIDE-ADMIN.md)' : 'Échec. Vérifiez la connexion.');
    } finally { btn.disabled = false; btn.innerHTML = html; }
  });

  function renderOrders() {
    renderStats();
    const list = $('#orderList');
    // garde ce qui est en cours de saisie
    const drafts = {}; let focusId = null;
    openMsg.clear();
    $$('.o-card', list).forEach(c => {
      const det = $('.o-msg', c);
      if (det && det.open) openMsg.add(c.dataset.id);
      const inp = $('.o-msg-form input', c);
      if (inp && inp.value) drafts[c.dataset.id] = inp.value;
      if (inp && document.activeElement === inp) focusId = c.dataset.id;
    });
    const g = GROUPS[filter];
    const shown = orders.filter(o => (!g || g.includes(o.status)) &&
      (!query || [o.name, o.phone, o.table ? 'table ' + o.table : '', S.code(o.id)].join(' ').toLowerCase().includes(query)));
    if (filter === 'live') {
      // Tableau en colonnes, les plus anciennes en haut (premier arrivé, premier servi)
      const COLS = [
        ['nouvelle', 'Nouvelles', ['nouvelle'], 'fa-bell', 'Aucune nouvelle commande'],
        ['cuisine', 'En cuisine', ['recue', 'preparation'], 'fa-fire-burner', 'Rien sur le feu'],
        ['pretes', 'Prêtes', ['prete', 'livraison'], 'fa-bell-concierge', 'Aucune commande prête'],
      ];
      list.className = 'o-list board';
      list.innerHTML = COLS.map(([k, title, sts, icon, empty]) => {
        const items = shown.filter(o => sts.includes(o.status)).sort((a, b) => a.createdAt - b.createdAt);
        return `<div class="col col-${k}">
          <header class="col-head"><span class="col-ic"><i class="fas ${icon}"></i></span><h3>${title}</h3><b>${items.length}</b></header>
          <div class="col-body">${items.length ? items.map(card).join('') : `<div class="col-empty"><i class="fas ${icon}"></i>${empty}</div>`}</div>
        </div>`;
      }).join('');
      $('#orderEmpty').hidden = true;
    } else {
      list.className = 'o-list grid';
      list.innerHTML = shown.map(card).join('');
      $('#orderEmpty').hidden = shown.length > 0;
    }
    Object.entries(drafts).forEach(([id, v]) => { const i = $(`.o-card[data-id="${id}"] .o-msg-form input`, list); if (i) i.value = v; });
    if (focusId) { const i = $(`.o-card[data-id="${focusId}"] .o-msg-form input`, list); if (i) i.focus(); }
    setTimeout(() => flashIds.clear(), 4000);
  }

  async function setStatus(id, status, btn) {
    const o = orders.find(x => x.id === id); if (!o) return;
    if (status === 'annulee' && !S.canCancel(o.status)) { toast('Commande déjà livrée : elle ne peut plus être annulée'); return; }
    if (status === 'annulee' && !confirm(`Annuler la commande ${S.code(id)} de ${o.name} ?\nLe client sera prévenu.`)) return;
    const input = $(`.o-card[data-id="${id}"] .o-msg-form input`);
    const message = input && input.value.trim();
    if (input) input.value = ''; // le message part avec ce changement de statut, une seule fois
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>'; }
    try {
      await S.updateOrder(id, { status, message: message || undefined });
      toast(`${S.code(id)} : ${ST[status].label}${message ? ' + message envoyé' : ''} — le client est prévenu`);
    } catch (e) {
      console.warn(e);
      toast('Échec de la mise à jour. Vérifiez la connexion.');
      renderOrders();
      const again = $(`.o-card[data-id="${id}"] .o-msg-form input`);
      if (again && message) again.value = message;
    }
  }

  $('#orderList').addEventListener('click', e => {
    const c = e.target.closest('.o-card'); if (!c) return;
    const id = c.dataset.id;
    const b = e.target.closest('[data-to]');
    if (b) return setStatus(id, b.dataset.to, b);
    if (e.target.closest('[data-pay]')) return openPay(id);
    if (e.target.closest('[data-unpay]') && isAdmin) {
      if (confirm(`Annuler le paiement de la commande ${S.code(id)} ?\nLe reçu ne sera plus disponible pour le client.`)) S.cancelPayment(id).then(() => toast('Paiement annulé'), () => toast('Échec'));
      return;
    }
    const chip = e.target.closest('.o-chip');
    if (chip) { const i = $('.o-msg-form input', c); i.value = chip.textContent; i.focus(); return; }
    if (e.target.closest('.o-del') && isAdmin) {
      if (confirm(`Supprimer définitivement la commande ${S.code(id)} ?\nCette action est irréversible.`)) S.deleteOrder(id).then(() => toast('Commande supprimée'));
    }
  });
  $('#orderList').addEventListener('submit', async e => {
    e.preventDefault();
    const c = e.target.closest('.o-card'), input = $('input', e.target), message = input.value.trim();
    if (!message) return;
    input.value = '';
    try { await S.updateOrder(c.dataset.id, { message }); toast('Message envoyé au client'); }
    catch (err) { input.value = message; toast('Échec de l’envoi du message'); }
  });
  $('#orderList').addEventListener('change', e => {
    if (!e.target.matches('.o-foot select')) return;
    setStatus(e.target.closest('.o-card').dataset.id, e.target.value);
  });

  /* =========================================================
     ALERTES (notifications + son)
     ========================================================= */
  const soundOn = () => localStorage.getItem('ct_admin_sound') !== 'off';
  function refreshNotifUI() {
    const p = S.notifSupported() ? Notification.permission : 'unsupported';
    const on = p === 'granted';
    $('#notifBtn').classList.toggle('on', on);
    $('#notifBtn').innerHTML = `<i class="fas ${on ? 'fa-bell' : 'fa-bell-slash'}"></i>`;
    $('#notifBtn').title = on ? 'Alertes du navigateur activées' : 'Activer les alertes du navigateur';
    $('#notifState').textContent = { granted: 'Activées ✅', denied: 'Bloquées : autorisez-les dans les réglages du navigateur', default: 'Pas encore activées', unsupported: 'Non disponibles sur ce navigateur' }[p];
    $('#notifBtn2').hidden = on || p === 'unsupported';
    $('#soundBtn').classList.toggle('on', soundOn());
    $('#soundBtn').innerHTML = `<i class="fas ${soundOn() ? 'fa-volume-high' : 'fa-volume-xmark'}"></i>`;
    $('#soundToggle').checked = soundOn();
  }
  async function enableNotif() {
    const r = await S.askNotifications();
    refreshNotifUI();
    if (r === 'granted') { S.notify('Alertes activées 🔔', 'Vous serez prévenu à chaque nouvelle commande.', 'admin.html', 'adm-test'); toast('Alertes activées'); }
    else if (r === 'denied') toast('Alertes bloquées : autorisez-les dans les réglages du navigateur');
  }
  $('#notifBtn').addEventListener('click', enableNotif);
  $('#notifBtn2').addEventListener('click', enableNotif);
  const setSound = on => { localStorage.setItem('ct_admin_sound', on ? 'on' : 'off'); refreshNotifUI(); if (on) S.beep([988, 1319]); };
  $('#soundBtn').addEventListener('click', () => setSound(!soundOn()));
  $('#soundToggle').addEventListener('change', e => setSound(e.target.checked));
  $('#testAlert').addEventListener('click', () => {
    S.beep([988, 1319, 1568, 1319, 1568]);
    S.notify('🛎️ Nouvelle commande #TEST', 'Ceci est un test d’alerte.', 'admin.html#orders', 'adm-test');
    toast('Alerte de test envoyée');
  });
  $('#clearDemo').addEventListener('click', () => {
    if (isAdmin && confirm('Effacer toutes les commandes de démo ?')) { S.clearDemo(); toast('Commandes de démo effacées'); }
  });

  /* =========================================================
     RÉGLAGES (commandes ouvertes / fermées)
     ========================================================= */
  let config = {};
  function onConfig(cfg) {
    config = cfg || {};
    const open = config.acceptOrders !== false;
    $('#acceptQuick').checked = open;
    $('#acceptLabel').textContent = open ? 'Commandes ouvertes' : 'Commandes fermées';
    if (document.activeElement !== $('#closedMessage')) $('#closedMessage').value = config.closedMessage || '';
    if (document.activeElement !== $('#momoNumber')) $('#momoNumber').value = config.momoNumber || '';
    if (document.activeElement !== $('#momoName')) $('#momoName').value = config.momoName || '';
    $('#acceptOrders').checked = open;
    if (!menuDirty) { draft = clone(Array.isArray(config.menu) && config.menu.length ? config.menu : window.DEFAULT_MENU); renderMenu(); }
  }
  async function saveAccept(open) {
    if (!isAdmin) return;
    try {
      await S.saveConfig({ acceptOrders: open });
      toast(open ? 'Commandes en ligne ouvertes' : 'Commandes en ligne fermées');
    } catch (e) { toast('Échec de l’enregistrement'); onConfig(config); }
  }
  $('#acceptQuick').addEventListener('change', e => saveAccept(e.target.checked));
  $('#savePay').addEventListener('click', async () => {
    if (!isAdmin) return;
    try {
      await S.saveConfig({ momoNumber: $('#momoNumber').value.trim().slice(0, 30), momoName: $('#momoName').value.trim().slice(0, 60) });
      toast('Paiement Mobile Money enregistré');
    } catch (e) { toast('Échec de l’enregistrement'); }
  });
  $('#saveSettings').addEventListener('click', async () => {
    if (!isAdmin) return;
    try {
      await S.saveConfig({ acceptOrders: $('#acceptOrders').checked, closedMessage: $('#closedMessage').value.trim() });
      toast('Réglages enregistrés');
    } catch (e) { toast('Échec de l’enregistrement'); }
  });

  /* =========================================================
     ÉQUIPE : comptes employés (gérant uniquement)
     ========================================================= */
  let staff = [];
  function renderStaff(list) {
    staff = list || [];
    $('#staffCount').textContent = staff.length;
    $('#staffEmpty').hidden = staff.length > 0;
    $('#staffList').innerHTML = staff.map(s => `
      <li class="team-item${s.active === false ? ' off' : ''}" data-email="${esc(s.email)}">
        <span class="team-av">${esc((s.name || '?').trim().charAt(0).toUpperCase())}</span>
        <span class="team-who"><b>${esc(s.name || '—')}</b><small><i class="fas fa-phone"></i> ${esc(s.phone || s.email)}</small></span>
        <span class="team-state">${s.active === false ? 'Désactivé' : 'Actif'}</span>
        <span class="team-acts">
          <button type="button" class="o-del" data-act="toggle" title="${s.active === false ? 'Réactiver' : 'Désactiver'} le compte"><i class="fas ${s.active === false ? 'fa-user-check' : 'fa-user-lock'}"></i></button>
          <button type="button" class="o-del" data-act="delete" title="Supprimer le compte"><i class="fas fa-trash-can"></i></button>
        </span>
      </li>`).join('');
  }
  const genPass = () => {
    const a = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    return [...crypto.getRandomValues(new Uint8Array(10))].map(x => a[x % a.length]).join('');
  };
  $('#stGen').addEventListener('click', () => { $('#stPass').value = genPass(); });
  $('#staffForm').addEventListener('submit', async e => {
    e.preventDefault();
    if (!isAdmin) return;
    const err = $('#staffErr'), btn = $('#staffBtn'), html = btn.innerHTML;
    const name = $('#stName').value.trim(), phone = $('#stPhone').value.trim(), pass = $('#stPass').value;
    const fail = m => { err.textContent = m; err.hidden = false; };
    err.hidden = true;
    if (!name) return fail('Indiquez le nom de l’employé.');
    if (!/^\+?[\d\s.-]{8,20}$/.test(phone)) return fail('Indiquez un numéro de téléphone valide.');
    if (pass.length < 6) return fail('Le mot de passe doit faire au moins 6 caractères.');
    if (staff.some(s => s.email === S.staffLoginId(phone))) return fail('Un compte existe déjà avec ce numéro.');
    btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Création…';
    try {
      const r = await S.createStaff({ name, phone, pass });
      $('#staffForm').reset();
      toast(r && r.existed ? `Compte réactivé pour ${name} (il garde son ancien mot de passe)` : `Compte créé pour ${name}`);
    } catch (ex) {
      const c = ex.code || '';
      fail(/email-already-in-use/.test(c) ? 'Un compte existe déjà avec ce numéro.' :
           /weak-password/.test(c) ? 'Mot de passe trop faible (6 caractères minimum).' :
           /invalid-email/.test(c) ? 'Numéro invalide.' :
           /permission/i.test(c + ex.message) ? 'Seul le gérant peut créer des comptes.' : 'Création impossible : ' + (ex.message || c));
    } finally { btn.disabled = false; btn.innerHTML = html; }
  });
  $('#staffList').addEventListener('click', async e => {
    const b = e.target.closest('[data-act]'); if (!b || !isAdmin) return;
    const email = b.closest('.team-item').dataset.email, s = staff.find(x => x.email === email); if (!s) return;
    try {
      if (b.dataset.act === 'toggle') {
        const on = s.active === false;
        await S.setStaffActive(email, on);
        toast(on ? `Compte de ${s.name} réactivé` : `Compte de ${s.name} désactivé`);
      } else if (confirm(`Supprimer le compte de ${s.name} (${s.phone || email}) ?\nCette personne ne pourra plus se connecter.`)) {
        await S.deleteStaff(email);
        toast('Compte supprimé');
      }
    } catch (ex) { console.warn(ex); toast('Action impossible. Vérifiez la connexion.'); }
  });

  /* =========================================================
     CARTE & PRIX
     ========================================================= */
  const clone = x => JSON.parse(JSON.stringify(x || []));
  let draft = [], menuDirty = false;
  const priceText = it => it.options ? it.options.join(', ') : (it.price != null ? String(it.price) : '');
  const parsePrices = s => String(s).split(/[,;\/]+/).map(x => parseInt(x.replace(/\D/g, ''), 10)).filter(n => n > 0);
  const slug = s => (s || 'plat').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24) + '_' + Math.random().toString(36).slice(2, 6);

  function setDirty(v) {
    menuDirty = v;
    $('#saveBar').hidden = !v;
    $('#menuDirtyDot').hidden = !v;
  }
  addEventListener('beforeunload', e => { if (menuDirty) { e.preventDefault(); e.returnValue = ''; } });

  function renderMenu() {
    $('#menuEditor').innerHTML = draft.map((cat, ci) => `
      <section class="me-cat" data-ci="${ci}">
        <header class="me-cat-head">
          <span class="me-ic"><i class="fas ${esc(cat.icon || 'fa-utensils')}"></i></span>
          <input class="me-cat-title" type="text" value="${esc(cat.title)}" aria-label="Nom de la catégorie" maxlength="50">
          <span class="me-count">${cat.items.length} plat${cat.items.length > 1 ? 's' : ''}</span>
          <div class="me-tools">
            <button data-act="cat-up" title="Monter"${ci === 0 ? ' disabled' : ''}><i class="fas fa-arrow-up"></i></button>
            <button data-act="cat-down" title="Descendre"${ci === draft.length - 1 ? ' disabled' : ''}><i class="fas fa-arrow-down"></i></button>
            <button data-act="cat-del" class="danger" title="Supprimer la catégorie"><i class="fas fa-trash-can"></i></button>
          </div>
        </header>
        ${cat.items.map((it, ii) => `
          <div class="me-item${it.available === false ? ' off' : ''}" data-ii="${ii}">
            <label class="switch" title="${it.available === false ? 'Épuisé' : 'Disponible'}"><input type="checkbox" data-f="available"${it.available === false ? '' : ' checked'}><span></span></label>
            <input type="text" class="me-name" data-f="name" value="${esc(it.name)}" placeholder="Nom du plat" maxlength="60">
            <input type="text" class="me-desc" data-f="desc" value="${esc(it.desc || '')}" placeholder="Description (facultatif)" maxlength="120">
            <input type="text" class="me-price" data-f="price" value="${esc(priceText(it))}" placeholder="Prix (ex. 2000)" inputmode="numeric">
            <div class="me-tools">
              <button data-act="up" title="Monter"${ii === 0 ? ' disabled' : ''}><i class="fas fa-arrow-up"></i></button>
              <button data-act="down" title="Descendre"${ii === cat.items.length - 1 ? ' disabled' : ''}><i class="fas fa-arrow-down"></i></button>
              <button data-act="del" class="danger" title="Supprimer le plat"><i class="fas fa-trash-can"></i></button>
            </div>
          </div>`).join('')}
        <button class="me-add" data-act="add"><i class="fas fa-plus"></i> Ajouter un plat</button>
      </section>`).join('');
  }

  const editor = $('#menuEditor');
  editor.addEventListener('input', e => {
    const catEl = e.target.closest('.me-cat'); if (!catEl) return;
    const cat = draft[catEl.dataset.ci];
    if (e.target.classList.contains('me-cat-title')) { cat.title = e.target.value; setDirty(true); return; }
    const row = e.target.closest('.me-item'); if (!row) return;
    const it = cat.items[row.dataset.ii], f = e.target.dataset.f;
    if (f === 'name') it.name = e.target.value;
    if (f === 'desc') { if (e.target.value.trim()) it.desc = e.target.value; else delete it.desc; }
    if (f === 'price') {
      const p = parsePrices(e.target.value);
      e.target.classList.toggle('bad', !p.length);
      if (p.length > 1) { it.options = p; delete it.price; }
      else if (p.length === 1) { it.price = p[0]; delete it.options; }
    }
    if (f === 'available') {
      if (e.target.checked) delete it.available; else it.available = false;
      row.classList.toggle('off', !e.target.checked);
    }
    setDirty(true);
  });
  editor.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const ci = +b.closest('.me-cat').dataset.ci, cat = draft[ci];
    const row = b.closest('.me-item'), ii = row ? +row.dataset.ii : -1;
    const swap = (arr, i, j) => { [arr[i], arr[j]] = [arr[j], arr[i]]; };
    switch (b.dataset.act) {
      case 'up': swap(cat.items, ii, ii - 1); break;
      case 'down': swap(cat.items, ii, ii + 1); break;
      case 'del':
        if (!confirm(`Supprimer « ${cat.items[ii].name || 'ce plat'} » de la carte ?`)) return;
        cat.items.splice(ii, 1); break;
      case 'add': cat.items.push({ id: slug('plat'), name: '', price: 0 }); break;
      case 'cat-up': swap(draft, ci, ci - 1); break;
      case 'cat-down': swap(draft, ci, ci + 1); break;
      case 'cat-del':
        if (!confirm(`Supprimer la catégorie « ${cat.title} » et ses ${cat.items.length} plat(s) ?`)) return;
        draft.splice(ci, 1); break;
      default: return;
    }
    setDirty(true);
    renderMenu();
    if (b.dataset.act === 'add') { const rows = $$(`.me-cat[data-ci="${ci}"] .me-item`); $('.me-name', rows[rows.length - 1]).focus(); }
  });
  $('#addCat').addEventListener('click', () => {
    draft.push({ id: slug('categorie'), title: 'Nouvelle catégorie', icon: 'fa-utensils', items: [] });
    setDirty(true); renderMenu();
    const t = $$('.me-cat-title'); t[t.length - 1].select();
  });
  $('#resetMenu').addEventListener('click', () => {
    if (!confirm('Remplacer la carte actuelle par la carte d’origine ? (il faudra ensuite enregistrer)')) return;
    draft = clone(window.DEFAULT_MENU); setDirty(true); renderMenu();
  });
  $('#cancelMenu').addEventListener('click', () => {
    setDirty(false);
    draft = clone(Array.isArray(config.menu) && config.menu.length ? config.menu : window.DEFAULT_MENU);
    renderMenu(); toast('Modifications annulées');
  });
  $('#saveMenu').addEventListener('click', async () => {
    if (!isAdmin) return;
    // Vérifications
    for (const cat of draft) {
      if (!cat.title.trim()) { toast('Une catégorie n’a pas de nom'); return; }
      for (const it of cat.items) {
        if (!it.name.trim()) { toast(`Un plat de « ${cat.title} » n’a pas de nom`); return; }
        if (!(it.options && it.options.length) && !(it.price > 0)) { toast(`Indiquez le prix de « ${it.name} »`); return; }
      }
    }
    const clean = draft.map(c => ({
      id: c.id, title: c.title.trim(), icon: c.icon || 'fa-utensils',
      items: c.items.map(it => {
        const o = { id: it.id || slug(it.name), name: it.name.trim() };
        if (it.options && it.options.length > 1) o.options = it.options; else o.price = it.price || (it.options && it.options[0]);
        if (it.desc && it.desc.trim()) o.desc = it.desc.trim();
        if (it.available === false) o.available = false;
        return o;
      }),
    }));
    const btn = $('#saveMenu'), html = btn.innerHTML;
    btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Enregistrement…';
    try {
      await S.saveConfig({ menu: clean });
      setDirty(false);
      toast('Carte enregistrée : le site est à jour');
    } catch (e) { console.warn(e); toast('Échec de l’enregistrement. Vérifiez la connexion.'); }
    btn.disabled = false; btn.innerHTML = html;
  });
})();
