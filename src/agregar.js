// Agregar panelistas a un estudio ya en marcha, sin tocar a los que ya están ni sus respuestas.
// Cada técnica sigue su propio diseño, como si el estudio se hubiera creado con más panelistas:
// - Williams (QDA, RATA, CATA, JAR, TDS, TCATA, TI, Napping, Sorting): el nuevo panelista recibe la fila de Williams que
//   le toca por su número, con el mismo sorteo de muestras de su bloque (si el bloque ya empezó) o uno nuevo.
// - Mismo orden para todos (Perfil Flash, orden fijo, concurso): copia el orden de V1.
// - Triangular, dúo-trío, tétrada, igual-diferente: para cada par, el orden de presentación menos usado hasta ahora.
import { williams, barajar, ordenNatural, ORDENES_TRIANGULAR, TAM_DIF, PATRONES_DIF } from './diseno.js';

const numero = v => Number(String(v).replace(/^\D+/, '')) || 0;

export function modoAgregar(est) {
  if (est.tecnica === 'triangular') return 'triangular';
  if (['duotrio', 'tetrada', 'igualdif'].includes(est.tecnica)) return 'diferencia';
  if (est.tecnica === 'formulario') return null;
  if (est.ordenFijo || est.tecnica === 'flash' || est.tecnica === 'concurso') return 'copia';
  return 'williams';
}

// cada cuántos panelistas queda balanceado el diseño (lo usa el aviso)
export function cicloBalance(est, priv) {
  const m = modoAgregar(est);
  if (m === 'triangular') return 6;
  if (m === 'diferencia') return est.tecnica === 'duotrio' ? ((est.diferencia && est.diferencia.refConstante) ? 2 : 4) : est.tecnica === 'tetrada' ? 6 : 4;
  if (m === 'williams') return Math.max(1, ...(est.sesiones || []).map(s => williams(Number(s.NMuestras) || 1).length));
  return 1;
}

function codigoNuevo(usados, r) {
  const libres = []; for (let c = 100; c < 1000; c++) if (!usados.has(String(c))) libres.push(String(c));
  if (!libres.length) throw new Error('No quedan códigos de 3 cifras libres.');
  const c = libres[Math.floor(r() * libres.length)]; usados.add(c); return c;
}

// el patrón (AAB, ABA…) de cada juego ya servido, por panelista y par
function juegosExistentes(priv, pares, tam) {
  const por = {};
  priv.filas.forEach(f => { (por[f.Valuador] = por[f.Valuador] || []).push(f); });
  const out = [];
  Object.entries(por).forEach(([v, fs]) => {
    fs.sort((a, b) => a.Orden - b.Orden);
    for (let i = 0; i < fs.length; i += tam) {
      const j = fs.slice(i, i + tam); const iPar = Number(j[0].Rep) - 1; const p = pares[iPar]; if (!p) continue;
      out.push({ v, iPar, patron: j.map(f => (f.NombreProducto === p.a ? 'A' : 'B')).join('') });
    }
  });
  return out;
}
const menosUsado = (opciones, cuenta, r) => {
  const min = Math.min(...opciones.map(o => cuenta[o] || 0));
  const c = opciones.filter(o => (cuenta[o] || 0) === min);
  return c[Math.floor(r() * c.length)];
};

// devuelve { nuevos: ['V17', …], filas: [{ Sesion, Valuador, Orden, CodigoProducto, NombreProducto, Rep }] }
export function filasNuevosPanelistas(est, priv, k, r = Math.random) {
  const modo = modoAgregar(est);
  if (!modo) throw new Error('Esta técnica no usa panelistas numerados.');
  const actuales = [...(est.panelistas || [])].sort(ordenNatural);
  const desde = Math.max(0, ...actuales.map(numero));
  const nuevos = Array.from({ length: k }, (_, i) => 'V' + (desde + i + 1));
  const filas = [];
  const usados = new Set(priv.filas.map(f => String(f.CodigoProducto)));
  const P = priv.parametros || {};

  if (modo === 'copia') {
    const ref = priv.filas.filter(f => f.Valuador === actuales[0]);
    nuevos.forEach(v => ref.forEach(f => filas.push({ ...f, Valuador: v })));
  } else if (modo === 'williams') {
    (est.sesiones || []).forEach(s => {
      const enS = priv.filas.filter(f => f.Sesion === s.Sesion);
      const ordenDe = {}; enS.forEach(f => { (ordenDe[f.Valuador] = ordenDe[f.Valuador] || []).push(f); });
      Object.values(ordenDe).forEach(l => l.sort((a, b) => a.Orden - b.Orden));
      const muestra1 = ordenDe[actuales[0]] || Object.values(ordenDe)[0];
      if (!muestra1) return;
      const n = muestra1.length, W = williams(n), R = W.length;
      const mapeos = {};
      nuevos.forEach(v => {
        const pi = numero(v) - 1, bloque = Math.floor(pi / R), fila = pi % R;
        if (!mapeos[bloque]) {
          // el sorteo de muestras de su bloque, tomado de un panelista que ya está en ese bloque
          const vecino = actuales.find(a => Math.floor((numero(a) - 1) / R) === bloque && ordenDe[a] && ordenDe[a].length === n);
          if (vecino) { const fq = (numero(vecino) - 1) % R, m = []; W[fq].forEach((pos, k2) => { m[pos] = ordenDe[vecino][k2]; }); mapeos[bloque] = m; }
          else mapeos[bloque] = barajar(muestra1, r);
        }
        W[fila].forEach((pos, k2) => { const f = mapeos[bloque][pos]; filas.push({ Sesion: s.Sesion, Valuador: v, Orden: k2 + 1, CodigoProducto: f.CodigoProducto, NombreProducto: f.NombreProducto, Rep: f.Rep }); });
      });
    });
  } else {
    const pares = P.pares || [];
    const tipo = est.tecnica;
    const tam = modo === 'triangular' ? 3 : TAM_DIF[tipo];
    const previos = juegosExistentes(priv, pares, tam);
    if (tipo === 'igualdif') {
      const combos = PATRONES_DIF.igualdif.map(c => c.join('|'));
      const cuenta = pares.map(() => ({}));
      const porPan = {}; previos.forEach(j => { const key = j.v + '_' + j.iPar; (porPan[key] = porPan[key] || { iPar: j.iPar, p: [] }).p.push(j.patron); });
      Object.values(porPan).forEach(({ iPar, p }) => { const igual = p.find(x => x[0] === x[1]), dist = p.find(x => x[0] !== x[1]); if (igual && dist) cuenta[iPar][igual + '|' + dist] = (cuenta[iPar][igual + '|' + dist] || 0) + 1; });
      nuevos.forEach(v => {
        const juegos = [];
        barajar(pares.map((_, i) => i), r).forEach(iPar => { const c = menosUsado(combos, cuenta[iPar], r); cuenta[iPar][c] = (cuenta[iPar][c] || 0) + 1; barajar(c.split('|'), r).forEach(p => juegos.push({ iPar, patron: p })); });
        juegos.forEach(({ iPar, patron }, t) => [...patron].forEach((l, k2) => filas.push({ Sesion: 'S1', Valuador: v, Orden: t * tam + k2 + 1, Rep: iPar + 1,
          NombreProducto: l === 'A' ? pares[iPar].a : pares[iPar].b, CodigoProducto: codigoNuevo(usados, r) })));
      });
    } else {
      const lista = modo === 'triangular' ? ORDENES_TRIANGULAR : tipo === 'duotrio' && est.diferencia && est.diferencia.refConstante ? PATRONES_DIF.duotrioConstante : PATRONES_DIF[tipo];
      const cuenta = pares.map(() => ({}));
      previos.forEach(j => { cuenta[j.iPar][j.patron] = (cuenta[j.iPar][j.patron] || 0) + 1; });
      nuevos.forEach(v => {
        barajar(pares.map((_, i) => i), r).forEach((iPar, t) => {
          const patron = menosUsado(lista, cuenta[iPar], r); cuenta[iPar][patron] = (cuenta[iPar][patron] || 0) + 1;
          [...patron].forEach((l, k2) => filas.push({ Sesion: 'S1', Valuador: v, Orden: t * tam + k2 + 1, Rep: iPar + 1,
            NombreProducto: l === 'A' ? pares[iPar].a : pares[iPar].b, CodigoProducto: tipo === 'duotrio' && k2 === 0 ? 'REF' : codigoNuevo(usados, r) }));
        });
      });
    }
  }
  return { nuevos, filas };
}
