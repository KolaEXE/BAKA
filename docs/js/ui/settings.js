import { h, toast, friendly } from '../core/utils.js';
import { t } from '../i18n/index.js';
import { UNIVERSES, universeLabel } from '../config/constants.js';
import { updateSettings } from '../platform/rooms.js';
import { skInput, skToggle, skSlider, ctl, tip, prop } from './controls.js';

/** Paramètres de la room : modifiables par l'hôte (contrôles persistants, sans perte de focus), lisibles par les autres. */
export function createSettings({ code, onCopy }) {
  const el = h('section', { class: 'panel stack' });
  const codeBtn = h('button', { class: 'code', title: t('link.copy'), onclick: onCopy }, code);
  let mode = null, last = null; const f = {};
  const save = async patch => { try { await updateSettings(code, patch); } catch (e) { toast(friendly(e), 'error'); } };
  const sync = (e, key, v) => { if (e[key] !== v) prop(e, key, v); };   // ne repose une valeur que si elle diffère (pas de saut pendant un glissement)
  const saveTimer = () => save({ timer: { on: f.tOn.checked, sec: Math.min(120, Math.max(10, Number(f.tSec.value) || 30)) } });

  const build = () => {
    f.name = skInput({ label: t('dlg.name') }); f.name.addEventListener('change', () => save({ name: (f.name.value || '').trim() || 'Room' }));
    f.uni = h('select', { 'aria-label': t('dlg.universe'), onchange: () => save({ universe: f.uni.value }) }, UNIVERSES.map(u => h('option', { value: u.id }, universeLabel(u.id))));
    f.cards = skSlider({ label: t('dlg.cards'), min: 4, max: 40, step: 2, value: 10, unit: ' ' + t('unit.cards'), onchange: v => save({ cards: v }) });
    f.budget = skSlider({ label: t('dlg.budget'), min: 50, max: 2000, step: 50, value: 500, unit: 'M', onchange: v => save({ budget: v }) });
    f.spec = skToggle({ label: t('dlg.spectators'), onchange: v => save({ spectators: v }) });
    f.pub = skToggle({ label: t('dlg.public'), onchange: v => save({ isPublic: v }) });
    f.tOn = skToggle({ label: t('dlg.timer'), onchange: saveTimer });
    f.tSec = skSlider({ label: t('dlg.timerSec'), min: 10, max: 120, step: 5, value: 30, unit: 's', onchange: saveTimer });
    f.pw = skInput({ label: t('dlg.password'), placeholder: t('settings.newPass'), type: 'password' });
    f.pw.addEventListener('change', () => { if (f.pw.value) { save({ password: f.pw.value }); prop(f.pw, 'value', ''); toast(t('settings.passSaved')); } });
    f.pwState = h('p', { class: 'muted' });
    f.pwOff = h('button', { class: 'btn small', onclick: () => save({ password: '' }) }, t('settings.passRemove'));
    el.replaceChildren(codeBtn, h('p', { class: 'muted' }, t('settings.clickCode')), h('h3', {}, t('settings.title')),
      f.name, ctl(t('dlg.universe'), f.uni), ctl(t('dlg.cards'), f.cards, 'tip.cards'), ctl(t('dlg.budget'), f.budget, 'tip.budget'),
      ctl(t('dlg.spectators'), f.spec, 'tip.spectators'), ctl(t('dlg.public'), f.pub, 'tip.public'), ctl(t('dlg.timer'), f.tOn, 'tip.timer'), ctl(t('dlg.timerSec'), f.tSec),
      h('div', { class: 'ctl' }, f.pw, tip('tip.password')), f.pwState, f.pwOff);
  };
  function fill() {
    const s = last.settings;
    if (f.uni.value !== s.universe) f.uni.value = s.universe;
    sync(f.cards, 'value', s.cards); sync(f.budget, 'value', s.budget); sync(f.spec, 'checked', !!s.spectators); sync(f.pub, 'checked', !!s.isPublic);
    sync(f.tOn, 'checked', !!s.timer.on); sync(f.tSec, 'value', s.timer.sec);
    if (f.name.value !== s.name && !f.name.matches(':focus-within')) prop(f.name, 'value', s.name);
    f.pwState.textContent = s.passHash ? t('settings.passOn') : t('settings.passOff'); f.pwOff.hidden = !s.passHash;
  }
  return { el, refresh(room, isHost) {
    last = room; const s = room.settings, m = isHost ? 'host' : 'ro';
    if (isHost) { if (mode !== m) build(); fill(); }
    else el.replaceChildren(codeBtn, h('h2', {}, s.name), h('p', { class: 'muted' }, t('settings.summary', {
      uni: universeLabel(s.universe), cards: s.cards, budget: s.budget, vis: t(s.isPublic ? 'vis.public' : 'vis.private'), spec: t(s.spectators ? 'spec.allowed' : 'spec.denied'),
      extra: (s.timer.on ? t('settings.timerPart', { sec: s.timer.sec }) : '') + (s.passHash ? t('settings.passPart') : '') })),
      h('p', { class: 'muted' }, t('settings.hostOnly')));
    mode = m;
  } };
}
