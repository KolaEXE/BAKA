import { h, pname, toast } from '../core/utils.js';
import { t, num } from '../i18n/index.js';
import { serverNow, ensureReveal, watchReveal, saveStats, saveRating } from '../games/draft/net.js';
import { summarize, perMillion, MAX_POWER } from '../games/draft/scoring.js';
import { barsChart, lineChart, scatterChart } from './charts.js';
import { skProgress, skTabs, skRating } from './controls.js';
import { impact } from './fx.js';

const STEP = 3200, INTRO = 1500, OUTRO = 1800;
const initials = n => n.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
const kids = a => a.filter(Boolean); // replaceChildren(null) écrirait le texte « null » dans la page

/**
 * Révélation carte par carte (J1c1, J2c1, J1c2…) synchronisée sur l'heure serveur, puis résultats.
 * Elle écoute elle-même l'instant de départ (rooms/{code}/reveal) ; si l'écriture a échoué, elle démarre seule après 4 s.
 */
export function createReveal({ uid, code, onReset }) {
  const el = h('div', { class: 'stack reveal' }, h('p', { class: 'result' }, t('reveal.soon')));
  const bar = skProgress({ label: t('reveal.progress') }); // un seul élément réutilisé : le nuage d'orage avance sans repartir de zéro
  const created = Date.now();
  let tab = 'charts', room = null, remote = null, count = -1, results = false, skipped = false, saved = false, fallback = null, landed = false;

  const render = () => {
    const g = room.game, S = summarize(g, room.deck), [p0, p1] = g.players, half = room.settings.cards / 2;
    const name = id => pname(room.players?.[id]), tone = id => (id === p0 ? 'var(--pa)' : 'var(--pb)');
    const order = []; for (let i = 0; i < half; i++) order.push([p0, i], [p1, i]);
    const shown = order.slice(0, count), run = id => shown.filter(([p]) => p === id).reduce((a, [p, i]) => a + S.teams[p][i].power, 0);
    const last = shown[shown.length - 1];

    if (!results) {
      const col = id => h('div', { class: 'revcol' }, ...shown.filter(([p]) => p === id).map(([p, i]) => {
        const c = S.teams[p][i], fresh = last[0] === p && last[1] === i;
        return h('figure', { class: `card revcard ${fresh ? 'fresh' : ''}`, style: `--c:${tone(p)}`, ...(fresh ? { 'data-fresh': '' } : {}) },
          fresh ? h('span', { class: 'sfx', 'aria-hidden': 'true' }, 'ドン') : null,
          c.image ? h('img', { src: c.image, alt: c.name }) : h('div', { class: 'ph' }, initials(c.name)),
          h('figcaption', {}, h('b', {}, c.name), h('span', { class: 'muted' }, t('reveal.paid', { n: c.price })),
            h('div', { class: 'bar' }, h('i', { style: `width:${c.power / MAX_POWER * 100}%` })),
            h('span', { class: 'pow', ...(fresh ? { 'data-to': c.power } : {}) }, fresh ? '0' : num(c.power))));
      }));
      const strip = id => h('div', { class: 'pstrip', style: `--c:${tone(id)}` }, h('b', {}, name(id)), h('div', { class: 'budget' }, num(run(id))));
      el.replaceChildren(...kids([h('div', { class: 'duel' }, strip(p0), h('span', { class: 'vs' }, 'VS'), strip(p1)),
        h('div', { class: 'progress-wrap' }, bar),
        count === 0 ? h('p', { class: 'result' }, t('reveal.soon')) : null,
        h('div', { class: 'teams' }, col(p0), col(p1)),
        h('button', { class: 'btn small', onclick: () => { skipped = true; poll(); } }, t('reveal.skip'))]));
      customElements.whenDefined('sakuga-progress').then(() => bar.set(Math.max(0, count) / room.settings.cards));
      el.querySelectorAll('[data-to]').forEach(sp => { const to = +sp.dataset.to, t0 = performance.now();
        const f = now => { const k = Math.min(1, (now - t0) / 1200); sp.textContent = num(to * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); });
      el.querySelectorAll('[data-fresh]').forEach(card => impact(card, { r: 56 }));
      return;
    }

    if (!saved && g.players.includes(uid)) { saved = true; saveStats(uid, g.id, S.winner === uid, S.totals[uid]); }
    const top = Math.max(S.totals[p0], S.totals[p1], 1), best = id => S.teams[id].slice().sort((a, b) => (perMillion(b.power, b.price) ?? 1e9) - (perMillion(a.power, a.price) ?? 1e9))[0];
    const side = id => h('div', { class: 'pstrip' + (S.winner === id ? ' active' : ''), style: `--c:${tone(id)}` }, h('b', {}, name(id) + (id === uid ? ' ' + t('common.you') : '')),
      h('div', { class: 'budget' }, num(S.totals[id])),
      h('div', { class: 'bar big', style: `--c:${tone(id)}` }, h('i', { style: `width:${S.totals[id] / top * 100}%` })),
      h('p', { class: 'muted' }, t('reveal.spentLine', { spent: S.spent[id], ppm: perMillion(S.totals[id], S.spent[id])?.toFixed(1) ?? '–' })),
      h('p', { class: 'muted' }, t('reveal.bestRatio', { name: best(id).name })));
    const series = g.players.map(id => ({ name: name(id), color: tone(id), values: S.teams[id].map(c => c.power) }));
    const cum = series.map(se => ({ ...se, values: se.values.reduce((a, v) => [...a, (a.at(-1) ?? 0) + v], []) }));
    const pts = g.players.map(id => ({ name: name(id), color: tone(id), points: S.teams[id].map(c => ({ x: c.price, y: c.power, label: c.name })) }));
    const isHost = room.settings.host === uid;
    const chartsEl = h('div', { class: 'charts', ...(tab !== 'charts' ? { hidden: true } : {}) }, barsChart(t('chart.perCard'), series, series[0].values.map((_, i) => i + 1)), lineChart(t('chart.cumul'), cum), scatterChart(t('chart.priceVsPower'), pts));
    const tableEl = h('div', { class: 'panel stack', ...(tab !== 'table' ? { hidden: true } : {}) }, h('h3', {}, t('reveal.recap')), h('div', { class: 'tablewrap' }, h('table', {},
      h('thead', {}, h('tr', {}, ...['table.player', 'table.character', 'table.price', 'table.power', 'table.ppm'].map(k => h('th', {}, t(k))))),
      h('tbody', {}, ...g.players.flatMap(id => S.teams[id].map(c => h('tr', {}, h('td', { style: `color:${tone(id)};font-weight:800` }, name(id)), h('td', {}, c.name), h('td', {}, `${c.price}M`),
        h('td', {}, num(c.power)), h('td', {}, perMillion(c.power, c.price)?.toFixed(1) ?? '–'))))))));
    const tabs = skTabs({ label: t('chart.perCard'), options: [['charts', t('tab.charts')], ['table', t('tab.table')]], selected: tab === 'table' ? 1 : 0,
      onchange: d => { tab = d.value; chartsEl.hidden = tab !== 'charts'; tableEl.hidden = tab !== 'table'; } });
    const rate = g.players.includes(uid) ? h('div', { class: 'row rate' }, h('b', {}, t('reveal.rate')), skRating({ label: t('reveal.rate'), onchange: n => { saveRating(uid, g.id, n); toast(t('reveal.rated')); } })) : null;
    el.replaceChildren(...kids([
      h('div', { class: 'panel stack winner', 'data-win': '' }, S.winner ? h('span', { class: 'sfx big', 'aria-hidden': 'true' }, 'ドン') : null,
        h('h2', {}, S.winner ? t('reveal.winner', { name: name(S.winner) }) : t('reveal.draw')),
        h('p', { class: 'muted' }, t('reveal.rule')), h('div', { class: 'duel' }, side(p0), h('span', { class: 'vs' }, 'VS'), side(p1))),
      tabs, chartsEl, tableEl, rate,
      isHost ? h('button', { class: 'btn primary', onclick: onReset }, t('board.backLobby')) : h('p', { class: 'muted' }, t('board.waitHostBack'))]));
    if (!landed) { landed = true; el.querySelectorAll('[data-win]').forEach(w => impact(w, { r: 110 })); }
  };

  function poll() {
    if (!room) return;
    let start = remote?.startedAt; // instant de départ partagé, écrit dans la base
    if (!start) { if (Date.now() - created < 4000) return; start = fallback ??= serverNow() + 500; } // secours local si l'écriture a échoué
    const tt = serverNow() - start - INTRO, N = room.settings.cards;
    const c = skipped ? N : Math.min(N, Math.max(0, Math.floor(tt / STEP) + 1)), res = skipped || tt >= N * STEP + OUTRO;
    if (c !== count || res !== results) { count = c; results = res; render(); }
  }
  const stopWatch = watchReveal(code, v => { remote = v; poll(); });
  ensureReveal(code);
  const timer = setInterval(poll, 300);
  return { el, destroy: () => { clearInterval(timer); stopWatch(); }, update(r) { room = r; poll(); } };
}
