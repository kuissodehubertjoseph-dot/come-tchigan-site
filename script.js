/* =========================================================
   CONFIGURATION — numéro WhatsApp et horaires
   (la carte et les prix se gèrent depuis admin.html)
   ========================================================= */
const WHATSAPP_NUMBER = '2290196317685'; // indicatif 229 + numéro à 10 chiffres (avec 01) — sert au bouton WhatsApp

// La carte par défaut est dans menu-data.js ; le gérant la modifie depuis le tableau de bord (admin.html)
let MENU = window.DEFAULT_MENU || [];
let SITE = {}; // réglages du tableau de bord (commandes ouvertes ou non…)
try { const c = JSON.parse(localStorage.getItem('ct_menu_cache')); if (Array.isArray(c) && c.length) MENU = c; } catch (e) {}

/* Horaires (heure du Bénin) : [ouverture, fermeture] en heures ; 24 = minuit, 26 = 2h le lendemain */
const HOURS = { 0: [10, 24], 1: null, 2: [11, 24], 3: [11, 24], 4: [11, 24], 5: [11, 24], 6: [10, 26] };

/* =========================================================
   OUTILS
   ========================================================= */
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const fcfa = n => n.toLocaleString('fr-FR').replace(/ | /g, ' ') + ' FCFA';
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  $('span', t).textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}
function bump(el) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }

/* =========================================================
   THÈME CLAIR / SOMBRE
   ========================================================= */
$('#themeToggle').addEventListener('click', () => {
  const dark = document.documentElement.getAttribute('data-theme') !== 'dark';
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  localStorage.setItem('theme', dark ? 'dark' : 'light');
});

/* =========================================================
   HEADER, MENU MOBILE, PAGE ACTIVE, PROGRESSION, RETOUR EN HAUT
   ========================================================= */
const header = $('#header');
$('#burger').addEventListener('click', () => {
  const open = header.classList.toggle('menu-open');
  $('#burger').setAttribute('aria-expanded', open);
});

// Souligne la page en cours dans le menu
$$('#navLinks a, #bottomNav a').forEach(a => a.classList.toggle('active', a.dataset.page === document.body.dataset.page));

// Anciens liens du site « une page » (ex. …/#commander) : on redirige vers la bonne page
(function oldAnchors() {
  const map = { '#commander': 'menu.html', '#cadre': 'cadre.html', '#galerie-cadre': 'cadre.html', '#contact': 'contact.html' };
  if (document.body.dataset.page === 'accueil' && map[location.hash]) location.replace(map[location.hash]);
})();

function onScroll() {
  const y = window.scrollY;
  header.classList.toggle('scrolled', y > 40);
  const h = document.documentElement.scrollHeight - innerHeight;
  $('#progress').style.width = (h > 0 ? (y / h) * 100 : 0) + '%';
  $('#toTop').classList.toggle('show', y > 800);
}
addEventListener('scroll', onScroll, { passive: true });
onScroll();
$('#toTop').addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));

/* =========================================================
   ANIMATIONS : TITRE MOT PAR MOT + RÉVÉLATION AU SCROLL
   ========================================================= */
(function splitTitle() {
  const h1 = $('#heroTitle');
  if (!h1) return;
  let i = 0;
  const wrap = node => {
    if (node.nodeType === 3) {
      const frag = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach(part => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.append(' '); return; }
        const w = document.createElement('span'); w.className = 'word';
        const s = document.createElement('span'); s.textContent = part;
        s.style.animationDelay = (0.25 + i++ * 0.09) + 's';
        w.append(s); frag.append(w);
      });
      node.replaceWith(frag);
    } else { [...node.childNodes].forEach(wrap); }
  };
  [...h1.childNodes].forEach(wrap);
  h1.querySelector('em').insertAdjacentHTML('beforeend',
    '<svg class="squiggle" viewBox="0 0 300 20" preserveAspectRatio="none" aria-hidden="true"><path d="M4 14 C 60 4, 110 4, 150 11 S 240 18, 296 6"/></svg>');
})();

const revealObserver = new IntersectionObserver(entries => {
  entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); revealObserver.unobserve(e.target); } });
}, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
$$('.reveal').forEach(el => revealObserver.observe(el));

// Léger effet de parallaxe sur le panneau photo de l'accueil
if ($('.hero-panel') && !reduceMotion && matchMedia('(pointer: fine)').matches) {
  const img = $('.hero-panel img');
  $('.hero').addEventListener('mousemove', e => {
    const x = (e.clientX / innerWidth - 0.5) * -18;
    const y = (e.clientY / innerHeight - 0.5) * -18;
    img.style.translate = `${x}px ${y}px`;
  });
}

/* =========================================================
   GALERIE + LIGHTBOX (page Le Cadre)
   ========================================================= */
(function gallery() {
  const lb = $('#lightbox');
  if (!lb) return;
  const gItems = $$('.g-item');
  let lbIndex = 0;
  function showLb(i) {
    lbIndex = (i + gItems.length) % gItems.length;
    const img = $('img', gItems[lbIndex]);
    $('img', lb).src = img.src; $('img', lb).alt = img.alt;
    $('p', lb).textContent = img.alt;
  }
  gItems.forEach((g, i) => g.addEventListener('click', () => { showLb(i); lb.classList.add('open'); }));
  $('.lb-close', lb).addEventListener('click', () => lb.classList.remove('open'));
  $('.lb-prev', lb).addEventListener('click', e => { e.stopPropagation(); showLb(lbIndex - 1); });
  $('.lb-next', lb).addEventListener('click', e => { e.stopPropagation(); showLb(lbIndex + 1); });
  lb.addEventListener('click', e => { if (e.target === lb) lb.classList.remove('open'); });
  addEventListener('keydown', e => {
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape') lb.classList.remove('open');
    if (e.key === 'ArrowLeft') showLb(lbIndex - 1);
    if (e.key === 'ArrowRight') showLb(lbIndex + 1);
  });
})();

/* =========================================================
   HORAIRES : AUJOURD'HUI + OUVERT / FERMÉ (page Contact)
   ========================================================= */
(function openStatus() {
  if (!$('#hours')) return;
  // Heure au Bénin (UTC+1), quel que soit le fuseau du visiteur
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Porto-Novo', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
  const get = t => parts.find(p => p.type === t).value;
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
  const h = (parseInt(get('hour'), 10) % 24) + parseInt(get('minute'), 10) / 60;

  const today = HOURS[day];
  const prev = HOURS[(day + 6) % 7];
  const open = (today && h >= today[0] && h < today[1]) || (prev && prev[1] > 24 && h < prev[1] - 24);

  let text;
  if (open) {
    const close = (today && h >= today[0]) ? today[1] : prev[1] - 24;
    const c = close % 24;
    text = `Ouvert · ferme à ${c === 0 ? 'minuit' : String(c).padStart(2, '0') + 'h'}`;
  } else if (today && h < today[0]) {
    text = `Fermé · ouvre à ${today[0]}h`;
  } else {
    let d = (day + 1) % 7; while (!HOURS[d]) d = (d + 1) % 7;
    const names = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
    text = `Fermé · ouvre ${d === (day + 1) % 7 ? 'demain' : names[d]} à ${HOURS[d][0]}h`;
  }
  if ($('#openDot2')) {
    $('#openDot2').className = 'dot ' + (open ? 'open' : 'closed');
    $('#openText2').textContent = text;
  }
  const li = $(`#hours li[data-day="${day}"]`);
  if (li) {
    li.classList.add('today');
    // Trait « Maintenant » sur la barre du jour (échelle de 10h à 2h du matin)
    const track = $('.track', li);
    if (li.dataset.open && h >= 10 && !track.classList.contains('off')) {
      const pos = Math.min(100, ((h - 10) / 16) * 100);
      track.insertAdjacentHTML('beforeend', `<span class="now-mark" style="--now:${pos}%" aria-hidden="true"></span>`);
    }
  }
})();
$('#year').textContent = new Date().getFullYear();

/* =========================================================
   CARTE À JOUR (modifiée par le gérant) PUIS DÉMARRAGE
   ========================================================= */
const hasStore = !!window.Store;
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

if ($('#menuBoard') && hasStore) {
  withTimeout(Store.getConfig(), 4000).then(cfg => {
    SITE = cfg || {};
    if (Array.isArray(SITE.menu) && SITE.menu.length) {
      MENU = SITE.menu;
      localStorage.setItem('ct_menu_cache', JSON.stringify(MENU));
    }
  }).catch(() => {}).finally(startShop);
} else {
  startShop();
}

function startShop() {
/* =========================================================
   PANIER (gardé en mémoire d'une page à l'autre)
   ========================================================= */
const itemById = {};
MENU.forEach(c => c.items.forEach(it => itemById[it.id] = it));
const soldOut = id => itemById[id] && itemById[id].available === false;

let cart = {}; // id -> { qty, size }
try { cart = JSON.parse(localStorage.getItem('cart')) || {}; } catch (e) { cart = {}; }
Object.keys(cart).forEach(id => { if (!itemById[id] || soldOut(id) || !(cart[id].qty > 0)) delete cart[id]; });
const saveCart = () => localStorage.setItem('cart', JSON.stringify(cart));

// Taille choisie pour chaque plat à plusieurs prix (même s'il n'est pas encore dans le panier)
const chosenSize = {};
MENU.forEach(c => c.items.forEach(it => {
  if (it.options) {
    const s = parseInt(cart[it.id]?.size, 10);
    chosenSize[it.id] = it.options.includes(s) ? s : it.options[0];
  }
}));

function unitPrice(id) {
  const it = itemById[id];
  return it.options ? chosenSize[id] : it.price;
}
function cartTotals() {
  let total = 0, count = 0;
  Object.keys(cart).forEach(id => { total += cart[id].qty * unitPrice(id); count += cart[id].qty; });
  return { total, count };
}
function updateBadge(animate) {
  const { count } = cartTotals();
  const badge = $('#cartBadge');
  badge.textContent = count;
  badge.classList.toggle('show', count > 0);
  if (animate && count > 0) bump(badge);
  const bn = $('#bnBadge'); // pastille sur « Menu » dans la barre du bas
  if (bn) { bn.textContent = count; bn.classList.toggle('show', count > 0); }
}
updateBadge(false);

/* =========================================================
   MENU & COMMANDE (page Menu)
   ========================================================= */
if ($('#menuBoard')) {
  const board = $('#menuBoard'), catNav = $('#catNav');
  const short = n => n.toLocaleString('fr-FR').replace(/ | /g, ' ');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- Affichage de la carte ---------- */
  MENU.forEach((cat, ci) => {
    if (!cat.items.length) return;
    catNav.insertAdjacentHTML('beforeend',
      `<button class="cat-link${ci === 0 ? ' active' : ''}" data-cat="${esc(cat.id)}"><i class="fas ${esc(cat.icon || 'fa-utensils')}"></i>${esc(cat.title)} <span class="n">${cat.items.length}</span></button>`);

    const dishes = cat.items.map((it, ii) => {
      const out = it.available === false;
      const sizes = it.options
        ? `<div class="sizes" role="radiogroup" aria-label="Taille de ${esc(it.name)}">${it.options.map(o =>
            `<button class="size${o === chosenSize[it.id] ? ' on' : ''}" role="radio" aria-checked="${o === chosenSize[it.id]}" data-size="${o}"${out ? ' disabled' : ''}>${short(o)}</button>`).join('')}</div>`
        : `<span class="dish-tag"><i class="fas fa-check"></i>Prix fixe</span>`;
      return `<article class="dish${out ? ' sold-out' : ''}" data-id="${esc(it.id)}" data-search="${esc(normalize(it.name + ' ' + cat.title))}" style="animation-delay:${(ii % 6) * 0.05}s">
          <div class="dish-top"><h4>${esc(it.name)}</h4><span class="leader"></span><span class="dish-price">${fcfa(unitPrice(it.id))}</span></div>
          ${it.desc ? `<p class="dish-desc">${esc(it.desc)}</p>` : ''}
          <div class="dish-bottom">${sizes}<div class="m-ctrl"></div></div>
        </article>`;
    }).join('');

    board.insertAdjacentHTML('beforeend', `
      <section class="cat-block" id="cat-${esc(cat.id)}" data-cat="${esc(cat.id)}">
        <header class="cat-head">
          <span class="cat-num">${String(ci + 1).padStart(2, '0')}</span>
          <div><h3>${esc(cat.title)}</h3><small>${cat.items.length} plat${cat.items.length > 1 ? 's' : ''}</small></div>
        </header>
        <div class="dish-grid">${dishes}</div>
      </section>`);
  });
  $$('.dish').forEach(d => renderCtrl(d.dataset.id));

  function normalize(s) { return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }

  /* ---------- Catégories : clic + suivi du défilement ---------- */
  catNav.addEventListener('click', e => {
    const b = e.target.closest('.cat-link'); if (!b) return;
    document.getElementById('cat-' + b.dataset.cat).scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  });
  const setActiveCat = id => $$('.cat-link').forEach(l => {
    const on = l.dataset.cat === id;
    l.classList.toggle('active', on);
    if (on) catNav.scrollTo({ left: l.offsetLeft - (catNav.clientWidth - l.offsetWidth) / 2, behavior: reduceMotion ? 'auto' : 'smooth' });
  });
  const catObserver = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) setActiveCat(e.target.dataset.cat); });
  }, { rootMargin: '-35% 0px -60% 0px' });
  $$('.cat-block').forEach(b => catObserver.observe(b));

  /* ---------- Recherche ---------- */
  $('#menuSearch').addEventListener('input', e => {
    const q = normalize(e.target.value.trim());
    let any = false;
    $$('.cat-block').forEach(block => {
      let visible = 0;
      $$('.dish', block).forEach(d => {
        const show = !q || d.dataset.search.includes(q);
        d.hidden = !show; if (show) visible++;
      });
      block.hidden = visible === 0;
      if (visible) any = true;
    });
    $('#noResult').hidden = any;
  });

  /* ---------- Boutons + / − et tailles ---------- */
  function renderCtrl(id) {
    const dish = $(`.dish[data-id="${id}"]`);
    if (!dish) return;
    const qty = cart[id]?.qty || 0;
    dish.classList.toggle('in-cart', qty > 0);
    $('.m-ctrl', dish).innerHTML = soldOut(id)
      ? `<span class="sold-tag">Épuisé</span>`
      : qty === 0
        ? `<button class="add-btn" data-act="add" data-id="${id}" aria-label="Ajouter ${esc(itemById[id].name)}"><i class="fas fa-plus"></i></button>`
        : `<div class="stepper"><button data-act="dec" data-id="${id}" aria-label="Retirer un">−</button><output>${qty}</output><button data-act="inc" data-id="${id}" aria-label="Ajouter un">+</button></div>`;
  }

  function setQty(id, qty) {
    qty = Math.max(0, qty);
    if (qty === 0) delete cart[id];
    else cart[id] = { qty, ...(itemById[id].options ? { size: chosenSize[id] } : {}) };
    renderCtrl(id);
    const out = $(`.dish[data-id="${id}"] output`);
    if (out) bump(out);
    updateCart();
  }

  function handleAct(e) {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const id = b.dataset.id, q = cart[id]?.qty || 0;
    if (soldOut(id)) return;
    if (b.dataset.act === 'add') { setQty(id, 1); toast(`${itemById[id].name} ajouté à la commande`); }
    if (b.dataset.act === 'inc') setQty(id, q + 1);
    if (b.dataset.act === 'dec') setQty(id, q - 1);
  }
  board.addEventListener('click', e => {
    const s = e.target.closest('.size');
    if (s) {
      const dish = s.closest('.dish'), id = dish.dataset.id;
      chosenSize[id] = parseInt(s.dataset.size, 10);
      $$('.size', dish).forEach(x => { x.classList.toggle('on', x === s); x.setAttribute('aria-checked', x === s); });
      $('.dish-price', dish).textContent = fcfa(chosenSize[id]);
      if (cart[id]) { cart[id].size = chosenSize[id]; updateCart(); }
      return;
    }
    handleAct(e);
  });
  $('#cartList').addEventListener('click', handleAct);

  /* ---------- Ticket de commande ---------- */
  let shownTotal = 0;
  function animateTotal(to) {
    const el = $('#totalPrice'), from = shownTotal, start = performance.now(), dur = reduceMotion ? 0 : 500;
    shownTotal = to;
    const step = now => {
      const p = dur ? Math.min(1, (now - start) / dur) : 1;
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = fcfa(Math.round(from + (to - from) * eased));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  let summaryVisible = false;
  function updateCart() {
    saveCart();
    const ids = Object.keys(cart);
    $('#cartList').innerHTML = ids.map(id => {
      const it = itemById[id], q = cart[id].qty, p = unitPrice(id);
      return `<li>
          <span class="li-name">${esc(it.name)}</span>
          <strong class="li-total">${fcfa(q * p)}</strong>
          <span class="li-sub">${fcfa(p)}${it.options ? ' · taille à confirmer' : ''}</span>
          <span class="mini"><button data-act="dec" data-id="${id}" aria-label="Retirer un ${esc(it.name)}">−</button><span>${q}</span><button data-act="inc" data-id="${id}" aria-label="Ajouter un ${esc(it.name)}">+</button></span>
        </li>`;
    }).join('');
    const { total, count } = cartTotals();
    $('#cartEmpty').hidden = ids.length > 0;
    $('#clearCart').hidden = ids.length === 0;
    animateTotal(total);
    updateBadge(true);
    const tc = $('#ticketCount');
    if (tc.textContent !== String(count)) { tc.textContent = count; bump(tc); }
    $('#barCount').textContent = `${count} article${count > 1 ? 's' : ''}`;
    $('#barTotal').textContent = fcfa(total);
    $('#cartBar').classList.toggle('show', count > 0 && !summaryVisible);
  }

  $('#clearCart').addEventListener('click', () => {
    Object.keys(cart).forEach(id => { delete cart[id]; renderCtrl(id); });
    updateCart();
    toast('Commande vidée');
  });

  // Masque la barre mobile quand le ticket est déjà à l'écran
  new IntersectionObserver(([e]) => {
    summaryVisible = e.isIntersecting;
    $('#cartBar').classList.toggle('show', Object.keys(cart).length > 0 && !summaryVisible);
  }).observe($('#summary'));

  // Champs selon le mode : sur place = nom + numéro de table seulement
  function updateModeFields() {
    const mode = $('input[name="mode"]:checked').value, onSite = mode === 'Sur place';
    $('#tableField').hidden = !onSite;
    $('#phoneField').hidden = onSite;
    $('#noteField').hidden = onSite;
    $('#addrField').hidden = mode !== 'Livraison';
  }
  $$('input[name="mode"]').forEach(r => r.addEventListener('change', updateModeFields));

  // QR code posé sur la table : menu.html?table=5 → « Sur place », numéro de table rempli et verrouillé
  const cleanTable = v => String(v || '').replace(/[^0-9A-Za-z -]/g, '').trim().slice(0, 10);
  const urlTable = cleanTable(new URLSearchParams(location.search).get('table'));
  if (urlTable) sessionStorage.setItem('ct_table', urlTable);
  const qrTable = urlTable || cleanTable(sessionStorage.getItem('ct_table'));
  if (qrTable) {
    $('#m1').checked = true;
    const input = $('#custTable');
    input.value = qrTable;
    input.readOnly = true;
    const banner = $('#tableBanner');
    banner.hidden = false;
    $('b', banner).textContent = 'table ' + qrTable;
    $('#tableChange').addEventListener('click', () => {
      sessionStorage.removeItem('ct_table');
      input.readOnly = false;
      banner.hidden = true;
      input.focus();
    });
    if (urlTable) setTimeout(() => toast(`Bienvenue ! Vous êtes à la table ${qrTable}`), 600);
  }
  updateModeFields();

  // Coordonnées du client gardées pour la prochaine commande
  try {
    const me = JSON.parse(localStorage.getItem('ct_customer')) || {};
    if (me.name) $('#custName').value = me.name;
    if (me.phone) $('#custPhone').value = me.phone;
  } catch (e) {}

  // Commandes en ligne fermées par le gérant
  if (SITE.acceptOrders === false) {
    const box = $('#ticketClosed');
    box.hidden = false;
    $('span', box).textContent = SITE.closedMessage || 'Les commandes en ligne sont fermées pour le moment. Vous pouvez nous appeler ou nous écrire sur WhatsApp.';
  }

  /* ---------- Lecture du formulaire ---------- */
  function readForm() {
    return {
      mode: $('input[name="mode"]:checked').value,
      name: $('#custName').value.trim(),
      phone: $('#custPhone').value.trim(),
      table: $('#custTable').value.trim(),
      address: $('#custAddr').value.trim(),
      note: $('#custNote').value.trim(),
    };
  }
  function fieldError(sel, msg) {
    const input = $(sel), field = input.closest('.field');
    field.classList.add('invalid');
    input.focus({ preventScroll: true });
    input.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
    toast(msg);
    input.addEventListener('input', () => field.classList.remove('invalid'), { once: true });
  }
  function emptyCartGuard() {
    if (Object.keys(cart).length) return false;
    toast('Ajoutez au moins un plat avant d’envoyer');
    $('#menuBoard').scrollIntoView({ behavior: 'smooth', block: 'start' });
    return true;
  }

  /* ---------- Envoi au restaurant (tableau de bord) ---------- */
  const sendBtn = $('#sendOrder'), sendHTML = sendBtn.innerHTML;
  sendBtn.addEventListener('click', async () => {
    if (emptyCartGuard()) return;
    if (SITE.acceptOrders === false) { toast('Les commandes en ligne sont fermées pour le moment'); return; }
    const f = readForm();
    if (!f.name) return fieldError('#custName', 'Indiquez votre nom');
    const onSite = f.mode === 'Sur place';
    if (onSite && !f.table) return fieldError('#custTable', 'Indiquez votre numéro de table');
    if (!onSite && !/^\+?[\d\s.-]{8,20}$/.test(f.phone)) return fieldError('#custPhone', 'Indiquez un numéro de téléphone valide');
    if (f.mode === 'Livraison' && !f.address) return fieldError('#custAddr', 'Indiquez l’adresse de livraison');
    if (!hasStore) { sendWhatsApp(); return; }

    const ids = Object.keys(cart);
    const items = ids.map(id => ({ id, name: itemById[id].name, qty: cart[id].qty, price: unitPrice(id), sized: !!itemById[id].options }));
    const total = items.reduce((s, i) => s + i.qty * i.price, 0);

    sendBtn.disabled = true;
    sendBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Envoi en cours…';
    try {
      const id = await withTimeout(Store.createOrder({
        items, total, mode: f.mode, name: f.name,
        phone: onSite ? '' : f.phone, table: onSite ? f.table : '',
        address: f.mode === 'Livraison' ? f.address : '', note: onSite ? '' : f.note,
      }), 15000);
      Store.rememberOrder(id);
      let me = {}; try { me = JSON.parse(localStorage.getItem('ct_customer')) || {}; } catch (e) {}
      localStorage.setItem('ct_customer', JSON.stringify({ name: f.name, phone: onSite ? (me.phone || '') : f.phone }));
      localStorage.setItem('cart', '{}');
      location.href = 'suivi.html?id=' + encodeURIComponent(id) + '&new=1';
    } catch (e) {
      console.warn(e);
      sendBtn.disabled = false;
      sendBtn.innerHTML = sendHTML;
      toast('Envoi impossible pour le moment. Réessayez ou commandez par WhatsApp.');
      bump($('#waOrder'));
    }
  });

  /* ---------- Plan B : commande par WhatsApp ---------- */
  function sendWhatsApp() {
    if (emptyCartGuard()) return;
    const { mode, name, table, address, note } = readForm();
    const ids = Object.keys(cart);
    let total = 0, hasSizes = false;
    const lines = ids.map(id => {
      const it = itemById[id], q = cart[id].qty, p = unitPrice(id);
      total += q * p;
      if (it.options) { hasSizes = true; return `- ${q} x ${it.name} (taille ${fcfa(p)}) = ${fcfa(q * p)}`; }
      return `- ${q} x ${it.name} = ${fcfa(q * p)}`;
    });
    let msg = `Bonjour Côme Tchigan, je souhaite passer une commande${name ? ` (de la part de ${name})` : ''} :\n\n`;
    msg += lines.join('\n');
    msg += `\n\nTotal estimé : ${fcfa(total)}`;
    msg += `\nMode : ${mode}`;
    if (mode === 'Sur place' && table) msg += `\nTable : ${table}`;
    if (mode === 'Livraison' && address) msg += `\nAdresse : ${address}`;
    if (note && mode !== 'Sur place') msg += `\nPrécision : ${note}`;
    if (hasSizes) msg += `\n\n* Merci de me confirmer la disponibilité et le prix selon la taille.`;
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
  }
  $('#waOrder').addEventListener('click', sendWhatsApp);

  updateCart();
}
} // fin de startShop

/* =========================================================
   SUIVI DE COMMANDE (page suivi.html)
   ========================================================= */
(function trackPage() {
  const app = $('#trackApp');
  if (!app) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hhmm = t => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const params = new URLSearchParams(location.search);
  const id = params.get('id');

  if (!hasStore) { app.innerHTML = '<p class="track-empty">Le suivi de commande n’est pas disponible.</p>'; return; }

  // Pas de numéro : liste des commandes passées depuis ce téléphone
  if (!id) {
    const mine = Store.myOrders();
    app.innerHTML = mine.length
      ? `<div class="track-list"><h2>Mes commandes</h2>${mine.map(m => `
          <a class="track-row" href="suivi.html?id=${encodeURIComponent(m.id)}">
            <strong>Commande ${Store.code(m.id)}</strong>
            <span>${new Date(m.at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} · ${hhmm(m.at)}</span>
            <span class="st-chip st-${esc(m.status)}">${esc((Store.STATUS[m.status] || Store.STATUS.nouvelle).client)}</span>
            <i class="fas fa-chevron-right"></i>
          </a>`).join('')}</div>`
      : `<div class="track-empty"><i class="fas fa-receipt"></i><h2>Aucune commande pour le moment</h2><p>Choisissez vos plats sur la carte, vous pourrez suivre votre commande ici.</p><a href="menu.html" class="btn">Voir le menu</a></div>`;
    return;
  }

  app.innerHTML = '<div class="track-loading"><i class="fas fa-spinner fa-spin"></i> Chargement de votre commande…</div>';
  let first = true, current = null, payCfg = {}, payPick = '', payBusy = false;
  // Numéro Mobile Money du restaurant (réglé par le gérant dans le tableau de bord)
  Store.getConfig().then(c => { payCfg = c || {}; if (current) render(current); }).catch(() => {});

  Store.watchOrder(id, (o, err) => {
    if (!o) {
      app.innerHTML = `<div class="track-empty"><i class="fas fa-circle-question"></i><h2>Commande introuvable</h2><p>${err ? 'Vérifiez votre connexion internet puis rechargez la page.' : 'Ce lien de suivi ne correspond à aucune commande.'}</p><a href="menu.html" class="btn">Retour au menu</a></div>`;
      return;
    }
    const change = Store.seeChange(o);
    if (change && !first) { Store.notifyClient(o, change); toast(change.paid ? 'Paiement reçu : votre reçu est prêt 🧾' : (Store.STATUS[o.status] || {}).title || 'Commande mise à jour'); }
    first = false;
    current = o;
    render(o);
  });

  /* ---------- Paiement et reçu ---------- */
  function payBox(o) {
    if (o.status === 'annulee') return '';
    const P = Store.PAY_METHODS;
    if (o.payment) {
      return `<div class="pay-box paid">
        <div class="pay-head"><i class="fas fa-circle-check"></i><div><strong>Paiement reçu, merci !</strong><span>${fcfa(o.payment.amount)} · ${esc(Store.payLabel(o.payment.method))} · Reçu ${esc(o.payment.receiptNo)}</span></div></div>
        <a class="btn btn-block" href="recu.html?id=${encodeURIComponent(o.id)}"><i class="fas fa-file-arrow-down"></i> Voir et télécharger mon reçu (PDF)</a>
      </div>`;
    }
    if (o.status === 'nouvelle') return '';
    if (o.payRequest) {
      return `<div class="pay-box wait">
        <div class="pay-head"><i class="fas fa-hourglass-half"></i><div><strong>Paiement signalé (${esc(Store.payLabel(o.payRequest.method))})</strong>
        <span>${o.payRequest.method === 'especes' ? 'Un serveur vient encaisser. ' : ''}Le restaurant va valider votre paiement : votre reçu apparaîtra ici automatiquement.</span></div></div>
      </div>`;
    }
    const momo = payCfg.momoNumber ? payCfg : null;
    const methods = ['especes', ...(momo ? ['momo'] : [])];
    const pick = methods.includes(payPick) ? payPick : '';
    return `<div class="pay-box">
      <div class="pay-head"><i class="fas fa-wallet"></i><div><strong>Payer ma commande</strong><span>Montant : <b>${fcfa(o.total || 0)}</b></span></div></div>
      <div class="pay-methods">${methods.map(m => `<button type="button" class="pay-m${pick === m ? ' on' : ''}" data-pay="${m}"><i class="fas ${P[m].icon}"></i>${P[m].label}</button>`).join('')}</div>
      ${pick === 'especes' ? `<p class="pay-help">Payez en espèces au serveur ou à la caisse. Appuyez sur le bouton pour qu’on vienne encaisser.</p>
        <button type="button" class="btn btn-block" data-paysend="especes"><i class="fas fa-hand"></i> Je paie en espèces</button>` : ''}
      ${pick === 'momo' ? `<p class="pay-help">Envoyez <b>${fcfa(o.total || 0)}</b> par Mobile Money au <b>${esc(momo.momoNumber)}</b>${momo.momoName ? ` (${esc(momo.momoName)})` : ''}, puis indiquez le nom de la personne qui a envoyé l’argent, tel qu’il apparaît sur le transfert.</p>
        <label class="field"><span>Nom de l’expéditeur du transfert</span><input type="text" id="payRef" maxlength="40" autocomplete="name" value="${esc(o.name || '')}" placeholder="Ex : Aïcha Dossou"></label>
        <button type="button" class="btn btn-block" data-paysend="momo"><i class="fas fa-paper-plane"></i> J’ai payé</button>` : ''}
    </div>`;
  }
  app.addEventListener('click', async e => {
    const m = e.target.closest('[data-pay]');
    if (m && current) { payPick = m.dataset.pay; render(current); return; }
    const send = e.target.closest('[data-paysend]');
    if (!send || !current || payBusy) return;
    const ref = (($('#payRef') || {}).value || '').trim();
    if (send.dataset.paysend === 'momo' && !ref) { toast('Indiquez le nom de l’expéditeur du transfert'); $('#payRef').focus(); return; }
    payBusy = true; send.disabled = true; send.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
    try {
      await Store.requestPayment(current.id, { method: send.dataset.paysend, ref });
      toast('Paiement signalé au restaurant');
    } catch (err) {
      console.warn(err);
      toast('Impossible d’envoyer. Signalez votre paiement au serveur.');
      render(current);
    } finally { payBusy = false; }
  });

  function render(o) {
    const S = Store.STATUS, st = S[o.status] || S.nouvelle;
    const steps = ['nouvelle', 'recue', 'preparation', 'prete', ...(o.mode === 'Livraison' ? ['livraison'] : []), 'terminee'];
    const cur = steps.indexOf(o.status);
    const when = {};
    (o.history || []).forEach(h => { if (h.status && !when[h.status]) when[h.status] = h.at; });
    const msgs = (o.history || []).filter(h => h.message);
    const notifState = Store.notifSupported() ? Notification.permission : 'unsupported';
    const isNew = params.get('new') === '1' && o.status === 'nouvelle';
    const typedRef = ($('#payRef') || {}).value || ''; // garde le nom en cours de saisie

    app.innerHTML = `
      <article class="track-card st-${esc(o.status)}">
        ${isNew ? `<div class="track-sent"><i class="fas fa-paper-plane"></i> Votre commande a bien été envoyée au restaurant !</div>` : ''}
        <header class="track-head">
          <div><small>Commande</small><strong>${Store.code(o.id)}</strong></div>
          <span>Passée à ${hhmm(o.createdAt)} · ${esc(o.mode)}</span>
        </header>

        <div class="track-status">
          <span class="ts-icon ts-logo" aria-hidden="true">C</span>
          <div><h2>${st.title}</h2><p>${st.text}</p></div>
        </div>

        ${msgs.length ? `<div class="track-msgs">${msgs.map(m => `
          <div class="bubble"><small><i class="fas fa-store"></i> Côme Tchigan · ${hhmm(m.at)}</small><p>${esc(m.message)}</p></div>`).join('')}</div>` : ''}

        ${o.status === 'annulee' ? '' : `<ol class="track-steps">${steps.map((s, i) => `
          <li class="${i < cur ? 'done' : i === cur ? 'current' : ''}">
            <span class="dot"><i class="fas ${i < cur ? 'fa-check' : S[s].icon}"></i></span>
            <span class="lbl">${S[s].client}</span>
            <time>${when[s] ? hhmm(when[s]) : ''}</time>
          </li>`).join('')}</ol>`}

        ${payBox(o)}

        ${Store.isFinal(o.status) || notifState === 'granted' || notifState === 'unsupported' ? '' : `
          <div class="track-notify">
            <i class="fas fa-bell"></i>
            <div><strong>Soyez prévenu quand c’est prêt</strong><span>${notifState === 'denied' ? 'Les notifications sont bloquées dans votre navigateur. Gardez cette page ouverte : elle se met à jour toute seule.' : 'Activez les notifications pour recevoir une alerte à chaque étape.'}</span></div>
            ${notifState === 'denied' ? '' : '<button class="btn" id="enableNotif">Activer</button>'}
          </div>`}

        <details class="track-recap"${o.status === 'nouvelle' ? ' open' : ''}>
          <summary>Détail de la commande <i class="fas fa-chevron-down"></i></summary>
          <ul>${(o.items || []).map(i => `<li><span>${i.qty} × ${esc(i.name)}${i.sized ? ` <small>(taille ${fcfa(i.price)})</small>` : ''}</span><b>${fcfa(i.qty * i.price)}</b></li>`).join('')}</ul>
          <div class="tr-total"><span>Total estimé</span><strong>${fcfa(o.total || 0)}</strong></div>
          <p class="tr-meta"><i class="fas fa-user"></i> ${esc(o.name)}${o.table ? ` · Table ${esc(o.table)}` : ''}${o.phone ? ` · ${esc(o.phone)}` : ''}${o.address ? `<br><i class="fas fa-location-dot"></i> ${esc(o.address)}` : ''}${o.note ? `<br><i class="fas fa-comment"></i> ${esc(o.note)}` : ''}</p>
        </details>

        <div class="track-actions">
          <a href="tel:+2290197956882" class="btn btn-outline"><i class="fas fa-phone"></i> Appeler</a>
          <a href="https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent('Bonjour, à propos de ma commande ' + Store.code(o.id))}" target="_blank" rel="noopener" class="btn btn-wa"><i class="fab fa-whatsapp"></i> WhatsApp</a>
        </div>
        ${Store.isFinal(o.status) ? '<a href="menu.html" class="btn btn-block track-again"><i class="fas fa-rotate-right"></i> Passer une nouvelle commande</a>' : '<p class="track-live"><span class="dot open"></span> Cette page se met à jour automatiquement</p>'}
      </article>`;

    if (typedRef && $('#payRef')) $('#payRef').value = typedRef;
    const nb = $('#enableNotif');
    if (nb) nb.addEventListener('click', async () => {
      const r = await Store.askNotifications();
      if (r === 'granted') { toast('Notifications activées'); Store.notify('Notifications activées 🔔', 'Vous serez prévenu à chaque étape de votre commande.', location.href, 'ct-test'); }
      render(o);
    });
  }
})();

/* =========================================================
   ALERTE SUR TOUTES LES PAGES : « Votre commande est prête »
   ========================================================= */
(function orderWatcher() {
  if (!hasStore || $('#trackApp')) return;
  const active = Store.myOrders().filter(m => !Store.isFinal(m.status) && Date.now() - m.at < 24 * 3600e3);
  if (!active.length) return;
  const pill = document.createElement('a');
  pill.className = 'order-pill';
  pill.hidden = true;
  document.body.append(pill);
  const latest = {};
  const draw = () => {
    const list = Object.values(latest).filter(o => !Store.isFinal(o.status) || Date.now() - o.updatedAt < 2 * 3600e3);
    if (!list.length) { pill.hidden = true; return; }
    const o = list.sort((a, b) => b.updatedAt - a.updatedAt)[0];
    const st = Store.STATUS[o.status] || Store.STATUS.nouvelle;
    pill.href = 'suivi.html?id=' + encodeURIComponent(o.id);
    pill.className = 'order-pill st-' + o.status;
    pill.innerHTML = `<span class="pill-logo" aria-hidden="true">C</span><span><small>Commande ${Store.code(o.id)}</small>${st.client}</span><i class="fas fa-chevron-right"></i>`;
    pill.hidden = false;
  };
  active.forEach(m => Store.watchOrder(m.id, o => {
    if (!o) return;
    latest[o.id] = o;
    const change = Store.seeChange(o);
    if (change) { Store.notifyClient(o, change); toast(change.paid ? 'Paiement reçu : votre reçu est prêt 🧾' : (Store.STATUS[o.status] || {}).title || 'Commande mise à jour'); bump(pill); }
    draw();
  }));
})();
