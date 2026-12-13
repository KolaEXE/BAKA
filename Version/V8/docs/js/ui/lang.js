import { h } from '../core/utils.js';
import { t, LANGS, getLang, setLang } from '../i18n/index.js';

/** Sélecteur de langue. Le changement redessine l'écran courant (événement « langchange » écouté dans main.js). */
export function langSelect() {
  const s = h('select', { class: 'langsel', 'aria-label': t('lang.label') }, LANGS.map(l => h('option', { value: l.id, selected: l.id === getLang() }, l.label)));
  s.onchange = () => setLang(s.value);
  return s;
}
