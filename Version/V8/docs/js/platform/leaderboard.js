import { ref, get } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';
import { db } from '../core/firebase.js';

/** Classement : victoires, puis meilleure équipe. Lecture complète des profils (groupe d'amis : volume négligeable). */
export async function loadLeaderboard() {
  const snap = await get(ref(db, 'users')), rows = [];
  snap.forEach(c => { const u = c.val(), s = u.stats; if (s?.games > 0) rows.push({ uid: c.key, name: u.name || 'Joueur', ...s }); });
  return rows.sort((a, b) => b.wins - a.wins || (b.bestTeam || 0) - (a.bestTeam || 0));
}
