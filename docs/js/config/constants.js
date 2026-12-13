import { t } from '../i18n/index.js';
export const UNIVERSES = [
  { id: 'one-piece', label: 'One Piece' },
  { id: 'naruto', label: 'Naruto' },
  { id: 'dragon-ball', label: 'Dragon Ball' },
  { id: 'bleach', label: 'Bleach' },
  { id: 'jujutsu-kaisen', label: 'Jujutsu Kaisen' },
  { id: 'hunter-x-hunter', label: 'Hunter x Hunter' },
  { id: 'demon-slayer', label: 'Demon Slayer' },
  { id: 'my-hero-academia', label: 'My Hero Academia' },
  { id: 'attack-on-titan', label: 'Attack on Titan' },
  { id: 'one-punch-man', label: 'One Punch Man' },
  { id: 'black-clover', label: 'Black Clover' },
  { id: 'fairy-tail', label: 'Fairy Tail' },
  { id: 'jojo', label: "JoJo's Bizarre Adventure" },
  { id: 'chainsaw-man', label: 'Chainsaw Man' },
  { id: 'fullmetal-alchemist', label: 'Fullmetal Alchemist' },
  { id: 'mix', label: 'Mix' }
];
export const universeLabel = id => (id === 'mix' ? t('uni.mix') : UNIVERSES.find(u => u.id === id)?.label ?? id);
export const DEFAULTS = { cards: 10, budget: 500, maxPlayers: 2, timerSec: 30 };
export const GRACE_EMPTY_MS = 60_000; // délai avant suppression d'une room vide
export const HOST_GRACE_MS = 30_000; // hôte hors ligne avant transfert
export const ABSENT_MS = 60_000;     // joueur hors ligne avant retrait (room en attente)
export const FORFEIT_MS = 120_000; // joueur hors ligne en pleine partie -> forfait
export const BUILD = '2026-12-08c'; // affiché en bas de l'accueil : permet de vérifier quelle version tourne vraiment
// Effets Sakuga (canvas) : composants chargés depuis docs/vendor/ (voir README). Un composant absent est remplacé par une version simple, sans effets.
export const SAKUGA_FX = true;
