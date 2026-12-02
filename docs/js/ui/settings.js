import { h, toast, friendly } from '../core/utils.js';
import { t } from '../i18n/index.js';
import { UNIVERSES, universeLabel } from '../config/constants.js';
import { updateSettings } from '../platform/rooms.js';

/** Paramètres de la room : modifiables par l'hôte (champs persistants, sans perte de focus), lisibles par les autres. */
export function createSettings({ code, onCopy }) {
  const el = h('section', { class: 'panel stack' });
  const codeBtn = h('button', { class: 'code', title: t('link.copy'), onclick: onCopy }, code);
  let mode = null, last = null; const f = {};
  const save = async patch => { try { await updateSettings(code, patch); } catch (e) { toast(friendly(e), 'error'); } };
  const put = (i, v) => { if (document.activeElement === i) return; if (i.type === 'checkbox') i.checked = !!v; else i.value = v; };
  const field = (l, i) => h('label', { class: 'field' }, h('span', {}, l), i);
  const check = (l, i) => h('label', { class: 'check' }, i, l);
  const num = (min, max, step, ok, msg, key) => { const i = h('input', { type: 'number', min, max, step, onchange: () => { const v = +i.value; if (Number.isInteger(v) && v >= min && v <= max && ok(v)) save({ [key]: v }); else { toast(msg, 'error'); fill(); } } }); return i; };
  const saveTimer = () => save({ timer: { on: f.tOn.checked, sec: Math.min(120, Math.max(10, +f.tSec.value || 30)) } });

  const build = () => {
    f.name = h('input', { type: 'text', maxlength: 30, onchange: () => save({ name: f.name.value.trim() || 'Room' }) });
    f.uni = h('select', { onchange: () => save({ universe: f.uni.value }) }, UNIVERSES.map(u => h('option', { value: u.id }, universeLabel(u.id))));
    f.cards = num(4, 40, 2, v => v % 2 === 0, t('settings.errCards'), 'cards');
    f.budget = num(10, 100000, 10, () => true, t('settings.errBudget'), 'budget');
    f.spec = h('input', { type: 'checkbox', onchange: () => save({ spectators: f.spec.checked }) });
    f.pub = h('input', { type: 'checkbox', onchange: () => save({ isPublic: f.pub.checked }) });
    f.tOn = h('input', { type: 'checkbox', onchange: saveTimer });
    f.tSec = h('input', { type: 'number', min: 10, max: 120, onchange: saveTimer });
    f.pw = h('input', { type: 'password', maxlength: 30, placeholder: t('settings.newPass'), autocomplete: 'new-password',
      onchange: () => { if (f.pw.value) { save({ password: f.pw.value }); f.pw.value = ''; toast(t('settings.passSaved')); } } });
    f.pwState = h('p', { class: 'muted', style: 'margin:0' });
    f.pwOff = h('button', { class: 'btn small', onclick: () => save({ password: '' }) }, t('settings.passRemove'));
    el.replaceChildren(codeBtn, h('p', { class: 'muted', style: 'margin:0' }, t('settings.clickCode')), h('h3', {}, t('settings.title')),
      field(t('dlg.name'), f.name), field(t('dlg.universe'), f.uni), h('div', { class: 'row' }, field(t('dlg.cards'), f.cards), field(t('dlg.budget'), f.budget)),
      field(t('dlg.players'), h('input', { type: 'text', value: t('dlg.playersVal'), disabled: true })),
      check(t('dlg.spectators'), f.spec), check(t('dlg.public'), f.pub), check(t('dlg.timer'), f.tOn), field(t('dlg.timerSec'), f.tSec),
      field(t('dlg.password'), f.pw), f.pwState, f.pwOff);
  };
  function fill() {
    const s = last.settings;
    put(f.name, s.name); put(f.uni, s.universe); put(f.cards, s.cards); put(f.budget, s.budget); put(f.spec, s.spectators); put(f.pub, s.isPublic);
    put(f.tOn, s.timer.on); put(f.tSec, s.timer.sec);
    f.pwState.textContent = s.passHash ? t('settings.passOn') : t('settings.passOff'); f.pwOff.hidden = !s.passHash;
  }
  return { el, refresh(room, isHost) {
    last = room; const s = room.settings, m = isHost ? 'host' : 'ro';
    if (isHost) { if (mode !== m) build(); fill(); }
    else el.replaceChildren(codeBtn, h('h2', {}, s.name), h('p', { class: 'muted', style: 'margin:0' }, t('settings.summary', {
      uni: universeLabel(s.universe), cards: s.cards, budget: s.budget, vis: t(s.isPublic ? 'vis.public' : 'vis.private'), spec: t(s.spectators ? 'spec.allowed' : 'spec.denied'),
      extra: (s.timer.on ? t('settings.timerPart', { sec: s.timer.sec }) : '') + (s.passHash ? t('settings.passPart') : '') })),
      h('p', { class: 'muted', style: 'margin:0' }, t('settings.hostOnly')));
    mode = m;
  } };
}
