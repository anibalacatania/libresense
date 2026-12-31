// Técnicas sensoriales y lista de descriptores (con grupos opcionales)
import { rng, barajar } from './diseno.js';
import { txSiHay } from './i18n.js';

export const TECNICAS = {
  descriptiva: { nombre: 'QDA (Quantitative Descriptive Analysis)', corto: 'QDA', color: 'bg-indigo-100 text-indigo-700' },
  rata: { nombre: 'RATA (Rate-All-That-Apply)', corto: 'RATA', color: 'bg-pink-100 text-pink-700' },
  flash: { nombre: 'Perfil Flash', corto: 'Flash', color: 'bg-amber-100 text-amber-800' },
  libre: { nombre: 'Perfil de libre elección', corto: 'Libre elección', color: 'bg-orange-100 text-orange-800' },
  psp: { nombre: 'Posicionamiento sensorial polarizado (PSP)', corto: 'PSP', color: 'bg-fuchsia-100 text-fuchsia-800' },
  abierta: { nombre: 'Preguntas abiertas (comentarios libres)', corto: 'Preguntas abiertas', color: 'bg-teal-100 text-teal-800' },
  ideal: { nombre: 'Perfil ideal (IPM)', corto: 'Perfil ideal', color: 'bg-emerald-100 text-emerald-800' },
  napping: { nombre: 'Napping (mapeo proyectivo)', corto: 'Napping', color: 'bg-emerald-100 text-emerald-800' },
  cata: { nombre: 'CATA con aceptabilidad', corto: 'CATA', color: 'bg-sky-100 text-sky-800' },
  sorting: { nombre: 'Sorting (agrupamiento libre)', corto: 'Sorting', color: 'bg-violet-100 text-violet-800' },
  concurso: { nombre: 'Concurso de vinos (ficha OIV-UIOE)', corto: 'Concurso', color: 'bg-rose-100 text-rose-800' },
  triangular: { nombre: 'Prueba triangular (ISO 4120)', corto: 'Triangular', color: 'bg-teal-100 text-teal-800' },
  duotrio: { nombre: 'Prueba dúo-trío (ISO 10399)', corto: 'Dúo-trío', color: 'bg-emerald-100 text-emerald-800' },
  tetrada: { nombre: 'Prueba de tétrada', corto: 'Tétrada', color: 'bg-blue-100 text-blue-800' },
  igualdif: { nombre: 'Prueba igual-diferente', corto: 'Igual-diferente', color: 'bg-stone-200 text-stone-800' },
  jar: { nombre: 'Aceptabilidad con JAR (justo como me gusta)', corto: 'JAR', color: 'bg-yellow-100 text-yellow-800' },
  tds: { nombre: 'TDS (dominancia temporal de las sensaciones)', corto: 'TDS', color: 'bg-orange-100 text-orange-800' },
  tcata: { nombre: 'TCATA (CATA temporal)', corto: 'TCATA', color: 'bg-cyan-100 text-cyan-800' },
  ti: { nombre: 'Tiempo-intensidad (TI)', corto: 'TI', color: 'bg-red-100 text-red-800' },
  ranking: { nombre: 'Ranking (ordenamiento)', corto: 'Ranking', color: 'bg-lime-100 text-lime-800' },
  formulario: { nombre: 'Cuestionario', corto: 'Cuestionario', color: 'bg-lime-100 text-lime-800' },
};

// ---- Concurso de vinos: fichas de degustación OIV-UIOE (Norma OIV de los concursos internacionales, anexos 3.1, 3.2 y 3.3).
// Cada línea tiene 5 casillas, de Excelente a Insuficiente, con los puntos de la ficha. Máximo 100 puntos en las tres.
const F = (g, n, p) => ({ g, n, p, k: g === 'Armonía' ? 'Armonía - Juicio global' : `${g}: ${n}` });
export const FICHAS_OIV = {
  tranquilos: { nombre: 'Vinos tranquilos', anexo: '3.1', filas: [
    F('Vista', 'Limpidez', [5, 4, 3, 2, 1]), F('Vista', 'Aspecto aparte de la limpidez', [10, 8, 6, 4, 2]),
    F('Olfato', 'Franqueza', [6, 5, 4, 3, 2]), F('Olfato', 'Intensidad positiva', [8, 7, 6, 4, 2]), F('Olfato', 'Calidad', [16, 14, 12, 10, 8]),
    F('Gusto', 'Franqueza', [6, 5, 4, 3, 2]), F('Gusto', 'Intensidad positiva', [8, 7, 6, 4, 2]), F('Gusto', 'Persistencia armoniosa', [8, 7, 6, 5, 4]), F('Gusto', 'Calidad', [22, 19, 16, 13, 10]),
    F('Armonía', 'Juicio global', [11, 10, 9, 8, 7]),
  ] },
  espumosos: { nombre: 'Vinos espumosos y de aguja', anexo: '3.2', filas: [
    F('Vista', 'Limpidez', [5, 4, 3, 2, 1]), F('Vista', 'Aspecto aparte de la limpidez', [10, 8, 6, 4, 2]), F('Vista', 'Efervescencia', [10, 8, 6, 4, 2]),
    F('Olfato', 'Franqueza', [7, 6, 5, 4, 3]), F('Olfato', 'Intensidad positiva', [7, 6, 5, 4, 3]), F('Olfato', 'Calidad', [14, 12, 10, 8, 6]),
    F('Gusto', 'Franqueza', [7, 6, 5, 4, 3]), F('Gusto', 'Intensidad positiva', [7, 6, 5, 4, 3]), F('Gusto', 'Persistencia armoniosa', [7, 6, 5, 4, 3]), F('Gusto', 'Calidad', [14, 12, 10, 8, 6]),
    F('Armonía', 'Juicio global', [12, 11, 10, 9, 8]),
  ] },
  espirituosas: { nombre: 'Bebidas espirituosas de origen vitivinícola', anexo: '3.3', filas: [
    F('Vista', 'Limpidez', [5, 4, 3, 2, 1]), F('Vista', 'Color', [5, 4, 3, 2, 1]),
    F('Olfato', 'Tipicidad', [6, 5, 4, 3, 2]), F('Olfato', 'Calidad', [15, 13, 11, 9, 7]), F('Olfato', 'Intensidad positiva', [9, 7, 5, 3, 1]),
    F('Gusto', 'Tipicidad', [8, 7, 6, 5, 4]), F('Gusto', 'Calidad', [20, 18, 14, 10, 6]), F('Gusto', 'Persistencia armoniosa', [12, 10, 8, 6, 4]),
    F('Armonía', 'Juicio global', [20, 18, 14, 10, 6]),
  ] },
};
export const NIVELES_FICHA = ['Excelente', 'Muy bueno', 'Bueno', 'Suficiente', 'Insuficiente'];
export const fichaDe = est => FICHAS_OIV[(est && est.concurso && est.concurso.ficha) || 'tranquilos'] || FICHAS_OIV.tranquilos;
// recompensas (art. 14): umbrales mínimos de la nota final
export const MEDALLAS_OIV = [['Gran Oro', 92], ['Oro', 85], ['Plata', 82], ['Bronce', 80]];
// palabra para la lista fija de cada técnica
export const palabraLista = t => txSiHay(t === 'rata' ? 'descriptores' : t === 'cata' ? 'términos' : t === 'jar' ? 'atributos JAR' : 'atributos');
export const nombreTecnica = t => txSiHay((TECNICAS[t] || TECNICAS.descriptiva).nombre);

export const ESCALAS_RATA = {
  3: ['Bajo', 'Medio', 'Alto'],
  5: ['1', '2', '3', '4', '5'],
};
export const etiquetasRata = n => (ESCALAS_RATA[n] || ESCALAS_RATA[3]).map(txSiHay);

// Texto → estructura.
//   "# Aroma"      título de modalidad (nivel 1)
//   "## Cítricos"  subgrupo / macrocategoría (nivel 2)
//   "Limón"        descriptor
// Si un descriptor se repite en distintos grupos (ej. "Limón" en Aroma y en Sabor),
// la columna de resultados se llama "Aroma: Limón" / "Sabor: Limón".
export function parsearDescriptores(txt) {
  const items = [];
  let g1 = '', g2 = '';
  for (const cruda of String(txt || '').split(/\r?\n/)) {
    const l = cruda.replace(/\s+/g, ' ').trim();
    if (!l) continue;
    const m = l.match(/^(#{1,2})\s*(.*)$/);
    if (m) {
      const n = m[2].trim(); if (!n) continue;
      if (m[1] === '#') { g1 = n; g2 = ''; items.push({ t: 'g1', n }); }
      else { g2 = n; items.push({ t: 'g2', n }); }
      continue;
    }
    for (const parte of l.split(/\t|;/)) {
      const n = parte.trim(); if (n) items.push({ t: 'a', n, g1, g2 });
    }
  }
  const attrs = items.filter(i => i.t === 'a');
  const cuenta = {}; attrs.forEach(a => { cuenta[a.n] = (cuenta[a.n] || 0) + 1; });
  attrs.forEach(a => { a.k = cuenta[a.n] > 1 ? `${a.g1 || a.g2 || 'Grupo'}: ${a.n}` : a.n; });
  const claves = attrs.map(a => a.k);
  const dup = [...new Set(claves.filter((k, i) => claves.indexOf(k) !== i))];
  const malos = claves.filter(k => /[|]/.test(k) || k.length > 120);
  const hayGrupos = items.some(i => i.t !== 'a');
  return {
    claves, dup, malos, hayGrupos,
    estructura: hayGrupos || attrs.some(a => a.k !== a.n) ? items.map(({ t, n, k }) => (t === 'a' ? { t, n, k } : { t, n })) : null,
  };
}

// Estructura guardada → bloques para mostrar: [{ g1, g2, attrs:[{k,n}] }]
// Con ordenAzar, los descriptores se mezclan dentro de cada bloque (los grupos quedan en su lugar),
// de forma distinta pero fija para cada panelista.
export function bloquesDe(est, semillaTxt) {
  const items = est.estructura || est.atributos.map(k => ({ t: 'a', n: k, k }));
  const bloques = [];
  let g1 = '', g2 = '', act = null;
  const nuevo = () => { act = { g1, g2, attrs: [] }; bloques.push(act); };
  for (const it of items) {
    if (it.t === 'g1') { g1 = it.n; g2 = ''; act = null; }
    else if (it.t === 'g2') { g2 = it.n; act = null; }
    else { if (!act) nuevo(); act.attrs.push({ k: it.k, n: it.n }); }
  }
  if (est.ordenAzar && semillaTxt) {
    let h = 2166136261; for (const c of semillaTxt) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
    const r = rng(h >>> 0);
    bloques.forEach(b => { b.attrs = barajar(b.attrs, r); });
  }
  // marcar cuándo mostrar cada título (solo al cambiar)
  let ult1 = null;
  bloques.forEach(b => { b.mostrarG1 = b.g1 && b.g1 !== ult1; ult1 = b.g1; });
  return bloques;
}

// Texto para volver a editar (de estructura a texto)
export function estructuraATexto(est) {
  if (!est.estructura) return est.atributos.join('\n');
  return est.estructura.map(i => (i.t === 'g1' ? '\n# ' + i.n : i.t === 'g2' ? '## ' + i.n : i.n)).join('\n').trim();
}

// Perfil Flash: de las posiciones elegidas por el panelista (1 = menos intenso; números repetidos = empate)
// a rangos 1..n, con empates promediados (rango medio), como se analiza habitualmente.
export function rangosDesdePosiciones(pos) {
  const ks = Object.keys(pos).sort((a, b) => pos[a] - pos[b]);
  const out = {};
  let i = 0;
  while (i < ks.length) {
    let j = i; while (j + 1 < ks.length && pos[ks[j + 1]] === pos[ks[i]]) j++;
    const r = (i + 1 + j + 1) / 2;
    for (let t = i; t <= j; t++) out[ks[t]] = r;
    i = j + 1;
  }
  return out;
}

// Napping (Dehlholm, cap. 9): hojas posibles, en cm, con origen en la esquina inferior izquierda
export const HOJAS = {
  rect: { nombre: 'Rectangular 60 × 40 cm (Napping)', ancho: 60, alto: 40, redonda: false },
  cuad: { nombre: 'Cuadrada 60 × 60 cm (mapeo proyectivo)', ancho: 60, alto: 60, redonda: false },
  redonda: { nombre: 'Redonda, 40 cm de diámetro', ancho: 40, alto: 40, redonda: true },
};
// claves de las coordenadas en cada respuesta: "<tarea>_X" / "<tarea>_Y"
export const claveX = t => `${t}_X`, claveY = t => `${t}_Y`;


// ---- Cuestionario del consumidor: preguntas predefinidas (los ids sirven para segmentar en los análisis)
export const PREGUNTAS_PERFIL = [
  { id: 'edad', texto: 'Edad', opciones: ['18 a 24', '25 a 34', '35 a 44', '45 a 54', '55 a 64', '65 o más'] },
  { id: 'genero', texto: 'Género', opciones: ['Mujer', 'Varón', 'Otro', 'Prefiero no decir'] },
  { id: 'frecuencia', texto: '¿Con qué frecuencia consumís este tipo de producto?', opciones: ['Todos los días', 'Varias veces por semana', 'Una vez por semana', 'Una o dos veces por mes', 'Menos de una vez por mes', 'Nunca'] },
  { id: 'compra', texto: '¿Dónde lo comprás habitualmente?', opciones: ['Supermercado', 'Almacén o autoservicio', 'Tienda especializada o dietética', 'Por internet', 'No lo compro'] },
  { id: 'conocimiento', texto: '¿Cuánto sabés de este tipo de producto?', opciones: ['Nada', 'Poco', 'Bastante', 'Mucho / trabajo en el sector'] },
  { id: 'residencia', texto: '¿Dónde vivís? (provincia o país)', opciones: [] },
];
export const PERFIL_POR_DEFECTO = ['edad', 'genero', 'frecuencia', 'compra', 'conocimiento'];
// preguntas propias, una por línea: "Pregunta ; opción ; opción …" (sin opciones = respuesta libre)
export function parsearPreguntasPropias(txt) {
  return String(txt || '').split(/\r?\n/).map(l => l.split(';').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean)).filter(x => x.length)
    .slice(0, 20).map((x, i) => ({ id: 'p' + (i + 1), texto: x[0].slice(0, 200), opciones: x.slice(1, 21).map(o => o.slice(0, 80)) }));
}

// ---- Cuestionario (al estilo de los formularios de Google): tipos de pregunta y utilidades
export const TIPOS_PREGUNTA = [
  ['corta', 'Respuesta corta'], ['parrafo', 'Párrafo'], ['multiple', 'Opción múltiple'], ['casillas', 'Casillas de verificación'],
  ['desplegable', 'Desplegable'], ['escala', 'Escala lineal'], ['cuadricula', 'Cuadrícula de opción múltiple'],
  ['numero', 'Número'], ['fecha', 'Fecha'], ['seccion', 'Sección nueva (página)'],
];
export const tipoPregunta = t => (TIPOS_PREGUNTA.find(x => x[0] === t) || TIPOS_PREGUNTA[0])[1];
const idAzar = () => 'q' + Math.random().toString(36).slice(2, 8);
export function nuevaPregunta(tipo = 'multiple') {
  const q = { id: idAzar(), tipo, titulo: '', ayuda: '', obligatoria: false };
  if (['multiple', 'casillas', 'desplegable'].includes(tipo)) { q.opciones = ['Opción 1']; q.otra = false; }
  if (tipo === 'escala') Object.assign(q, { min: 1, max: 5, etqMin: '', etqMax: '' });
  if (tipo === 'cuadricula') Object.assign(q, { filas: ['Fila 1'], columnas: ['Columna 1'] });
  return q;
}
// cambia el tipo de una pregunta conservando lo que sirva (título, ayuda, opciones)
export function cambiarTipo(q, tipo) {
  const n = { ...nuevaPregunta(tipo), id: q.id, titulo: q.titulo, ayuda: q.ayuda, obligatoria: tipo === 'seccion' ? false : q.obligatoria };
  if (n.opciones && q.opciones) { n.opciones = q.opciones; n.otra = tipo === 'desplegable' ? false : !!q.otra; }
  if (n.opciones && q.filas) n.opciones = q.columnas;
  if (n.filas && q.opciones) n.columnas = q.opciones;
  return n;
}
export const duplicarPregunta = q => ({ ...JSON.parse(JSON.stringify(q)), id: idAzar() });
export const esPregunta = q => q.tipo !== 'seccion';
// páginas: cada "sección nueva" empieza una página; la primera usa el título y la descripción del cuestionario
export function paginasFormulario(preguntas) {
  const pags = [{ seccion: null, preguntas: [] }];
  (preguntas || []).forEach(q => { if (q.tipo === 'seccion') pags.push({ seccion: q, preguntas: [] }); else pags[pags.length - 1].preguntas.push(q); });
  return pags.filter((p, i) => i === 0 || p.preguntas.length || p.seccion);
}
export const OTRA = '__otra';   // marca interna de la opción "Otra" en el borrador
// ¿la pregunta obligatoria está respondida? (borrador: casillas = lista, cuadrícula = { fila: columna })
export function respondida(q, v) {
  if (q.tipo === 'casillas') return Array.isArray(v) && v.length > 0;
  if (q.tipo === 'cuadricula') return !!v && q.filas.every((_, i) => v[i] != null && v[i] !== '');
  return v != null && String(v).trim() !== '';
}
