// Fabriques des contrôles Sakuga. Les valeurs initiales sont posées une fois le composant défini : une propriété posée avant
// la mise à niveau de l'élément masquerait l'accesseur de sa classe.
import { t } from '../i18n/index.js';

const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) e.setAttribute(k, v === true ? '' : v);
  e.append(...kids.flat().filter(k => k != null && k !== false));
  return e;
};
export const prop = (e, k, v) => { customElements.whenDefined(e.localName).then(() => { e[k] = v; }); return e; };

export const skInput = ({ label, placeholder, type = 'text', value, name, onenter } = {}) => {
  const e = el('sakuga-input', { label, placeholder, type, name });
  if (value != null) prop(e, 'value', value);
  if (onenter) e.addEventListener('keydown', ev => { if (ev.key === 'Enter') onenter(); });
  return e;
};
export const skToggle = ({ label, checked, onchange } = {}) => {
  const e = el('sakuga-toggle', { label });
  if (checked) prop(e, 'checked', true);
  if (onchange) e.addEventListener('change', () => onchange(e.checked));
  return e;
};
export const skCheckbox = ({ label, checked, onchange } = {}) => {
  const e = el('sakuga-checkbox', {}, label);
  if (checked) prop(e, 'checked', true);
  if (onchange) e.addEventListener('change', () => onchange(e.checked));
  return e;
};
export const skSlider = ({ label, min, max, step = 1, value, unit = '', onchange, oninput } = {}) => {
  const e = el('sakuga-slider', { label, min, max, step, value, unit });
  if (onchange) e.addEventListener('change', () => onchange(Number(e.value)));
  if (oninput) e.addEventListener('input', () => oninput(Number(e.value)));
  return e;
};
export const skRadio = ({ label, options, value, onchange } = {}) => {
  const e = el('sakuga-radio', { label }, options.map(([v, l]) => el('option', { value: v, selected: v === value }, l)));
  if (onchange) e.addEventListener('change', () => onchange(e.value));
  return e;
};
export const skTabs = ({ label, options, selected = 0, onchange } = {}) => {
  const e = el('sakuga-tabs', { label }, options.map(([v, l]) => el('option', { value: v }, l)));
  if (selected) prop(e, 'selected', selected);
  if (onchange) e.addEventListener('change', ev => onchange(ev.detail));
  return e;
};
export const skRating = ({ label, onchange } = {}) => {
  const e = el('sakuga-rating', { label });
  if (onchange) e.addEventListener('change', () => onchange(Number(e.value)));
  return e;
};
export const skProgress = ({ label } = {}) => el('sakuga-progress', { label });
/** Bulle d'aide « ? » : tip('tip.budget'). */
export const tip = key => el('sakuga-tooltip', { text: t(key), label: t('tip.label') });
/** Ligne de formulaire : libellé visible + aide facultative + contrôle. */
export const ctl = (label, control, tipKey) => el('div', { class: 'ctl' }, el('span', { class: 'ctl-l' }, label, tipKey ? tip(tipKey) : null), control);
