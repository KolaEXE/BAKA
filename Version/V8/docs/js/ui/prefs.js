import { h } from '../core/utils.js';
import { t, LANGS, getLang, setLang } from '../i18n/index.js';
import { skToggle } from './controls.js';

const KEY = 'baka.theme';
export const getTheme = () => document.documentElement.dataset.theme || 'light';
export function setTheme(mode) {
  document.documentElement.dataset.theme = mode;
  try { localStorage.setItem(KEY, mode); } catch { /* ignoré */ }
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', mode === 'dark' ? '#12102b' : '#eeecff');
}
/** Langue + mode sombre. Le changement de langue redessine l'écran courant (événement « langchange » écouté dans main.js). */
export function prefs() {
  const sel = h('select', { class: 'langsel', 'aria-label': t('lang.label') }, LANGS.map(l => h('option', { value: l.id, selected: l.id === getLang() }, l.label)));
  sel.onchange = () => setLang(sel.value);
  return h('div', { class: 'prefs' }, sel, h('span', { class: 'moon', 'aria-hidden': 'true' }, '🌙'),
    skToggle({ label: t('theme.dark'), checked: getTheme() === 'dark', onchange: v => setTheme(v ? 'dark' : 'light') }));
}
