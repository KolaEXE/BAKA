// Télécharge les 11 composants Sakuga VFX tels quels dans docs/vendor/ (copies brutes : ne les modifiez pas).
// Usage : node tools/get-sakuga.mjs        (Node 18+)
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const NAMES = ['button', 'input', 'toast', 'tooltip', 'tabs', 'checkbox', 'radio', 'slider', 'rating', 'progress', 'toggle'];
const out = join(dirname(fileURLToPath(import.meta.url)), '../docs/vendor');
await mkdir(out, { recursive: true });
for (const n of NAMES) {
  const url = `https://sakuga-vfx.vercel.app/${n}/${n}.js`;
  try {
    const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status);
    const txt = await r.text(); if (!txt.includes('customElements.define') && !txt.includes('SakugaFX')) throw new Error('contenu inattendu');
    await writeFile(join(out, `${n}.js`), txt); console.log(`✔ ${n}.js  ${(txt.length / 1024).toFixed(0)} Ko`);
  } catch (e) { console.log(`✖ ${n}.js : ${e.message}`); process.exitCode = 1; }
}
