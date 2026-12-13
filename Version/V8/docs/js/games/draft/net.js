import { ref, update, runTransaction, onValue } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';
import { db } from '../../core/firebase.js';
import { AppError, pname } from '../../core/utils.js';
import { t } from '../../i18n/index.js';
import { sendSystem } from '../../platform/chat.js';
import { loadDeck } from './characters.js';
import { newGame, apply } from './auction.js';

// Horloge serveur : tous les timers se basent dessus, jamais sur l'heure du navigateur.
let offset = 0;
onValue(ref(db, '.info/serverTimeOffset'), s => { offset = s.val() || 0; });
export const serverNow = () => Date.now() + offset;

export async function startGame(code, room) {
  const s = room.settings;
  const players = Object.entries(room.players).filter(([, p]) => p.role === 'player').sort((a, b) => a[1].joinedAt - b[1].joinedAt).map(([id]) => id);
  if (players.length !== 2) throw new AppError(t('err.need2'));
  const deck = await loadDeck(s.universe, s.cards);
  await update(ref(db, `rooms/${code}`), { deck, game: newGame({ players, budget: s.budget, id: String(Date.now()) }), 'settings/status': 'playing' });
  sendSystem(code, 'ev.start');
}

/** Applique une action de façon atomique. Un doublon ou une action périmée est rejeté(e). */
export async function act(code, room, action) {
  const s = room.settings, g = room.game;
  const ctx = { cards: s.cards, timerOn: s.timer.on, sec: s.timer.sec, now: serverNow() };
  const a = { ...action, seq: g.seq };
  const pre = apply(g, a, ctx);
  if (pre.error) throw new AppError(t(pre.error, pre.params));
  const res = await runTransaction(ref(db, `rooms/${code}/game`), cur => {
    if (cur === null) return cur; // cache local vide : Firebase relance avec la vraie valeur
    const r = apply(cur, a, ctx);
    return r.error ? undefined : r.g;
  });
  if (!res.committed) throw new AppError(t('err.stale'));
  const after = res.snapshot.val(), name = id => pname(room.players?.[id]);
  if (after.last && after.last.idx !== g.last?.idx) sendSystem(code, 'ev.won', { name: name(after.last.winner), card: room.deck[after.last.idx].name, price: after.last.price });
  if (after.phase === 'done' && g.phase !== 'done') sendSystem(code, after.forfeit ? 'ev.forfeit' : 'ev.allDealt', after.forfeit ? { name: name(after.forfeit) } : {});
}

export async function resetToLobby(code) {
  await update(ref(db, `rooms/${code}`), { game: null, deck: null, reveal: null, 'settings/status': 'waiting' });
}

/** Déclenche la séquence de révélation une seule fois : tous les clients s'alignent sur le même instant de départ. */
export const ensureReveal = code => runTransaction(ref(db, `rooms/${code}/reveal`), cur => cur ?? { startedAt: serverNow() + 500 }).catch(() => {});

/** Statistiques du profil (une seule prise en compte par partie grâce à lastGame). */
export const saveStats = (uid, gameId, won, total) => runTransaction(ref(db, `users/${uid}/stats`), cur => {
  cur = cur || { games: 0, wins: 0, totalPower: 0, bestTeam: 0 };
  if (cur.lastGame === gameId) return undefined;
  return { games: cur.games + 1, wins: cur.wins + (won ? 1 : 0), totalPower: cur.totalPower + total, bestTeam: Math.max(cur.bestTeam || 0, total), lastGame: gameId };
}).catch(() => {});

/** Note de la partie (0 à 5) enregistrée sur le profil. */
export const saveRating = (uid, gameId, n) => update(ref(db, `users/${uid}/ratings`), { [gameId]: n }).catch(() => {});

/** Écoute directe de l'instant de départ : la révélation ne dépend d'aucun autre écran pour le recevoir. */
export const watchReveal = (code, cb) => onValue(ref(db, `rooms/${code}/reveal`), s => cb(s.val()));
