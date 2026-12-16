// Generador de diseño: repeticiones repartidas en sesiones + cuadrado de Williams por sesión.
// (Mismo algoritmo que la app anterior (Google Sheets), verificado con 2.496 combinaciones.)

export function ordenNatural(a, b) { return String(a).localeCompare(String(b), undefined, { numeric: true }); }

export function rng(seed) { // mulberry32: aleatorio reproducible con semilla
  let a = (seed >>> 0) || 1;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function barajar(arr, r) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// Cuadrado de Williams (igual que crossdes::williams): n filas si n es par, 2n si es impar
export function williams(n) {
  if (n === 1) return [[0]];
  const primera = [0];
  let lo = 1, hi = n - 1, t = true;
  while (primera.length < n) { primera.push(t ? lo++ : hi--); t = !t; }
  const filas = [];
  for (let i = 0; i < n; i++) filas.push(primera.map(x => (x + i) % n));
  return n % 2 ? filas.concat(filas.map(f => [...f].reverse())) : filas;
}

// Repetición = cuántas veces pasa cada vino por el panel (8 vinos × 3 rep = 24 muestras).
// Sesión = cada reunión: las muestras se reparten de a "porSesion" (24 de a 6 = 4 sesiones;
// de a 7 = 7+7+7+3). Un mismo vino nunca se repite dentro de una sesión.
// Dentro de cada sesión el orden por panelista sigue un cuadrado de Williams.
export function tamaniosSesiones(total, porSesion, parejo) {
  const n = Math.ceil(total / porSesion);
  if (parejo) {
    const base = Math.floor(total / n), extra = total % n;
    return Array.from({ length: n }, (_, i) => base + (i < extra ? 1 : 0));
  }
  return Array.from({ length: n }, (_, i) => Math.min(porSesion, total - i * porSesion));
}

export function generarDiseno({ vinos, porSesion, reps, nPanelistas, parejo, semilla, repetirCodigos = false }) {
  const r = rng(semilla);
  const tam = tamaniosSesiones(vinos.length * reps, porSesion, parejo);

  // Repartir las copias: en cada sesión se eligen vinos distintos, priorizando los que
  // tienen más repeticiones pendientes (así nunca queda un vino "atascado" al final).
  const restan = {}; vinos.forEach(v => { restan[v] = reps; });
  const usadas = {}; vinos.forEach(v => { usadas[v] = 0; });
  const contenidos = tam.map(t => {
    const orden = barajar(vinos, r).filter(v => restan[v] > 0).sort((a, b) => restan[b] - restan[a]);
    const elegidos = orden.slice(0, t);
    return barajar(elegidos, r).map(v => { restan[v]--; usadas[v]++; return { vino: v, rep: usadas[v] }; });
  });

  // códigos de 3 dígitos únicos en todo el estudio; con repetirCodigos, el mismo juego de códigos en cada sesión
  // (se usan las mismas copas): únicos dentro de la sesión, repartidos al azar entre los vinos de cada sesión
  const codigos = barajar(Array.from({ length: 900 }, (_, i) => String(100 + i)), r);
  let ic = 0;
  const juego = repetirCodigos ? codigos.slice(0, Math.max(...tam)) : null;
  const codigoDe = {};   // repetirCodigos: el código que ya tuvo cada vino, para que lo conserve en las sesiones siguientes

  const panelistas = Array.from({ length: nPanelistas }, (_, i) => 'V' + (i + 1));
  const sesiones = [], diseno = [];
  contenidos.forEach((muestras, si) => {
    const sesion = 'S' + (si + 1);
    if (juego) {
      // un vino que ya apareció conserva su código (si no lo tomó otro en esta sesión); los demás reciben códigos libres del juego, al azar
      const usados = new Set();
      muestras.forEach(m => { const c = codigoDe[m.vino]; if (c && !usados.has(c)) { m.codigo = c; usados.add(c); } });
      const libres = barajar(juego.filter(c => !usados.has(c)), r);
      muestras.forEach(m => { if (!m.codigo) { m.codigo = libres.shift(); usados.add(m.codigo); } if (!codigoDe[m.vino]) codigoDe[m.vino] = m.codigo; });
    }
    else muestras.forEach(m => { m.codigo = codigos[ic++]; });
    const W = williams(muestras.length);
    const mapeos = {}; // un orden aleatorio de muestras por cada bloque de panelistas
    panelistas.forEach((v, pi) => {
      const bloque = Math.floor(pi / W.length), fila = pi % W.length;
      if (!mapeos[bloque]) mapeos[bloque] = barajar(muestras, r);
      W[fila].forEach((pos, k) => {
        const m = mapeos[bloque][pos];
        diseno.push({ Sesion: sesion, Valuador: v, Orden: k + 1, NombreProducto: m.vino, Rep: m.rep, CodigoProducto: m.codigo });
      });
    });
    const ordenadas = [...muestras].sort((a, b) => ordenNatural(a.vino, b.vino));
    sesiones.push({
      Sesion: sesion, NMuestras: muestras.length,
      Vinos: ordenadas.map(m => `${m.vino} (r${m.rep}, ${m.codigo})`).join(' | '),
      muestras: ordenadas, filasWilliams: W.length,
    });
  });
  return { sesiones, diseno, totalMuestras: vinos.length * reps };
}


// Perfil Flash (Delarue, cap. 7): todas las muestras juntas, codificadas con LETRAS (A, B, C…) para evitar
// errores al reportar. Las letras se asignan al azar a los vinos y son las mismas para todos los panelistas
// (cada copa lleva su letra). Sin Williams: la evaluación es simultánea y comparativa.
// Cada repetición es una sesión con un nuevo sorteo de letras. Duplicados opcionales: el mismo vino servido
// dos veces en la sesión con otra letra (para mirar repetibilidad; el panelista no debe saberlo).
export const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
export function generarDisenoFlash({ vinos, reps, duplicados = [], nPanelistas, semilla }) {
  const r = rng(semilla);
  const panelistas = Array.from({ length: nPanelistas }, (_, i) => 'V' + (i + 1));
  const sesiones = [], diseno = [];
  for (let k = 1; k <= reps; k++) {
    const sesion = 'S' + k;
    const items = [...vinos.map(v => ({ vino: v, rep: k })), ...duplicados.map(v => ({ vino: `${v} (dup)`, rep: k }))];
    const muestras = barajar(items, r).map((m, i) => ({ ...m, codigo: LETRAS[i] }));
    panelistas.forEach(v => muestras.forEach((m, i) =>
      diseno.push({ Sesion: sesion, Valuador: v, Orden: i + 1, NombreProducto: m.vino, Rep: m.rep, CodigoProducto: m.codigo })));
    sesiones.push({
      Sesion: sesion, NMuestras: muestras.length,
      Vinos: muestras.map(m => `${m.codigo}: ${m.vino}`).join(' | '),
      muestras, filasWilliams: 1,
    });
  }
  return { sesiones, diseno, totalMuestras: (vinos.length + duplicados.length) * reps };
}

// Orden fijo (uso didáctico): todos los panelistas prueban las muestras en el mismo orden (el de la lista de vinos),
// sin Williams y sin códigos al azar: cada vino se identifica como "Vino 1", "Vino 2"… según su lugar en la lista.
// Las repeticiones siguen el mismo orden (todos los vinos de la rep. 1, después los de la rep. 2…) y se reparten
// en sesiones consecutivas; un vino no se repite dentro de una sesión.
export function generarDisenoFijo({ vinos, porSesion, reps, nPanelistas, parejo, prefijo = 'Muestra' }) {
  const tam = tamaniosSesiones(vinos.length * reps, porSesion, parejo);
  const etiqueta = v => `${prefijo} ${vinos.indexOf(v) + 1}`;
  const secuencia = [];
  for (let k = 1; k <= reps; k++) vinos.forEach(v => secuencia.push({ vino: v, rep: k, codigo: etiqueta(v) }));
  const panelistas = Array.from({ length: nPanelistas }, (_, i) => 'V' + (i + 1));
  const sesiones = [], diseno = [];
  let i0 = 0;
  tam.forEach((t, si) => {
    const sesion = 'S' + (si + 1);
    const muestras = secuencia.slice(i0, i0 + t); i0 += t;
    panelistas.forEach(v => muestras.forEach((m, k) =>
      diseno.push({ Sesion: sesion, Valuador: v, Orden: k + 1, NombreProducto: m.vino, Rep: m.rep, CodigoProducto: m.codigo })));
    sesiones.push({
      Sesion: sesion, NMuestras: muestras.length,
      Vinos: muestras.map(m => `${m.codigo}: ${m.vino} (r${m.rep})`).join(' | '),
      muestras, filasWilliams: 1,
    });
  });
  return { sesiones, diseno, totalMuestras: vinos.length * reps };
}

// Napping didáctico: todos prueban las muestras en el mismo orden, identificadas con letras (A, B, C…) como en el
// Perfil Flash. La letra sigue el orden de la lista de vinos (A = el primero); los duplicados van al final.
// Cada repetición es una sesión con el mismo orden y las mismas letras.
export function generarDisenoNapFijo({ vinos, duplicados = [], reps, nPanelistas }) {
  const panelistas = Array.from({ length: nPanelistas }, (_, i) => 'V' + (i + 1));
  const items = [...vinos, ...duplicados.map(d => `${d} (dup)`)];
  const sesiones = [], diseno = [];
  for (let k = 1; k <= reps; k++) {
    const sesion = 'S' + k;
    const muestras = items.map((v, i) => ({ vino: v, rep: k, codigo: LETRAS[i] }));
    panelistas.forEach(v => muestras.forEach((m, i) =>
      diseno.push({ Sesion: sesion, Valuador: v, Orden: i + 1, NombreProducto: m.vino, Rep: m.rep, CodigoProducto: m.codigo })));
    sesiones.push({ Sesion: sesion, NMuestras: muestras.length, Vinos: muestras.map(m => `${m.codigo}: ${m.vino}`).join(' | '), muestras, filasWilliams: 1 });
  }
  return { sesiones, diseno, totalMuestras: items.length * reps };
}


// Concurso de vinos (Norma OIV, arts. 9 y 10): todos los jurados degustan las mismas muestras en el mismo orden
// (el de la lista, que el organizador arma por categoría), de a una y no comparativamente. Cada muestra tiene UN número
// de servicio de 3 cifras al azar (distinto del de inscripción), el mismo para todos los jurados: es el que va en la botella
// enfundada. Las muestras se reparten en series (sesiones) de "porSesion" (la norma recomienda series de 15).
export function generarDisenoConcurso({ vinos, porSesion, nPanelistas, semilla }) {
  const r = rng(semilla);
  const codigos = barajar(Array.from({ length: 900 }, (_, i) => String(100 + i)), r);
  const tam = tamaniosSesiones(vinos.length, porSesion, true);
  const panelistas = Array.from({ length: nPanelistas }, (_, i) => 'V' + (i + 1));
  const sesiones = [], diseno = [];
  let i0 = 0;
  tam.forEach((t, si) => {
    const sesion = 'S' + (si + 1);
    const muestras = vinos.slice(i0, i0 + t).map((v, k) => ({ vino: v, rep: 1, codigo: codigos[i0 + k] })); i0 += t;
    panelistas.forEach(v => muestras.forEach((m, k) =>
      diseno.push({ Sesion: sesion, Valuador: v, Orden: k + 1, NombreProducto: m.vino, Rep: 1, CodigoProducto: m.codigo })));
    sesiones.push({ Sesion: sesion, NMuestras: muestras.length, Vinos: muestras.map(m => `${m.codigo}: ${m.vino}`).join(' | '), muestras, filasWilliams: 1 });
  });
  return { sesiones, diseno, totalMuestras: vinos.length };
}

// Prueba triangular (ISO 4120): para cada par de muestras (A, B), cada panelista recibe una tríada con dos copas iguales
// y una distinta. Se usan los 6 órdenes posibles (AAB, ABA, BAA, ABB, BAB, BBA) balanceados: con un múltiplo de 6
// panelistas cada orden sale la misma cantidad de veces. Cada copa lleva un código de 3 cifras único en todo el estudio.
// En el diseño, la tríada t ocupa los órdenes 3t-2, 3t-1 y 3t (una fila por copa); Rep = número de par.
export const ORDENES_TRIANGULAR = ['AAB', 'ABA', 'BAA', 'ABB', 'BAB', 'BBA'];
export function generarDisenoTriangular({ pares, nPanelistas, semilla }) {
  const r = rng(semilla);
  const total = pares.length * nPanelistas * 3;
  const codigos = barajar(Array.from({ length: 900 }, (_, i) => String(100 + i)), r).slice(0, total);
  const panelistas = Array.from({ length: nPanelistas }, (_, i) => 'V' + (i + 1));
  // orden de presentación de cada par: se reparten los 6 órdenes entre los panelistas (al azar, pero balanceado)
  const asignacion = pares.map(() => { const base = []; while (base.length < nPanelistas) base.push(...barajar([...ORDENES_TRIANGULAR], r)); return base.slice(0, nPanelistas); });
  const diseno = []; let c = 0;
  panelistas.forEach((v, pi) => {
    const ordenPares = barajar(pares.map((_, i) => i), r);       // cada panelista recibe los pares en distinto orden
    ordenPares.forEach((iPar, t) => {
      const patron = asignacion[iPar][pi];
      [...patron].forEach((letra, k) => diseno.push({ Sesion: 'S1', Valuador: v, Orden: t * 3 + k + 1, Rep: iPar + 1,
        NombreProducto: letra === 'A' ? pares[iPar].a : pares[iPar].b, CodigoProducto: codigos[c++], Patron: patron, Letra: letra }));
    });
  });
  const sesiones = [{ Sesion: 'S1', NMuestras: pares.length, Vinos: pares.map((p, i) => `Par ${i + 1}: ${p.a} vs ${p.b}`).join(' | ') }];
  return { sesiones, diseno, pares };
}

// ---- Otras pruebas de diferencia (dúo-trío ISO 10399, tétrada, igual-diferente). Cada "juego" son tam copas seguidas
// en el diseño (Orden = juego·tam + k + 1); Patron dice qué muestra (A o B) va en cada copa.
//   dúo-trío: la 1ª copa es la referencia (código REF) y las otras dos se codifican; referencia balanceada (A y B) o constante (A)
//   tétrada: 4 copas, 2 de cada muestra, en los 6 órdenes posibles
//   igual-diferente: por cada par, cada panelista recibe un par igual (AA o BB) y uno distinto (AB o BA), en orden al azar
export const TAM_DIF = { duotrio: 3, tetrada: 4, igualdif: 2 };
export const PATRONES_DIF = {
  duotrio: ['AAB', 'ABA', 'BAB', 'BBA'], duotrioConstante: ['AAB', 'ABA'],
  tetrada: ['AABB', 'ABAB', 'ABBA', 'BBAA', 'BABA', 'BAAB'],
  igualdif: [['AA', 'AB'], ['AA', 'BA'], ['BB', 'AB'], ['BB', 'BA']],
};
export function generarDisenoDiferencia({ tipo, pares, nPanelistas, semilla, refConstante = false }) {
  const r = rng(semilla);
  const tam = TAM_DIF[tipo];
  const lista = tipo === 'duotrio' && refConstante ? PATRONES_DIF.duotrioConstante : PATRONES_DIF[tipo];
  const porPan = tipo === 'igualdif' ? 2 : 1;
  const total = pares.length * nPanelistas * tam * porPan;
  const codigos = barajar(Array.from({ length: 900 }, (_, i) => String(100 + i)), r).slice(0, total);
  const panelistas = Array.from({ length: nPanelistas }, (_, i) => 'V' + (i + 1));
  const asignacion = pares.map(() => { const base = []; while (base.length < nPanelistas) base.push(...barajar([...lista], r)); return base.slice(0, nPanelistas); });
  const diseno = []; let c = 0;
  panelistas.forEach((v, pi) => {
    const juegos = [];
    barajar(pares.map((_, i) => i), r).forEach(iPar => {
      const a = asignacion[iPar][pi];
      if (tipo === 'igualdif') barajar([...a], r).forEach(p => juegos.push({ iPar, patron: p }));
      else juegos.push({ iPar, patron: a });
    });
    juegos.forEach(({ iPar, patron }, t) => {
      [...patron].forEach((letra, k) => diseno.push({ Sesion: 'S1', Valuador: v, Orden: t * tam + k + 1, Rep: iPar + 1,
        NombreProducto: letra === 'A' ? pares[iPar].a : pares[iPar].b,
        CodigoProducto: tipo === 'duotrio' && k === 0 ? 'REF' : codigos[c++], Patron: patron, Letra: letra }));
    });
  });
  const nJuegos = pares.length * porPan;
  const sesiones = [{ Sesion: 'S1', NMuestras: nJuegos, Vinos: pares.map((p, i) => `Par ${i + 1}: ${p.a} vs ${p.b}`).join(' | ') }];
  return { sesiones, diseno, pares };
}
