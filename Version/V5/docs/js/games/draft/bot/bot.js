import { act } from '../net.js';
import { decide } from './decide.js';

/** Fait jouer le bot depuis le navigateur de l'hôte, avec un petit délai pour que ce soit naturel. */
export function createBotRunner({ code, uid }) {
  let timer = null, key = null, latest = null;
  const clear = () => { clearTimeout(timer); timer = null; };
  return {
    stop: clear,
    update(room) {
      latest = room;
      const bot = Object.entries(room.players || {}).find(([, p]) => p.bot), g = room.game;
      if (!bot || !g || g.phase === 'done' || room.settings.host !== uid || !g.players.includes(bot[0])) { clear(); key = null; return; }
      if (key === g.seq) return; // une seule décision par état
      key = g.seq; clear();
      const move = decide(room, bot[0], bot[1].level);
      if (!move) return;
      timer = setTimeout(() => { if (latest.game?.seq === g.seq) act(code, latest, move).catch(console.warn); }, 900 + Math.random() * 1600);
    }
  };
}
