// Effets optionnels du site Sakuga VFX (https://github.com/finktheartist/sakuga-vfx).
// Si l'un de ses composants est chargé (voir README, constante SAKUGA_FX), window.SakugaFX existe et on s'en sert ; sinon tout reste en CSS.
import { SAKUGA_FX } from '../config/constants.js';

const fx = () => (SAKUGA_FX && window.SakugaFX && !window.SakugaFX.calm ? window.SakugaFX : null);

/** Impact « anime » sur un élément : étoile, éclats et mot ドン (no-op si Sakuga n'est pas chargé). */
export function impact(el, { r = 72 } = {}) {
  const f = fx(); if (!f || !el) return;
  const c = f.at(el);
  f.burst(c.x, c.y, { r, spikes: 15, life: 0.46 });
  f.shards(c.x, c.y, { n: 9, speed: 240, size: 8, life: 0.9, arc: 6.28, grav: 300 });
  f.sfx('don', c.x + 8, c.y - r - 10, { size: 140, rot: -0.12, life: 1 });
}

/** Les boutons principaux s'inversent une image au clic, comme le cadre d'impact du bouton Sakuga. */
export function installPressFlash() {
  document.addEventListener('click', e => {
    const b = e.target.closest?.('.btn.primary');
    if (!b || b.disabled) return;
    b.classList.add('inv'); setTimeout(() => b.classList.remove('inv'), 190);
  }, { passive: true });
}
