import { h, friendly } from '../core/utils.js';
import { t, num } from '../i18n/index.js';
import { loadLeaderboard } from '../platform/leaderboard.js';
import { langSelect } from './lang.js';

export function renderLeaderboard(root, ctx) {
  let alive = true;
  const body = h('div', { class: 'tablewrap' }, h('p', { class: 'empty' }, t('lb.loading')));
  const table = rows => h('table', {}, h('thead', {}, h('tr', {}, ...['lb.rank', 'table.player', 'lb.wins', 'lb.games', 'lb.rate', 'lb.best', 'lb.avg'].map(k => h('th', {}, t(k))))),
    h('tbody', {}, ...rows.map((r, i) => h('tr', { class: r.uid === ctx.user.uid ? 'me-row' : '' },
      h('td', {}, String(i + 1)), h('td', {}, r.name + (r.uid === ctx.user.uid ? ' ' + t('common.you') : '')), h('td', {}, String(r.wins)), h('td', {}, String(r.games)),
      h('td', {}, `${Math.round(100 * r.wins / r.games)} %`), h('td', {}, num(r.bestTeam || 0)), h('td', {}, num((r.totalPower || 0) / r.games))))));
  root.replaceChildren(h('div', { class: 'wrap stack' },
    h('header', { class: 'top' }, h('a', { class: 'logo', href: '#/' }, 'BAKA'), h('div', { class: 'row' }, langSelect(), h('a', { class: 'btn small', href: '#/' }, t('common.home')))),
    h('section', { class: 'panel stack' }, h('h2', {}, t('nav.leaderboard')), h('p', { class: 'muted', style: 'margin:0' }, t('lb.sub')), body)));
  loadLeaderboard().then(rows => { if (alive) body.replaceChildren(rows.length ? table(rows) : h('p', { class: 'empty' }, t('lb.empty'))); })
    .catch(e => { if (alive) body.replaceChildren(h('p', { class: 'empty' }, friendly(e))); });
  return () => { alive = false; };
}
