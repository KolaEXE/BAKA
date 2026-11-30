// Difficile : bonne estimation, réserve de budget pour les cartes restantes, appât sur les bonnes cartes, bluff sur les faibles.
const reserve = c => (c.slotsLeft - 1) * c.unit * 0.15;
export default {
  noise: 0.12,
  maxPay: c => Math.min(c.unit * 1.1 * c.est / c.avg, c.budget - reserve(c)),
  start: c => (c.known && c.est > c.avg * 1.2 ? 0.4 * c.cap : c.rnd() < 0.3 ? 0.9 * c.unit : 0.2 * c.unit),
  wantsRaise: () => true,
  step: c => Math.max(1, c.unit * (0.05 + c.rnd() * 0.1))
};
