// Appariement personnage AniList <-> puissance. Pur et testable : aucune dépendance réseau.
// AniList écrit « Luffy Monkey », « Gokuu Son », « Toushirou » (voyelles longues doublées) : on compare donc sans ordre, sans initiales isolées
// (« D. ») et en repliant les voyelles longues (ou/oo -> o, uu -> u).
const fold = w => w.replace(/ou/g, 'o').replace(/oo/g, 'o').replace(/uu/g, 'u');
export const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/)
  .filter(w => w && (w.length > 1 || /\d/.test(w))).map(fold);
export const tokens = s => norm(s).sort().join(' ');

export function makeIndex(power, nodes) {
  const entries = Object.entries(power).map(([name, v]) => ({ name, v, toks: norm(name) }));
  const exact = new Map(entries.map(e => [[...e.toks].sort().join(' '), e]));
  const freq = new Map();                                   // combien de personnages populaires portent chaque mot
  for (const n of nodes) for (const w of new Set(norm(n.name.full))) freq.set(w, (freq.get(w) || 0) + 1);
  const owners = new Map();                                 // combien de clés de puissance contiennent chaque mot
  for (const e of entries) for (const w of new Set(e.toks)) owners.set(w, [...(owners.get(w) || []), e]);
  return { entries, exact, freq, owners };
}
/**
 * 1) mêmes mots (ordre libre, nom complet ou alias)
 * 2) la clé contient tous les mots du nom (2 mots ou plus) : « Monkey D. Luffy » pour « Luffy Monkey »
 * 3) un nom contient tous les mots d'une clé de 2 mots ou plus
 * 4) clé d'un seul mot, si elle ne désigne qu'un personnage populaire
 * 5) nom d'un seul mot (« Garp », « Levi »), si une seule clé le contient
 */
export function findPower(node, { entries, exact, freq, owners }) {
  const names = [node.name.full, ...(node.name.alternative || [])];
  for (const n of names) { const e = exact.get(tokens(n)); if (e) return e; }
  const sets = names.map(n => new Set(norm(n))), full = new Set(norm(node.name.full)), fullArr = norm(node.name.full);
  for (const e of entries) if (fullArr.length >= 2 && fullArr.every(w => e.toks.includes(w))) return e;
  let best = null;
  for (const e of entries) if (e.toks.length >= 2 && sets.some(s => e.toks.every(w => s.has(w))) && (!best || e.toks.length > best.toks.length)) best = e;
  if (best) return best;
  for (const e of entries) if (e.toks.length === 1 && full.has(e.toks[0]) && freq.get(e.toks[0]) === 1) return e;
  if (fullArr.length === 1 && owners.get(fullArr[0])?.length === 1) return owners.get(fullArr[0])[0];
  return null;
}
