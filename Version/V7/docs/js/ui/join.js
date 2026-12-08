import { h, friendly, cleanName } from '../core/utils.js';
import { t } from '../i18n/index.js';
import { universeLabel } from '../config/constants.js';
import { joinRoom } from '../platform/rooms.js';
import { saveName } from '../core/auth.js';
import { langSelect } from './lang.js';

/** Écran affiché quand on ouvre #/room/CODE sans être dans la room : pseudo + mot de passe dans des champs du site. */
export function renderJoin(ctx, code, room, nav) {
  const s = room.settings, all = Object.values(room.players || {});
  const gamers = all.filter(p => p.role === 'player').length, specs = all.filter(p => p.role === 'spectator').length;
  const pseudo = h('input', { type: 'text', id: 'jp', maxlength: 20, value: ctx.profile.name, autocomplete: 'nickname' });
  const pass = s.passHash ? h('input', { type: 'password', id: 'jpw', placeholder: t('join.passPh'), autocomplete: 'off' }) : null;
  const err = h('p', { role: 'alert', style: 'color:var(--bad);margin:0' });
  const btns = [];
  const go = async asSpectator => {
    err.textContent = ''; btns.forEach(b => { b.disabled = true; });
    try {
      const n = cleanName(pseudo.value) || ctx.profile.name; ctx.profile.name = n; saveName(ctx.user.uid, n).catch(() => {});
      await joinRoom(ctx.user, n, code, { asSpectator, password: pass ? pass.value : '' });
    } catch (e) { err.textContent = friendly(e); btns.forEach(b => { b.disabled = false; }); }
  };
  if (s.status === 'waiting' && gamers < s.maxPlayers) btns.push(h('button', { class: 'btn primary', onclick: () => go(false) }, t('join.play')));
  if (s.spectators) btns.push(h('button', { class: 'btn', onclick: () => go(true) }, t('join.watch')));
  return h('div', { class: 'wrap' }, h('header', { class: 'top' }, h('a', { class: 'logo', href: '#/' }, 'BAKA'), langSelect()),
    h('section', { class: 'setup stack' }, h('h2', {}, s.name),
      h('p', { class: 'muted', style: 'margin:0' }, t('join.info', { uni: universeLabel(s.universe), g: gamers, max: s.maxPlayers, s: specs, status: t('status.' + s.status) })),
      h('label', { class: 'field' }, h('span', {}, t('join.nickname')), pseudo), pass ? h('label', { class: 'field' }, h('span', {}, t('dlg.password')), pass) : null,
      err, btns.length ? h('div', { class: 'row' }, ...btns) : h('p', { class: 'empty' }, t('join.full')),
      h('button', { class: 'btn small', onclick: () => nav('/') }, t('common.home'))));
}
