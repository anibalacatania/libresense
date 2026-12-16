// Idiomas de la interfaz: español (el texto original, que también es la clave) e inglés (diccionario en en.js).
// tx('Texto en español') devuelve el texto en el idioma elegido; los {0}, {1}… se reemplazan por los argumentos.
// El idioma se elige con el selector ES / EN, queda guardado en el dispositivo y, la primera vez, sale del navegador.
import EN from './en.js';

const CLAVE = 'ls_idioma';
let idioma = (() => {
  try { const g = localStorage.getItem(CLAVE); if (g === 'es' || g === 'en') return g; } catch {}
  const nav = (typeof navigator !== 'undefined' && (navigator.languages || [navigator.language])) || [];
  return nav.some(l => String(l || '').toLowerCase().startsWith('es')) || !nav.length ? 'es' : 'en';
})();
try { document.documentElement.lang = idioma; } catch {}

const oyentes = new Set();
export const getIdioma = () => idioma;
export function setIdioma(l) {
  if (l !== 'es' && l !== 'en') return;
  idioma = l;
  try { localStorage.setItem(CLAVE, l); } catch {}
  try { document.documentElement.lang = l; } catch {}
  oyentes.forEach(f => f(l));
}
export const alCambiarIdioma = f => { oyentes.add(f); return () => oyentes.delete(f); };

export function tx(es, ...args) {
  let s = idioma === 'en' && EN[es] != null ? EN[es] : es;
  if (args.length) s = s.replace(/\{(\d+)\}/g, (m, i) => (args[i] ?? ''));
  return s;
}
// para mostrar un texto que viene de los datos (escalas, preguntas predefinidas…) solo si hay traducción
export const txSiHay = es => (idioma === 'en' && EN[es] != null ? EN[es] : es);
// formato de números y fechas según el idioma
export const loc = () => (idioma === 'en' ? 'en-US' : 'es-AR');
