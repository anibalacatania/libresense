// Corre las pruebas de punta a punta de LibreSense en un navegador sin ventana (Playwright + Chromium).
//
// Uso, desde la carpeta del repositorio:
//   npm install && npx playwright install chromium
//   npm test                         -> genera la versión de prueba y la demo, y corre todas las pruebas
//   node pruebas/correr.mjs triangular ranking   -> solo algunas
//   node pruebas/correr.mjs --sin-generar        -> usa lo ya generado
//
// Cada prueba usa la app con datos en memoria (no toca Firebase ni GitHub: las llamadas a la API de
// GitHub se simulan). Falla si una acción no se puede hacer, si no se cumple una verificación o si la
// página tira un error de JavaScript. Las capturas y la salida de cada prueba quedan en pruebas/salida/.
import { spawnSync } from 'node:child_process';
import { readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(AQUI, '..');
const SALIDA = join(AQUI, 'salida');
const args = process.argv.slice(2);
const pedidas = args.filter(a => !a.startsWith('--'));
const NO_SON = new Set(['comun.js']);

const todas = readdirSync(AQUI).filter(f => f.endsWith('.js') && !NO_SON.has(f)).map(f => f.slice(0, -3)).sort();
const lista = pedidas.length ? pedidas : todas;
const faltan = lista.filter(n => !todas.includes(n));
if (faltan.length) { console.error('No existen las pruebas:', faltan.join(', ')); process.exit(2); }

if (!args.includes('--sin-generar')) {
  for (const modo of ['--prueba', '--demo']) {
    process.stdout.write(`Generando la app (${modo.slice(2)})… `);
    const r = spawnSync(process.execPath, [join(RAIZ, 'src', 'build.mjs'), modo], { cwd: RAIZ, encoding: 'utf8' });
    if (r.status !== 0) { console.error('\n' + r.stdout + r.stderr); process.exit(1); }
    console.log('listo');
  }
}

mkdirSync(SALIDA, { recursive: true });
const fallas = [];
const t0 = Date.now();
for (const n of lista) {
  const t = Date.now();
  const r = spawnSync(process.execPath, [join(AQUI, n + '.js')], { cwd: SALIDA, encoding: 'utf8', timeout: 6 * 60 * 1000 });
  const texto = (r.stdout || '') + (r.stderr || '');
  writeFileSync(join(SALIDA, n + '.log'), texto);
  const ok = r.status === 0;
  console.log(`${ok ? '✔' : '✘'} ${n.padEnd(20)} ${((Date.now() - t) / 1000).toFixed(1).padStart(5)} s`);
  if (!ok) {
    fallas.push(n);
    console.log(texto.split('\n').filter(Boolean).slice(-8).map(l => '    ' + l).join('\n'));
  }
}
console.log(`\n${lista.length - fallas.length} de ${lista.length} pruebas pasaron en ${((Date.now() - t0) / 1000).toFixed(0)} s.` +
  (fallas.length ? ` Fallaron: ${fallas.join(', ')}. Detalle en pruebas/salida/<prueba>.log` : ''));
process.exit(fallas.length ? 1 : 0);
