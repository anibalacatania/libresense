// Pruebas de diferencia además de la triangular: dúo-trío (ISO 10399), tétrada (sin especificar) e igual-diferente.
// Dúo-trío y tétrada son de elección forzada: binomial exacta con p0 = 1/2 y 1/3. Igual-diferente: prueba exacta de Fisher
// unilateral (¿se dice "distintas" más seguido cuando las copas son distintas que cuando son iguales?).
import { colaSup } from './triangular.js';
import { TAM_DIF } from './diseno.js';

export const P0_DIF = { duotrio: 1 / 2, tetrada: 1 / 3, triangular: 1 / 3 };
export const INFO_DIF = {
  duotrio: { nombre: 'Prueba dúo-trío', norma: 'ISO 10399', juego: 'juego', juegos: 'juegos', resp: 'respondidos', azar: '1 de 2' },
  tetrada: { nombre: 'Prueba de tétrada', norma: 'tétrada sin especificar', juego: 'tétrada', juegos: 'tétradas', resp: 'respondidas', azar: '1 de 3' },
  igualdif: { nombre: 'Prueba igual-diferente', norma: 'ISO 5495 / Meilgaard', juego: 'par de muestras', juegos: 'pares de muestras', resp: 'respondidos', azar: '' },
};
export const minimoCorrectasP = (n, alfa, p0) => { for (let x = 0; x <= n; x++) if (colaSup(x, n, p0) <= alfa) return x; return null; };
const Z = { 0.2: 0.8416, 0.1: 1.2816, 0.05: 1.6449, 0.01: 2.3263, 0.001: 3.0902 };
// proporción de discriminadores pd = (pc − p0)/(1 − p0) con su límite superior unilateral (aproximación normal)
export function discriminadoresP(x, n, p0, beta = 0.05) {
  const pc = n ? x / n : 0, z = Z[beta] || 1.6449;
  const pd = Math.max(0, (pc - p0) / (1 - p0)), sd = n ? Math.sqrt(pc * (1 - pc) / n) / (1 - p0) : 0;
  return { pc, pd, limSup: Math.min(1, pd + z * sd) };
}
export function panelistasNecesariosP(alfa, beta, pd, p0, max = 400) {
  const p1 = pd + (1 - pd) * p0;
  for (let n = 6; n <= max; n++) { const x = minimoCorrectasP(n, alfa, p0); if (x == null) continue; if (1 - colaSup(x, n, p1) <= beta) return n; }
  return null;
}
// Fisher unilateral: P(X ≥ a) en la tabla [[a, b], [c, d]] con márgenes fijos
const lf = (() => { const c = [0]; return k => { while (c.length <= k) c.push(c[c.length - 1] + Math.log(c.length)); return c[k]; }; })();
export function fisherMayor(a, b, c, d) {
  const n = a + b + c + d, r1 = a + b, c1 = a + c, hi = Math.min(r1, c1);
  let s = 0; for (let x = a; x <= hi; x++) s += Math.exp(lf(r1) + lf(n - r1) + lf(c1) + lf(n - c1) - lf(n) - lf(x) - lf(r1 - x) - lf(c1 - x) - lf(n - r1 - c1 + x));
  return Math.min(1, s);
}

export function analizarDiferencia(tipo, priv, respuestas) {
  const tam = TAM_DIF[tipo], pares = (priv.parametros && priv.parametros.pares) || [];
  const juegos = {};
  priv.filas.forEach(f => {
    const t = Math.ceil(f.Orden / tam), k = `${f.Valuador}|${f.Sesion}|${t}`;
    const x = juegos[k] = juegos[k] || { Valuador: f.Valuador, Sesion: f.Sesion, t, par: f.Rep, patron: f.Patron, copas: [] };
    x.copas.push({ codigo: f.CodigoProducto, producto: f.NombreProducto, letra: f.Letra, orden: f.Orden });
  });
  Object.values(juegos).forEach(x => {
    x.copas.sort((a, b) => a.orden - b.orden);
    // el diseño guardado no conserva la letra: se reconstruye con el par (A = primera muestra)
    const par = pares[x.par - 1] || {};
    x.copas.forEach(c => { if (!c.letra) c.letra = c.producto === par.a ? 'A' : 'B'; });
    x.patron = x.copas.map(c => c.letra).join('');
    if (tipo === 'igualdif') x.iguales = x.patron[0] === x.patron[1];
  });
  respuestas.forEach(r => {
    const x = juegos[`${r.Valuador}|${r.Sesion}|${r.Orden}`]; if (!x || !r.valores) return;
    const v = r.valores, prod = cod => (x.copas.find(c => c.codigo === cod) || {}).producto;
    x.comentario = v.comentario || ''; x.ts = r.ts; x.respondida = true;
    if (tipo === 'duotrio') { x.elegida = v.elegida; x.correcta = !!x.elegida && prod(x.elegida) === x.copas[0].producto; }
    else if (tipo === 'tetrada') { x.grupo = Array.isArray(v.grupo) ? v.grupo : []; x.correcta = x.grupo.length === 2 && prod(x.grupo[0]) === prod(x.grupo[1]); }
    else { x.respuesta = v.respuesta; x.correcta = (v.respuesta === 'igual') === x.iguales; }
  });
  const todos = Object.values(juegos);
  const porPar = pares.map((p, i) => {
    const js = todos.filter(x => x.par === i + 1 && x.respondida);
    if (tipo === 'igualdif') {
      const dif = js.filter(x => !x.iguales), igu = js.filter(x => x.iguales);
      const hD = dif.filter(x => x.respuesta === 'distinto').length, fS = igu.filter(x => x.respuesta === 'distinto').length;
      return { i: i + 1, ...p, n: js.length, nD: dif.length, hD, nS: igu.length, fS, x: js.filter(x => x.correcta).length,
        p: dif.length && igu.length ? fisherMayor(hD, dif.length - hD, fS, igu.length - fS) : null, juegos: js };
    }
    const n = js.length, x = js.filter(t => t.correcta).length;
    return { i: i + 1, ...p, n, x, p: n ? colaSup(x, n, P0_DIF[tipo]) : null, juegos: js };
  });
  return { porPar, juegos: todos };
}
