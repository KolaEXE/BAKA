import { h, toast, friendly, pname } from '../core/utils.js';
import { t } from '../i18n/index.js';
import { act, serverNow } from '../games/draft/net.js';
import { teamOf } from '../games/draft/auction.js';
import { saveStats } from '../games/draft/net.js';
import { skSlider, prop } from './controls.js';
import { createReveal } from './reveal.js';

const RPS = { get r() { return t('rps.r'); }, get p() { return t('rps.p'); }, get s() { return t('rps.s'); } };
const initials = n => n.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();

/** Plateau de jeu. update() ne redessine que si l'état a changé (le champ de mise garde donc sa valeur). */
export function createBoard({ uid, onReset }) {
  const el = h('div', { class: 'stack board' });
  let room, online = {}, sig = '', reveal = null, statsSaved = false, timer = null, tick = null, bidVal = 0, bidSeq = -1;
  const run = async a => { try { await act(room.code, room, a); } catch (e) { toast(friendly(e), 'error'); } };

  const render = () => {
    clearTimeout(timer); clearInterval(tick);
    if (room.game.phase === 'done' && !room.game.forfeit) { // fin normale : révélation puis résultats
      if (!reveal) { reveal = createReveal({ uid, code: room.code, onReset }); el.replaceChildren(reveal.el); }
      reveal.update(room); return;
    }
    const g = room.game, s = room.settings, deck = room.deck || [], [p0, p1] = g.players, half = s.cards / 2;
    const name = id => pname(room.players?.[id]), other = id => (id === p0 ? p1 : p0);
    const isPlayer = g.players.includes(uid), actor = g.phase === 'pick' ? g.turn : g.phase === 'bid' ? g.bid.actor : g.phase === 'rpsWin' ? g.rps.winner : null;
    const p = t => h('p', { class: 'muted', style: 'margin:0' }, t);
    const btn = (label, fn, cls = '') => h('button', { class: `btn ${cls}`, onclick: fn }, label);

    const card = (i, { price, fresh } = {}) => { const c = deck[i];
      return h('figure', { class: `card ${fresh ? 'fresh' : ''}` }, c.image ? h('img', { src: c.image, alt: c.name, loading: 'lazy' }) : h('div', { class: 'ph' }, initials(c.name)),
        h('figcaption', {}, c.name, price != null ? h('span', { class: 'muted' }, ` ${price}M`) : null)); };
    const back = (fn, label) => h(fn ? 'button' : 'div', { class: 'card back', onclick: fn, 'aria-label': label }, '?');
    const strip = id => h('div', { class: `pstrip ${actor === id ? 'active' : ''}`, style: `--c:${id === p0 ? 'var(--pa)' : 'var(--pb)'}` }, h('b', {}, name(id) + (id === uid ? ' ' + t('common.you') : '')),
      actor === id ? h('span', { class: 'tag wait' }, t(id === uid ? 'board.yourTurn' : 'board.hisTurn')) : null,
      online[id] ? null : h('span', { class: 'tag' }, t('common.offline')), h('div', { class: 'budget' }, `${g.budgets[id]}M`), p(`${teamOf(g, id).length}/${half} cartes`));
    const team = id => h('div', { class: 'cards small' }, teamOf(g, id).map(i => card(i, { price: g.prices['c' + i], fresh: g.last?.idx === i })));

    let mid = [];
    if (g.phase === 'rps') {
      const last = g.rps.last, mine = g.rps.choices?.[uid];
      mid = [h('h3', {}, t('board.rpsRound', { n: g.rps.round })), last && !last.winner ? p(t('board.rpsTie', { choice: RPS[last.choices[p0]] })) : null,
        isPlayer ? (mine ? p(t('board.rpsSent')) : h('div', { class: 'row' }, Object.entries(RPS).map(([k, l]) => btn(l, () => run({ type: 'rps', uid, choice: k }), 'primary'))))
          : p(t('board.rpsSpec'))];
    } else if (g.phase === 'rpsWin') {
      const c = g.rps.last.choices;
      mid = [h('h3', {}, t('board.rpsWin', { name: name(g.rps.winner) })), p(`${name(p0)} : ${RPS[c[p0]]} · ${name(p1)} : ${RPS[c[p1]]}`),
        uid === g.rps.winner ? h('div', { class: 'row' }, btn(t('board.iStart'), () => run({ type: 'first', uid, first: uid }), 'primary'), btn(t('board.hesStarts', { name: name(other(uid)) }), () => run({ type: 'first', uid, first: other(uid) })))
          : p(t('board.chooses', { name: name(g.rps.winner) }))];
    } else if (g.phase === 'pick' || g.phase === 'bid') {
      const l = g.last;
      mid = [l ? h('p', { class: 'result', key: g.seq }, t('ev.won', { name: name(l.winner), card: deck[l.idx].name, price: l.price })) : null];
      if (g.phase === 'pick') {
        const mine = uid === g.turn;
        mid.push(h('h3', {}, mine ? t('board.pickMine') : t('board.pickOther', { name: name(g.turn) })),
          h('div', { class: 'cards' }, deck.map((_, i) => g.taken?.['c' + i] != null ? card(i, { price: g.prices['c' + i] }) : back(mine ? () => run({ type: 'pick', uid, idx: i }) : null, t('board.cardN', { n: i + 1 })))));
      } else {
        const b = g.bid, isPicker = uid === g.turn, mine = uid === b.actor, min = b.price == null ? 0 : b.price + 1, max = g.budgets[uid];
        if (bidSeq !== g.seq) { bidVal = min; bidSeq = g.seq; }
        const input = min < max ? skSlider({ label: t('board.bidAria'), min, max, step: 1, value: bidVal, unit: 'M', oninput: v => { bidVal = v; } }) : null; // min = max : rien à choisir
        const cur = () => (input ? Number(input.value) || bidVal : min);
        const setBid = v => { bidVal = Math.max(min, Math.min(max, Math.round(v))); if (input) prop(input, 'value', bidVal); };
        const chip = (l, fn) => h('button', { class: 'chip', type: 'button', onclick: fn }, l);
        const chips = h('div', { class: 'chips' }, chip(t('board.min'), () => setBid(min)), chip('+10', () => setBid(cur() + 10)), chip('+50', () => setBid(cur() + 50)), chip(t('board.all'), () => setBid(max)));
        mid.push(h('div', { class: 'bidzone' }, isPicker ? card(g.pick) : back(null, t('board.hiddenAria')),
          h('div', { class: 'stack' }, h('h3', {}, b.price == null ? t('board.startPrice', { name: name(b.actor) }) : t('board.bidBy', { price: b.price, name: name(b.bidder) })),
            isPicker ? p(t('board.onlyYou')) : p(t('board.hidden')),
            mine ? h('div', { class: 'stack' }, min <= max ? h('div', { class: 'stack' }, input || h('b', {}, `${min}M`), btn(t(b.price == null ? 'board.propose' : 'board.raise'), () => run({ type: 'bid', uid, amount: Math.round(cur()) }), 'primary')) : p(t('board.noBudget', { max })),
              min < max ? chips : null,
              b.price != null ? btn(t('board.fold', { name: name(b.bidder), price: b.price }), () => run({ type: 'fold', uid })) : null) : p(t('board.waitFor', { name: name(b.actor) })))));
      }
    } else { // fin par forfait
      if (isPlayer && !statsSaved) { statsSaved = true; saveStats(uid, g.id, g.forfeit !== uid, 0); }
      mid = [h('h3', {}, t('board.forfeited', { name: name(g.forfeit) })), p(t('board.winForfeit', { name: name(other(g.forfeit)) })),
        room.settings.host === uid ? btn(t('board.backLobby'), onReset, 'primary') : p(t('board.waitHostBack'))];
    }

    const countdown = h('span', { class: 'timer' });
    const showTime = () => { const left = Math.max(0, Math.ceil((g.deadline - serverNow()) / 1000)); countdown.textContent = `${left} s`; countdown.classList.toggle('urgent', left <= 5); };
    if (g.deadline && g.phase !== 'done') {
      showTime(); tick = setInterval(showTime, 250);
      if (isPlayer && online[p0] && online[p1]) // pause : pas d'expiration tant qu'un joueur est hors ligne
        timer = setTimeout(() => run({ type: 'timeout', uid }), Math.max(0, g.deadline - serverNow()) + (uid === actor ? 0 : 1500));
    }
    el.replaceChildren(h('div', { class: 'duel' }, strip(p0), g.deadline && g.phase !== 'done' ? countdown : h('span', { class: 'vs' }, 'VS'), strip(p1)),
      h('div', { class: 'panel stack midzone' }, ...mid.filter(Boolean)),
      h('div', { class: 'teams' }, h('div', {}, h('b', {}, name(p0)), team(p0)), h('div', {}, h('b', {}, name(p1)), team(p1))));
  };
  return {
    el, destroy: () => { clearTimeout(timer); clearInterval(tick); reveal?.destroy(); },
    update(r, o) { room = r; online = o; reveal?.update(r); const k = `${r.game.seq}|${Object.keys(o).sort()}|${Object.keys(r.players || {}).length}`; if (k !== sig) { sig = k; render(); } }
  };
}
