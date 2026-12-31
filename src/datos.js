// =====================================================================
// Capa de datos: Firebase (Firestore + inicio de sesión con Google)
//
// Estructura en Firestore:
//   estudios/{id}                      nombre, tecnica, activo, atributos, sesiones, panelistas, creado
//   estudios/{id}/publico/diseno       filas "Sesion|Valuador|Orden|Codigo"   (sin nombres: cata a ciegas)
//   estudios/{id}/privado/diseno       filas "Sesion|Valuador|Orden|Codigo|Vino|Rep" + parámetros (solo admin)
//   estudios/{id}/respuestas/{V_S_O}   Sesion, Valuador, Orden, CodigoProducto, valores{atributo: número}, ts
//   estudios/{id}/progreso/{V}         { S1: [1,2,3], ... }  órdenes respondidas por sesión
//   estudios/{id}/publico/img_{x}      { data: 'data:image/jpeg;base64,…' }  imágenes (Sorting con imágenes); publico/diseno.imagenes = { código: x }
//   admins/{email}                     administradores
//   meta/setup                         marca que ya hay un primer administrador
// =====================================================================
import { initializeApp } from 'firebase/app';
import {
  initializeFirestore, persistentLocalCache, persistentSingleTabManager, memoryLocalCache,
  collection, doc, getDoc, getDocs, setDoc, onSnapshot, query, where, writeBatch, limit, runTransaction, getDocsFromServer,
  arrayUnion, serverTimestamp, getCountFromServer, updateDoc, deleteField,
} from 'firebase/firestore';
import { hashAcceso, normalizarCodigo } from './acceso.js';
import { tamDocumento, inicioCupo, escriturasPorRespuesta } from './tamanio.js';
// El inicio de sesión (firebase/auth) solo lo usa el administrador: se carga aparte, a pedido,
// así la app de los panelistas es más liviana.
let db, auth, app, A, urlShiny = null, urlShinyNapping = null, urlShinyCata = null, urlShinySorting = null, urlShinyRata = null, urlShinyTemporal = null;
async function cargarAuth() {
  if (!A) {
    A = await import('firebase/auth');
    auth = A.getAuth(app);
  }
  return A;
}

export async function iniciar() {
  if (db) return;
  const cfg = await (await fetch('config.json?v=' + Date.now(), { cache: 'no-store' })).json();
  app = initializeApp(cfg.firebase);
  urlShiny = cfg.shiny || null;
  urlShinyNapping = cfg.shinyNapping || null;
  urlShinyCata = cfg.shinyCata || null;
  urlShinySorting = cfg.shinySorting || null;
  urlShinyRata = cfg.shinyRata || null;
  urlShinyTemporal = cfg.shinyTemporal || null;
  // Administración: sin caché en disco (siempre datos frescos y no comparte cola de escritura con
  // pestañas de panelista abiertas en la misma computadora).
  // Panelistas: guarda en el dispositivo; sin internet sigue funcionando y sube todo al volver.
  // Una sola pestaña es dueña del disco; si hay otra abierta, esa usa memoria (cada una escribe directo).
  const esAdmin = (location.hash || '').startsWith('#admin');
  try {
    db = esAdmin
      ? initializeFirestore(app, { localCache: memoryLocalCache() })
      : initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentSingleTabManager({}) }) });
  } catch (e) {
    db = initializeFirestore(app, {});
  }
}

const ses = (e, ...p) => doc(db, 'estudios', e, ...p);

// ------------------------------------------------------------- panelistas
export async function estudiosActivos() {
  const q = await getDocs(query(collection(db, 'estudios'), where('activo', '==', true)));
  return q.docs.map(d => ({ id: d.id, ...limpiarEstudio(d.data()) }));
}

export async function disenoPublico(eid) {
  const d = await getDoc(ses(eid, 'publico', 'diseno'));
  return (d.exists() ? d.data().filas : []).map(t => {
    const [Sesion, Valuador, Orden, CodigoProducto] = t.split('|');
    return { Sesion, Valuador, Orden: Number(Orden), CodigoProducto };
  });
}

// progreso del panelista en vivo; 'pendiente' = hay respuestas guardadas en el dispositivo sin subir
export function observarProgreso(eid, v, cb) {
  return onSnapshot(ses(eid, 'progreso', v), { includeMetadataChanges: true },
    snap => cb(snap.data() || {}, snap.metadata.hasPendingWrites),
    () => cb(null, false));
}

let pendientes = 0;
const oyentes = new Set();
const avisar = () => oyentes.forEach(f => f(pendientes));
export function suscribirPendientes(cb) { oyentes.add(cb); cb(pendientes); return () => oyentes.delete(cb); }

// Guarda una muestra. Se escribe en el dispositivo al instante y se sube sola cuando hay conexión.
// Una corrección (misma muestra) sobrescribe el mismo documento: no hay duplicados.
// código de acceso que ingresó el panelista (si el estudio lo pide): viaja con cada respuesta y lo controlan las reglas
const codigos = {};
export const fijarCodigo = (eid, c) => { if (c) codigos[eid] = normalizarCodigo(c); else delete codigos[eid]; };
const conCodigo = (eid, d) => (codigos[eid] ? { ...d, codigo: codigos[eid] } : d);

export function guardarRespuesta(eid, { Sesion, Valuador, Orden, CodigoProducto, valores }) {
  const b = writeBatch(db);
  b.set(ses(eid, 'respuestas', `${Valuador}_${Sesion}_${Orden}`), conCodigo(eid, {
    Sesion, Valuador, Orden, CodigoProducto, valores, ts: serverTimestamp(), tsCliente: new Date().toISOString(),
  }));
  b.set(ses(eid, 'progreso', Valuador), { [Sesion]: arrayUnion(Orden) }, { merge: true });
  pendientes++; avisar();
  return b.commit().finally(() => { pendientes--; avisar(); });
}

// CATA: el producto ideal del consumidor (una vez). Se guarda como una respuesta más con Orden 100 y
// código IDEAL; en el progreso se anota aparte (_ideal) para no contar como muestra de la sesión.
export const ORDEN_IDEAL = 100;
export function guardarIdeal(eid, { Sesion, Valuador, valores }) {
  const b = writeBatch(db);
  b.set(ses(eid, 'respuestas', `${Valuador}_${Sesion}_${ORDEN_IDEAL}`), conCodigo(eid, {
    Sesion, Valuador, Orden: ORDEN_IDEAL, CodigoProducto: 'IDEAL', valores, ts: serverTimestamp(), tsCliente: new Date().toISOString(),
  }));
  b.set(ses(eid, 'progreso', Valuador), { _ideal: arrayUnion(Sesion) }, { merge: true });
  pendientes++; avisar();
  return b.commit().finally(() => { pendientes--; avisar(); });
}

// Cuestionario del consumidor (edad, género, consumo…): una vez por panelista. Se guarda como una respuesta más, con
// Sesion "PERFIL", Orden 99 y código PERFIL (así lo leen solo los administradores y no hace falta tocar las reglas);
// los análisis de muestras lo dejan afuera. En el progreso (público) solo queda la marca de que ya respondió.
// consentimiento informado: fecha de aceptación y versión del texto (ver versionConsentimiento en ui/consentimiento.jsx)
export function registrarConsentimiento(eid, Valuador, version) {
  const b = writeBatch(db);
  b.set(ses(eid, 'progreso', Valuador), { _consentimiento: new Date().toISOString(), _consVersion: version }, { merge: true });
  pendientes++; avisar();
  return b.commit().finally(() => { pendientes--; avisar(); });
}
export const ORDEN_PERFIL = 99;
export function guardarPerfil(eid, { Valuador, valores }) {
  const b = writeBatch(db);
  b.set(ses(eid, 'respuestas', `${Valuador}_PERFIL_${ORDEN_PERFIL}`), conCodigo(eid, {
    Sesion: 'PERFIL', Valuador, Orden: ORDEN_PERFIL, CodigoProducto: 'PERFIL', valores, ts: serverTimestamp(), tsCliente: new Date().toISOString(),
  }));
  b.set(ses(eid, 'progreso', Valuador), { _perfil: true }, { merge: true });
  pendientes++; avisar();
  return b.commit().finally(() => { pendientes--; avisar(); });
}
// Cuestionario (técnica "formulario", al estilo de Google Forms): cada envío es una respuesta con un identificador
// al azar (R…), Sesion "F", Orden 1 y código FORM; así entran sin tocar las reglas. No usa progreso.
export function guardarFormulario(eid, { Valuador, valores }) {
  const b = writeBatch(db);
  b.set(ses(eid, 'respuestas', `${Valuador}_F_1`), conCodigo(eid, {
    Sesion: 'F', Valuador, Orden: 1, CodigoProducto: 'FORM', valores, ts: serverTimestamp(), tsCliente: new Date().toISOString(),
  }));
  pendientes++; avisar();
  return b.commit().finally(() => { pendientes--; avisar(); });
}
// borra una respuesta suelta (un envío del cuestionario)
export async function borrarRespuestaSuelta(eid, Valuador, Sesion, Orden) {
  const b = writeBatch(db); b.delete(ses(eid, 'respuestas', `${Valuador}_${Sesion}_${Orden}`)); await b.commit();
}
export async function perfilesEstudio(eid) {
  const q = await getDocs(query(collection(db, 'estudios', eid, 'respuestas'), where('CodigoProducto', '==', 'PERFIL')));
  return q.docs.map(d => { const x = d.data(); return { Valuador: x.Valuador, valores: x.valores || {}, ts: x.ts && x.ts.toDate ? x.ts.toDate().toISOString() : (x.tsCliente || '') }; });
}

// Perfil Flash: se guarda la sesión completa de una vez (todas las muestras con el rango de cada
// descriptor propio del panelista). def = cómo evalúa cada descriptor (opcional).
export function guardarFlash(eid, { Sesion, Valuador, muestras, atributos, def }) {
  const b = writeBatch(db);
  for (const m of muestras) {
    const doc0 = { Sesion, Valuador, Orden: m.Orden, CodigoProducto: m.CodigoProducto, valores: m.valores,
      ts: serverTimestamp(), tsCliente: new Date().toISOString() };
    const dd = m.def || def;   // def por muestra (Napping: palabras) o común (Perfil Flash: definiciones)
    if (dd && Object.keys(dd).length) doc0.def = dd;
    b.set(ses(eid, 'respuestas', `${Valuador}_${Sesion}_${m.Orden}`), conCodigo(eid, doc0));
  }
  b.set(ses(eid, 'progreso', Valuador), { [Sesion]: arrayUnion(...muestras.map(m => m.Orden)), _atributos: atributos }, { merge: true });
  pendientes++; avisar();
  return b.commit().finally(() => { pendientes--; avisar(); });
}

// Perfil de libre elección: la lista de descriptores propia de cada panelista (y lo que quiso aclarar de cada uno)
export function guardarAtributosLibre(eid, { Valuador, atributos, def }) {
  pendientes++; avisar();
  return setDoc(ses(eid, 'progreso', Valuador), { _atributos: atributos, _defLibre: def || {} }, { merge: true })
    .finally(() => { pendientes--; avisar(); });
}

// ------------------------------------------------------------- análisis en Shiny (R)
export const configShiny = (tecnica) => (tecnica === 'napping' ? urlShinyNapping : tecnica === 'cata' ? urlShinyCata : tecnica === 'sorting' ? urlShinySorting : tecnica === 'rata' ? urlShinyRata : tecnica === 'tds' || tecnica === 'tcata' ? urlShinyTemporal : urlShiny);
export const proyectoId = () => app.options.projectId;
// token de la sesión del administrador (Firebase ID token, dura 1 hora)
export async function tokenAdmin(forzar) {
  await cargarAuth();
  return auth.currentUser ? auth.currentUser.getIdToken(!!forzar) : null;
}

// ------------------------------------------------------------- administración
export function observarUsuario(cb) {
  let off = () => {}, vivo = true;
  cargarAuth().then(a => { if (vivo) off = a.onAuthStateChanged(auth, cb); });
  return () => { vivo = false; off(); };
}

export async function entrarConGoogle() {
  const a = await cargarAuth();
  const p = new a.GoogleAuthProvider();
  p.setCustomParameters({ prompt: 'select_account' });
  try { await a.signInWithPopup(auth, p); }
  catch (e) {
    if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) {
      await a.signInWithRedirect(auth, p);
    } else throw e;
  }
}
export const salir = async () => { const a = await cargarAuth(); return a.signOut(auth); };

// 'admin' | 'registrable' (todavía no hay ningún administrador) | 'no'
export async function rolAdmin() {
  const email = auth.currentUser && auth.currentUser.email;
  if (!email) return 'no';
  const a = await getDoc(doc(db, 'admins', email));
  if (a.exists()) { guardarPermisos(a.data()); return (a.data().rol || 'super') === 'super' ? 'super' : 'admin'; }
  const s = await getDoc(doc(db, 'meta', 'setup'));
  return s.exists() ? 'no' : 'registrable';
}

export async function registrarPrimerAdmin() {
  const email = auth.currentUser.email;
  const b = writeBatch(db);
  b.set(doc(db, 'admins', email), { email, desde: serverTimestamp(), rol: 'super' });
  b.set(doc(db, 'meta', 'setup'), { listo: true });
  await b.commit();
}

// Permisos del administrador que entró: técnicas que puede usar al crear estudios (null = todas) y si puede abrir
// el análisis en R. El administrador total tiene todo. Lo hacen cumplir las reglas de Firestore y la app de R.
let permisos = { tecnicas: null, shiny: true };
function guardarPermisos(d) {
  const total = (d.rol || 'super') === 'super';
  permisos = { tecnicas: total || !Array.isArray(d.tecnicas) ? null : d.tecnicas, shiny: total || d.shiny !== false };
}
export const misPermisos = () => permisos;

// [{ email, rol: 'super' | 'admin', tecnicas: [..] | null, shiny }]
export async function listarAdmins() {
  return (await getDocs(collection(db, 'admins'))).docs.map(d => ({ email: d.id, rol: (d.data().rol || 'super'),
    tecnicas: Array.isArray(d.data().tecnicas) ? d.data().tecnicas : null, shiny: d.data().shiny !== false })).sort((a, b) => a.email.localeCompare(b.email));
}
// tecnicas: lista, o null para todas (se borra el campo)
export async function cambiarPermisosAdmin(email, { tecnicas, shiny }) {
  await updateDoc(doc(db, 'admins', email), { tecnicas: tecnicas ? tecnicas : deleteField(), shiny: !!shiny });
}
export async function agregarAdmin(email, rol = 'admin') {
  const e = String(email).trim().toLowerCase();
  await setDoc(doc(db, 'admins', e), { email: e, desde: serverTimestamp(), rol });
}
export async function cambiarRolAdmin(email, rol) { await updateDoc(doc(db, 'admins', email), { rol }); }
export const emailActual = () => (auth && auth.currentUser ? auth.currentUser.email : null);
export async function quitarAdmin(email) {
  const b = writeBatch(db); b.delete(doc(db, 'admins', email)); await b.commit();
}

function limpiarEstudio(d) {
  return {
    nombre: d.nombre || 'Estudio', descripcion: d.descripcion || '', tecnica: d.tecnica || 'descriptiva', activo: !!d.activo,
    atributos: d.atributos || [], sesiones: d.sesiones || [], panelistas: d.panelistas || [],
    estructura: d.estructura || null, escala: d.escala || 3, ordenAzar: !!d.ordenAzar, sugerencias: d.sugerencias || [], napping: d.napping || null, cata: d.cata || null, sorting: d.sorting || null, ranking: d.ranking || null, concurso: d.concurso || null, triangular: d.triangular || null, formulario: d.formulario || null, temporal: d.temporal || null, diferencia: d.diferencia || null, cuestionario: d.cuestionario || null, consentimiento: d.consentimiento || null, descanso: d.descanso || null, psp: d.psp || null, abierta: d.abierta || null, conNombre: !!d.conNombre, github: d.github || null, sesionesEnOrden: !!d.sesionesEnOrden, ordenFijo: !!d.ordenFijo, compartido: d.compartido || [], accesoHash: d.accesoHash || '', carpeta: d.carpeta || '', reinicio: d.reinicio || 0, dueno: d.dueno || '',
    creado: d.creado && d.creado.toDate ? d.creado.toDate().toISOString() : null,
  };
}

export async function listarEstudios() {
  const q = await getDocs(collection(db, 'estudios'));
  return q.docs.map(d => ({ id: d.id, ...limpiarEstudio(d.data()) }))
    .sort((a, b) => String(b.creado).localeCompare(String(a.creado)));
}

export async function leerEstudio(eid) {
  const d = await getDoc(ses(eid));
  return d.exists() ? { id: eid, ...limpiarEstudio(d.data()) } : null;
}

// Sorting con imágenes: parametros.imagenes = { producto: idImagen }. El diseño público guarda { código: idImagen }
// (los panelistas ven la imagen, nunca el nombre del producto).
export function mapaImagenes(est) {
  const im = est.parametros && est.parametros.imagenes; if (!im || !Object.keys(im).length) return null;
  const m = {}; est.diseno.forEach(d => { const id = im[String(d.NombreProducto).replace(/ \(dup\)$/, '')]; if (id) m[d.CodigoProducto] = id; });
  return m;
}
// guarda imágenes [{ id, data }] (de a varias por escritura: cada una ocupa hasta ~500 kB) y borra las que ya no se usan
export async function guardarImagenes(eid, nuevas = [], borrar = []) {
  let b = writeBatch(db), tam = 0, n = 0;
  for (const im of nuevas) {
    if (tam + im.data.length > 7e6 && n) { await b.commit(); b = writeBatch(db); tam = 0; n = 0; }
    b.set(ses(eid, 'publico', 'img_' + im.id), { data: im.data }); tam += im.data.length; n++;
  }
  borrar.forEach(id => { b.delete(ses(eid, 'publico', 'img_' + id)); n++; });
  if (n) await b.commit();
}
const cacheImg = {};
export async function leerImagen(eid, id) {
  const k = eid + '/' + id;
  if (!cacheImg[k]) cacheImg[k] = getDoc(ses(eid, 'publico', 'img_' + id)).then(d => (d.exists() ? d.data().data : null)).catch(e => { delete cacheImg[k]; throw e; });
  return cacheImg[k];
}
export async function imagenesPublicas(eid) {
  const d = await getDoc(ses(eid, 'publico', 'diseno'));
  return (d.exists() && d.data().imagenes) || {};
}

function docsDiseno(est) {
  const pub = est.diseno.map(d => `${d.Sesion}|${d.Valuador}|${d.Orden}|${d.CodigoProducto}`);
  const priv = est.diseno.map(d => `${d.Sesion}|${d.Valuador}|${d.Orden}|${d.CodigoProducto}|${d.NombreProducto}|${d.Rep}`);
  return {
    estudio: {
      nombre: est.nombre, descripcion: est.descripcion || '', tecnica: est.tecnica || 'descriptiva', atributos: est.atributos,
      estructura: est.estructura || null, escala: est.escala || 3, ordenAzar: !!est.ordenAzar, sugerencias: est.sugerencias || [], napping: est.napping || null, cata: est.cata || null, sorting: est.sorting || null, ranking: est.ranking || null, concurso: est.concurso || null, triangular: est.triangular || null, formulario: est.formulario || null, temporal: est.temporal || null, diferencia: est.diferencia || null, cuestionario: est.cuestionario || null, consentimiento: est.consentimiento || null, descanso: est.descanso || null, psp: est.psp || null, abierta: est.abierta || null, conNombre: !!est.conNombre, sesionesEnOrden: !!est.sesionesEnOrden, ordenFijo: !!est.ordenFijo,
      sesiones: est.sesiones.map(s => ({ Sesion: s.Sesion, NMuestras: s.NMuestras })),
      panelistas: est.panelistas,
    },
    publico: { filas: pub, ...(mapaImagenes(est) ? { imagenes: mapaImagenes(est) } : {}) },
    privado: { filas: priv, sesiones: est.sesiones.map(s => ({ Sesion: s.Sesion, Vinos: s.Vinos })), parametros: est.parametros || {} },
  };
}

export async function crearEstudio(est) {
  const ref = doc(collection(db, 'estudios'));
  const d = docsDiseno(est);
  const b = writeBatch(db);
  const codigo = normalizarCodigo(est.codigoAcceso);
  b.set(ref, { ...d.estudio, activo: true, creado: serverTimestamp(), dueno: auth.currentUser.email, ...(codigo ? { accesoHash: hashAcceso(ref.id, codigo) } : {}) });
  b.set(doc(db, 'estudios', ref.id, 'publico', 'diseno'), d.publico);
  b.set(doc(db, 'estudios', ref.id, 'privado', 'diseno'), d.privado);
  if (codigo) b.set(doc(db, 'estudios', ref.id, 'privado', 'acceso'), { codigo });
  await b.commit();
  return ref.id;
}

// Edita un estudio ya creado (vinos, descriptores, diseño…): reescribe el diseño público y privado y conserva
// dueño, estado, carpeta, código, compartido y fecha. Se usa con el estudio sin respuestas (borra el progreso que hubiera
// y marca "reinicio" para que no se reutilicen borradores viejos en los dispositivos).
export async function editarEstudio(eid, est) {
  const d = docsDiseno(est);
  const q = await getDocs(collection(db, 'estudios', eid, 'progreso'));
  const b = writeBatch(db);
  q.docs.forEach(x => b.delete(x.ref));
  b.update(ses(eid), { ...d.estudio, reinicio: Date.now() });
  b.set(ses(eid, 'publico', 'diseno'), d.publico);
  b.set(ses(eid, 'privado', 'diseno'), d.privado);
  await b.commit();
}

// Espacio aproximado que ocupan los datos de las dos apps (LibreSense y paneles; comparten el proyecto de Firebase).
// Lee los documentos chicos completos y, de las respuestas, cuenta cuántas hay y mide una muestra.
// Costo aproximado: ~20 lecturas por estudio (por eso la pantalla guarda el resultado y lo recalcula una vez por día).
export async function estimarAlmacenamiento() {
  let total = 0, docs = 0, parcial = false;
  const medir = (ruta, d) => { total += tamDocumento(ruta, d); docs++; };
  for (const col of ['estudios', 'paneles', 'admins', 'meta']) {
    let raiz; try { raiz = await getDocs(collection(db, col)); } catch { parcial = true; continue; }
    for (const r of raiz.docs) {
      medir(`${col}/${r.id}`, r.data());
      if (col !== 'estudios' && col !== 'paneles') continue;
      for (const sub of ['publico', 'privado', 'progreso']) {
        try { (await getDocs(collection(db, col, r.id, sub))).docs.forEach(d => medir(`${col}/${r.id}/${sub}/${d.id}`, d.data())); } catch { parcial = true; }
      }
      try {
        const ref = collection(db, col, r.id, 'respuestas');
        const n = (await getCountFromServer(ref)).data().count;
        if (n) {
          const m = (await getDocs(query(ref, limit(15)))).docs;
          const prom = m.reduce((a, d) => a + tamDocumento(`${col}/${r.id}/respuestas/${d.id}`, d.data()), 0) / Math.max(1, m.length);
          total += prom * n; docs += n;
        }
      } catch { parcial = true; }
    }
  }
  return { bytes: Math.round(total), docs, parcial, cuando: new Date().toISOString() };
}

// Escrituras aproximadas desde que empezó el cupo del día: cuenta las respuestas guardadas desde ese momento
// (una consulta de conteo por estudio o panel: cuesta muy pocas lecturas) y las convierte en escrituras.
export async function estimarEscrituras() {
  const desde = inicioCupo();
  let total = 0, respuestas = 0, parcial = false;
  for (const col of ['estudios', 'paneles']) {
    let raiz; try { raiz = await getDocs(collection(db, col)); } catch { parcial = true; continue; }
    await Promise.all(raiz.docs.map(async r => {
      try {
        const n = (await getCountFromServer(query(collection(db, col, r.id, 'respuestas'), where('ts', '>=', desde)))).data().count;
        respuestas += n; total += n * (col === 'estudios' ? escriturasPorRespuesta(r.data().tecnica) : 2);
      } catch { parcial = true; }
    }));
  }
  return { escrituras: Math.round(total), respuestas, desde: desde.toISOString(), parcial, cuando: new Date().toISOString() };
}

export async function actualizarEstudio(eid, campos) { await updateDoc(ses(eid), campos); }

// código de acceso (administración): leerlo, ponerlo o sacarlo (null)
export async function leerCodigoAcceso(eid) { const d = await getDoc(ses(eid, 'privado', 'acceso')); return d.exists() ? d.data().codigo || '' : ''; }
export async function cambiarCodigoAcceso(eid, codigo) {
  const c = normalizarCodigo(codigo), b = writeBatch(db);
  if (c) { b.update(ses(eid), { accesoHash: hashAcceso(eid, c) }); b.set(ses(eid, 'privado', 'acceso'), { codigo: c }); }
  else { b.update(ses(eid), { accesoHash: deleteField() }); b.delete(ses(eid, 'privado', 'acceso')); }
  await b.commit();
}

export async function disenoPrivado(eid) {
  const d = await getDoc(ses(eid, 'privado', 'diseno'));
  if (!d.exists()) return { filas: [], sesiones: [], parametros: {} };
  const x = d.data();
  return {
    filas: x.filas.map(t => {
      const [Sesion, Valuador, Orden, CodigoProducto, NombreProducto, Rep] = t.split('|');
      return { Sesion, Valuador, Orden: Number(Orden), CodigoProducto, NombreProducto, Rep: Number(Rep) };
    }),
    sesiones: x.sesiones || [], parametros: x.parametros || {},
  };
}

// progreso de todo el estudio, en vivo: { V1: { S1: [1,2], ... }, ... }
// ---- modo didáctico (orden fijo): el panelista escribe su nombre y se le asigna un lugar libre (V1, V2…).
// El nombre se guarda en progreso/{V}._nombre; el diseño, las respuestas y las apps de R siguen usando V1, V2…
// Devuelve { v } si lo anotó, { existe: v } si ya hay alguien con ese nombre (y no se confirmó que es la misma persona),
// o { lleno: true } si no quedan lugares libres.
export const normalizarNombre = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
export async function anotarPanelista(eid, nombre, panelistas, mismaPersona = false) {
  const n = String(nombre).replace(/\s+/g, ' ').trim().slice(0, 40);
  const snap = await getDocsFromServer(collection(db, 'estudios', eid, 'progreso'));
  const ocupados = {}; snap.forEach(d => { ocupados[d.id] = d.data(); });
  const igual = Object.keys(ocupados).find(v => normalizarNombre(ocupados[v]._nombre) === normalizarNombre(n));
  if (igual) return mismaPersona ? { v: igual, nombre: ocupados[igual]._nombre } : { existe: igual };
  for (const v of panelistas) {
    if (ocupados[v]) continue;                         // ya tiene nombre o respuestas
    const ok = await runTransaction(db, async tx => {
      const ref = ses(eid, 'progreso', v), d = await tx.get(ref);
      if (d.exists()) return false;                     // otro lo tomó recién
      tx.set(ref, { _nombre: n }); return true;
    });
    if (ok) return { v };
  }
  return { lleno: true };
}
// nombres de los panelistas del modo didáctico: { V1: 'Ana', … }
export async function nombresPanelistas(eid) {
  const out = {}; (await getDocs(collection(db, 'estudios', eid, 'progreso'))).forEach(d => { if (d.data()._nombre) out[d.id] = d.data()._nombre; });
  return out;
}

export function observarProgresoEstudio(eid, cb) {
  return onSnapshot(collection(db, 'estudios', eid, 'progreso'), snap => {
    const out = {}; snap.forEach(d => { out[d.id] = d.data(); }); cb(out);
  });
}

export async function respuestasEstudio(eid) {
  const q = await getDocs(collection(db, 'estudios', eid, 'respuestas'));
  return q.docs.filter(d => d.data().CodigoProducto !== 'PERFIL').map(d => {
    const x = d.data();
    return { ...x, ts: x.ts && x.ts.toDate ? x.ts.toDate().toISOString() : (x.tsCliente || '') };
  });
}

// respuestas en vivo (la primera vez lee todas; después solo los cambios)
export function observarRespuestas(eid, cb, err) {
  return onSnapshot(collection(db, 'estudios', eid, 'respuestas'), snap => {
    cb(snap.docs.filter(d => d.data().CodigoProducto !== 'PERFIL').map(d => {
      const x = d.data();
      return { ...x, ts: x.ts && x.ts.toDate ? x.ts.toDate().toISOString() : (x.tsCliente || '') };
    }));
  }, err);
}

export async function contarRespuestas(eid) {
  return (await getCountFromServer(collection(db, 'estudios', eid, 'respuestas'))).data().count;
}

// Borra las respuestas y el progreso de todos los panelistas, pero deja el estudio y su diseño (para empezar de cero
// después de probarlo). Marca "reinicio" para que los borradores guardados en los dispositivos tampoco se reutilicen.
// Borra las respuestas de UN panelista (todas o de una sesión) con el estudio en marcha. Primero reescribe su progreso
// con una marca "_reinicio": el dispositivo del panelista la ve en vivo, olvida lo que tenía y vuelve al inicio.
// Conserva el nombre (modo didáctico) y, si se borra una sola sesión, el progreso de las demás.
// Las reglas solo dejan escribir el progreso con el estudio abierto: si está cerrado, falla antes de borrar nada.
// suma panelistas a un estudio en marcha: agrega sus filas al diseño (público y privado) sin tocar las demás ni las respuestas
export async function agregarPanelistas(eid, nuevos, filas) {
  await runTransaction(db, async t => {
    const [e, pub, priv] = await Promise.all([t.get(ses(eid)), t.get(ses(eid, 'publico', 'diseno')), t.get(ses(eid, 'privado', 'diseno'))]);
    const ya = new Set(e.data().panelistas || []);
    if (nuevos.some(v => ya.has(v))) throw new Error('Alguien agregó panelistas al mismo tiempo: volvé a intentarlo.');
    const P = priv.data().parametros || {};
    t.update(ses(eid), { panelistas: [...(e.data().panelistas || []), ...nuevos] });
    t.update(ses(eid, 'publico', 'diseno'), { filas: [...pub.data().filas, ...filas.map(d => `${d.Sesion}|${d.Valuador}|${d.Orden}|${d.CodigoProducto}`)] });
    t.update(ses(eid, 'privado', 'diseno'), { filas: [...priv.data().filas, ...filas.map(d => `${d.Sesion}|${d.Valuador}|${d.Orden}|${d.CodigoProducto}|${d.NombreProducto}|${d.Rep}`)],
      parametros: { ...P, nPanelistas: (e.data().panelistas || []).length + nuevos.length } });
  });
}

export async function borrarPanelista(eid, v, sesion = null) {
  const pref = ses(eid, 'progreso', v);
  const previo = (await getDoc(pref)).data() || {};
  const ref = collection(db, 'estudios', eid, 'respuestas');
  const q = await getDocs(sesion ? query(ref, where('Valuador', '==', v), where('Sesion', '==', sesion)) : query(ref, where('Valuador', '==', v)));
  const conIdeal = q.docs.some(d => d.data().Orden === ORDEN_IDEAL);
  const nuevo = {};
  if (sesion) Object.entries(previo).forEach(([k, x]) => { if (k !== sesion && !(k === '_ideal' && conIdeal)) nuevo[k] = x; });
  else if (previo._nombre) nuevo._nombre = previo._nombre;
  nuevo._reinicio = Date.now(); nuevo._reinicioSesion = sesion || '';
  await setDoc(pref, nuevo);
  for (let i = 0; i < q.docs.length; i += 400) {
    const b = writeBatch(db);
    q.docs.slice(i, i + 400).forEach(d => b.delete(d.ref));
    await b.commit();
  }
  return q.size;
}

export async function borrarRespuestas(eid) {
  let n = 0;
  for (const sub of ['respuestas', 'progreso']) {
    const q = await getDocs(collection(db, 'estudios', eid, sub));
    if (sub === 'respuestas') n = q.size;
    for (let i = 0; i < q.docs.length; i += 400) {
      const b = writeBatch(db);
      q.docs.slice(i, i + 400).forEach(d => b.delete(d.ref));
      await b.commit();
    }
  }
  await updateDoc(ses(eid), { reinicio: Date.now() });
  return n;
}

// Borra el estudio completo (respuestas incluidas). Irreversible.
export async function borrarEstudio(eid) {
  for (const sub of ['respuestas', 'progreso', 'publico', 'privado']) {
    const q = await getDocs(collection(db, 'estudios', eid, sub));
    for (let i = 0; i < q.docs.length; i += 400) {
      const b = writeBatch(db);
      q.docs.slice(i, i + 400).forEach(d => b.delete(d.ref));
      await b.commit();
    }
  }
  const b = writeBatch(db); b.delete(ses(eid)); await b.commit();
}

// ---- Fichero de panelistas: fichero/{id} = { nombre, email, telefono, grupo, notas, activo, dueno, alta, estudios: { [idEstudio]: 'V3' } }
// Son datos personales: cada administrador ve solo las personas que cargó; el administrador total, todas.
const camposPersona = p => ({
  nombre: String(p.nombre || '').trim().slice(0, 120), email: String(p.email || '').trim().slice(0, 120), telefono: String(p.telefono || '').trim().slice(0, 40),
  grupo: String(p.grupo || '').slice(0, 30), notas: String(p.notas || '').slice(0, 2000), activo: p.activo !== false,
});
export async function fichero(todos = false) {
  const ref = collection(db, 'fichero');
  const q = todos ? ref : query(ref, where('dueno', '==', auth.currentUser.email));
  return (await getDocs(q)).docs.map(d => ({ id: d.id, ...d.data(), alta: d.data().alta && d.data().alta.toDate ? d.data().alta.toDate().toISOString() : d.data().alta || null }));
}
export async function guardarPersona(p) {
  if (p.id) { await updateDoc(doc(db, 'fichero', p.id), camposPersona(p)); return p.id; }
  const ref = doc(collection(db, 'fichero'));
  await setDoc(ref, { ...camposPersona(p), estudios: {}, dueno: auth.currentUser.email, alta: serverTimestamp() });
  return ref.id;
}
export async function guardarPersonas(lista) {   // alta de varias juntas (importar una lista)
  const ids = [];
  for (let i = 0; i < lista.length; i += 400) {
    const b = writeBatch(db);
    lista.slice(i, i + 400).forEach(p => { const ref = doc(collection(db, 'fichero')); ids.push(ref.id); b.set(ref, { ...camposPersona(p), estudios: {}, dueno: auth.currentUser.email, alta: serverTimestamp() }); });
    await b.commit();
  }
  return ids;
}
// pedido de borrado de datos de una persona: en un estudio, todas sus respuestas y su progreso (con el nombre y el
// consentimiento). A diferencia de borrarPanelista, no reinicia el número: vale también con el estudio cerrado.
export async function borrarDatosPanelista(eid, v) {
  const q = await getDocs(query(collection(db, 'estudios', eid, 'respuestas'), where('Valuador', '==', v)));
  const refs = [...q.docs.map(d => d.ref), ses(eid, 'progreso', v)];
  for (let i = 0; i < refs.length; i += 400) {
    const b = writeBatch(db);
    refs.slice(i, i + 400).forEach(r => b.delete(r));
    await b.commit();
  }
  return q.size;
}
// deja constancia del borrado en la ficha y la desvincula de los estudios (sus datos ya no están)
export async function anotarBaja(id, baja) {
  const d = (await getDoc(doc(db, 'fichero', id))).data() || {};
  await updateDoc(doc(db, 'fichero', id), { bajas: [...(d.bajas || []), baja].slice(-20), estudios: {} });
}
export async function borrarPersona(id) { const b = writeBatch(db); b.delete(doc(db, 'fichero', id)); await b.commit(); }
// asigna el número V del estudio a una persona (pid = null para dejarlo libre); "anterior" = quien lo tenía
export async function asignarPersona(eid, V, pid, anterior = null) {
  const b = writeBatch(db);
  if (anterior && anterior !== pid) b.update(doc(db, 'fichero', anterior), { [`estudios.${eid}`]: deleteField() });
  if (pid) b.update(doc(db, 'fichero', pid), { [`estudios.${eid}`]: V });
  await b.commit();
}
