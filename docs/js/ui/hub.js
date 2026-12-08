import { h, toast, friendly, cleanName, normCode } from '../core/utils.js';
import { t } from '../i18n/index.js';
import { signInGoogle, saveName } from '../core/auth.js';
import { UNIVERSES, DEFAULTS, universeLabel } from '../config/constants.js';
import { createRoom, joinRoom, watchHub } from '../platform/rooms.js';
import { langSelect } from './lang.js';
import { BUILD } from '../config/constants.js';

export function renderHub(root, ctx, nav) {
  const { user, profile } = ctx;
  const nameIn = h('input', { type: 'text', id: 'pseudo', maxlength: 20, value: profile.name, placeholder: 'Guest1234' });
  const getName = () => cleanName(nameIn.value) || profile.name;
  const codeIn = h('input', { type: 'text', id: 'code', maxlength: 5, placeholder: t('hub.codePh'), autocomplete: 'off' });
  const list = h('div', { class: 'rooms' }, h('p', { class: 'empty' }, t('hub.loadingRooms')));
  const fUni = h('select', { 'aria-label': t('hub.filterUniverse') }, h('option', { value: '' }, t('hub.allUniverses')), UNIVERSES.map(u => h('option', { value: u.id }, universeLabel(u.id))));
  const fStat = h('select', { 'aria-label': t('hub.filterStatus') }, h('option', { value: '' }, t('hub.allStatus')), h('option', { value: 'waiting' }, t('status.waiting')), h('option', { value: 'playing' }, t('status.playing')));
  let rooms = [];

  const persistName = async () => { const n = getName(); ctx.profile.name = n; try { await saveName(user.uid, n); } catch { /* le pseudo reste local */ } return n; };
  const go = code => { ctx.profile.name = getName(); nav(`/room/${code}`); }; // mot de passe et pseudo se saisissent sur l'écran de la room

  const draw = () => {
    const shown = rooms.filter(r => r.isPublic && r.players + r.specs > 0 && (!fUni.value || r.universe === fUni.value) && (!fStat.value || r.status === fStat.value));
    list.replaceChildren(...(shown.length ? shown.map(r => h('div', { class: 'room' },
      h('div', {}, h('b', {}, r.name), ' ', r.hasPass ? h('span', { class: 'tag' }, t('dlg.password')) : null,
        h('div', { class: 'muted' }, t('hub.roomInfo', { uni: universeLabel(r.universe), players: r.players, max: r.maxPlayers, specs: r.specs }))),
      h('div', { class: 'row' }, h('span', { class: `tag ${r.status === 'waiting' ? 'wait' : 'live'}` }, t('status.' + r.status)),
        h('button', { class: 'btn small primary', onclick: () => go(r.code) }, t('hub.join')))))
      : [h('p', { class: 'empty' }, t('hub.noRooms'))]));
  };
  fUni.onchange = fStat.onchange = draw;
  const stop = watchHub(r => { rooms = r; draw(); });

  const googleBtn = h('button', { class: 'btn small', onclick: async () => {
    try { await signInGoogle(); toast(t('auth.googleOk')); location.reload(); } catch (e) { toast(friendly(e), 'error'); }
  } }, user.isAnonymous ? t('auth.google') : t('auth.googleLinked'));
  googleBtn.disabled = !user.isAnonymous;

  const dlg = createDialog(async form => {
    const n = await persistName();
    const code = await createRoom(user, n, form);
    nav(`/room/${code}`);
  });

  root.replaceChildren(h('div', { class: 'wrap' },
    h('header', { class: 'top' }, h('a', { class: 'logo', href: '#/' }, 'BAKA'),
      h('div', { class: 'me' }, langSelect(), h('a', { class: 'btn small', href: '#/classement' }, t('nav.leaderboard')), h('label', { class: 'muted', for: 'pseudo' }, t('hub.nickname')), nameIn, googleBtn)),
    h('div', { class: 'grid' },
      h('section', { class: 'panel stack hero' },
        h('h2', {}, 'Draft'),
        h('p', { class: 'muted' }, t('hub.tagline')),
        h('ol', { class: 'steps' }, ['hub.step1', 'hub.step2', 'hub.step3'].map(k => h('li', {}, t(k)))),
        h('button', { class: 'btn primary', onclick: () => dlg.showModal() }, t('hub.create')),
        h('div', { class: 'field' }, h('label', { for: 'code' }, h('span', {}, t('hub.joinByCode'))), codeIn),
        h('button', { class: 'btn', onclick: () => { const c = normCode(codeIn.value); c.length === 5 ? go(c) : toast(t('hub.codeLen'), 'error'); } }, t('hub.join'))),
      h('section', { class: 'panel' }, h('h2', {}, t('hub.publicRooms')), h('div', { class: 'filters' }, fUni, fStat), list)),
    h('footer', { class: 'foot' }, `BAKA · ${BUILD}`), dlg));
  return () => stop();
}

function createDialog(onSubmit) {
  const f = (label, input) => h('label', { class: 'field' }, h('span', {}, label), input);
  const ck = (label, checked = false) => { const i = h('input', { type: 'checkbox', checked }); return [i, h('label', { class: 'check' }, i, label)]; };
  const name = h('input', { type: 'text', maxlength: 30, placeholder: t('dlg.namePh') });
  const uni = h('select', {}, UNIVERSES.map(u => h('option', { value: u.id }, universeLabel(u.id))));
  const cards = h('input', { type: 'number', min: 4, max: 40, step: 2, value: DEFAULTS.cards });
  const budget = h('input', { type: 'number', min: 10, max: 100000, step: 10, value: DEFAULTS.budget });
  const [specI, specL] = ck(t('dlg.spectators'), true);
  const [pubI, pubL] = ck(t('dlg.public'), true);
  const [timI, timL] = ck(t('dlg.timer'));
  const sec = h('input', { type: 'number', min: 10, max: 120, value: DEFAULTS.timerSec });
  const pass = h('input', { type: 'password', maxlength: 30, placeholder: t('dlg.optional'), autocomplete: 'new-password' });
  const err = h('p', { role: 'alert', style: 'color:var(--bad);margin:0' });
  const submit = h('button', { class: 'btn primary', type: 'submit' }, t('dlg.submit'));
  const dlg = h('dialog', {}, h('form', { class: 'stack', onsubmit: async e => {
    e.preventDefault(); err.textContent = '';
    const c = +cards.value, b = +budget.value;
    if (!Number.isInteger(c) || c < 4 || c % 2) return err.textContent = t('dlg.errCards');
    if (!Number.isInteger(b) || b < 10) return err.textContent = t('dlg.errBudget');
    submit.disabled = true; submit.textContent = t('dlg.creating');
    try { await onSubmit({ name: name.value.trim(), universe: uni.value, cards: c, budget: b, spectators: specI.checked, isPublic: pubI.checked,
      password: pass.value, timerOn: timI.checked, timerSec: Math.min(120, Math.max(10, +sec.value || 30)) }); }
    catch (x) { err.textContent = friendly(x); submit.disabled = false; submit.textContent = t('dlg.submit'); }
  } },
    h('h2', {}, t('dlg.title')), f(t('dlg.name'), name), f(t('dlg.universe'), uni),
    h('div', { class: 'row' }, f(t('dlg.cards'), cards), f(t('dlg.budget'), budget)),
    f(t('dlg.players'), h('input', { type: 'text', value: t('dlg.playersVal'), disabled: true })),
    specL, pubL, timL, f(t('dlg.timerSec'), sec), f(t('dlg.password'), pass), err,
    h('div', { class: 'row between' }, h('button', { class: 'btn', type: 'button', onclick: () => dlg.close() }, t('common.cancel')), submit)));
  return dlg;
}
