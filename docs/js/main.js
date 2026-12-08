import { isConfigured } from './core/firebase.js';
import { h, friendly, normCode } from './core/utils.js';
import { t } from './i18n/index.js';
import { SAKUGA_FX } from './config/constants.js';
import { installPressFlash } from './ui/fx.js';

const app = document.getElementById('app');
installPressFlash();
// Effets canvas du site Sakuga (facultatif) : script classique, chargé seulement si SAKUGA_FX est activé (voir README).
if (SAKUGA_FX) { const s = document.createElement('script'); s.src = 'vendor/button.js'; s.onload = () => document.documentElement.classList.add('has-fx'); document.head.append(s); }

if (!isConfigured) {
  app.replaceChildren(h('div', { class: 'setup stack' }, h('h2', {}, t('setup.noConfigTitle')),
    h('p', {}, t('setup.noConfigBody'))));
} else boot();

async function boot() {
  try {
    const { whenUser, loadProfile } = await import('./core/auth.js');
    const { renderHub } = await import('./ui/hub.js');
    const { renderLobby } = await import('./ui/lobby.js');
    const { renderLeaderboard } = await import('./ui/leaderboard.js');
    const user = await whenUser();
    const ctx = { user, profile: await loadProfile(user) };
    const nav = path => { location.hash = '#' + path; };
    let cleanup = null;
    // Routes : #/ (hub), #/classement, #/room/CODE (lien d'invitation = entrée directe dans la room)
    const route = () => {
      cleanup?.(); cleanup = null;
      const [, page, arg] = location.hash.slice(1).split('/'), code = normCode(arg);
      cleanup = page === 'classement' ? renderLeaderboard(app, ctx, nav) : page === 'room' && code ? renderLobby(app, ctx, code, nav) : renderHub(app, ctx, nav);
    };
    addEventListener('hashchange', route);
    addEventListener('langchange', route); // changer de langue redessine l'écran courant
    route();
  } catch (e) {
    app.replaceChildren(h('div', { class: 'setup stack' }, h('h2', {}, t('setup.connFailTitle')), h('p', {}, friendly(e)),
      h('p', { class: 'muted' }, t('setup.connFailHint'))));
  }
}
