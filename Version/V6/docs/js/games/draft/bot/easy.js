// Facile : estimation très approximative, mises et abandons en grande partie aléatoires.
export default {
  noise: 0.7,
  maxPay: c => c.unit * (0.4 + c.rnd() * 1.6) * (c.est / c.avg),
  start: c => Math.min(c.cap, c.rnd() * c.unit * 1.5),
  wantsRaise: c => c.rnd() > 0.35,
  step: c => 1 + c.rnd() * c.unit * 0.4
};
