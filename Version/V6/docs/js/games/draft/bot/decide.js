// Décision du bot (fonction pure). Le bot ne reçoit qu'une VUE : cartes déjà remportées (publiques) + sa propre carte
// quand c'est lui qui l'a choisie. Il ne lit jamais les cartes encore cachées ni celles de l'adversaire.
import easy from './easy.js';
import medium from './medium.js';
import hard from './hard.js';

const LEVELS = { easy, medium, hard };
const rnd = Math.random, pickRandom = a => a[Math.floor(rnd() * a.length)];

function view(room, botId) {
  const g = room.game, deck = room.deck;
  return {
    g,
    revealed: Object.keys(g.taken || {}).map(k => deck[+k.slice(1)]),
    myCard: g.phase === 'bid' && g.turn === botId ? deck[g.pick] : null,
    freeIdx: [...Array(room.settings.cards).keys()].filter(i => g.taken?.['c' + i] == null)
  };
}

/** Retourne l'action à jouer pour le bot, ou null s'il n'a rien à faire. */
export function decide(room, botId, level) {
  const S = LEVELS[level] || medium, { g, revealed, myCard, freeIdx } = view(room, botId), half = room.settings.cards / 2;
  if (g.phase === 'rps') return g.rps.choices?.[botId] ? null : { type: 'rps', uid: botId, choice: pickRandom(['r', 'p', 's']) };
  if (g.phase === 'rpsWin') return g.rps.winner === botId ? { type: 'first', uid: botId, first: botId } : null;
  if (g.phase === 'pick') return g.turn === botId ? { type: 'pick', uid: botId, idx: pickRandom(freeIdx) } : null;
  if (g.phase !== 'bid' || g.bid.actor !== botId) return null;

  const budget = g.budgets[botId], slotsLeft = Math.max(1, half - (g.teams?.[botId] || []).length), price = g.bid.price;
  const unit = budget / slotsLeft;                                   // argent disponible par carte restante
  const avg = revealed.length ? revealed.reduce((a, c) => a + c.power, 0) / revealed.length : 4500; // valeur moyenne observée
  const known = !!myCard, jitter = v => v * (1 + S.noise * (rnd() * 2 - 1));
  // Carte connue : estimation bruitée de sa puissance. Carte inconnue : on déduit de la mise de l'adversaire (plus elle est haute, plus la carte est probablement forte).
  const base = known ? myCard.power : avg * Math.min(1.8, Math.max(0.4, Math.sqrt((price ?? unit) / Math.max(unit, 1))));
  const ctx = { budget, price, unit, avg, est: Math.max(100, jitter(base)), known, slotsLeft, rnd };
  const cap = Math.max(0, Math.min(budget, Math.floor(S.maxPay(ctx))));
  if (price === null) return { type: 'bid', uid: botId, amount: Math.max(0, Math.min(budget, Math.round(S.start({ ...ctx, cap })))) };
  if (price + 1 <= cap && S.wantsRaise(ctx)) return { type: 'bid', uid: botId, amount: Math.min(cap, price + Math.max(1, Math.round(S.step(ctx)))) };
  return { type: 'fold', uid: botId };
}
