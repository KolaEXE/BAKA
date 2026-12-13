// Internationalisation : t('clé', {param}) ; langue mémorisée dans le navigateur, détectée au premier lancement.
import fr from './fr.js';
import en from './en.js';
import de from './de.js';
import it from './it.js';
import es from './es.js';

const DICTS = { fr, en, de, it, es };
export const LANGS = [
  { id: 'fr', label: 'Français', locale: 'fr-FR' }, { id: 'en', label: 'English', locale: 'en-US' }, { id: 'de', label: 'Deutsch', locale: 'de-DE' },
  { id: 'it', label: 'Italiano', locale: 'it-IT' }, { id: 'es', label: 'Español', locale: 'es-ES' }
];
const KEY = 'baka.lang', hasDom = typeof document !== 'undefined';
const detect = () => {
  try { const s = localStorage.getItem(KEY); if (DICTS[s]) return s; } catch { /* stockage indisponible */ }
  const n = (typeof navigator !== 'undefined' && navigator.language || 'fr').slice(0, 2);
  return DICTS[n] ? n : 'fr';
};
let lang = detect();
if (hasDom) document.documentElement.lang = lang;

export const getLang = () => lang;
export const locale = () => LANGS.find(l => l.id === lang).locale;
export const num = n => Math.round(n).toLocaleString(locale());
export function setLang(l) {
  if (!DICTS[l]) return;
  lang = l;
  try { localStorage.setItem(KEY, l); } catch { /* ignoré */ }
  if (hasDom) { document.documentElement.lang = l; window.dispatchEvent(new Event('langchange')); }
}
/** Traduit une clé. Repli : français, puis la clé elle-même. {param} est remplacé ; `level` (easy/medium/hard) est traduit automatiquement. */
export function t(key, p = {}) {
  const s = DICTS[lang][key] ?? fr[key] ?? key;
  if (p.level) p = { ...p, level: t('level.' + p.level) };
  return s.replace(/\{(\w+)\}/g, (_, k) => p[k] ?? '');
}
