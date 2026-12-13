// Structure de la base (voir README) :
//   users/{uid}                      profil + stats
//   lobby/{code}                     annuaire des rooms (true) : évite de télécharger les rooms entières pour les lister
//   rooms/{code}/settings            paramètres, statut, hôte
//   rooms/{code}/players/{uid}       nom, rôle, joinedAt, online (présence), bot/level
//   rooms/{code}/chat/{id}           messages et événements
//   rooms/{code}/game | deck | reveal   la partie en cours
import { ref, get, set, update, remove, onValue, runTransaction, onDisconnect } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';
import { db } from '../core/firebase.js';
import { AppError, genCode, sha256, pname } from '../core/utils.js';
import { t } from '../i18n/index.js';
import { GRACE_EMPTY_MS, HOST_GRACE_MS, ABSENT_MS, FORFEIT_MS } from '../config/constants.js';
import { sendSystem } from './chat.js';
import { act } from '../games/draft/net.js';

const roomRef = c => ref(db, `rooms/${c}`);
const indexRef = c => ref(db, `lobby/${c}`);
const deleteRoom = c => Promise.all([remove(roomRef(c)), remove(indexRef(c))]);

/** Crée une room. Le code est réservé par transaction : deux créations ne peuvent pas entrer en collision. */
export async function createRoom(user, name, form) {
  const settings = {
    name: form.name || `${name}`, universe: form.universe, cards: form.cards, budget: form.budget, maxPlayers: 2, spectators: form.spectators,
    isPublic: form.isPublic, passHash: form.password ? await sha256(form.password) : null, timer: { on: form.timerOn, sec: form.timerSec },
    status: 'waiting', host: user.uid, createdAt: Date.now()
  };
  for (let i = 0; i < 8; i++) {
    const code = genCode();
    const res = await runTransaction(roomRef(code), cur => cur === null
      ? { settings, players: { [user.uid]: { name, role: 'player', joinedAt: Date.now() } } } : undefined);
    if (res.committed) { await set(indexRef(code), true); sendSystem(code, 'ev.created', { name }); return code; }
  }
  throw new AppError(t('err.roomCode'));
}

/** Rejoint une room. L'ajout est transactionnel : une room pleine ne peut jamais dépasser sa capacité. */
export async function joinRoom(user, name, code, { asSpectator = false, password = '' } = {}) {
  const [sSnap, pSnap] = await Promise.all([get(ref(db, `rooms/${code}/settings`)), get(ref(db, `rooms/${code}/players`))]);
  if (!sSnap.exists()) throw new AppError(t('err.roomNotFound', { code }));
  const settings = sSnap.val(), players = pSnap.val() || {};
  if (players[user.uid]) { await update(ref(db, `rooms/${code}/players/${user.uid}`), { name }); return players[user.uid].role; }
  if (settings.passHash && settings.passHash !== await sha256(password)) throw new AppError(t('err.badPass'));
  const wantsPlayer = !asSpectator && settings.status === 'waiting';
  let role = null;
  const res = await runTransaction(ref(db, `rooms/${code}/players`), cur => {
    cur = cur || {};
    const count = Object.values(cur).filter(p => p.role === 'player').length;
    role = wantsPlayer && count < settings.maxPlayers ? 'player' : 'spectator';
    if (role === 'spectator' && !settings.spectators) { role = null; return undefined; }
    cur[user.uid] = { name, role, joinedAt: Date.now() };
    return cur;
  });
  if (!res.committed) throw new AppError(t(settings.status === 'waiting' ? 'err.full' : 'err.started'));
  sendSystem(code, role === 'player' ? 'ev.joinPlayer' : 'ev.joinSpec', { name });
  return role;
}

/** Présence = players/{uid}/online. Passe à false toute seule à la déconnexion (onDisconnect) et se rétablit à la reconnexion. */
export function connectPresence(code, uid) {
  const p = ref(db, `rooms/${code}/players/${uid}/online`);
  const off = onValue(ref(db, '.info/connected'), s => {
    if (s.val() !== true) return;
    onDisconnect(p).set(false).then(() => set(p, true)).catch(() => {});
  });
  // Les règles refusent d'écrire `online` si le joueur n'existe plus : pas de membre « fantôme » après un départ.
  return () => { off(); onDisconnect(p).cancel().catch(() => {}); set(p, false).catch(() => {}); };
}

/** Quitte volontairement. Dernier humain = room supprimée. Si l'hôte part, le plus ancien membre restant devient hôte. */
export async function leaveRoom(code, uid) {
  const snap = await get(roomRef(code));
  if (!snap.exists()) return;
  const full = snap.val(), { settings, players = {} } = full;
  if (settings.status === 'playing' && full.game && full.game.phase !== 'done' && full.game.players.includes(uid)) // quitter en pleine partie = forfait
    await act(code, full, { type: 'forfeit', uid, loser: uid }).catch(() => {});
  const rest = Object.entries(players).filter(([id, p]) => id !== uid && !p.bot).sort((a, b) => a[1].joinedAt - b[1].joinedAt);
  if (!rest.length) return deleteRoom(code);
  await remove(ref(db, `rooms/${code}/players/${uid}`));
  sendSystem(code, 'ev.left', { name: pname(players[uid]) });
  if (settings.host === uid) await update(ref(db, `rooms/${code}/settings`), { host: (rest.find(([, p]) => p.role === 'player') || rest[0])[0] });
}

/** Modifie les paramètres (hôte). `password` : texte = nouveau mot de passe, '' = retirer. */
export async function updateSettings(code, patch) {
  const { password, ...upd } = patch;
  if (password !== undefined) upd.passHash = password ? await sha256(password) : null;
  await update(ref(db, `rooms/${code}/settings`), upd);
}
export const setSetting = (code, key, value) => update(ref(db, `rooms/${code}/settings`), { [key]: value });

/** Écoute la room SANS le chat (qui a son propre flux) : un message ne redessine plus la partie. Appelle cb(null) si la room n'existe plus. */
export function watchRoom(code, cb) {
  const keys = ['settings', 'players', 'game', 'deck', 'reveal'], parts = {}, loaded = new Set();
  const offs = keys.map(k => onValue(ref(db, `rooms/${code}/${k}`), s => {
    parts[k] = s.val(); loaded.add(k);
    if (loaded.size === keys.length) cb(parts.settings ? { ...parts, players: parts.players || {} } : null);
  }));
  return () => offs.forEach(off => off());
}
/** true/false : le navigateur est-il connecté à Firebase ? (bandeau de reconnexion) */
export const watchConnection = cb => onValue(ref(db, '.info/connected'), s => cb(s.val() === true));

/**
 * Liste temps réel des rooms pour l'accueil : on lit l'annuaire `lobby`, puis seulement settings + players de chaque room
 * (jamais le chat ni la partie). Nettoie aussi les rooms vides après un délai de grâce.
 */
export function watchHub(cb) {
  const rooms = new Map();
  const emit = () => {
    const list = [];
    for (const [code, r] of rooms) {
      if (r.settings === undefined || r.players === undefined) continue; // les deux lectures doivent être arrivées avant de juger une room vide
      if (r.settings === null) { remove(indexRef(code)); continue; }      // entrée d'annuaire orpheline
      const on = Object.values(r.players).filter(p => p.online && !p.bot);
      list.push({ code, ...r.settings, hasPass: !!r.settings.passHash, players: on.filter(p => p.role === 'player').length, specs: on.filter(p => p.role === 'spectator').length });
    }
    cb(list); list.forEach(sweep);
  };
  const stopIndex = onValue(ref(db, 'lobby'), s => {
    const codes = new Set(Object.keys(s.val() || {}));
    for (const code of codes) if (!rooms.has(code)) {
      const r = {};
      const a = onValue(ref(db, `rooms/${code}/settings`), x => { r.settings = x.val(); emit(); });
      const b = onValue(ref(db, `rooms/${code}/players`), x => { r.players = x.val() || {}; emit(); });
      r.off = () => { a(); b(); }; rooms.set(code, r);
    }
    for (const [code, r] of rooms) if (!codes.has(code)) { r.off(); rooms.delete(code); }
    emit();
  });
  return () => { stopIndex(); rooms.forEach(r => r.off()); rooms.clear(); };
}
function sweep(r) {
  const empty = r.players + r.specs === 0, s = ref(db, `rooms/${r.code}/settings`);
  if (!empty && r.emptySince) update(s, { emptySince: null });
  else if (empty && !r.emptySince) update(s, { emptySince: Date.now() });
  else if (empty && Date.now() - r.emptySince > GRACE_EMPTY_MS) deleteRoom(r.code);
}

export const BOT_LEVELS = ['easy', 'medium', 'hard'];
/** Ajoute un bot comme 2e joueur (une seule place, transactionnelle). Il joue depuis le navigateur de l'hôte. */
export async function addBot(code, level) {
  const id = 'bot_' + Math.random().toString(36).slice(2, 7);
  const res = await runTransaction(ref(db, `rooms/${code}/players`), cur => {
    cur = cur || {};
    if (Object.values(cur).filter(p => p.role === 'player').length >= 2) return undefined;
    cur[id] = { name: 'Bot', role: 'player', bot: true, level, joinedAt: Date.now() };
    return cur;
  });
  if (!res.committed) throw new AppError(t('err.noBotSpace'));
  sendSystem(code, 'ev.botJoin', { level });
}
export const removeBot = (code, id) => remove(ref(db, `rooms/${code}/players/${id}`));

/**
 * Maintenance de la room, exécutée par UN seul client (le plus ancien humain en ligne) :
 *  - hôte hors ligne depuis HOST_GRACE_MS -> transfert au plus ancien joueur en ligne ;
 *  - membre hors ligne depuis ABSENT_MS (room en attente) -> retiré pour libérer sa place ;
 *  - joueur hors ligne depuis FORFEIT_MS en pleine partie -> forfait.
 */
export function createMaintainer(code, uid) {
  let room = null, online = {}, sig = '', timers = [];
  const clear = () => { timers.forEach(clearTimeout); timers = []; };
  const byAge = () => Object.entries(room?.players || {}).filter(([id, p]) => online[id] && !p.bot).sort((a, b) => a[1].joinedAt - b[1].joinedAt);
  const leader = () => byAge()[0]?.[0];
  const plan = () => {
    clear();
    if (!room || leader() !== uid) return;
    const { settings: s, players = {} } = room;
    if (!online[s.host]) timers.push(setTimeout(() => takeOverHost(s.host).catch(console.warn), HOST_GRACE_MS));
    if (s.status === 'waiting') for (const id of Object.keys(players))
      if (id !== s.host && !online[id]) timers.push(setTimeout(() => dropAbsent(id).catch(console.warn), ABSENT_MS));
    if (s.status === 'playing' && room.game && room.game.phase !== 'done') for (const id of room.game.players)
      if (!online[id]) timers.push(setTimeout(() => forfeitAbsent(id).catch(console.warn), FORFEIT_MS));
  };
  async function takeOverHost(old) {
    if (online[old] || room?.settings.host !== old || leader() !== uid) return;
    const next = (byAge().find(([, p]) => p.role === 'player') || byAge()[0])[0];
    const res = await runTransaction(ref(db, `rooms/${code}/settings/host`), cur => (cur === old ? next : undefined));
    if (res.committed) sendSystem(code, 'ev.newHost', { name: pname(room.players[next]) });
  }
  async function dropAbsent(id) {
    if (online[id] || !room?.players?.[id] || leader() !== uid) return;
    const name = pname(room.players[id]);
    await remove(ref(db, `rooms/${code}/players/${id}`));
    sendSystem(code, 'ev.dropped', { name });
  }
  async function forfeitAbsent(id) {
    if (online[id] || leader() !== uid || !room?.game || room.game.phase === 'done') return;
    await act(code, room, { type: 'forfeit', uid, loser: id });
  }
  return {
    update(r, o) {
      room = r; online = o;
      const next = r ? `${r.settings.host}|${r.settings.status}|${r.game?.phase}|${leader()}|${Object.keys(r.players || {}).filter(id => !o[id]).sort()}` : '';
      if (next !== sig) { sig = next; plan(); }
    },
    stop: clear
  };
}
