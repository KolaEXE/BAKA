import { h, toast, friendly, cleanName, normCode } from '../core/utils.js';
import { t } from '../i18n/index.js';
import { signInGoogle, saveName } from '../core/auth.js';
import { UNIVERSES, DEFAULTS, universeLabel, BUILD } from '../config/constants.js';
import { createRoom, watchHub } from '../platform/rooms.js';
import { prefs } from './prefs.js';
import { skInput, skToggle, skSlider, skTabs, ctl, tip } from './controls.js';

export function renderHub(root, ctx, nav) {
  const { user, profile } = ctx;
  const nameIn = skInput({ label: t('hub.nickname'), value: profile.name });
  const getName = () => cleanName(nameIn.value) || profile.name;
  const go = code => { ctx.profile.name = getName(); nav(`/room/${code}`); }; // mot de passe et pseudo se saisissent sur l'écran de la room
  const joinByCode = () => { const c = normCode(codeIn.value); c.length === 5 ? go(c) : toast(t('hub.codeLen'), 'error'); };
  const codeIn = skInput({ label: t('hub.joinByCode'), placeholder: t('hub.codePh'), onenter: joinByCode });
  const list = h('div', { class: 'rooms' }, h('p', { class: 'empty' }, t('hub.loadingRooms')));
  const fUni = h('select', { 'aria-label': t('hub.filterUniverse') }, h('option', { value: '' }, t('hub.allUniverses')), UNIVERSES.map(u => h('option', { value: u.id }, universeLabel(u.id))));
  let rooms = [], status = 'all';
  const fStat = skTabs({ label: t('hub.filterStatus'), options: [['all', t('tab.all')], ['waiting', t('status.waiting')], ['playing', t('status.playing')]], onchange: d => { status = d.value; draw(); } });

  const persistName = async () => { const n = getName(); ctx.profile.name = n; try { await saveName(user.uid, n); } catch { /* le pseudo reste local */ } return n; };
  const draw = () => {
    const shown = rooms.filter(r => r.isPublic && r.players + r.specs > 0 && (!fUni.value || r.universe === fUni.value) && (status === 'all' || r.status === status));
    list.replaceChildren(...(shown.length ? shown.map(r => h('div', { class: 'room' },
      h('div', {}, h('b', {}, r.name), ' ', r.hasPass ? h('span', { class: 'tag' }, t('dlg.password')) : null,
        h('div', { class: 'muted' }, t('hub.roomInfo', { uni: universeLabel(r.universe), players: r.players, max: r.maxPlayers, specs: r.specs }))),
      h('div', { class: 'row' }, h('span', { class: `tag ${r.status === 'waiting' ? 'wait' : 'live'}` }, t('status.' + r.status)),
        h('button', { class: 'btn small primary', onclick: () => go(r.code) }, t('hub.join')))))
      : [h('p', { class: 'empty' }, t('hub.noRooms'))]));
  };
  fUni.onchange = draw;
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

  const heroArt = h('div', { class: 'hero-art', 'aria-hidden': 'true' },
    h('span', { class: 'art-kicker' }, 'BAKA / 01'),
    h('div', { class: 'art-orbit' }),
    h('div', { class: 'art-card art-card-back' }, h('span', {}, '影'), h('i', {})),
    h('div', { class: 'art-card art-card-front' }, h('small', {}, 'ANIME DRAFT'), h('b', {}, '???'), h('span', {}, 'POWER UNKNOWN')),
    h('span', { class: 'art-sfx' }, 'ドン!'),
    h('span', { class: 'art-caption' }, 'PICK · BID · REVEAL'));

  root.replaceChildren(h('div', { class: 'wrap hub-wrap' },
    h('header', { class: 'top site-header' },
      h('a', { class: 'logo', href: '#/', 'aria-label': 'BAKA' }, h('span', { class: 'logo-mark' }, 'B'), 'BAKA'),
      h('div', { class: 'header-actions' }, h('a', { class: 'btn small leaderboard-link', href: '#/classement' }, t('nav.leaderboard')), prefs())),
    h('main', { class: 'hub-main' },
      h('section', { class: 'hub-hero' },
        h('div', { class: 'hero-copy' },
          h('span', { class: 'eyebrow' }, 'DRAFT  /  ANIME × MANGA'),
          h('h1', {}, t('hub.title')),
          h('p', { class: 'hero-lead' }, t('hub.tagline')),
          h('div', { class: 'hero-actions' },
            h('button', { class: 'btn primary', onclick: () => dlg.showModal() }, t('hub.create')),
            h('button', { class: 'text-link', type: 'button', onclick: () => document.getElementById('rooms')?.scrollIntoView({ behavior: 'smooth' }) },
              t('hub.publicRooms'), h('span', { 'aria-hidden': 'true' }, ' ↘'))),
          h('ol', { class: 'steps' }, ['hub.step1', 'hub.step2', 'hub.step3'].map((k, i) => h('li', {}, h('span', { class: 'step-num' }, `0${i + 1}`), h('span', {}, t(k))))),
        ),
        heroArt),
      h('div', { class: 'hub-columns' },
        h('section', { class: 'panel stack profile-panel' },
          h('div', { class: 'section-heading' }, h('span', { class: 'eyebrow' }, t('hub.profileEyebrow')), h('h2', {}, t('hub.profileTitle'))),
          nameIn,
          googleBtn,
          h('div', { class: 'panel-divider' }),
          h('div', { class: 'join-heading' }, h('h3', {}, t('hub.joinByCode')), h('span', { class: 'join-icon', 'aria-hidden': 'true' }, '↗')),
          h('div', { class: 'join-row' }, codeIn, h('button', { class: 'btn join-btn', onclick: joinByCode, 'aria-label': t('hub.join') }, '→'))),
        h('section', { class: 'panel rooms-panel', id: 'rooms' },
          h('div', { class: 'rooms-heading' }, h('div', {}, h('span', { class: 'eyebrow' }, t('hub.roomsEyebrow')), h('h2', {}, t('hub.publicRooms'))),
            h('span', { class: 'live-mark', 'aria-hidden': 'true' }, h('i', {}), 'LIVE')),
          h('div', { class: 'filters' }, fUni, fStat), list)),
    ),
    h('footer', { class: 'foot' }, h('span', {}, `BAKA · ${BUILD}`)),
    dlg));
  return () => stop();
}

function createDialog(onSubmit) {
  const name = skInput({ label: t('dlg.name'), placeholder: t('dlg.namePh') });
  const uni = h('select', { 'aria-label': t('dlg.universe') }, UNIVERSES.map(u => h('option', { value: u.id }, universeLabel(u.id))));
  const cards = skSlider({ label: t('dlg.cards'), min: 4, max: 40, step: 2, value: DEFAULTS.cards, unit: ' ' + t('unit.cards') });
  const budget = skSlider({ label: t('dlg.budget'), min: 50, max: 2000, step: 50, value: DEFAULTS.budget, unit: 'M' });
  const spec = skToggle({ label: t('dlg.spectators'), checked: true }), pub = skToggle({ label: t('dlg.public'), checked: true }), tim = skToggle({ label: t('dlg.timer') });
  const sec = skSlider({ label: t('dlg.timerSec'), min: 10, max: 120, step: 5, value: DEFAULTS.timerSec, unit: 's' });
  const pass = skInput({ label: t('dlg.password'), placeholder: t('dlg.optional'), type: 'password' });
  const err = h('p', { role: 'alert', style: 'color:var(--bad);margin:0' });
  const submit = h('button', { class: 'btn primary', type: 'submit' }, t('dlg.submit'));
  const dlg = h('dialog', {}, h('form', { class: 'stack', onsubmit: async e => {
    e.preventDefault(); err.textContent = '';
    const c = Number(cards.value) || DEFAULTS.cards, b = Number(budget.value) || DEFAULTS.budget;
    if (!Number.isInteger(c) || c < 4 || c % 2) return err.textContent = t('dlg.errCards');
    if (!Number.isInteger(b) || b < 10) return err.textContent = t('dlg.errBudget');
    submit.disabled = true; submit.textContent = t('dlg.creating');
    try { await onSubmit({ name: (name.value || '').trim(), universe: uni.value, cards: c, budget: b, spectators: spec.checked, isPublic: pub.checked,
      password: pass.value || '', timerOn: tim.checked, timerSec: Math.min(120, Math.max(10, Number(sec.value) || DEFAULTS.timerSec)) }); }
    catch (x) { err.textContent = friendly(x); submit.disabled = false; submit.textContent = t('dlg.submit'); }
  } },
    h('h2', {}, t('dlg.title')), name, ctl(t('dlg.universe'), uni),
    ctl(t('dlg.cards'), cards, 'tip.cards'), ctl(t('dlg.budget'), budget, 'tip.budget'),
    ctl(t('dlg.spectators'), spec, 'tip.spectators'), ctl(t('dlg.public'), pub, 'tip.public'), ctl(t('dlg.timer'), tim, 'tip.timer'), ctl(t('dlg.timerSec'), sec),
    h('div', { class: 'ctl' }, pass, tip('tip.password')), err, h('div', { class: 'row between' }, h('button', { class: 'btn', type: 'button', onclick: () => dlg.close() }, t('common.cancel')), submit)));
  return dlg;
}
