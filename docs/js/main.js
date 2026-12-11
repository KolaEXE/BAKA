import { isConfigured } from './core/firebase.js';
import { h, friendly, normCode } from './core/utils.js';
import { t } from './i18n/index.js';
import { installPressFlash } from './ui/fx.js';
import { loadSakuga } from './ui/sakuga.js';

const app = document.getElementById('app');
installPressFlash();

if (!isConfigured) {
  app.replaceChildren(h('div', { class: 'setup stack' }, h('h2', {}, t('setup.noConfigTitle')),
    h('p', {}, t('setup.noConfigBody'))));
} else boot();

async function boot() {
  try {
    await loadSakuga(); // composants Sakuga (ou versions simples) définis avant le premier écran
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
