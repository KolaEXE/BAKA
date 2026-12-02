import { h, friendly } from '../core/utils.js';
import { loadLeaderboard } from '../platform/leaderboard.js';

const fmt = n => Math.round(n).toLocaleString('fr-FR');

export function renderLeaderboard(root, ctx) {
  let alive = true;
  const body = h('div', { class: 'tablewrap' }, h('p', { class: 'empty' }, 'Chargement du classement…'));
  const table = rows => h('table', {}, h('thead', {}, h('tr', {}, ...['#', 'Joueur', 'Victoires', 'Parties', 'Taux', 'Meilleure équipe', 'Puissance moy.'].map(t => h('th', {}, t)))),
    h('tbody', {}, ...rows.map((r, i) => h('tr', { class: r.uid === ctx.user.uid ? 'me-row' : '' },
      h('td', {}, String(i + 1)), h('td', {}, r.name + (r.uid === ctx.user.uid ? ' (toi)' : '')), h('td', {}, String(r.wins)), h('td', {}, String(r.games)),
      h('td', {}, `${Math.round(100 * r.wins / r.games)} %`), h('td', {}, fmt(r.bestTeam || 0)), h('td', {}, fmt((r.totalPower || 0) / r.games))))));
  root.replaceChildren(h('div', { class: 'wrap stack' },
    h('header', { class: 'top' }, h('a', { class: 'logo', href: '#/' }, 'BAKA'), h('a', { class: 'btn small', href: '#/' }, "Retour à l'accueil")),
    h('section', { class: 'panel stack' }, h('h2', {}, 'Classement'),
      h('p', { class: 'muted', style: 'margin:0' }, 'Trié par victoires, puis par meilleure équipe. Seules les parties terminées comptent.'), body)));
  loadLeaderboard().then(rows => { if (alive) body.replaceChildren(rows.length ? table(rows) : h('p', { class: 'empty' }, 'Aucune partie terminée pour le moment. Joue une partie pour apparaître ici.')); })
    .catch(e => { if (alive) body.replaceChildren(h('p', { class: 'empty' }, friendly(e))); });
  return () => { alive = false; };
}
