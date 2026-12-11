// Chargement des composants Sakuga VFX (https://github.com/finktheartist/sakuga-vfx) depuis docs/vendor/<nom>.js, par balises <script> classiques.
// Un composant absent est remplacé par une version simple qui garde la même API (mêmes éléments, propriétés, événements) :
// le reste du site ne sait jamais lequel tourne. Pour récupérer les vrais fichiers : node tools/get-sakuga.mjs
import { SAKUGA_FX } from '../config/constants.js';

export const TAGS = ['button', 'input', 'toast', 'tooltip', 'tabs', 'checkbox', 'radio', 'slider', 'rating', 'progress', 'toggle'];
const nb = (tag, cls, attrs = {}) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v); return e; };
const def = (tag, C) => { if (!customElements.get(tag)) customElements.define(tag, C); };
const opts = host => [...host.querySelectorAll('option')].map(o => ({ value: o.getAttribute('value') ?? o.textContent, label: o.textContent, selected: o.hasAttribute('selected') }));
const flag = (host, v) => host.toggleAttribute('checked', !!v);

const FALLBACKS = {
  button: () => def('sakuga-button', class extends HTMLElement {
    static observedAttributes = ['disabled'];
    connectedCallback() {
      this.classList.add('fb'); this.tabIndex = 0; this.setAttribute('role', 'button'); this.sync();
      if (this.k) return; this.k = true;
      this.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !this.disabled) { e.preventDefault(); this.click(); } });
      this.addEventListener('click', () => { if (!this.disabled && this.getAttribute('type') === 'submit') this.closest('form')?.requestSubmit(); });
    }
    attributeChangedCallback() { this.sync(); }
    sync() { this.setAttribute('aria-disabled', String(this.disabled)); }
    get disabled() { return this.hasAttribute('disabled'); } set disabled(v) { this.toggleAttribute('disabled', !!v); }
    done() {}
  }),
  toggle: () => def('sakuga-toggle', class extends HTMLElement {
    connectedCallback() { if (this.i) return; this.i = nb('input', 'fb-switch', { type: 'checkbox', role: 'switch', 'aria-label': this.getAttribute('label') || '' }); this.i.checked = this.hasAttribute('checked'); this.append(this.i); }
    get checked() { return this.i ? this.i.checked : this.hasAttribute('checked'); } set checked(v) { if (this.i) this.i.checked = !!v; else flag(this, v); }
  }),
  slider: () => def('sakuga-slider', class extends HTMLElement {
    connectedCallback() {
      if (this.r) return; const g = a => this.getAttribute(a);
      this.r = nb('input', 'fb-range', { type: 'range', min: g('min') ?? 0, max: g('max') ?? 100, step: g('step') ?? 1, 'aria-label': g('label') || '' }); this.r.value = g('value') ?? 0;
      this.o = nb('output', 'fb-out'); this.r.addEventListener('input', () => this.show()); this.show(); this.append(this.r, this.o);
    }
    show() { this.o.textContent = this.r.value + (this.getAttribute('unit') ?? '%'); }
    get value() { return Number(this.r ? this.r.value : this.getAttribute('value') ?? 0); } set value(v) { if (this.r) { this.r.value = v; this.show(); } else this.setAttribute('value', v); }
  }),
  checkbox: () => def('sakuga-checkbox', class extends HTMLElement {
    connectedCallback() { if (this.i) return; this.i = nb('input', '', { type: 'checkbox' }); this.i.checked = this.hasAttribute('checked'); const l = nb('label', 'fb-check'); l.append(this.i, ...this.childNodes); this.append(l); }
    get checked() { return this.i ? this.i.checked : this.hasAttribute('checked'); } set checked(v) { if (this.i) this.i.checked = !!v; else flag(this, v); }
  }),
  radio: () => def('sakuga-radio', class extends HTMLElement {
    connectedCallback() {
      if (this.g) return; const list = opts(this), name = 'r' + Math.random().toString(36).slice(2);
      this.g = nb('div', 'fb-radio', { role: 'radiogroup', 'aria-label': this.getAttribute('label') || '' });
      this.inputs = list.map(o => { const i = nb('input', '', { type: 'radio', name, value: o.value }); i.checked = o.selected; const l = nb('label', 'fb-check'); l.append(i, o.label); this.g.append(l); return i; });
      if (this.inputs[0] && !this.inputs.some(i => i.checked)) this.inputs[0].checked = true;
      this.replaceChildren(this.g);
    }
    get value() { return this.inputs?.find(i => i.checked)?.value ?? ''; } set value(v) { this.inputs?.forEach(i => { i.checked = i.value === String(v); }); }
  }),
  input: () => def('sakuga-input', class extends HTMLElement {
    connectedCallback() {
      if (this.i) return; const g = a => this.getAttribute(a);
      this.i = nb('input', '', { type: g('type') || 'text', placeholder: g('placeholder'), name: g('name'), autocomplete: 'off', 'aria-label': g('label') || '' });
      if (this.pv != null) this.i.value = this.pv;
      const l = nb('label', 'fb-input'), cap = nb('span'); cap.textContent = g('label') || ''; l.append(cap, this.i); this.append(l);
    }
    get value() { return this.i ? this.i.value : this.pv ?? ''; } set value(v) { if (this.i) this.i.value = v; else this.pv = v; }
  }),
  tabs: () => def('sakuga-tabs', class extends HTMLElement {
    connectedCallback() {
      if (this.b) return; const list = opts(this); this._s ??= 0;
      this.b = list.map((o, i) => { const b = nb('button', 'fb-tab', { type: 'button', role: 'tab' }); b.textContent = o.label;
        b.onclick = () => { this.selected = i; this.dispatchEvent(new CustomEvent('change', { bubbles: true, detail: { index: i, value: o.value, label: o.label } })); }; return b; });
      this.setAttribute('role', 'tablist'); this.replaceChildren(...this.b); this.paint();
    }
    paint() { this.b?.forEach((b, i) => b.setAttribute('aria-selected', String(i === this._s))); }
    get selected() { return this._s ?? 0; } set selected(i) { this._s = i; this.paint(); }
  }),
  rating: () => def('sakuga-rating', class extends HTMLElement {
    connectedCallback() {
      if (this.s) return; this._v ??= 0;
      this.s = [1, 2, 3, 4, 5].map(n => { const b = nb('button', 'fb-star', { type: 'button', 'aria-label': `${n}/5` }); b.textContent = '★';
        b.onclick = () => { this._v = this._v === n ? 0 : n; this.paint(); this.dispatchEvent(new Event('change', { bubbles: true })); }; return b; });
      this.replaceChildren(...this.s); this.paint();
    }
    paint() { this.s?.forEach((b, i) => b.classList.toggle('on', i < this._v)); }
    get value() { return this._v ?? 0; } set value(v) { this._v = +v; this.paint(); }
  }),
  progress: () => def('sakuga-progress', class extends HTMLElement {
    connectedCallback() { if (this.p) return; this.p = nb('progress', 'fb-progress', { max: 1, value: 0, 'aria-label': this.getAttribute('label') || '' }); this.append(this.p); }
    set(n) { if (!this.p) return; this.p.value = Math.max(0, Math.min(1, n)); if (this.p.value >= 1 && !this.dn) { this.dn = true; this.dispatchEvent(new CustomEvent('sakuga:done', { bubbles: true })); } }
    reset() { this.dn = false; if (this.p) this.p.value = 0; }
  }),
  toast: () => def('sakuga-toast', class extends HTMLElement {
    connectedCallback() { if (this.m) return; this.m = nb('div', 'fb-toast', { role: 'status' }); this.m.hidden = true; this.append(this.m); }
    show(msg) { this.m.textContent = msg; this.m.hidden = false; clearTimeout(this.t); this.t = setTimeout(() => this.hide(), (parseFloat(this.getAttribute('duration')) || 2.6) * 1000); }
    hide() { if (this.m) this.m.hidden = true; }
  }),
  tooltip: () => def('sakuga-tooltip', class extends HTMLElement {
    connectedCallback() {
      if (this.b) return; this.b = nb('button', 'fb-tip', { type: 'button', 'aria-label': this.getAttribute('label') || 'Help' }); this.b.textContent = '?';
      this.m = nb('span', 'fb-tipbox', { role: 'tooltip' }); this.m.hidden = true; this.m.textContent = this.getAttribute('text') || '';
      this.b.onclick = () => { this.m.hidden = !this.m.hidden; }; this.addEventListener('keydown', e => { if (e.key === 'Escape') this.m.hidden = true; });
      this.replaceChildren(this.b, this.m);
    }
  })
};

const loadScript = n => new Promise(res => {
  const s = document.createElement('script'); s.src = `vendor/${n}.js`;
  s.onload = () => res(true); s.onerror = () => { s.remove(); res(false); };
  document.head.append(s);
});

/** Charge tout sauf le toggle (≈ 500 Ko) avant le premier écran ; le toggle arrive en arrière-plan et les éléments déjà créés se « mettent à niveau » seuls. */
export async function loadSakuga() {
  const missing = [];
  const one = async n => {
    const ok = SAKUGA_FX && await loadScript(n);
    if (!ok || !customElements.get('sakuga-' + n)) { FALLBACKS[n](); missing.push(n); } else document.documentElement.classList.add('has-fx');
  };
  await Promise.all(TAGS.filter(n => n !== 'toggle').map(one));
  one('toggle').then(() => { if (missing.length) console.info('[BAKA] Sakuga components replaced by simple versions: ' + missing.join(', ') + '. Run: node tools/get-sakuga.mjs'); });
}
