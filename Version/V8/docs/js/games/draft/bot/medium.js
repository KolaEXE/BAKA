// Moyen : estimation raisonnable, mise au prix « juste » (budget / cartes restantes, ajusté à la valeur estimée).
export default {
  noise: 0.3,
  maxPay: c => c.unit * c.est / c.avg,
  start: c => 0.5 * c.cap,
  wantsRaise: () => true,
  step: c => Math.ceil(c.unit * 0.15)
};
