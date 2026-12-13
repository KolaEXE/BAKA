import { h, toast, friendly, pname } from '../core/utils.js';
import { t } from '../i18n/index.js';
import { watchRoom, connectPresence, leaveRoom, setSetting, watchConnection, createMaintainer, addBot, removeBot, BOT_LEVELS } from '../platform/rooms.js';
import { createChat } from './chat.js';
import { createBoard } from './board.js';
import { createSettings } from './settings.js';
import { renderJoin } from './join.js';
import { prefs } from './prefs.js';
import { skRadio, tip } from './controls.js';
import { createBotRunner } from '../games/draft/bot/bot.js';
import { startGame, resetToLobby } from '../games/draft/net.js';

export function renderLobby(root, ctx, code, nav) {
  const uid = ctx.user.uid;
  let room = null, stopPresence = null, chat = null, board = null, mode = null;
  let leaving = false, joinShown = false, chatOpen = !matchMedia('(max-width: 900px)').matches, codeHidden = false, gameSeen = false, botLevel = 'medium';
  const maint = createMaintainer(code, uid), botRun = createBotRunner({ code, uid });
  const link = () => `${location.origin}${location.pathname}#/room/${code}`;
  const copyLink = () => navigator.clipboard.writeText(link()).then(() => toast(t('link.copied')), () => toast(link()));

  const botControls = (s, gamers, ready) => {
    if (s.host !== uid) return [];
    const bot = gamers.find(([, p]) => p.bot);
    if (bot) return [h('button', { class: 'btn small', onclick: () => removeBot(code, bot[0]).catch(e => toast(friendly(e), 'error')) }, t('bot.remove'))];
    if (ready) return [];
    const radio = skRadio({ label: t('bot.levelAria'), options: BOT_LEVELS.map(v => [v, t('level.' + v)]), value: botLevel, onchange: v => { botLevel = v; } });
    return [h('div', { class: 'ctl' }, h('span', { class: 'ctl-l' }, t('bot.levelAria'), tip('tip.bot')), radio), h('button', { class: 'btn small', onclick: () => addBot(code, botLevel).catch(e => toast(friendly(e), 'error')) }, t('bot.add'))];
  };

  const banner = h('div', { class: 'banner', role: 'status', hidden: true }, t('conn.lost'));
  const settings = createSettings({ code, onCopy: copyLink });
  const playersBox = h('section', { class: 'panel stack' });
  const lobbyView = h('div', { class: 'grid' }, settings.el, playersBox);
  const main = h('div', { class: 'stack main' });
  const chatBox = h('section', { class: 'panel chatbox' });
  const layout = h('div', { class: 'layout' }, main, chatBox);
  const crumb = h('div', { class: 'crumb' });
  const chatBtn = h('button', { class: 'btn small', onclick: () => { chatOpen = !chatOpen; applyChat(); } });
  const applyChat = () => { layout.classList.toggle('chat-closed', !chatOpen); chatBtn.textContent = t(chatOpen ? 'chat.hide' : 'chat.show'); };
  const drawCrumb = () => crumb.replaceChildren(h('a', { class: 'logo', href: '#/' }, 'BAKA'), h('span', { class: 'sep' }, '/'), h('span', { class: 'muted' }, t('crumb.room')), h('span', { class: 'sep' }, '/'),
    h('button', { class: `codebtn ${codeHidden ? 'blur' : ''}`, title: t('link.copy'), onclick: copyLink }, code),
    h('button', { class: 'btn small', title: t(codeHidden ? 'code.show' : 'code.hide'), onclick: () => { codeHidden = !codeHidden; drawCrumb(); } }, codeHidden ? '👁' : '🙈'));
  // Quitter : on coupe d'abord la présence et on bloque tout redessin, sinon l'écran « rejoindre » ré-inscrirait le joueur.
  const leave = async () => { leaving = true; stopPresence?.(); stopPresence = null; try { await leaveRoom(code, uid); } catch (e) { toast(friendly(e), 'error'); } nav('/'); };
  const shell = h('div', { class: 'wrap' }, banner, h('header', { class: 'top' }, crumb,
    h('div', { class: 'row' }, prefs(), chatBtn, h('button', { class: 'btn', onclick: leave }, t('room.leave')))), layout);
  applyChat(); drawCrumb();

  let bannerTimer = null; // bandeau seulement si la coupure dure plus d'1,5 s
  const offConn = watchConnection(ok => { clearTimeout(bannerTimer); if (ok) banner.hidden = true; else bannerTimer = setTimeout(() => { banner.hidden = false; }, 1500); });
  const teardownView = () => { chat?.destroy(); chat = null; board?.destroy(); board = null; mode = null; };
  const message = text => { teardownView(); root.replaceChildren(h('div', { class: 'wrap stack' }, h('p', { class: 'empty' }, text), h('button', { class: 'btn', onclick: () => nav('/') }, t('common.home')))); };

  const draw = () => {
    if (leaving) return;
    if (!room) return message(t('room.gone', { code }));
    const { settings: s, players = {} } = room, me = players[uid];
    if (!me) {
      if (!joinShown) { joinShown = true; teardownView(); stopPresence?.(); stopPresence = null; root.replaceChildren(renderJoin(ctx, code, room, nav)); }
      return;
    }
    if (joinShown || !root.contains(shell)) { joinShown = false; root.replaceChildren(shell); }
    if (!stopPresence) stopPresence = connectPresence(code, uid);
    const on = {}; // « en ligne » = champ online du joueur ; le bot est toujours en ligne
    for (const [id, p] of Object.entries(players)) if (p.online || p.bot) on[id] = true;
    maint.update(room, on); botRun.update(room);
    if (!chat) {
      chat = createChat({ code, user: ctx.user, getMe: () => room.players[uid], getSettings: () => room.settings, isHost: () => room.settings.host === uid,
        setGlobalHide: v => setSetting(code, 'hideSpecChat', v), onClose: () => { chatOpen = false; applyChat(); } });
      chatBox.replaceChildren(chat.el);
    }
    const inGame = !!room.game;
    if (inGame && !gameSeen) { gameSeen = true; codeHidden = true; } // le code est masqué (flouté) dès que la partie démarre
    if (!inGame) gameSeen = false;
    drawCrumb();
    const want = inGame ? 'game' : 'lobby';
    if (mode !== want) {
      mode = want;
      if (inGame) { board = createBoard({ uid, onReset: () => resetToLobby(code).catch(e => toast(friendly(e), 'error')) }); main.replaceChildren(board.el); }
      else { board?.destroy(); board = null; main.replaceChildren(lobbyView); }
    }
    if (inGame) board.update(room, on);
    else {
      settings.refresh(room, s.host === uid);
      const list = Object.entries(players).sort((a, b) => a[1].joinedAt - b[1].joinedAt);
      const row = ([id, p]) => h('div', { class: 'player' }, h('span', { class: 'avatar', 'aria-hidden': 'true' }, pname(p).slice(0, 2).toUpperCase()),
        h('span', { class: `dot ${on[id] ? 'on' : ''}`, title: t(on[id] ? 'common.online' : 'common.offline') }),
        h('b', {}, pname(p)), id === uid ? h('span', { class: 'muted' }, t('common.you')) : null, s.host === id ? h('span', { class: 'tag wait' }, t('role.host')) : null,
        on[id] ? null : h('span', { class: 'muted' }, t('common.offline')));
      const gamers = list.filter(([, p]) => p.role === 'player'), specs = list.filter(([, p]) => p.role === 'spectator'), ready = gamers.length === s.maxPlayers;
      playersBox.replaceChildren(...[h('h3', {}, t('lobby.players', { n: gamers.length, max: s.maxPlayers })), h('div', {}, gamers.map(row)), ...botControls(s, gamers, ready),
        specs.length ? h('h3', {}, t('lobby.spectators', { n: specs.length })) : null, specs.length ? h('div', {}, specs.map(row)) : null,
        s.host === uid ? h('button', { class: 'btn primary', disabled: !ready, onclick: async e => {
          e.target.disabled = true;
          try { await startGame(code, room); } catch (x) { toast(friendly(x), 'error'); e.target.disabled = false; }
        } }, t(ready ? 'lobby.start' : 'lobby.waitSecond')) : h('p', { class: 'muted' }, t('lobby.waitHost'))].filter(Boolean));
    }
    chat.refresh();
  };
  const a = watchRoom(code, r => { room = r && { ...r, code }; draw(); });
  return () => { leaving = true; a(); offConn(); clearTimeout(bannerTimer); maint.stop(); botRun.stop(); teardownView(); stopPresence?.(); };
}
