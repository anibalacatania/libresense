// Estimación del espacio que ocupa un documento en Firestore, con las reglas de tamaño de la documentación de Firebase
// ("Storage size calculations"): nombre del documento + campos + 32 bytes, más las entradas de los índices automáticos
// de un solo campo (ascendente y descendente por cada campo; array-contains por cada elemento de una lista).
const bytes = s => new TextEncoder().encode(String(s)).length;
const tamTexto = s => bytes(s) + 1;
export const tamNombre = ruta => ruta.split('/').reduce((a, seg) => a + tamTexto(seg), 0) + 16;

function tamValor(v) {
  if (v == null || typeof v === 'boolean') return 1;
  if (typeof v === 'number') return 8;
  if (typeof v === 'string') return tamTexto(v);
  if (v.toMillis || v instanceof Date) return 8;                       // fecha (Timestamp)
  if (Array.isArray(v)) return v.reduce((a, x) => a + tamValor(x), 0);
  if (typeof v === 'object') return Object.entries(v).reduce((a, [k, x]) => a + tamTexto(k) + tamValor(x), 0);
  return 8;
}

// cuántos bytes suman las entradas de índice de un documento (aproximado; mismo cálculo que la app de paneles):
// entrada = nombre del documento + nombre del campo + valor + 32 · cada campo ascendente y descendente ·
// una lista además una entrada por elemento (array-contains) · los mapas se indexan por cada subcampo
function tamIndices(nombre, datos) {
  let t = 0;
  const rec = (camino, v) => {
    const campo = tamTexto(camino);
    if (Array.isArray(v)) { t += 2 * (nombre + campo + tamValor(v) + 32); v.forEach(x => { t += nombre + campo + tamValor(x) + 32; }); return; }
    if (v && typeof v === 'object' && !v.toMillis && !(v instanceof Date)) { Object.entries(v).forEach(([k, x]) => rec(camino + '.' + k, x)); return; }
    t += 2 * (nombre + campo + tamValor(v) + 32);
  };
  Object.entries(datos || {}).forEach(([k, v]) => rec(k, v));
  return t;
}

export function tamDocumento(ruta, datos) {
  const n = tamNombre(ruta);
  return n + tamValor(datos || {}) + 32 + tamIndices(n, datos);
}

export const LIMITE_GRATIS = 1024 ** 3;   // plan Spark: 1 GiB de datos guardados

// cupo diario del plan gratuito: se reinicia a la medianoche del Pacífico (05:00 en Argentina; 04:00 con horario de verano de EE. UU.)
export const LIMITE_ESCRITURAS = 20000;
export function inicioCupo(ahora = new Date()) {
  const la = new Date(ahora.toLocaleString('en-US', { timeZone: 'America/Los_Angeles' }));
  const media = new Date(la); media.setHours(0, 0, 0, 0);
  return new Date(media.getTime() + (ahora.getTime() - la.getTime()));
}
// escrituras por respuesta: de a una muestra = respuesta + progreso; todas juntas (Flash, Napping, Sorting) = una por muestra + una de progreso por envío
export const escriturasPorRespuesta = tecnica => (['flash', 'napping', 'sorting'].includes(tecnica) ? 1.1 : 2);
