// Preguntas abiertas (Symoneaux y Galmarini, cap. 12 de Varela y Ares, eds., 2014): el panelista describe cada muestra
// con sus palabras. Análisis en tres pasos, como en el capítulo:
//   1. preparar el texto: separar frases, normalizar, unificar intensidades ("demasiado ácido", "nada ácido") y
//      proponer grupos de palabras con la misma raíz ("frutado", "fruta", "frutal"), que el organizador revisa;
//   2. tabla de contingencia términos × productos;
//   3. χ² global, χ² por celda (Symoneaux et al., 2012) y análisis de correspondencias.
import { pChi2 } from './cata.js';

const sinTildes = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
// minúsculas, sin tildes ni signos
export const normalizar = s => sinTildes(s).toLowerCase().replace(/[^a-z0-9ñ\s]/g, ' ').replace(/\s+/g, ' ').trim();

// frases: se corta en comas, puntos, dos puntos, punto y coma, barras, saltos de línea y en "y", "e", "pero", "aunque", "con"
export function frases(texto) {
  return String(texto || '').split(/[,;.:\n/+()!?¡¿]|\s(?:y|e|pero|aunque|con|además|ademas)\s/i).map(x => x.trim()).filter(Boolean);
}

// expresiones (sin tildes) que no aportan al principio o al final de una frase
const RELLENO = ['no me gusto', 'no me gusta', 'no me agrado', 'me gusto', 'me gusta', 'me agrado', 'me parecio', 'lo encontre', 'se siente', 'se nota', 'tiene', 'tenia', 'es', 'era', 'esta', 'estaba',
  'muestra', 'el', 'la', 'los', 'las', 'lo', 'unos', 'unas', 'de', 'del', 'a', 'al', 'en', 'que', 'su', 'sus', 'sabor a', 'sabor de', 'gusto a', 'aroma a', 'aroma de', 'olor a', 'olor de',
  'notas de', 'nota de', 'toque de', 'toques de', 'sensacion de', 'buen', 'buena', 'aroma', 'olor', 'sabor', 'gusto', 'notas', 'nota', 'sensacion', 'en boca', 'en nariz'];
// intensidad: se descarta (como propone el cap. 12, siguiendo a Galmarini et al., 2013)…
const MODIF = ['un poco de', 'un poco', 'un toque de', 'un toque', 'un', 'una', 'muy', 'bastante', 'algo de', 'algo', 'mucho', 'mucha', 'levemente', 'ligeramente', 'super', 're', 'medio', 'apenas', 'suficientemente', 'mas', 'bien'];
const MODIF_FIN = ['alto', 'alta', 'intenso', 'intensa', 'marcado', 'marcada', 'presente', 'evidente', 'notorio', 'notoria'];
// …salvo los extremos, que se conservan como categoría aparte: "poco o nada" y "demasiado"
const NEGA = ['casi sin', 'falta de', 'le falta', 'no es', 'nada de', 'nada', 'no', 'sin', 'poco', 'poca', 'falto', 'ningun', 'ninguna'];
const EXCESO = ['demasiado', 'demasiada', 'excesivamente', 'exceso de', 'excesivo', 'excesiva', 'muy muy'];
// las expresiones más largas primero ("en boca" antes que "en")
[RELLENO, MODIF, NEGA, EXCESO].forEach(l => l.sort((a, b) => b.split(' ').length - a.split(' ').length));
const VACIAS = new Set(['', 'nada', 'ninguno', 'ninguna', 'no se', 'nose', 'na', 'x', 'nada en particular', 'nada especial', 'ninguna en particular', 'no', 'idem', 'igual', 'n a', 'sin comentarios', 'ok', 'todo bien', 'no me gusto', 'no me gusta', 'me gusto', 'me gusta', 'no me agrado', 'me agrado', 'nada me gusto', 'nada me gusta', 'todo me gusto']);
const CORTAS = new Set(['de', 'del', 'a', 'al', 'la', 'el', 'los', 'las', 'y', 'en', 'un', 'una', 'con', 'que', 'lo', 'muy', 'mas', 'se']);
const SUFIJOS = ['amiento', 'imiento', 'encia', 'ancia', 'mente', 'idad', 'ente', 'ante', 'eza', 'osa', 'oso', 'ada', 'ado', 'ida', 'ido', 'ura', 'ico', 'ica', 'or', 'ez', 'al', 'o', 'a', 'e'];
const UNIR = { dulz: 'dulc', amader: 'mader', acidul: 'acid', avainill: 'vainill', afrut: 'frut' };   // raíces distintas de un mismo término
// raíz aproximada de una palabra (sin plural, género ni sufijos frecuentes): frutado, frutal, fruta → frut
export function raiz(w) {
  if (w.length > 3) {
    if (w.endsWith('ces') && w.length > 5) w = w.slice(0, -3) + 'z';
    else if (w.endsWith('es') && w.length > 4 && !/[aeiou]/.test(w.charAt(w.length - 3))) w = w.slice(0, -2);
    else if (w.endsWith('s')) w = w.slice(0, -1);
    for (const s of SUFIJOS) if (w.endsWith(s) && w.length - s.length >= 3) { w = w.slice(0, -s.length); break; }
  }
  return UNIR[w] || w;
}

// una frase → { variante (texto limpio, con tildes, para mostrar), clave (para agrupar), polo: '' | 'no' | 'demasiado' }
export function analizarFrase(f) {
  const orig = String(f || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
  const norm = orig.map(normalizar);
  if (VACIAS.has(norm.join(' '))) return null;
  let i = 0, j = norm.length, polo = '';
  const empieza = lista => { for (const w of lista) { const ws = w.split(' '); if (j - i > ws.length && ws.every((x, k) => norm[i + k] === x)) return ws.length; } return 0; };
  const termina = lista => { for (const w of lista) { const ws = w.split(' '); if (j - i > ws.length && ws.every((x, k) => norm[j - ws.length + k] === x)) return ws.length; } return 0; };
  for (let vuelta = 0; vuelta < 8; vuelta++) {
    let k;
    if ((k = empieza(RELLENO))) { i += k; continue; }
    if ((k = empieza(EXCESO))) { i += k; if (!polo) polo = 'demasiado'; continue; }
    if ((k = empieza(MODIF))) { i += k; continue; }
    if ((k = empieza(NEGA))) { i += k; polo = 'no'; continue; }
    break;
  }
  for (let vuelta = 0; vuelta < 4; vuelta++) { const k = termina([...MODIF_FIN, ...RELLENO, ...MODIF]); if (!k) break; j -= k; }
  const resto = norm.slice(i, j).join(' ');
  if (VACIAS.has(resto) || resto.length < 2) return null;
  const pal = norm.slice(i, j).filter(w => !CORTAS.has(w));
  if (!pal.length) return null;
  const texto = orig.slice(i, j).join(' ');
  return { variante: (polo === 'no' ? 'poco o nada: ' : polo === 'demasiado' ? 'demasiado ' : '') + texto, clave: (polo ? polo + ':' : '') + pal.map(raiz).join(' '), polo };
}

export const capital = s => s.charAt(0).toUpperCase() + s.slice(1);
// comentarios: [{ Valuador, Producto, Pregunta, texto }] → menciones [{ ..., frase, variante }] (cada variante cuenta
// una vez por panelista y respuesta) y grupos propuestos { clave: { nombre, variantes: { variante: n } } }
export function procesarComentarios(comentarios) {
  const menciones = [];
  for (const c of comentarios) {
    const vistas = new Set();
    for (const fr of frases(c.texto)) {
      const a = analizarFrase(fr); if (!a || vistas.has(a.variante)) continue;
      vistas.add(a.variante);
      menciones.push({ ...c, frase: fr, variante: a.variante, clave: a.clave });
    }
  }
  return menciones;
}

// grupos finales: los propuestos (misma clave) más lo que cambió el organizador (dicc: { variante: nombre del grupo })
export function agrupar(menciones, dicc = {}) {
  const porClave = {};
  menciones.forEach(m => { const g = (porClave[m.clave] = porClave[m.clave] || {}); g[m.variante] = (g[m.variante] || 0) + 1; });
  const nombreAuto = {};
  Object.values(porClave).forEach(vs => { const top = Object.entries(vs).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0]; Object.keys(vs).forEach(v => { nombreAuto[v] = capital(top); }); });
  const grupoDe = v => dicc[v] || nombreAuto[v] || capital(v);
  const grupos = {};
  menciones.forEach(m => { const n = grupoDe(m.variante); const g = (grupos[n] = grupos[n] || { nombre: n, n: 0, variantes: {} }); g.n++; g.variantes[m.variante] = (g.variantes[m.variante] || 0) + 1; });
  return { grupos, grupoDe };
}

// tabla términos × columnas (productos) con los términos citados al menos `minimo` veces.
// etiqueta(m) da el término de cada mención (el grupo, o el grupo con "+"/"−" si se juntan gustos y disgustos)
export function tablaContingencia(menciones, etiqueta, columnas, { minimo = 3, excluir = [] } = {}) {
  const ex = new Set(excluir), cuenta = {};
  menciones.forEach(m => { const t = etiqueta(m); if (!t || ex.has(t) || ex.has(t.replace(/^[+−] /, ''))) return; const c = (cuenta[t] = cuenta[t] || {}); c[m.Producto] = (c[m.Producto] || 0) + 1; });
  const total = t => columnas.reduce((s, c) => s + (cuenta[t][c] || 0), 0);
  const terminos = Object.keys(cuenta).filter(t => total(t) >= minimo).sort((a, b) => total(b) - total(a) || a.localeCompare(b, 'es'));
  const tabla = Object.fromEntries(columnas.map(c => [c, Object.fromEntries(terminos.map(t => [t, cuenta[t][c] || 0]))]));
  return { terminos, tabla };
}

// χ² global de independencia y χ² por celda (tabla 2 × 2 de la celda contra el resto; Symoneaux et al., 2012)
export function chi2Celdas(columnas, terminos, tabla) {
  const tot = t => columnas.reduce((s, c) => s + tabla[c][t], 0), totC = c => terminos.reduce((s, t) => s + tabla[c][t], 0);
  const N = terminos.reduce((s, t) => s + tot(t), 0);
  let chi2 = 0; const celdas = {};
  for (const t of terminos) {
    celdas[t] = {};
    for (const c of columnas) {
      const a = tabla[c][t], fi = tot(t), co = totC(c), esp = N ? (fi * co) / N : 0;
      if (esp > 0) chi2 += (a - esp) ** 2 / esp;
      const b = fi - a, cc = co - a, d = N - fi - co + a, den = (a + b) * (cc + d) * (a + cc) * (b + d);
      const x = den > 0 ? (N * (a * d - b * cc) ** 2) / den : 0;
      celdas[t][c] = { n: a, esperado: esp, chi2: x, p: den > 0 ? pChi2(x, 1) : 1, signo: a > esp ? '+' : a < esp ? '−' : '' };
    }
  }
  const gl = (terminos.length - 1) * (columnas.length - 1);
  return { chi2, gl, p: gl > 0 ? pChi2(chi2, gl) : 1, N, celdas };
}
export const estrellasP = p => (p <= 0.001 ? '***' : p <= 0.01 ? '**' : p <= 0.05 ? '*' : '');
