// Appariement personnage AniList <-> puissance. Pur et testable : aucune dépendance réseau.
export const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
export const tokens = s => norm(s).sort().join(' ');

export function makeIndex(power, nodes) {
  const entries = Object.entries(power).map(([name, v]) => ({ name, v, toks: norm(name) }));
  const exact = new Map(entries.map(e => [[...e.toks].sort().join(' '), e]));
  const freq = new Map();                                   // combien de personnages populaires portent chaque mot
  for (const n of nodes) for (const w of new Set(norm(n.name.full))) freq.set(w, (freq.get(w) || 0) + 1);
  return { entries, exact, freq };
}
/** 1) mêmes mots (ordre libre, nom complet ou alias) · 2) clé de 2 mots ou plus contenue dans un nom · 3) clé d'un seul mot, si elle ne désigne qu'un personnage. */
export function findPower(node, { entries, exact, freq }) {
  const names = [node.name.full, ...(node.name.alternative || [])];
  for (const n of names) { const e = exact.get(tokens(n)); if (e) return e; }
  const sets = names.map(n => new Set(norm(n))), full = new Set(norm(node.name.full));
  let best = null;
  for (const e of entries) if (e.toks.length >= 2 && sets.some(s => e.toks.every(w => s.has(w))) && (!best || e.toks.length > best.toks.length)) best = e;
  if (best) return best;
  for (const e of entries) if (e.toks.length === 1 && full.has(e.toks[0]) && freq.get(e.toks[0]) === 1) return e;
  return null;
}
