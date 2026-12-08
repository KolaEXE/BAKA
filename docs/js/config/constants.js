import { t } from '../i18n/index.js';
export const UNIVERSES = [
  { id: 'one-piece', label: 'One Piece' },
  { id: 'naruto', label: 'Naruto' },
  { id: 'dragon-ball', label: 'Dragon Ball' },
  { id: 'bleach', label: 'Bleach' },
  { id: 'jujutsu-kaisen', label: 'Jujutsu Kaisen' },
  { id: 'hunter-x-hunter', label: 'Hunter x Hunter' },
  { id: 'mix', label: 'Mix' }
];
export const universeLabel = id => (id === 'mix' ? t('uni.mix') : UNIVERSES.find(u => u.id === id)?.label ?? id);
export const DEFAULTS = { cards: 10, budget: 500, maxPlayers: 2, timerSec: 30 };
export const GRACE_EMPTY_MS = 60_000; // délai avant suppression d'une room vide
export const HOST_GRACE_MS = 30_000; // hôte hors ligne avant transfert
export const ABSENT_MS = 60_000;     // joueur hors ligne avant retrait (room en attente)
export const FORFEIT_MS = 120_000; // joueur hors ligne en pleine partie -> forfait
export const BUILD = '2026-12-07b'; // affiché en bas de l'accueil : permet de vérifier quelle version tourne vraiment
// Effets Sakuga (canvas) : mettre à true après avoir copié button.js dans docs/vendor/ (voir README). Sans ce fichier, le site utilise ses effets CSS.
export const SAKUGA_FX = true;
