// Imitación en memoria de datos.js, SOLO para pruebas automáticas (no se publica).
// Reproduce las reglas de seguridad principales para que las pruebas las ejerzan.
// el estado se guarda en localStorage para sobrevivir a recargas de página durante las pruebas
const guardado = (() => { try { return JSON.parse(localStorage.getItem('__falso') || 'null'); } catch { return null; } })();
const st = (window.__falso = window.__falso || guardado || {
  docs: {}, usuario: null, latencia: 30,
  error: null, // si se define, las escrituras de panelistas fallan con ese código
});
const persistir = () => { try { localStorage.setItem('__falso', JSON.stringify(st)); } catch {} };
const clon = x => JSON.parse(JSON.stringify(x));
const dormir = ms => new Promise(r => setTimeout(r, ms));
const g = p => (st.docs[p] ? clon(st.docs[p]) : null);
const s = (p, v) => { st.docs[p] = clon(v); notificar(p); };
const del = p => { delete st.docs[p]; notificar(p); };
const subs = new Set();
function notificar() { persistir(); subs.forEach(f => f()); }
// pruebas con varias pestañas en el mismo navegador: los cambios de una llegan "en vivo" a las demás
window.addEventListener('storage', e => { if (e.key === '__falso' && e.newValue) { try { st.docs = JSON.parse(e.newValue).docs; subs.forEach(f => f()); } catch {} } });
const esAdmin = () => !!(st.usuario && st.docs['admins/' + st.usuario.email]);
const esSuper = () => esAdmin() && (st.docs['admins/' + st.usuario.email].rol || 'super') === 'super';
const puede = eid => { const e = g('estudios/' + eid); return esSuper() || (esAdmin() && e && e.dueno === st.usuario.email); };
// estudios compartidos por el administrador total: se pueden ver (no modificar)
const leer = eid => { const e = g('estudios/' + eid); return puede(eid) || (esAdmin() && e && (e.compartido || []).includes(st.usuario.email)); };
const denegar = () => { const e = new Error('Missing or insufficient permissions.'); e.code = 'permission-denied'; throw e; };

import { tamDocumento, inicioCupo, escriturasPorRespuesta } from './tamanio.js';
import { hashAcceso, normalizarCodigo } from './acceso.js';
export async function iniciar() { await dormir(5); }
const codigos = {};
export const fijarCodigo = (eid, c) => { if (c) codigos[eid] = normalizarCodigo(c); else delete codigos[eid]; };
// como las reglas: si el estudio pide código, la respuesta tiene que traer el correcto
const codigoOk = (eid, est) => !est.accesoHash || (codigos[eid] && hashAcceso(eid, codigos[eid]) === est.accesoHash);

const limpiar = (id, d) => ({ id, nombre: d.nombre, descripcion: d.descripcion || '', tecnica: d.tecnica || 'descriptiva', activo: !!d.activo,
  atributos: d.atributos || [], sesiones: d.sesiones || [], panelistas: d.panelistas || [], creado: d.creado || null,
  estructura: d.estructura || null, escala: d.escala || 3, ordenAzar: !!d.ordenAzar, sugerencias: d.sugerencias || [], napping: d.napping || null, cata: d.cata || null, sorting: d.sorting || null, ranking: d.ranking || null, concurso: d.concurso || null, triangular: d.triangular || null, formulario: d.formulario || null, temporal: d.temporal || null, diferencia: d.diferencia || null, cuestionario: d.cuestionario || null, consentimiento: d.consentimiento || null, descanso: d.descanso || null, psp: d.psp || null, abierta: d.abierta || null, conNombre: !!d.conNombre, github: d.github || null, sesionesEnOrden: !!d.sesionesEnOrden, ordenFijo: !!d.ordenFijo, compartido: d.compartido || [], accesoHash: d.accesoHash || '', carpeta: d.carpeta || '', reinicio: d.reinicio || 0, dueno: d.dueno || '' });

export async function estudiosActivos() {
  await dormir(st.latencia);
  return Object.keys(st.docs).filter(k => /^estudios\/[^/]+$/.test(k) && st.docs[k].activo)
    .map(k => limpiar(k.split('/')[1], st.docs[k]));
}
export async function disenoPublico(eid) {
  await dormir(st.latencia);
  const d = g(`estudios/${eid}/publico/diseno`);
  return (d ? d.filas : []).map(t => { const [Sesion, Valuador, Orden, CodigoProducto] = t.split('|'); return { Sesion, Valuador, Orden: Number(Orden), CodigoProducto }; });
}
export function observarProgreso(eid, v, cb) {
  const f = () => cb(g(`estudios/${eid}/progreso/${v}`) || {}, pendientes > 0);
  subs.add(f); setTimeout(f, 0); return () => subs.delete(f);
}
let pendientes = 0; const oyentes = new Set();
const avisar = () => oyentes.forEach(f => f(pendientes));
export function suscribirPendientes(cb) { oyentes.add(cb); cb(pendientes); return () => oyentes.delete(cb); }
export function guardarRespuesta(eid, r) {
  pendientes++; avisar();
  return (async () => {
    await dormir(st.latencia);
    if (st.error) { const e = new Error(st.error); e.code = st.error; throw e; }
    const est = g(`estudios/${eid}`);
    if (!est || !est.activo) denegar();
    const ks = Object.keys(r).sort().join();
    if (ks !== 'CodigoProducto,Orden,Sesion,Valuador,valores') denegar();
    if (!codigoOk(eid, est)) denegar();
    s(`estudios/${eid}/respuestas/${r.Valuador}_${r.Sesion}_${r.Orden}`, { ...r, ...(codigos[eid] ? { codigo: codigos[eid] } : {}), ts: new Date().toISOString() });
    const p = g(`estudios/${eid}/progreso/${r.Valuador}`) || {};
    p[r.Sesion] = [...new Set([...(p[r.Sesion] || []), r.Orden])];
    s(`estudios/${eid}/progreso/${r.Valuador}`, p);
  })().finally(() => { pendientes--; avisar(); notificar(); });
}

export const ORDEN_PERFIL = 99;
export function registrarConsentimiento(eid, Valuador, version) {
  pendientes++; avisar();
  return (async () => {
    await dormir(st.latencia);
    const est = g(`estudios/${eid}`);
    if (!est || !est.activo) denegar();
    const p = g(`estudios/${eid}/progreso/${Valuador}`) || {}; p._consentimiento = new Date().toISOString(); p._consVersion = version;
    s(`estudios/${eid}/progreso/${Valuador}`, p);
  })().finally(() => { pendientes--; avisar(); notificar(); });
}
export function guardarPerfil(eid, { Valuador, valores }) {
  pendientes++; avisar();
  return (async () => {
    await dormir(st.latencia);
    const est = g(`estudios/${eid}`);
    if (!est || !est.activo || !codigoOk(eid, est)) denegar();
    s(`estudios/${eid}/respuestas/${Valuador}_PERFIL_${ORDEN_PERFIL}`, { Sesion: 'PERFIL', Valuador, Orden: ORDEN_PERFIL, CodigoProducto: 'PERFIL', valores, ts: new Date().toISOString() });
    const p = g(`estudios/${eid}/progreso/${Valuador}`) || {}; p._perfil = true;
    s(`estudios/${eid}/progreso/${Valuador}`, p);
  })().finally(() => { pendientes--; avisar(); notificar(); });
}
export function guardarFormulario(eid, { Valuador, valores }) {
  pendientes++; avisar();
  return (async () => {
    await dormir(st.latencia);
    const est = g(`estudios/${eid}`);
    if (!est || !est.activo || !codigoOk(eid, est)) denegar();
    if (!/^R\w{1,19}$/.test(Valuador) || Object.keys(valores).length > 300) denegar();
    s(`estudios/${eid}/respuestas/${Valuador}_F_1`, { Sesion: 'F', Valuador, Orden: 1, CodigoProducto: 'FORM', valores, ...(codigos[eid] ? { codigo: codigos[eid] } : {}), ts: new Date().toISOString() });
  })().finally(() => { pendientes--; avisar(); notificar(); });
}
export async function borrarRespuestaSuelta(eid, Valuador, Sesion, Orden) { if (!puede(eid)) denegar(); del(`estudios/${eid}/respuestas/${Valuador}_${Sesion}_${Orden}`); }
export async function perfilesEstudio(eid) {
  if (!leer(eid)) denegar();
  const pre = `estudios/${eid}/respuestas/`;
  return Object.keys(st.docs).filter(k => k.startsWith(pre) && st.docs[k].CodigoProducto === 'PERFIL').map(k => ({ Valuador: st.docs[k].Valuador, valores: st.docs[k].valores || {}, ts: st.docs[k].ts }));
}
export const ORDEN_IDEAL = 100;
export function guardarIdeal(eid, { Sesion, Valuador, valores }) {
  pendientes++; avisar();
  return (async () => {
    await dormir(st.latencia);
    const est = g(`estudios/${eid}`);
    if (!est || !est.activo || !codigoOk(eid, est)) denegar();
    s(`estudios/${eid}/respuestas/${Valuador}_${Sesion}_${ORDEN_IDEAL}`, { Sesion, Valuador, Orden: ORDEN_IDEAL, CodigoProducto: 'IDEAL', valores, ts: new Date().toISOString() });
    const p = g(`estudios/${eid}/progreso/${Valuador}`) || {};
    p._ideal = [...new Set([...(p._ideal || []), Sesion])];
    s(`estudios/${eid}/progreso/${Valuador}`, p);
  })().finally(() => { pendientes--; avisar(); notificar(); });
}

let oyUsuario = null;
export function observarUsuario(cb) { oyUsuario = cb; setTimeout(() => cb(st.usuario), 0); return () => { oyUsuario = null; }; }
export async function entrarConGoogle() { st.usuario = st.proximoUsuario || { email: 'admin@prueba.test' }; persistir(); oyUsuario && oyUsuario(st.usuario); }
export async function salir() { st.usuario = null; persistir(); oyUsuario && oyUsuario(null); }
// permisos del administrador que entró (mismas reglas que firestore.rules: sin "tecnicas", todas; shiny !== false)
const permisosDe = a => { const total = (a.rol || 'super') === 'super';
  return { tecnicas: total || !Array.isArray(a.tecnicas) ? null : a.tecnicas, shiny: total || a.shiny !== false }; };
export const misPermisos = () => (esAdmin() ? permisosDe(g('admins/' + st.usuario.email)) : { tecnicas: null, shiny: true });
const puedeTecnica = t => { const p = misPermisos(); return !p.tecnicas || p.tecnicas.includes(t || 'descriptiva'); };
export async function rolAdmin() {
  if (!st.usuario) return 'no';
  if (esAdmin()) return esSuper() ? 'super' : 'admin';
  return st.docs['meta/setup'] ? 'no' : 'registrable';
}
export async function registrarPrimerAdmin() {
  if (st.docs['meta/setup']) denegar();
  s('admins/' + st.usuario.email, { email: st.usuario.email, rol: 'super' }); s('meta/setup', { listo: true });
}
export async function listarAdmins() { if (!esSuper()) denegar(); return Object.keys(st.docs).filter(k => k.startsWith('admins/')).map(k => ({ email: k.slice(7), rol: st.docs[k].rol || 'super', tecnicas: Array.isArray(st.docs[k].tecnicas) ? st.docs[k].tecnicas : null, shiny: st.docs[k].shiny !== false })).sort((a, b) => a.email.localeCompare(b.email)); }
export async function cambiarPermisosAdmin(e, { tecnicas, shiny }) { if (!esSuper() || e === st.usuario.email) denegar(); const a = { ...g('admins/' + e), shiny: !!shiny }; if (tecnicas) a.tecnicas = tecnicas; else delete a.tecnicas; s('admins/' + e, a); }
export async function agregarAdmin(e, rol = 'admin') { if (!esSuper()) denegar(); const m = e.trim().toLowerCase(); s('admins/' + m, { email: m, rol }); }
export async function cambiarRolAdmin(e, rol) { if (!esSuper() || e === st.usuario.email) denegar(); s('admins/' + e, { ...g('admins/' + e), rol }); }
export async function quitarAdmin(e) { if (!esSuper() || e === st.usuario.email) denegar(); del('admins/' + e); }
export const emailActual = () => (st.usuario ? st.usuario.email : null);
export async function listarEstudios() {
  return Object.keys(st.docs).filter(k => /^estudios\/[^/]+$/.test(k)).map(k => limpiar(k.split('/')[1], st.docs[k]))
    .sort((a, b) => String(b.creado).localeCompare(String(a.creado)));
}
export async function leerEstudio(eid) { const d = g('estudios/' + eid); return d ? limpiar(eid, d) : null; }
let n = 0;
function mapaImg(est) {
  const im = est.parametros && est.parametros.imagenes; if (!im || !Object.keys(im).length) return null;
  const m = {}; est.diseno.forEach(d => { const id = im[String(d.NombreProducto).replace(/ \(dup\)$/, '')]; if (id) m[d.CodigoProducto] = id; });
  return m;
}
export async function guardarImagenes(eid, nuevas = [], borrar = []) {
  if (!puede(eid)) denegar(); await dormir(st.latencia);
  nuevas.forEach(im => s(`estudios/${eid}/publico/img_${im.id}`, { data: im.data }));
  borrar.forEach(id => del(`estudios/${eid}/publico/img_${id}`));
}
export async function leerImagen(eid, id) { await dormir(st.latencia); const d = g(`estudios/${eid}/publico/img_${id}`); return d ? d.data : null; }
export async function imagenesPublicas(eid) { await dormir(st.latencia); return (g(`estudios/${eid}/publico/diseno`) || {}).imagenes || {}; }
export async function crearEstudio(est) {
  if (!esAdmin() || !puedeTecnica(est.tecnica)) denegar();
  const id = 'est' + (++n) + '_' + Date.now().toString(36);
  s(`estudios/${id}`, { nombre: est.nombre, descripcion: est.descripcion || '', tecnica: est.tecnica || 'descriptiva', activo: true, atributos: est.atributos, estructura: est.estructura || null, escala: est.escala || 3, ordenAzar: !!est.ordenAzar, sugerencias: est.sugerencias || [], napping: est.napping || null, cata: est.cata || null, sorting: est.sorting || null, ranking: est.ranking || null, concurso: est.concurso || null, triangular: est.triangular || null, formulario: est.formulario || null, temporal: est.temporal || null, diferencia: est.diferencia || null, cuestionario: est.cuestionario || null, consentimiento: est.consentimiento || null, descanso: est.descanso || null, psp: est.psp || null, abierta: est.abierta || null, conNombre: !!est.conNombre, sesionesEnOrden: !!est.sesionesEnOrden, ordenFijo: !!est.ordenFijo,
    sesiones: est.sesiones.map(x => ({ Sesion: x.Sesion, NMuestras: x.NMuestras })), panelistas: est.panelistas, creado: new Date().toISOString(), dueno: st.usuario.email,
    ...(normalizarCodigo(est.codigoAcceso) ? { accesoHash: hashAcceso(id, est.codigoAcceso) } : {}) });
  if (normalizarCodigo(est.codigoAcceso)) s(`estudios/${id}/privado/acceso`, { codigo: normalizarCodigo(est.codigoAcceso) });
  s(`estudios/${id}/publico/diseno`, { filas: est.diseno.map(d => `${d.Sesion}|${d.Valuador}|${d.Orden}|${d.CodigoProducto}`), ...(mapaImg(est) ? { imagenes: mapaImg(est) } : {}) });
  s(`estudios/${id}/privado/diseno`, { filas: est.diseno.map(d => `${d.Sesion}|${d.Valuador}|${d.Orden}|${d.CodigoProducto}|${d.NombreProducto}|${d.Rep}`),
    sesiones: est.sesiones.map(x => ({ Sesion: x.Sesion, Vinos: x.Vinos })), parametros: est.parametros || {} });
  return id;
}
export async function estimarEscrituras() {
  if (!esSuper()) denegar();
  const desde = inicioCupo(); let total = 0, respuestas = 0;
  for (const k of Object.keys(st.docs)) {
    const m = k.match(/^estudios\/([^/]+)\/respuestas\//); if (!m || !(st.docs[k].ts >= desde.toISOString())) continue;
    respuestas++; total += escriturasPorRespuesta((st.docs['estudios/' + m[1]] || {}).tecnica);
  }
  return { escrituras: Math.round(total), respuestas, desde: desde.toISOString(), parcial: false, cuando: new Date().toISOString() };
}
export async function estimarAlmacenamiento() {
  if (!esSuper()) denegar();
  await dormir(200);
  const ks = Object.keys(st.docs);
  return { bytes: ks.reduce((a, k) => a + tamDocumento(k, st.docs[k]), 0), docs: ks.length, parcial: false, cuando: new Date().toISOString() };
}
export async function agregarPanelistas(eid, nuevos, filas) {
  if (!puede(eid)) denegar(); await dormir(st.latencia);
  const e = g(`estudios/${eid}`), pub = g(`estudios/${eid}/publico/diseno`), priv = g(`estudios/${eid}/privado/diseno`);
  if (nuevos.some(v => (e.panelistas || []).includes(v))) throw new Error('Alguien agregó panelistas al mismo tiempo: volvé a intentarlo.');
  s(`estudios/${eid}`, { ...e, panelistas: [...(e.panelistas || []), ...nuevos] });
  s(`estudios/${eid}/publico/diseno`, { ...pub, filas: [...pub.filas, ...filas.map(d => `${d.Sesion}|${d.Valuador}|${d.Orden}|${d.CodigoProducto}`)] });
  s(`estudios/${eid}/privado/diseno`, { ...priv, filas: [...priv.filas, ...filas.map(d => `${d.Sesion}|${d.Valuador}|${d.Orden}|${d.CodigoProducto}|${d.NombreProducto}|${d.Rep}`)],
    parametros: { ...(priv.parametros || {}), nPanelistas: (e.panelistas || []).length + nuevos.length } });
}
export async function editarEstudio(eid, est) {
  if (!puede(eid) || ((est.tecnica || 'descriptiva') !== ((g('estudios/' + eid) || {}).tecnica || 'descriptiva') && !puedeTecnica(est.tecnica))) denegar();
  Object.keys(st.docs).filter(k => k.startsWith(`estudios/${eid}/progreso/`)).forEach(del);
  s(`estudios/${eid}`, { ...g(`estudios/${eid}`), nombre: est.nombre, descripcion: est.descripcion || '', tecnica: est.tecnica || 'descriptiva', atributos: est.atributos, estructura: est.estructura || null, escala: est.escala || 3, ordenAzar: !!est.ordenAzar, sugerencias: est.sugerencias || [], napping: est.napping || null, cata: est.cata || null, sorting: est.sorting || null, ranking: est.ranking || null, concurso: est.concurso || null, triangular: est.triangular || null, formulario: est.formulario || null, temporal: est.temporal || null, diferencia: est.diferencia || null, cuestionario: est.cuestionario || null, consentimiento: est.consentimiento || null, descanso: est.descanso || null, psp: est.psp || null, abierta: est.abierta || null, conNombre: !!est.conNombre, sesionesEnOrden: !!est.sesionesEnOrden, ordenFijo: !!est.ordenFijo,
    sesiones: est.sesiones.map(x => ({ Sesion: x.Sesion, NMuestras: x.NMuestras })), panelistas: est.panelistas, reinicio: Date.now() });
  s(`estudios/${eid}/publico/diseno`, { filas: est.diseno.map(d => `${d.Sesion}|${d.Valuador}|${d.Orden}|${d.CodigoProducto}`), ...(mapaImg(est) ? { imagenes: mapaImg(est) } : {}) });
  s(`estudios/${eid}/privado/diseno`, { filas: est.diseno.map(d => `${d.Sesion}|${d.Valuador}|${d.Orden}|${d.CodigoProducto}|${d.NombreProducto}|${d.Rep}`),
    sesiones: est.sesiones.map(x => ({ Sesion: x.Sesion, Vinos: x.Vinos })), parametros: est.parametros || {} });
}
export async function leerCodigoAcceso(eid) { if (!leer(eid)) denegar(); return (g(`estudios/${eid}/privado/acceso`) || {}).codigo || ''; }
export async function cambiarCodigoAcceso(eid, codigo) {
  if (!puede(eid)) denegar(); const c = normalizarCodigo(codigo), e = g('estudios/' + eid);
  if (c) { s('estudios/' + eid, { ...e, accesoHash: hashAcceso(eid, c) }); s(`estudios/${eid}/privado/acceso`, { codigo: c }); }
  else { const { accesoHash, ...resto } = e; s('estudios/' + eid, resto); del(`estudios/${eid}/privado/acceso`); }
}
export async function actualizarEstudio(eid, c) { if (!puede(eid) || ('compartido' in c && !esSuper())) denegar(); s('estudios/' + eid, { ...g('estudios/' + eid), ...c }); }
export async function disenoPrivado(eid) {
  if (!leer(eid)) denegar();
  const x = g(`estudios/${eid}/privado/diseno`) || { filas: [], sesiones: [], parametros: {} };
  return { filas: x.filas.map(t => { const [Sesion, Valuador, Orden, CodigoProducto, NombreProducto, Rep] = t.split('|'); return { Sesion, Valuador, Orden: Number(Orden), CodigoProducto, NombreProducto, Rep: Number(Rep) }; }), sesiones: x.sesiones, parametros: x.parametros };
}
export const normalizarNombre = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
export async function anotarPanelista(eid, nombre, panelistas, mismaPersona = false) {
  await dormir(30);
  const est = g('estudios/' + eid); if (!est || !est.activo) denegar();
  const n = String(nombre).replace(/\s+/g, ' ').trim().slice(0, 40);
  const pre = `estudios/${eid}/progreso/`, ocupados = {};
  Object.keys(st.docs).filter(k => k.startsWith(pre)).forEach(k => { ocupados[k.slice(pre.length)] = st.docs[k]; });
  const igual = Object.keys(ocupados).find(v => normalizarNombre(ocupados[v]._nombre) === normalizarNombre(n));
  if (igual) return mismaPersona ? { v: igual, nombre: ocupados[igual]._nombre } : { existe: igual };
  const v = panelistas.find(x => !ocupados[x]); if (!v) return { lleno: true };
  s(pre + v, { _nombre: n }); return { v };
}
export async function nombresPanelistas(eid) {
  const pre = `estudios/${eid}/progreso/`, out = {};
  Object.keys(st.docs).filter(k => k.startsWith(pre) && st.docs[k]._nombre).forEach(k => { out[k.slice(pre.length)] = st.docs[k]._nombre; });
  return out;
}
export function observarProgresoEstudio(eid, cb) {
  const f = () => { const out = {}; Object.keys(st.docs).forEach(k => { const m = k.match(new RegExp(`^estudios/${eid}/progreso/([^/]+)$`)); if (m) out[m[1]] = clon(st.docs[k]); }); cb(out); };
  subs.add(f); setTimeout(f, 0); return () => subs.delete(f);
}
export async function respuestasEstudio(eid) {
  if (!leer(eid)) denegar();
  return Object.keys(st.docs).filter(k => k.startsWith(`estudios/${eid}/respuestas/`) && st.docs[k].CodigoProducto !== 'PERFIL').map(k => clon(st.docs[k]));
}
export async function contarRespuestas(eid) { return Object.keys(st.docs).filter(k => k.startsWith(`estudios/${eid}/respuestas/`)).length; }
export async function borrarEstudio(eid) { if (!puede(eid)) denegar(); Object.keys(st.docs).filter(k => k === `estudios/${eid}` || k.startsWith(`estudios/${eid}/`)).forEach(del); }
export function observarRespuestas(eid, cb) {
  let vivo = true;
  const tick = () => { if (!vivo) return; respuestasEstudio(eid).then(cb).catch(() => {}); };
  tick(); const t = setInterval(tick, 1000);
  return () => { vivo = false; clearInterval(t); };
}

export function guardarFlash(eid, { Sesion, Valuador, muestras, atributos, def }) {
  pendientes++; avisar();
  return (async () => {
    await dormir(st.latencia);
    const est = g(`estudios/${eid}`);
    if (!est || !est.activo || !codigoOk(eid, est)) denegar();
    for (const m of muestras) {
      const d = { Sesion, Valuador, Orden: m.Orden, CodigoProducto: m.CodigoProducto, valores: m.valores, ts: new Date().toISOString() };
      const dd = m.def || def; if (dd && Object.keys(dd).length) d.def = dd;
      s(`estudios/${eid}/respuestas/${Valuador}_${Sesion}_${m.Orden}`, d);
    }
    const p = g(`estudios/${eid}/progreso/${Valuador}`) || {};
    p[Sesion] = [...new Set([...(p[Sesion] || []), ...muestras.map(m => m.Orden)])];
    p._atributos = atributos;
    s(`estudios/${eid}/progreso/${Valuador}`, p);
  })().finally(() => { pendientes--; avisar(); notificar(); });
}

export function guardarAtributosLibre(eid, { Valuador, atributos, def }) {
  pendientes++; avisar();
  return (async () => {
    await dormir(st.latencia);
    const est = g(`estudios/${eid}`);
    if (!est || !est.activo) denegar();
    const p = g(`estudios/${eid}/progreso/${Valuador}`) || {};
    p._atributos = atributos; p._defLibre = def || {};
    s(`estudios/${eid}/progreso/${Valuador}`, p);
  })().finally(() => { pendientes--; avisar(); notificar(); });
}

export const configShiny = (tecnica) => (tecnica === 'napping' ? (window.__SHINY_NAP || null) : tecnica === 'cata' ? (window.__SHINY_CATA || null) : tecnica === 'sorting' ? (window.__SHINY_SORT || null) : tecnica === 'rata' ? (window.__SHINY_RATA || null) : tecnica === 'tds' || tecnica === 'tcata' ? (window.__SHINY_TEMP || null) : (window.__SHINY || null));
export const proyectoId = () => 'demo';
export async function tokenAdmin() { return esAdmin() ? 'TOKEN-OK' : null; }

export async function borrarPanelista(eid, v, sesion = null) {
  if (!puede(eid)) denegar();
  const est = g('estudios/' + eid); if (!est || !est.activo) denegar();
  await dormir(50);
  const pre = `estudios/${eid}/respuestas/`, previo = g(`estudios/${eid}/progreso/${v}`) || {};
  const ks = Object.keys(st.docs).filter(k => k.startsWith(pre) && st.docs[k].Valuador === v && (!sesion || st.docs[k].Sesion === sesion));
  const conIdeal = ks.some(k => st.docs[k].Orden === 100);
  const nuevo = {};
  if (sesion) Object.entries(previo).forEach(([k, x]) => { if (k !== sesion && !(k === '_ideal' && conIdeal)) nuevo[k] = x; });
  else if (previo._nombre) nuevo._nombre = previo._nombre;
  nuevo._reinicio = Date.now(); nuevo._reinicioSesion = sesion || '';
  ks.forEach(k => { delete st.docs[k]; });
  s(`estudios/${eid}/progreso/${v}`, nuevo);
  return ks.length;
}
export async function borrarRespuestas(eid) {
  if (!puede(eid)) denegar();
  const ks = Object.keys(st.docs).filter(k => k.startsWith(`estudios/${eid}/respuestas/`) || k.startsWith(`estudios/${eid}/progreso/`));
  const n = ks.filter(k => k.includes('/respuestas/')).length;
  ks.forEach(del); s('estudios/' + eid, { ...g('estudios/' + eid), reinicio: Date.now() });
  return n;
}

// ---- Fichero de panelistas (ver datos.js)
const camposPersona = p => ({ nombre: String(p.nombre || '').trim(), email: String(p.email || '').trim(), telefono: String(p.telefono || '').trim(), grupo: p.grupo || '', notas: p.notas || '', activo: p.activo !== false });
const idNuevo = () => 'p' + Math.random().toString(36).slice(2, 10);
export async function fichero(todos = false) {
  if (!esAdmin()) denegar();
  return Object.keys(st.docs).filter(k => k.startsWith('fichero/')).map(k => ({ id: k.slice(8), ...st.docs[k] }))
    .filter(p => (todos && esSuper()) || p.dueno === st.usuario.email);
}
const miPersona = id => { const p = g('fichero/' + id); if (!p || !(esSuper() || p.dueno === st.usuario.email)) denegar(); return p; };
export async function guardarPersona(p) {
  if (!esAdmin()) denegar();
  if (p.id) { s('fichero/' + p.id, { ...miPersona(p.id), ...camposPersona(p) }); notificar(); return p.id; }
  const id = idNuevo(); s('fichero/' + id, { ...camposPersona(p), estudios: {}, dueno: st.usuario.email, alta: new Date().toISOString() }); notificar(); return id;
}
export async function guardarPersonas(lista) { const ids = []; for (const p of lista) ids.push(await guardarPersona(p)); return ids; }
export async function borrarDatosPanelista(eid, v) {
  if (!puede(eid)) denegar();
  await dormir(50);
  const pre = `estudios/${eid}/respuestas/`;
  const ks = Object.keys(st.docs).filter(k => k.startsWith(pre) && st.docs[k].Valuador === v);
  ks.forEach(k => del(k)); del(`estudios/${eid}/progreso/${v}`);
  notificar();
  return ks.length;
}
export async function anotarBaja(id, baja) { const p = miPersona(id); s('fichero/' + id, { ...p, bajas: [...(p.bajas || []), baja].slice(-20), estudios: {} }); notificar(); }
export async function borrarPersona(id) { miPersona(id); del('fichero/' + id); notificar(); }
export async function asignarPersona(eid, V, pid, anterior = null) {
  if (anterior && anterior !== pid) { const a = miPersona(anterior); const e = { ...(a.estudios || {}) }; delete e[eid]; s('fichero/' + anterior, { ...a, estudios: e }); }
  if (pid) { const p = miPersona(pid); s('fichero/' + pid, { ...p, estudios: { ...(p.estudios || {}), [eid]: V } }); }
  notificar();
}
