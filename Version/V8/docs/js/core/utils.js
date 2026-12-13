import { t } from '../i18n/index.js';
/** Crée un élément DOM : h('div', {class:'x', onclick:fn}, enfants…) */
export const h = (tag, props = {}, ...kids) => {
  // Les boutons .btn deviennent des <sakuga-button> : « primary » = bouton principal, sinon variante discrète.
  if (tag === 'button' && /\bbtn\b/.test(props?.class || '')) {
    const c = props.class;
    props = { ...props, class: /\bsmall\b/.test(c) ? 'small' : '', ...(/\bprimary\b/.test(c) ? {} : { variant: 'secondary' }) };
    tag = 'sakuga-button';
  }
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat().filter(k => k != null && k !== false));
  return e;
};
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sans 0/O/1/I pour éviter les confusions
export const genCode = () => Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
export const guestName = () => 'Guest' + (1000 + Math.floor(Math.random() * 9000));
export const cleanName = s => (s || '').trim().replace(/\s+/g, ' ').slice(0, 20);
export const normCode = s => (s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
export async function sha256(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
/** Notification : composant <sakuga-toast> (créé à la demande), message lu à voix haute par les lecteurs d'écran. */
export function toast(msg, kind = 'info') {
  let el = document.querySelector('sakuga-toast');
  if (!el) { el = document.createElement('sakuga-toast'); document.body.append(el); }
  el.setAttribute('duration', kind === 'error' ? '5' : '2.6');
  el.classList.toggle('error', kind === 'error');
  customElements.whenDefined('sakuga-toast').then(() => el.show(msg));
}
export class AppError extends Error {}
/** Message lisible dans la langue de l'utilisateur. */
export const friendly = e => e instanceof AppError ? e.message
  : /permission_denied/i.test(e?.code + e?.message) ? t('err.permission')
  : e?.code === 'auth/popup-closed-by-user' ? t('err.googleCancelled')
  : t('err.generic', { msg: e?.message || e });
/** Nom affiché d'un membre de la room (les bots sont nommés dans la langue de chacun). */
export const pname = p => (!p ? t('common.player') : p.bot ? `${t('bot.name')} ${t('level.' + p.level)}` : p.name);
