// Modo demostración (build --demo): la app usa datos-falso.js, que guarda todo en el navegador (localStorage).
// La primera vez entra sola como "Invitado" (administrador total) y carga estudios de ejemplo con respuestas simuladas,
// para que se puedan ver los análisis, los gráficos y el informe sin juntar un panel.
import { getIdioma } from './i18n.js';
import { generarDiseno, generarDisenoTriangular } from './diseno.js';
import { parsearDescriptores } from './tecnicas.js';
import { GUSTO } from './cata.js';

export const USUARIO_DEMO = { email: 'invitado@demo.libresense', displayName: 'Invitado' };

// números al azar reproducibles
function azar(semilla) { let s = semilla >>> 0 || 1; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
const entre = (x, a, b) => Math.max(a, Math.min(b, x));
const r1 = x => Math.round(x * 10) / 10;

function base(nombre, descripcion, tecnica, extra = {}) {
  return { nombre, descripcion, tecnica, atributos: [], estructura: null, escala: 3, ordenAzar: false, sugerencias: [], napping: null, sorting: null,
    cata: null, concurso: null, ordenFijo: false, codigoAcceso: '', cuestionario: null, ...extra };
}
function conDiseno(campos, vinos, { porSesion, reps = 1, nPan: nResp, semilla }) {
  const nPan = nResp + LIBRES;   // los últimos LIBRES panelistas quedan sin responder
  const d = generarDiseno({ vinos, porSesion, reps, nPanelistas: nPan, parejo: true, semilla });
  return { ...campos, sesiones: d.sesiones.map(s => ({ Sesion: s.Sesion, NMuestras: s.NMuestras, Vinos: s.Vinos })),
    panelistas: Array.from({ length: nPan }, (_, i) => 'V' + (i + 1)), diseno: d.diseno,
    parametros: { vinos, duplicados: [], reps, porSesion, nPanelistas: nPan, parejo: true, semilla } };
}
// cada estudio deja unos panelistas libres (sin respuestas) para que el invitado pueda entrar a evaluar
const LIBRES = 3;
// subir este número cuando cambian los ejemplos: quien ya tenía la demo abierta recibe los nuevos
const VERSION_DEMO = 5;
async function responder(datos, eid, diseno, valoresDe, hasta = Infinity) {
  for (const f of diseno) {
    if (Number(String(f.Valuador).slice(1)) > hasta) continue;
    const valores = valoresDe(f);
    if (valores) await datos.guardarRespuesta(eid, { Sesion: f.Sesion, Valuador: f.Valuador, Orden: f.Orden, CodigoProducto: f.CodigoProducto, valores });
  }
}


// ---- la demo en inglés: si el idioma es inglés al cargar los ejemplos, los nombres de estudios, productos, atributos,
// comentarios y palabras se pasan al inglés (los datos y los cálculos son los mismos)
const EN_DEMO = {
 "Yogures bebibles de frutilla (ejemplo)": "Strawberry drinking yogurts (example)",
 "Corcho natural vs. tapón sintético (ejemplo)": "Natural cork vs. synthetic stopper (example)",
 "Consumidores: jugos de naranja (ejemplo)": "Consumers: orange juices (example)",
 "Mermeladas: ¿justo como me gusta? (ejemplo)": "Jams: just about right? (example)",
 "Chocolates: la sensación dominante (ejemplo)": "Chocolates: the dominant sensation (example)",
 "Cafés: amargor y acidez en el tiempo (ejemplo)": "Coffees: bitterness and sourness over time (example)",
 "Envases de galletitas: ¿cuáles se parecen? (ejemplo)": "Cookie packaging: which ones look alike? (example)",
 "Galletitas de avena: ¿cuál preferís? (ejemplo)": "Oat cookies: which do you prefer? (example)",
 "Estudio de ejemplo con respuestas simuladas: mirá el Análisis en vivo, los Resultados y el 📄 Informe.": "Example study with simulated responses: look at Live analysis, Results and the 📄 Report.",
 "Estudio de ejemplo con respuestas simuladas: mirá el Análisis en vivo, los Resultados y el 📄 Informe. Hay un panelista (V7) que responde sin criterio: miralo en “Desempeño de los panelistas”.": "Example study with simulated responses: look at Live analysis, Results and the 📄 Report. One panelist (V7) answers at random: see it in “Panelist performance”.",
 "Ejemplo: ranking hedónico con consumidores (cada uno ordena las cuatro de la que más le gusta a la que menos).": "Example: hedonic ranking with consumers (each one ranks the four from most to least liked).",
 "Ejemplo: sorting con imágenes. Los consumidores agrupan ocho diseños de envase.": "Example: sorting with images. Consumers group eight packaging designs.",
 "Ejemplo: responde sin criterio en el QDA de yogures.": "Example: answers at random in the yogurt QDA.",
 "Entrenado": "Trained",
 "Yogur entero": "Whole yogurt",
 "Yogur descremado": "Skim yogurt",
 "Yogur con 30 % menos azúcar": "Yogurt with 30 % less sugar",
 "Yogur endulzado con stevia": "Stevia-sweetened yogurt",
 "Malbec con corcho natural": "Malbec with natural cork",
 "Malbec con tapón sintético": "Malbec with synthetic stopper",
 "Jugo exprimido": "Fresh-squeezed juice",
 "Jugo de caja": "Boxed juice",
 "Jugo en polvo": "Powdered juice",
 "Mermelada clásica": "Classic jam",
 "Mermelada light": "Light jam",
 "Mermelada casera": "Homemade jam",
 "Chocolate con leche": "Milk chocolate",
 "Chocolate 70 % cacao": "70 % cocoa chocolate",
 "Chocolate 85 % cacao": "85 % cocoa chocolate",
 "Café de filtro": "Filter coffee",
 "Espresso": "Espresso",
 "Café torrado": "Dark-roast coffee",
 "Rojo liso": "Plain red",
 "Naranja liso": "Plain orange",
 "Rojo rayado": "Striped red",
 "Amarillo rayado": "Striped yellow",
 "Azul liso": "Plain blue",
 "Verde liso": "Plain green",
 "Azul rayado": "Striped blue",
 "Violeta rayado": "Striped violet",
 "Avena y miel": "Oat and honey",
 "Avena clásica": "Classic oat",
 "Avena con pasas": "Oat and raisin",
 "Avena sin azúcar": "Sugar-free oat",
 "Aroma": "Aroma",
 "Sabor": "Flavour",
 "Textura": "Texture",
 "Frutilla": "Strawberry",
 "Láctico": "Dairy",
 "Vainilla": "Vanilla",
 "Dulce": "Sweet",
 "Ácido": "Sour",
 "Amargo residual": "Bitter aftertaste",
 "Espesor": "Thickness",
 "Cremosidad": "Creaminess",
 "Natural": "Natural",
 "Cítrico": "Citrus",
 "Amargo": "Bitter",
 "Artificial": "Artificial",
 "Refrescante": "Refreshing",
 "Aguado": "Watery",
 "Con pulpa": "Pulpy",
 "Aroma intenso": "Intense aroma",
 "Dulzor": "Sweetness",
 "Acidez": "Sourness",
 "Consistencia": "Consistency",
 "Cacao": "Cocoa",
 "Cremoso": "Creamy",
 "Frutado": "Fruity",
 "Amargor": "Bitterness",
 "Más fruta en la distinta": "More fruit in the odd one",
 "La distinta tiene algo de oxidación": "The odd one is a bit oxidised",
 "Muy parecidas, dudé": "Very similar, I hesitated",
 "Menos aroma": "Less aroma",
 "cálido": "warm",
 "alegre": "cheerful",
 "frío": "cool",
 "sobrio": "sober",
 "recargado": "busy",
 "llamativo": "eye-catching",
 "simple": "simple",
 "limpio": "clean"
};
function traducirDato(x) {
  if (typeof x === 'string') {
    if (EN_DEMO[x] != null) return EN_DEMO[x];
    const conEsp = p => { const a = p.match(/^\s*/)[0], b = p.match(/\s*$/)[0]; return a + traducirDato(p.trim()) + b; };
    if (x.includes('|')) return x.split('|').map(conEsp).join('|');
    if (x.includes('; ')) return x.split('; ').map(traducirDato).join('; ');
    let m = x.match(/^(.*) \((r\d+, \d+)\)$/); if (m && EN_DEMO[m[1]]) return `${EN_DEMO[m[1]]} (${m[2]})`;
    m = x.match(/^(.*) \(dup\)$/); if (m && EN_DEMO[m[1]]) return `${EN_DEMO[m[1]]} (dup)`;
    if (x.startsWith('# ') && EN_DEMO[x.slice(2)]) return '# ' + EN_DEMO[x.slice(2)];
    return x;
  }
  if (Array.isArray(x)) return x.map(traducirDato);
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [EN_DEMO[k] != null && k !== 'Aceptabilidad' ? EN_DEMO[k] : k, traducirDato(v)]));
  return x;
}

export async function sembrarDemo(datos) {
  const st = window.__falso;
  // ya cargados en este idioma: no se tocan (si cambió el idioma, se cargan de nuevo en el idioma nuevo)
  if (st.demoSembrado === VERSION_DEMO && (st.demoIdioma || 'es') === getIdioma()) return;
  if (st.demoSembrado) st.docs = {};   // ejemplos de una versión anterior de la demo: se cargan de nuevo
  const latencia = st.latencia; st.latencia = 0;
  st.usuario = USUARIO_DEMO; st.proximoUsuario = USUARIO_DEMO;
  if (!st.docs['meta/setup']) await datos.registrarPrimerAdmin();
  const leyenda = 'Estudio de ejemplo con respuestas simuladas: mirá el Análisis en vivo, los Resultados y el 📄 Informe.';

  // ---- 1. QDA de cuatro yogures bebibles, 8 panelistas, 2 repeticiones (V7 responde sin criterio: se ve en el desempeño)
  const txtADC = '# Aroma\nFrutilla\nLáctico\nVainilla\n# Sabor\nDulce\nÁcido\nAmargo residual\n# Textura\nEspesor\nCremosidad';
  const desc = parsearDescriptores(txtADC);
  const yogures = ['Yogur entero', 'Yogur descremado', 'Yogur con 30 % menos azúcar', 'Yogur endulzado con stevia'];
  const perfil = {
    'Yogur entero': [7.5, 3.5, 5.5, 7.5, 3, 1, 7.5, 8],
    'Yogur descremado': [6, 5.5, 3, 6.5, 5, 1.5, 3, 2.5],
    'Yogur con 30 % menos azúcar': [4, 7.5, 1.5, 3, 7, 1, 6.5, 6],
    'Yogur endulzado con stevia': [5, 5, 4, 6.5, 5, 5.5, 5.5, 4.5],
  };
  const cADC = conDiseno(base('Yogures bebibles de frutilla (ejemplo)', leyenda + ' Hay un panelista (V7) que responde sin criterio: miralo en “Desempeño de los panelistas”.', 'descriptiva',
    { atributos: desc.claves, estructura: desc.estructura }), yogures, { porSesion: 4, reps: 2, nPan: 8, semilla: 2026 });
  const eADC = await datos.crearEstudio(cADC);
  { const r = azar(11), sesgo = {};
    await responder(datos, eADC, cADC.diseno, f => {
      const p = perfil[f.NombreProducto], v = {};
      sesgo[f.Valuador] = sesgo[f.Valuador] ?? (r() - 0.5) * 1.6;
      desc.claves.forEach((a, i) => { v[a] = r1(entre(f.Valuador === 'V7' ? r() * 10 : p[i] + sesgo[f.Valuador] + (r() - 0.5) * 2, 0, 10)); });
      return v;
    }, 8); }

  // ---- 2. Triangular (el ejemplo de vino): corcho natural vs tapón sintético, 24 panelistas (15 aciertan)
  const pares = [{ a: 'Malbec con corcho natural', b: 'Malbec con tapón sintético' }];
  const dT = generarDisenoTriangular({ pares, nPanelistas: 24 + LIBRES, semilla: 77 });
  const eT = await datos.crearEstudio({ ...base('Corcho natural vs. tapón sintético (ejemplo)', leyenda, 'triangular', { triangular: { pares: 1, comentario: true } }),
    sesiones: dT.sesiones, panelistas: Array.from({ length: 24 + LIBRES }, (_, i) => 'V' + (i + 1)), diseno: dT.diseno,
    parametros: { vinos: [pares[0].a, pares[0].b], pares, duplicados: [], reps: 1, porSesion: 1, nPanelistas: 24 + LIBRES, parejo: true, semilla: 77 } });
  { const r = azar(5), coment = ['Más fruta en la distinta', 'La distinta tiene algo de oxidación', 'Muy parecidas, dudé', 'Menos aroma', ''];
    for (let i = 1; i <= 24; i++) {
      const V = 'V' + i, copas = dT.diseno.filter(f => f.Valuador === V).sort((a, b) => a.Orden - b.Orden);
      const cuenta = {}; copas.forEach(c => { cuenta[c.NombreProducto] = (cuenta[c.NombreProducto] || 0) + 1; });
      const distinta = copas.find(c => cuenta[c.NombreProducto] === 1), otras = copas.filter(c => c !== distinta);
      const elegida = i <= 15 ? distinta : otras[Math.floor(r() * 2)];
      const valores = { elegida: elegida.CodigoProducto, posicion: copas.indexOf(elegida) + 1 };
      const c = coment[Math.floor(r() * coment.length)]; if (c) valores.comentario = c;
      await datos.guardarRespuesta(eT, { Sesion: 'S1', Valuador: V, Orden: 1, CodigoProducto: elegida.CodigoProducto, valores });
    } }

  // ---- 3. CATA de consumidores con jugos de naranja, 30 consumidores, con aceptabilidad
  const jugos = ['Jugo exprimido', 'Jugo de caja', 'Jugo en polvo'];
  const terminos = ['Natural', 'Cítrico', 'Dulce', 'Ácido', 'Amargo', 'Artificial', 'Refrescante', 'Aguado', 'Con pulpa', 'Aroma intenso'];
  const pCata = { 'Jugo exprimido': [0.85, 0.75, 0.35, 0.5, 0.3, 0.05, 0.7, 0.1, 0.7, 0.6], 'Jugo de caja': [0.35, 0.5, 0.55, 0.35, 0.1, 0.35, 0.5, 0.3, 0.15, 0.3],
    'Jugo en polvo': [0.05, 0.4, 0.8, 0.2, 0.05, 0.85, 0.35, 0.45, 0.02, 0.4] };
  const cC = conDiseno(base('Consumidores: jugos de naranja (ejemplo)', leyenda, 'cata', { atributos: terminos, cata: { gusto: true, ideal: false } }),
    jugos, { porSesion: 3, nPan: 30, semilla: 31 });
  const eC = await datos.crearEstudio(cC);
  { const r = azar(23); await responder(datos, eC, cC.diseno, f => {
      const v = {}; let g = 5.3;
      terminos.forEach((t, i) => { v[t] = r() < pCata[f.NombreProducto][i] ? 1 : 0; });
      g += v.Natural * 1.2 + v.Refrescante * 0.9 + v['Con pulpa'] * 0.3 - v.Artificial * 1.3 - v.Aguado * 1.1 - v.Amargo * 0.7 + (r() - 0.5) * 2.4;
      v[GUSTO] = Math.round(entre(g, 1, 9)); return v;
    }, 30); }

  // ---- 4. Aceptabilidad con JAR: mermeladas de durazno, 40 consumidores (a la light le falta dulzor; a la casera le sobra)
  const mermeladas = ['Mermelada clásica', 'Mermelada light', 'Mermelada casera'];
  const jarAttrs = ['Dulzor', 'Acidez', 'Consistencia'];
  const pJar = { 'Mermelada clásica': [3.1, 3, 3], 'Mermelada light': [2.1, 3.5, 2.5], 'Mermelada casera': [4, 2.6, 3.4] };
  const cJ = conDiseno(base('Mermeladas: ¿justo como me gusta? (ejemplo)', leyenda, 'jar', { atributos: jarAttrs, escala: 5 }), mermeladas, { porSesion: 3, nPan: 40, semilla: 53 });
  const eJ = await datos.crearEstudio(cJ);
  { const r = azar(41); await responder(datos, eJ, cJ.diseno, f => {
      const v = {}; let g = 7.2;
      jarAttrs.forEach((a, i) => { const x = Math.round(entre(pJar[f.NombreProducto][i] + (r() - 0.5) * 2, 1, 5)); v[a] = x; g -= Math.abs(x - 3) * (i === 0 ? 1.1 : 0.6); });
      v[GUSTO] = Math.round(entre(g + (r() - 0.5) * 2, 1, 9)); return v;
    }, 40); }

  // ---- 5. TDS: tres chocolates, 12 panelistas
  const chocolates = ['Chocolate con leche', 'Chocolate 70 % cacao', 'Chocolate 85 % cacao'];
  const tdsAttrs = ['Dulce', 'Cacao', 'Amargo', 'Ácido', 'Frutado', 'Cremoso'];
  const secuencias = { 'Chocolate con leche': ['Dulce', 'Cremoso', 'Dulce', 'Cacao'], 'Chocolate 70 % cacao': ['Cacao', 'Frutado', 'Ácido', 'Amargo'],
    'Chocolate 85 % cacao': ['Amargo', 'Cacao', 'Amargo', 'Ácido', 'Amargo'] };
  const cTDS = conDiseno(base('Chocolates: la sensación dominante (ejemplo)', leyenda, 'tds', { atributos: tdsAttrs, temporal: { duracion: 60, fin: 'libre' } }),
    chocolates, { porSesion: 3, nPan: 12, semilla: 67 });
  const eTDS = await datos.crearEstudio(cTDS);
  { const r = azar(19); await responder(datos, eTDS, cTDS.diseno, f => {
      const sec = [...secuencias[f.NombreProducto]];
      if (r() < 0.35) { const i = 1 + Math.floor(r() * (sec.length - 1)); sec[i] = tdsAttrs[Math.floor(r() * tdsAttrs.length)]; }
      const dur = r1(28 + r() * 22); let t = r1(1 + r() * 2.5); const ts = [], as = [];
      sec.forEach((a, i) => { if (as[as.length - 1] !== a) { ts.push(t); as.push(a); } t = r1(t + (dur - 4) / sec.length * (0.6 + r() * 0.8)); });
      return { dur, t: ts.filter(x => x < dur), a: as.slice(0, ts.filter(x => x < dur).length) };
    }, 12); }

  // ---- 6. Tiempo-intensidad: tres cafés, amargor y acidez, 10 panelistas
  const cafes = ['Café de filtro', 'Espresso', 'Café torrado'];
  const tiAttrs = ['Amargor', 'Acidez'];
  // intensidad máxima, segundo del máximo y segundo en que se apaga, por café y atributo
  const perfilTI = { 'Café de filtro': { Amargor: [5, 6, 26], Acidez: [6.2, 4, 18] }, 'Espresso': { Amargor: [7.4, 5, 36], Acidez: [4.6, 4, 16] },
    'Café torrado': { Amargor: [8.6, 7, 50], Acidez: [2.6, 5, 12] } };
  const cTI = conDiseno(base('Cafés: amargor y acidez en el tiempo (ejemplo)', leyenda, 'ti', { atributos: tiAttrs, temporal: { duracion: 60, fin: 'libre' } }),
    cafes, { porSesion: 3, nPan: 10, semilla: 71 });
  const eTI = await datos.crearEstudio(cTI);
  { const r = azar(23), estilo = {};
    await responder(datos, eTI, cTI.diseno, f => {
      const pe = estilo[f.Valuador] || (estilo[f.Valuador] = { esc: 0.8 + r() * 0.35, vel: 0.85 + r() * 0.35 });
      const ti = {};
      tiAttrs.forEach(a => {
        const [im, tm, tf] = perfilTI[f.NombreProducto][a];
        const imax = Math.min(10, im * pe.esc * (0.9 + r() * 0.2)), tmax = tm * pe.vel * (0.85 + r() * 0.3), tfin = Math.max(tm * pe.vel * 1.4 + 6, tf * pe.vel * (0.85 + r() * 0.3)), tini = 0.8 + r() * 1.5;
        const dur = r1(Math.min(60, tfin + 2 + r() * 4));
        const t = [0], y = [0];
        for (let s = r1(tini); s < dur; s = r1(s + 0.5)) {
          let v = s < tmax ? imax * Math.pow((s - tini) / (tmax - tini), 0.8) : s < tmax + 2 ? imax : s < tfin ? imax * Math.pow(1 - (s - tmax - 2) / (tfin - tmax - 2), 1.6) : 0;
          v = Math.max(0, Math.min(10, Math.round((v + (v > 0 ? (r() - 0.5) * 0.4 : 0)) * 10) / 10));
          if (v !== y[y.length - 1]) { t.push(s); y.push(v); }
        }
        ti[a] = { dur, t, y };
      });
      return { ti };
    }, 10); }

  // ---- 7. Sorting con imágenes: ocho diseños de envase (dibujos SVG livianos), 20 panelistas
  const envases = [['Rojo liso', '#dc2626', '#fde68a', 0], ['Naranja liso', '#ea580c', '#fef3c7', 0], ['Rojo rayado', '#b91c1c', '#fbbf24', 1], ['Amarillo rayado', '#eab308', '#b91c1c', 1],
    ['Azul liso', '#2563eb', '#e0f2fe', 0], ['Verde liso', '#059669', '#d1fae5', 0], ['Azul rayado', '#1d4ed8', '#7dd3fc', 1], ['Violeta rayado', '#7c3aed', '#c4b5fd', 1]];
  const dibujo = ([, fondo, acento, rayas]) => 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><rect width="300" height="300" fill="#f1f5f9"/>`
    + `<rect x="55" y="20" width="190" height="260" rx="18" fill="${fondo}"/>`
    + (rayas ? `<defs><clipPath id="c"><rect x="55" y="20" width="190" height="260" rx="18"/></clipPath></defs><g clip-path="url(#c)" opacity=".45">${[0, 1, 2, 3, 4, 5, 6].map(i => `<path d="M${-10 + i * 45} 280 L${70 + i * 45} 20" stroke="${acento}" stroke-width="14"/>`).join('')}</g>` : '')
    + `<circle cx="150" cy="135" r="${rayas ? 44 : 58}" fill="${acento}"/><rect x="80" y="215" width="140" height="${rayas ? 34 : 22}" rx="6" fill="${acento}" opacity=".9"/>`
    + `<text x="150" y="${rayas ? 238 : 231}" font-family="sans-serif" font-size="${rayas ? 20 : 15}" font-weight="700" text-anchor="middle" fill="${fondo}">CROCANTES</text></svg>`);
  const nombresEnv = envases.map(e => e[0]);
  const idsEnv = Object.fromEntries(nombresEnv.map((v, i) => [v, 'env' + (i + 1)]));
  const cS = conDiseno(base('Envases de galletitas: ¿cuáles se parecen? (ejemplo)', 'Ejemplo: sorting con imágenes. Los consumidores agrupan ocho diseños de envase.', 'sorting', { sorting: { palabras: 'opcional', imagenes: true } }),
    nombresEnv, { porSesion: nombresEnv.length, nPan: 20, semilla: 83 });
  cS.parametros.imagenes = idsEnv;
  const eS = await datos.crearEstudio(cS);
  await datos.guardarImagenes(eS, envases.map(e => ({ id: idsEnv[e[0]], data: dibujo(e) })));
  { const r = azar(31);
    const calido = v => /Rojo|Naranja|Amarillo/.test(v), rayado = v => /rayado/.test(v);
    for (let p = 1; p <= 20; p++) {
      const filas = cS.diseno.filter(d => d.Valuador === 'V' + p);
      const u = r(), criterio = u < 0.6 ? 'color' : u < 0.85 ? 'estilo' : 'ambos';
      const clave = v => criterio === 'color' ? (calido(v) ? 'c' : 'f') : criterio === 'estilo' ? (rayado(v) ? 'r' : 'l') : (calido(v) ? 'c' : 'f') + (rayado(v) ? 'r' : 'l');
      const pal = { c: ['cálido', 'alegre'], f: ['frío', 'sobrio'], r: ['recargado', 'llamativo'], l: ['simple', 'limpio'] };
      // cada uno tiene su criterio, y a veces cambia de grupo una imagen (así no quedan pares idénticos)
      const propia = Object.fromEntries(filas.map(f => [f.NombreProducto, r() < 0.18 ? ['c', 'f', 'r', 'l', 'cr', 'fl'][Math.floor(r() * 6)] : null]));
      const clave0 = clave; const claveP = v => propia[v] || clave0(v);
      const grupos = [...new Set(filas.map(d => claveP(d.NombreProducto)))];
      const palDe = Object.fromEntries(grupos.map(k => [k, r() < 0.8 ? [...k].map(c => pal[c][Math.floor(r() * 2)]).join('; ') : '']));
      const muestras = filas.map(d => { const k = claveP(d.NombreProducto);
        return { Orden: d.Orden, CodigoProducto: d.CodigoProducto, valores: { Grupo: grupos.indexOf(k) + 1 }, def: palDe[k] ? { Palabras: palDe[k] } : null }; });
      await datos.guardarFlash(eS, { Sesion: filas[0].Sesion, Valuador: 'V' + p, atributos: [], muestras, def: null });
    } }

  // ---- 8. Ranking hedónico: cuatro galletitas, 40 consumidores
  const galles = ['Avena y miel', 'Avena clásica', 'Avena con pasas', 'Avena sin azúcar'];
  const gusto = { 'Avena y miel': 1.0, 'Avena clásica': 0.65, 'Avena con pasas': 0.3, 'Avena sin azúcar': -0.5 };
  const cR = conDiseno(base('Galletitas de avena: ¿cuál preferís? (ejemplo)', 'Ejemplo: ranking hedónico con consumidores (cada uno ordena las cuatro de la que más le gusta a la que menos).', 'ranking', { ranking: { tipo: 'preferencia' } }),
    galles, { porSesion: galles.length, nPan: 40, semilla: 97 });
  const eR = await datos.crearEstudio(cR);
  { const r = azar(41), normal = () => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());
    for (let p = 1; p <= 40; p++) {
      const filas = cR.diseno.filter(d => d.Valuador === 'V' + p);
      const u = Object.fromEntries(filas.map(d => [d.Orden, gusto[d.NombreProducto] + normal() * 0.9]));
      const orden = [...filas].sort((x, y) => u[y.Orden] - u[x.Orden]);
      await datos.guardarFlash(eR, { Sesion: filas[0].Sesion, Valuador: 'V' + p, atributos: [], def: null,
        muestras: orden.map((d, i) => ({ Orden: d.Orden, CodigoProducto: d.CodigoProducto, valores: { Rango: i + 1 }, def: null })) });
    } }

  // ---- fichero de panelistas de ejemplo, vinculado al QDA
  const nombres = ['Lucía Fernández', 'Martín Gómez', 'Sofía Herrera', 'Diego Morales', 'Valentina Ruiz', 'Joaquín Pérez', 'Camila Sosa', 'Tomás Aguirre'];
  for (const [i, nombre] of nombres.entries()) {
    const pid = await datos.guardarPersona({ nombre, grupo: 'Entrenado', notas: i === 6 ? 'Ejemplo: responde sin criterio en el QDA de yogures.' : '' });
    await datos.asignarPersona(eADC, 'V' + (i + 1), pid, null);
  }

  if (getIdioma() === 'en') for (const k of Object.keys(st.docs)) {
    if (k.startsWith('admins/') || k.startsWith('meta/')) continue;
    if (/\/publico\/img_/.test(k)) continue;
    st.docs[k] = traducirDato(st.docs[k]);
  }
  st.demoIdioma = getIdioma();
  st.demoSembrado = VERSION_DEMO; st.latencia = latencia;
  try { localStorage.setItem('__falso', JSON.stringify(st)); } catch {}
}

// borra todo lo de la demostración y vuelve a cargar los ejemplos
export function reiniciarDemo() {
  // solo la base de la demo: el resto del localStorage es del mismo sitio que la LibreSense real y no se toca
  try { localStorage.removeItem('__falso'); } catch {}
  window.__falso = null;
  location.href = location.pathname + '#admin';
  location.reload();
}
