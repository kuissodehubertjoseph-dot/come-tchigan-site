/* =========================================================
   CÔME TCHIGAN — BILAN MENSUEL (tableau de bord, gérant uniquement)
   - Chiffre d'affaires = paiements VALIDÉS (reçus), au jour du paiement.
   - Une journée de service va de 5 h à 5 h le lendemain : une commande
     payée à 1 h du matin compte pour la veille (le restaurant ferme tard).
   - Les commandes servies sans paiement enregistré sont listées à part,
     pour ne rien oublier.
   ========================================================= */
(function () {
  const S = window.Store, esc = S.esc;
  const $ = (s, c = document) => c.querySelector(s);
  const DAY_START_H = 5; // début de la journée de service
  const MONTHS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
  const DAYS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
  const DAYS_LONG = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
  const METHODS = ['especes', 'momo', 'carte'];
  const money = n => (Number(n) || 0).toLocaleString('fr-FR').replace(/[  ]/g, ' ') + ' F';

  // Journée de service d'un instant : { y, m (0-11), d }
  const serviceDay = t => { const x = new Date(t - DAY_START_H * 3600e3); return { y: x.getFullYear(), m: x.getMonth(), d: x.getDate() }; };
  const monthKey = (y, m) => `${y}-${String(m + 1).padStart(2, '0')}`;
  // Bornes réelles du mois de service : du 1er à 5 h au 1er du mois suivant à 5 h
  const monthStart = (y, m) => new Date(y, m, 1, DAY_START_H).getTime();

  let now = serviceDay(Date.now());
  let year = now.y, selected = { y: now.y, m: now.m };
  const cache = {};   // monthKey -> résultat calculé (les mois passés ne changent plus)
  let loading = 0;

  async function loadMonth(y, m, force) {
    const key = monthKey(y, m), current = y === now.y && m === now.m;
    if (cache[key] && !force && !current) return cache[key];
    const from = monthStart(y, m), to = monthStart(y, m + 1);
    // On charge 3 jours de plus avant : une commande créée fin du mois précédent peut être payée ce mois-ci
    const list = await S.listOrders(from - 3 * 86400e3, to);
    const nDays = new Date(y, m + 1, 0).getDate();
    const days = Array.from({ length: nDays }, (_, i) => ({ d: i + 1, count: 0, total: 0, especes: 0, momo: 0, carte: 0 }));
    const unpaid = [];
    let cancelled = 0;
    list.forEach(o => {
      if (o.payment && o.payment.at >= from && o.payment.at < to) {
        const day = days[serviceDay(o.payment.at).d - 1], a = Math.round(Number(o.payment.amount) || 0);
        day.count++; day.total += a;
        const k = METHODS.includes(o.payment.method) ? o.payment.method : 'especes';
        day[k] += a;
      } else if (!o.payment && o.createdAt >= from && o.createdAt < to) {
        if (o.status === 'annulee') cancelled++;
        else unpaid.push(o);
      }
    });
    const sum = k => days.reduce((s, x) => s + x[k], 0);
    const res = { y, m, days, unpaid, cancelled, total: sum('total'), count: sum('count'), especes: sum('especes'), momo: sum('momo'), carte: sum('carte'), at: Date.now() };
    cache[key] = res;
    return res;
  }

  /* ---------- Affichage ---------- */
  function renderYear() {
    $('#rpYear').textContent = year;
    $('#rpNext').disabled = year >= now.y;
    $('#rpMonths').innerHTML = MONTHS.map((name, m) => {
      const future = year > now.y || (year === now.y && m > now.m);
      const c = cache[monthKey(year, m)];
      const on = selected.y === year && selected.m === m;
      return `<button type="button" class="rp-month${on ? ' on' : ''}" data-m="${m}"${future ? ' disabled' : ''}>
        <span>${name}</span><b>${future ? '—' : c ? money(c.total) : 'Voir'}</b></button>`;
    }).join('');
  }

  async function select(y, m) {
    selected = { y, m };
    renderYear();
    const box = $('#rpDetail'), token = ++loading;
    box.innerHTML = '<div class="rp-loading"><i class="fas fa-spinner fa-spin"></i> Calcul du bilan…</div>';
    try {
      const r = await loadMonth(y, m);
      if (token !== loading) return;
      renderDetail(r);
      renderYear();
    } catch (e) {
      console.warn(e);
      if (token !== loading) return;
      box.innerHTML = `<div class="rp-loading err"><i class="fas fa-triangle-exclamation"></i> Impossible de charger le bilan. Vérifiez la connexion internet.</div>`;
    }
  }

  function renderDetail(r) {
    const title = `${MONTHS[r.m]} ${r.y}`;
    const isCurrent = r.y === now.y && r.m === now.m;
    const lastDay = isCurrent ? now.d : r.days.length; // jours écoulés (pour le mois en cours)
    const active = r.days.filter(x => x.count > 0);
    const best = active.reduce((b, x) => (!b || x.total > b.total ? x : b), null);
    const max = Math.max(1, ...r.days.map(x => x.total));
    const dow = d => new Date(r.y, r.m, d).getDay();
    const unpaidTotal = r.unpaid.reduce((s, o) => s + (Number(o.total) || 0), 0);

    $('#rpDetail').innerHTML = `
      <div class="rp-head">
        <div><h2>${title}</h2><p>${isCurrent ? `Mois en cours · mis à jour à ${new Date(r.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : 'Mois terminé'}</p></div>
        <div class="rp-actions">
          ${isCurrent ? '<button type="button" class="btn btn-outline" id="rpRefresh"><i class="fas fa-rotate"></i> Actualiser</button>' : ''}
          <button type="button" class="btn" id="rpPrint"><i class="fas fa-print"></i> Imprimer le bilan</button>
        </div>
      </div>

      <div class="rp-tiles">
        <div class="rp-tile rp-main"><small>Chiffre d’affaires du mois</small><strong>${money(r.total)}</strong><span>${r.count} commande${r.count > 1 ? 's' : ''} payée${r.count > 1 ? 's' : ''}</span></div>
        <div class="rp-tile"><small>Panier moyen</small><strong>${r.count ? money(Math.round(r.total / r.count)) : '—'}</strong></div>
        <div class="rp-tile"><small>Moyenne par jour ouvert</small><strong>${active.length ? money(Math.round(r.total / active.length)) : '—'}</strong><span>${active.length} jour${active.length > 1 ? 's' : ''} avec des ventes</span></div>
        <div class="rp-tile"><small>Meilleur jour</small><strong>${best ? money(best.total) : '—'}</strong><span>${best ? `${DAYS_LONG[dow(best.d)]} ${best.d} ${MONTHS[r.m].toLowerCase()}` : 'Aucune vente'}</span></div>
      </div>

      <div class="rp-split">
        <span><i class="fas fa-money-bill-wave"></i> Espèces <b>${money(r.especes)}</b></span>
        <span><i class="fas fa-mobile-screen-button"></i> Mobile Money <b>${money(r.momo)}</b></span>
        <span><i class="fas fa-credit-card"></i> Carte <b>${money(r.carte)}</b></span>
      </div>

      ${r.unpaid.length ? `<details class="rp-warn">
        <summary><i class="fas fa-triangle-exclamation"></i> <b>${r.unpaid.length} commande${r.unpaid.length > 1 ? 's' : ''} sans paiement enregistré</b> (${money(unpaidTotal)}) : ${r.unpaid.length > 1 ? 'elles ne sont pas' : 'elle n’est pas'} comptée${r.unpaid.length > 1 ? 's' : ''} dans le chiffre d’affaires. <i class="fas fa-chevron-down chev"></i></summary>
        <ul>${r.unpaid.map(o => { const sd = serviceDay(o.createdAt); return `<li><span>${DAYS[dow(sd.d)]} ${sd.d}</span><b>${S.code(o.id)}</b><span>${esc(o.name)}${o.table ? ' · Table ' + esc(o.table) : ''}</span><span>${esc((S.STATUS[o.status] || {}).label || o.status)}</span><em>${money(o.total)}</em></li>`; }).join('')}</ul>
        <p>Pour les compter, ouvrez la commande dans « Commandes → Toutes » et cliquez sur « Encaisser et faire le reçu ».</p>
      </details>` : ''}

      <figure class="rp-chart" aria-label="Chiffre d’affaires par jour, ${title}">
        <figcaption>Chiffre d’affaires par jour</figcaption>
        <div class="rp-plot">
          <span class="rp-max">${money(max === 1 ? 0 : max)}</span>
          <div class="rp-bars">${r.days.map(x => `<div class="rp-col${x.d > lastDay ? ' future' : ''}${dow(x.d) === 1 ? ' closed' : ''}" data-d="${x.d}" tabindex="0" aria-label="${DAYS_LONG[dow(x.d)]} ${x.d} : ${money(x.total)}">
              <i style="height:${x.total ? Math.max(2, x.total / max * 100) : 0}%"></i></div>`).join('')}</div>
          <div class="rp-tip" id="rpTip" hidden></div>
        </div>
        <div class="rp-xaxis">${r.days.map(x => `<span>${x.d === 1 || x.d % 5 === 0 || x.d === r.days.length ? x.d : ''}</span>`).join('')}</div>
      </figure>

      <div class="rp-table-wrap">
        <table class="rp-table">
          <thead><tr><th>Jour</th><th>Commandes</th><th>Espèces</th><th>Mobile Money</th><th>Carte</th><th>Total</th></tr></thead>
          <tbody>${r.days.map(x => `<tr class="${x.count ? '' : 'zero'}${x.d > lastDay ? ' future' : ''}">
              <td>${DAYS[dow(x.d)]} ${x.d}</td><td>${x.count || '—'}</td>
              <td>${x.especes ? money(x.especes) : '—'}</td><td>${x.momo ? money(x.momo) : '—'}</td><td>${x.carte ? money(x.carte) : '—'}</td>
              <td><b>${x.total ? money(x.total) : '—'}</b></td></tr>`).join('')}</tbody>
          <tfoot><tr><td>Total ${MONTHS[r.m].toLowerCase()}</td><td>${r.count}</td><td>${money(r.especes)}</td><td>${money(r.momo)}</td><td>${money(r.carte)}</td><td><b>${money(r.total)}</b></td></tr></tfoot>
        </table>
      </div>
      <p class="rp-note"><i class="fas fa-circle-info"></i> Le chiffre d’affaires compte les paiements validés (reçus), au jour du paiement. Une journée va de 5 h du matin à 5 h le lendemain : une commande payée à 1 h du matin compte pour la veille.${r.cancelled ? ` ${r.cancelled} commande${r.cancelled > 1 ? 's annulées' : ' annulée'} ce mois-ci (non comptée${r.cancelled > 1 ? 's' : ''}).` : ''}</p>`;

    // Infobulle au survol / au toucher d'une barre
    const tip = $('#rpTip'), plot = $('.rp-plot');
    const show = col => {
      const x = r.days[col.dataset.d - 1];
      tip.innerHTML = `<b>${DAYS_LONG[dow(x.d)]} ${x.d} ${MONTHS[r.m].toLowerCase()}</b><span>${money(x.total)}</span><small>${x.count} commande${x.count > 1 ? 's' : ''}</small>`;
      tip.hidden = false;
      const pr = plot.getBoundingClientRect(), cr = col.getBoundingClientRect();
      const left = Math.min(Math.max(cr.left - pr.left + cr.width / 2 - tip.offsetWidth / 2, 0), pr.width - tip.offsetWidth);
      tip.style.left = left + 'px';
      col.classList.add('hot');
    };
    const hide = col => { tip.hidden = true; if (col) col.classList.remove('hot'); };
    plot.querySelectorAll('.rp-col').forEach(col => {
      col.addEventListener('mouseenter', () => show(col));
      col.addEventListener('mouseleave', () => hide(col));
      col.addEventListener('focus', () => show(col));
      col.addEventListener('blur', () => hide(col));
    });
    const rf = $('#rpRefresh'); if (rf) rf.addEventListener('click', () => select(r.y, r.m));
    $('#rpPrint').addEventListener('click', () => print());
  }

  /* ---------- Événements ---------- */
  let wired = false;
  function wire() {
    if (wired) return; wired = true;
    $('#rpPrev').addEventListener('click', () => { year--; renderYear(); });
    $('#rpNext').addEventListener('click', () => { if (year < now.y) { year++; renderYear(); } });
    $('#rpMonths').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b && !b.disabled) select(year, +b.dataset.m); });
  }

  window.Bilan = {
    open() { wire(); now = serviceDay(Date.now()); year = selected.y; select(selected.y, selected.m); },
  };
  // L'onglet a pu être ouvert (lien #report) avant le chargement de ce fichier
  const view = document.getElementById('view-report');
  if (view && !view.hidden) window.Bilan.open();
})();
