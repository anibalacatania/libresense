import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import * as datos from 'datos';
import { ordenNatural, tamaniosSesiones, generarDiseno, generarDisenoFlash, generarDisenoFijo, generarDisenoNapFijo, generarDisenoConcurso, generarDisenoTriangular, generarDisenoDiferencia, TAM_DIF, LETRAS } from './diseno.js';
import { analizarTriangular, panelistasNecesarios, minimoCorrectas } from './triangular.js';
import { analizarDiferencia, INFO_DIF, P0_DIF, minimoCorrectasP, discriminadoresP, panelistasNecesariosP } from './diferencia.js';
import { GUSTO, HEDONICA, analizarCata } from './cata.js';
import { analizarJar, ETIQUETAS_JAR } from './jar.js';
import { desempenoPanel } from './desempeno.js';
import { desempenoEstudio, resumenPersona, TECNICAS_HISTORIAL } from './historial.js';
import { codigoCorrecto, normalizarCodigo, generarCodigo } from './acceso.js';
import { hojasSorting, coocurrencias, mdsSorting, palabrasSorting, palabrasEnMapa, grupos as gruposSorting } from './sorting.js';
import { FICHAS_OIV, NIVELES_FICHA, fichaDe, MEDALLAS_OIV, PREGUNTAS_PERFIL, PERFIL_POR_DEFECTO, parsearPreguntasPropias, TIPOS_PREGUNTA, nuevaPregunta, cambiarTipo, duplicarPregunta, esPregunta, tipoPregunta, paginasFormulario, OTRA, respondida } from './tecnicas.js';
import { resultadosConcurso } from './concurso.js';
import { intervalos, ventana, curvas, suavizar, nivelesTDS, resumen, comparar } from './temporal.js';
import { modoAgregar, cicloBalance, filasNuevosPanelistas } from './agregar.js';
import { analizarRanking, bloquesRanking } from './ranking.js';
const decSep = () => (getIdioma() === 'en' ? '.' : ',');   // separador decimal en pantalla (los CSV para Excel siguen con coma)
import { ESCALA_TI, parametros, PARAMETROS_TI, curvaMedia, anovaLSD, registrosTI, valorEn } from './ti.js';
import { TECNICAS, nombreTecnica, palabraLista, etiquetasRata, parsearDescriptores, bloquesDe, rangosDesdePosiciones, HOJAS, claveX, claveY } from './tecnicas.js';
import { analizar, afm } from './analisis.js';
import { LIMITE_GRATIS, LIMITE_ESCRITURAS } from './tamanio.js';
import { configGithub, guardarConfigGithub, probarGithub, subirAGithub } from './github.js';
import { tx, txSiHay, getIdioma, setIdioma, alCambiarIdioma, loc } from './i18n.js';

// ---- almacenamiento local seguro (copias para mostrar la app al instante)
// manual de uso (PDF), publicado junto con la app
const MANUAL = 'manual/LibreSense-manual.pdf';

const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const urlBase = () => location.origin + location.pathname;

// =====================================================================
// UI común
// =====================================================================
const Icon = ({ path, className = 'w-full h-full' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={path} />
  </svg>
);
const Wine = () => <Icon path="M8 2h8l-1 7a3 3 0 01-6 0L8 2zm4 10v8m-4 0h8" />;
const Check = () => <Icon path="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />;
const Lock = () => <Icon path="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />;

const Tarjeta = ({ children, ancho = 'max-w-md' }) => (
  <div className="min-h-[calc(100vh-2.5rem)] flex items-center justify-center p-4">
    <div className={`bg-white rounded-2xl shadow-2xl p-6 sm:p-8 ${ancho} w-full`}>{children}</div>
  </div>
);
const Cargando = ({ texto = tx('Cargando…') }) => (
  <Tarjeta><div className="text-center">
    <div className="w-14 h-14 mx-auto text-purple-600 mb-4 animate-pulse"><Wine/></div>
    <h2 className="text-xl font-bold text-gray-800">{texto}</h2>
  </div></Tarjeta>
);

function usePendientes() {
  const [n, setN] = useState(0);
  useEffect(() => datos.suscribirPendientes(setN), []);
  return n;
}
const EstadoNube = ({ pendientes, oscuro }) => (
  pendientes === 0
    ? <p className={`text-sm font-semibold ${oscuro ? 'text-emerald-300' : 'text-emerald-600'}`}>{tx('☁️ Todo guardado en la nube')}</p>
    : <p className={`text-sm font-semibold ${oscuro ? 'text-amber-300' : 'text-amber-600'}`}>⏳ {tx('{0} respuesta(s) subiéndose… (se guardan en el dispositivo y se suben solas)', pendientes)}</p>
);

// =====================================================================
// APP DEL PANELISTA
// =====================================================================
// =====================================================================
// Consentimiento informado: el texto lo escribe el organizador (con un modelo para completar); cada panelista
// lo lee y acepta antes de empezar. Se registra en progreso/{V}: _consentimiento (fecha) y _consVersion (qué texto).
// =====================================================================
const modeloConsentimiento = () => tx('Te invitamos a participar en una evaluación sensorial organizada por [institución o grupo].\n\n• Vas a probar muestras de [producto]. Si tenés alguna alergia, intolerancia o restricción alimentaria, avisá antes de empezar.\n• Tu participación es voluntaria: podés dejar de participar en cualquier momento, sin dar explicaciones y sin ninguna consecuencia.\n• Tus respuestas se registran con un número, sin tu nombre, y se usan solo con fines de [investigación / docencia / control de calidad]. Los resultados se informan en conjunto, sin identificar a nadie.\n• Si querés que borremos tus respuestas, podés pedirlo.\n\nResponsable: [nombre], [email o teléfono].');
const versionConsentimiento = c => { const t = `${(c && c.texto) || ''}|${(c && c.alergenos) || ''}`; let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const errorConsentimiento = c => (!c ? null : !String(c.texto || '').trim() ? tx('Escribí el texto del consentimiento informado o desactivalo.')
  : /\[[^\]]{2,}\]/.test(c.texto) ? tx('Completá los datos entre corchetes del consentimiento informado (por ejemplo, {0}).', c.texto.match(/\[[^\]]{2,}\]/)[0]) : null);
const limpiarConsentimiento = c => (c ? { texto: String(c.texto || '').trim().slice(0, 5000), alergenos: String(c.alergenos || '').trim().slice(0, 300) } : null);

function EditorConsentimiento({ valor, cambiar }) {
  const poner = v => { cambiar(v); if (v) LS.set('pf_consentimiento', v); };   // el último texto queda como modelo para el próximo estudio
  return (
    <div className={`rounded-lg ${valor ? 'p-3 bg-emerald-50 border border-emerald-200' : ''}`} data-editor-consentimiento>
      <label className="flex items-start gap-2 text-sm text-gray-700">
        <input type="checkbox" className="mt-1" checked={!!valor} onChange={e => poner(e.target.checked ? (LS.get('pf_consentimiento', null) || { texto: modeloConsentimiento(), alergenos: '' }) : null)} />
        <span><b>{tx('Pedir consentimiento informado')}</b> — {tx('antes de empezar, cada panelista lee el texto y acepta participar. Queda registrado quién aceptó y cuándo.')}</span>
      </label>
      {valor && <div className="mt-3 space-y-3">
        <Campo label={tx('Texto que lee el panelista')} ayuda={tx('Completá lo que está entre corchetes. El texto queda como modelo para tus próximos estudios.')}>
          <textarea className={inp + ' h-60 text-sm leading-relaxed'} value={valor.texto} onChange={e => poner({ ...valor, texto: e.target.value })} maxLength={5000} data-texto-consentimiento />
        </Campo>
        <Campo label={tx('Alérgenos o ingredientes a declarar (opcional)')} ayuda={tx('Se muestra destacado arriba del texto. Por ejemplo: contiene sulfitos; puede contener frutos secos.')}>
          <input className={inp} value={valor.alergenos || ''} onChange={e => poner({ ...valor, alergenos: e.target.value })} maxLength={300} data-alergenos />
        </Campo>
        <button type="button" onClick={() => poner({ ...valor, texto: modeloConsentimiento() })} className="text-xs text-purple-700 hover:underline">{tx('Volver al texto modelo')}</button>
      </div>}
    </div>);
}

// lo que ve el panelista (en la app de panelistas o en un cuestionario)
function ContenidoConsentimiento({ estudio, aceptar, rechazar }) {
  const [ok, setOk] = useState(false);
  const c = estudio.consentimiento;
  return (
    <div data-consentimiento>
      <h1 className="text-2xl font-bold text-gray-800">{tx('Consentimiento informado')}</h1>
      <p className="text-sm text-gray-500 mb-4">{estudio.nombre}</p>
      {c.alergenos && <p className="rounded-lg border-2 border-amber-300 bg-amber-50 p-3 mb-4 text-amber-900" data-aviso-alergenos><b>⚠ {tx('Alérgenos:')}</b> {c.alergenos}</p>}
      <div className="text-gray-800 whitespace-pre-line leading-relaxed max-h-[55vh] overflow-y-auto border rounded-lg p-4 bg-gray-50" data-texto-consentimiento-panelista>{c.texto}</div>
      <label className="flex items-start gap-3 mt-4 text-gray-800 cursor-pointer">
        <input type="checkbox" className="w-6 h-6 mt-0.5 shrink-0" checked={ok} onChange={e => setOk(e.target.checked)} data-acepto-casilla />
        <span>{tx('Leí la información y acepto participar.')}</span>
      </label>
      <button disabled={!ok} onClick={aceptar} className="w-full mt-4 bg-purple-600 hover:bg-purple-700 disabled:opacity-40 text-white font-bold py-4 rounded-xl text-lg" data-aceptar-consentimiento>{tx('Acepto, empezar')}</button>
      <button onClick={rechazar} className="w-full mt-2 text-gray-600 py-2 hover:underline" data-rechazar-consentimiento>{tx('No acepto')}</button>
    </div>);
}
function ConsentimientoRechazado({ releer, salir }) {
  return (
    <div className="text-center" data-consentimiento-rechazado>
      <p className="text-4xl mb-3">🙏</p>
      <h1 className="text-xl font-bold text-gray-800 mb-2">{tx('Gracias igual')}</h1>
      <p className="text-gray-600 mb-5">{tx('Sin tu consentimiento no participás de este estudio y no se registra ninguna respuesta.')}</p>
      <button onClick={releer} className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 rounded-xl mb-2">{tx('Volver a leer')}</button>
      {salir && <button onClick={salir} className="w-full text-gray-600 py-2 hover:underline">{tx('Salir')}</button>}
    </div>);
}

// registro en el estudio (pestaña Progreso o Respuestas): cuántos aceptaron y CSV
function RegistroConsentimientos({ eid, est }) {
  const [prog, setProg] = useState(null);
  useEffect(() => datos.observarProgresoEstudio(eid, setProg), [eid]);
  if (!prog) return null;
  const ver = versionConsentimiento(est.consentimiento);
  const filas = Object.entries(prog).filter(([, p]) => p && p._consentimiento)
    .map(([v, p]) => ({ Panelista: v, Nombre: p._nombre || '', Fecha: p._consentimiento, Version: p._consVersion || '', TextoActual: p._consVersion === ver ? 'si' : 'no' }))
    .sort((a, b) => a.Fecha.localeCompare(b.Fecha));
  const viejos = filas.filter(f => f.TextoActual === 'no').length;
  const archivo = `consentimientos_${normNombre(est.nombre).replace(/[^a-z0-9]+/g, '_').slice(0, 40) || eid}.csv`;
  return (
    <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2 mb-4 text-sm no-print" data-registro-consentimientos>
      <div className="flex flex-wrap items-center gap-3">
        <span>🖊 <b>{tx('Consentimiento informado:')}</b> {filas.length === 1 ? tx('1 persona aceptó') : tx('{0} personas aceptaron', filas.length)}
          {viejos > 0 && <span className="text-amber-700"> {tx('({0} con una versión anterior del texto)', viejos)}</span>}</span>
        {filas.length > 0 && <button onClick={() => descargar(archivo, aCSV(filas, ['Panelista', 'Nombre', 'Fecha', 'Version', 'TextoActual'], ';', true))} className="text-purple-700 font-semibold hover:underline" data-csv-consentimientos>{tx('Descargar el registro (CSV)')}</button>}
        <details className="w-full"><summary className="cursor-pointer text-xs text-gray-600">{tx('Ver el texto')}</summary>
          {est.consentimiento.alergenos && <p className="mt-2 text-xs"><b>{tx('Alérgenos:')}</b> {est.consentimiento.alergenos}</p>}
          <p className="mt-2 text-xs text-gray-700 whitespace-pre-line">{est.consentimiento.texto}</p></details>
      </div>
    </div>);
}

function PanelApp() {
  const [estudios, setEstudios] = useState(LS.get('pf_estudios', null));
  const [error, setError] = useState(null);
  const [eid, setEid] = useState(null);
  const [diseno, setDiseno] = useState(null);
  const [vista, setVista] = useState('estudios');
  const [valuador, setValuador] = useState('');
  const [progreso, setProgreso] = useState(null);
  const [progPend, setProgPend] = useState(false);
  const [sesion, setSesion] = useState(null);
  const [filas, setFilas] = useState([]);
  const [idx, setIdx] = useState(0);
  const [valores, setValores] = useState({});
  const [buffer, setBuffer] = useState({});
  const [hechasLocal, setHechasLocal] = useState({});
  const [cerrado, setCerrado] = useState(false);
  const [faltan, setFaltan] = useState([]);
  const [nombre, setNombre] = useState('');            // modo didáctico: nombre del panelista (en vez de número)
  const [aviso, setAviso] = useState('');              // p. ej., el organizador borró sus respuestas
  const [perfilLocal, setPerfilLocal] = useState(false); // ya respondió el cuestionario del consumidor (en este dispositivo)
  const [sesionTrasPerfil, setSesionTrasPerfil] = useState(null);
  const [, setConsTick] = useState(0);             // aceptó el consentimiento en este dispositivo
  const [consRechazado, setConsRechazado] = useState(false);
  const reinVisto = useRef(undefined);
  const pendN = usePendientes();
  const pendientes = Math.max(pendN, progPend ? 1 : 0);

  const estudio = (estudios || []).find(e => e.id === eid) || null;
  const atributos = estudio ? estudio.atributos : [];
  const unicoEstudio = estudios && estudios.length === 1;
  const esRata = estudio && estudio.tecnica === 'rata';
  const esCata = estudio && estudio.tecnica === 'cata';
  const esJar = !!(estudio && estudio.tecnica === 'jar');
  const conGusto = esCata && !(estudio.cata && estudio.cata.gusto === false);
  const conIdeal = esCata && !!(estudio.cata && estudio.cata.ideal);
  const [idealLocal, setIdealLocal] = useState(false);
  const idealHecho = idealLocal || !!(progreso && progreso._ideal && progreso._ideal.length);
  const claves = conGusto || esJar ? [GUSTO, ...atributos] : atributos;
  const bloques = useMemo(() => (estudio ? bloquesDe(estudio, `${eid}|${valuador}`) : []), [estudio, eid, valuador]);
  // código de acceso: si el estudio lo pide, se ingresa una vez y queda recordado en el dispositivo
  const [, setAccesoTick] = useState(0);
  const codGuardado = estudio && estudio.accesoHash ? LS.get('pf_acc_' + eid, '') : '';
  const accesoOk = !estudio || !estudio.accesoHash || (!!codGuardado && codigoCorrecto(estudio, codGuardado));
  if (estudio) datos.fijarCodigo(eid, estudio.accesoHash && accesoOk ? codGuardado : null);

  const esConcurso = !!(estudio && estudio.tecnica === 'concurso');
  const esTempo = !!(estudio && esTemporal(estudio.tecnica));
  const esTriangular = !!(estudio && estudio.tecnica === 'triangular');
  const esDif = !!(estudio && esDiferencia(estudio.tecnica));
  const esJuego = esTriangular || esDif;   // cada "muestra" de la sesión es un juego de varias copas
  const conNombre = !!(estudio && (estudio.ordenFijo || esConcurso || estudio.conNombre));   // opción didáctica y concursos: el panelista (jurado) pone su nombre
  const claveNombre = estudio ? `pf_nom_${eid}_${estudio.reinicio || 0}` : '';
  const quien = nombre || (esConcurso ? tx('Jurado {0}', String(valuador).replace(/^V/, '')) : tx('Panelista {0}', valuador));
  const entrarComo = (v, n = '') => { setValuador(v); setNombre(n); setHechasLocal({}); setIdealLocal(false); setPerfilLocal(false); setVista('sesiones'); };
  const cuest = estudio && estudio.cuestionario && (estudio.cuestionario.preguntas || []).length ? estudio.cuestionario : null;
  const perfilHecho = perfilLocal || !!(progreso && progreso._perfil);

  const [linkCerrado, setLinkCerrado] = useState(false);   // el link (?e=…) es de un estudio cerrado o borrado
  const elegirEstudio = (e) => {
    setEid(e.id); setVista('inicio'); setValuador(''); setNombre('');
    setDiseno(LS.get('pf_dis_' + e.id, null));
    datos.disenoPublico(e.id).then(d => { setDiseno(d); LS.set('pf_dis_' + e.id, d); }).catch(() => {});
  };

  const cargar = async () => {
    setError(null);
    try {
      await datos.iniciar();
      const lista = await datos.estudiosActivos();
      setEstudios(lista); LS.set('pf_estudios', lista);
      return lista;
    } catch (e) {
      if (!estudios) setError(tx('No se pudo conectar. Revisá la conexión a internet y reintentá.'));
      return null;
    }
  };

  useEffect(() => {
    (async () => {
      const lista = (await cargar()) || estudios || [];
      const pedido = new URLSearchParams(location.search).get('e');
      const elegido = lista.find(x => x.id === pedido) || (lista.length === 1 ? lista[0] : null);
      if (elegido) elegirEstudio(elegido);
      if (pedido && !lista.some(x => x.id === pedido)) setLinkCerrado(true);
    })();
  }, []);

  // progreso del panelista en vivo (de la nube, con lo guardado en el dispositivo)
  useEffect(() => {
    if (!eid || !valuador) return;
    setProgreso(null);
    return datos.observarProgreso(eid, valuador, (p, pend) => { if (p) setProgreso(p); setProgPend(pend); });
  }, [eid, valuador]);

  // el organizador puede borrar las respuestas de este panelista con el estudio en marcha: llega una marca "_reinicio"
  // en su progreso; el dispositivo olvida lo que tenía de esa sesión (o de todas) y vuelve a la lista de sesiones
  useEffect(() => { reinVisto.current = undefined; setAviso(''); }, [eid, valuador]);
  useEffect(() => {
    if (!progreso) return;
    const r = progreso._reinicio || 0;
    if (reinVisto.current === undefined) { reinVisto.current = r; return; }
    if (r === reinVisto.current) return;
    reinVisto.current = r;
    const sR = progreso._reinicioSesion || '';
    setHechasLocal(prev => (sR ? { ...prev, [sR]: [] } : {}));
    if (!progreso._ideal) setIdealLocal(false);
    if (!progreso._perfil) setPerfilLocal(false);
    setBuffer({});
    if (!['estudios', 'inicio', 'sesiones'].includes(vista) && (!sR || (sesion && sesion.Sesion === sR))) { setVista('sesiones'); window.scrollTo(0, 0); }
    setAviso(sR ? tx('Se borraron tus respuestas de la sesión {0}: podés hacerla de nuevo desde el principio.', sR.replace(/^S/, ''))
      : tx('Se borraron tus respuestas: podés empezar de nuevo desde el principio.'));
  }, [progreso]);

  const respondidas = (s) => {
    const set = new Set(((progreso && progreso[s]) || []).map(Number));
    (hechasLocal[s] || []).forEach(o => set.add(o));
    return set;
  };

  const misSesiones = useMemo(() => {
    if (!diseno || !valuador) return [];
    const por = {};
    diseno.filter(r => r.Valuador === valuador).forEach(r => { (por[r.Sesion] = por[r.Sesion] || []).push(r); });
    const ses = Object.keys(por).sort(ordenNatural).map(s => ({ Sesion: s, filas: por[s].sort((a, b) => a.Orden - b.Orden) }));
    // prueba triangular: cada "muestra" de la sesión es una tríada (3 copas seguidas en el diseño)
    if (estudio && (estudio.tecnica === 'triangular' || esDiferencia(estudio.tecnica))) ses.forEach(x => {
      const tri = [], tam = estudio.tecnica === 'triangular' ? 3 : TAM_DIF[estudio.tecnica];
      x.filas.forEach(f => { const t = Math.ceil(f.Orden / tam); (tri[t - 1] = tri[t - 1] || { Orden: t, CodigoProducto: '', copas: [] }).copas.push(f.CodigoProducto); });
      x.filas = tri.filter(Boolean);
    });
    return ses;
  }, [diseno, valuador, estudio && estudio.tecnica]);

  const ceros = () => { const o = {}; if (!esJuego) claves.forEach(a => o[a] = esConcurso ? -1 : 0); return o; };
  // concurso: copia en el dispositivo de las fichas enviadas en cada serie (el jurado no puede leer las respuestas de la nube),
  // para mostrarle sus puntajes y dejarlo volver a cualquier muestra y corregirla
  const claveFichas = s => `pf_con_${eid}_${(estudio && estudio.reinicio) || 0}.${(progreso && progreso._reinicio) || 0}_${valuador}_${s}`;

  // opción "Sesiones en orden": una sesión se habilita cuando están completas todas las anteriores
  // (si ya la había empezado antes de que se activara la opción, la puede terminar)
  const sesionPendienteAntes = s => {
    if (!estudio || !estudio.sesionesEnOrden) return null;
    const i = misSesiones.findIndex(x => x.Sesion === s.Sesion);
    if (i <= 0 || respondidas(s.Sesion).size > 0) return null;
    return misSesiones.slice(0, i).find(x => respondidas(x.Sesion).size < x.filas.length) || null;
  };
  const abrirSesion = (s, saltarPerfil = false) => {
    setAviso('');
    if (sesionPendienteAntes(s)) return;
    if (cuest && cuest.momento === 'inicio' && !perfilHecho && !saltarPerfil) { setSesionTrasPerfil(s); setVista('cuestionario'); window.scrollTo(0, 0); return; }
    const hechas = respondidas(s.Sesion);
    const primera = s.filas.findIndex(f => !hechas.has(f.Orden));
    const guardadas = esConcurso ? LS.get(claveFichas(s.Sesion), {}) || {} : {};
    setSesion(s); setFilas(s.filas); setBuffer(guardadas);
    const i0 = primera === -1 ? 0 : primera;
    setIdx(i0);
    setValores(guardadas[s.filas[i0].Orden] ? { ...guardadas[s.filas[i0].Orden] } : ceros());
    setVista('evaluacion'); window.scrollTo(0, 0);
  };

  const enviarMuestra = () => {
    const f = filas[idx];
    if (esTempo) {   // TDS / TCATA: se guarda el registro del cronómetro tal cual
      const reg = valores._reg;
      if (!reg) { setFaltan(['_reg']); return; }
      if (estudio.tecnica === 'tds' && !reg.t.length) { setFaltan(['_vacio']); return; }
      setFaltan([]);
      datos.guardarRespuesta(eid, { Sesion: sesion.Sesion, Valuador: valuador, Orden: f.Orden, CodigoProducto: f.CodigoProducto, valores: reg })
        .catch(e => { if (e && e.code === 'permission-denied') setCerrado(true); });
      const nb = { ...buffer, [f.Orden]: { ...valores } }; setBuffer(nb);
      const hechas = new Set([...(hechasLocal[sesion.Sesion] || []), f.Orden]);
      setHechasLocal(prev => ({ ...prev, [sesion.Sesion]: [...hechas] }));
      const todas = respondidas(sesion.Sesion); hechas.forEach(o => todas.add(o));
      let sig = filas.findIndex((x, i) => i > idx && !todas.has(x.Orden));
      if (sig === -1) sig = filas.findIndex(x => !todas.has(x.Orden));
      if (sig === -1) { setVista('finSesion'); window.scrollTo(0, 0); return; }
      setIdx(sig); setValores(nb[filas[sig].Orden] || {}); window.scrollTo(0, 0); return;
    }
    if (esJuego) {
      if (esDif ? faltaDif(estudio.tecnica, valores) : !valores.elegida) { setFaltan(['elegida']); return; }
      setFaltan([]);
      const t = estudio.tecnica;
      const vals = t === 'tetrada' ? { grupo: [...valores.grupo].sort() } : t === 'igualdif' ? { respuesta: valores.respuesta } : { elegida: valores.elegida, posicion: f.copas.indexOf(valores.elegida) + 1 };
      const codigoResp = t === 'tetrada' ? vals.grupo[0] : t === 'igualdif' ? f.copas[0] : valores.elegida;
      if (String(valores.comentario || '').trim()) vals.comentario = String(valores.comentario).trim().slice(0, 300);
      datos.guardarRespuesta(eid, { Sesion: sesion.Sesion, Valuador: valuador, Orden: f.Orden, CodigoProducto: codigoResp, valores: vals })
        .catch(e => { if (e && e.code === 'permission-denied') setCerrado(true); });
      const nb = { ...buffer, [f.Orden]: { ...valores } }; setBuffer(nb);
      const hechas = new Set([...(hechasLocal[sesion.Sesion] || []), f.Orden]);
      setHechasLocal(prev => ({ ...prev, [sesion.Sesion]: [...hechas] }));
      const todas = respondidas(sesion.Sesion); hechas.forEach(o => todas.add(o));
      let sig = filas.findIndex((x, i) => i > idx && !todas.has(x.Orden));
      if (sig === -1) sig = filas.findIndex(x => !todas.has(x.Orden));
      if (sig === -1) { setVista('finSesion'); window.scrollTo(0, 0); return; }
      setIdx(sig); setValores(nb[filas[sig].Orden] || {}); window.scrollTo(0, 0); return;
    }
    if (esRata) {
      const sinNivel = atributos.filter(a => valores[a] === -1);
      if (sinNivel.length) {
        setFaltan(sinNivel);
        const el = document.getElementById('attr-' + sinNivel[0]); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
    }
    if (esConcurso && Number(valores._elim) !== 1) {
      const sin = atributos.filter(a => !(valores[a] >= 0));
      if (sin.length) {
        setFaltan(sin);
        const el = document.getElementById('attr-' + sin[0]); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
    }
    if (esJar) {
      const sin = [...(valores[GUSTO] >= 1 ? [] : [GUSTO]), ...atributos.filter(a => !(Number(valores[a]) >= 1))];
      if (sin.length) {
        setFaltan(sin);
        const el = document.getElementById(sin[0] === GUSTO ? 'gusto' : 'attr-' + sin[0]); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
    }
    if (conGusto && !(valores[GUSTO] >= 1)) {
      setFaltan([GUSTO]);
      const el = document.getElementById('gusto'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setFaltan([]);
    const vals = {}; claves.forEach(a => { vals[a] = Number(valores[a] ?? 0); });
    if (esConcurso) { vals._elim = Number(valores._elim) === 1 ? 1 : 0; vals._obs = String(valores._obs || '').trim().slice(0, 500); }
    datos.guardarRespuesta(eid, { Sesion: sesion.Sesion, Valuador: valuador, Orden: f.Orden, CodigoProducto: f.CodigoProducto, valores: vals })
      .catch(e => { if (e && e.code === 'permission-denied') setCerrado(true); });
    const nb = { ...buffer, [f.Orden]: { ...valores } };
    setBuffer(nb);
    if (esConcurso) LS.set(claveFichas(sesion.Sesion), nb);
    const hechas = new Set([...(hechasLocal[sesion.Sesion] || []), f.Orden]);
    setHechasLocal(prev => ({ ...prev, [sesion.Sesion]: [...hechas] }));
    const todas = respondidas(sesion.Sesion); hechas.forEach(o => todas.add(o));
    let sig = filas.findIndex((x, i) => i > idx && !todas.has(x.Orden));
    if (sig === -1) sig = filas.findIndex(x => !todas.has(x.Orden));
    if (sig === -1) {
      if (conIdeal && !idealHecho) { setValores(Object.fromEntries(atributos.map(a => [a, 0]))); setVista('ideal'); }
      else setVista('finSesion');
      window.scrollTo(0, 0); return;
    }
    setIdx(sig); setValores(nb[filas[sig].Orden] || ceros()); window.scrollTo(0, 0);
  };
  const cambiar = (a, v) => { setValores(prev => ({ ...prev, [a]: v })); if (v !== -1) setFaltan(x => x.filter(y => y !== a)); };

  // concurso: ir a cualquier muestra de la serie (guarda lo que se estaba marcando en la actual, sin enviarlo)
  const irAMuestra = i => {
    if (i === idx) return;
    const nb = { ...buffer, [filas[idx].Orden]: { ...valores } };
    setBuffer(nb); setFaltan([]);
    setIdx(i); setValores(nb[filas[i].Orden] ? { ...nb[filas[i].Orden] } : ceros());
    window.scrollTo(0, 0);
  };
  const volver = () => {
    if (idx === 0) return;
    setBuffer(b => ({ ...b, [filas[idx].Orden]: { ...valores } }));
    const p = idx - 1;
    setFaltan([]); setIdx(p); setValores(buffer[filas[p].Orden] || ceros()); window.scrollTo(0, 0);
  };

  const AvisoCerrado = () => cerrado
    ? <p className="text-sm bg-red-50 text-red-700 p-3 rounded-lg mb-3">{tx('Este estudio fue cerrado por el administrador: las respuestas nuevas no se pueden guardar.')}</p>
    : null;

  // ------------------------------------------------------------- vistas
  if (!estudios && !error) return <Cargando/>;
  if (error && !estudios) {
    return <Tarjeta><div className="text-center">
      <p className="text-red-600 mb-4">{error}</p>
      <button onClick={cargar} className="bg-purple-600 text-white font-semibold py-3 px-6 rounded-lg">{tx('Reintentar')}</button>
    </div></Tarjeta>;
  }

  if (vista === 'estudios' || !estudio) {
    return (
      <Tarjeta>
        <div className="text-center mb-6">
          <div className="w-14 h-14 mx-auto text-purple-600 mb-3"><Wine/></div>
          <h1 className="text-3xl font-bold text-gray-800 mb-1">LibreSense</h1>
          <p className="text-sm text-purple-600 font-semibold -mt-1 mb-1">{tx('Análisis sensorial')}</p>
          <p className="text-gray-600">{tx('Elegí el estudio')}</p>
        </div>
        {linkCerrado && <p className="text-sm bg-amber-50 text-amber-800 p-3 rounded-lg mb-4 text-center" data-link-cerrado>{tx('El estudio o cuestionario de este link ya no acepta respuestas (está cerrado o fue borrado).')}</p>}
        {!estudios.length
          ? <p className="text-center text-gray-500">{tx('No hay estudios activos en este momento.')}</p>
          : <div className="space-y-2">{estudios.map(e => (
              <button key={e.id} onClick={() => elegirEstudio(e)}
                className="w-full text-left bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white rounded-xl p-4">
                <p className="font-bold text-lg">{e.nombre}</p>
                <p className="text-sm text-purple-100">{txSiHay((TECNICAS[e.tecnica] || TECNICAS.descriptiva).corto)}{e.tecnica === 'formulario' ? '' : tx(' · {0} sesiones · {1} panelistas', e.sesiones.length, e.panelistas.length)}{e.accesoHash ? tx(' · 🔒 con código') : ''}</p>
              </button>))}
            </div>}
        <p className="text-center mt-5"><a href={MANUAL} target="_blank" rel="noopener" className="text-xs text-gray-400 hover:text-purple-600 hover:underline">{tx('Manual de uso (PDF, en español)')}</a></p>
      </Tarjeta>
    );
  }

  if (estudio.accesoHash && !accesoOk) {
    return <PantallaCodigo estudio={estudio} volver={unicoEstudio ? null : () => setVista('estudios')}
      ok={c => { LS.set('pf_acc_' + eid, normalizarCodigo(c)); datos.fijarCodigo(eid, c); setAccesoTick(t => t + 1); }} />;
  }  if (estudio.tecnica === 'formulario') return <ResponderFormulario key={eid} estudio={estudio} eid={eid} volver={unicoEstudio ? null : () => setVista('estudios')} />;


  if (vista === 'inicio' && conNombre) {
    return <PantallaNombre estudio={estudio} eid={eid} guardado={LS.get(claveNombre, null)} pendientes={pendientes}
      otroEstudio={unicoEstudio ? null : () => setVista('estudios')}
      listo={(v, n) => { LS.set(claveNombre, { v, nombre: n }); entrarComo(v, n); }}
      olvidar={() => LS.set(claveNombre, null)} />;
  }

  if (vista === 'inicio') {
    return (
      <Tarjeta>
        <div className="text-center mb-6">
          <div className="w-14 h-14 mx-auto text-purple-600 mb-3"><Wine/></div>
          <h1 className="text-3xl font-bold text-gray-800 mb-1">{estudio.nombre}</h1>
          <p className="text-gray-600">{tx('Seleccioná tu número de panelista')}</p>
          <p className="text-xs text-gray-400 mt-1">{nombreTecnica(estudio.tecnica)} • {estudio.sesiones.length} {estudio.sesiones.length === 1 ? tx('sesión') : tx('sesiones')}{['flash', 'napping', 'sorting'].includes(estudio.tecnica) ? '' : ` • ${atributos.length} ${palabraLista(estudio.tecnica)}`}</p>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-96 overflow-y-auto">
          {estudio.panelistas.map(v => (
            <button key={v} onClick={() => entrarComo(v)}
              className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold py-3 rounded-lg">{v}</button>
          ))}
        </div>
        {!unicoEstudio && <p className="text-center mt-5"><button onClick={() => setVista('estudios')} className="text-sm text-purple-700 hover:underline">{tx('← Otro estudio')}</button></p>}
        <div className="mt-4 text-center"><EstadoNube pendientes={pendientes} /></div>
      </Tarjeta>
    );
  }

  // consentimiento informado: una vez por panelista (y de nuevo si el organizador cambia el texto)
  if (vista === 'sesiones' && estudio.consentimiento && valuador && progreso) {
    const ver = versionConsentimiento(estudio.consentimiento), clave = `pf_cons_${eid}_${valuador}_${ver}`;
    const salirCons = () => { setConsRechazado(false); if (conNombre) LS.set(claveNombre, null); setVista('inicio'); setValuador(''); setNombre(''); };
    if (consRechazado) return <Tarjeta ancho="max-w-xl"><ConsentimientoRechazado releer={() => setConsRechazado(false)} salir={salirCons} /></Tarjeta>;
    if (!(progreso._consentimiento && progreso._consVersion === ver) && !LS.get(clave, false))
      return <Tarjeta ancho="max-w-xl"><ContenidoConsentimiento estudio={estudio} rechazar={() => setConsRechazado(true)}
        aceptar={() => { LS.set(clave, true); setConsTick(t => t + 1); datos.registrarConsentimiento(eid, valuador, ver).catch(() => {}); window.scrollTo(0, 0); }} /></Tarjeta>;
  }
  if (vista === 'sesiones') {
    const listo = diseno && progreso;
    return (
      <Tarjeta ancho="max-w-xl">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">{quien}</h1>
            <p className="text-gray-600 text-sm">{estudio.nombre} {tx('· elegí la sesión que vas a evaluar')}</p>
          </div>
          <button onClick={() => { if (conNombre) LS.set(claveNombre, null); setVista('inicio'); setValuador(''); setNombre(''); }}
            className="text-sm text-purple-700 hover:underline">{conNombre ? tx('No soy {0}', nombre) : tx('Cambiar')}</button>
        </div>
        {aviso && <p className="mb-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-sm p-3" data-aviso>🔄 {aviso}</p>}
        <AvisoCerrado/>
        {!listo
          ? <p className="text-gray-500 text-center py-8 animate-pulse">{tx('Cargando tus sesiones…')}</p>
          : <div className="space-y-3">
              {misSesiones.map(s => {
                const n = s.filas.length, h = respondidas(s.Sesion).size;
                const completa = h >= n, enCurso = h > 0 && !completa;
                const antes = !completa && !enCurso ? sesionPendienteAntes(s) : null;
                return (
                  <button key={s.Sesion} disabled={(completa && !esConcurso) || !!antes} onClick={() => abrirSesion(s)} data-sesion={s.Sesion}
                    className={`w-full text-left rounded-xl p-4 border-2 flex items-center justify-between transition-all ${
                      antes ? 'bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed'
                      : completa ? `bg-gray-100 border-gray-200 text-gray-400 ${esConcurso ? 'hover:border-emerald-400' : 'cursor-not-allowed'}`
                      : enCurso ? 'bg-amber-50 border-amber-300 hover:border-amber-500'
                      : 'bg-white border-purple-200 hover:border-purple-500 hover:shadow'}`}>
                    <div>
                      <p className={`font-bold text-lg ${completa ? '' : 'text-gray-800'}`}>{tx('Sesión')} {s.Sesion.replace(/^S/, '')}</p>
                      <p className="text-sm">{n} {esTriangular ? (n === 1 ? tx('tríada') : tx('tríadas')) : esDif ? txSiHay(n === 1 ? INFO_DIF[estudio.tecnica].juego : INFO_DIF[estudio.tecnica].juegos) : tx('muestras')}</p>
                    </div>
                    <div className="text-right">
                      {antes ? <span className="text-sm font-semibold text-gray-500">{tx('🔒 Primero terminá la')} {esConcurso ? tx('serie') : tx('sesión')} {antes.Sesion.replace(/^S/, '')}</span>
                        : completa ? <span className="flex items-center gap-1 font-semibold text-emerald-600"><span className="w-6 h-6 inline-block"><Check/></span> {tx('Completada')}{esConcurso && <span className="text-xs font-normal text-gray-500 ml-1">{tx('· revisar')}</span>}</span>
                        : enCurso ? <span className="font-semibold text-amber-600">{tx('En curso')} {h}/{n}</span>
                        : <span className="font-semibold text-purple-600">{tx('Comenzar →')}</span>}
                    </div>
                  </button>
                );
              })}
              {!misSesiones.length && <p className="text-gray-500 text-center">{tx('No tenés sesiones asignadas.')}</p>}
              {conIdeal && !idealHecho && misSesiones.length > 0 && misSesiones.every(s => respondidas(s.Sesion).size >= s.filas.length) && (
                <button onClick={() => { const s = misSesiones[misSesiones.length - 1]; setSesion(s); setFilas(s.filas); setValores(Object.fromEntries(atributos.map(a => [a, 0]))); setVista('ideal'); }}
                  className="w-full text-left rounded-xl p-4 border-2 bg-sky-50 border-sky-300 hover:border-sky-500">
                  <p className="font-bold text-lg text-gray-800">{tx('Falta una pregunta: tu producto ideal')}</p>
                  <p className="text-sm text-sky-700">{tx('Tocá para responderla →')}</p>
                </button>)}
            </div>}
        <div className="mt-5 text-center"><EstadoNube pendientes={pendientes} /></div>
      </Tarjeta>
    );
  }

  if (vista === 'cuestionario' && cuest) {
    return <CuestionarioConsumidor cuest={cuest} eid={eid} valuador={valuador} quien={nombre}
      listo={() => { setPerfilLocal(true); if (sesionTrasPerfil) abrirSesion(sesionTrasPerfil, true); else setVista('sesiones'); }} />;
  }

  if (vista === 'finSesion' && cuest && cuest.momento === 'fin' && !perfilHecho) {
    return <CuestionarioConsumidor cuest={cuest} eid={eid} valuador={valuador} quien={nombre} alFinal
      listo={() => { setPerfilLocal(true); window.scrollTo(0, 0); }} />;
  }

  if (vista === 'finSesion') {
    return (
      <Tarjeta>
        <div className="text-center">
          <div className="w-20 h-20 mx-auto text-green-600 mb-4"><Check/></div>
          <h1 className="text-2xl font-bold text-gray-800 mb-2">{tx('¡Sesión')} {sesion.Sesion.replace(/^S/, '')} {tx('completada!')}</h1>
          <p className="text-gray-600 mb-4">{tx('Gracias,')} <strong>{nombre || valuador}</strong>.</p>
          <AvisoCerrado/>
          <div className="mb-6 p-3 rounded-lg bg-gray-50 border"><EstadoNube pendientes={pendientes} /></div>
          <button onClick={() => setVista('sesiones')}
            className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold py-3 rounded-lg mb-3">{tx('Ver mis sesiones')}</button>
          <button onClick={() => { setVista('inicio'); setValuador(''); }}
            className="w-full bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold py-3 rounded-lg">{tx('Salir')}</button>
        </div>
      </Tarjeta>
    );
  }

  // CATA: el vino ideal, una sola vez por consumidor, al terminar sus muestras
  if (vista === 'ideal') {
    const guardarIdeal = () => {
      const vals = {}; atributos.forEach(a => { vals[a] = Number(valores[a] ?? 0); });
      datos.guardarIdeal(eid, { Sesion: sesion.Sesion, Valuador: valuador, valores: vals })
        .catch(e => { if (e && e.code === 'permission-denied') setCerrado(true); });
      setIdealLocal(true); setVista('finSesion'); window.scrollTo(0, 0);
    };
    return (
      <div className="min-h-screen py-6 px-4">
        <div className="max-w-4xl mx-auto">
          <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-5 mb-5 border border-white/20">
            <h2 className="text-2xl font-bold text-white">{tx('Tu producto ideal')}</h2>
            <p className="text-purple-100 mt-1">{tx('Última pregunta,')} {nombre || valuador}{tx(': imaginá el producto de este tipo que más te gustaría probar. Marcá todos los términos que lo describirían.')}</p>
            <div className="mt-1"><EstadoNube pendientes={pendientes} oscuro /></div>
          </div>
          <AvisoCerrado/>
          <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-5 mb-5 border border-white/20">
            <EvaluacionCata bloques={bloques} valores={valores} cambiar={cambiar} gusto={false} faltan={[]} ideal />
          </div>
          <button onClick={guardarIdeal}
            className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-bold py-4 rounded-xl shadow-2xl text-lg">{tx('Guardar y terminar ✓')}</button>
        </div>
      </div>
    );
  }

  // evaluación
  if (estudio.tecnica === 'napping') {
    return <SesionNapping eid={eid} estudio={estudio} valuador={valuador} rein={(progreso && progreso._reinicio) || 0} quien={quien} sesion={sesion} muestras={filas}
      pendientes={pendientes} cerrado={cerrado} setCerrado={setCerrado} salir={() => setVista('sesiones')}
      alTerminar={ordenes => {
        setHechasLocal(prev => ({ ...prev, [sesion.Sesion]: [...new Set([...(prev[sesion.Sesion] || []), ...ordenes])] }));
        setVista('finSesion'); window.scrollTo(0, 0);
      }} />;
  }
  if (estudio.tecnica === 'ranking') {
    return <SesionRanking eid={eid} estudio={estudio} valuador={valuador} rein={(progreso && progreso._reinicio) || 0} quien={quien} sesion={sesion} muestras={filas}
      pendientes={pendientes} cerrado={cerrado} setCerrado={setCerrado} salir={() => setVista('sesiones')}
      alTerminar={ordenes => {
        setHechasLocal(prev => ({ ...prev, [sesion.Sesion]: [...new Set([...(prev[sesion.Sesion] || []), ...ordenes])] }));
        setVista('finSesion'); window.scrollTo(0, 0);
      }} />;
  }
  if (estudio.tecnica === 'sorting') {
    return <SesionSorting eid={eid} estudio={estudio} valuador={valuador} rein={(progreso && progreso._reinicio) || 0} quien={quien} sesion={sesion} muestras={filas}
      pendientes={pendientes} cerrado={cerrado} setCerrado={setCerrado} salir={() => setVista('sesiones')}
      alTerminar={ordenes => {
        setHechasLocal(prev => ({ ...prev, [sesion.Sesion]: [...new Set([...(prev[sesion.Sesion] || []), ...ordenes])] }));
        setVista('finSesion'); window.scrollTo(0, 0);
      }} />;
  }
  if (estudio.tecnica === 'flash') {
    return <SesionFlash eid={eid} estudio={estudio} valuador={valuador} rein={(progreso && progreso._reinicio) || 0} quien={quien} sesion={sesion} muestras={filas}
      previos={progreso && progreso._atributos} pendientes={pendientes} cerrado={cerrado} setCerrado={setCerrado}
      salir={() => setVista('sesiones')}
      alTerminar={ordenes => {
        setHechasLocal(prev => ({ ...prev, [sesion.Sesion]: [...new Set([...(prev[sesion.Sesion] || []), ...ordenes])] }));
        setVista('finSesion'); window.scrollTo(0, 0);
      }} />;
  }
  const f = filas[idx] || {};
  const hechasSesion = respondidas(sesion.Sesion);
  return (
    <div className="min-h-screen py-6 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-5 mb-5 border border-white/20">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-xl font-bold text-white">{quien} · {tx('Sesión')} {sesion.Sesion.replace(/^S/, '')}</h2>
              <p className="text-purple-200">{esTriangular ? tx('Tríada') : esDif ? tx('Prueba') : tx('Muestra')} {tx('{0} de {1}', idx + 1, filas.length)}</p>
              <div className="mt-1"><EstadoNube pendientes={pendientes} oscuro /></div>
            </div>
            <button onClick={() => setVista('sesiones')} className="text-sm text-purple-200 hover:text-white underline">{tx('Salir de la sesión')}</button>
          </div>
          <AvisoCerrado/>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-gradient-to-br from-yellow-400 to-orange-500 rounded-lg p-4 shadow-lg">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-gray-800 font-semibold text-sm mb-1">{estudio.ordenFijo ? tx('Muestra') : esConcurso ? tx('Muestra Nº') : esJuego ? (esDif ? tx('Muestras, de izquierda a derecha') : tx('Muestras de esta tríada')) : tx('Código de muestra')}</p>
                  <p className="text-gray-900 text-4xl font-bold">{esJuego ? f.copas.map(c => (c === 'REF' ? 'R' : c)).join(' · ') : (getIdioma() === 'en' ? String(f.CodigoProducto).replace(/^Muestra (\d+)$/, 'Sample $1') : f.CodigoProducto)}</p>
                </div>
                {esConcurso && (() => {
                  const fic = fichaDe(estudio);
                  const tot = v => (Number(v._elim) === 1 ? 'E' : fic.filas.reduce((a, c) => a + (v[c.k] >= 0 ? Number(v[c.k]) : 0), 0));
                  const ahora = tot(valores);
                  const env = hechasSesion.has(f.Orden) ? (LS.get(claveFichas(sesion.Sesion), {}) || {})[f.Orden] : null;
                  const antes = env ? tot(env) : null;
                  return (
                    <div className="text-right" data-puntaje-muestra>
                      <p className="text-gray-800 font-semibold text-sm mb-1">{tx('Puntaje')}</p>
                      <p className="text-gray-900 text-4xl font-black leading-none">{ahora === 'E' ? <span className="text-2xl">{tx('Eliminado')}</span> : <>{ahora}<span className="text-base font-semibold text-gray-700"> / 100</span></>}</p>
                      {antes != null && antes !== ahora && <p className="text-xs text-gray-800 mt-1">{tx('enviado:')} {antes === 'E' ? tx('eliminado') : antes} {tx('· sin guardar')}</p>}
                      {antes != null && antes === ahora && <p className="text-xs text-gray-800 mt-1">{tx('✓ enviado')}</p>}
                    </div>);
                })()}
              </div>
              {esConcurso && estudio.concurso && estudio.concurso.categorias && estudio.concurso.categorias[f.CodigoProducto] &&
                <p className="text-gray-800 text-sm font-semibold mt-1">{tx('Categoría')} {estudio.concurso.categorias[f.CodigoProducto]}</p>}
            </div>
            <div className="bg-white/20 rounded-lg p-4 border-2 border-white/40">
              <p className="text-white font-semibold text-sm mb-2">{tx('Progreso de la sesión')}</p>
              <div className="flex items-center gap-2">
                <div className="flex-1 bg-white/30 rounded-full h-4">
                  <div className="bg-gradient-to-r from-green-400 to-emerald-500 h-4 rounded-full transition-all" style={{ width: (hechasSesion.size / Math.max(1, filas.length)) * 100 + '%' }}/>
                </div>
                <span className="text-white font-bold">{hechasSesion.size}/{filas.length}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-5 mb-5 border border-white/20">
          {estudio.tecnica === 'ti'
            ? <EvaluacionTI key={sesion.Sesion + '_' + f.Orden} atributos={bloques.flatMap(b => b.attrs.map(x => x.k))}
                duracion={(estudio.temporal && estudio.temporal.duracion) || 60} fin={(estudio.temporal && estudio.temporal.fin) || 'libre'}
                valores={valores} cambiar={(k, v) => { setValores(prev => { const n = { ...prev }; if (v === undefined) delete n[k]; else n[k] = v; return n; }); setFaltan([]); }} />
            : esTempo
            ? <EvaluacionTemporal key={sesion.Sesion + '_' + f.Orden} modo={estudio.tecnica} atributos={bloques.flatMap(b => b.attrs.map(x => x.k))}
                duracion={(estudio.temporal && estudio.temporal.duracion) || 60} fin={(estudio.temporal && estudio.temporal.fin) || (estudio.tecnica === 'tcata' ? 'fijo' : 'libre')}
                valores={valores} cambiar={(k, v) => { setValores(prev => { const n = { ...prev }; if (v === undefined) delete n[k]; else n[k] = v; return n; }); setFaltan([]); }} />
            : esDif
            ? <EvaluacionDiferencia tipo={estudio.tecnica} copas={f.copas} valores={valores} cambiar={cambiar} faltan={faltan} comentario={!(estudio.diferencia && estudio.diferencia.comentario === false)} />
            : esTriangular
            ? <EvaluacionTriangular copas={f.copas} valores={valores} cambiar={cambiar} faltan={faltan} comentario={!(estudio.triangular && estudio.triangular.comentario === false)} />
            : esConcurso
            ? <FichaConcurso ficha={fichaDe(estudio)} valores={valores} cambiar={cambiar} faltan={faltan} />
            : esJar
            ? <EvaluacionJar bloques={bloques} escala={estudio.escala === 3 ? 3 : 5} valores={valores} cambiar={cambiar} faltan={faltan} />
            : esCata
            ? <EvaluacionCata bloques={bloques} valores={valores} cambiar={cambiar} gusto={conGusto} faltan={faltan} />
            : esRata
            ? <EvaluacionRata bloques={bloques} valores={valores} cambiar={cambiar} etiquetas={etiquetasRata(estudio.escala)} faltan={faltan} />
            : <EvaluacionDescriptiva bloques={bloques} valores={valores} cambiar={cambiar} />}
        </div>
        {faltan.length > 0 && (
          <p className="mb-3 bg-red-500/90 text-white font-semibold p-3 rounded-xl text-center">
            {esJar ? (faltan.includes(GUSTO) ? tx('Falta indicar cuánto te gusta la muestra') : tx('Falta responder: {0}', faltan.map(txSiHay).join(', '))) : esDif ? (estudio.tecnica === 'duotrio' ? tx('Elegí cuál muestra es igual a la referencia (aunque no estés seguro)') : estudio.tecnica === 'tetrada' ? tx('Elegí las dos muestras que van juntas (aunque no estés seguro)') : tx('Indicá si las muestras son iguales o distintas')) : esTempo ? (faltan[0] === '_vacio' ? tx('No elegiste ninguna sensación dominante: tocá “Repetir esta muestra” y volvé a probarla') : (estudio.tecnica === 'ti' ? tx('Falta registrar: {0}', bloques.flatMap(b => b.attrs.map(x => x.k)).filter(a => !(valores._ti || {})[a]).join(', ')) : tx('Primero tocá Empezar y registrá la muestra hasta el final'))) : esTriangular ? tx('Elegí cuál es la muestra distinta (aunque no estés seguro)') : esCata ? tx('Falta indicar cuánto te gustó la muestra') : esConcurso ? (faltan.length > 3 ? tx('Faltan puntuar {0} criterios (marcados en rojo)', faltan.length) : tx('Falta puntuar: {0}', faltan.map(txSiHay).join(', '))) : tx('Falta indicar la intensidad de: {0}', faltan.join(', '))}
          </p>
        )}

        <div className="space-y-3">
          <button onClick={enviarMuestra}
            className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-bold py-4 rounded-xl shadow-2xl text-lg">
            {esConcurso && hechasSesion.has(f.Orden) ? tx('Guardar cambios ✓') : hechasSesion.size + (hechasSesion.has(f.Orden) ? 0 : 1) >= filas.length ? tx('Finalizar sesión ✓') : tx('Enviar y continuar →')}
          </button>
          {idx > 0 && (
            <button onClick={volver} className="w-full bg-white/10 hover:bg-white/20 border-2 border-white/30 text-white font-semibold py-3 rounded-xl">{tx('← Volver a la muestra anterior')}</button>
          )}
        </div>
        {esConcurso && (
          <div className="mt-6 bg-white/10 backdrop-blur-lg rounded-2xl p-4 border border-white/20" data-mis-fichas>
            <p className="text-white font-bold mb-1">{tx('Muestras de esta serie')}</p>
            <p className="text-purple-200 text-xs mb-3">{tx('Tocá una muestra para ver su ficha y cambiar el puntaje; al enviarla de nuevo se reemplaza la nota anterior.')}</p>
            <div className="grid gap-2">
              {(() => { const enviadas = LS.get(claveFichas(sesion.Sesion), {}) || {}; return filas.map((x, i) => {
                const v = i === idx ? valores : enviadas[x.Orden];
                const hecha = hechasSesion.has(x.Orden);
                const fic = fichaDe(estudio);
                const elim = v && Number(v._elim) === 1;
                const completa = v && fic.filas.every(c => v[c.k] >= 0);
                const tot = v ? fic.filas.reduce((a, c) => a + (v[c.k] >= 0 ? Number(v[c.k]) : 0), 0) : null;
                return (
                  <button key={x.Orden} type="button" onClick={() => irAMuestra(i)} data-ir-muestra={x.CodigoProducto}
                    className={`flex items-center justify-between rounded-xl px-4 py-2 text-left border-2 ${i === idx ? 'border-yellow-400 bg-yellow-400/20' : 'border-white/20 bg-white/5 hover:bg-white/15'}`}>
                    <span className="text-white"><span className="text-purple-200 text-sm mr-2">{i + 1}º</span><b className="text-lg">{x.CodigoProducto}</b>
                      {i === idx && <span className="ml-2 text-xs text-yellow-300">{tx('viendo ahora')}</span>}</span>
                    <span className="text-right">
                      {elim ? <span className="font-bold text-red-300">{tx('Eliminado')}</span>
                        : hecha && v ? <span className="font-black text-white text-lg">{tot}<span className="text-purple-200 text-xs font-normal"> / 100</span></span>
                        : hecha ? <span className="text-emerald-300 text-sm font-semibold">{tx('Enviada')}</span>
                        : i === idx && tot ? <span className="text-yellow-200 text-sm">{tx('{0} pts · sin enviar', tot)}{completa ? '' : tx(' (incompleta)')}</span>
                        : <span className="text-purple-300 text-sm">{tx('Pendiente')}</span>}
                    </span>
                  </button>);
              }); })()}
            </div>
          </div>)}
      </div>
    </div>
  );
}

// ---- código de acceso del estudio (como la contraseña de una reunión de Zoom)
// modo didáctico: en vez de elegir un número, el panelista escribe su nombre; la app le asigna un lugar libre
// prueba triangular: tres copas, elegir la distinta (elección forzada)
function EvaluacionTriangular({ copas, valores, cambiar, faltan = [], comentario = true }) {
  return (
    <div className="text-white" data-triada>
      <p className="text-lg font-bold mb-1">{tx('Dos de estas muestras son iguales y una es distinta.')}</p>
      <p className="text-purple-200 text-sm mb-4">{tx('Probalas en este orden, de izquierda a derecha. Podés volver a probarlas. Tocá la que te parece')} <b>{tx('distinta')}</b>{tx(': si no estás seguro, elegí igual la que más te parezca.')}</p>
      <div className={`grid grid-cols-3 gap-3 rounded-xl ${faltan.includes('elegida') ? 'ring-2 ring-red-400 p-1' : ''}`}>
        {copas.map((c, i) => {
          const sel = valores.elegida === c;
          return (
            <button key={c} type="button" onClick={() => cambiar('elegida', c)} aria-pressed={sel} data-copa={c}
              className={`rounded-2xl py-6 flex flex-col items-center gap-2 border-4 transition ${sel ? 'bg-yellow-400 border-yellow-200 text-gray-900 scale-105 shadow-2xl' : 'bg-white/10 border-white/20 hover:bg-white/20'}`}>
              <span className="w-12 h-12"><Wine/></span>
              <span className="text-xs opacity-80">{tx('{0}ª muestra', i + 1)}</span>
              <span className="text-3xl font-black">{c}</span>
              {sel && <span className="text-xs font-bold">{tx('LA DISTINTA')}</span>}
            </button>);
        })}
      </div>
      {comentario && <textarea value={valores.comentario || ''} onChange={e => cambiar('comentario', e.target.value)} maxLength={300}
        placeholder={tx('¿En qué se diferencia? (opcional)')} className="w-full mt-4 rounded-xl p-3 text-gray-900 text-base h-20" />}
    </div>
  );
}

// cuestionario del consumidor (una vez por panelista)
function CuestionarioConsumidor({ cuest, eid, valuador, quien, listo, alFinal = false }) {
  const [vals, setVals] = useState({});
  const [faltan, setFaltan] = useState([]);
  const [error, setError] = useState('');
  const enviar = () => {
    const f = cuest.preguntas.filter(p => p.opciones.length && !vals[p.id]).map(p => p.id);
    if (f.length) { setFaltan(f); const el = document.getElementById('preg-' + f[0]); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    const v = {}; cuest.preguntas.forEach(p => { v[p.id] = String(vals[p.id] || '').trim().slice(0, 300); });
    // como las demás respuestas: se guarda en el dispositivo y sube sola cuando hay conexión
    datos.guardarPerfil(eid, { Valuador: valuador, valores: v }).catch(e => setError(e && e.code === 'permission-denied' ? tx('El estudio está cerrado: no se pudo guardar.') : ''));
    listo();
  };
  return (
    <Tarjeta>
      <div className="text-center mb-5">
        {alFinal && <div className="w-14 h-14 mx-auto text-green-600 mb-2"><Check/></div>}
        <h1 className="text-2xl font-bold text-gray-800">{alFinal ? tx('¡Muestras terminadas! Una última cosa') : tx('Antes de empezar')}</h1>
        <p className="text-gray-600 mt-1">{quien ? tx('{0}, unas', quien) : tx('Unas')} {tx('preguntas sobre vos. Son anónimas y sirven para analizar los resultados.')}</p>
      </div>
      <div className="space-y-5" data-cuestionario>
        {cuest.preguntas.map(p => (
          <div key={p.id} id={'preg-' + p.id} className={`rounded-xl p-3 ${faltan.includes(p.id) && !vals[p.id] ? 'bg-red-50 ring-2 ring-red-300' : ''}`}>
            <p className="font-semibold text-gray-800 mb-2">{txSiHay(p.texto)}</p>
            {p.opciones.length ? (
              <div className="grid grid-cols-2 gap-2">
                {p.opciones.map(o => (
                  <button key={o} type="button" onClick={() => setVals({ ...vals, [p.id]: o })} aria-pressed={vals[p.id] === o}
                    className={`rounded-lg border-2 px-3 py-2 text-left text-sm ${vals[p.id] === o ? 'border-purple-600 bg-purple-50 font-semibold text-purple-800' : 'border-gray-200 hover:border-purple-300 text-gray-700'}`}>{txSiHay(o)}</button>))}
              </div>
            ) : (
              <input value={vals[p.id] || ''} maxLength={300} onChange={e => setVals({ ...vals, [p.id]: e.target.value })} placeholder={tx('(opcional)')}
                className="w-full border-2 border-gray-200 focus:border-purple-500 rounded-lg px-3 py-2 text-base outline-none" />
            )}
          </div>))}
      </div>
      {faltan.some(id => !vals[id]) && <p className="text-sm text-red-600 mt-3 text-center">{tx('Falta responder las preguntas marcadas.')}</p>}
      {error && <p className="text-sm text-red-600 mt-3 text-center">{error}</p>}
      <button onClick={enviar} className="w-full mt-5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold py-3 rounded-xl text-lg">
        {alFinal ? tx('Enviar y terminar ✓') : tx('Enviar y empezar →')}</button>
    </Tarjeta>
  );
}

// ficha OIV-UIOE para el jurado: 5 casillas por criterio (de Excelente a Insuficiente) con los puntos de la ficha
function FichaConcurso({ ficha, valores, cambiar, faltan = [] }) {
  const elim = Number(valores._elim) === 1;
  const total = ficha.filas.reduce((a, f) => a + (valores[f.k] >= 0 ? Number(valores[f.k]) : 0), 0);
  const completas = ficha.filas.filter(f => valores[f.k] >= 0).length;
  const grupos = [...new Set(ficha.filas.map(f => f.g))];
  return (
    <div className="text-white" data-ficha-concurso>
      <div className="flex items-center justify-between mb-3">
        <p className="font-bold text-lg">{tx('Ficha ·')} {txSiHay(ficha.nombre)}</p>
        <p className="text-right"><span className="text-3xl font-black" data-total>{elim ? 0 : total}</span><span className="text-purple-200"> / 100</span>
          <span className="block text-xs text-purple-200">{elim ? tx('eliminado') : tx('{0} de {1} criterios', completas, ficha.filas.length)}</span></p>
      </div>
      <div className="hidden sm:grid grid-cols-[minmax(0,11rem)_repeat(5,minmax(0,1fr))] gap-1 text-[11px] text-purple-200 mb-1 px-1">
        <span />{NIVELES_FICHA.map(n => <span key={n} className="text-center">{txSiHay(n)}</span>)}
      </div>
      <div className={elim ? 'opacity-40 pointer-events-none' : ''}>
        {grupos.map(g => (
          <div key={g} className="mb-3">
            {g !== 'Armonía' && <p className="text-sm font-bold text-purple-200 uppercase tracking-wide mb-1">{txSiHay(g)}</p>}
            {ficha.filas.filter(f => f.g === g).map(f => {
              const falta = faltan.includes(f.k);
              return (
                <div key={f.k} id={'attr-' + f.k} className={`grid grid-cols-1 sm:grid-cols-[minmax(0,11rem)_repeat(5,minmax(0,1fr))] gap-1 items-center rounded-lg p-1 mb-1 ${falta ? 'bg-red-500/30 ring-2 ring-red-400' : ''}`}>
                  <span className="text-sm font-semibold pr-2">{g === 'Armonía' ? tx('Armonía – Juicio global') : txSiHay(f.n)}</span>
                  <div className="grid grid-cols-5 gap-1 sm:contents">
                    {f.p.map((pts, i) => {
                      const sel = Number(valores[f.k]) === pts && valores[f.k] >= 0;
                      return (
                        <button key={i} type="button" onClick={() => cambiar(f.k, pts)} title={txSiHay(NIVELES_FICHA[i])} aria-pressed={sel}
                          className={`rounded-lg py-2 text-center font-bold transition ${sel ? 'bg-yellow-400 text-gray-900 shadow-lg scale-105' : 'bg-white/15 hover:bg-white/25 text-white'}`}>
                          {pts}<span className="block sm:hidden text-[9px] font-normal opacity-80">{txSiHay(NIVELES_FICHA[i])}</span>
                        </button>);
                    })}
                  </div>
                </div>);
            })}
          </div>))}
      </div>
      <label className={`flex items-center gap-3 rounded-xl p-3 mt-2 cursor-pointer ${elim ? 'bg-red-600' : 'bg-white/10 hover:bg-white/15'}`}>
        <input type="checkbox" checked={elim} onChange={e => cambiar('_elim', e.target.checked ? 1 : 0)} className="w-5 h-5" data-eliminado />
        <span className="font-semibold">{tx('Eliminado por defecto mayor')} <span className="font-normal text-sm opacity-80">{tx('(nota 0)')}</span></span>
      </label>
      <textarea value={valores._obs || ''} onChange={e => cambiar('_obs', e.target.value)} maxLength={500} placeholder={tx('Observaciones (opcional)')}
        className="w-full mt-3 rounded-xl p-3 text-gray-900 text-base h-20" />
    </div>
  );
}

function PantallaNombre({ estudio, eid, guardado, listo, olvidar, otroEstudio, pendientes }) {
  const [txt, setTxt] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState(null);
  const [existe, setExiste] = useState(null);     // ya hay alguien anotado con ese nombre
  const [olvidado, setOlvidado] = useState(false); // tocó "No soy …": pedir el nombre aunque el dispositivo recuerde otro
  const limpio = txt.replace(/\s+/g, ' ').trim();
  const anotar = async (misma = false) => {
    if (limpio.length < 2) return setMsg(tx('Escribí tu nombre (y apellido, si hay otra persona con el mismo nombre).'));
    setOcupado(true); setMsg(null);
    try {
      const res = await datos.anotarPanelista(eid, limpio, estudio.panelistas, misma);
      if (res.v) return listo(res.v, res.nombre || limpio);
      if (res.existe) { setExiste(limpio); return; }
      setMsg(tx('Ya se anotaron los {0} participantes previstos para este estudio. Avisale a quien lo organiza.', estudio.panelistas.length));
    } catch (e) {
      setMsg(e && e.code === 'permission-denied' ? tx('Este estudio está cerrado.') : tx('Para anotarte hace falta conexión a internet. Revisala y probá de nuevo.'));
    } finally { setOcupado(false); }
  };
  return (
    <Tarjeta>
      <div className="text-center mb-6">
        <div className="w-14 h-14 mx-auto text-purple-600 mb-3"><Wine/></div>
        <h1 className="text-3xl font-bold text-gray-800 mb-1">{estudio.nombre}</h1>
        <p className="text-xs text-gray-400 mt-1">{nombreTecnica(estudio.tecnica)} • {estudio.sesiones.length} {estudio.sesiones.length === 1 ? tx('sesión') : tx('sesiones')}</p>
      </div>
      {guardado && !olvidado ? (
        <div className="space-y-3 text-center">
          <p className="text-gray-700">{tx('En este dispositivo ya te anotaste como')}</p>
          <button onClick={() => listo(guardado.v, guardado.nombre)} data-seguir
            className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold py-4 rounded-xl text-xl">{guardado.nombre} →</button>
          <button onClick={() => { olvidar(); setOlvidado(true); }} className="text-sm text-purple-700 hover:underline">{tx('No soy {0}', guardado.nombre)}</button>
        </div>
      ) : existe ? (
        <div className="space-y-3">
          <p className="text-gray-700 text-center">{tx('Ya hay alguien anotado como')} <b>{existe}</b>.</p>
          <button onClick={() => anotar(true)} disabled={ocupado}
            className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold py-3 rounded-xl disabled:opacity-50">{tx('Soy yo: seguir donde estaba')}</button>
          <button onClick={() => { setExiste(null); setMsg(tx('Agregá tu apellido o una inicial para diferenciarte.')); }}
            className="w-full bg-white border-2 border-purple-300 text-purple-700 font-semibold py-3 rounded-xl">{tx('Soy otra persona')}</button>
        </div>
      ) : (
        <form onSubmit={e => { e.preventDefault(); anotar(); }} className="space-y-3">
          <label className="block text-gray-700 font-semibold text-center" htmlFor="nombre-panelista">{tx('¿Cómo te llamás?')}</label>
          <input id="nombre-panelista" autoFocus value={txt} onChange={e => setTxt(e.target.value)} maxLength={40} autoComplete="name"
            placeholder={tx('Nombre y apellido')} className="w-full border-2 border-gray-200 focus:border-purple-500 rounded-xl px-4 py-3 text-lg text-center outline-none" />
          <button disabled={ocupado || limpio.length < 2}
            className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold py-3 rounded-xl disabled:opacity-50">{ocupado ? tx('Anotando…') : tx('Empezar')}</button>
        </form>
      )}
      {msg && <p className="text-sm text-center text-amber-800 bg-amber-50 rounded-lg p-2 mt-3">{msg}</p>}
      {otroEstudio && <p className="text-center mt-5"><button onClick={otroEstudio} className="text-sm text-purple-700 hover:underline">{tx('← Otro estudio')}</button></p>}
      <div className="mt-4 text-center"><EstadoNube pendientes={pendientes} /></div>
    </Tarjeta>
  );
}

function PantallaCodigo({ estudio, ok, volver }) {
  const [txt, setTxt] = useState('');
  const [error, setError] = useState(false);
  const probar = () => { if (codigoCorrecto(estudio, txt)) ok(txt); else setError(true); };
  return (
    <Tarjeta>
      <div className="text-center mb-5">
        <div className="w-12 h-12 mx-auto text-purple-600 mb-3"><Lock/></div>
        <h1 className="text-2xl font-bold text-gray-800 mb-1">{estudio.nombre}</h1>
        <p className="text-gray-600">{tx('Este estudio pide un código para entrar. Pedíselo a quien coordina la evaluación.')}</p>
      </div>
      <form onSubmit={e => { e.preventDefault(); probar(); }}>
        <input value={txt} onChange={e => { setTxt(e.target.value); setError(false); }} autoFocus autoCapitalize="characters" autoComplete="off" spellCheck={false}
          placeholder={tx('Código')} aria-label={tx('Código de acceso')}
          className={`w-full text-center text-3xl font-black tracking-[0.3em] uppercase border-2 rounded-xl py-3 outline-none ${error ? 'border-red-400' : 'border-gray-200 focus:border-purple-500'}`} />
        {error && <p className="text-sm text-red-600 text-center mt-2">{tx('Código incorrecto. Revisalo y probá de nuevo.')}</p>}
        <button type="submit" disabled={!normalizarCodigo(txt)} className="w-full mt-4 bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold py-3 rounded-lg disabled:opacity-40">{tx('Entrar')}</button>
      </form>
      {volver && <p className="text-center mt-4"><button onClick={volver} className="text-sm text-purple-700 hover:underline">{tx('← Otro estudio')}</button></p>}
    </Tarjeta>
  );
}

// ---- formularios de evaluación por técnica
const TituloGrupo = ({ b }) => (
  <>
    {b.mostrarG1 && <h3 className="text-2xl font-bold text-white mt-6 first:mt-0 mb-2 border-b border-white/20 pb-1">{b.g1}</h3>}
    {b.g2 && <h4 className="text-sm font-bold uppercase tracking-wide text-purple-200 mt-4 mb-2">{b.g2}</h4>}
  </>
);

function EvaluacionDescriptiva({ bloques, valores, cambiar }) {
  return (
    <div>
      <h3 className="text-xl font-bold text-white mb-5">{tx('Evaluación de Atributos')}</h3>
      {bloques.map((b, i) => (
        <div key={i}>
          <TituloGrupo b={b}/>
          <div className="space-y-5 mb-5">
            {b.attrs.map(({ k, n }) => (
              <div key={k} className="bg-gradient-to-r from-slate-800/80 to-slate-700/80 rounded-lg p-5 border-2 border-slate-600/50 shadow-lg">
                <div className="flex justify-between items-center mb-3">
                  <label className="text-white font-semibold text-lg">{n}</label>
                  <span className="bg-gradient-to-r from-pink-500 to-rose-500 text-white px-5 py-2 rounded-full font-bold text-xl min-w-[70px] text-center shadow-lg">
                    {Number(valores[k] ?? 0).toFixed(1)}
                  </span>
                </div>
                <input type="range" min="0" max="10" step="0.1" value={valores[k] ?? 0}
                  onChange={e => cambiar(k, Number(e.target.value))}
                  className="w-full h-4 rounded-lg appearance-none cursor-pointer"
                  style={{ background: `linear-gradient(to right,#f59e0b 0%,#f59e0b ${(valores[k] || 0) * 10}%,#cbd5e1 ${(valores[k] || 0) * 10}%,#cbd5e1 100%)` }} />
                <div className="flex justify-between text-gray-200 font-semibold text-sm mt-2"><span>0</span><span>5</span><span>10</span></div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// RATA: tocar el descriptor si está presente → aparece la escala de intensidad.
// Valores: 0 = no marcado, -1 = marcado sin intensidad (no se puede enviar), 1..N = intensidad
function EvaluacionRata({ bloques, valores, cambiar, etiquetas, faltan }) {
  const marcados = Object.values(valores).filter(v => v !== 0 && v != null).length;
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
        <h3 className="text-xl font-bold text-white">{tx('¿Qué descriptores percibís?')}</h3>
        <span className="text-purple-200 text-sm">{tx(marcados === 1 ? '{0} marcado' : '{0} marcados', marcados)}</span>
      </div>
      <p className="text-purple-100 text-sm mb-4">{tx('Tocá cada descriptor que esté')} <b>{tx('presente')}</b> {tx('y después indicá su intensidad. Si no está presente, dejalo sin marcar.')}</p>
      {bloques.map((b, i) => (
        <div key={i}>
          <TituloGrupo b={b}/>
          <div className="grid sm:grid-cols-2 gap-2 mb-4">
            {b.attrs.map(({ k, n }) => {
              const v = valores[k] ?? 0, on = v !== 0, falta = faltan.includes(k);
              return (
                <div key={k} id={'attr-' + k}
                  className={`rounded-xl border-2 transition-all ${on ? 'bg-white border-pink-400 shadow-lg' : 'bg-slate-800/70 border-slate-600/60'} ${falta ? 'ring-4 ring-red-500' : ''}`}>
                  <button type="button" onClick={() => cambiar(k, on ? 0 : -1)}
                    className="w-full flex items-center gap-3 px-4 py-3 text-left">
                    <span className={`w-6 h-6 shrink-0 rounded-md border-2 flex items-center justify-center font-bold ${on ? 'bg-pink-500 border-pink-500 text-white' : 'border-slate-400'}`}>{on ? '✓' : ''}</span>
                    <span className={`font-semibold text-lg ${on ? 'text-gray-900' : 'text-white'}`}>{n}</span>
                  </button>
                  {on && (
                    <div className="px-3 pb-3">
                      <div className={`grid gap-1`} style={{ gridTemplateColumns: `repeat(${etiquetas.length}, minmax(0, 1fr))` }}>
                        {etiquetas.map((et, j) => (
                          <button key={j} type="button" onClick={() => cambiar(k, j + 1)}
                            className={`py-2 rounded-lg font-bold text-sm border-2 ${v === j + 1 ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white border-transparent' : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-purple-400'}`}>
                            {et}
                          </button>
                        ))}
                      </div>
                      {etiquetas.length > 3 && <div className="flex justify-between text-xs text-gray-500 mt-1 px-1"><span>{tx('poco intenso')}</span><span>{tx('muy intenso')}</span></div>}
                      {v === -1 && <p className={`text-xs mt-1 ${falta ? 'text-red-600 font-bold' : 'text-gray-500'}`}>{tx('Elegí la intensidad')}</p>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

// CATA: primero cuánto gusta (escala hedónica de 9 puntos) y después todos los términos que describen la muestra.
// Valores: Aceptabilidad 1–9 (0 = sin responder); cada término 1 = marcado, 0 = no.
function EvaluacionCata({ bloques, valores, cambiar, gusto, faltan, ideal = false }) {
  const marcados = bloques.reduce((s, b) => s + b.attrs.filter(({ k }) => valores[k] > 0).length, 0);
  const g = valores[GUSTO] || 0, faltaG = faltan.includes(GUSTO);
  return (
    <div>
      {gusto && (
        <div id="gusto" className={`mb-6 rounded-xl p-4 bg-slate-800/70 border-2 ${faltaG ? 'border-red-500 ring-4 ring-red-500' : 'border-slate-600/60'}`}>
          <h3 className="text-xl font-bold text-white mb-1">{tx('¿Cuánto te gusta esta muestra?')}</h3>
          <p className="text-purple-200 text-sm mb-3">{tx('Elegí una opción.')}</p>
          <div className="grid gap-1.5">
            {HEDONICA.map((et, i) => { const v = 9 - i, txt = txSiHay(HEDONICA[v - 1]); return (
              <button key={v} type="button" onClick={() => cambiar(GUSTO, v)}
                className={`flex items-center gap-3 text-left px-3 py-2 rounded-lg border-2 font-semibold ${g === v ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white border-transparent' : 'bg-white/90 text-gray-800 border-transparent hover:border-purple-400'}`}>
                <span className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-sm font-black ${g === v ? 'bg-white text-purple-700' : 'bg-purple-100 text-purple-700'}`}>{v}</span>{txt}
              </button>); })}
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
        <h3 className="text-xl font-bold text-white">{ideal ? tx('¿Cómo sería tu producto ideal?') : tx('¿Qué términos describen esta muestra?')}</h3>
        <span className="text-purple-200 text-sm">{tx(marcados === 1 ? '{0} marcado' : '{0} marcados', marcados)}</span>
      </div>
      <p className="text-purple-100 text-sm mb-4">{tx('Marcá')} <b>{tx('todos')}</b> {tx('los que correspondan (podés marcar varios o ninguno).')}</p>
      {bloques.map((b, i) => (
        <div key={i}>
          <TituloGrupo b={b}/>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4">
            {b.attrs.map(({ k, n }) => { const on = valores[k] > 0; return (
              <button key={k} id={'attr-' + k} type="button" onClick={() => cambiar(k, on ? 0 : 1)}
                className={`flex items-center gap-3 px-4 py-3 text-left rounded-xl border-2 ${on ? 'bg-white border-sky-400 shadow-lg' : 'bg-slate-800/70 border-slate-600/60'}`}>
                <span className={`w-6 h-6 shrink-0 rounded-md border-2 flex items-center justify-center font-bold ${on ? 'bg-sky-500 border-sky-500 text-white' : 'border-slate-400'}`}>{on ? '✓' : ''}</span>
                <span className={`font-semibold text-lg ${on ? 'text-gray-900' : 'text-white'}`}>{n}</span>
              </button>); })}
          </div>
        </div>
      ))}
    </div>
  );
}

// ---- Perfil Flash (Delarue, cap. 7): cada panelista crea sus descriptores y, para cada uno, ordena todas las
// copas (letras) de menos a más, con empates. Las copas se arrastran con el dedo; apilarlas = empate.

// mueve una copa: tipo 'unir' (apilar en el grupo i = empate), 'insertar' (nuevo lugar k) o 'bandeja' (sacar)
function moverCopa(grupos, orden, destino) {
  const g = grupos.map(x => x.filter(o => o !== orden));
  if (destino.tipo === 'unir') g[destino.i].push(orden);
  else if (destino.tipo === 'insertar') g.splice(destino.k, 0, [orden]);
  return g.filter(x => x.length);
}

function TableroOrden({ muestras, grupos, setGrupos, izq, der }) {
  const porOrden = useMemo(() => Object.fromEntries(muestras.map(m => [m.Orden, m])), [muestras]);
  const ubicadas = new Set(grupos.flat());
  const sueltas = muestras.filter(m => !ubicadas.has(m.Orden));
  const [drag, setDrag] = useState(null);        // { orden, x, y, destino, barra }
  const [sel, setSel] = useState(null);          // modo tocar: copa elegida
  const ini = React.useRef(null);
  const tablero = React.useRef(null), bandeja = React.useRef(null), cols = React.useRef([]);
  const n = muestras.length;
  const lado = `min(3.5rem, calc((100vw - 3rem) / ${Math.max(5, n)} - 0.5rem))`;

  const destinoEn = (x, y) => {
    const dentro = (r, m = 0) => r && x >= r.left - m && x <= r.right + m && y >= r.top - m && y <= r.bottom + m;
    const rb = bandeja.current && bandeja.current.getBoundingClientRect();
    if (dentro(rb, 8)) return { tipo: 'bandeja' };
    const rt = tablero.current && tablero.current.getBoundingClientRect();
    if (!rt || y < rt.top - 40 || y > rt.bottom + 60) return null;
    const rs = grupos.map((_, i) => cols.current[i] && cols.current[i].getBoundingClientRect()).filter(Boolean);
    for (let i = 0; i < rs.length; i++) {
      const r = rs[i], m = r.width * 0.22;
      if (x >= r.left + m && x <= r.right - m) return { tipo: 'unir', i };
    }
    let k = rs.filter(r => (r.left + r.right) / 2 < x).length;
    const xb = !rs.length ? rt.left + rt.width / 2 : k === 0 ? rs[0].left - 6 : k === rs.length ? rs[rs.length - 1].right + 6 : (rs[k - 1].right + rs[k].left) / 2;
    return { tipo: 'insertar', k, barra: xb - rt.left };
  };

  const abajo = (e, orden) => {
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    ini.current = { orden, x: e.clientX, y: e.clientY, mov: false };
  };
  const mueve = (e) => {
    const s = ini.current; if (!s) return;
    if (!s.mov && Math.hypot(e.clientX - s.x, e.clientY - s.y) < 6) return;
    s.mov = true; setSel(null);
    setDrag({ orden: s.orden, x: e.clientX, y: e.clientY, destino: destinoEn(e.clientX, e.clientY) });
  };
  const arriba = (e) => {
    const s = ini.current; ini.current = null;
    if (!s) return;
    if (s.mov) {
      const d = destinoEn(e.clientX, e.clientY);
      if (d) setGrupos(moverCopa(grupos, s.orden, d));
      setDrag(null);
    } else {
      // tocar: con otra copa elegida, tocar una copa ya ubicada = apilar ahí; si no, elegir/soltar esta
      const i = grupos.findIndex(g => g.includes(s.orden));
      if (sel != null && sel !== s.orden && i >= 0) { setGrupos(moverCopa(grupos, sel, { tipo: 'unir', i })); setSel(null); }
      else setSel(x => (x === s.orden ? null : s.orden));
    }
  };
  const cancelar = () => { ini.current = null; setDrag(null); };
  const tocar = (destino) => { if (sel != null) { setGrupos(moverCopa(grupos, sel, destino)); setSel(null); } };

  // (función, no componente: así el elemento no se re-crea durante el arrastre y no se pierde el dedo)
  const copa = (orden) => {
    const m = porOrden[orden];
    const arrastrando = drag && drag.orden === orden;
    return (
      <div key={orden} onClick={e => e.stopPropagation()} onPointerDown={e => abajo(e, orden)} onPointerMove={mueve} onPointerUp={arriba} onPointerCancel={cancelar}
        data-copa={m.CodigoProducto}
        style={{ width: lado, height: lado, touchAction: 'none' }}
        className={`select-none cursor-grab active:cursor-grabbing rounded-xl flex items-center justify-center font-black text-2xl shadow-lg border-2 transition-transform
          bg-gradient-to-br from-yellow-300 to-orange-500 text-gray-900
          ${arrastrando ? 'opacity-30' : ''} ${sel === orden ? 'ring-4 ring-pink-400 border-white scale-110' : 'border-orange-600/40'}`}>
        {m.CodigoProducto}
      </div>
    );
  };

  const d = drag && drag.destino;
  return (
    <div>
      {/* bandeja: copas sin ubicar */}
      <div ref={bandeja} onClick={() => tocar({ tipo: 'bandeja' })} data-zona="bandeja"
        className={`rounded-2xl border-2 border-dashed p-3 mb-4 min-h-[4.5rem] ${d && d.tipo === 'bandeja' ? 'border-pink-400 bg-pink-500/10' : 'border-white/30'}`}>
        <p className="text-xs text-purple-200 mb-2">{sueltas.length ? tx('Muestras sin ubicar — arrastralas a la línea') : tx('Todas las muestras están ubicadas ✓')}</p>
        <div className="flex flex-wrap gap-2">{sueltas.map(m => copa(m.Orden))}</div>
      </div>

      {/* línea de menos a más */}
      <div className="relative">
        <div ref={tablero} data-zona="linea" className="relative flex items-end gap-2 min-h-[9rem] px-2 pb-2 pt-3 rounded-2xl bg-slate-900/40 overflow-x-auto">
          {sel != null && <button onClick={() => tocar({ tipo: 'insertar', k: 0 })} className="self-stretch px-2 rounded-lg border-2 border-dashed border-pink-400 text-pink-300 font-bold" data-insertar="0">＋</button>}
          {grupos.map((g, i) => (
            <React.Fragment key={g.join('-')}>
              <div ref={el => { cols.current[i] = el; }} onClick={() => tocar({ tipo: 'unir', i })} data-grupo={i}
                className={`flex flex-col-reverse items-center gap-1 p-1 rounded-xl ${d && d.tipo === 'unir' && d.i === i ? 'bg-pink-500/30 ring-2 ring-pink-400' : sel != null ? 'bg-white/5 ring-1 ring-white/20' : ''}`}>
                {g.map(o => copa(o))}
                {g.length > 1 && <span className="text-[10px] font-bold text-amber-300 uppercase tracking-wide">{tx('empate')}</span>}
              </div>
              {sel != null && <button onClick={() => tocar({ tipo: 'insertar', k: i + 1 })} className="self-stretch px-2 rounded-lg border-2 border-dashed border-pink-400 text-pink-300 font-bold" data-insertar={i + 1}>＋</button>}
            </React.Fragment>
          ))}
          {!grupos.length && <p className="m-auto text-purple-200/70 text-sm text-center px-4">{tx('Arrastrá acá las muestras: a la izquierda la que menos tiene, a la derecha la que más.')}<br/>{tx('Si dos son iguales, poné una encima de la otra.')}</p>}
          {d && d.tipo === 'insertar' && <div className="absolute top-2 bottom-2 w-1 rounded bg-pink-400 shadow-[0_0_12px_rgba(244,114,182,0.9)]" style={{ left: d.barra - 2 }} />}
        </div>
        <div className="flex items-center gap-2 mt-2 text-sm font-bold">
          <span className="text-sky-300 whitespace-nowrap">− {izq || tx('menos')}</span>
          <div className="flex-1 h-1 rounded bg-gradient-to-r from-sky-400 to-pink-500 relative"><span className="absolute -right-1 -top-2 text-pink-500">▶</span></div>
          <span className="text-pink-300 whitespace-nowrap">{der || tx('más')} +</span>
        </div>
      </div>

      {sel != null && <p className="text-xs text-pink-200 mt-2">{tx('Muestra')} {porOrden[sel].CodigoProducto} {tx('elegida: tocá una columna para apilarla (empate), un ＋ para ponerla en un lugar nuevo, o la bandeja para sacarla.')}</p>}

      {drag && (
        <div className="fixed z-50 pointer-events-none rounded-xl flex items-center justify-center font-black text-2xl shadow-2xl bg-gradient-to-br from-yellow-300 to-orange-500 text-gray-900 border-2 border-white"
          style={{ width: 56, height: 56, left: drag.x - 28, top: drag.y - 28, transform: 'rotate(-6deg) scale(1.1)' }}>
          {porOrden[drag.orden].CodigoProducto}
        </div>
      )}
    </div>
  );
}

const textoLinea = (muestras, grupos) => {
  const c = Object.fromEntries(muestras.map(m => [m.Orden, m.CodigoProducto]));
  return grupos.map(g => g.map(o => c[o]).sort().join(' = '));
};

function SesionFlash({ eid, estudio, valuador, rein = 0, quien = tx('Panelista {0}', valuador), sesion, muestras: muestras0, previos, pendientes, cerrado, setCerrado, alTerminar, salir }) {
  const muestras = useMemo(() => [...muestras0].sort((a, b) => String(a.CodigoProducto).localeCompare(String(b.CodigoProducto))), [muestras0]);
  const clave = `pf_flash2_${eid}_${estudio.reinicio || 0}.${rein}_${valuador}_${sesion.Sesion}`;
  const [st, setSt] = useState(() => LS.get(clave, null) || {
    paso: 'desc', i: 0, orden: {},
    atributos: (previos || []).map(n => ({ n, def: '', izq: '', der: '' })),
  });
  const [nuevo, setNuevo] = useState('');
  const [nuevo2, setNuevo2] = useState('');
  const [aviso, setAviso] = useState('');
  useEffect(() => { LS.set(clave, st); }, [st]);
  const upd = c => setSt(prev => ({ ...prev, ...(typeof c === 'function' ? c(prev) : c) }));
  const nombres = st.atributos.map(a => a.n);
  const ideas = useMemo(() => {
    const p = parsearDescriptores((estudio.sugerencias || []).join('\n'));
    return bloquesDe({ estructura: p.estructura, atributos: p.claves }, '').map(b => ({ ...b, attrs: [...b.attrs].sort((x, y) => x.n.localeCompare(y.n, 'es')) }));
  }, [estudio]);

  const agregar = (txt, alFinal) => {
    const t = String(txt || '').replace(/\s+/g, ' ').trim().replace(/\|/g, '/').slice(0, 60);
    if (!t) return false;
    if (nombres.some(x => x.toLowerCase() === t.toLowerCase())) { setAviso(tx('“{0}” ya está en tu lista.', t)); return false; }
    setAviso(''); upd(prev => ({ atributos: [...prev.atributos, { n: t, def: '', izq: '', der: '' }] }));
    return true;
  };
  const cambiarAttr = (n, c) => upd(prev => ({ atributos: prev.atributos.map(x => (x.n === n ? { ...x, ...c } : x)) }));
  const quitar = (n) => upd(prev => ({ atributos: prev.atributos.filter(a => a.n !== n) }));
  const gruposDe = a => st.orden[a] || [];
  const completo = a => gruposDe(a).flat().length === muestras.length;

  const enviar = () => {
    const def = {};
    st.atributos.forEach(a => {
      const esc = (a.izq.trim() || a.der.trim()) ? tx('Escala: {0} → {1}. ', a.izq.trim() || tx('menos'), a.der.trim() || tx('más')) : '';
      const t = (esc + a.def.trim()).trim(); if (t) def[a.n] = t.slice(0, 300);
    });
    const rangos = {};
    nombres.forEach(a => { const pos = {}; gruposDe(a).forEach((g, i) => g.forEach(o => { pos[o] = i + 1; })); rangos[a] = rangosDesdePosiciones(pos); });
    const payload = muestras.map(m => {
      const valores = {}; nombres.forEach(a => { valores[a] = rangos[a][m.Orden]; });
      return { Orden: m.Orden, CodigoProducto: m.CodigoProducto, valores };
    });
    datos.guardarFlash(eid, { Sesion: sesion.Sesion, Valuador: valuador, muestras: payload, atributos: nombres, def })
      .catch(e => { if (e && e.code === 'permission-denied') setCerrado(true); });
    try { localStorage.removeItem(clave); } catch {}
    alTerminar(muestras.map(m => m.Orden));
  };

  const caja = 'bg-white/10 backdrop-blur-lg rounded-2xl p-5 mb-5 border border-white/20';
  const btnP = 'w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-bold py-4 rounded-xl shadow-2xl text-lg disabled:opacity-40';
  const btnS = 'w-full bg-white/10 hover:bg-white/20 border-2 border-white/30 text-white font-semibold py-3 rounded-xl';
  const cabecera = (
    <div className={caja}>
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="text-xl font-bold text-white">{quien} · {tx('Sesión')} {sesion.Sesion.replace(/^S/, '')}</h2>
          <p className="text-purple-200">{tx('Perfil Flash ·')} {muestras.length} {tx('muestras')}</p>
          <div className="mt-1"><EstadoNube pendientes={pendientes} oscuro /></div>
        </div>
        <button onClick={salir} className="text-sm text-purple-200 hover:text-white underline">{tx('Pausa / salir (queda guardado)')}</button>
      </div>
      {cerrado && <p className="text-sm bg-red-50 text-red-700 p-3 rounded-lg mb-3">{tx('Este estudio fue cerrado por el administrador: las respuestas nuevas no se pueden guardar.')}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-purple-100 text-sm mr-1">{tx('Tus muestras:')}</span>
        {muestras.map(m => <span key={m.Orden} className="bg-gradient-to-br from-yellow-300 to-orange-500 text-gray-900 font-black text-lg w-9 h-9 flex items-center justify-center rounded-lg shadow">{m.CodigoProducto}</span>)}
      </div>
    </div>
  );

  // 1) descriptores
  if (st.paso === 'desc') {
    return (
      <div className="min-h-screen py-6 px-4"><div className="max-w-4xl mx-auto">
        {cabecera}
        <div className={caja}>
          <h3 className="text-xl font-bold text-white mb-2">{tx('1. Tus descriptores')}</h3>
          <div className="text-purple-100 text-sm space-y-2 mb-4">
            <p>{tx('Mirá, oledé y probá')} <b>{tx('todas las muestras')}</b>{tx(', comparándolas entre sí (podés volver a probar cuantas veces quieras).')}
              {' '}{tx('Anotá los descriptores que te sirven para')} <b>{tx('diferenciarlas')}</b>{tx(': color, aroma, sabor, textura…')}</p>
            <p>{tx('Usá tus propias palabras.')} <b>{tx('Nada de gustos')}</b> {tx('(“rico”, “feo”): solo características. Concentrate en las diferencias')}
              {' '}{tx('que percibís; no hace falta una lista larga. Podés agregar más descriptores después, mientras ordenás.')}</p>
          </div>
          <details className="mb-4 bg-white/5 rounded-xl p-3 border border-white/10">
            <summary className="text-sm text-pink-200 cursor-pointer font-semibold">{tx('Ver un ejemplo')}</summary>
            <p className="text-sm text-purple-100 mt-2">{tx('Con 4 galletitas (A, B, C, D), alguien podría usar “Crocante”, “Dulce” y “Color tostado”.')}
              {' '}{tx('Para “Crocante” las ordena de menos a más:')} <b>B · A = D · C</b> {tx('(A y D le parecen iguales, así que van apiladas).')}</p>
          </details>
          <div className="flex gap-2 mb-2">
            <input value={nuevo} onChange={e => setNuevo(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && agregar(nuevo)) setNuevo(''); }}
              placeholder={tx('Escribí un descriptor, ej: Frutos rojos')} className="flex-1 min-w-0 rounded-lg px-4 py-3 text-lg text-gray-900" />
            <button onClick={() => { if (agregar(nuevo)) setNuevo(''); }} className="bg-pink-500 hover:bg-pink-600 text-white font-bold px-5 rounded-lg">{tx('Agregar')}</button>
          </div>
          {aviso && <p className="text-amber-300 text-sm mb-2">{aviso}</p>}
          {ideas.some(b => b.attrs.length) && (
            <details className="mb-4">
              <summary className="text-purple-200 text-xs cursor-pointer">{tx('Lista de ayuda (tocá una palabra para agregarla, solo si te sirve)')}</summary>
              <div className="mt-2 space-y-2">{ideas.map((b, i) => (
                <div key={i}>
                  {(b.g1 || b.g2) && <p className="text-[11px] uppercase tracking-wide text-purple-300 font-bold">{[b.g1, b.g2].filter(Boolean).join(' · ')}</p>}
                  <div className="flex flex-wrap gap-1">{b.attrs.filter(x => !nombres.some(y => y.toLowerCase() === x.n.toLowerCase())).map(x =>
                    <button key={x.k} onClick={() => agregar(x.n)} className="text-sm bg-white/10 hover:bg-white/25 text-white px-3 py-1 rounded-full border border-white/20">+ {x.n}</button>)}</div>
                </div>))}
              </div>
            </details>
          )}
          <div className="space-y-2 mt-4">
            {st.atributos.map((a, i) => (
              <div key={a.n} className="bg-slate-800/70 border border-slate-600/60 rounded-xl p-3">
                <div className="flex items-center gap-3">
                  <span className="text-purple-300 font-bold w-6 text-right">{i + 1}.</span>
                  <span className="text-white font-semibold text-lg flex-1">{a.n}</span>
                  <button onClick={() => quitar(a.n)} className="text-slate-300 hover:text-red-400 text-xl px-2" title={tx('Quitar')}>✕</button>
                </div>
                <details className="mt-1 ml-9">
                  <summary className="text-xs text-purple-200 cursor-pointer">{tx('Opcional: cómo lo evaluás y extremos de la escala')}</summary>
                  <input value={a.def} onChange={e => cambiarAttr(a.n, { def: e.target.value })}
                    placeholder={tx('Cómo lo evaluás (ej: en boca, después de 5 segundos)')} className="mt-2 w-full rounded-lg px-3 py-2 text-sm bg-white/90 text-gray-800" />
                  <div className="flex items-center gap-2 mt-2 text-xs text-purple-200">
                    <span>{tx('De')}</span>
                    <input value={a.izq} onChange={e => cambiarAttr(a.n, { izq: e.target.value.slice(0, 30) })} placeholder={tx('menos')} className="w-28 rounded px-2 py-1 bg-white/90 text-gray-800" />
                    <span>a</span>
                    <input value={a.der} onChange={e => cambiarAttr(a.n, { der: e.target.value.slice(0, 30) })} placeholder={tx('más')} className="w-28 rounded px-2 py-1 bg-white/90 text-gray-800" />
                    <span className="hidden sm:inline">{tx('(ej: de amarillo a marrón)')}</span>
                  </div>
                </details>
              </div>
            ))}
            {!st.atributos.length && <p className="text-purple-200 text-sm italic">{tx('Todavía no agregaste descriptores.')}</p>}
          </div>
        </div>
        <button disabled={!st.atributos.length} onClick={() => { setAviso(''); upd({ paso: 'rank', i: 0 }); window.scrollTo(0, 0); }} className={btnP}>
          {tx('Ordenar las muestras ({0} {1}) →', st.atributos.length, st.atributos.length === 1 ? tx('descriptor') : tx('descriptores'))}
        </button>
      </div></div>
    );
  }

  // 3) revisión y envío
  if (st.paso === 'revisar') {
    return (
      <div className="min-h-screen py-6 px-4"><div className="max-w-4xl mx-auto">
        {cabecera}
        <div className={caja}>
          <h3 className="text-xl font-bold text-white mb-4">{tx('3. Revisá y enviá')}</h3>
          <div className="space-y-3">
            {st.atributos.map((at, i) => (
              <button key={at.n} onClick={() => upd({ paso: 'rank', i })} className="w-full text-left bg-slate-800/70 hover:bg-slate-700/70 border border-slate-600/60 rounded-xl p-3">
                <p className="text-white font-semibold mb-1">{at.n} <span className="text-xs text-purple-300 font-normal">{tx('(tocá para cambiar)')}</span></p>
                <div className="flex items-center gap-2 flex-wrap text-sm">
                  <span className="text-sky-300">{at.izq || tx('menos')}</span>
                  {textoLinea(muestras, gruposDe(at.n)).map((g, j) => (
                    <span key={j} className={`px-2 py-0.5 rounded font-bold ${g.includes('=') ? 'bg-amber-300 text-amber-900' : 'bg-white text-gray-900'}`}>{g}</span>))}
                  <span className="text-pink-300">{at.der || tx('más')}</span>
                </div>
              </button>))}
          </div>
        </div>
        <div className="space-y-3">
          <button onClick={enviar} className={btnP}>{tx('Enviar sesión ✓')}</button>
          <button onClick={() => upd({ paso: 'desc' })} className={btnS}>{tx('← Cambiar mis descriptores')}</button>
        </div>
      </div></div>
    );
  }

  // 2) ordenar, un descriptor a la vez
  const i = Math.min(st.i, nombres.length - 1);
  const at = st.atributos[i];
  const grupos = gruposDe(at.n);
  const todosIguales = completo(at.n) && grupos.length === 1;
  const siguiente = () => {
    if (!completo(at.n)) { setAviso(tx('Falta ubicar alguna muestra en la línea.')); return; }
    setAviso('');
    if (i + 1 < nombres.length) upd({ i: i + 1 }); else upd({ paso: 'revisar' });
    window.scrollTo(0, 0);
  };
  return (
    <div className="min-h-screen py-6 px-4"><div className="max-w-4xl mx-auto">
      {cabecera}
      <div className={caja}>
        <p className="text-purple-200 text-sm">{tx('2. Ordenar · descriptor {0} de {1}', i + 1, nombres.length)}</p>
        <h3 className="text-3xl font-bold text-white mb-1">{at.n}</h3>
        {at.def && <p className="text-purple-100 text-sm mb-1 italic">{at.def}</p>}
        <p className="text-purple-100 text-sm mb-4">
          {tx('Ordená las muestras en tu mesa y después pasalo acá: arrastrá cada letra a la línea, de')} <b>{at.izq || tx('menos')}</b> {tx('(izquierda)')}
          {' '}{tx('a')} <b>{at.der || tx('más')}</b> {tx('(derecha). Si dos te parecen iguales,')} <b>{tx('apilalas una encima de la otra')}</b>.
          {' '}<span className="text-purple-300">{tx('También podés tocar una letra y después tocar dónde va.')}</span>
        </p>
        <TableroOrden muestras={muestras} grupos={grupos} izq={at.izq} der={at.der}
          setGrupos={g => { setAviso(''); upd(prev => ({ orden: { ...prev.orden, [at.n]: g } })); }} />
        {todosIguales && <p className="text-xs text-amber-300 mt-3">{tx('Pusiste todas las muestras iguales: este descriptor no las diferencia. Si es así, podés quitarlo de tu lista.')}</p>}
        <p className="text-xs text-purple-300 mt-3">{tx('Si te cansás, hacé una pausa entre descriptores: tu avance queda guardado en este dispositivo.')}</p>
      </div>
      {aviso && <p className="mb-3 bg-red-500/90 text-white font-semibold p-3 rounded-xl text-center">{aviso}</p>}
      <div className="space-y-3">
        <button onClick={siguiente} className={btnP}>{i + 1 < nombres.length ? tx('Siguiente descriptor →') : tx('Revisar y enviar →')}</button>
        <div className="grid grid-cols-2 gap-3">
          <button onClick={() => { setAviso(''); i > 0 ? upd({ i: i - 1 }) : upd({ paso: 'desc' }); window.scrollTo(0, 0); }} className={btnS}>{tx('← Anterior')}</button>
          <button onClick={() => upd({ paso: 'desc' })} className={btnS}>{tx('Ver / editar descriptores')}</button>
        </div>
        <div className="flex gap-2">
          <input value={nuevo2} onChange={e => setNuevo2(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && agregar(nuevo2)) setNuevo2(''); }}
            placeholder={tx('¿Encontraste otra diferencia? Agregá un descriptor')} className="flex-1 min-w-0 rounded-lg px-3 py-2 text-gray-900" />
          <button onClick={() => { if (agregar(nuevo2)) setNuevo2(''); }} className="bg-white/15 hover:bg-white/25 text-white font-semibold px-4 rounded-lg border border-white/30">{tx('+ Agregar')}</button>
        </div>
      </div>
    </div></div>
  );
}

// ---- Napping / mapeo proyectivo (Dehlholm, cap. 9): ubicar las muestras en una hoja; cerca = parecidas.
// Posiciones normalizadas 0..1 (x hacia la derecha, y hacia arriba); al guardar se pasan a cm desde la esquina inferior izquierda.
function HojaNapping({ muestras, pos, setPos, hoja, soloVer = false, chica = false, etiquetas }) {
  const H = HOJAS[hoja] || HOJAS.rect;
  const hojaRef = React.useRef(null), bandeja = React.useRef(null);
  const [drag, setDrag] = useState(null);
  const [sel, setSel] = useState(null);
  const ini = React.useRef(null);
  const sueltas = muestras.filter(m => !pos[m.Orden]);
  // tamaño de las fichas según el ancho de la hoja (en el celular la hoja es chica)
  const [anchoHoja, setAnchoHoja] = useState(800);
  useEffect(() => {
    const medir = () => { if (hojaRef.current) setAnchoHoja(hojaRef.current.getBoundingClientRect().width); };
    medir(); window.addEventListener('resize', medir); return () => window.removeEventListener('resize', medir);
  }, []);
  const tam = chica ? 26 : Math.round(Math.max(30, Math.min(46, anchoHoja / 11)));

  // punto de pantalla -> posición normalizada dentro de la hoja (o null si cae afuera)
  const aHoja = (x, y) => {
    const r = hojaRef.current && hojaRef.current.getBoundingClientRect(); if (!r) return null;
    let u = (x - r.left) / r.width, v = 1 - (y - r.top) / r.height;
    const mx = (tam / 2) / r.width, my = (tam / 2) / r.height;
    if (u < -0.05 || u > 1.05 || v < -0.05 || v > 1.05) return null;
    if (H.redonda) {   // dentro del círculo (con margen)
      const cx = u - 0.5, cy = v - 0.5, rmax = 0.5 - Math.max(mx, my), d = Math.hypot(cx, cy);
      if (d > rmax) { u = 0.5 + cx / d * rmax; v = 0.5 + cy / d * rmax; }
    } else { u = Math.min(1 - mx, Math.max(mx, u)); v = Math.min(1 - my, Math.max(my, v)); }
    return { x: u, y: v };
  };
  const enBandeja = (x, y) => { const r = bandeja.current && bandeja.current.getBoundingClientRect(); return r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
  const soltar = (orden, x, y) => {
    if (enBandeja(x, y)) { const p = { ...pos }; delete p[orden]; setPos(p); return; }
    const q = aHoja(x, y); if (q) setPos({ ...pos, [orden]: q });
  };
  const abajo = (e, orden) => { if (soloVer) return; e.preventDefault(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch {} ini.current = { orden, x: e.clientX, y: e.clientY, mov: false }; };
  const mueve = e => { const s = ini.current; if (!s) return; if (!s.mov && Math.hypot(e.clientX - s.x, e.clientY - s.y) < 5) return; s.mov = true; setSel(null); setDrag({ orden: s.orden, x: e.clientX, y: e.clientY }); };
  const arriba = e => {
    const s = ini.current; ini.current = null; if (!s) return;
    if (s.mov) { soltar(s.orden, e.clientX, e.clientY); setDrag(null); return; }
    // modo tocar: con otra muestra elegida, tocar una que ya está en la hoja = poner la elegida ahí, al lado
    if (sel != null && sel !== s.orden && pos[s.orden]) { const q = aHoja(e.clientX + tam * 0.6, e.clientY); if (q) setPos({ ...pos, [sel]: q }); setSel(null); return; }
    setSel(x => (x === s.orden ? null : s.orden));
  };
  const tocarHoja = e => { if (sel == null || soloVer) return; const q = aHoja(e.clientX, e.clientY); if (q) { setPos({ ...pos, [sel]: q }); setSel(null); } };

  const ficha = (m, estilo) => (
    <div key={m.Orden} data-muestra={m.CodigoProducto} onClick={e => e.stopPropagation()}
      onPointerDown={e => abajo(e, m.Orden)} onPointerMove={mueve} onPointerUp={arriba} onPointerCancel={() => { ini.current = null; setDrag(null); }}
      style={{ width: tam, height: tam, touchAction: 'none', ...estilo }}
      className={`select-none ${soloVer ? '' : 'cursor-grab'} rounded-full flex items-center justify-center font-black shadow-lg border-2
        bg-gradient-to-br from-yellow-300 to-orange-500 text-gray-900 ${chica || tam < 40 ? 'text-[10px]' : 'text-sm'}
        ${drag && drag.orden === m.Orden ? 'opacity-30' : ''} ${sel === m.Orden ? 'ring-4 ring-pink-400 border-white' : 'border-orange-600/40'}`}>
      {m.CodigoProducto}
    </div>
  );
  return (
    <div>
      {!soloVer && (
        <div ref={bandeja} onClick={() => { if (sel != null) { const p = { ...pos }; delete p[sel]; setPos(p); setSel(null); } }} data-zona="bandeja"
          className="rounded-2xl border-2 border-dashed border-white/30 p-3 mb-3 min-h-[4.2rem]">
          <p className="text-xs text-purple-200 mb-2">{sueltas.length ? tx('Muestras sin ubicar (en el orden en que las probás) — arrastralas a la hoja') : tx('Todas las muestras están en la hoja ✓ (podés seguir moviéndolas)')}</p>
          <div className="flex flex-wrap gap-2">{sueltas.map(m => ficha(m))}</div>
        </div>
      )}
      <div className="mx-auto" style={{ maxWidth: H.redonda ? 520 : H.alto === H.ancho ? 560 : 900 }}>
        <div ref={hojaRef} onClick={tocarHoja} data-zona="hoja"
          className={`relative w-full bg-white shadow-inner border-2 ${H.redonda ? 'rounded-full' : 'rounded-md'} ${sel != null ? 'border-pink-400 cursor-crosshair' : 'border-gray-300'}`}
          style={{ aspectRatio: `${H.ancho} / ${H.alto}` }}>
          {muestras.filter(m => pos[m.Orden]).map(m => ficha(m, {
            position: 'absolute', left: `${pos[m.Orden].x * 100}%`, top: `${(1 - pos[m.Orden].y) * 100}%`, transform: 'translate(-50%, -50%)' }))}
          {etiquetas && muestras.filter(m => pos[m.Orden] && etiquetas[m.Orden]).map(m => (
            <div key={'e' + m.Orden} className="absolute text-[10px] leading-tight text-gray-600 pointer-events-none max-w-[7rem]"
              style={{ left: `${pos[m.Orden].x * 100}%`, top: `${(1 - pos[m.Orden].y) * 100}%`, transform: `translate(-50%, ${tam / 2 + 2}px)` }}>{etiquetas[m.Orden]}</div>))}
        </div>
      </div>
      {sel != null && <p className="text-xs text-pink-200 mt-2">{tx('Muestra elegida: tocá el lugar de la hoja donde va, o la bandeja para sacarla.')}</p>}
      {drag && (
        <div className="fixed z-50 pointer-events-none rounded-full flex items-center justify-center font-black text-sm shadow-2xl bg-gradient-to-br from-yellow-300 to-orange-500 text-gray-900 border-2 border-white"
          style={{ width: 52, height: 52, left: drag.x - 26, top: drag.y - 26 }}>{(muestras.find(m => m.Orden === drag.orden) || {}).CodigoProducto}</div>
      )}
    </div>
  );
}

function SesionNapping({ eid, estudio, valuador, rein = 0, quien = tx('Panelista {0}', valuador), sesion, muestras, pendientes, cerrado, setCerrado, alTerminar, salir }) {
  const cfg = estudio.napping || { hoja: 'rect', tareas: ['Global'], palabras: 'opcional' };
  const H = HOJAS[cfg.hoja] || HOJAS.rect;
  const tareas = cfg.tareas && cfg.tareas.length ? cfg.tareas : ['Global'];
  const conPalabras = cfg.palabras !== 'no';
  const clave = `pf_nap_${eid}_${estudio.reinicio || 0}.${rein}_${valuador}_${sesion.Sesion}`;
  const [st, setSt] = useState(() => LS.get(clave, null) || { t: 0, paso: 'mapa', pos: {}, pal: {} });
  const [aviso, setAviso] = useState('');
  const [nueva, setNueva] = useState({});
  useEffect(() => { LS.set(clave, st); }, [st]);
  const upd = c => setSt(prev => ({ ...prev, ...(typeof c === 'function' ? c(prev) : c) }));
  const tarea = tareas[Math.min(st.t, tareas.length - 1)];
  const pos = st.pos[tarea] || {};
  const pal = st.pal[tarea] || {};
  const ideas = useMemo(() => {
    const p = parsearDescriptores((estudio.sugerencias || []).join('\n'));
    return p.claves.length ? [...new Set(p.estructura ? p.estructura.filter(i => i.t === 'a').map(i => i.n) : p.claves)].sort((a, b) => a.localeCompare(b, 'es')) : [];
  }, [estudio]);
  const propias = [...new Set(Object.values(st.pal).flatMap(t => Object.values(t).flat()))].sort((a, b) => a.localeCompare(b, 'es'));

  const setPos = p => { setAviso(''); upd(prev => ({ pos: { ...prev.pos, [tarea]: p } })); };
  const agregarPalabra = (orden, txt) => {
    const ws = String(txt || '').split(/[,;\n]/).map(w => w.replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 40)).filter(Boolean);
    if (!ws.length) return;
    setAviso('');
    upd(prev => { const t = { ...(prev.pal[tarea] || {}) }; t[orden] = [...new Set([...(t[orden] || []), ...ws])].slice(0, 12); return { pal: { ...prev.pal, [tarea]: t } }; });
    setNueva(n => ({ ...n, [orden]: '' }));
  };
  const quitarPalabra = (orden, w) => upd(prev => { const t = { ...(prev.pal[tarea] || {}) }; t[orden] = (t[orden] || []).filter(x => x !== w); return { pal: { ...prev.pal, [tarea]: t } }; });

  const r1 = x => Math.round(x * 10) / 10;
  const enviar = () => {
    const def = {};
    const payload = muestras.map(m => {
      const valores = {};
      tareas.forEach(t => { const p = (st.pos[t] || {})[m.Orden]; valores[claveX(t)] = r1(p.x * H.ancho); valores[claveY(t)] = r1(p.y * H.alto); });
      return { Orden: m.Orden, CodigoProducto: m.CodigoProducto, valores };
    });
    // palabras: por muestra, guardadas en def (una entrada por tarea: "pal1; pal2")
    const porMuestra = {};
    muestras.forEach(m => { const d = {}; tareas.forEach(t => { const w = ((st.pal[t] || {})[m.Orden] || []); if (w.length) d[t] = w.join('; '); }); porMuestra[m.Orden] = d; });
    datos.guardarFlash(eid, { Sesion: sesion.Sesion, Valuador: valuador, atributos: [],
      muestras: payload.map(p => ({ ...p, def: porMuestra[p.Orden] })), def: null })
      .catch(e => { if (e && e.code === 'permission-denied') setCerrado(true); });
    try { localStorage.removeItem(clave); } catch {}
    alTerminar(muestras.map(m => m.Orden));
  };

  const caja = 'bg-white/10 backdrop-blur-lg rounded-2xl p-5 mb-5 border border-white/20';
  const btnP = 'w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-bold py-4 rounded-xl shadow-2xl text-lg disabled:opacity-40';
  const btnS = 'w-full bg-white/10 hover:bg-white/20 border-2 border-white/30 text-white font-semibold py-3 rounded-xl';
  const cabecera = (
    <div className={caja}>
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="text-xl font-bold text-white">{quien} · {tx('Sesión')} {sesion.Sesion.replace(/^S/, '')}</h2>
          <p className="text-purple-200">{tx('Napping ·')} {muestras.length} {tx('muestras')}{tareas.length > 1 ? tx(' · hoja {0} de {1}', st.t + 1, tareas.length) : ''}</p>
          <div className="mt-1"><EstadoNube pendientes={pendientes} oscuro /></div>
        </div>
        <button onClick={salir} className="text-sm text-purple-200 hover:text-white underline">{tx('Pausa / salir (queda guardado)')}</button>
      </div>
      {cerrado && <p className="text-sm bg-red-50 text-red-700 p-3 rounded-lg mb-3">{tx('Este estudio fue cerrado por el administrador: las respuestas nuevas no se pueden guardar.')}</p>}
      <p className="text-purple-100 text-sm mb-1">{tx('Probá las muestras')} <b>{tx('en este orden')}</b>:</p>
      <div className="flex flex-wrap items-center gap-1">
        {muestras.map((m, i) => <React.Fragment key={m.Orden}>{i > 0 && <span className="text-purple-300">→</span>}
          <span className="bg-gradient-to-br from-yellow-300 to-orange-500 text-gray-900 font-black text-sm px-2 py-1 rounded-lg">{m.CodigoProducto}</span></React.Fragment>)}
      </div>
    </div>
  );

  if (st.paso === 'revisar') {
    return (
      <div className="min-h-screen py-6 px-4"><div className="max-w-4xl mx-auto">
        {cabecera}
        <div className={caja}>
          <h3 className="text-xl font-bold text-white mb-3">{tx('Revisá y enviá')}</h3>
          {tareas.map((t, i) => (
            <div key={t} className="mb-4">
              {tareas.length > 1 && <p className="text-white font-semibold mb-1">{t} <button onClick={() => upd({ t: i, paso: 'mapa' })} className="text-xs text-purple-300 underline ml-2">cambiar</button></p>}
              <HojaNapping muestras={muestras} pos={st.pos[t] || {}} setPos={() => {}} hoja={cfg.hoja} soloVer
                etiquetas={Object.fromEntries(muestras.map(m => [m.Orden, ((st.pal[t] || {})[m.Orden] || []).join(', ')]))} />
            </div>))}
        </div>
        <div className="space-y-3">
          <button onClick={enviar} className={btnP}>{tx('Enviar sesión ✓')}</button>
          <button onClick={() => upd({ paso: conPalabras ? 'palabras' : 'mapa', t: tareas.length - 1 })} className={btnS}>{tx('← Volver')}</button>
        </div>
      </div></div>
    );
  }

  const completo = muestras.every(m => pos[m.Orden]);
  const siguienteTarea = () => { if (st.t + 1 < tareas.length) upd({ t: st.t + 1, paso: 'mapa' }); else upd({ paso: 'revisar' }); window.scrollTo(0, 0); };

  if (st.paso === 'palabras') {
    const faltan = cfg.palabras === 'obligatorio' ? muestras.filter(m => !(pal[m.Orden] || []).length) : [];
    return (
      <div className="min-h-screen py-6 px-4"><div className="max-w-4xl mx-auto">
        {cabecera}
        <div className={caja}>
          <h3 className="text-xl font-bold text-white mb-1">{tareas.length > 1 ? `${tarea}: ` : ''}{tx('palabras para cada muestra')}</h3>
          <p className="text-purple-100 text-sm mb-3">
            {tx('Escribí algunas palabras que describan cada muestra (lo que te llevó a ubicarla ahí).')} {cfg.palabras === 'obligatorio' ? tx('Al menos una por muestra.') : tx('Son opcionales.')}
            {' '}Separalas con coma o apretá Enter.
          </p>
          <HojaNapping muestras={muestras} pos={pos} setPos={() => {}} hoja={cfg.hoja} soloVer chica
            etiquetas={Object.fromEntries(muestras.map(m => [m.Orden, (pal[m.Orden] || []).join(', ')]))} />
          <div className="grid sm:grid-cols-2 gap-3 mt-4">
            {muestras.map(m => (
              <div key={m.Orden} data-palabras={m.CodigoProducto} className={`rounded-xl p-3 bg-slate-800/70 border ${aviso && faltan.includes(m) ? 'border-red-400' : 'border-slate-600/60'}`}>
                <div className="flex items-center gap-2 mb-2">
                  <span className="bg-gradient-to-br from-yellow-300 to-orange-500 text-gray-900 font-black text-sm px-2 py-1 rounded-lg">{m.CodigoProducto}</span>
                  <div className="flex flex-wrap gap-1">{(pal[m.Orden] || []).map(w => (
                    <button key={w} onClick={() => quitarPalabra(m.Orden, w)} className="text-xs bg-pink-500 text-white rounded-full px-2 py-0.5" title={tx('Quitar')}>{w} ✕</button>))}</div>
                </div>
                <input value={nueva[m.Orden] || ''} onChange={e => setNueva(n => ({ ...n, [m.Orden]: e.target.value }))}
                  onKeyDown={e => { if (e.key === 'Enter') agregarPalabra(m.Orden, nueva[m.Orden]); }} onBlur={() => agregarPalabra(m.Orden, nueva[m.Orden])}
                  placeholder={tx('ej: frutado, suave')} className="w-full rounded-lg px-3 py-2 text-sm text-gray-900" list={`pal-${m.Orden}`} />
                <datalist id={`pal-${m.Orden}`}>{[...new Set([...propias, ...ideas])].map(w => <option key={w} value={w} />)}</datalist>
              </div>))}
          </div>
          {ideas.length > 0 && (
            <details className="mt-3"><summary className="text-xs text-purple-200 cursor-pointer">{tx('Lista de ayuda')}</summary>
              <p className="text-xs text-purple-100 mt-1">{ideas.join(' · ')}</p></details>)}
        </div>
        {aviso && <p className="mb-3 bg-red-500/90 text-white font-semibold p-3 rounded-xl text-center">{aviso}</p>}
        <div className="space-y-3">
          <button onClick={() => { if (faltan.length) { setAviso(tx('Falta al menos una palabra para: ') + faltan.map(m => m.CodigoProducto).join(', ')); return; } setAviso(''); siguienteTarea(); }} className={btnP}>
            {st.t + 1 < tareas.length ? tx('Seguir con: {0} →', tareas[st.t + 1]) : tx('Revisar y enviar →')}</button>
          <button onClick={() => upd({ paso: 'mapa' })} className={btnS}>{tx('← Volver a la hoja')}</button>
        </div>
      </div></div>
    );
  }

  // hoja
  return (
    <div className="min-h-screen py-6 px-4"><div className="max-w-5xl mx-auto">
      {cabecera}
      <div className={caja}>
        <h3 className="text-2xl font-bold text-white mb-1">{tarea === 'Global' ? tx('Ubicá las muestras en la hoja') : tx('Napping parcial: {0}', tarea)}</h3>
        <p className="text-purple-100 text-sm mb-3">
          {tx('Probá las muestras de a una, en el orden indicado, y ubicalas en la hoja: dos muestras que te parecen')} <b>{tx('parecidas, cerca')}</b>;
          {' '}<b>{tx('distintas, lejos')}</b>. {tarea === 'Global' ? tx('El criterio lo decidís vos: no hay respuestas incorrectas.') : <>{tx('Fijate')} <b>{tx('solo en:')} {tarea.toLowerCase()}</b>.</>}
          {' '}{tx('Podés mover las muestras y volver a probarlas todas las veces que quieras hasta terminar. Usá toda la hoja.')}
          {' '}<span className="text-purple-300">{tx('También podés tocar una muestra y después tocar el lugar.')}</span>
        </p>
        <HojaNapping muestras={muestras} pos={pos} setPos={setPos} hoja={cfg.hoja} />
      </div>
      {aviso && <p className="mb-3 bg-red-500/90 text-white font-semibold p-3 rounded-xl text-center">{aviso}</p>}
      <div className="space-y-3">
        <button onClick={() => { if (!completo) { setAviso(tx('Falta ubicar alguna muestra en la hoja.')); return; } setAviso(''); if (conPalabras) { upd({ paso: 'palabras' }); window.scrollTo(0, 0); } else siguienteTarea(); }} className={btnP}>
          {conPalabras ? tx('Listo, agregar palabras →') : st.t + 1 < tareas.length ? tx('Seguir con: {0} →', tareas[st.t + 1]) : tx('Revisar y enviar →')}</button>
        {st.t > 0 && <button onClick={() => upd({ t: st.t - 1, paso: conPalabras ? 'palabras' : 'mapa' })} className={btnS}>{tx('← Hoja anterior')}</button>}
      </div>
    </div></div>
  );
}

// ---- Ranking (ISO 8587): todas las muestras juntas; el panelista las ordena por preferencia o por intensidad de un atributo
function consignaRanking(cfg) {
  return cfg && cfg.tipo === 'intensidad'
    ? { titulo: tx('Ordená las muestras según su {0}', cfg.atributo || tx('intensidad')), arriba: tx('Menos {0}', cfg.atributo || ''), abajo: tx('Más {0}', cfg.atributo || ''),
        texto: tx('Probá todas las muestras y ordenalas de la que tiene') }
    : { titulo: tx('Ordená las muestras según cuánto te gustan'), arriba: tx('La que más me gusta'), abajo: tx('La que menos me gusta'), texto: null };
}
function SesionRanking({ eid, estudio, valuador, rein = 0, quien = tx('Panelista {0}', valuador), sesion, muestras, pendientes, cerrado, setCerrado, alTerminar, salir }) {
  const cfg = estudio.ranking || { tipo: 'preferencia' };
  const C = consignaRanking(cfg);
  const clave = `pf_rank_${eid}_${estudio.reinicio || 0}.${rein}_${valuador}_${sesion.Sesion}`;
  const [orden, setOrden] = useState(() => (LS.get(clave, null) || []).filter(o => muestras.some(m => m.Orden === o)));
  const [aviso, setAviso] = useState('');
  useEffect(() => { LS.set(clave, orden); }, [orden]);
  const porOrden = useMemo(() => Object.fromEntries(muestras.map(m => [m.Orden, m])), [muestras]);
  const sueltas = muestras.filter(m => !orden.includes(m.Orden));
  const mover = (i, d) => setOrden(o => { const n = [...o]; const j = i + d; if (j < 0 || j >= n.length) return o; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const enviar = () => {
    if (sueltas.length) return setAviso(tx('Falta ubicar: {0}', sueltas.map(m => m.CodigoProducto).join(', ')));
    const payload = orden.map((o, i) => ({ Orden: o, CodigoProducto: porOrden[o].CodigoProducto, valores: { Rango: i + 1 }, def: null }));
    datos.guardarFlash(eid, { Sesion: sesion.Sesion, Valuador: valuador, atributos: [], muestras: payload, def: null })
      .catch(e => { if (e && e.code === 'permission-denied') setCerrado(true); });
    try { localStorage.removeItem(clave); } catch {}
    alTerminar(muestras.map(m => m.Orden));
  };
  const caja = 'bg-white/10 backdrop-blur-lg rounded-2xl p-5 mb-5 border border-white/20';
  const ficha = 'bg-gradient-to-br from-yellow-300 to-orange-500 text-gray-900 font-black rounded-xl shadow';
  const flecha = 'w-10 h-10 rounded-lg bg-white/15 hover:bg-white/25 text-white text-lg disabled:opacity-25';
  return (
    <div className="min-h-screen py-6 px-4"><div className="max-w-2xl mx-auto">
      <div className={caja}>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-xl font-bold text-white">{quien} · {tx('Sesión')} {sesion.Sesion.replace(/^S/, '')}</h2>
            <p className="text-purple-200">{tx('Ranking ·')} {muestras.length} {tx('muestras')}</p>
            <div className="mt-1"><EstadoNube pendientes={pendientes} oscuro /></div>
          </div>
          <button onClick={salir} className="text-sm text-purple-200 hover:text-white underline">{tx('Pausa / salir (queda guardado)')}</button>
        </div>
        {cerrado && <p className="text-sm bg-red-50 text-red-700 p-3 rounded-lg mb-3">{tx('Este estudio fue cerrado por el administrador: las respuestas nuevas no se pueden guardar.')}</p>}
        <p className="text-purple-100 text-sm mb-1">{tx('Probá primero las muestras')} <b>{tx('en este orden')}</b>{tx('; después podés volver a probar las que quieras:')}</p>
        <div className="flex flex-wrap items-center gap-1">
          {muestras.map((m, i) => <React.Fragment key={m.Orden}>{i > 0 && <span className="text-purple-300">→</span>}<span className={ficha + ' text-sm px-2 py-1'}>{m.CodigoProducto}</span></React.Fragment>)}
        </div>
      </div>
      <div className={caja} data-ranking>
        <h3 className="text-2xl font-bold text-white mb-1">{C.titulo}</h3>
        <p className="text-purple-100 text-sm mb-4">
          {C.texto ? <>{C.texto} <b>{tx('menos')}</b> {tx('a la que tiene')} <b>{tx('más')}</b> {cfg.atributo}. </> : <>{tx('Ordenalas de la que')} <b>{tx('más te gusta')}</b> {tx('a la que')} <b>{tx('menos te gusta')}</b>. </>}
          {tx('Tocá las muestras en ese orden; después podés moverlas con las flechas. No puede haber empates.')}</p>
        {sueltas.length > 0 && (
          <div className="rounded-2xl border-2 border-dashed border-white/30 p-3 mb-4" data-sin-ordenar>
            <p className="text-xs text-purple-200 mb-2">{orden.length ? tx('Tocá la que sigue:') : tx('Tocá primero la que va en el 1.er lugar:')}</p>
            <div className="flex flex-wrap gap-2">{sueltas.map(m => (
              <button key={m.Orden} onClick={() => { setAviso(''); setOrden(o => [...o, m.Orden]); }} data-rk-muestra={m.CodigoProducto}
                className={ficha + ' w-16 h-16 text-lg hover:scale-105 transition-transform'}>{m.CodigoProducto}</button>))}</div>
          </div>)}
        {orden.length > 0 && <>
          <p className="text-xs font-semibold text-emerald-200 mb-1">▲ {C.arriba}</p>
          <ol className="space-y-2" data-orden-ranking>{orden.map((o, i) => (
            <li key={o} className="flex items-center gap-3 rounded-xl bg-slate-800/70 border border-slate-600/60 p-2" data-rango={i + 1}>
              <span className="w-10 text-center text-white font-black text-xl">{tx('{0}.º', i + 1)}</span>
              <span className={ficha + ' px-3 py-2 text-lg'}>{porOrden[o].CodigoProducto}</span>
              <span className="ml-auto flex gap-1">
                <button onClick={() => mover(i, -1)} disabled={i === 0} className={flecha} aria-label={tx('Subir')}>↑</button>
                <button onClick={() => mover(i, 1)} disabled={i === orden.length - 1} className={flecha} aria-label={tx('Bajar')}>↓</button>
                <button onClick={() => setOrden(x => x.filter(y => y !== o))} className={flecha} aria-label={tx('Sacar')} data-sacar>✕</button>
              </span>
            </li>))}</ol>
          <p className="text-xs font-semibold text-rose-200 mt-1">▼ {C.abajo}</p>
        </>}
      </div>
      {aviso && <p className="mb-3 bg-red-500/90 text-white font-semibold p-3 rounded-xl text-center">{aviso}</p>}
      <button onClick={enviar} disabled={!orden.length} data-enviar-ranking
        className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-bold py-4 rounded-xl shadow-2xl text-lg disabled:opacity-40">{tx('Enviar sesión ✓')}</button>
    </div></div>
  );
}

// =====================================================================
// Imágenes como estímulos (por ahora en Sorting): se achican en el navegador a JPEG de hasta 1000 px y ~350 kB
// y se guardan en Firestore (estudios/{id}/publico/img_{x}); no hace falta Firebase Storage (plan Spark).
// =====================================================================
const MAX_IMAGENES = 60;
const idImagen = () => Math.random().toString(36).slice(2, 10);
const nombreDeArchivo = n => String(n).replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
async function prepararImagen(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => mal(new Error(tx('No se pudo leer la imagen “{0}”.', file.name))); i.src = url; });
    let lado = 1000, q = 0.82, data = '';
    for (let k = 0; k < 10; k++) {
      const e = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.naturalWidth * e)); c.height = Math.max(1, Math.round(img.naturalHeight * e));
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      data = c.toDataURL('image/jpeg', q);
      if (data.length <= 480000) break;
      if (q > 0.62) q -= 0.1; else lado = Math.round(lado * 0.8);
    }
    return data;
  } finally { URL.revokeObjectURL(url); }
}

// lista de imágenes del formulario: miniatura, nombre (= nombre del producto en los resultados) y quitar
function EditorImagenes({ imgs, setImgs, cargando, setMsg }) {
  const [subiendo, setSubiendo] = useState(0);
  const [sobre, setSobre] = useState(false);
  const entrada = useRef(null);
  const agregar = async files => {
    const lista = [...files].filter(f => /^image\//.test(f.type));
    if (!lista.length) return;
    const lugar = MAX_IMAGENES - imgs.length;
    if (lista.length > lugar) setMsg({ t: 'error', m: tx('Máximo {0} imágenes por estudio.', MAX_IMAGENES) });
    setSubiendo(Math.min(lista.length, lugar));
    const nuevas = [];
    for (const f of lista.slice(0, Math.max(0, lugar))) {
      try { nuevas.push({ id: idImagen(), nombre: nombreDeArchivo(f.name), data: await prepararImagen(f), nueva: true }); }
      catch (e) { setMsg({ t: 'error', m: textoError(e) }); }
      setSubiendo(n => n - 1);
    }
    setImgs(prev => [...prev, ...nuevas]);
  };
  const nombres = imgs.map(i => i.nombre.trim());
  const repetido = n => n && nombres.filter(x => x === n).length > 1;
  const kb = Math.round(imgs.reduce((s, i) => s + i.data.length * 0.75, 0) / 1024);
  return (
    <div data-editor-imagenes>
      <div onDragOver={e => { e.preventDefault(); setSobre(true); }} onDragLeave={() => setSobre(false)}
        onDrop={e => { e.preventDefault(); setSobre(false); agregar(e.dataTransfer.files); }}
        className={`rounded-xl border-2 border-dashed p-3 ${sobre ? 'border-purple-500 bg-purple-50' : 'border-gray-300'}`}>
        {cargando ? <p className="text-sm text-gray-500 p-4 text-center">{tx('Cargando imágenes…')}</p> : <>
          {imgs.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3">
              {imgs.map((im, i) => (
                <div key={im.id} className="rounded-lg border bg-white p-1.5" data-imagen={i + 1}>
                  <div className="relative">
                    <img src={im.data} alt="" className="w-full h-24 object-cover rounded" />
                    <button type="button" onClick={() => setImgs(prev => prev.filter(x => x.id !== im.id))} title={tx('Quitar')}
                      className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/60 text-white text-xs hover:bg-red-600">✕</button>
                  </div>
                  <input value={im.nombre} maxLength={60} onChange={e => { const v = e.target.value; setImgs(prev => prev.map(x => x.id === im.id ? { ...x, nombre: v } : x)); }}
                    className={`mt-1 w-full text-xs border rounded px-1.5 py-1 ${!im.nombre.trim() || repetido(im.nombre.trim()) ? 'border-red-400 bg-red-50' : ''}`} aria-label={tx('Nombre de la imagen')} />
                </div>))}
            </div>)}
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => entrada.current.click()} disabled={subiendo > 0 || imgs.length >= MAX_IMAGENES}
              className="bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-sm font-semibold px-4 py-2 rounded-lg">{subiendo > 0 ? tx('Preparando {0}…', subiendo) : tx('+ Agregar imágenes')}</button>
            <input ref={entrada} type="file" accept="image/*" multiple className="hidden" data-subir-imagenes onChange={e => { agregar(e.target.files); e.target.value = ''; }} />
            <span className="text-xs text-gray-500">{imgs.length ? tx('{0} imágenes · {1} kB en total', imgs.length, kb.toLocaleString(loc())) : tx('o arrastralas acá (JPG, PNG…)')}</span>
          </div>
        </>}
      </div>
      <p className="text-xs text-gray-500 mt-1">{tx('El nombre de cada imagen es el nombre del producto en los resultados; los panelistas no lo ven. Se achican a 1000 px para que carguen rápido en el celular.')}</p>
    </div>);
}

// imágenes de un estudio para los panelistas: { código de muestra: dataURL }
function useImagenesSorting(eid, activo, codigos) {
  const [imgs, setImgs] = useState(activo ? null : {});
  const [error, setError] = useState(null);
  useEffect(() => {
    if (!activo) return;
    let vivo = true;
    (async () => {
      try {
        const mapa = await datos.imagenesPublicas(eid);
        const ids = [...new Set(codigos.map(c => mapa[c]).filter(Boolean))];
        const data = Object.fromEntries(await Promise.all(ids.map(async id => [id, await datos.leerImagen(eid, id)])));
        if (vivo) setImgs(Object.fromEntries(codigos.map(c => [c, data[mapa[c]] || null])));
      } catch (e) { if (vivo) setError(e); }
    })();
    return () => { vivo = false; };
  }, [eid, activo]);
  return { imgs, error };
}

// imágenes de un estudio para el administrador: { nombre del producto: dataURL } (null si no usa imágenes)
function useFotosEstudio(eid, est, priv) {
  const [fotos, setFotos] = useState(null);
  const ids = (est.sorting && est.sorting.imagenes && priv.parametros && priv.parametros.imagenes) || null;
  useEffect(() => {
    if (!ids) return;
    let vivo = true;
    Promise.all(Object.entries(ids).map(async ([v, id]) => [v, await datos.leerImagen(eid, id)])).then(l => { if (vivo) setFotos(Object.fromEntries(l.filter(x => x[1]))); }).catch(() => {});
    return () => { vivo = false; };
  }, [eid]);
  return fotos;
}

// ver una imagen en grande (tocar afuera, ✕ o Esc para cerrar)
function VisorImagen({ src, cerrar }) {
  useEffect(() => { const f = e => { if (e.key === 'Escape') cerrar(); }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);
  return (
    <div className="fixed inset-0 z-[70] bg-black/85 flex items-center justify-center p-3" onClick={cerrar} data-visor-imagen>
      <img src={src} alt="" className="max-w-full max-h-full rounded-lg shadow-2xl" />
      <button type="button" onClick={cerrar} className="absolute top-3 right-3 w-11 h-11 rounded-full bg-white/90 text-gray-900 text-xl font-bold">✕</button>
    </div>);
}

// ---- Sorting (agrupamiento libre; Chollet, Valentin y Abdi): todas las copas juntas; el panelista arma grupos
// de muestras parecidas (con el criterio que quiera) y, opcionalmente, describe cada grupo con palabras.
function SesionSorting({ eid, estudio, valuador, rein = 0, quien = tx('Panelista {0}', valuador), sesion, muestras, pendientes, cerrado, setCerrado, alTerminar, salir }) {
  const cfg = estudio.sorting || { palabras: 'opcional' };
  const conPalabras = cfg.palabras !== 'no';
  const conImg = !!cfg.imagenes;
  const { imgs: fotos, error: errorFotos } = useImagenesSorting(eid, conImg, muestras.map(m => m.CodigoProducto));
  const [ver, setVer] = useState(null);
  const clave = `pf_sort_${eid}_${estudio.reinicio || 0}.${rein}_${valuador}_${sesion.Sesion}`;
  const [st, setSt] = useState(() => LS.get(clave, null) || { paso: 'agrupar', grupos: [], sig: 1, pal: {} });
  const [aviso, setAviso] = useState('');
  const [sel, setSel] = useState(null);
  const [drag, setDrag] = useState(null);
  const [nueva, setNueva] = useState({});
  const ini = React.useRef(null);
  useEffect(() => { LS.set(clave, st); }, [st]);
  const upd = c => setSt(prev => ({ ...prev, ...(typeof c === 'function' ? c(prev) : c) }));
  const porOrden = useMemo(() => Object.fromEntries(muestras.map(m => [m.Orden, m])), [muestras]);
  const ubicadas = new Set(st.grupos.flatMap(g => g.m));
  const sueltas = muestras.filter(m => !ubicadas.has(m.Orden));
  const grupoDe = o => (st.grupos.find(g => g.m.includes(o)) || {}).id;
  const ideas = useMemo(() => {
    const p = parsearDescriptores((estudio.sugerencias || []).join('\n'));
    return p.claves.length ? [...new Set(p.estructura ? p.estructura.filter(i => i.t === 'a').map(i => i.n) : p.claves)].sort((a, b) => a.localeCompare(b, 'es')) : [];
  }, [estudio]);
  const propias = [...new Set(Object.values(st.pal).flat())].sort((a, b) => a.localeCompare(b, 'es'));

  const mover = (orden, destino) => {
    setAviso('');
    upd(prev => {
      let g = prev.grupos.map(x => ({ ...x, m: x.m.filter(o => o !== orden) })), sig = prev.sig;
      if (destino === 'nuevo') g.push({ id: sig++, m: [orden] });
      else if (destino !== 'bandeja') { const x = g.find(y => String(y.id) === String(destino)); if (x) x.m.push(orden); }
      g = g.filter(x => x.m.length);
      const vivos = new Set(g.map(x => x.id)); const pal = Object.fromEntries(Object.entries(prev.pal).filter(([k]) => vivos.has(Number(k))));
      return { grupos: g, sig, pal };
    });
  };
  const destinoEn = (x, y) => { const el = document.elementFromPoint(x, y); const z = el && el.closest('[data-destino]'); return z ? z.getAttribute('data-destino') : null; };
  const abajo = (e, orden) => { e.preventDefault(); e.stopPropagation(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch {} ini.current = { orden, x: e.clientX, y: e.clientY, mov: false }; };
  const mueve = e => { const s = ini.current; if (!s) return; if (!s.mov && Math.hypot(e.clientX - s.x, e.clientY - s.y) < 5) return; s.mov = true; setSel(null); setDrag({ orden: s.orden, x: e.clientX, y: e.clientY, sobre: destinoEn(e.clientX, e.clientY) }); };
  const arriba = e => {
    e.stopPropagation();
    const s = ini.current; ini.current = null; if (!s) return;
    if (s.mov) { const d = destinoEn(e.clientX, e.clientY); setDrag(null); if (d) mover(s.orden, d); return; }
    // modo tocar: con otra copa elegida, tocar una copa ya agrupada = poner la elegida en ese grupo
    if (sel != null && sel !== s.orden && grupoDe(s.orden) != null) { mover(sel, grupoDe(s.orden)); setSel(null); return; }
    setSel(x => (x === s.orden ? null : s.orden));
  };
  const tocarZona = d => { if (sel == null) return; mover(sel, d); setSel(null); };

  const copa = m => conImg ? (
    <div key={m.Orden} data-muestra={m.CodigoProducto}
      onPointerDown={e => abajo(e, m.Orden)} onPointerMove={mueve} onPointerUp={arriba} onPointerCancel={() => { ini.current = null; setDrag(null); }}
      onClick={e => e.stopPropagation()} style={{ touchAction: 'none' }}
      className={`relative select-none cursor-grab w-[5.5rem] h-[5.5rem] sm:w-28 sm:h-28 rounded-xl overflow-hidden shadow-lg border-2 bg-white
        ${drag && drag.orden === m.Orden ? 'opacity-30' : ''} ${sel === m.Orden ? 'ring-4 ring-pink-400 border-white' : 'border-white/40'}`}>
      {fotos && fotos[m.CodigoProducto] ? <img src={fotos[m.CodigoProducto]} alt="" draggable={false} className="w-full h-full object-cover pointer-events-none" /> : <div className="w-full h-full bg-slate-200 animate-pulse" />}
      <button type="button" aria-label={tx('Ver en grande')} data-ver-imagen
        onPointerDown={e => e.stopPropagation()} onPointerUp={e => e.stopPropagation()} onClick={e => { e.stopPropagation(); if (fotos && fotos[m.CodigoProducto]) setVer(fotos[m.CodigoProducto]); }}
        className="absolute bottom-1 right-1 w-8 h-8 rounded-full bg-black/55 text-white text-sm flex items-center justify-center">🔍</button>
    </div>
  ) : (
    <div key={m.Orden} data-muestra={m.CodigoProducto}
      onPointerDown={e => abajo(e, m.Orden)} onPointerMove={mueve} onPointerUp={arriba} onPointerCancel={() => { ini.current = null; setDrag(null); }}
      onClick={e => e.stopPropagation()} style={{ touchAction: 'none' }}
      className={`select-none cursor-grab w-14 h-14 rounded-full flex items-center justify-center font-black text-sm shadow-lg border-2 bg-gradient-to-br from-yellow-300 to-orange-500 text-gray-900
        ${drag && drag.orden === m.Orden ? 'opacity-30' : ''} ${sel === m.Orden ? 'ring-4 ring-pink-400 border-white' : 'border-orange-600/40'}`}>{m.CodigoProducto}</div>
  );
  const resaltar = d => (drag && drag.sobre === String(d)) || (sel != null && !drag);

  const agregarPalabra = (gid, txt) => {
    const ws = String(txt || '').split(/[,;\n]/).map(w => w.replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 40)).filter(Boolean);
    if (!ws.length) return; setAviso('');
    upd(prev => ({ pal: { ...prev.pal, [gid]: [...new Set([...(prev.pal[gid] || []), ...ws])].slice(0, 12) } }));
    setNueva(n => ({ ...n, [gid]: '' }));
  };
  const quitarPalabra = (gid, w) => upd(prev => ({ pal: { ...prev.pal, [gid]: (prev.pal[gid] || []).filter(x => x !== w) } }));

  const enviar = () => {
    const payload = [];
    st.grupos.forEach((g, i) => g.m.forEach(o => {
      const w = st.pal[g.id] || [];
      payload.push({ Orden: o, CodigoProducto: porOrden[o].CodigoProducto, valores: { Grupo: i + 1 }, def: w.length ? { Palabras: w.join('; ') } : null });
    }));
    datos.guardarFlash(eid, { Sesion: sesion.Sesion, Valuador: valuador, atributos: [], muestras: payload, def: null })
      .catch(e => { if (e && e.code === 'permission-denied') setCerrado(true); });
    try { localStorage.removeItem(clave); } catch {}
    alTerminar(muestras.map(m => m.Orden));
  };

  const caja = 'bg-white/10 backdrop-blur-lg rounded-2xl p-5 mb-5 border border-white/20';
  const btnP = 'w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-bold py-4 rounded-xl shadow-2xl text-lg disabled:opacity-40';
  const btnS = 'w-full bg-white/10 hover:bg-white/20 border-2 border-white/30 text-white font-semibold py-3 rounded-xl';
  const etiquetaCopa = o => conImg
    ? <button type="button" key={o} onClick={() => fotos && fotos[porOrden[o].CodigoProducto] && setVer(fotos[porOrden[o].CodigoProducto])} className="w-12 h-12 rounded-lg overflow-hidden border border-white/40 bg-white">
        {fotos && fotos[porOrden[o].CodigoProducto] && <img src={fotos[porOrden[o].CodigoProducto]} alt="" className="w-full h-full object-cover" />}</button>
    : <span key={o} className="bg-gradient-to-br from-yellow-300 to-orange-500 text-gray-900 font-black text-sm px-2 py-1 rounded-lg">{porOrden[o].CodigoProducto}</span>;
  const visor = ver && <VisorImagen src={ver} cerrar={() => setVer(null)} />;
  const cabecera = (
    <div className={caja}>
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="text-xl font-bold text-white">{quien} · {tx('Sesión')} {sesion.Sesion.replace(/^S/, '')}</h2>
          <p className="text-purple-200">{tx('Sorting ·')} {muestras.length} {conImg ? tx('imágenes') : tx('muestras')}</p>
          <div className="mt-1"><EstadoNube pendientes={pendientes} oscuro /></div>
        </div>
        <button onClick={salir} className="text-sm text-purple-200 hover:text-white underline">{tx('Pausa / salir (queda guardado)')}</button>
      </div>
      {cerrado && <p className="text-sm bg-red-50 text-red-700 p-3 rounded-lg mb-3">{tx('Este estudio fue cerrado por el administrador: las respuestas nuevas no se pueden guardar.')}</p>}
      {conImg
        ? <p className="text-purple-100 text-sm">{errorFotos ? <span className="text-red-200">{tx('No se pudieron cargar las imágenes: revisá la conexión y volvé a entrar.')}</span>
            : !fotos ? tx('Cargando imágenes…') : tx('Mirá todas las imágenes con atención; tocá 🔍 para verlas en grande.')}</p>
        : <>
      <p className="text-purple-100 text-sm mb-1">{tx('Probá primero las muestras')} <b>{tx('en este orden')}</b>{tx('; después podés volver a probar las que quieras:')}</p>
      <div className="flex flex-wrap items-center gap-1">
        {muestras.map((m, i) => <React.Fragment key={m.Orden}>{i > 0 && <span className="text-purple-300">→</span>}{etiquetaCopa(m.Orden)}</React.Fragment>)}
      </div></>}
    </div>
  );

  if (st.paso === 'revisar') {
    return (
      <div className="min-h-screen py-6 px-4"><div className="max-w-4xl mx-auto">
        {cabecera}{visor}
        <div className={caja}>
          <h3 className="text-xl font-bold text-white mb-3">{tx('Revisá y enviá')}</h3>
          <div className="grid sm:grid-cols-2 gap-3">{st.grupos.map((g, i) => (
            <div key={g.id} className="rounded-xl p-3 bg-slate-800/70 border border-slate-600/60">
              <p className="text-white font-bold mb-2">{tx('Grupo')} {i + 1}</p>
              <div className="flex flex-wrap gap-1 mb-2">{g.m.map(etiquetaCopa)}</div>
              {conPalabras && <p className="text-sm text-purple-100">{(st.pal[g.id] || []).join(', ') || <span className="text-purple-300">{tx('sin palabras')}</span>}</p>}
            </div>))}</div>
        </div>
        <div className="space-y-3">
          <button onClick={enviar} className={btnP}>{tx('Enviar sesión ✓')}</button>
          <button onClick={() => upd({ paso: conPalabras ? 'palabras' : 'agrupar' })} className={btnS}>{tx('← Volver')}</button>
        </div>
      </div></div>
    );
  }

  if (st.paso === 'palabras') {
    const faltan = cfg.palabras === 'obligatorio' ? st.grupos.filter(g => !(st.pal[g.id] || []).length) : [];
    return (
      <div className="min-h-screen py-6 px-4"><div className="max-w-4xl mx-auto">
        {cabecera}{visor}
        <div className={caja}>
          <h3 className="text-xl font-bold text-white mb-1">{tx('Describí cada grupo')}</h3>
          <p className="text-purple-100 text-sm mb-3">{conImg ? tx('Escribí algunas palabras que describan lo que tienen en común las imágenes de cada grupo.') : tx('Escribí algunas palabras que describan lo que tienen en común las muestras de cada grupo.')}
            {' '}{cfg.palabras === 'obligatorio' ? tx('Al menos una por grupo.') : tx('Son opcionales.')} {tx('Separalas con coma o apretá Enter.')}</p>
          <div className="grid sm:grid-cols-2 gap-3">
            {st.grupos.map((g, i) => (
              <div key={g.id} data-palabras-grupo={i + 1} className={`rounded-xl p-3 bg-slate-800/70 border ${aviso && faltan.includes(g) ? 'border-red-400' : 'border-slate-600/60'}`}>
                <div className="flex items-center gap-2 mb-2 flex-wrap">
                  <span className="text-white font-bold mr-1">{tx('Grupo')} {i + 1}</span>{g.m.map(etiquetaCopa)}
                </div>
                <div className="flex flex-wrap gap-1 mb-2">{(st.pal[g.id] || []).map(w => (
                  <button key={w} onClick={() => quitarPalabra(g.id, w)} className="text-xs bg-pink-500 text-white rounded-full px-2 py-0.5" title={tx('Quitar')}>{w} ✕</button>))}</div>
                <input value={nueva[g.id] || ''} onChange={e => setNueva(n => ({ ...n, [g.id]: e.target.value }))}
                  onKeyDown={e => { if (e.key === 'Enter') agregarPalabra(g.id, nueva[g.id]); }} onBlur={() => agregarPalabra(g.id, nueva[g.id])}
                  placeholder={tx('ej: frutado, suave')} className="w-full rounded-lg px-3 py-2 text-sm text-gray-900" list={`palg-${g.id}`} />
                <datalist id={`palg-${g.id}`}>{[...new Set([...propias, ...ideas])].map(w => <option key={w} value={w} />)}</datalist>
              </div>))}
          </div>
          {ideas.length > 0 && (
            <details className="mt-3"><summary className="text-xs text-purple-200 cursor-pointer">{tx('Lista de ayuda')}</summary>
              <p className="text-xs text-purple-100 mt-1">{ideas.join(' · ')}</p></details>)}
        </div>
        {aviso && <p className="mb-3 bg-red-500/90 text-white font-semibold p-3 rounded-xl text-center">{aviso}</p>}
        <div className="space-y-3">
          <button onClick={() => { if (faltan.length) { setAviso(tx('Falta al menos una palabra para: ') + faltan.map(g => tx('grupo ') + (st.grupos.indexOf(g) + 1)).join(', ')); return; } setAviso(''); upd({ paso: 'revisar' }); window.scrollTo(0, 0); }} className={btnP}>{tx('Revisar y enviar →')}</button>
          <button onClick={() => upd({ paso: 'agrupar' })} className={btnS}>{tx('← Volver a los grupos')}</button>
        </div>
      </div></div>
    );
  }

  // agrupar
  const listo = () => {
    if (sueltas.length) return setAviso(conImg ? tx('Faltan {0} imágenes por poner en un grupo.', sueltas.length) : tx('Falta poner en un grupo: ') + sueltas.map(m => m.CodigoProducto).join(', '));
    if (st.grupos.length < 2) return setAviso(tx('Hacé al menos 2 grupos: no pueden quedar todas las muestras juntas.'));
    if (st.grupos.length >= muestras.length) return setAviso(tx('No puede quedar cada muestra sola: juntá al menos dos que te parezcan parecidas.'));
    setAviso(''); upd({ paso: conPalabras ? 'palabras' : 'revisar' }); window.scrollTo(0, 0);
  };
  return (
    <div className="min-h-screen py-6 px-4"><div className="max-w-5xl mx-auto">
      {cabecera}{visor}
      <div className={caja}>
        <h3 className="text-2xl font-bold text-white mb-1">{conImg ? tx('Armá grupos de imágenes parecidas') : tx('Armá grupos de muestras parecidas')}</h3>
        {conImg ? <p className="text-purple-100 text-sm mb-3">
          {tx('Juntá en un mismo grupo las imágenes que te parecen')} <b>{tx('parecidas')}</b>{tx('. El criterio lo decidís vos y podés hacer')}
          {' '}<b>{tx('tantos grupos como quieras')}</b>{tx(', con la cantidad de imágenes que quieras (un grupo puede tener una sola).')}
          {' '}{tx('Solo dos reglas: no todas en un mismo grupo y no cada una sola. Arrastrá las imágenes, o tocá una y después el grupo.')}
        </p> : <p className="text-purple-100 text-sm mb-3">
          {tx('Juntá en un mismo grupo las muestras que te parecen')} <b>{tx('parecidas')}</b>{tx('. El criterio lo decidís vos y podés hacer')}
          {' '}<b>{tx('tantos grupos como quieras')}</b>{tx(', con la cantidad de muestras que quieras (un grupo puede tener una sola).')}
          {' '}{tx('Solo dos reglas: no todas en un mismo grupo y no cada una sola. Arrastrá las muestras, o tocá una muestra y después el grupo.')}
        </p>}
        <div data-destino="bandeja" onClick={() => tocarZona('bandeja')}
          className={`rounded-2xl border-2 border-dashed p-3 mb-4 min-h-[5rem] ${drag && drag.sobre === 'bandeja' ? 'border-pink-400 bg-pink-500/10' : 'border-white/30'}`}>
          <p className="text-xs text-purple-200 mb-2">{conImg ? (sueltas.length ? tx('Imágenes sin agrupar — arrastralas a un grupo o a “Nuevo grupo”') : tx('Todas las imágenes están en un grupo ✓ (podés seguir moviéndolas)'))
            : sueltas.length ? tx('Muestras sin agrupar — arrastralas a un grupo o a “Nuevo grupo”') : tx('Todas las muestras están en un grupo ✓ (podés seguir moviéndolas)')}</p>
          <div className="flex flex-wrap gap-2">{sueltas.map(copa)}</div>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          {st.grupos.map((g, i) => (
            <div key={g.id} data-destino={g.id} data-grupo={i + 1} onClick={() => tocarZona(g.id)}
              className={`rounded-2xl p-3 min-h-[7rem] border-2 transition-colors ${drag && drag.sobre === String(g.id) ? 'border-pink-400 bg-pink-500/20' : sel != null ? 'border-violet-300 bg-violet-500/20' : 'border-violet-400/50 bg-violet-500/10'}`}>
              <p className="text-white font-bold text-sm mb-2">{tx('Grupo')} {i + 1} <span className="font-normal text-purple-200">· {g.m.length}</span></p>
              <div className="flex flex-wrap gap-2">{g.m.map(o => copa(porOrden[o]))}</div>
            </div>))}
          <div data-destino="nuevo" onClick={() => tocarZona('nuevo')}
            className={`rounded-2xl p-3 min-h-[7rem] border-2 border-dashed flex items-center justify-center text-center ${drag && drag.sobre === 'nuevo' ? 'border-pink-400 bg-pink-500/20 text-white' : sel != null ? 'border-pink-300 text-pink-100' : 'border-white/30 text-purple-200'}`}>
            <span className="font-semibold">{tx('+ Nuevo grupo')}<br/><span className="text-xs font-normal">{conImg ? (sel != null ? tx('tocá acá para empezar un grupo con la imagen elegida') : tx('soltá una imagen acá')) : sel != null ? tx('tocá acá para empezar un grupo con la muestra elegida') : tx('soltá una muestra acá')}</span></span>
          </div>
        </div>
        {sel != null && <p className="text-xs text-pink-200 mt-2">{tx('Muestra')} {porOrden[sel].CodigoProducto} {tx('elegida: tocá un grupo, “Nuevo grupo”, o la zona de arriba para sacarla.')}</p>}
      </div>
      {aviso && <p className="mb-3 bg-red-500/90 text-white font-semibold p-3 rounded-xl text-center">{aviso}</p>}
      <button onClick={listo} className={btnP}>{conPalabras ? tx('Listo, describir los grupos →') : tx('Revisar y enviar →')}</button>
      {drag && (
        <div className="fixed z-50 pointer-events-none rounded-full flex items-center justify-center font-black text-sm shadow-2xl bg-gradient-to-br from-yellow-300 to-orange-500 text-gray-900 border-2 border-white"
          style={{ width: 60, height: 60, left: drag.x - 30, top: drag.y - 30 }}>{porOrden[drag.orden].CodigoProducto}</div>
      )}
    </div></div>
  );
}

// =====================================================================
// APP DEL ADMINISTRADOR  (index.html#admin)
// =====================================================================
// bloque con título del armado de un estudio
const Bloque = ({ titulo, children }) => (
  <section className="rounded-xl border border-gray-200 p-4">
    <h3 className="font-bold text-gray-800 mb-3">{titulo}</h3>
    {children}
  </section>
);
const Campo = ({ label, children, ayuda }) => (
  <label className="block"><span className="text-sm font-semibold text-gray-700">{label}</span>{children}
    {ayuda && <span className="block text-xs text-gray-500 mt-1">{ayuda}</span>}</label>
);
const inp = 'mt-1 w-full border-2 border-gray-200 rounded-lg px-3 py-2 focus:border-purple-500 outline-none';
const btn = 'px-4 py-2 rounded-lg font-semibold disabled:opacity-50';
const Mensaje = ({ msg }) => msg ? <p className={`p-3 rounded-lg ${msg.t === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{msg.m}</p> : null;
const textoError = e => (e && e.code === 'permission-denied') ? tx('No tenés permiso para esta acción.') : ((e && e.message) || tx('Error inesperado'));

// ---- rutas de la administración en el hash, para que funcionen "atrás" y "adelante" del navegador
//   #admin · #admin/archivados · #admin/carpeta/<nombre> · #admin/nuevo · #admin/admins
//   #admin/e/<id>[/<pestaña>] · #admin/editar/<id>[/estudio]
let navegoEnApp = false;   // si hubo navegación dentro de la administración, "Cancelar" puede volver con history.back()
const esRutaAdmin = h => h === '#admin' || h.startsWith('#admin/');
function leerRuta(h) {
  const [, tipo = '', a = '', b = ''] = h.replace(/^#admin\/?/, '#/').split('/').map(x => { try { return decodeURIComponent(x); } catch { return x; } });
  if (tipo === 'archivados') return { tipo: 'lista', donde: '*' };
  if (tipo === 'carpeta' && a) return { tipo: 'lista', donde: a };
  if (tipo === 'nuevo') return { tipo: 'nuevo', tecnica: TECNICAS[a] && tecnicaPermitida(a) ? a : '' };
  if (tipo === 'admins') return { tipo: 'admins' };
  if (tipo === 'uso') return { tipo: 'uso' };
  if (tipo === 'informe' && a) return { tipo: 'informe', id: a };
  if (tipo === 'fichero') return a ? { tipo: 'persona', id: a } : { tipo: 'fichero' };
  if (tipo === 'e' && a) return { tipo: 'estudio', id: a, tab: b || 'progreso' };
  if (tipo === 'duplicar' && a) return { tipo: 'duplicar', id: a };
  if (tipo === 'editar' && a) return { tipo: 'editar', id: a, desde: b === 'estudio' ? 'estudio' : 'lista' };
  return { tipo: 'lista', donde: '' };
}
function armarRuta(v) {
  const c = encodeURIComponent;
  if (v.tipo === 'lista') return v.donde === '*' ? '#admin/archivados' : v.donde ? '#admin/carpeta/' + c(v.donde) : '#admin';
  if (v.tipo === 'estudio') return `#admin/e/${c(v.id)}${v.tab && v.tab !== 'progreso' ? '/' + v.tab : ''}`;
  if (v.tipo === 'duplicar') return `#admin/duplicar/${c(v.id)}`;
  if (v.tipo === 'editar') return `#admin/editar/${c(v.id)}${v.desde === 'estudio' ? '/estudio' : ''}`;
  if (v.tipo === 'nuevo' && v.tecnica) return '#admin/nuevo/' + v.tecnica;
  if (v.tipo === 'informe') return '#admin/informe/' + c(v.id);
  if (v.tipo === 'persona') return '#admin/fichero/' + c(v.id);
  return '#admin/' + v.tipo;
}

function AdminApp() {
  const [usuario, setUsuario] = useState(undefined);
  const [rol, setRol] = useState(null);
  const [msg, setMsg] = useState(null);
  const [hash, setHash] = useState(location.hash);
  useEffect(() => { const f = () => setHash(location.hash); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  const ruta = leerRuta(hash);
  const vista = (ruta.tipo === 'admins' || ruta.tipo === 'uso') && rol !== 'super' ? { tipo: 'lista', donde: '' } : ruta;   // la sección Administradores es solo del administrador total
  // ir a otra pantalla: queda en el historial del navegador ("atrás" vuelve acá);
  // con reemplazar, no (por ejemplo al guardar un formulario, para que "atrás" no vuelva al formulario)
  const setVista = (v, reemplazar = false) => {
    const h = armarRuta(v); if (h === location.hash) return;
    if (reemplazar) { history.replaceState(history.state, '', location.pathname + location.search + h); setHash(h); }
    else { navegoEnApp = true; location.hash = h; }
    window.scrollTo(0, 0);
  };

  useEffect(() => {
    let off = () => {};
    datos.iniciar().then(() => {
      off = datos.observarUsuario(async u => {
        setUsuario(u || null); setRol(null);
        if (u) { try { setRol(await datos.rolAdmin()); } catch (e) { setRol('no'); } }
      });
    }).catch(() => setMsg({ t: 'error', m: tx('No se pudo conectar con Firebase.') }));
    return () => off();
  }, []);

  const entrar = async () => {
    setMsg(null);
    try { await datos.entrarConGoogle(); }
    catch (e) { if (!e || e.code !== 'auth/popup-closed-by-user') setMsg({ t: 'error', m: tx('No se pudo entrar: ') + textoError(e) }); }
  };

  if (usuario === undefined || (usuario && !rol)) return <Cargando/>;

  if (!usuario) {
    return (
      <Tarjeta>
        <div className="text-center mb-6">
          <div className="w-12 h-12 mx-auto text-purple-600 mb-3"><Lock/></div>
          <h1 className="text-2xl font-bold text-gray-800">{tx('LibreSense')} <span className="text-base font-normal text-gray-500">{tx('· Administración')}</span></h1>
          <p className="text-gray-600 text-sm">{tx('Entrá con tu cuenta de Google')}</p>
        </div>
        <button onClick={entrar} className="w-full bg-white border-2 border-gray-300 hover:border-purple-500 text-gray-800 font-bold py-3 rounded-lg flex items-center justify-center gap-2">
          <span className="text-xl">G</span> {tx('Entrar con Google')}
        </button>
        <div className="mt-3"><Mensaje msg={msg}/></div>
        <p className="text-center mt-6"><a href="#" className="text-sm text-purple-700 hover:underline">{tx('← Ir a la app de panelistas')}</a></p>
      </Tarjeta>
    );
  }

  if (rol === 'registrable') {
    return (
      <Tarjeta>
        <h1 className="text-2xl font-bold text-gray-800 mb-2">{tx('Primer ingreso')}</h1>
        <p className="text-gray-600 mb-4">{tx('Todavía no hay ningún administrador. Podés registrarte como el primero con')} <b>{usuario.email}</b>.
          {tx('Después vas a poder agregar a otras personas desde la pestaña Administradores.')}</p>
        <button onClick={async () => { try { await datos.registrarPrimerAdmin(); setRol(await datos.rolAdmin()); } catch (e) { setMsg({ t: 'error', m: textoError(e) }); } }}
          className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 rounded-lg">{tx('Registrarme como administrador')}</button>
        <div className="mt-3"><Mensaje msg={msg}/></div>
        <button onClick={datos.salir} className="w-full mt-3 text-sm text-gray-500 hover:underline">{tx('Salir')}</button>
      </Tarjeta>
    );
  }

  if (rol !== 'admin' && rol !== 'super') {
    return (
      <Tarjeta>
        <h1 className="text-2xl font-bold text-gray-800 mb-2">{tx('Sin permiso')}</h1>
        <p className="text-gray-600 mb-4">{tx('La cuenta')} <b>{usuario.email}</b> {tx('no es administradora. Pedile a un administrador que la agregue.')}</p>
        <button onClick={datos.salir} className="w-full bg-gray-200 hover:bg-gray-300 font-semibold py-3 rounded-lg">{tx('Salir')}</button>
      </Tarjeta>
    );
  }

  return (
    <div className="min-h-screen py-6 px-4">
      <div className="max-w-6xl mx-auto bg-white rounded-2xl shadow-2xl p-5 sm:p-7 print-area">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5 no-print">
          <h1 className="text-2xl font-bold text-gray-800 cursor-pointer" onClick={() => setVista({ tipo: 'lista' })}>{tx('LibreSense')} <span className="text-base font-normal text-gray-500">{tx('· Administración')}</span></h1>
          <div className="flex gap-3 items-center text-sm">
            <button onClick={() => setVista({ tipo: 'lista' })} className={vista.tipo === 'lista' ? 'font-bold text-purple-700' : 'text-purple-700 hover:underline'}>{tx('Estudios')}</button>
            <button onClick={() => setVista({ tipo: 'fichero' })} className={vista.tipo === 'fichero' || vista.tipo === 'persona' ? 'font-bold text-purple-700' : 'text-purple-700 hover:underline'} data-nav-fichero>{tx('Panelistas')}</button>
            {rol === 'super' && <button onClick={() => setVista({ tipo: 'admins' })} className={vista.tipo === 'admins' ? 'font-bold text-purple-700' : 'text-purple-700 hover:underline'}>{tx('Administradores')}</button>}
            <a href="#" className="text-purple-700 hover:underline">{tx('App de panelistas')}</a>
            <a href={MANUAL} target="_blank" rel="noopener" className="text-purple-700 hover:underline">{tx('Manual (PDF)')}</a>
            {rol === 'super' && <button onClick={() => setVista({ tipo: 'uso' })} className={vista.tipo === 'uso' ? 'font-bold text-purple-700' : 'text-purple-700 hover:underline'}>{tx('Uso')}</button>}
            <span className="text-gray-400">{usuario.email}{rol === 'admin' && <span className="ml-1 text-[11px] bg-gray-100 text-gray-600 rounded px-1.5 py-0.5">{tx('ve solo sus estudios')}</span>}</span>
            <button onClick={datos.salir} className="text-gray-500 hover:underline">{tx('Salir')}</button>
            <SelectorIdioma claro />
          </div>
        </div>
        {vista.tipo === 'lista' && <ListaEstudios rol={rol} yo={usuario.email} donde={vista.donde} setDonde={(d, rep) => setVista({ tipo: 'lista', donde: d }, rep)}
          abrir={id => setVista({ tipo: 'estudio', id })} nuevo={() => setVista({ tipo: 'nuevo' })} editar={id => setVista({ tipo: 'editar', id, desde: 'lista' })} duplicar={id => setVista({ tipo: 'duplicar', id })} irAUso={() => setVista({ tipo: 'uso' })} />}
        {vista.tipo === 'duplicar' && <DuplicarEstudio key={vista.id} eid={vista.id} creado={id => setVista({ tipo: 'estudio', id }, true)}
          cancelar={() => navegoEnApp ? history.back() : setVista({ tipo: 'lista' }, true)} />}
        {vista.tipo === 'editar' && <EditarEstudio key={vista.id} eid={vista.id} listo={id => setVista({ tipo: 'estudio', id }, true)}
          cancelar={() => navegoEnApp ? history.back() : setVista(vista.desde === 'estudio' ? { tipo: 'estudio', id: vista.id } : { tipo: 'lista' }, true)} />}
        {vista.tipo === 'nuevo' && <NuevoEstudio tecnicaElegida={vista.tecnica} elegirTecnica={t => setVista({ tipo: 'nuevo', tecnica: t }, true)}
          creado={id => setVista({ tipo: 'estudio', id }, true)} cancelar={() => setVista({ tipo: 'lista' })} />}
        {vista.tipo === 'estudio' && <EstudioAdmin key={vista.id} eid={vista.id} rol={rol} yo={usuario.email} tab={vista.tab} setTab={t => setVista({ ...vista, tab: t })}
          volver={(carpeta, rep) => setVista({ tipo: 'lista', donde: carpeta || '' }, rep)} editar={() => setVista({ tipo: 'editar', id: vista.id, desde: 'estudio' })} />}
        {vista.tipo === 'admins' && rol === 'super' && <Administradores yo={usuario.email} />}
        {vista.tipo === 'informe' && <InformeEstudio key={vista.id} eid={vista.id} rol={rol} volver={() => (navegoEnApp ? history.back() : setVista({ tipo: 'estudio', id: vista.id }, true))} />}
        {vista.tipo === 'fichero' && <Fichero rol={rol} abrir={id => setVista({ tipo: 'persona', id })} />}
        {vista.tipo === 'persona' && <PersonaFichero key={vista.id} id={vista.id} rol={rol} volver={() => setVista({ tipo: 'fichero' })} abrirEstudio={id => setVista({ tipo: 'estudio', id })} />}
        {vista.tipo === 'uso' && rol === 'super' && <div><h2 className="text-xl font-bold text-gray-800 mb-4">{tx('Uso de Firebase')}</h2><Almacenamiento grande />{!__DEMO__ && <ConfigGithub />}</div>}
      </div>
    </div>
  );
}

// ---- lista de estudios, con archivo en carpetas (como los chats archivados de WhatsApp)
const puedeEditar = (e, rol, yo) => rol === 'super' || e.dueno === yo;
const carpetasDe = lista => [...new Set(lista.map(e => e.carpeta).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));

// menú ⋮ de cada tarjeta (como en Google Drive)
function MenuEstudio({ e, acciones }) {
  const [abierto, setAbierto] = useState(false);
  const item = (txt, fn, cls = 'text-gray-700') => (
    <button role="menuitem" onClick={() => { setAbierto(false); fn(e); }} className={`block w-full text-left px-4 py-2 text-sm hover:bg-purple-50 ${cls}`}>{txt}</button>);
  return (
    <div className="relative" onClick={ev => ev.stopPropagation()} onKeyDown={ev => ev.stopPropagation()}>
      <button aria-label={tx('Más opciones')} title={tx('Más opciones')} onClick={() => setAbierto(!abierto)}
        className={`w-8 h-8 rounded-full flex items-center justify-center text-xl leading-none text-gray-500 hover:bg-gray-100 hover:text-gray-800 ${abierto ? 'bg-gray-100' : ''}`}>⋮</button>
      {abierto && <>
        <div className="fixed inset-0 z-30" onClick={() => setAbierto(false)} />
        <div role="menu" className="absolute right-0 bottom-9 z-40 w-56 bg-white rounded-xl shadow-xl border border-gray-200 py-1">
          {item(tx('✏️ Editar'), acciones.editar)}
          {item(tx('⧉ Duplicar'), acciones.duplicar)}
          {acciones.github && item(tx('📦 Guardar en GitHub'), acciones.github)}
          {e.carpeta
            ? <>{item(tx('📁 Mover a otra carpeta'), acciones.archivar)}{item(tx('↩ Desarchivar'), acciones.desarchivar)}</>
            : item(tx('🗄 Archivar'), acciones.archivar)}
          {item(e.activo ? tx('⏸ Cerrar el estudio') : tx('▶ Reabrir el estudio'), acciones.activar)}
          <div className="border-t my-1" />
          {item(tx('🧹 Borrar datos…'), acciones.borrarDatos, 'text-red-700')}
        </div>
      </>}
    </div>
  );
}

// confirma y borra las respuestas (deja el estudio y su diseño)
function BorrarDatosDialogo({ estudio, cerrar, listo }) {
  const [n, setN] = useState(null);
  const [txt, setTxt] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState(null);
  useEffect(() => { datos.contarRespuestas(estudio.id).then(setN).catch(e => setMsg({ t: 'error', m: textoError(e) })); }, []);
  const ok = async () => { setOcupado(true); setMsg(null);
    try { const k = await datos.borrarRespuestas(estudio.id); listo(k); } catch (e) { setMsg({ t: 'error', m: textoError(e) }); setOcupado(false); } };
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={cerrar}>
      <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md" onClick={e => e.stopPropagation()} role="dialog" aria-label={tx('Borrar datos')}>
        <h3 className="text-lg font-bold text-gray-800 mb-2">{tx('Borrar datos:')} {estudio.nombre}</h3>
        {n == null ? <p className="text-gray-500 text-sm">{tx('Contando respuestas…')}</p>
          : n === 0 ? <p className="text-sm text-gray-700">{tx('Este estudio no tiene respuestas guardadas: no hay nada para borrar.')}</p>
          : <>
            <p className="text-sm text-gray-700 mb-2">{tx('Se van a borrar')} <b>{n}</b> {tx('respuesta')}{n === 1 ? '' : 's'} {tx('y el progreso de los panelistas. El estudio queda con el mismo diseño, códigos y link,')}
              {' '}{tx('listo para usar de nuevo.')} <b>{tx('No se puede deshacer')}</b>{tx(': si las necesitás, descargalas antes en Resultados.')}</p>
            <p className="text-sm text-gray-700">{tx('Para confirmar, escribí')} <b>{tx('BORRAR')}</b>:</p>
            <input autoFocus className={inp} value={txt} onChange={e => setTxt(e.target.value)} placeholder="BORRAR" />
          </>}
        <Mensaje msg={msg}/>
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={cerrar} className={btn + ' bg-gray-100 hover:bg-gray-200'}>{n === 0 ? tx('Cerrar') : tx('Cancelar')}</button>
          {n > 0 && <button onClick={ok} disabled={txt.trim().toUpperCase() !== 'BORRAR' || ocupado} className={btn + ' bg-red-600 hover:bg-red-700 text-white'}>{ocupado ? tx('Borrando…') : tx('Sí, borrar los datos')}</button>}
        </div>
      </div>
    </div>
  );
}

function TarjetaEstudio({ e, rol, yo, abrir, acciones }) {
  const editable = puedeEditar(e, rol, yo);
  return (
    <div role="button" tabIndex={0} onClick={() => abrir(e.id)} onKeyDown={ev => { if (ev.key === 'Enter') abrir(e.id); }} data-estudio={e.nombre}
      className="text-left border-2 border-gray-200 hover:border-purple-500 rounded-xl p-4 cursor-pointer flex flex-col">
      <div className="flex items-center justify-between gap-2">
        <p className="font-bold text-lg text-gray-800">{e.nombre}</p>
        <span className="flex gap-1 items-center shrink-0">{e.accesoHash && <span className="text-xs font-bold px-2 py-1 rounded-full bg-purple-100 text-purple-700" title={tx('Pide código de acceso')}>{tx('🔒 Código')}</span>}
          <span className={`text-xs font-bold px-2 py-1 rounded-full ${e.activo ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-200 text-gray-600'}`}>{e.activo ? tx('Activo') : tx('Cerrado')}</span></span>
      </div>
      <p className="text-sm text-gray-600"><span className={`inline-flex items-center gap-1 align-middle text-xs font-bold px-2 py-0.5 rounded-full mr-1 ${(TECNICAS[e.tecnica] || TECNICAS.descriptiva).color}`}><IconoTecnica k={e.tecnica} className="w-3.5 h-3.5" />{txSiHay((TECNICAS[e.tecnica] || TECNICAS.descriptiva).corto)}</span>
        {e.tecnica === 'formulario' ? <>{((e.formulario && e.formulario.preguntas) || []).filter(esPregunta).length} {tx('preguntas')}</> : e.tecnica === 'concurso' ? <>{e.sesiones.length} {e.sesiones.length === 1 ? tx('serie') : tx('series')} · {e.panelistas.length} {tx('jurados ·')}</> : <>{e.sesiones.length} {e.sesiones.length === 1 ? tx('sesión') : tx('sesiones')} · {e.panelistas.length} {tx('panelistas ·')}</>} {e.tecnica === 'formulario' ? '' : esDiferencia(e.tecnica) ? tx((e.diferencia && e.diferencia.pares) > 1 ? '{0} pares de muestras' : '{0} par de muestras', (e.diferencia && e.diferencia.pares) || 1) : e.tecnica === 'triangular' ? tx((e.triangular && e.triangular.pares) > 1 ? '{0} pares de muestras' : '{0} par de muestras', (e.triangular && e.triangular.pares) || 1) : e.tecnica === 'concurso' ? tx('ficha {0}', txSiHay(fichaDe(e).nombre).toLowerCase()) : e.tecnica === 'flash' ? tx('descriptores propios') : e.tecnica === 'napping' ? tx('mapeo') : e.tecnica === 'sorting' ? tx('agrupamiento') : `${e.atributos.length} ${palabraLista(e.tecnica)}`}</p>
      {e.descripcion && <p className="text-sm text-gray-500 mt-1 line-clamp-2 whitespace-pre-line" title={e.descripcion}>{e.descripcion}</p>}
      <div className="flex items-end justify-between gap-2 mt-1">
        <p className="text-xs text-gray-400">{e.creado && <>{tx('Creado')} {new Date(e.creado).toLocaleDateString(loc())}</>}
          {rol === 'super' && (e.dueno ? <> {tx('· por')} <b className="text-gray-500">{e.dueno === yo ? tx('vos') : e.dueno}</b></> : <span title={tx('Creado antes de que existieran los roles')}> {tx('· creador sin registrar')}</span>)}</p>
        <span className="flex items-center gap-1">
          {e.github && rol === 'super' && <a href={e.github.url} target="_blank" rel="noopener" onClick={ev => ev.stopPropagation()} title={tx('Respaldado en GitHub el {0}', new Date(e.github.fecha).toLocaleString(loc()))}
            className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-gray-900 text-white hover:bg-black" data-github>📦 {new Date(e.github.fecha).toLocaleDateString(loc(), { day: '2-digit', month: '2-digit' })}</a>}
          {editable && <MenuEstudio e={e} acciones={acciones} />}
        </span>
      </div>
      {rol === 'super' && (e.compartido || []).length > 0 && <p className="text-xs text-sky-700 mt-1">{tx('Compartido con')} {e.compartido.join(', ')}</p>}
      {rol !== 'super' && e.dueno !== yo && <p className="text-xs mt-1"><span className="bg-sky-100 text-sky-800 font-semibold rounded-full px-2 py-0.5">{tx('Compartido con vos · solo lectura')}</span></p>}
    </div>
  );
}

// ventana para archivar (o mover) un estudio: elegir carpeta existente o crear una
function ArchivarDialogo({ estudio, carpetas, cerrar, listo }) {
  const [carpeta, setCarpeta] = useState(estudio.carpeta || carpetas[0] || String(new Date().getFullYear()));
  const [nueva, setNueva] = useState(!carpetas.length);
  const [cerrarEst, setCerrarEst] = useState(!!estudio.activo);
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState(null);
  const nombre = carpeta.replace(/\s+/g, ' ').trim().slice(0, 60);
  const ok = async () => {
    setOcupado(true); setMsg(null);
    try { await datos.actualizarEstudio(estudio.id, { carpeta: nombre, ...(cerrarEst && estudio.activo ? { activo: false } : {}) }); listo(nombre); }
    catch (e) { setMsg({ t: 'error', m: textoError(e) }); setOcupado(false); }
  };
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={cerrar}>
      <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md" onClick={e => e.stopPropagation()} role="dialog" aria-label={tx('Archivar estudio')}>
        <h3 className="text-lg font-bold text-gray-800 mb-1">{estudio.carpeta ? tx('Mover a otra carpeta') : tx('Archivar')}: {estudio.nombre}</h3>
        <p className="text-sm text-gray-600 mb-3">{tx('Deja de aparecer en la lista principal y queda guardado en la carpeta, con todos sus datos.')}</p>
        {carpetas.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-2">
            {carpetas.map(c => (
              <button key={c} type="button" onClick={() => { setCarpeta(c); setNueva(false); }}
                className={`px-3 py-1.5 rounded-lg border-2 text-sm ${!nueva && carpeta === c ? 'border-purple-600 bg-purple-50 font-semibold' : 'border-gray-200 hover:border-purple-300'}`}>📁 {c}</button>))}
            <button type="button" onClick={() => { setNueva(true); setCarpeta(''); }}
              className={`px-3 py-1.5 rounded-lg border-2 border-dashed text-sm ${nueva ? 'border-purple-600 bg-purple-50 font-semibold' : 'border-gray-300'}`}>{tx('+ Carpeta nueva')}</button>
          </div>)}
        {nueva && <input autoFocus value={carpeta} onChange={e => setCarpeta(e.target.value)} placeholder={tx('Nombre de la carpeta (ej: Clases 2026)')} className={inp + ' mb-2'} />}
        {estudio.activo && (
          <label className="flex items-start gap-2 text-sm text-gray-700 mt-2">
            <input type="checkbox" checked={cerrarEst} onChange={e => setCerrarEst(e.target.checked)} className="w-4 h-4 mt-0.5" />
            <span>{tx('Cerrarlo también para los panelistas (recomendado: si no, sigue apareciendo en la app de panelistas)')}</span>
          </label>)}
        <Mensaje msg={msg}/>
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={cerrar} className={btn + ' bg-gray-100 hover:bg-gray-200'}>{tx('Cancelar')}</button>
          <button onClick={ok} disabled={!nombre || ocupado} className={btn + ' bg-purple-600 hover:bg-purple-700 text-white'}>{ocupado ? tx('Guardando…') : estudio.carpeta ? tx('Mover') : tx('Archivar')}</button>
        </div>
      </div>
    </div>
  );
}

// barra con el espacio aproximado que ocupan los datos en Firebase (solo el administrador total, que puede leer todo)
const fmtBytes = b => b < 1024 ** 2 ? tx('{0} KB', (b / 1024).toLocaleString(loc(), { maximumFractionDigits: 0 }))
  : b < 1024 ** 3 ? tx('{0} MB', (b / 1024 ** 2).toLocaleString(loc(), { maximumFractionDigits: 1 })) : tx('{0} GB', (b / 1024 ** 3).toLocaleString(loc(), { maximumFractionDigits: 2 }));
function Barra({ pct }) {
  const color = pct < 60 ? 'bg-emerald-500' : pct < 85 ? 'bg-amber-500' : 'bg-red-600';
  return (
    <div className="h-2 rounded-full bg-gray-100 overflow-hidden" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full ${color} rounded-full`} style={{ width: `${Math.max(Math.min(pct, 100), pct > 0 ? 0.8 : 0)}%` }} />
    </div>);
}
const fmtPct = p => (p > 0 && p < 0.1 ? `< 0${decSep()}1` : p.toLocaleString(loc(), { maximumFractionDigits: 1 }));
const hora = d => new Date(d).toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' });
function Almacenamiento({ grande = false }) {
  const [d, setD] = useState(() => LS.get('pf_almac2', null));
  const [w, setW] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const escrituras = async () => { try { setW(await datos.estimarEscrituras()); } catch (e) { setError(textoError(e)); } };
  const calcular = async () => {
    setOcupado(true); setError('');
    try { const [x] = await Promise.all([datos.estimarAlmacenamiento(), escrituras()]); setD(x); LS.set('pf_almac2', x); }
    catch (e) { setError(textoError(e)); }
    finally { setOcupado(false); }
  };
  // el almacenamiento se recalcula solo una vez por día (unas 20 lecturas por estudio);
  // las escrituras de hoy, cada vez que se abre la lista (una consulta de conteo por estudio: muy barata)
  useEffect(() => { if (!d || Date.now() - new Date(d.cuando) > 864e5) calcular(); else escrituras(); }, []);
  const pa = d ? d.bytes / LIMITE_GRATIS * 100 : 0, pe = w ? w.escrituras / LIMITE_ESCRITURAS * 100 : 0;
  const reinicio = w ? new Date(new Date(w.desde).getTime() + 864e5) : null;
  const libres = w ? Math.max(0, Math.floor((LIMITE_ESCRITURAS - w.escrituras) / 2)) : 0;
  const consola = datos.proyectoId ? `https://console.firebase.google.com/project/${datos.proyectoId()}/usage` : null;
  return (
    <div className={grande ? 'text-sm text-gray-500 max-w-4xl' : 'mt-8 pt-4 border-t border-gray-100 text-xs text-gray-500'} data-almacenamiento>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <span className="font-semibold text-gray-600">{grande ? tx('Plan gratuito (Spark) · LibreSense y paneles comparten el mismo Firebase') : <>{tx('Uso de Firebase')} <span className="font-normal">{tx('(plan gratuito · LibreSense y paneles)')}</span></>}</span>
        <span className="flex gap-3">
          <button onClick={calcular} disabled={ocupado} className="text-purple-700 hover:underline disabled:opacity-50">{ocupado ? tx('Calculando…') : tx('Recalcular')}</button>
          {consola && <a href={consola} target="_blank" rel="noopener" className="text-purple-700 hover:underline">{tx('Uso real en Firebase')}</a>}
        </span>
      </div>
      <div className="grid sm:grid-cols-2 gap-x-6 gap-y-3">
        <div data-barra="almacenamiento">
          <div className="flex justify-between gap-2 mb-1"><span>{tx('Almacenamiento (estimado)')}</span>
            <span>{d ? <>≈ <b className="text-gray-700">{fmtBytes(d.bytes)}</b> {tx('de 1 GB (')}{fmtPct(pa)} %)</> : ocupado ? tx('Calculando…') : '—'}</span></div>
          <Barra pct={pa} />
          {d && <p className="mt-1">{tx('{0} documentos · estimado el {1}', d.docs.toLocaleString(loc()), new Date(d.cuando).toLocaleString(loc(), { dateStyle: 'short', timeStyle: 'short' }))}{d.parcial ? tx(' · parcial: hubo datos que no se pudieron leer') : ''}</p>}
        </div>
        <div data-barra="escrituras">
          <div className="flex justify-between gap-2 mb-1"><span>{tx('Escrituras de hoy (aprox.)')}</span>
            <span>{w ? <><b className="text-gray-700">{w.escrituras.toLocaleString(loc())}</b> {tx('de 20.000 (')}{fmtPct(pe)} %)</> : '—'}</span></div>
          <Barra pct={pe} />
          {w && <p className="mt-1">{tx('Alcanza para unas {0} respuestas más hoy · el cupo se reinicia a las {1}', libres.toLocaleString(loc()), hora(reinicio))}{w.parcial ? tx(' · parcial') : ''}</p>}
        </div>
      </div>
      {error && <p className="text-red-600 mt-1">{tx('No se pudo calcular:')} {error}</p>}
      <p className="mt-2 text-gray-400">{tx('Son estimaciones: Firebase no le informa a la página el uso exacto. El plan gratuito también limita las lecturas (50.000 por día); las cifras oficiales del día están en “Uso real en Firebase”.')}</p>
    </div>
  );
}

function ListaEstudios({ abrir, nuevo, editar, duplicar, irAUso, rol, yo, donde = '', setDonde }) {
  const [lista, setLista] = useState(null);
  const [msg, setMsg] = useState(null);
  // donde (viene de la ruta): '' = principal · '*' = archivados · nombre de carpeta
  const [dialogo, setDialogo] = useState(null);
  const [renombrando, setRenombrando] = useState(null);
  const [borrarDe, setBorrarDe] = useState(null);
  const [githubDe, setGithubDe] = useState(null);
  // el administrador total ve todos; los demás, solo los que crearon (además lo controlan las reglas de Firebase)
  // y los que el administrador total compartió con ellos (solo lectura)
  const cargar = () => datos.listarEstudios().then(l => setLista(rol === 'super' ? l : l.filter(e => e.dueno === yo || (e.compartido || []).includes(yo)))).catch(e => setMsg({ t: 'error', m: textoError(e) }));
  useEffect(() => { cargar(); }, []);
  const desarchivar = async e => { try { await datos.actualizarEstudio(e.id, { carpeta: '' }); setMsg({ t: 'ok', m: tx('“{0}” volvió a la lista principal.', e.nombre) }); cargar(); } catch (er) { setMsg({ t: 'error', m: textoError(er) }); } };
  const renombrar = async (vieja, nueva) => {
    const n = nueva.replace(/\s+/g, ' ').trim().slice(0, 60); if (!n || n === vieja) { setRenombrando(null); return; }
    try { await Promise.all(lista.filter(e => e.carpeta === vieja && puedeEditar(e, rol, yo)).map(e => datos.actualizarEstudio(e.id, { carpeta: n })));
      setRenombrando(null); setDonde(n, true); cargar(); } catch (er) { setMsg({ t: 'error', m: textoError(er) }); }
  };
  const activar = async e => { try { await datos.actualizarEstudio(e.id, { activo: !e.activo }); setMsg({ t: 'ok', m: `“${e.nombre}” ${e.activo ? 'quedó cerrado: ya no aparece para los panelistas.' : 'está abierto de nuevo para los panelistas.'}` }); cargar(); } catch (er) { setMsg({ t: 'error', m: textoError(er) }); } };
  const acciones = { ...(rol === 'super' && !__DEMO__ ? { github: setGithubDe } : {}), editar: e => editar(e.id), duplicar: e => duplicar(e.id), archivar: setDialogo, desarchivar, activar, borrarDatos: setBorrarDe };
  const tarjetas = l => <div className="grid sm:grid-cols-2 gap-3">{l.map(e => <TarjetaEstudio key={e.id} e={e} rol={rol} yo={yo} abrir={abrir} acciones={acciones} />)}</div>;
  if (!lista) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando…')}</p></div>;
  const carpetas = carpetasDe(lista);
  const principal = lista.filter(e => !e.carpeta), archivados = lista.filter(e => e.carpeta);
  const enCarpeta = donde && donde !== '*' ? lista.filter(e => e.carpeta === donde) : [];
  const vista = donde === '*' || (donde && enCarpeta.length) ? donde : '';
  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        {vista === ''
          ? <h2 className="text-xl font-bold text-gray-800">{tx('Estudios')}</h2>
          : <div className="flex items-center gap-2 text-xl font-bold text-gray-800">
              <button onClick={() => setDonde('')} className="text-sm font-normal text-purple-700 hover:underline">{tx('← Estudios')}</button>
              {vista === '*' ? <span>{tx('🗄 Archivados')}</span>
                : <><button onClick={() => setDonde('*')} className="text-sm font-normal text-purple-700 hover:underline">{tx('Archivados')}</button><span>/ 📁 {vista}</span></>}
            </div>}
        <span className="flex items-start gap-2">
          {vista === '' && <DescargarTodo lista={lista} />}
          <button onClick={nuevo} className={btn + ' bg-purple-600 hover:bg-purple-700 text-white'}>{tx('+ Nuevo estudio')}</button>
        </span>
      </div>
      <Mensaje msg={msg}/>
      {vista === '' && (<>
        {archivados.length > 0 && (
          <button onClick={() => setDonde('*')} className="w-full flex items-center justify-between border-2 border-dashed border-gray-300 hover:border-purple-400 rounded-xl px-4 py-3 mb-3 text-left">
            <span className="font-semibold text-gray-700">{tx('🗄 Archivados')}</span>
            <span className="text-sm text-gray-500">{tx(archivados.length === 1 ? '1 estudio' : '{0} estudios', archivados.length)} {tx('en')} {tx(carpetas.length === 1 ? '1 carpeta' : '{0} carpetas', carpetas.length)} →</span>
          </button>)}
        {!lista.length ? <p className="text-gray-500 border-2 border-dashed rounded-xl p-8 text-center">{tx('Todavía no hay estudios. Creá el primero con “Nuevo estudio”.')}</p>
          : !principal.length ? <p className="text-gray-500 border-2 border-dashed rounded-xl p-8 text-center">{tx('Todos los estudios están archivados.')}</p>
          : tarjetas(principal)}
      </>)}
      {vista === '*' && (
        !carpetas.length ? <p className="text-gray-500 border-2 border-dashed rounded-xl p-8 text-center">{tx('No hay estudios archivados. Para archivar uno, tocá “🗄 Archivar” en su tarjeta.')}</p>
        : <div className="grid sm:grid-cols-3 gap-3">{carpetas.map(c => { const n = archivados.filter(e => e.carpeta === c).length; return (
            <button key={c} onClick={() => setDonde(c)} data-carpeta={c} className="text-left border-2 border-gray-200 hover:border-purple-500 rounded-xl p-4">
              <p className="font-bold text-gray-800 text-lg">📁 {c}</p><p className="text-sm text-gray-500">{tx(n === 1 ? '1 estudio' : '{0} estudios', n)}</p>
            </button>); })}</div>)}
      {vista !== '' && vista !== '*' && (<>
        <div className="flex items-center gap-3 mb-3 text-sm">
          {renombrando !== null
            ? <form className="flex gap-2 items-center" onSubmit={e => { e.preventDefault(); renombrar(vista, renombrando); }}>
                <input autoFocus value={renombrando} onChange={e => setRenombrando(e.target.value)} className="border-2 border-gray-200 rounded-lg px-2 py-1" />
                <button className={btn + ' bg-purple-600 text-white py-1'}>{tx('Guardar')}</button>
                <button type="button" onClick={() => setRenombrando(null)} className="text-gray-500 hover:underline">{tx('Cancelar')}</button></form>
            : <button onClick={() => setRenombrando(vista)} className="text-purple-700 hover:underline">{tx('Cambiar el nombre de la carpeta')}</button>}
        </div>
        {tarjetas(enCarpeta)}
      </>)}
      {githubDe && <GuardarGithubDialogo estudio={githubDe} cerrar={() => setGithubDe(null)} listo={() => cargar()} irAConfig={() => { setGithubDe(null); irAUso && irAUso(); }} />}
      {borrarDe && <BorrarDatosDialogo estudio={borrarDe} cerrar={() => setBorrarDe(null)}
        listo={n => { setMsg({ t: 'ok', m: tx('Se borraron {0} respuestas de “{1}”. El estudio quedó vacío y listo para usar.', n, borrarDe.nombre) }); setBorrarDe(null); cargar(); }} />}
      {dialogo && <ArchivarDialogo estudio={dialogo} carpetas={carpetas.filter(c => c !== dialogo.carpeta)} cerrar={() => setDialogo(null)}
        listo={c => { setMsg({ t: 'ok', m: tx('“{0}” quedó en la carpeta {1}.', dialogo.nombre, c) }); setDialogo(null); cargar(); }} />}
    </div>
  );
}

// formulario a partir de un estudio ya creado (para editarlo)
function formDesde(est, priv) {
  const P = priv.parametros || {};
  const vinos = P.vinos || [...new Set(priv.filas.map(f => f.NombreProducto).filter(v => !/ \(dup\)$/.test(v)))];
  const atrTxt = est.estructura ? est.estructura.map(i => i.t === 'g1' ? '# ' + i.n : i.t === 'g2' ? '## ' + i.n : i.n).join('\n') : (est.atributos || []).join('\n');
  const tareas = (est.napping && est.napping.tareas) || [];
  const parcial = tareas.length > 0 && !(tareas.length === 1 && tareas[0] === 'Global');
  const fila1 = priv.filas[0];
  const prefijo = P.prefijo || (est.ordenFijo && est.tecnica !== 'napping' && fila1 ? String(fila1.CodigoProducto).replace(/\s*\d+$/, '') : tx('Muestra'));
  return {
    nombre: est.nombre, descripcion: est.descripcion || '', cuestionario: est.cuestionario || null, consentimiento: est.consentimiento || null, vinosTxt: vinos.join('\n'), porSesion: P.porSesion ?? 8, reps: P.reps ?? (est.sesiones || []).length ?? 1,
    nPan: P.nPanelistas ?? (est.panelistas || []).length, parejo: !!P.parejo, repetirCodigos: !!P.repetirCodigos, conNombre: !!est.conNombre, sesionesEnOrden: !!est.sesionesEnOrden, semilla: P.semilla ?? 1, atrTxt, tecnica: est.tecnica || 'descriptiva',
    escala: est.escala || 3, ordenAzar: !!est.ordenAzar, sugTxt: (est.sugerencias || []).join('\n'), dupTxt: (P.duplicados || []).join('\n'),
    hoja: (est.napping && est.napping.hoja) || 'rect', parcial, focosTxt: parcial ? tareas.join('\n') : 'Aspecto\nAroma\nBoca',
    palabras: (est.napping && est.napping.palabras) || (est.sorting && est.sorting.palabras) || 'opcional',
    gusto: est.cata ? est.cata.gusto !== false : true, conIdeal: !!(est.cata && est.cata.ideal), fijo: !!est.ordenFijo, prefijo: prefijo || tx('Muestra'),
    durTemp: (est.temporal && est.temporal.duracion) || 60, finTemp: (est.temporal && est.temporal.fin) || (est.tecnica === 'tcata' ? 'fijo' : 'libre'),
    conImagenes: !!(est.sorting && est.sorting.imagenes), imagenes: P.imagenes || null,
    rkTipo: (est.ranking && est.ranking.tipo) || 'preferencia', rkAtributo: (est.ranking && est.ranking.atributo) || '',
  };
}

// carga el estudio y abre el mismo formulario de "Nuevo estudio", en modo edición
function EditarEstudio({ eid, listo, cancelar }) {
  const [x, setX] = useState(null);
  const [msg, setMsg] = useState(null);
  useEffect(() => { Promise.all([datos.leerEstudio(eid), datos.disenoPrivado(eid)]).then(([est, priv]) => setX({ est, priv })).catch(e => setMsg({ t: 'error', m: textoError(e) })); }, [eid]);
  if (!x) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando…')}</p></div>;
  if (!x.est) return <p className="text-gray-500">{tx('No se encontró el estudio.')}</p>;
  return <NuevoEstudio editar={{ eid, ...x }} creado={listo} cancelar={cancelar} />;
}

// carga un estudio y abre "Nuevo estudio" con todo copiado y otro nombre: se crea como estudio aparte (sin respuestas)
function DuplicarEstudio({ eid, creado, cancelar }) {
  const [x, setX] = useState(null);
  const [msg, setMsg] = useState(null);
  useEffect(() => { Promise.all([datos.leerEstudio(eid), datos.disenoPrivado(eid), datos.listarEstudios().catch(() => [])]).then(([est, priv, todos]) => {
    const usados = new Set(todos.map(e => e.nombre));
    let nombre = tx('{0} (copia)', est.nombre); for (let i = 2; usados.has(nombre); i++) nombre = tx('{0} (copia {1})', est.nombre, i);
    setX({ est, priv, nombre, origen: eid });
  }).catch(e => setMsg({ t: 'error', m: textoError(e) })); }, [eid]);
  if (!x) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando…')}</p></div>;
  if (!tecnicaPermitida(x.est.tecnica || 'descriptiva')) return <div data-sin-permiso-tecnica>
    <Mensaje msg={{ t: 'error', m: tx('Tu cuenta no tiene permiso para crear estudios de {0}. Pedíselo al administrador total.', nombreTecnica(x.est.tecnica)) }}/>
    <button onClick={cancelar} className="text-sm text-purple-700 hover:underline">{tx('Volver')}</button></div>;
  return <NuevoEstudio base={x} creado={creado} cancelar={cancelar} />;
}

// ---- editor del cuestionario del consumidor (formulario del estudio y Configuración). valor = null (sin cuestionario)
// o { momento: 'inicio' | 'fin', preguntas: [{ id, texto, opciones }] }
function EditorCuestionario({ valor, cambiar }) {
  const ids = new Set((valor ? valor.preguntas : []).map(p => p.id));
  const propiasTxt = useMemo(() => (valor ? valor.preguntas.filter(p => /^p\d+$/.test(p.id)).map(p => [p.texto, ...p.opciones].join(' ; ')).join('\n') : ''), []);
  const [txt, setTxt] = useState(propiasTxt);
  const armar = (sel, t, momento) => ({ momento, preguntas: [...PREGUNTAS_PERFIL.filter(p => sel.has(p.id)), ...parsearPreguntasPropias(t)] });
  const activo = !!valor;
  const momento = (valor && valor.momento) || 'fin';
  const sel = new Set(PREGUNTAS_PERFIL.filter(p => ids.has(p.id)).map(p => p.id));
  return (
    <div className={`rounded-lg ${activo ? 'p-3 bg-sky-50 border border-sky-200' : ''}`} data-editor-cuestionario>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={activo} onChange={e => cambiar(e.target.checked ? armar(new Set(PERFIL_POR_DEFECTO), txt, 'fin') : null)} className="w-4 h-4 mt-0.5" />
        <span><b>{tx('Cuestionario del consumidor')}</b> {tx('(opcional): edad, género, consumo… Una sola vez por panelista; sirve para describir la muestra de consumidores y para segmentar los resultados.')}</span>
      </label>
      {activo && (
        <div className="mt-3 ml-6 space-y-3 text-sm">
          <div className="space-y-1">
            {PREGUNTAS_PERFIL.map(p => (
              <label key={p.id} className="flex items-start gap-2">
                <input type="checkbox" checked={sel.has(p.id)} className="mt-0.5"
                  onChange={e => { const n = new Set(sel); e.target.checked ? n.add(p.id) : n.delete(p.id); cambiar(armar(n, txt, momento)); }} />
                <span>{txSiHay(p.texto)} <span className="text-gray-400 text-xs">{p.opciones.length ? p.opciones.map(txSiHay).join(' · ') : tx('respuesta libre')}</span></span>
              </label>))}
          </div>
          <div>
            <p className="font-semibold text-gray-700">{tx('Preguntas propias (opcional)')}</p>
            <p className="text-xs text-gray-500 mb-1">{tx('Una por línea. Para dar opciones, separalas con punto y coma; sin opciones, la respuesta es libre.')}</p>
            <textarea className={inp + ' h-20 font-mono text-xs'} value={txt} placeholder={tx('¿Comprás yogur en el supermercado? ; Sí ; No\n¿Qué sabor preferís?')}
              onChange={e => { setTxt(e.target.value); cambiar(armar(sel, e.target.value, momento)); }} />
          </div>
          <div className="flex flex-wrap gap-4">
            <span className="font-semibold text-gray-700">{tx('¿Cuándo?')}</span>
            <label className="flex items-center gap-1"><input type="radio" checked={momento === 'inicio'} onChange={() => cambiar(armar(sel, txt, 'inicio'))} /> {tx('Antes de la primera muestra')}</label>
            <label className="flex items-center gap-1"><input type="radio" checked={momento === 'fin'} onChange={() => cambiar(armar(sel, txt, 'fin'))} /> {tx('Al terminar la sesión (recomendado)')}</label>
          </div>
          {valor.preguntas.length === 0 && <p className="text-xs text-amber-700">{tx('Elegí al menos una pregunta.')}</p>}
        </div>)}
    </div>
  );
}

// técnicas que el administrador puede usar al crear estudios (el administrador total, todas; ver Administradores)
const tecnicaPermitida = k => { const p = datos.misPermisos ? datos.misPermisos() : null; return !p || !p.tecnicas || p.tecnicas.includes(k); };
// catálogo para elegir la técnica (primer paso de "Nuevo estudio"): solo las permitidas, más la actual si se está editando
const catalogoTecnicas = (actual) => todasLasTecnicas().filter(x => tecnicaPermitida(x.k) || x.k === actual);
const todasLasTecnicas = () => [
  { k: 'descriptiva', t: tx('QDA (Quantitative Descriptive Analysis)'), d: tx('Cada panelista puntúa la intensidad de cada atributo en una escala continua de 0 a 10.'),
    panel: tx('Entrenado, 8 a 12'), muestras: tx('De a una, orden de Williams'), sale: tx('Medias, ANOVA, ACP') },
  { k: 'rata', t: tx('RATA (Rate-All-That-Apply)'), d: tx('Marca los descriptores presentes en cada muestra y su intensidad (bajo, medio, alto).'),
    panel: tx('Entrenado o semientrenado; también consumidores'), muestras: tx('De a una, orden de Williams'), sale: tx('Frecuencias e intensidades, ACP') },
  { k: 'cata', t: tx('CATA con aceptabilidad'), d: tx('Para consumidores: cuánto les gusta cada muestra y qué términos la describen. Con producto ideal opcional.'),
    panel: tx('Consumidores, 50 a 100 o más'), muestras: tx('De a una, orden de Williams'), sale: tx('Aceptabilidad, Q de Cochran, mapa, penalidades') },
  { k: 'flash', t: tx('Perfil Flash'), d: tx('Cada panelista crea sus propios descriptores y ordena todas las muestras juntas, de menos a más.'),
    panel: tx('Semientrenado o expertos, 5 a 10'), muestras: tx('Todas juntas, con letras'), sale: tx('Mapa de consenso (AFM)') },
  { k: 'sorting', t: tx('Sorting (agrupamiento libre)'), d: tx('Cada panelista arma grupos con las muestras que le parecen parecidas. Con palabras por grupo opcionales.'),
    panel: tx('Cualquiera, 15 a 30 o más'), muestras: tx('Todas juntas'), sale: tx('Mapa (MDS, DISTATIS), co-ocurrencias') },
  { k: 'napping', t: tx('Napping (mapeo proyectivo)'), d: tx('Cada panelista ubica las muestras en una hoja: parecidas cerca, distintas lejos. Con palabras opcionales.'),
    panel: tx('Cualquiera, 10 a 30'), muestras: tx('De a una y después todas en la hoja'), sale: tx('Mapa de consenso (AFM)') },
  { k: 'concurso', t: tx('Concurso de vinos (ficha OIV-UIOE)'), d: tx('Cada jurado puntúa cada muestra con la ficha de la OIV (sobre 100): vinos tranquilos, espumosos y de aguja, o bebidas espirituosas.'),
    panel: tx('Jurados de 5 a 7 miembros'), muestras: tx('De a una, mismo orden, número de servicio'), sale: tx('Nota final, medallas y límite del 30 %') },
  { k: 'triangular', t: tx('Prueba triangular (ISO 4120)'), d: tx('¿Se nota la diferencia? Cada panelista recibe tres muestras, dos iguales y una distinta, y tiene que encontrar la distinta.'),
    panel: tx('De 24 a 30 o más (múltiplo de 6)'), muestras: tx('Tríadas: 3 muestras con códigos'), sale: tx('Binomial, mínimo de aciertos, similitud') },
  { k: 'duotrio', t: tx('Prueba dúo-trío (ISO 10399)'), d: tx('Una muestra de referencia y dos con códigos: el panelista marca cuál es igual a la referencia. Simple y rápida, buena con productos que el panel conoce.'),
    panel: tx('32 a 40 o más'), muestras: tx('Referencia + 2 muestras con códigos'), sale: tx('Binomial (p₀ = 1/2), mínimo de aciertos, similitud') },
  { k: 'tetrada', t: tx('Prueba de tétrada'), d: tx('Cuatro muestras, dos de cada muestra: el panelista forma los dos pares iguales. Detecta la misma diferencia que la triangular con menos panelistas.'),
    panel: tx('De 18 a 30 (múltiplo de 6)'), muestras: tx('4 muestras con códigos'), sale: tx('Binomial (p₀ = 1/3), mínimo de aciertos, similitud') },
  { k: 'igualdif', t: tx('Prueba igual-diferente'), d: tx('Dos muestras: ¿son iguales o distintas? Cada panelista recibe un par igual y uno distinto. Útil con muestras intensas o que cansan.'),
    panel: tx('30 o más (múltiplo de 4)'), muestras: tx('Pares de muestras con códigos'), sale: tx('Prueba exacta de Fisher (distintas vs iguales)') },
  { k: 'jar', t: tx('Aceptabilidad con JAR'), d: tx('Consumidores: cuánto les gusta cada muestra (escala de 9 puntos) y, para cada característica, si le falta, está justa o le sobra. Con análisis de penalidades.'),
    panel: tx('Consumidores, 60 a 100 o más'), muestras: tx('De a una, orden de Williams'), sale: tx('Medias de agrado, distribución JAR, penalidades') },
  { k: 'tds', t: tx('TDS (dominancia temporal de las sensaciones)'), d: tx('Mientras prueba la muestra, el panelista toca en cada momento la sensación dominante, con un cronómetro. Muestra cómo evoluciona la sensación en la boca.'),
    panel: tx('Entrenado o semientrenado, 10 a 20 (también consumidores)'), muestras: tx('De a una, orden de Williams; hasta 10 atributos'), sale: tx('Curvas de dominancia con niveles de azar y significación, comparación entre productos') },
  { k: 'tcata', t: tx('TCATA (CATA temporal)'), d: tx('Mientras prueba la muestra, el panelista marca todo lo que percibe y lo desmarca cuando deja de percibirlo, con un cronómetro.'),
    panel: tx('Consumidores o panel, 30 o más'), muestras: tx('De a una, orden de Williams'), sale: tx('Curvas de citación, comparación entre productos (Fisher), tabla resumen') },
  { k: 'ranking', t: tx('Ranking (ordenamiento)'), d: tx('Cada panelista ordena todas las muestras: por preferencia (de la que más le gusta a la que menos) o por la intensidad de un atributo. Test de Friedman (ISO 8587).'),
    panel: tx('Consumidores (preferencia) o panel (intensidad)'), muestras: tx('Todas juntas, de 3 a 6'), sale: tx('Suma y media de rangos, Friedman, qué muestras difieren, distribución de posiciones') },
  { k: 'ti', t: tx('Tiempo-intensidad (TI)'), d: tx('Mientras prueba la muestra, el panelista mueve una barra según la intensidad de un atributo (por ejemplo, el amargor), con un cronómetro. Muestra cómo sube, llega al máximo y se apaga.'),
    panel: tx('Entrenado, 8 a 15'), muestras: tx('De a una, orden de Williams; 1 a 3 atributos'), sale: tx('Curvas medias, intensidad máxima, tiempo al máximo, duración y área con ANOVA') },
  { k: 'formulario', t: tx('Cuestionario (como Google Forms)'), d: tx('Preguntas de opción múltiple, casillas, escalas, cuadrículas, texto, número o fecha, en una o varias páginas. Se responde con un link o un QR.'),
    panel: tx('Cualquiera, sin límite de respuestas'), muestras: tx('No hace falta'), sale: tx('Resumen con gráficos, respuestas individuales y planilla') },
];

// logo de cada técnica (SVG propio, en el color de la técnica: usa currentColor)
const TRAZOS_TECNICA = {
  descriptiva: <><path d="M12 3l8 5.8-3 9.4H7L4 8.8z" opacity=".35"/><path d="M12 7l4.5 3.3-1.6 5.2H9.3l-2-5.6z" fill="currentColor" fillOpacity=".25"/><path d="M12 3v9M20 8.8L12 12M17 18.2L12 12M7 18.2L12 12M4 8.8L12 12" opacity=".35"/></>,
  rata: <><rect x="3" y="3.5" width="7" height="7" rx="1.5"/><path d="M4.8 7l1.6 1.6L9 5.6"/><path d="M13 20v-4M17 20v-8M21 20V8" strokeWidth="2.6"/><path d="M3 14.5h7M3 18.5h5"/></>,
  cata: <><rect x="3" y="4" width="5" height="5" rx="1"/><path d="M4.2 6.6l1 1 1.8-2"/><rect x="3" y="13" width="5" height="5" rx="1"/><path d="M11 6.5h3M11 15.5h2"/><path d="M18 20.5s-4.5-2.8-4.5-5.7a2.3 2.3 0 014.5-.7 2.3 2.3 0 014.5.7c0 2.9-4.5 5.7-4.5 5.7z" fill="currentColor" fillOpacity=".25"/></>,
  flash: <path d="M13.5 2.5L5 13.5h6l-1.5 8 8.5-11h-6z" fill="currentColor" fillOpacity=".25"/>,
  sorting: <><ellipse cx="7" cy="8" rx="4.5" ry="4"/><ellipse cx="17" cy="7" rx="4" ry="3.5"/><ellipse cx="12" cy="17.5" rx="5" ry="3.8"/><g fill="currentColor" stroke="none"><circle cx="5.6" cy="7.2" r="1.2"/><circle cx="8.4" cy="9" r="1.2"/><circle cx="16" cy="6.4" r="1.2"/><circle cx="18.2" cy="7.8" r="1.2"/><circle cx="9.8" cy="17.2" r="1.2"/><circle cx="12.6" cy="18.6" r="1.2"/><circle cx="14.6" cy="16.6" r="1.2"/></g></>,
  napping: <><rect x="2.5" y="4" width="19" height="16" rx="2"/><g fill="currentColor" stroke="none"><circle cx="7" cy="8.5" r="1.4"/><circle cx="9.5" cy="10.5" r="1.4"/><circle cx="16.5" cy="9" r="1.4"/><circle cx="14" cy="16" r="1.4"/><circle cx="6.5" cy="15.5" r="1.4"/></g></>,
  concurso: <><path d="M8 2.5l2.5 6M16 2.5l-2.5 6" /><circle cx="12" cy="14.5" r="6" fill="currentColor" fillOpacity=".2"/><path d="M12 11.3l1 2.1 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3-1.7-1.6 2.3-.3z" fill="currentColor" stroke="none"/></>,
  triangular: <><path d="M12 6.5L5.5 17.5h13z" opacity=".35" strokeDasharray="2 2"/><path d="M9.5 2.5h5l-.7 6h-3.6z"/><path d="M3 13.5h5l-.7 6h-3.6z"/><path d="M16 13.5h5l-.7 6h-3.6z" fill="currentColor" fillOpacity=".35"/></>,
  duotrio: <><path d="M9.5 2.5h5l-.7 6h-3.6z" fill="currentColor" fillOpacity=".35"/><path d="M3 13.5h5l-.7 6h-3.6z" fill="currentColor" fillOpacity=".35"/><path d="M16 13.5h5l-.7 6h-3.6z"/><path d="M10 9.5L6.5 12" strokeDasharray="1.5 1.5"/></>,
  tetrada: <><path d="M3 4h5l-.7 6h-3.6z" fill="currentColor" fillOpacity=".35"/><path d="M16 4h5l-.7 6h-3.6z"/><path d="M3 14h5l-.7 6h-3.6z"/><path d="M16 14h5l-.7 6h-3.6z" fill="currentColor" fillOpacity=".35"/><path d="M8 6.5c4 0 4 10 8 10" strokeDasharray="1.5 1.5" opacity=".6"/></>,
  igualdif: <><path d="M3.5 4h6l-.9 8h-4.2z" fill="currentColor" fillOpacity=".3"/><path d="M14.5 4h6l-.9 8h-4.2z"/><path d="M9.5 19.5h5M9.5 21.5h5" /><path d="M13 18.5l-2 4" /></>,
  jar: <><path d="M3 12h18" opacity=".4"/><path d="M12 7v10" strokeWidth="2.4"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/><path d="M4 9.5l-1.5 2.5L4 14.5M20 9.5l1.5 2.5-1.5 2.5"/><path d="M7 4.5c1.5-1.2 3.2-1.8 5-1.8s3.5.6 5 1.8" opacity=".6"/></>,
  tds: <><path d="M3 20.5h18M3 20.5V3.5" opacity=".45"/><path d="M5 17c2-1 3-9 5.5-9S13 15 15 15s3-6 5-6.5" strokeWidth="2"/><circle cx="10.5" cy="8" r="1.6" fill="currentColor"/><path d="M10.5 3v2" /></>,
  tcata: <><path d="M3 20.5h18M3 20.5V3.5" opacity=".45"/><rect x="6" y="5.5" width="8" height="3" rx="1" fill="currentColor" fillOpacity=".3"/><rect x="9" y="10.5" width="10" height="3" rx="1" fill="currentColor" fillOpacity=".3"/><rect x="5.5" y="15.5" width="6" height="3" rx="1" fill="currentColor" fillOpacity=".3"/></>,
  ranking: <><rect x="3.5" y="4" width="4" height="4" rx="1" fill="currentColor" fillOpacity=".25"/><rect x="3.5" y="10" width="4" height="4" rx="1"/><rect x="3.5" y="16" width="4" height="4" rx="1"/><path d="M10 6h10.5M10 12h7.5M10 18h4.5" strokeWidth="2"/></>,
  ti: <><path d="M3 20.5h18M3 20.5V3.5" opacity=".45"/><path d="M4.5 19c2.5 0 3-12.5 6-12.5S14 15 21 18" strokeWidth="2" fill="currentColor" fillOpacity=".2"/><path d="M10.5 6.5V3" strokeDasharray="1.5 1.5" opacity=".6"/></>,
  formulario: <><rect x="4.5" y="3.5" width="15" height="18" rx="2"/><path d="M9 3.5V2.5h6v1"/><circle cx="8.5" cy="9" r="1.2"/><path d="M11.5 9h5"/><rect x="7.3" y="12.8" width="2.4" height="2.4" rx=".4"/><path d="M11.5 14h5M8 18.5h8.5"/></>,
};
function IconoTecnica({ k, className = 'w-6 h-6' }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">{TRAZOS_TECNICA[k] || TRAZOS_TECNICA.descriptiva}</svg>;
}

function ElegirTecnica({ elegir, cancelar }) {
  const [info, setInfo] = useState(null);   // en pantallas táctiles, la ⓘ muestra la explicación
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <h2 className="text-xl font-bold text-gray-800">{tx('Nuevo estudio')}</h2>
        <button onClick={cancelar} className="text-sm text-gray-500 hover:underline">{tx('Cancelar')}</button>
      </div>
      <p className="text-gray-600 mb-4">{tx('¿Qué técnica vas a usar? Pasá el mouse sobre cada una (o tocá la ⓘ) para ver de qué se trata.')}</p>
      {!catalogoTecnicas().length && <p className="text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3 mb-4" data-sin-tecnicas>{tx('Tu cuenta no tiene ninguna técnica habilitada para crear estudios. Pedíselo al administrador total.')}</p>}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 pb-40" data-elegir-tecnica>
        {catalogoTecnicas().map((x, n) => (
          <div key={x.k} className="relative group" onMouseLeave={() => info === x.k && setInfo(null)}>
            <button type="button" onClick={() => elegir(x.k)} data-tecnica={x.k} title=""
              className="w-full h-full rounded-2xl border-2 border-gray-200 hover:border-purple-500 hover:shadow-md focus:border-purple-500 outline-none p-4 flex flex-col items-center text-center gap-2 transition bg-white">
              <span className={`w-16 h-16 rounded-2xl grid place-items-center ${TECNICAS[x.k].color}`}><IconoTecnica k={x.k} className="w-10 h-10" /></span>
              <span className="font-bold text-gray-800 text-sm leading-tight">{txSiHay(TECNICAS[x.k].corto)}</span>
            </button>
            <button type="button" onClick={() => setInfo(info === x.k ? null : x.k)} aria-label={tx('Qué es {0}', txSiHay(TECNICAS[x.k].corto))}
              className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full text-gray-400 hover:text-purple-700 text-sm leading-none" data-info-tecnica={x.k}>ⓘ</button>
            <div role="tooltip" data-detalle-tecnica={x.k}
              className={`${info === x.k ? 'block' : 'hidden'} group-hover:block group-focus-within:block absolute z-30 top-full mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-gray-200 bg-white shadow-xl p-4 text-left pointer-events-none
                ${n % 2 ? 'right-0' : 'left-0'} sm:left-1/2 sm:right-auto sm:-translate-x-1/2`}>
              <p className="font-bold text-gray-800">{x.t}</p>
              <p className="text-sm text-gray-600 mt-1">{x.d}</p>
              <dl className="mt-2 text-xs text-gray-500 space-y-0.5">
                <div><dt className="inline font-semibold text-gray-600">{tx('Panel:')} </dt><dd className="inline">{x.panel}</dd></div>
                <div><dt className="inline font-semibold text-gray-600">{tx('Muestras:')} </dt><dd className="inline">{x.muestras}</dd></div>
                <div><dt className="inline font-semibold text-gray-600">{tx('Resultado:')} </dt><dd className="inline">{x.sale}</dd></div>
              </dl>
            </div>
          </div>))}
      </div>
    </div>
  );
}

// ---- Concurso de vinos: formulario propio (la ficha define los criterios; no hay atributos que cargar)
const partirMuestra = l => { const m = l.split(/\t|;/); return [m[0].replace(/\s+/g, ' ').trim(), (m.slice(1).join(' ') || '').replace(/\s+/g, ' ').trim()]; };
function FormConcurso({ creado, cancelar, editar = null, base = null, cambiarTecnica = null, selectorTecnica = null }) {
  const desde = editar || base;
  const ini = useMemo(() => {
    if (!desde) return { nombre: '', descripcion: '', ficha: 'tranquilos', vinosTxt: '', nJur: 7, porSerie: 15, enOrden: false };
    const e = desde.est, P = desde.priv.parametros || {}, cats = (e.concurso && e.concurso.categorias) || {};
    const cod = {}; desde.priv.filas.forEach(f => { if (!cod[f.NombreProducto]) cod[f.NombreProducto] = f.CodigoProducto; });
    const vinos = P.vinos || Object.keys(cod);
    return { nombre: base ? base.nombre : e.nombre, descripcion: e.descripcion || '', ficha: (e.concurso && e.concurso.ficha) || 'tranquilos',
      vinosTxt: vinos.map(v => (cats[cod[v]] ? `${v} ; ${cats[cod[v]]}` : v)).join('\n'), nJur: e.panelistas.length, porSerie: P.porSesion || 15, enOrden: !!e.sesionesEnOrden };
  }, []);
  const [nombre, setNombre] = useState(ini.nombre);
  const [descripcion, setDescripcion] = useState(ini.descripcion);
  const [ficha, setFicha] = useState(ini.ficha);
  const [vinosTxt, setVinosTxt] = useState(ini.vinosTxt);
  const [nJur, setNJur] = useState(ini.nJur);
  const [porSerie, setPorSerie] = useState(ini.porSerie);
  const [enOrden, setEnOrden] = useState(ini.enOrden);
  const [semilla] = useState(() => Math.floor(Math.random() * 1e6));
  const [prev, setPrev] = useState(null);
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [nResp, setNResp] = useState(editar ? null : 0);
  const [aceptaBorrar, setAceptaBorrar] = useState(false);
  useEffect(() => { if (editar) datos.contarRespuestas(editar.eid).then(setNResp).catch(() => setNResp(0)); }, []);
  const lineas = vinosTxt.split(/\r?\n/).map(partirMuestra).filter(([v]) => v);
  const vinos = lineas.map(x => x[0]);
  useEffect(() => { setPrev(null); }, [vinosTxt, nJur, porSerie, ficha]);
  const generar = () => {
    setMsg(null);
    if (!nombre.trim()) return setMsg({ t: 'error', m: tx('Poné un nombre al concurso.') });
    if (vinos.length < 2) return setMsg({ t: 'error', m: tx('Cargá al menos 2 muestras.') });
    const rep = vinos.filter((v, i) => vinos.indexOf(v) !== i);
    if (rep.length) return setMsg({ t: 'error', m: tx('Hay muestras repetidas: ') + [...new Set(rep)].join(', ') + tx('. Si son productos distintos, agregales algo que las diferencie (marca, lote…).') });
    if (vinos.some(v => v.includes('|') || v.length > 120)) return setMsg({ t: 'error', m: tx('Los nombres no pueden tener el carácter | ni más de 120 caracteres.') });
    if (vinos.length > 900) return setMsg({ t: 'error', m: tx('Máximo 900 muestras (números de servicio de 3 cifras).') });
    if (!(Number(nJur) >= 1 && Number(nJur) <= 60)) return setMsg({ t: 'error', m: tx('La cantidad de jurados tiene que estar entre 1 y 60.') });
    if (!(Number(porSerie) >= 1 && Number(porSerie) <= 50)) return setMsg({ t: 'error', m: tx('Cada serie puede tener entre 1 y 50 muestras.') });
    setPrev(generarDisenoConcurso({ vinos, porSesion: Number(porSerie), nPanelistas: Number(nJur), semilla }));
  };
  const guardar = async () => {
    setOcupado(true); setMsg(null);
    try {
      if (editar && nResp > 0) { if (!aceptaBorrar) throw new Error(tx('Para guardar los cambios hay que borrar las respuestas.')); await datos.borrarRespuestas(editar.eid); }
      const catDe = Object.fromEntries(lineas); const categorias = {};
      prev.sesiones.forEach(s => s.muestras.forEach(m => { if (catDe[m.vino]) categorias[m.codigo] = catDe[m.vino].slice(0, 40); }));
      const campos = {
        nombre: nombre.trim(), descripcion: descripcion.trim().slice(0, 2000), tecnica: 'concurso',
        atributos: FICHAS_OIV[ficha].filas.map(f => f.k), estructura: null, escala: 3, ordenAzar: false, sugerencias: [],
        napping: null, sorting: null, cata: null, ordenFijo: false, codigoAcceso: '',
        concurso: { ficha, categorias }, sesionesEnOrden: prev.sesiones.length > 1 && enOrden,
        sesiones: prev.sesiones.map(s => ({ Sesion: s.Sesion, NMuestras: s.NMuestras, Vinos: s.Vinos })),
        panelistas: Array.from({ length: Number(nJur) }, (_, i) => 'V' + (i + 1)),
        diseno: prev.diseno,
        parametros: { vinos, duplicados: [], reps: 1, porSesion: Number(porSerie), nPanelistas: Number(nJur), parejo: true, semilla },
      };
      if (editar) { await datos.editarEstudio(editar.eid, campos); creado(editar.eid); return; }
      creado(await datos.crearEstudio(campos));
    } catch (e) { setMsg({ t: 'error', m: textoError(e) }); setOcupado(false); }
  };
  const fichaSel = FICHAS_OIV[ficha];
  const catDe = Object.fromEntries(lineas);
  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-gray-800">{editar ? tx('Editar concurso: {0}', editar.est.nombre) : base ? tx('Duplicar concurso: {0}', base.est.nombre) : tx('Nuevo concurso de vinos')}</h2>
        <button onClick={cancelar} className="text-sm text-gray-500 hover:underline">{tx('Cancelar')}</button>
      </div>
      {editar && nResp > 0 && (
        <div className="mb-4 rounded-xl border-2 border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 space-y-2">
          <p>{tx('⚠️ Este concurso ya tiene')} <b>{nResp}</b> {nResp === 1 ? tx('ficha cargada') : tx('fichas cargadas')}{tx('. Para guardar cambios en las muestras, la ficha o los jurados hay que borrarlas')}
            (descargalas antes en Resultados). Para cambiar solo el nombre o la descripción, usá Configuración.</p>
          <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={aceptaBorrar} onChange={e => setAceptaBorrar(e.target.checked)} className="w-4 h-4" />
            {tx('Borrar las')} {nResp} {tx('fichas al guardar los cambios')}</label>
        </div>)}
      <div className="grid lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-xl border-2 border-purple-200 bg-purple-50 p-3 flex items-center justify-between gap-2" data-tecnica-elegida="concurso">
            <span className="text-sm text-gray-600">{tx('Técnica:')} <b className="text-gray-800">{tx('Concurso de vinos (ficha OIV-UIOE)')}</b></span>
            {cambiarTecnica ? <button type="button" onClick={cambiarTecnica} className="text-sm text-purple-700 hover:underline shrink-0">{tx('Cambiar')}</button> : selectorTecnica}
          </div>
          <div>
            <span className="text-sm font-semibold text-gray-700">{tx('¿Qué se evalúa? (define la ficha)')}</span>
            <div className="grid gap-2 mt-1" data-fichas>
              {Object.entries(FICHAS_OIV).map(([k, f]) => (
                <button key={k} type="button" onClick={() => setFicha(k)} data-ficha={k}
                  className={`text-left rounded-xl border-2 p-3 ${ficha === k ? 'border-purple-600 bg-purple-50' : 'border-gray-200 hover:border-purple-300'}`}>
                  <p className="font-bold text-gray-800 text-sm">{txSiHay(f.nombre)}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{tx('Ficha OIV-UIOE (anexo {0}) · {1} criterios · 100 puntos', f.anexo, f.filas.length)}{k === 'espumosos' ? tx(' · incluye efervescencia') : k === 'espirituosas' ? tx(' · incluye tipicidad') : ''}</p>
                </button>))}
            </div>
          </div>
          <Campo label={tx('Nombre del concurso')}><input className={inp} value={nombre} onChange={e => setNombre(e.target.value)} placeholder={tx('Ej: Concurso Vendimia 2026 – Tintos')} /></Campo>
          <Campo label={tx('Descripción (opcional)')} ayuda={tx('La ven solo los administradores, no los jurados.')}>
            <textarea className={inp + ' h-16 text-sm'} value={descripcion} maxLength={2000} onChange={e => setDescripcion(e.target.value)} />
          </Campo>
          <Campo label={tx('Muestras inscriptas ({0})', vinos.length)} ayuda={tx('Una por línea, en el orden en que se van a degustar (la norma pide ordenarlas por categoría, cosecha y azúcar). Opcional: la categoría después de un punto y coma, por ejemplo “Malbec Reserva 2022 ; III-A-21”. Los jurados ven solo el número de servicio y la categoría.')}>
            <textarea className={inp + ' h-48 font-mono text-sm'} value={vinosTxt} onChange={e => setVinosTxt(e.target.value)} placeholder={tx('Bodega A – Malbec 2023 ; III-A-21\nBodega B – Malbec 2022 ; III-A-21\nBodega C – Cabernet 2021 ; III-A-21\n…')} />
          </Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo label={tx('Jurados')} ayuda={tx('La norma: 7 por jurado, nunca menos de 5.')}><input type="number" min="1" className={inp} value={nJur} onChange={e => setNJur(e.target.value)} /></Campo>
            <Campo label={tx('Muestras por serie')} ayuda={tx('Series de 15; máximo 45 muestras por día.')}><input type="number" min="1" max="50" className={inp} value={porSerie} onChange={e => setPorSerie(e.target.value)} /></Campo>
          </div>
          {vinos.length > Number(porSerie) && Number(porSerie) > 0 && (
            <label className="flex items-start gap-2 text-sm text-gray-700" data-en-orden-form>
              <input type="checkbox" checked={enOrden} onChange={e => setEnOrden(e.target.checked)} className="w-4 h-4 mt-0.5" />
              <span><b>{tx('Hacer las series en orden')}</b>{tx(': un jurado no puede empezar la serie 2 sin haber terminado la 1. Se puede cambiar después en Configuración.')}</span>
            </label>)}
          {Number(nJur) < 5 && <p className="text-xs text-amber-800">{tx('La norma OIV pide al menos 5 jurados (en principio 7). Con menos se puede usar igual, por ejemplo para practicar.')}</p>}
          <button onClick={generar} className={btn + ' w-full bg-purple-600 hover:bg-purple-700 text-white'}>{tx('Generar vista previa')}</button>
          <Mensaje msg={msg}/>
        </div>
        <div className="lg:col-span-3">
          {!prev ? (
            <div className="border-2 border-dashed rounded-xl p-6 text-sm text-gray-600 space-y-2">
              <p className="font-semibold text-gray-800">{tx('Cómo funciona')}</p>
              <p>{tx('Cada jurado escribe su nombre al entrar y degusta las muestras')} <b>{tx('de a una, en el orden de la lista')}</b>{tx('. Cada muestra tiene un')} <b>{tx('número de servicio')}</b> {tx('de 3 cifras al azar, el mismo para todos: es el que se pone en la botella enfundada.')}</p>
              <p>{tx('Para cada muestra completa la ficha')} <b>{fichaSel.nombre}</b>: {fichaSel.filas.length} {tx('criterios con 5 casillas, de Excelente a Insuficiente, que suman hasta 100 puntos. Puede marcar')} <b>{tx('“Eliminado por defecto mayor”')}</b> {tx('y dejar observaciones.')}</p>
              <p>{tx('En Análisis se calcula la nota de cada muestra (promedio de los jurados, descartando las notas que se apartan 7 puntos o más), las medallas (Gran Oro ≥ 92, Oro ≥ 85, Plata ≥ 82, Bronce ≥ 80) y el límite del 30 % de muestras premiadas.')}</p>
            </div>
          ) : (
            <div>
              <p className="text-sm text-gray-700 mb-2"><b>{prev.totalMuestras}</b> {tx('muestras en')} <b>{prev.sesiones.length}</b> {tx('serie')}{prev.sesiones.length === 1 ? '' : 's'} · <b>{nJur}</b> {tx('jurados · ficha')} {fichaSel.nombre}</p>
              <div className="space-y-3 max-h-[28rem] overflow-y-auto pr-1" data-vista-previa>
                {prev.sesiones.map(s => (
                  <div key={s.Sesion} className="border rounded-xl p-3">
                    <p className="font-semibold text-gray-800 mb-1">{tx('Serie')} {s.Sesion.replace(/^S/, '')} · {s.NMuestras} {tx('muestras')}</p>
                    <table className="text-sm w-full"><tbody>{s.muestras.map((m, i) => (
                      <tr key={m.codigo} className="border-t"><td className="py-1 pr-2 text-gray-400 w-8">{i + 1}º</td><td className="py-1 pr-3 font-bold">{m.codigo}</td><td className="py-1 pr-3">{m.vino}</td><td className="py-1 text-gray-500">{catDe[m.vino] || ''}</td></tr>))}
                    </tbody></table>
                  </div>))}
              </div>
              <button onClick={guardar} disabled={ocupado || (editar && (nResp == null || (nResp > 0 && !aceptaBorrar)))}
                className={btn + ' w-full mt-3 bg-emerald-600 hover:bg-emerald-700 text-white py-3'}>{ocupado ? tx('Guardando…') : editar ? tx('Guardar los cambios') : tx('Crear y publicar el concurso')}</button>
            </div>)}
        </div>
      </div>
    </div>
  );
}

// ---- Prueba triangular: formulario propio
function FormTriangular({ creado, cancelar, editar = null, base = null, cambiarTecnica = null, selectorTecnica = null }) {
  const desde = editar || base;
  const ini = useMemo(() => {
    if (!desde) return { nombre: '', descripcion: '', paresTxt: '', nPan: 24, comentario: true, cuest: null, cons: null };
    const e = desde.est, P = desde.priv.parametros || {};
    return { nombre: base ? base.nombre : e.nombre, descripcion: e.descripcion || '', paresTxt: (P.pares || []).map(p => `${p.a} ; ${p.b}`).join('\n'),
      nPan: e.panelistas.length, comentario: !(e.triangular && e.triangular.comentario === false), cuest: e.cuestionario || null, cons: e.consentimiento || null };
  }, []);
  const [nombre, setNombre] = useState(ini.nombre);
  const [descripcion, setDescripcion] = useState(ini.descripcion);
  const [paresTxt, setParesTxt] = useState(ini.paresTxt);
  const [nPan, setNPan] = useState(ini.nPan);
  const [comentario, setComentario] = useState(ini.comentario);
  const [cuestionario, setCuestionario] = useState(ini.cuest);
  const [consentimiento, setConsentimiento] = useState(ini.cons);
  const [semilla] = useState(() => Math.floor(Math.random() * 1e6));
  const [prev, setPrev] = useState(null);
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [nResp, setNResp] = useState(editar ? null : 0);
  const [aceptaBorrar, setAceptaBorrar] = useState(false);
  const [calc, setCalc] = useState({ alfa: 0.05, beta: 0.2, pd: 0.3 });
  useEffect(() => { if (editar) datos.contarRespuestas(editar.eid).then(setNResp).catch(() => setNResp(0)); }, []);
  const pares = paresTxt.split(/\r?\n/).map(l => l.split(/;|\t/).map(x => x.replace(/\s+/g, ' ').trim())).filter(x => x[0]).map(x => ({ a: x[0], b: x[1] || '' }));
  useEffect(() => { setPrev(null); }, [paresTxt, nPan]);
  const generar = () => {
    setMsg(null);
    if (!nombre.trim()) return setMsg({ t: 'error', m: tx('Poné un nombre a la prueba.') });
    if (errorConsentimiento(consentimiento)) return setMsg({ t: 'error', m: errorConsentimiento(consentimiento) });
    if (!pares.length) return setMsg({ t: 'error', m: tx('Cargá al menos un par de muestras: “Muestra A ; Muestra B”.') });
    const malo = pares.find(p => !p.b || p.a === p.b);
    if (malo) return setMsg({ t: 'error', m: tx('En la línea “{0}” faltan las dos muestras separadas por punto y coma (y tienen que ser distintas).', malo.a) });
    if (pares.length > 10) return setMsg({ t: 'error', m: tx('Como máximo 10 pares por estudio.') });
    if (pares.some(p => (p.a + p.b).includes('|'))) return setMsg({ t: 'error', m: tx('Los nombres no pueden tener el carácter |.') });
    const n = Number(nPan);
    if (!(n >= 2 && n <= 200)) return setMsg({ t: 'error', m: tx('La cantidad de panelistas tiene que estar entre 2 y 200.') });
    if (n * pares.length > 300) return setMsg({ t: 'error', m: tx('Demasiadas muestras para códigos de 3 cifras: panelistas × pares tiene que ser 300 o menos.') });
    setPrev(generarDisenoTriangular({ pares, nPanelistas: n, semilla }));
  };
  const guardar = async () => {
    setOcupado(true); setMsg(null);
    try {
      if (editar && nResp > 0) { if (!aceptaBorrar) throw new Error(tx('Para guardar los cambios hay que borrar las respuestas.')); await datos.borrarRespuestas(editar.eid); }
      const campos = {
        nombre: nombre.trim(), descripcion: descripcion.trim().slice(0, 2000), tecnica: 'triangular',
        atributos: [], estructura: null, escala: 3, ordenAzar: false, sugerencias: [], napping: null, sorting: null, cata: null, concurso: null, ordenFijo: false, codigoAcceso: '',
        triangular: { pares: pares.length, comentario }, cuestionario: cuestionario && cuestionario.preguntas.length ? cuestionario : null, consentimiento: limpiarConsentimiento(consentimiento),
        sesiones: prev.sesiones, panelistas: Array.from({ length: Number(nPan) }, (_, i) => 'V' + (i + 1)), diseno: prev.diseno,
        parametros: { vinos: [...new Set(pares.flatMap(p => [p.a, p.b]))], pares, duplicados: [], reps: 1, porSesion: pares.length, nPanelistas: Number(nPan), parejo: true, semilla },
      };
      if (editar) { await datos.editarEstudio(editar.eid, campos); creado(editar.eid); return; }
      creado(await datos.crearEstudio(campos));
    } catch (e) { setMsg({ t: 'error', m: textoError(e) }); setOcupado(false); }
  };
  const necesarios = panelistasNecesarios(calc.alfa, calc.beta, calc.pd);
  const conteo = prev ? Object.fromEntries(prev.pares.map((_, i) => [i, {}])) : null;
  if (prev) prev.diseno.filter(d => d.Orden % 3 === 1).forEach(d => { const c = conteo[d.Rep - 1]; c[d.Patron] = (c[d.Patron] || 0) + 1; });
  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-gray-800">{editar ? tx('Editar prueba: {0}', editar.est.nombre) : base ? tx('Duplicar prueba: {0}', base.est.nombre) : tx('Nueva prueba triangular')}</h2>
        <button onClick={cancelar} className="text-sm text-gray-500 hover:underline">{tx('Cancelar')}</button>
      </div>
      {editar && nResp > 0 && (
        <div className="mb-4 rounded-xl border-2 border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 space-y-2">
          <p>{tx('⚠️ Esta prueba ya tiene')} <b>{nResp}</b> {tx('respuesta')}{nResp === 1 ? '' : 's'}. Para guardar cambios hay que borrarlas (descargalas antes en Resultados).</p>
          <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={aceptaBorrar} onChange={e => setAceptaBorrar(e.target.checked)} className="w-4 h-4" /> {tx('Borrar las respuestas al guardar')}</label>
        </div>)}
      <div className="grid lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-xl border-2 border-purple-200 bg-purple-50 p-3 flex items-center justify-between gap-2" data-tecnica-elegida="triangular">
            <span className="text-sm text-gray-600">{tx('Técnica:')} <b className="text-gray-800">{tx('Prueba triangular (ISO 4120)')}</b></span>
            {cambiarTecnica ? <button type="button" onClick={cambiarTecnica} className="text-sm text-purple-700 hover:underline shrink-0">{tx('Cambiar')}</button> : selectorTecnica}
          </div>
          <Campo label={tx('Nombre de la prueba')}><input className={inp} value={nombre} onChange={e => setNombre(e.target.value)} placeholder={tx('Ej: Corcho natural vs técnico')} /></Campo>
          <Campo label={tx('Descripción (opcional)')} ayuda={tx('La ven solo los administradores.')}>
            <textarea className={inp + ' h-16 text-sm'} value={descripcion} maxLength={2000} onChange={e => setDescripcion(e.target.value)} /></Campo>
          <Campo label={tx('Pares de muestras ({0})', pares.length)} ayuda={tx('Un par por línea: las dos muestras a comparar, separadas por punto y coma. Cada par es una tríada para cada panelista.')}>
            <textarea className={inp + ' h-28 font-mono text-sm'} value={paresTxt} onChange={e => setParesTxt(e.target.value)} placeholder={tx('Yogur testigo ; Yogur con menos azúcar\nYogur testigo ; Yogur con otro cultivo')} />
          </Campo>
          <Campo label={tx('Panelistas')} ayuda={tx('Conviene un múltiplo de 6, para que los 6 órdenes de presentación salgan la misma cantidad de veces.')}>
            <input type="number" min="2" className={inp} value={nPan} onChange={e => setNPan(e.target.value)} /></Campo>
          {Number(nPan) % 6 !== 0 && <p className="text-xs text-amber-800">{tx('Con {0} panelistas los órdenes no quedan perfectamente balanceados (lo ideal: {1}).', nPan, Math.ceil(Number(nPan) / 6) * 6)}</p>}
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={comentario} onChange={e => setComentario(e.target.checked)} className="w-4 h-4 mt-0.5" />
            <span>{tx('Pedir un comentario opcional: “¿en qué se diferencia?”')}</span></label>
          <EditorCuestionario valor={cuestionario} cambiar={setCuestionario} />
          <EditorConsentimiento valor={consentimiento} cambiar={setConsentimiento} />
          <button onClick={generar} className={btn + ' w-full bg-purple-600 hover:bg-purple-700 text-white'}>{tx('Generar vista previa')}</button>
          <Mensaje msg={msg}/>
        </div>
        <div className="lg:col-span-3 space-y-4">
          {prev ? (
            <div>
              <p className="text-sm text-gray-700 mb-2"><b>{prev.pares.length}</b> {tx('par')}{prev.pares.length === 1 ? '' : 'es'} · <b>{nPan}</b> {tx('panelistas ·')} <b>{prev.diseno.length}</b> {tx('muestras con código')}</p>
              <div className="space-y-2" data-vista-previa>
                {prev.pares.map((p, i) => (
                  <div key={i} className="border rounded-xl p-3 text-sm">
                    <p className="font-semibold text-gray-800">{tx('Par')} {i + 1}: {p.a} <span className="text-gray-400">{tx('vs')}</span> {p.b}</p>
                    <p className="text-xs text-gray-500 mt-1">{tx('Órdenes de presentación:')} {['AAB', 'ABA', 'BAA', 'ABB', 'BAB', 'BBA'].map(o => `${o} ×${conteo[i][o] || 0}`).join(' · ')}</p>
                  </div>))}
              </div>
              <p className="text-xs text-gray-500 mt-2">A = {prev.pares[0].a}; B = {prev.pares[0].b}{tx('. La planilla de servicio dice qué muestra lleva cada código.')}</p>
              <button onClick={guardar} disabled={ocupado || (editar && (nResp == null || (nResp > 0 && !aceptaBorrar)))}
                className={btn + ' w-full mt-3 bg-emerald-600 hover:bg-emerald-700 text-white py-3'}>{ocupado ? tx('Guardando…') : editar ? tx('Guardar los cambios') : tx('Crear y publicar la prueba')}</button>
            </div>
          ) : (
            <div className="border-2 border-dashed rounded-xl p-5 text-sm text-gray-600 space-y-2">
              <p className="font-semibold text-gray-800">{tx('Cómo funciona')}</p>
              <p>{tx('Cada panelista recibe, por cada par,')} <b>{tx('tres muestras con códigos')}</b>{tx(': dos iguales y una distinta. Las prueba en el orden indicado y marca cuál es la distinta (aunque no esté seguro: es elección forzada).')}</p>
              <p>{tx('Si los productos no se diferencian, acierta por azar 1 de cada 3. El análisis calcula si hubo')} <b>{tx('más aciertos que los esperables por azar')}</b> {tx('(binomial, ISO 4120) y, si no los hubo, hasta qué punto se puede afirmar que son')} <b>{tx('similares')}</b>.</p>
            </div>)}
          <div className="rounded-xl bg-gray-50 border p-4 text-sm" data-calculadora>
            <p className="font-semibold text-gray-800 mb-2">{tx('¿Cuántos panelistas hacen falta?')}</p>
            <div className="flex flex-wrap gap-3 items-center">
              <label>α <select value={calc.alfa} onChange={e => setCalc({ ...calc, alfa: Number(e.target.value) })} className="border rounded px-1 py-0.5 bg-white">{[0.1, 0.05, 0.01].map(x => <option key={x} value={x}>{x}</option>)}</select></label>
              <label>β <select value={calc.beta} onChange={e => setCalc({ ...calc, beta: Number(e.target.value) })} className="border rounded px-1 py-0.5 bg-white">{[0.2, 0.1, 0.05].map(x => <option key={x} value={x}>{x}</option>)}</select></label>
              <label>{tx('Discriminadores (pd)')} <select value={calc.pd} onChange={e => setCalc({ ...calc, pd: Number(e.target.value) })} className="border rounded px-1 py-0.5 bg-white">{[0.5, 0.4, 0.3, 0.25, 0.2].map(x => <option key={x} value={x}>{Math.round(x * 100)} %</option>)}</select></label>
              <span>→ <b className="text-lg">{necesarios ?? tx('más de 400')}</b> {tx('panelistas')}</span>
            </div>
            <p className="text-xs text-gray-500 mt-2">{tx('α: riesgo de decir que hay diferencia cuando no la hay. β: riesgo de no detectar una diferencia que sí existe, si al menos un')} {Math.round(calc.pd * 100)} {tx('% de las personas la percibe.')}
              {' '}{tx('Para mostrar')} <b>{tx('similitud')}</b> {tx('importa β (y un pd chico); para mostrar')} <b>{tx('diferencia')}</b>, α.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function NuevoEstudio({ creado, cancelar, editar = null, base = null, tecnicaElegida = '', elegirTecnica = null }) {
  const F = editar ? formDesde(editar.est, editar.priv) : base ? { ...formDesde(base.est, base.priv), nombre: base.nombre } : LS.get('pf_form', {});
  const [nombre, setNombre] = useState(F.nombre ?? '');
  const [descripcion, setDescripcion] = useState(F.descripcion ?? '');
  const [cuestionario, setCuestionario] = useState(F.cuestionario ?? null);
  const [consentimiento, setConsentimiento] = useState(F.consentimiento ?? null);
  const [vinosTxt, setVinosTxt] = useState(F.vinosTxt ?? '');
  const [porSesion, setPorSesion] = useState(F.porSesion ?? 8);
  const [reps, setReps] = useState(F.reps ?? 3);
  const [nPan, setNPan] = useState(F.nPan ?? 16);
  const [parejo, setParejo] = useState(F.parejo ?? false);
  const [repetirCodigos, setRepetirCodigos] = useState(F.repetirCodigos ?? false);
  const [pideNombre, setPideNombre] = useState(F.conNombre ?? false);
  const [enOrden, setEnOrden] = useState(F.sesionesEnOrden ?? false);   // no se puede empezar una sesión sin terminar las anteriores   // RATA: el panelista escribe su nombre (con diseño de Williams)   // RATA: mismo juego de códigos (mismas copas) en todas las sesiones
  const [semilla, setSemilla] = useState(() => F.semilla ?? (Math.floor(Math.random() * 99999) + 1));
  const [atrTxt, setAtrTxt] = useState(F.atrTxt ?? '');
  const [tecnica, setTecnica] = useState((!editar && !base && tecnicaElegida) || (F.tecnica ?? 'descriptiva'));
  // nuevo estudio: la técnica se elige en el primer paso (viene de la ruta #admin/nuevo/<técnica>)
  useEffect(() => { if (elegirTecnica && tecnicaElegida && tecnicaElegida !== tecnica) { setTecnica(tecnicaElegida); if (tecnicaElegida === 'cata') setOrdenAzar(true); } }, [tecnicaElegida]);
  const [escala, setEscala] = useState(F.escala ?? 3);
  useEffect(() => { if (tecnica === 'jar' && !editar && !base && escala !== 3 && escala !== 5) setEscala(5); if (tecnica === 'jar' && !editar && !base && F.tecnica !== 'jar') setEscala(5); }, [tecnica]);
  const [ordenAzar, setOrdenAzar] = useState(F.ordenAzar ?? false);
  const [sugTxt, setSugTxt] = useState(F.sugTxt ?? '');
  const [dupTxt, setDupTxt] = useState(F.dupTxt ?? '');
  const [hoja, setHoja] = useState(F.hoja ?? 'rect');
  const [parcial, setParcial] = useState(F.parcial ?? false);
  const [focosTxt, setFocosTxt] = useState(F.focosTxt ?? 'Aspecto\nAroma\nBoca');
  const [palabras, setPalabras] = useState(F.palabras ?? 'opcional');
  const [gusto, setGusto] = useState(F.gusto ?? true);
  const [conIdeal, setConIdeal] = useState(F.conIdeal ?? false);
  const [fijo, setFijo] = useState(F.fijo ?? false);
  const [prefijo, setPrefijo] = useState(F.prefijo ?? tx('Muestra'));
  const [durTemp, setDurTemp] = useState(F.durTemp ?? 60);
  const [finTemp, setFinTemp] = useState(F.finTemp ?? null);   // null = lo habitual de la técnica (TDS: lo termina el panelista; TCATA: duración fija)
  const [pideCodigo, setPideCodigo] = useState(false);          // por defecto no se pide código
  // Sorting con imágenes: [{ id, nombre, data, nueva }]; al editar o duplicar se cargan las del estudio de origen
  const [conImagenes, setConImagenes] = useState(F.conImagenes ?? false);
  const [rkTipo, setRkTipo] = useState(F.rkTipo ?? 'preferencia');
  const [rkAtributo, setRkAtributo] = useState(F.rkAtributo ?? '');
  const [imgs, setImgs] = useState([]);
  const origenImgs = editar ? editar.eid : base ? base.origen : null;
  const [cargandoImgs, setCargandoImgs] = useState(!!(origenImgs && F.imagenes));
  useEffect(() => {
    if (!origenImgs || !F.imagenes) return;
    const orden = (F.vinosTxt || '').split('\n');
    Promise.all(Object.entries(F.imagenes).sort((a, b) => orden.indexOf(a[0]) - orden.indexOf(b[0]))
      .map(async ([nombre, id]) => ({ id, nombre, data: await datos.leerImagen(origenImgs, id), nueva: !editar })))
      .then(l => setImgs(l.filter(x => x.data))).catch(e => setMsg({ t: 'error', m: textoError(e) })).finally(() => setCargandoImgs(false));
  }, []);
  const [codigoNuevo, setCodigoNuevo] = useState(() => generarCodigo());
  const [nResp, setNResp] = useState(editar ? null : 0);
  const [aceptaBorrar, setAceptaBorrar] = useState(false);
  useEffect(() => { if (editar) datos.contarRespuestas(editar.eid).then(setNResp).catch(() => setNResp(0)); }, []);
  useEffect(() => { if (editar || base) return; LS.set('pf_form', { nombre, vinosTxt, porSesion, reps, nPan, parejo, semilla, atrTxt, tecnica, escala, ordenAzar, sugTxt, hoja, parcial, focosTxt, palabras, gusto, conIdeal, fijo, prefijo }); },
    [nombre, vinosTxt, porSesion, reps, nPan, parejo, semilla, atrTxt, tecnica, escala, ordenAzar, sugTxt, hoja, parcial, focosTxt, palabras, gusto, conIdeal, fijo, prefijo]);
  const [prev, setPrev] = useState(null);
  useEffect(() => { setPrev(null); }, [repetirCodigos]);
  useEffect(() => { if (prev) window.scrollTo(0, 0); }, [prev]);   // la revisión arranca arriba
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  const lineas = t => t.split(/\r?\n|\t|;/).map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const usaImagenes = tecnica === 'sorting' && conImagenes;
  const vinos = usaImagenes ? imgs.map(i => i.nombre.replace(/\s+/g, ' ').trim()).filter(Boolean) : lineas(vinosTxt);
  const claveImgs = usaImagenes ? imgs.map(i => i.id + ':' + i.nombre).join('|') : '';
  useEffect(() => { setPrev(null); }, [claveImgs, usaImagenes]);
  const desc = useMemo(() => parsearDescriptores(atrTxt), [atrTxt]);
  const atributos = desc.claves;
  const esRata = tecnica === 'rata', esFlash = tecnica === 'flash', esNap = tecnica === 'napping', esCata = tecnica === 'cata', esSort = tecnica === 'sorting', esRank = tecnica === 'ranking';
  const esTemp = esTemporal(tecnica), finT = finTemp || (tecnica === 'tcata' ? 'fijo' : 'libre');
  const juntas = esFlash || esNap || esSort || esRank;   // todas las muestras en la misma sesión, sin lista fija de atributos
  const focos = [...new Set(lineas(focosTxt).map(f => f.replace(/[_|]/g, ' ').slice(0, 30)))].slice(0, 6);
  const tareas = esNap ? (parcial ? focos : ['Global']) : [];
  // ideas para Perfil Flash: una por línea; se aceptan títulos "# Modalidad" (como la lista común del cap. 7)
  const sugerencias = sugTxt.split(/\r?\n/).map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 300);
  const nIdeas = sugerencias.filter(x => !x.startsWith('#')).length;
  const duplicados = esRank ? [] : [...new Set(lineas(dupTxt))];
  const dupMalos = duplicados.filter(d => !vinos.includes(d));
  const porSesionEf = esFlash ? Math.max(1, vinos.length) : esNap || esSort || esRank ? Math.max(1, vinos.length + duplicados.length) : Number(porSesion);
  const dup = vinos.filter((v, i) => vinos.indexOf(v) !== i);
  const conFijo = fijo && (!juntas || esNap);   // orden fijo: "Muestra 1, Muestra 2…" (QDA, RATA, CATA) o letras A, B, C… (Napping)
  const nSesionesPrev = !juntas && vinos.length && Number(porSesion) > 0 ? tamaniosSesiones(vinos.length * Number(reps || 1), Number(porSesion), parejo).length : 0;
  const puedeRepetir = esRata && !conFijo && nSesionesPrev > 1;
  const conRepetir = puedeRepetir && repetirCodigos;
  const pref = prefijo.replace(/[|]/g, '').replace(/\s+/g, ' ').trim() || tx('Muestra');

  const generar = () => {
    setMsg(null);
    if (!nombre.trim()) return setMsg({ t: 'error', m: tx('Poné un nombre al estudio.') });
    if (errorConsentimiento(consentimiento)) return setMsg({ t: 'error', m: errorConsentimiento(consentimiento) });
    if (vinos.length < 1) return setMsg({ t: 'error', m: tx('Pegá al menos un producto.') });
    if (dup.length) return setMsg({ t: 'error', m: tx('Hay productos repetidos: ') + [...new Set(dup)].join(', ') });
    if (vinos.some(v => v.includes('|'))) return setMsg({ t: 'error', m: tx('Los nombres de productos no pueden tener el carácter |') });
    if (!juntas && !atributos.length) return setMsg({ t: 'error', m: tx('Agregá al menos un descriptor.') });
    if (esNap && vinos.length + duplicados.length < 4) return setMsg({ t: 'error', m: tx('El Napping necesita al menos 4 muestras para ocupar las dos dimensiones de la hoja.') });
    if (usaImagenes && cargandoImgs) return setMsg({ t: 'error', m: tx('Esperá a que terminen de cargar las imágenes.') });
    if (usaImagenes && imgs.some(i => !i.nombre.trim())) return setMsg({ t: 'error', m: tx('Hay imágenes sin nombre: el nombre es el del producto en los resultados.') });
    if (usaImagenes && new Set(vinos).size !== vinos.length) return setMsg({ t: 'error', m: tx('Hay imágenes con el mismo nombre: {0}', [...new Set(vinos.filter((v, i) => vinos.indexOf(v) !== i))].join(', ')) });
    if (esRank && vinos.length < 3) return setMsg({ t: 'error', m: tx('El ranking necesita al menos 3 muestras.') });
    if (esRank && vinos.length > 12) return setMsg({ t: 'error', m: tx('En un ranking el máximo es de 12 muestras (lo habitual: de 3 a 6): con más, ordenar se vuelve poco confiable.') });
    if (esRank && rkTipo === 'intensidad' && !rkAtributo.trim()) return setMsg({ t: 'error', m: tx('Escribí el atributo por el que se ordenan las muestras (por ejemplo, dulzor).') });
    if (esSort && vinos.length + duplicados.length < 4) return setMsg({ t: 'error', m: tx('El Sorting necesita al menos 4 muestras (lo habitual: de 6 a 20).') });
    if ((esNap || esSort) && dupMalos.length) return setMsg({ t: 'error', m: tx('Estos duplicados no están en la lista de productos: ') + dupMalos.join(', ') });
    if (esNap && parcial && !focos.length) return setMsg({ t: 'error', m: tx('Escribí al menos un foco para el Napping parcial (ej. Aroma).') });
    if (esFlash && vinos.length < 3) return setMsg({ t: 'error', m: tx('El Perfil Flash necesita al menos 3 muestras para ordenar.') });
    if (esFlash && vinos.length + duplicados.length > 26) return setMsg({ t: 'error', m: tx('En Perfil Flash las muestras se codifican con letras: máximo 26 (A–Z), duplicados incluidos.') });
    if (esFlash && dupMalos.length) return setMsg({ t: 'error', m: tx('Estos duplicados no están en la lista de productos: ') + dupMalos.join(', ') });
    if (!juntas && desc.dup.length) return setMsg({ t: 'error', m: tx('Hay descriptores repetidos en el mismo grupo: ') + desc.dup.join(', ') });
    if (!juntas && desc.malos.length) return setMsg({ t: 'error', m: tx('Descriptores con el carácter | o demasiado largos: ') + desc.malos.join(', ') });
    if (esCata && atributos.some(a => a.toLowerCase() === GUSTO.toLowerCase())) return setMsg({ t: 'error', m: tx('“{0}” está reservado para la escala de agrado: usá otro nombre de término.', GUSTO) });
    if (pideCodigo && normalizarCodigo(codigoNuevo).length < 4) return setMsg({ t: 'error', m: tx('El código de acceso tiene que tener al menos 4 letras o números.') });
    if (tecnica === 'ti' && atributos.length > 6) return setMsg({ t: 'error', m: tx('En tiempo-intensidad el máximo es de 6 atributos: cada uno es otra prueba de la muestra.') });
    if (esTemp && atributos.length > 20) return setMsg({ t: 'error', m: tx('En {0} los atributos tienen que entrar en una pantalla: máximo 20 (lo habitual es de 6 a 10).', txSiHay(TECNICAS[tecnica].corto)) });
    if (esTemp && !(Number(durTemp) >= 10 && Number(durTemp) <= 600)) return setMsg({ t: 'error', m: tx('La duración tiene que estar entre 10 y 600 segundos.') });
    if (atributos.length > 300) return setMsg({ t: 'error', m: tx('Máximo 300 descriptores por estudio.') });
    if (!juntas && Number(porSesion) > vinos.length) return setMsg({ t: 'error', m: tx('No puede haber más productos por sesión ({0}) que productos distintos ({1}): un producto no se repite dentro de una sesión.', porSesion, vinos.length) });
    if (conFijo && esNap && vinos.length + duplicados.length > 26) return setMsg({ t: 'error', m: tx('Con letras hay un máximo de 26 muestras (A–Z), duplicados incluidos.') });
    if (conFijo && !esNap && `${pref} ${vinos.length}`.length > 10) return setMsg({ t: 'error', m: tx('El nombre de las muestras es demasiado largo: “{0} {1}” (máximo 10 caracteres). Usá un prefijo más corto.', pref, vinos.length) });
    if (vinos.length * reps > 900) return setMsg({ t: 'error', m: tx('Demasiadas muestras para códigos de 3 dígitos (máx. 900 productos × repeticiones).') });
    setPrev(esFlash
      ? generarDisenoFlash({ vinos, reps: Number(reps), duplicados, nPanelistas: Number(nPan), semilla: Number(semilla) })
      : esNap && conFijo
      // Napping didáctico: mismo orden para todos y letras A, B, C… (como el Perfil Flash)
      ? generarDisenoNapFijo({ vinos, duplicados, reps: Number(reps), nPanelistas: Number(nPan) })
      : esNap || esSort || esRank
      // Napping, Sorting y Ranking: todas las muestras en la sesión, orden de cata balanceado (Williams), códigos de 3 cifras; duplicados como muestras aparte
      ? generarDiseno({ vinos: [...vinos, ...duplicados.map(d => `${d} (dup)`)], porSesion: porSesionEf, reps: Number(reps), nPanelistas: Number(nPan), parejo: false, semilla: Number(semilla) })
      : conFijo
      ? generarDisenoFijo({ vinos, porSesion: porSesionEf, reps: Number(reps), nPanelistas: Number(nPan), parejo, prefijo: pref })
      : generarDiseno({ vinos, porSesion: porSesionEf, reps: Number(reps), nPanelistas: Number(nPan), parejo, semilla: Number(semilla), repetirCodigos: conRepetir }));
  };

  const guardar = async () => {
    setOcupado(true); setMsg(null);
    try {
      if (editar && nResp > 0) { if (!aceptaBorrar) throw new Error(tx('Para guardar los cambios hay que borrar las respuestas.')); await datos.borrarRespuestas(editar.eid); }
      const campos = {
        nombre: nombre.trim(), descripcion: descripcion.trim().slice(0, 2000), tecnica,
        cuestionario: cuestionario && cuestionario.preguntas.length ? cuestionario : null, consentimiento: limpiarConsentimiento(consentimiento),
        conNombre: esRata && !conFijo && pideNombre,
        sesionesEnOrden: (juntas ? Number(reps) : nSesionesPrev) > 1 && enOrden,
        atributos: juntas ? [] : atributos, estructura: juntas ? null : desc.estructura,
        escala: esRata || tecnica === 'jar' ? Number(escala) : 3, ordenAzar: juntas ? false : ordenAzar,
        sugerencias: esFlash || ((esNap || esSort) && palabras !== 'no') ? sugerencias : [],
        napping: esNap ? { hoja, tareas, palabras } : null,
        sorting: esSort ? { palabras, ...(usaImagenes ? { imagenes: true } : {}) } : null,
        ranking: esRank ? { tipo: rkTipo, ...(rkTipo === 'intensidad' ? { atributo: rkAtributo.trim().slice(0, 40) } : {}) } : null,
        ordenFijo: conFijo,
        codigoAcceso: pideCodigo ? normalizarCodigo(codigoNuevo) : '',
        cata: esCata ? { gusto, ideal: conIdeal } : null,
        temporal: esTemp ? { duracion: Number(durTemp), fin: finT } : null,
        sesiones: prev.sesiones.map(s => ({ Sesion: s.Sesion, NMuestras: s.NMuestras, Vinos: s.Vinos })),
        panelistas: Array.from({ length: Number(nPan) }, (_, i) => 'V' + (i + 1)),
        diseno: prev.diseno,
        parametros: { vinos, duplicados: juntas ? duplicados : [], reps: Number(reps), porSesion: porSesionEf, nPanelistas: Number(nPan), parejo, semilla: Number(semilla), ...(conFijo && !esNap ? { prefijo: pref } : {}), ...(conRepetir ? { repetirCodigos: true } : {}), ...(usaImagenes ? { imagenes: Object.fromEntries(imgs.map(i => [i.nombre.replace(/\s+/g, ' ').trim(), i.id])) } : {}) },
      };
      const viejas = Object.values((editar && F.imagenes) || {});
      if (editar) {
        await datos.editarEstudio(editar.eid, campos);
        const quedan = usaImagenes ? imgs.map(i => i.id) : [];
        await datos.guardarImagenes(editar.eid, usaImagenes ? imgs.filter(i => i.nueva) : [], viejas.filter(id => !quedan.includes(id)));
        creado(editar.eid); return;
      }
      const id = await datos.crearEstudio(campos);
      if (usaImagenes) {
        try { await datos.guardarImagenes(id, imgs); }
        catch (e) { throw new Error(tx('El estudio se creó, pero no se pudieron subir las imágenes ({0}). Abrilo con ✎ Editar y volvé a guardarlo.', textoError(e))); }
      }
      if (!base) LS.set('pf_form', { atrTxt, porSesion, reps, nPan, parejo, tecnica, escala, ordenAzar, sugTxt, hoja, parcial, focosTxt, palabras, gusto, conIdeal, fijo, prefijo });
      creado(id);
    } catch (e) { setMsg({ t: 'error', m: textoError(e) }); }
    finally { setOcupado(false); }
  };

  const balanceado = prev ? prev.sesiones.every(s => Number(nPan) % s.filasWilliams === 0) : true;
  // armado: título del bloque de lo que se evalúa, opciones avanzadas (abiertas si ya hay alguna en uso) y resumen vivo
  const tituloEvalua = esRank ? tx('Qué se ordena') : esFlash ? tx('Descriptores') : (esNap || esSort) ? tx('Palabras') : esRata ? tx('Descriptores') : esCata ? tx('Términos') : tecnica === 'jar' ? tx('Características JAR') : tx('Atributos');
  const [avanzadasAbiertas] = useState(() => !!(F.repetirCodigos || F.conNombre || F.fijo || F.cuestionario || F.consentimiento));
  const resumenAvanzadas = [
    !conFijo && tx('semilla {0}', semilla),
    conFijo && tx('mismo orden para todos'),
    esRata && pideNombre && !conFijo && tx('con nombre'),
    puedeRepetir && repetirCodigos && tx('códigos repetidos'),
    cuestionario && tx('con cuestionario'),
    consentimiento && tx('con consentimiento'),
    !editar && pideCodigo && tx('con código de acceso'),
  ].filter(Boolean).join(' · ');
  const resumenVivo = (() => {
    const nP = Number(nPan) || 0, nR = Number(reps) || 0, nV = usaImagenes ? imgs.length : vinos.length;
    if (!nV || !nR || !nP) return tx('Completá los productos, las repeticiones y los panelistas.');
    const tam = juntas ? Array(nR).fill(nV + (esRank ? 0 : duplicados.length)) : (Number(porSesion) > 0 ? tamaniosSesiones(nV * nR, Number(porSesion), parejo) : []);
    if (!tam.length) return tx('Completá cuántos productos van por sesión.');
    if (!juntas && Number(porSesion) > nV) return tx('Hay más productos por sesión ({0}) que productos distintos ({1}): bajá los productos por sesión.', porSesion, nV);
    const total = tam.reduce((a, b) => a + b, 0);
    const filas = [...new Set(tam.filter(k => k > 1).map(k => (k % 2 ? 2 * k : k)))];
    const aviso = !esFlash && !conFijo && filas.some(k => nP % k !== 0) ? tx(' Para que el orden de Williams quede balanceado, los panelistas deberían ser múltiplo de {0}.', filas.join(tx(' y de '))) : '';
    return (tam.length === 1 ? tx('{0} productos · 1 sesión · {1} panelistas → cada panelista evalúa {2} muestras.', nV, nP, total)
      : tx('{0} productos · {1} sesiones ({2}) · {3} panelistas → cada panelista evalúa {4} muestras.', nV, tam.length, tam.join(' + '), nP, total)) + aviso;
  })();
  if (elegirTecnica && !tecnicaElegida) return <ElegirTecnica elegir={elegirTecnica} cancelar={cancelar} />;
  if (tecnica === 'formulario') return <FormFormulario creado={creado} cancelar={cancelar} editar={editar} base={base}
    cambiarTecnica={elegirTecnica ? () => elegirTecnica('') : null}
    selectorTecnica={<select aria-label={tx('Técnica')} value={tecnica} onChange={e => setTecnica(e.target.value)} className="text-sm border border-purple-200 rounded-lg px-2 py-1 bg-white">
      {catalogoTecnicas(tecnica).map(x => <option key={x.k} value={x.k}>{txSiHay(TECNICAS[x.k].corto)}</option>)}</select>} />;
  if (esDiferencia(tecnica)) return <FormDiferencia tipo={tecnica} creado={creado} cancelar={cancelar} editar={editar} base={base}
    cambiarTecnica={elegirTecnica ? () => elegirTecnica('') : null}
    selectorTecnica={<select aria-label={tx('Técnica')} value={tecnica} onChange={e => setTecnica(e.target.value)} className="text-sm border border-purple-200 rounded-lg px-2 py-1 bg-white">
      {catalogoTecnicas(tecnica).map(x => <option key={x.k} value={x.k}>{txSiHay(TECNICAS[x.k].corto)}</option>)}</select>} />;
  if (tecnica === 'triangular') return <FormTriangular creado={creado} cancelar={cancelar} editar={editar} base={base}
    cambiarTecnica={elegirTecnica ? () => elegirTecnica('') : null}
    selectorTecnica={<select aria-label={tx('Técnica')} value={tecnica} onChange={e => setTecnica(e.target.value)} className="text-sm border border-purple-200 rounded-lg px-2 py-1 bg-white">
      {catalogoTecnicas(tecnica).map(x => <option key={x.k} value={x.k}>{txSiHay(TECNICAS[x.k].corto)}</option>)}</select>} />;
  if (tecnica === 'concurso') return <FormConcurso creado={creado} cancelar={cancelar} editar={editar} base={base}
    cambiarTecnica={elegirTecnica ? () => elegirTecnica('') : null}
    selectorTecnica={<select aria-label={tx('Técnica')} value={tecnica} onChange={e => setTecnica(e.target.value)} className="text-sm border border-purple-200 rounded-lg px-2 py-1 bg-white">
      {catalogoTecnicas(tecnica).map(x => <option key={x.k} value={x.k}>{txSiHay(TECNICAS[x.k].corto)}</option>)}</select>} />;
  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-gray-800">{editar ? tx('Editar estudio: {0}', editar.est.nombre) : base ? tx('Duplicar estudio: {0}', base.est.nombre) : tx('Nuevo estudio')}</h2>
        <button onClick={cancelar} className="text-sm text-gray-500 hover:underline">{tx('Cancelar')}</button>
      </div>
      {base && <p className="mb-4 rounded-lg bg-sky-50 text-sky-900 text-sm p-3">{tx('Es una copia de')} <b>{base.est.nombre}</b> {tx('con los mismos productos, descriptores y opciones,')} <b>{tx('sin respuestas')}</b>.
        {tx('Cambiá el nombre y lo que haga falta, tocá “Generar vista previa” y después “Crear y publicar”. Queda como un estudio aparte, con su propio link y QR; el original no se toca.')}</p>}
      {editar && (nResp > 0
        ? <div className="mb-4 rounded-xl border-2 border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 space-y-2">
            <p>{tx('⚠️ Este estudio ya tiene')} <b>{nResp}</b> {tx('respuesta')}{nResp === 1 ? '' : 's'}{tx('. Si cambiás productos, descriptores o el diseño, esas respuestas dejan de coincidir,')}
              {' '}{tx('así que')} <b>{tx('para guardar los cambios hay que borrarlas')}</b> {tx('(no se puede deshacer: si las necesitás, descargalas antes en Resultados).')}
              {' '}{tx('Para cambiar solo el nombre o la descripción, usá Configuración: no borra nada.')}</p>
            <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={aceptaBorrar} onChange={e => setAceptaBorrar(e.target.checked)} className="w-4 h-4" />
              {tx('Borrar las')} {nResp} {tx('respuestas al guardar los cambios')}</label>
          </div>
        : <p className="mb-4 rounded-lg bg-sky-50 text-sky-900 text-sm p-3">{tx('Cambiá lo que necesites, tocá “Generar vista previa” y después “Guardar los cambios”.')}
            {' '}{tx('Se mantienen el link, el código QR, el código de acceso, la carpeta y con quién está compartido. Si cambiás el diseño, la planilla de servicio y los códigos cambian: reimprimila.')}</p>)}
      {prev ? (
        <div data-revisar>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <button type="button" onClick={() => { setPrev(null); window.scrollTo(0, 0); }} className="text-sm text-purple-700 hover:underline" data-volver-editar>{tx('← Volver a editar')}</button>
            <span className="text-sm text-gray-500">{tx('Revisá el diseño. Nada se publica hasta que lo guardes.')}</span>
          </div>
                <h2 className="text-lg font-bold text-gray-800 mb-1">{tx('Vista previa:')} {prev.sesiones.length} {prev.sesiones.length === 1 ? tx('sesión') : tx('sesiones')}</h2>
                <p className="text-sm text-gray-600 mb-3">
                  <b>{nombreTecnica(tecnica)}</b> · {esRank ? (rkTipo === 'intensidad' ? tx('ordenar por {0}', rkAtributo || '…') : tx('ordenar por preferencia')) : esSort ? (palabras === 'no' ? tx('sin palabras') : palabras === 'obligatorio' ? tx('palabras obligatorias por grupo') : tx('palabras opcionales por grupo')) : esNap ? `${txSiHay(HOJAS[hoja].nombre)} · ${parcial ? tx('parcial: ') + focos.join(', ') : tx('global')} · ${palabras === 'no' ? tx('sin palabras') : palabras === 'obligatorio' ? tx('palabras obligatorias') : tx('palabras opcionales')}` : esFlash ? tx('descriptores propios de cada panelista') : `${atributos.length} ${palabraLista(tecnica)}${esCata ? (gusto ? tx(' · con agrado') : tx(' · sin agrado')) + (conIdeal ? tx(' · con ideal') : '') : ''}`}{!juntas && desc.hayGrupos ? tx(' en {0} grupos', desc.estructura.filter(i => i.t === 'g1').length || desc.estructura.filter(i => i.t === 'g2').length) : ''} ·{' '}
                  {tx('{0} muestras ({1}{2} productos × {3} rep.) · {4} panelistas · {5} evaluaciones en total', prev.totalMuestras, vinos.length, juntas && duplicados.length ? (duplicados.length > 1 ? tx(' + {0} duplicados', duplicados.length) : tx(' + 1 duplicado')) : '', reps, nPan, prev.diseno.length)}
                </p>
                {!esFlash && !balanceado && (
                  <p className="text-sm bg-amber-50 text-amber-800 p-3 rounded-lg mb-3">
                    {tx('Para que el diseño de Williams quede completamente balanceado, el número de panelistas debería ser múltiplo de')} {
                      [...new Set(prev.sesiones.map(s => s.filasWilliams))].join(' y ')}. Igual se puede usar.
                  </p>
                )}
                <div className="overflow-auto max-h-[420px] border rounded-lg">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-100 sticky top-0"><tr>
                      <th className="p-2 text-left">{tx('Sesión')}</th><th className="p-2 text-left">N</th><th className="p-2 text-left">{esFlash ? tx('Muestras (letra: producto)') : conFijo ? tx('Orden de servicio (igual para todos)') : tx('Productos (repetición, código)')}</th>
                    </tr></thead>
                    <tbody>{prev.sesiones.map(s => (
                      <tr key={s.Sesion} className="border-t align-top">
                        <td className="p-2 font-bold">{s.Sesion}</td><td className="p-2">{s.NMuestras}</td>
                        <td className="p-2">{s.muestras.map(m => esFlash || conFijo
                          ? <span key={m.vino} className="inline-block bg-amber-50 border border-amber-200 rounded px-2 py-0.5 mr-1 mb-1"><b className="text-amber-700">{m.codigo}</b>: {m.vino}{conFijo && Number(reps) > 1 ? <span className="text-gray-500"> r{m.rep}</span> : ''}</span>
                          : <span key={m.vino} className="inline-block bg-gray-100 rounded px-2 py-0.5 mr-1 mb-1">{m.vino} <span className="text-gray-500">r{m.rep}</span> <b>{m.codigo}</b></span>)}</td>
                      </tr>))}
                    </tbody>
                  </table>
                </div>
                <button onClick={guardar} disabled={ocupado || (editar && (nResp == null || (nResp > 0 && !aceptaBorrar)))}
                  className="mt-4 w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-lg disabled:opacity-50">
                  {ocupado ? tx('Guardando…') : editar ? tx('Guardar los cambios') : tx('Crear y publicar este estudio')}
                </button>
          <Mensaje msg={msg}/>
        </div>
      ) : (
      <div className="space-y-5" data-armado>
          <div className="rounded-xl border-2 border-purple-200 bg-purple-50 p-3" data-tecnica-elegida={tecnica}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-gray-600">{tx('Técnica:')} <b className="text-gray-800">{(todasLasTecnicas().find(x => x.k === tecnica) || todasLasTecnicas()[0]).t}</b></span>
              {elegirTecnica
                ? <button type="button" onClick={() => elegirTecnica('')} className="text-sm text-purple-700 hover:underline shrink-0">{tx('Cambiar')}</button>
                : <select aria-label={tx('Técnica')} value={tecnica} onChange={e => { setTecnica(e.target.value); if (e.target.value === 'cata') setOrdenAzar(true); }}
                    className="text-sm border border-purple-200 rounded-lg px-2 py-1 bg-white">
                    {catalogoTecnicas(tecnica).map(x => <option key={x.k} value={x.k}>{txSiHay(TECNICAS[x.k].corto)}</option>)}
                  </select>}
            </div>
            <p className="text-xs text-gray-500 mt-1">{(todasLasTecnicas().find(x => x.k === tecnica) || todasLasTecnicas()[0]).d}</p>
          </div>
        <Bloque titulo={tx('Datos del estudio')}>
          <div className="grid md:grid-cols-2 gap-4">
          <Campo label={tx('Nombre del estudio')}>
            <input className={inp} value={nombre} onChange={e => setNombre(e.target.value)} placeholder={tx('Ej: Yogures bebibles 2026')} />
          </Campo>
          <Campo label={tx('Descripción (opcional)')} ayuda={tx('De qué se trata: objetivo, tratamientos, quién evalúa… La ven solo los administradores, no los panelistas.')}>
            <textarea className={inp + ' h-20 text-sm'} value={descripcion} maxLength={2000} onChange={e => setDescripcion(e.target.value)}
              placeholder={tx('Ej: Efecto de reducir el azúcar (0, 15 y 30 %) en un yogur bebible. Panel entrenado de la facultad.')} />
          </Campo>
          </div>
        </Bloque>
        <Bloque titulo={usaImagenes ? tx('Imágenes y sesiones') : tx('Productos y sesiones')}>
          <div className="grid md:grid-cols-2 gap-x-6 gap-y-4">
            <div className="space-y-3">
          {esSort && (
            <div className="flex rounded-xl bg-gray-100 p-1 text-sm" role="radiogroup" aria-label={tx('Qué agrupan los panelistas')} data-estimulos>
              {[[false, tx('Muestras (productos)')], [true, tx('🖼 Imágenes')]].map(([v, t]) => (
                <button key={String(v)} type="button" role="radio" aria-checked={conImagenes === v} onClick={() => setConImagenes(v)} data-con-imagenes={String(v)}
                  className={`flex-1 py-2 rounded-lg font-semibold ${conImagenes === v ? 'bg-white shadow text-purple-700' : 'text-gray-600'}`}>{t}</button>))}
            </div>)}
          {usaImagenes
            ? <Campo label={tx('Imágenes ({0})', imgs.length)}><EditorImagenes imgs={imgs} setImgs={setImgs} cargando={cargandoImgs} setMsg={setMsg} /></Campo>
            : <Campo label={tx('Productos ({0})', vinos.length)} ayuda={tx('Uno por línea. Podés pegar una columna desde Excel.')}>
            <textarea className={inp + ' h-40 font-mono text-sm'} value={vinosTxt} onChange={e => setVinosTxt(e.target.value)} placeholder={tx('T1R1\nT1R2\nT2R1\n…')} />
          </Campo>}
            </div>
            <div className="space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <Campo label={juntas ? tx('Repeticiones (= sesiones)') : tx('Repeticiones')}><input type="number" min="1" className={inp} value={reps} onChange={e => setReps(e.target.value)} /></Campo>
            {juntas
              ? <Campo label={tx('Muestras por sesión')}><input disabled className={inp + ' bg-gray-100'} value={(vinos.length + duplicados.length) || '—'} /></Campo>
              : <Campo label={tx('Productos por sesión')}><input type="number" min="1" className={inp} value={porSesion} onChange={e => setPorSesion(e.target.value)} /></Campo>}
            <Campo label={tx('Panelistas')}><input type="number" min="1" className={inp} value={nPan} onChange={e => setNPan(e.target.value)} /></Campo>
          </div>
          {!juntas && <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={parejo} onChange={e => setParejo(e.target.checked)} className="w-4 h-4" />
            {tx('Repartir parejo entre sesiones (ej. 24 muestras de a 7 → 6+6+6+6 en vez de 7+7+7+3)')}
          </label>}
          {(juntas ? Number(reps) : nSesionesPrev) > 1 && (
            <label className="flex items-start gap-2 text-sm text-gray-700" data-en-orden-form>
              <input type="checkbox" checked={enOrden} onChange={e => setEnOrden(e.target.checked)} className="w-4 h-4 mt-0.5" />
              <span><b>{tx('Hacer las sesiones en orden')}</b>{tx(': un panelista no puede empezar la sesión 2 sin haber terminado la 1, y así. Se puede cambiar después en Configuración.')}</span>
            </label>)}
          {juntas && !esRank && (
            <Campo label={tx('Duplicados (opcional) · {0}', duplicados.length)}
              ayuda={tx('Productos que se sirven dos veces en la misma sesión, con otra letra, para mirar la repetibilidad en el mapa. Pocos, y el panelista no debe saberlo. Uno por línea, con el mismo nombre que en la lista de productos.')}>
              <textarea className={inp + ' h-16 text-sm'} value={dupTxt} onChange={e => setDupTxt(e.target.value)} />
              {dupMalos.length > 0 && <span className="block text-xs text-red-600 mt-1">{tx('No están en la lista de productos:')} {dupMalos.join(', ')}</span>}
            </Campo>
          )}
            </div>
          </div>
        </Bloque>
        <Bloque titulo={tituloEvalua}>
          <div className="grid md:grid-cols-2 gap-x-6 gap-y-4">
            <div className="space-y-3">
          {esNap || esSort
            ? (palabras !== 'no' && <Campo label={tx('Lista de ayuda para las palabras (opcional) · {0} términos', nIdeas)}
                ayuda={<>{tx('El panelista la puede desplegar y tocar los términos que le sirvan. Uno por línea; se pueden agrupar con')} <code>{tx('# Aroma')}</code>…
                  {tx('Con consumidores, una lista puede sesgar las respuestas.')}</>}>
                <textarea className={inp + ' h-24 text-sm font-mono'} value={sugTxt} onChange={e => setSugTxt(e.target.value)} placeholder={tx('# Aroma\nFrutado\nAmaderado\n# Boca\nÁcido\nSuave')} />
              </Campo>)
            : esRank
            ? <div className="space-y-3" data-opciones-ranking>
                <div className="text-sm bg-amber-50 text-amber-900 rounded-lg p-3 space-y-1">
                  <p>{tx('Cada panelista recibe')} <b>{tx('todas las muestras juntas')}</b> {tx('(códigos de 3 cifras; orden de cata sugerido, balanceado con Williams) y las')} <b>{tx('ordena')}</b>{tx(', sin empates. Se analiza con el test de Friedman y la comparación de sumas de rangos de la ISO 8587.')}</p>
                  <p>{tx('Lo habitual: de 3 a 6 muestras. Para preferencia, consumidores (60 o más); para intensidad, panel entrenado o semientrenado.')}</p>
                </div>
                <Campo label={tx('Qué ordenan')}>
                  <select className={inp} value={rkTipo} onChange={e => setRkTipo(e.target.value)} data-rk-tipo>
                    <option value="preferencia">{tx('Preferencia: de la que más gusta a la que menos (ranking hedónico)')}</option>
                    <option value="intensidad">{tx('Intensidad de un atributo: de menos a más')}</option>
                  </select>
                </Campo>
                {rkTipo === 'intensidad' && <Campo label={tx('Atributo')} ayuda={tx('Por ejemplo: dulzor, amargor, acidez. El panelista lee “Ordená las muestras según su dulzor”.')}>
                  <input className={inp} value={rkAtributo} maxLength={40} onChange={e => setRkAtributo(e.target.value)} placeholder={tx('dulzor')} data-rk-atributo /></Campo>}
              </div>
            : esFlash
            ? <Campo label={tx('Lista de ayuda (opcional) · {0} términos', nIdeas)}
                ayuda={<>{tx('Los descriptores los crea cada panelista. Si querés, cargá una lista de ayuda (de la bibliografía, una rueda de aromas o una sesión previa):')}
                  {' '}{tx('el panelista la puede desplegar y tocar los términos que le sirvan. Uno por línea; podés agruparlos por modalidad con')} <code>{tx('# Aroma')}</code>, <code>{tx('# Boca')}</code>…
                  (se muestran en orden alfabético). Con consumidores, tené en cuenta que una lista puede sesgar las respuestas.</>}>
                <textarea className={inp + ' h-32 text-sm font-mono'} value={sugTxt} onChange={e => setSugTxt(e.target.value)} placeholder={tx('# Aroma\nFrutos rojos\nVainilla\n# Boca\nAstringencia')} />
              </Campo>
            : <>
          <Campo label={tx(esRata ? 'Descriptores ({0})' : esCata ? 'Términos ({0})' : tecnica === 'jar' ? 'Características JAR ({0})' : 'Atributos ({0})', atributos.length)}
            ayuda={<>{tx('Uno por línea. Opcional: agrupá con títulos —')} <code>{tx('# Aroma')}</code> {tx('para la modalidad y')} <code>{tx('## Cítricos')}</code> {tx('para una categoría.')}
              {' '}{tx('Si un descriptor se repite en distintos grupos (ej. Limón en Aroma y en Sabor) la columna se llama “Aroma: Limón”.')}</>}>
            <textarea className={inp + ' h-56 text-sm font-mono'} value={atrTxt} onChange={e => setAtrTxt(e.target.value)}
              placeholder={tx('# Aroma\n## Frutal\nFrutos rojos\nCiruela\n## Especiado\nPimienta\n# Boca\nAcidez\nAmargor\nAstringencia')} />
          </Campo>
            </>}
            </div>
            <div className="space-y-3">
          {esCata && (
            <div className="space-y-3">
              <div className="text-sm bg-sky-50 text-sky-900 rounded-lg p-3 space-y-1">
                <p>{tx('Cada consumidor prueba las muestras')} <b>{tx('de a una')}</b>{tx(', en orden balanceado (Williams). Para cada una indica primero')}
                  <b> {tx('cuánto le gusta')}</b> {tx('(escala hedónica de 9 puntos) y después marca')} <b>{tx('todos los términos')}</b> {tx('que la describen.')}</p>
                <p>{tx('Lo habitual: una sola sesión con todas las muestras, 1 repetición, 10–40 términos simples (de un estudio previo o de la bibliografía)')}
                  {' '}{tx('y al menos 50–100 consumidores. Conviene sortear el orden de los términos para cada consumidor.')}</p>
              </div>
              <label className="flex items-start gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={gusto} onChange={e => setGusto(e.target.checked)} className="w-4 h-4 mt-0.5" />
                <span>{tx('Preguntar cuánto le gusta cada muestra (escala hedónica de 9 puntos). Necesario para el análisis de penalidades.')}</span>
              </label>
              <label className="flex items-start gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={conIdeal} onChange={e => setConIdeal(e.target.checked)} className="w-4 h-4 mt-0.5" />
                <span>{tx('Al final, preguntar por el')} <b>{tx('producto ideal')}</b> {tx('(mismos términos, una sola vez). Permite ver qué le falta o le sobra a cada muestra (penalidades con ideal).')}</span>
              </label>
            </div>
          )}
          {esFlash && (
            <div className="text-sm bg-amber-50 text-amber-900 rounded-lg p-3 space-y-1">
              <p>{tx('Cada panelista recibe')} <b>{tx('todas las muestras juntas')}</b>{tx(', marcadas con')} <b>{tx('letras')}</b> {tx('(A, B, C…): son más fáciles de reportar')}
                {' '}{tx('que los números de 3 cifras. Las letras se sortean entre los productos y son')} <b>{tx('las mismas para todos')}</b>{tx('. No se usa Williams.')}</p>
              <p>{tx('Cada repetición es una sesión con otro sorteo de letras (lo habitual es 1). Se recomiendan al menos 4–5 panelistas.')}</p>
              {Number(nPan) < 4 && <p className="font-semibold text-red-700">{tx('Con menos de 4 panelistas el mapa de consenso es poco estable.')}</p>}
            </div>
          )}
          {esSort && (
            <div className="space-y-3">
              <div className="text-sm bg-violet-50 text-violet-900 rounded-lg p-3 space-y-1">
                <p>{tx('Cada panelista recibe')} <b>{tx('todas las muestras juntas')}</b> {tx('(códigos de 3 cifras; un orden de cata sugerido, balanceado con Williams) y arma')}
                  <b> {tx('grupos de muestras parecidas')}</b> {tx('con el criterio que quiera: no todas juntas ni cada una sola. Después puede describir cada grupo con palabras.')}</p>
                <p>{tx('Sirve con panelistas entrenados o con consumidores, y con muchas muestras (lo habitual: 6–20). Se recomiendan al menos 15–20 panelistas; una sola sesión.')}</p>
              </div>
              <Campo label={tx('Palabras para cada grupo')} ayuda={tx('Después de agrupar, el panelista describe cada grupo (sorting descriptivo). Ayuda mucho a interpretar el mapa.')}>
                <select className={inp} value={palabras} onChange={e => setPalabras(e.target.value)}>
                  <option value="opcional">{tx('Opcionales')}</option>
                  <option value="obligatorio">{tx('Obligatorias (al menos una por grupo)')}</option>
                  <option value="no">{tx('Sin palabras (solo agrupar)')}</option>
                </select>
              </Campo>
            </div>
          )}
          {esNap && (
            <div className="space-y-3">
              <div className="text-sm bg-emerald-50 text-emerald-900 rounded-lg p-3 space-y-1">
                <p>{tx('Cada panelista prueba las muestras')} <b>{tx('de a una')}</b>{tx(', en un orden balanceado (Williams), y las ubica en una hoja:')}
                  {' '}{tx('las que le parecen parecidas,')} <b>{tx('cerca')}</b>{tx('; las distintas,')} <b>{tx('lejos')}</b>{tx('. El criterio lo decide él. Se registran las coordenadas (cm).')}</p>
                <p>{tx('Lo habitual es una sola sesión (evaluación espontánea). Mínimo 4 muestras; en la bibliografía, de 8 a 80 panelistas.')}</p>
              </div>
              <Campo label={tx('Hoja')} ayuda={tx('La forma influye en cómo se ubican las muestras: en la rectangular se tiende a dar más importancia a la dirección horizontal. Sin ejes ni escalas, para una evaluación más holística.')}>
                <select className={inp} value={hoja} onChange={e => setHoja(e.target.value)}>
                  {Object.entries(HOJAS).map(([k, h]) => <option key={k} value={k}>{txSiHay(h.nombre)}</option>)}
                </select>
              </Campo>
              <div>
                <span className="text-sm font-semibold text-gray-700">{tx('Tipo de Napping')}</span>
                <div className="grid grid-cols-2 gap-2 mt-1">
                  {[[false, tx('Global'), tx('El panelista decide su propio criterio.')], [true, tx('Parcial'), tx('Una hoja por foco (ej. aspecto, aroma, boca), una después de la otra.')]].map(([v, t, d]) => (
                    <button key={t} type="button" onClick={() => setParcial(v)}
                      className={`text-left rounded-xl border-2 p-2 ${parcial === v ? 'border-emerald-600 bg-emerald-50' : 'border-gray-200'}`}>
                      <p className="font-bold text-sm">{t}</p><p className="text-xs text-gray-500">{d}</p>
                    </button>))}
                </div>
              </div>
              {parcial && (
                <Campo label={tx('Focos ({0})', focos.length)} ayuda={tx('Uno por línea (máximo 6). Cada foco es una hoja aparte en la misma sesión.')}>
                  <textarea className={inp + ' h-20 text-sm'} value={focosTxt} onChange={e => setFocosTxt(e.target.value)} />
                </Campo>
              )}
              <Campo label={tx('Palabras para cada muestra (Ultra Flash Profile)')} ayuda={tx('Después de ubicar las muestras, el panelista escribe algunas palabras que describan cada una.')}>
                <select className={inp} value={palabras} onChange={e => setPalabras(e.target.value)}>
                  <option value="opcional">{tx('Opcionales')}</option>
                  <option value="obligatorio">{tx('Obligatorias (al menos una por muestra)')}</option>
                  <option value="no">{tx('Sin palabras (solo ubicar)')}</option>
                </select>
              </Campo>
            </div>
          )}
          {!(esNap || esSort || esRank || esFlash) && <>
          {esTemp && (
            <div className="rounded-lg border border-gray-200 p-3 space-y-2 text-sm" data-opciones-temporal>
              <p className="font-semibold text-gray-700">{tx('Tiempo de cada muestra')}</p>
              {tecnica === 'tds' && atributos.length > 10 && <p className="text-amber-700 text-xs">{tx('En TDS se recomiendan hasta 10 atributos: con más, cuesta elegir el dominante a tiempo.')}</p>}
              {tecnica === 'ti' && <p className={atributos.length > 3 ? 'text-amber-700 text-xs' : 'text-gray-500 text-xs'}>{tx('En tiempo-intensidad cada atributo se registra en una prueba aparte de la muestra (otro sorbo o bocado): lo habitual es de 1 a 3 atributos, como máximo 6.')}</p>}
              <label className="flex items-center gap-2">{tx('Duración')} {finT === 'fijo' ? '' : tx('máxima')}
                <input type="number" min={10} max={600} value={durTemp} onChange={e => setDurTemp(e.target.value)} className="border-2 border-gray-200 rounded-lg px-2 py-1 w-24" /> {tx('segundos')}</label>
              <label className="flex items-start gap-2"><input type="radio" name="finT" checked={finT === 'libre'} onChange={() => setFinTemp('libre')} className="mt-1" />
                <span>{tx('El panelista toca')} <b>{tx('Terminar')}</b> {tx('cuando ya no siente nada (o se corta sola en la duración máxima).')}{(tecnica === 'tds' || tecnica === 'ti') && <span className="text-gray-500"> {tecnica === 'ti' ? tx('Lo habitual en TI.') : tx('Lo habitual en TDS.')}</span>}</span></label>
              <label className="flex items-start gap-2"><input type="radio" name="finT" checked={finT === 'fijo'} onChange={() => setFinTemp('fijo')} className="mt-1" />
                <span>{tx('Duración')} <b>{tx('fija')}</b>{tx(': el cronómetro corre y termina solo.')}{tecnica === 'tcata' && <span className="text-gray-500"> {tx('Lo habitual en TCATA.')}</span>}</span></label>
            </div>)}
          {tecnica === 'jar' && (
            <Campo label={tx('Escala JAR')} ayuda={tx('El centro es “justo como me gusta”. La de 5 puntos es la más usada.')}>
              <select className={inp} value={escala} onChange={e => setEscala(Number(e.target.value))} data-escala-jar>
                <option value={5}>{tx('5 puntos: mucho menos · algo menos · justo · algo más · mucho más')}</option>
                <option value={3}>{tx('3 puntos: menos · justo · más')}</option>
              </select>
            </Campo>
          )}
          {esRata && (
            <Campo label={tx('Escala de intensidad')} ayuda={tx('Resultados: 0 = no marcado; 1, 2, 3… = intensidad elegida.')}>
              <select className={inp} value={escala} onChange={e => setEscala(Number(e.target.value))}>
                <option value={3}>{tx('3 puntos: bajo · medio · alto (0–3)')}</option>
                <option value={5}>{tx('5 puntos (0–5)')}</option>
              </select>
            </Campo>
          )}
          <label className="flex items-start gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={ordenAzar} onChange={e => setOrdenAzar(e.target.checked)} className="w-4 h-4 mt-0.5" />
            <span>{tx('Orden de los {0} al azar para cada panelista (dentro de cada grupo; los títulos quedan en su lugar).', palabraLista(tecnica))}
              {' '}{tx('Reduce el sesgo por posición en la lista.')}</span>
          </label>
          </>}
            </div>
          </div>
        </Bloque>
        <details className="rounded-xl border border-gray-200" open={avanzadasAbiertas} data-avanzadas>
          <summary className="cursor-pointer select-none p-4 font-bold text-gray-800">
            {tx('Opciones avanzadas')} <span className="text-xs font-normal text-gray-500 ml-1">{resumenAvanzadas}</span>
          </summary>
          <div className="px-4 pb-4 grid md:grid-cols-2 gap-x-6 gap-y-3 items-start">
          {esRata && !conFijo && (
            <label className="flex items-start gap-2 text-sm text-gray-700" data-pide-nombre>
              <input type="checkbox" checked={pideNombre} onChange={e => setPideNombre(e.target.checked)} className="w-4 h-4 mt-0.5" />
              <span><b>{tx('Los panelistas escriben su nombre')}</b> {tx('en vez de elegir un número. El diseño sigue siendo de Williams: cada nombre ocupa un lugar libre (V1, V2…) con su propio orden.')}
                {pideNombre && <span className="block text-xs text-gray-500 mt-1">{tx('Para que quede balanceado, poné en “Panelistas” la cantidad de personas que van a participar.')}</span>}</span>
            </label>)}
          {puedeRepetir && (
            <div className={`rounded-lg ${repetirCodigos ? 'p-3 bg-amber-50 border border-amber-200' : ''}`} data-repetir-codigos>
              <label className="flex items-start gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={repetirCodigos} onChange={e => setRepetirCodigos(e.target.checked)} className="w-4 h-4 mt-0.5" />
                <span><b>{tx('Repetir los códigos en todas las sesiones')}</b> {tx('(se usan las mismas muestras): todas las sesiones usan el mismo juego de códigos de 3 cifras.')}
                  {' '}{tx('Un producto que se repite conserva su código; los productos nuevos toman los códigos libres.')}</span>
              </label>
              {repetirCodigos && <div className="mt-2 ml-6 text-xs text-amber-800 space-y-1">
                {Number(reps) > 1 && <p>{tx('Con repeticiones, el panelista sabe que la misma muestra es el mismo producto que en la sesión anterior y puede tender a repetir el puntaje:')}
                  {' '}{tx('sirve para fines prácticos o didácticos, pero la repetibilidad del panel va a quedar sobrestimada.')}</p>}
                {vinos.length > Math.max(1, Number(porSesion)) && <p>{tx('Como no todos los productos entran en una sesión, un mismo código puede corresponder a productos distintos en distintas sesiones:')}
                  {' '}{tx('en los resultados, el producto se identifica por la sesión y el código (o por la columna NombreProducto).')}</p>}
              </div>}
            </div>)}
          {(!juntas || esNap) && (
            <div className={`rounded-lg ${fijo ? 'p-3 bg-amber-50 border border-amber-200' : ''}`}>
              <label className="flex items-start gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={fijo} onChange={e => setFijo(e.target.checked)} className="w-4 h-4 mt-0.5" />
                {esNap
                  ? <span><b>{tx('Mismo orden para todos, con letras')}</b> {tx('(uso didáctico): sin diseño de Williams; todos prueban las muestras en el orden de la lista,')}
                      {' '}{tx('identificadas con letras como en el Perfil Flash: A = el primer producto de la lista, B = el segundo… (los duplicados, al final).')}
                      {tx('Cada panelista')} <b>{tx('escribe su nombre')}</b> {tx('al entrar, en vez de elegir un número.')}</span>
                  : <span><b>{tx('Mismo orden para todos, sin códigos')}</b> {tx('(uso didáctico): sin diseño de Williams; todos prueban los productos en el orden de la lista')}
                      {' '}{tx('y los ven como “{0} 1”, “{0} 2”… La app pasa de uno al siguiente al enviar. Cada panelista', pref)} <b>{tx('escribe su nombre')}</b> {tx('al entrar, en vez de elegir un número.')}</span>}
              </label>
              {fijo && <p className="mt-2 ml-6 text-xs text-amber-800">{tx('En “Panelistas” poné la cantidad máxima de personas que pueden anotarse (por ejemplo, los alumnos del curso): cada nombre ocupa un lugar.')}</p>}
              {fijo && esNap && <p className="mt-2 ml-6 text-xs text-amber-800">{tx('Sin orden balanceado ni códigos al azar, el mapa puede tener efectos de orden y de expectativa:')}
                {' '}{tx('sirve para enseñar la técnica o para practicar, no para conclusiones sobre los productos.')}</p>}
              {fijo && !esNap && (
                <div className="mt-2 ml-6 space-y-2">
                  <label className="flex items-center gap-2 text-sm text-gray-700">{tx('Nombre de las muestras')}
                    <input className="border-2 border-gray-200 rounded-lg px-2 py-1 w-28" value={prefijo} maxLength={7} onChange={e => setPrefijo(e.target.value)} />
                    <span className="text-gray-500">→ {pref} 1, {pref} 2…</span></label>
                  <p className="text-xs text-amber-800">{tx('Sin orden balanceado ni códigos ciegos, los resultados pueden tener efectos de orden y de expectativa:')}
                    {' '}{tx('sirve para enseñar la técnica o para practicar, no para conclusiones sobre los productos.')}</p>
                </div>)}
            </div>
          )}
          {!conFijo && <Campo label={tx('Semilla')} ayuda={esFlash ? tx('Con la misma semilla y los mismos datos se obtiene el mismo sorteo de letras.') : tx('Con la misma semilla y los mismos datos se obtiene exactamente el mismo diseño.')}>
            <input type="number" className={inp} value={semilla} onChange={e => setSemilla(e.target.value)} />
          </Campo>}
            <div className="md:col-span-2">
          <EditorCuestionario valor={cuestionario} cambiar={setCuestionario} />
          <EditorConsentimiento valor={consentimiento} cambiar={setConsentimiento} />
            </div>
          {!editar && <div className={`rounded-lg ${pideCodigo ? 'p-3 bg-purple-50 border border-purple-200' : ''}`}>
            <label className="flex items-start gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={pideCodigo} onChange={e => setPideCodigo(e.target.checked)} className="w-4 h-4 mt-0.5" />
              <span><b>{tx('Pedir un código para entrar')}</b> {tx('(como en Zoom): los panelistas tienen que escribirlo antes de elegir su número. Útil cuando hay varios estudios abiertos.')}</span>
            </label>
            {pideCodigo && (
              <div className="mt-2 ml-6 flex flex-wrap items-center gap-2">
                <input value={codigoNuevo} onChange={e => setCodigoNuevo(normalizarCodigo(e.target.value))} maxLength={12}
                  className="border-2 border-gray-200 rounded-lg px-3 py-1 w-36 font-mono font-bold tracking-widest uppercase" />
                <button type="button" onClick={() => setCodigoNuevo(generarCodigo())} className="text-xs text-purple-700 underline">{tx('Otro código')}</button>
                <span className="text-xs text-gray-500">{tx('Se puede cambiar o sacar después, en Configuración.')}</span>
              </div>)}
          </div>}
          </div>
        </details>
        <div className="sticky bottom-0 z-10 bg-white/95 backdrop-blur border-t border-gray-200 pt-3 pb-2" data-resumen-armado>
          <div className="flex flex-wrap items-center gap-3">
            <p className="flex-1 min-w-[16rem] text-sm text-gray-700" data-resumen-vivo>{resumenVivo}</p>
            <button onClick={generar} className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-6 rounded-lg">{tx('Generar vista previa')}</button>
          </div>
          <Mensaje msg={msg}/>
        </div>
      </div>
      )}

    </div>
  );
}

function EstudioAdmin({ eid, volver, rol, yo, editar, tab = 'progreso', setTab }) {
  const [est, setEst] = useState(null);
  const [priv, setPriv] = useState(null);
  const [msg, setMsg] = useState(null);
  const recargar = async () => {
    try { setEst(await datos.leerEstudio(eid)); setPriv(await datos.disenoPrivado(eid)); }
    catch (e) { setMsg({ t: 'error', m: textoError(e) }); }
  };
  useEffect(() => { recargar(); }, [eid]);
  if (!est || !priv) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando…')}</p></div>;
  // un estudio compartido por el administrador total se ve, pero no se configura
  const soloLectura = rol !== 'super' && est.dueno !== yo;
  const esForm = est.tecnica === 'formulario';
  const tabs = esForm ? [['respuestas', tx('Respuestas')], ...(soloLectura ? [] : [['preguntas', tx('Preguntas')], ['config', tx('Configuración')]])]
    : [['progreso', tx('Progreso')], ['servicio', tx('Planilla de servicio')], ['analisis', tx('Análisis en vivo')], ['resultados', tx('Resultados')], ...(soloLectura ? [] : [['config', tx('Configuración')]])];
  if (!tabs.some(x => x[0] === tab)) tab = tabs[0][0];
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 mb-3 no-print">
        <button onClick={() => volver(est.carpeta)} className="text-sm text-purple-700 hover:underline">← {est.carpeta ? '📁 ' + est.carpeta : tx('Estudios')}</button>
        <h2 className="text-xl font-bold text-gray-800">{est.nombre}</h2>
        <span className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-full ${(TECNICAS[est.tecnica] || TECNICAS.descriptiva).color}`}><IconoTecnica k={est.tecnica} className="w-4 h-4" />{nombreTecnica(est.tecnica)}</span>
        {est.ordenFijo && <span className="text-xs font-bold px-2 py-1 rounded-full bg-amber-100 text-amber-800" title={tx('Sin Williams ni códigos: todos prueban en el mismo orden')}>{tx('Orden fijo (didáctico)')}</span>}
        <span className={`text-xs font-bold px-2 py-1 rounded-full ${est.activo ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-200 text-gray-600'}`}>{est.activo ? tx('Activo') : tx('Cerrado')}</span>
        {est.carpeta && <span className="text-xs font-bold px-2 py-1 rounded-full bg-amber-100 text-amber-800" title={tx('Para desarchivarlo, usá el botón en su tarjeta de la lista de estudios')}>{tx('🗄 Archivado en')} {est.carpeta}</span>}
        <a href={`#admin/informe/${encodeURIComponent(eid)}`} className="ml-auto text-sm font-semibold px-3 py-1.5 rounded-lg bg-blue-50 text-blue-800 hover:bg-blue-100" data-abrir-informe>{tx('📄 Informe')}</a>
        {soloLectura && <span className="text-xs font-bold px-2 py-1 rounded-full bg-sky-100 text-sky-800" title={tx('Compartido por el administrador total{0}', est.dueno ? tx('; creado por {0}', est.dueno) : '')}>{tx('Compartido con vos · solo lectura')}</span>}
      </div>
      <p className="text-xs text-gray-500 mb-2 no-print" data-creador>
        {est.creado ? <>{tx('Creado el')} {new Date(est.creado).toLocaleDateString(loc())} </> : <>{tx('Creado')} </>}
        {tx('por')} {est.dueno === yo ? <b>{tx('vos')}</b> : est.dueno ? <b>{est.dueno}</b> : <span title={tx('Creado antes de que existieran los roles')}>{tx('un administrador sin registrar')}</span>}
        {rol === 'super' && (est.compartido || []).length > 0 && <> {tx('· compartido con')} {est.compartido.join(', ')}</>}</p>
      {est.descripcion && <p className="text-sm text-gray-600 mb-3 max-w-3xl whitespace-pre-line" data-descripcion>{est.descripcion}</p>}
      <div className="flex gap-2 border-b mb-5 no-print overflow-x-auto">
        {tabs.map(([k, t]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`px-4 py-2 font-semibold rounded-t-lg whitespace-nowrap ${tab === k ? 'bg-purple-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>{t}</button>
        ))}
      </div>
      {est.consentimiento && (tab === 'progreso' || tab === 'respuestas') && <RegistroConsentimientos eid={eid} est={est} />}
      {esForm && tab === 'respuestas' && rol === 'super' && <BarraGithub est={est} recargar={recargar} />}
      {esForm && tab === 'respuestas' && <RespuestasFormulario eid={eid} est={est} editable={!soloLectura} recargar={recargar} />}
      {esForm && tab === 'preguntas' && <FormFormulario key={eid} editar={{ eid, est }} embebido creado={() => recargar()} cancelar={() => {}} />}
      {tab === 'progreso' && <Progreso eid={eid} est={est} priv={priv} editable={!soloLectura} recargar={recargar} />}
      {tab === 'servicio' && (esDiferencia(est.tecnica) ? <ServicioDiferencia est={est} priv={priv} /> : est.tecnica === 'triangular' ? <ServicioTriangular est={est} priv={priv} /> : est.tecnica === 'concurso' ? <ServicioConcurso est={est} priv={priv} /> : <Servicio est={est} priv={priv} />)}
      {tab === 'analisis' && (est.tecnica === 'ranking' ? <AnalisisRanking eid={eid} est={est} priv={priv} /> : est.tecnica === 'jar' ? <AnalisisJar eid={eid} est={est} priv={priv} /> : esDiferencia(est.tecnica) ? <AnalisisDiferencia eid={eid} est={est} priv={priv} /> : est.tecnica === 'ti' ? <AnalisisTI eid={eid} est={est} priv={priv} /> : esTemporal(est.tecnica) ? <AnalisisTemporal eid={eid} est={est} priv={priv} /> : est.tecnica === 'triangular' ? <AnalisisTriangular eid={eid} est={est} priv={priv} /> : est.tecnica === 'concurso' ? <AnalisisConcurso eid={eid} est={est} priv={priv} /> : est.tecnica === 'sorting' ? <AnalisisSorting eid={eid} est={est} priv={priv} /> : est.tecnica === 'cata' ? <AnalisisCata eid={eid} est={est} priv={priv} /> : est.tecnica === 'flash' ? <AnalisisFlash eid={eid} est={est} priv={priv} /> : est.tecnica === 'napping' ? <AnalisisNapping eid={eid} est={est} priv={priv} /> : <AnalisisConDesempeno eid={eid} est={est} priv={priv} rol={rol} />)}
      {tab === 'resultados' && rol === 'super' && <BarraGithub est={est} recargar={recargar} />}
      {tab === 'resultados' && est.cuestionario && <PerfilConsumidores eid={eid} est={est} />}
      {tab === 'resultados' && (est.tecnica === 'ranking' ? <ResultadosRanking eid={eid} est={est} priv={priv} /> : esDiferencia(est.tecnica) ? <ResultadosDiferencia eid={eid} est={est} priv={priv} /> : est.tecnica === 'ti' ? <ResultadosTI eid={eid} est={est} priv={priv} /> : esTemporal(est.tecnica) ? <ResultadosTemporal eid={eid} est={est} priv={priv} /> : est.tecnica === 'triangular' ? <ResultadosTriangular eid={eid} est={est} priv={priv} /> : est.tecnica === 'sorting' ? <ResultadosSorting eid={eid} est={est} priv={priv} /> : est.tecnica === 'flash' ? <ResultadosFlash eid={eid} est={est} priv={priv} /> : est.tecnica === 'napping' ? <ResultadosNapping eid={eid} est={est} priv={priv} /> : <Resultados eid={eid} est={est} priv={priv} />)}
      {tab === 'config' && !soloLectura && <Configuracion eid={eid} est={est} rol={rol} recargar={recargar} borrado={() => volver(est.carpeta, true)} editar={editar} />}
    </div>
  );
}

// sumar panelistas con el estudio en marcha: cada uno con su orden de muestras, sin tocar respuestas
function AgregarPanelistasDialogo({ eid, est, priv, cerrar, listo }) {
  const [k, setK] = useState(1);
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState(null);
  const [hechos, setHechos] = useState(null);
  const n = est.panelistas.length, ciclo = cicloBalance(est, priv), total = n + Number(k || 0);
  const desde = Math.max(0, ...est.panelistas.map(v => Number(String(v).replace(/^\D+/, '')) || 0));
  const nombres = Array.from({ length: Math.max(0, Math.min(50, Number(k) || 0)) }, (_, i) => 'V' + (desde + i + 1));
  const ok = async () => {
    const kk = Number(k);
    if (!(kk >= 1 && kk <= 50)) return setMsg({ t: 'error', m: tx('Entre 1 y 50 panelistas por vez.') });
    setOcupado(true); setMsg(null);
    try {
      const { nuevos, filas } = filasNuevosPanelistas(est, priv, kk);
      await datos.agregarPanelistas(eid, nuevos, filas);
      setHechos(nuevos); await listo();
    } catch (e) { setMsg({ t: 'error', m: textoError(e) }); }
    finally { setOcupado(false); }
  };
  const explica = { williams: tx('Cada uno recibe el orden de presentación que le toca por su número en el diseño de Williams, como si el estudio se hubiera creado con más panelistas.'),
    copia: tx('Todos prueban las muestras en el mismo orden: los nuevos reciben ese mismo orden.'),
    triangular: tx('Para cada par, cada uno recibe el orden de presentación menos usado hasta ahora, con códigos nuevos.'),
    diferencia: tx('Para cada par, cada uno recibe el orden de presentación menos usado hasta ahora, con códigos nuevos.') }[modoAgregar(est)];
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={cerrar}>
      <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md" onClick={e => e.stopPropagation()} role="dialog" aria-label={tx('Agregar panelistas')} data-dialogo-agregar>
        <h3 className="text-lg font-bold text-gray-800 mb-1">➕ {tx('Agregar panelistas')}</h3>
        {hechos ? <>
          <p className="text-sm text-gray-700 mt-2">{tx('Listo: se agregaron {0}. Entran con el mismo link o QR de siempre y eligen su número.', hechos.join(', '))}</p>
          <p className="text-sm text-gray-600 mt-2">{tx('Para anotar quién es cada uno, usá “¿Quién es quién?” en Configuración. Su orden de servicio ya está en la Planilla de servicio.')}</p>
        </> : <>
          <p className="text-sm text-gray-600 mb-3">{tx('Las respuestas que ya hay no se tocan y los demás panelistas siguen igual.')} {explica}</p>
          <label className="flex items-center gap-2 text-sm font-semibold text-gray-700">{tx('¿Cuántos?')}
            <input type="number" min="1" max="50" value={k} onChange={e => setK(e.target.value)} className="border-2 rounded-lg px-2 py-1 w-20" data-cuantos /></label>
          {nombres.length > 0 && <p className="text-sm text-gray-600 mt-2">{tx('Se crean: {0}', nombres.length > 6 ? `${nombres[0]} … ${nombres[nombres.length - 1]}` : nombres.join(', '))}</p>}
          {ciclo > 1 && <p className={`text-xs mt-2 ${total % ciclo ? 'text-amber-800' : 'text-emerald-700'}`}>
            {total % ciclo ? tx('Con {0} panelistas el diseño no queda perfectamente balanceado (los órdenes se completan de a {1}; lo ideal: {2}).', total, ciclo, Math.ceil(total / ciclo) * ciclo)
              : tx('Con {0} panelistas el diseño queda balanceado.', total)}</p>}
        </>}
        <Mensaje msg={msg}/>
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={cerrar} className={btn + ' bg-gray-100 hover:bg-gray-200'}>{hechos ? tx('Cerrar') : tx('Cancelar')}</button>
          {!hechos && <button onClick={ok} disabled={ocupado} className={btn + ' bg-purple-600 hover:bg-purple-700 text-white'} data-confirmar-agregar>{ocupado ? tx('Agregando…') : tx('Agregar')}</button>}
        </div>
      </div>
    </div>
  );
}

// borrar los datos de UN panelista (todas sus sesiones o una), con el estudio en marcha
function BorrarPanelistaDialogo({ eid, est, v, prog, cerrar }) {
  const nom = prog && prog._nombre;
  const cuenta = s => ((prog && prog[s]) || []).length;
  const conDatos = est.sesiones.filter(s => cuenta(s.Sesion) > 0);
  const [cual, setCual] = useState('');          // '' = todas las sesiones
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState(null);
  const n = cual ? cuenta(cual) : conDatos.reduce((a, s) => a + cuenta(s.Sesion), 0);
  const quien = `${v}${nom ? ` (${nom})` : ''}`;
  const ok = async () => {
    setOcupado(true); setMsg(null);
    try { const k = await datos.borrarPanelista(eid, v, cual || null); setMsg({ t: 'ok', m: tx('Listo: {0} de {1}. Si tiene la app abierta, vuelve sola al inicio{2}.', k === 1 ? tx('se borró 1 respuesta') : tx('se borraron {0} respuestas', k), quien, cual ? tx(' de la sesión {0}', cual) : '') }); }
    catch (e) { setMsg({ t: 'error', m: e && e.code === 'permission-denied' && !est.activo ? tx('Con el estudio cerrado no se pueden borrar los datos de un panelista: reabrilo, borrá y volvé a cerrarlo.') : textoError(e) }); }
    finally { setOcupado(false); }
  };
  const hecho = msg && msg.t === 'ok';
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={cerrar}>
      <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md" onClick={e => e.stopPropagation()} role="dialog" aria-label={tx('Borrar datos del panelista')}>
        <h3 className="text-lg font-bold text-gray-800 mb-1">{tx('Borrar datos de')} {quien}</h3>
        {!hecho && (!conDatos.length
          ? <p className="text-sm text-gray-600">{tx('Este panelista todavía no tiene respuestas.')}</p>
          : <>
            <p className="text-sm text-gray-600 mb-3">{tx('Para que empiece de nuevo (por ejemplo, porque se equivocó). Los demás panelistas no se ven afectados y el estudio sigue funcionando.')}</p>
            {est.sesiones.length > 1 && (
              <div className="space-y-1 mb-3 text-sm">
                <label className="flex items-center gap-2"><input type="radio" name="cual" checked={cual === ''} onChange={() => setCual('')} /> {tx('Todas sus sesiones')}</label>
                {conDatos.map(s => <label key={s.Sesion} className="flex items-center gap-2"><input type="radio" name="cual" checked={cual === s.Sesion} onChange={() => setCual(s.Sesion)} />
                  {tx('Solo la sesión')} {s.Sesion} <span className="text-gray-400">{tx('({0} de {1} muestras)', cuenta(s.Sesion), s.NMuestras)}</span></label>)}
              </div>)}
            <p className="text-sm text-gray-700">{tx('Se van a borrar')} <b>{n}</b> {tx('respuesta')}{n === 1 ? '' : 's'}{nom ? tx('; el nombre se mantiene') : ''}. <b>{tx('No se puede deshacer.')}</b></p>
            {!est.activo && <p className="text-sm text-amber-800 mt-2">{tx('El estudio está cerrado: para borrar hay que reabrirlo.')}</p>}
          </>)}
        <Mensaje msg={msg}/>
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={cerrar} className={btn + ' bg-gray-100 hover:bg-gray-200'}>{hecho || !conDatos.length ? tx('Cerrar') : tx('Cancelar')}</button>
          {!hecho && conDatos.length > 0 && <button onClick={ok} disabled={ocupado || !est.activo} className={btn + ' bg-red-600 hover:bg-red-700 text-white'}>{ocupado ? tx('Borrando…') : (n === 1 ? tx('Borrar 1 respuesta') : tx('Borrar {0} respuestas', n))}</button>}
        </div>
      </div>
    </div>
  );
}

function Progreso({ eid, est, priv = null, editable = false, recargar = null }) {
  const [elegido, setElegido] = useState(null);
  const [agregando, setAgregando] = useState(false);
  const [prog, setProg] = useState(null);
  useEffect(() => datos.observarProgresoEstudio(eid, setProg), [eid]);
  if (!prog) return <p className="text-gray-500">{tx('Cargando…')}</p>;
  const sesiones = est.sesiones, pans = est.panelistas;
  const cuenta = (v, s) => ((prog[v] && prog[v][s]) || []).length;
  const completas = pans.reduce((acc, v) => acc + sesiones.filter(s => cuenta(v, s.Sesion) >= s.NMuestras).length, 0);
  const total = pans.length * sesiones.length;
  const conNombres = pans.some(v => prog[v] && prog[v]._nombre);
  // tarjetas de panelista que se acomodan en filas (de izquierda a derecha y después abajo): todo a la vista, sin desplazarse
  const ancho = Math.max(conNombres ? 150 : 96, 26 + sesiones.length * 46);
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mb-3">
        <p className="text-gray-700"><b>{completas}</b> {tx('de')} <b>{total}</b> {tx('sesiones completadas')} <span className="text-xs text-emerald-600 ml-2">{tx('● en vivo')}</span></p>
        <div className="flex-1 min-w-[120px] max-w-xs h-2 rounded-full bg-gray-100 overflow-hidden"><div className="h-full bg-emerald-500" style={{ width: `${total ? completas / total * 100 : 0}%` }} /></div>
        <span className="flex gap-3 text-xs text-gray-500">
          <span><span className="inline-block w-3 h-3 rounded-sm bg-emerald-500 align-middle mr-1" />{tx('completa')}</span>
          <span><span className="inline-block w-3 h-3 rounded-sm bg-amber-300 align-middle mr-1" />{tx('en curso')}</span>
          <span><span className="inline-block w-3 h-3 rounded-sm bg-gray-200 align-middle mr-1" />{tx('sin empezar')}</span>
        </span>
        {editable && priv && recargar && modoAgregar(est) && est.tecnica !== 'concurso' && (
          <button onClick={() => setAgregando(true)} data-agregar-panelistas className="ml-auto text-sm font-semibold text-purple-700 border-2 border-purple-200 hover:bg-purple-50 rounded-lg px-3 py-1">➕ {tx('Agregar panelistas')}</button>)}
      </div>
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${ancho}px, 1fr))` }} data-progreso>
        {pans.map(v => {
          const nom = prog[v] && prog[v]._nombre;
          const listo = sesiones.every(s => cuenta(v, s.Sesion) >= s.NMuestras);
          return (
            <div key={v} data-panelista={v} onClick={editable ? () => setElegido(v) : undefined} title={editable ? tx('Tocá para borrar los datos de este panelista') : undefined}
              className={`rounded-lg border px-2 py-1.5 ${listo ? 'border-emerald-300 bg-emerald-50' : 'border-gray-200'} ${editable ? 'cursor-pointer hover:border-purple-400 hover:shadow-sm' : ''}`}>
              <p className="text-xs leading-tight truncate" title={nom ? `${v} · ${nom}` : v}><b className="text-gray-800">{v}</b>{nom && <span className="text-gray-600"> {nom}</span>}{prog[v] && prog[v]._consentimiento && <span className="ml-1" title={tx('Aceptó el consentimiento el {0}', new Date(prog[v]._consentimiento).toLocaleString(loc()))} data-consintio>🖊</span>}</p>
              <div className="flex gap-1 mt-1">
                {sesiones.map(s => {
                  const c = cuenta(v, s.Sesion);
                  const cls = c >= s.NMuestras ? 'bg-emerald-500 text-white' : c > 0 ? 'bg-amber-300 text-amber-900' : 'bg-gray-100 text-gray-400';
                  return <span key={s.Sesion} title={tx('{0}: {1} de {2} muestras', s.Sesion, c, s.NMuestras)}
                    className={`flex-1 min-w-0 text-center rounded text-[11px] font-semibold py-0.5 ${cls}`}>{c >= s.NMuestras ? '\u2713' : `${c}/${s.NMuestras}`}</span>;
                })}
              </div>
            </div>);
        })}
      </div>
      <p className="text-xs text-gray-400 mt-2">{sesiones.length > 1 && <>{tx('Cada casilla es una sesión, en orden (')}{sesiones.map(s => s.Sesion).join(', ')}{tx('). Pasá el mouse por encima para ver el detalle.')} </>}
        {editable && <>{tx('Para que un panelista empiece de nuevo, o para que otra persona use ese número (por ejemplo, si alguien abandonó), tocá su tarjeta.')}</>}</p>
      {elegido && <BorrarPanelistaDialogo eid={eid} est={est} v={elegido} prog={prog[elegido]} cerrar={() => setElegido(null)} />}
      {agregando && <AgregarPanelistasDialogo eid={eid} est={est} priv={priv} cerrar={() => setAgregando(false)} listo={recargar} />}
    </div>
  );
}

// ---- botones para descargar una tabla de la planilla de servicio (tal como se ve), para Excel o para R
function DescargarTabla({ archivo, filas, cols }) {
  const bajar = excel => descargar(`${archivo}${excel ? '_excel' : ''}.csv`, aCSV(filas, cols, excel ? ';' : ',', excel));
  return (
    <span className="inline-flex gap-1 no-print text-sm" data-descargar-tabla={archivo}>
      <button onClick={() => bajar(true)} disabled={!filas.length} className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-50" title={tx('CSV con punto y coma, para Excel en español')}>{tx('⬇ Excel')}</button>
      <button onClick={() => bajar(false)} disabled={!filas.length} className="px-2.5 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-semibold disabled:opacity-50" title={tx('CSV con coma, para R')}>⬇ R</button>
    </span>
  );
}
const nombreBase = est => est.nombre.replace(/[^\w\-]+/g, '_');

// ---- Prueba triangular: planilla de servicio, análisis y resultados
function ServicioTriangular({ est, priv }) {
  const pares = (priv.parametros && priv.parametros.pares) || [];
  const R = analizarTriangular(priv, []);
  const porPan = est.panelistas.map(v => ({ v, ts: R.triadas.filter(t => t.Valuador === v).sort((a, b) => a.t - b.t) }));
  return (
    <div>
      <div className="flex items-start justify-between gap-4 mb-3 no-print">
        <p className="text-sm text-gray-600 max-w-2xl">{tx('Cada panelista recibe sus tríadas en este orden; dentro de cada tríada, las muestras van de izquierda a derecha. Marcá cada muestra con su código antes de servir.')}
          <b> {tx('La columna “Distinta” es solo para quien sirve')}</b>{tx(': el panelista no la ve.')}</p>
        <button onClick={() => window.print()} className={btn + ' bg-gray-100 hover:bg-gray-200 shrink-0'}>{tx('Imprimir')}</button>
      </div>
      <div className="flex flex-wrap items-center gap-3 mb-3">
        <p className="text-sm">{pares.map((p, i) => <span key={i} className="mr-4"><b>{tx('Par')} {i + 1}:</b> A = {p.a} · B = {p.b}</span>)}</p>
        <DescargarTabla archivo={`${nombreBase(est)}_orden_de_servicio`} cols={['Estudio', 'Panelista', 'Triada', 'Par', 'Codigo1', 'Producto1', 'Codigo2', 'Producto2', 'Codigo3', 'Producto3', 'Distinta']}
          filas={porPan.flatMap(({ v, ts }) => ts.map(t => ({ Estudio: est.nombre, Panelista: v, Triada: t.t, Par: t.par,
            ...Object.fromEntries(t.copas.flatMap((c, k) => [[`Codigo${k + 1}`, c.codigo], [`Producto${k + 1}`, `${t.patron[k]} - ${c.producto}`]])), Distinta: t.distinta && t.distinta.codigo })))} />
      </div>
      <table className="text-sm border" data-servicio-triangular>
        <thead className="bg-gray-100"><tr><th className="p-2 border">{tx('Panelista')}</th><th className="p-2 border">{tx('Tríada')}</th><th className="p-2 border">{tx('Par')}</th><th className="p-2 border">{tx('1ª muestra')}</th><th className="p-2 border">{tx('2ª muestra')}</th><th className="p-2 border">{tx('3ª muestra')}</th><th className="p-2 border">{tx('Distinta')}</th></tr></thead>
        <tbody>{porPan.flatMap(({ v, ts }) => ts.map((t, i) => (
          <tr key={v + t.t} className={i === 0 ? 'border-t-2 border-gray-400' : ''}>
            {i === 0 && <td className="p-2 border font-bold align-top" rowSpan={ts.length}>{v}</td>}
            <td className="p-2 border text-center">{t.t}</td><td className="p-2 border text-center">{t.par}</td>
            {t.copas.map((c, k) => <td key={k} className="p-2 border"><b className="text-base">{c.codigo}</b> <span className="text-gray-500">{t.patron[k]} · {c.producto}</span></td>)}
            <td className="p-2 border text-center font-semibold">{t.distinta && t.distinta.codigo}</td>
          </tr>)))}</tbody>
      </table>
    </div>
  );
}

const fP = p => (p == null ? '—' : p < 0.001 ? `< 0${decSep()}001` : p.toLocaleString(loc(), { maximumFractionDigits: 3 }));
const pct = x => `${Math.round(x * 100)} %`;
function AnalisisTriangular({ eid, est, priv }) {
  const [resp, setResp] = useState(null);
  const [msg, setMsg] = useState(null);
  const [alfa, setAlfa] = useState(0.05);
  const [beta, setBeta] = useState(0.05);
  useEffect(() => datos.observarRespuestas(eid, setResp, e => setMsg({ t: 'error', m: textoError(e) })), [eid]);
  if (!resp) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando respuestas…')}</p></div>;
  const R = analizarTriangular(priv, resp);
  return (
    <div className="space-y-6" data-analisis-triangular>
      <Mensaje msg={msg}/>
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <span className="text-xs text-emerald-600">{tx('● en vivo')}</span>
        <label>{tx('Nivel de significación α')} <select value={alfa} onChange={e => setAlfa(Number(e.target.value))} className="border rounded px-1 py-0.5">{[0.1, 0.05, 0.01, 0.001].map(x => <option key={x} value={x}>{x}</option>)}</select></label>
        <label>{tx('Para similitud: β')} <select value={beta} onChange={e => setBeta(Number(e.target.value))} className="border rounded px-1 py-0.5">{[0.2, 0.1, 0.05, 0.01].map(x => <option key={x} value={x}>{x}</option>)}</select></label>
      </div>
      {R.porPar.map(p => {
        const min = p.n ? minimoCorrectas(p.n, alfa) : null;
        const hay = p.n > 0 && p.p <= alfa;
        const d = (() => { const pc = p.n ? p.x / p.n : 0; const z = { 0.2: 0.8416, 0.1: 1.2816, 0.05: 1.6449, 0.01: 2.3263 }[beta]; const pd = Math.max(0, 1.5 * pc - 0.5);
          return { pd, sup: Math.min(1, pd + z * (p.n ? 1.5 * Math.sqrt(pc * (1 - pc) / p.n) : 0)) }; })();
        return (
          <div key={p.i} className="border rounded-2xl p-5" data-par={p.i}>
            <div className="flex flex-wrap items-baseline justify-between gap-3 mb-3">
              <h3 className="text-lg font-bold text-gray-800">{tx('Par')} {p.i}: {p.a} <span className="text-gray-400 font-normal">{tx('vs')}</span> {p.b}</h3>
              <span className="text-sm text-gray-500">{p.n} {tx('de')} {est.panelistas.length} {tx('panelistas respondieron')}</span>
            </div>
            {!p.n ? <p className="text-gray-500">{tx('Todavía no hay respuestas.')}</p> : (<>
              <div className="grid sm:grid-cols-4 gap-3 mb-4">
                <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">{tx('Aciertos')}</p><p className="text-2xl font-black">{p.x} <span className="text-base font-normal text-gray-500">{tx('de')} {p.n} ({pct(p.x / p.n)})</span></p><p className="text-xs text-gray-400">{tx('por azar se espera 1 de 3 (')}{Math.round(p.n / 3)})</p></div>
                <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">{tx('Mínimo para α =')} {alfa}</p><p className="text-2xl font-black">{min ?? '—'}</p><p className="text-xs text-gray-400">{tx('aciertos con')} {p.n} {tx('panelistas')}</p></div>
                <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">{tx('Valor p (binomial, p₀ = 1/3)')}</p><p className="text-2xl font-black">{fP(p.p)}</p><p className="text-xs text-gray-400">{estrellas(p.p)}</p></div>
                <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">{tx('Discriminadores (pd)')}</p><p className="text-2xl font-black">{pct(d.pd)}</p><p className="text-xs text-gray-400">{tx('como mucho')} {pct(d.sup)} {tx('(confianza')} {Math.round((1 - beta) * 100)} %)</p></div>
              </div>
              <p className={`rounded-xl p-3 text-sm ${hay ? 'bg-emerald-50 text-emerald-900 border border-emerald-200' : 'bg-sky-50 text-sky-900 border border-sky-200'}`} data-conclusion>
                {hay ? <><b>{tx('Hay diferencia perceptible')}</b> {tx('entre las muestras (α =')} {alfa}): {p.x} {tx('aciertos de')} {p.n} {tx('es más de lo esperable por azar (hacían falta')} {min}).</>
                  : <><b>{tx('No se demostró diferencia')}</b> (α = {alfa}): {p.x} {tx('aciertos de')} {p.n} {tx('no alcanzan el mínimo de')} {min ?? '—'}{tx('. Eso no prueba que sean iguales:')}
                    {tx('con un')} {Math.round((1 - beta) * 100)} {tx('% de confianza, como mucho el')} <b>{pct(d.sup)}</b> {tx('de las personas percibe la diferencia.')}
 {tx('Si esa proporción te parece despreciable (lo habitual es fijar el máximo aceptable antes de la prueba, por ejemplo 20 o 30 %), se puede hablar de')} <b>{tx('similitud')}</b>;
                    {tx('si no, harían falta más panelistas.')}</>}
              </p>
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer text-purple-700">{tx('Respuestas por panelista y comentarios')}</summary>
                <div className="mt-2 flex flex-wrap gap-1">{p.triadas.sort((a, b) => a.Valuador.localeCompare(b.Valuador, 'es', { numeric: true })).map(t => (
                  <span key={t.Valuador} title={tx('{0} · eligió {1}{2}', t.patron, t.elegida, t.comentario ? ' · ' + t.comentario : '')}
                    className={`text-xs px-2 py-1 rounded ${t.correcta ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-500'}`}>{t.Valuador} {t.correcta ? '✓' : '✗'}</span>))}</div>
                {p.triadas.some(t => t.comentario) && <ul className="mt-2 text-gray-700 space-y-0.5">{p.triadas.filter(t => t.comentario).map(t => (
                  <li key={t.Valuador}><b>{t.Valuador}</b> {t.correcta ? tx('(acertó)') : tx('(no acertó)')}: {t.comentario}</li>))}</ul>}
              </details>
            </>)}
          </div>);
      })}
      <p className="text-xs text-gray-500">{tx('Prueba de elección forzada según ISO 4120: con muestras iguales, la probabilidad de acertar es 1/3. Valor p: probabilidad de obtener esos aciertos o más solo por azar (binomial exacta).')}
        {tx('pd = (proporción de aciertos − 1/3) / (2/3): proporción estimada de personas que perciben la diferencia; su límite superior se usa para concluir similitud.')}</p>
    </div>
  );
}

function filasTriangular(est, priv, resp, nombres = {}) {
  const pares = (priv.parametros && priv.parametros.pares) || [];
  return analizarTriangular(priv, resp).triadas.filter(t => t.elegida).sort((a, b) => a.Valuador.localeCompare(b.Valuador, 'es', { numeric: true }) || a.t - b.t).map(t => ({
    Estudio: est.nombre, Valuador: t.Valuador, Nombre: nombres[t.Valuador] || '', Triada: t.t, Par: t.par, MuestraA: (pares[t.par - 1] || {}).a, MuestraB: (pares[t.par - 1] || {}).b,
    Patron: t.patron, Codigo1: t.copas[0] && t.copas[0].codigo, Codigo2: t.copas[1] && t.copas[1].codigo, Codigo3: t.copas[2] && t.copas[2].codigo,
    Distinta: t.distinta && t.distinta.codigo, ProductoDistinto: t.distinta && t.distinta.producto, Elegida: t.elegida, Correcta: t.correcta ? 1 : 0, Comentario: t.comentario, timestamp: t.ts }));
}
const COLS_TRIANGULAR = ['Estudio', 'Valuador', 'Nombre', 'Triada', 'Par', 'MuestraA', 'MuestraB', 'Patron', 'Codigo1', 'Codigo2', 'Codigo3', 'Distinta', 'ProductoDistinto', 'Elegida', 'Correcta', 'Comentario', 'timestamp'];
function ResultadosTriangular({ eid, est, priv }) {
  const [filas, setFilas] = useState(null);
  const [msg, setMsg] = useState(null);
  const cargar = async () => { setMsg(null); try { setFilas(filasTriangular(est, priv, await datos.respuestasEstudio(eid))); } catch (e) { setMsg({ t: 'error', m: textoError(e) }); } };
  useEffect(() => { cargar(); }, [eid]);
  const base = est.nombre.replace(/[^\w\-]+/g, '_');
  if (!filas) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando…')}</p></div>;
  return (
    <div>
      <p className="text-gray-700 mb-4"><b>{filas.length}</b> {tx('tríadas respondidas de')} <b>{est.panelistas.length * ((est.triangular && est.triangular.pares) || 1)}</b>.</p>
      <div className="flex flex-wrap gap-3 mb-5">
        <button onClick={() => descargar(`${base}_triangular.csv`, aCSV(filas, COLS_TRIANGULAR, ',', false))} disabled={!filas.length} className={btn + ' bg-emerald-600 hover:bg-emerald-700 text-white'}>{tx('Descargar CSV (para R)')}</button>
        <button onClick={() => descargar(`${base}_triangular_excel.csv`, aCSV(filas, COLS_TRIANGULAR, ';', true))} disabled={!filas.length} className={btn + ' bg-emerald-100 hover:bg-emerald-200 text-emerald-800'}>{tx('Descargar CSV (para Excel en español)')}</button>
        <button onClick={cargar} className={btn + ' bg-gray-100 hover:bg-gray-200'}>{tx('Actualizar')}</button>
      </div>
      <p className="text-xs text-gray-500 mb-3">{tx('Una fila por tríada. Correcta = 1 si eligió la muestra distinta. En R:')} <code>binom.test(sum(d$Correcta), nrow(d), p = 1/3, alternative = "greater")</code> {tx('(por par).')}</p>
      <div className="overflow-x-auto border rounded-xl"><table className="text-sm">
        <thead className="bg-gray-50"><tr>{COLS_TRIANGULAR.filter(c => c !== 'Estudio' && c !== 'Nombre').map(c => <th key={c} className="px-2 py-2 text-left">{c}</th>)}</tr></thead>
        <tbody>{filas.slice(0, 200).map((f, i) => <tr key={i} className="border-t">{COLS_TRIANGULAR.filter(c => c !== 'Estudio' && c !== 'Nombre').map(c => <td key={c} className="px-2 py-1">{String(f[c] ?? '')}</td>)}</tr>)}</tbody>
      </table></div>
    </div>
  );
}

// ---- Concurso: planilla de servicio (orden y números de servicio, iguales para todos los jurados)
function ServicioConcurso({ est, priv }) {
  const cats = (est.concurso && est.concurso.categorias) || {};
  const series = est.sesiones.map(s => ({ ...s, filas: priv.filas.filter(f => f.Sesion === s.Sesion && f.Valuador === est.panelistas[0]).sort((a, b) => a.Orden - b.Orden) }));
  return (
    <div>
      <div className="flex items-center justify-between mb-3 no-print">
        <p className="text-sm text-gray-600 max-w-2xl">{tx('Todos los jurados reciben las muestras')} <b>{tx('en el mismo orden')}</b>{tx(', de a una. Cada botella va enfundada y marcada con su')} <b>{tx('número de servicio')}</b>
          {' '}{tx('(distinto del de inscripción); las copas se llenan delante de cada jurado. Temperaturas de la norma: blancos y rosados 10–12 °C, tintos 15–18 °C, espumosos 8–10 °C, espirituosas 12–16 °C.')}</p>
        <button onClick={() => window.print()} className={btn + ' bg-gray-100 hover:bg-gray-200 shrink-0'}>{tx('Imprimir')}</button>
      </div>
      <div className="flex flex-wrap items-center gap-3 mb-3"><span className="text-sm font-semibold text-gray-700">{tx('Orden de servicio de todas las series')}</span>
        <DescargarTabla archivo={`${nombreBase(est)}_orden_de_servicio`} cols={['Estudio', 'Serie', 'Orden', 'NumeroServicio', 'Muestra', 'Categoria']}
          filas={series.flatMap(s => s.filas.map(f => ({ Estudio: est.nombre, Serie: s.Sesion.replace(/^S/, ''), Orden: f.Orden, NumeroServicio: f.CodigoProducto, Muestra: f.NombreProducto, Categoria: cats[f.CodigoProducto] || '' })))} /></div>
      {series.map(s => (
        <div key={s.Sesion} className="mb-6 break-inside-avoid">
          <h3 className="font-semibold mb-2">{tx('Serie')} {s.Sesion.replace(/^S/, '')} · {s.filas.length} {tx('muestras')}</h3>
          <table className="text-sm border">
            <thead className="bg-gray-100"><tr><th className="p-2 border">{tx('Orden')}</th><th className="p-2 border">{tx('Nº de servicio')}</th><th className="p-2 border">{tx('Muestra')}</th><th className="p-2 border">{tx('Categoría')}</th></tr></thead>
            <tbody>{s.filas.map(f => (
              <tr key={f.Orden}><td className="p-2 border text-center">{f.Orden}º</td><td className="p-2 border text-center font-bold text-lg">{f.CodigoProducto}</td>
                <td className="p-2 border">{f.NombreProducto}</td><td className="p-2 border text-center">{cats[f.CodigoProducto] || ''}</td></tr>))}</tbody>
          </table>
        </div>))}
    </div>
  );
}

// ---- Concurso: resultados según la norma OIV (nota final, medallas y límite del 30 %)
const COLOR_MEDALLA = { 'Gran Oro': 'bg-amber-300 text-amber-950', Oro: 'bg-yellow-200 text-yellow-900', Plata: 'bg-slate-200 text-slate-800', Bronce: 'bg-orange-200 text-orange-900' };
const f1 = x => (x == null ? '—' : x.toLocaleString(loc(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
function AnalisisConcurso({ eid, est, priv }) {
  const [resp, setResp] = useState(null);
  const [nombres, setNombres] = useState({});
  const [msg, setMsg] = useState(null);
  const [descartar7, setDescartar7] = useState(true);
  const [porCategoria, setPorCategoria] = useState(false);
  const [abierta, setAbierta] = useState(null);
  const cargar = async () => { setMsg(null); try { const [r, n] = await Promise.all([datos.respuestasEstudio(eid), datos.nombresPanelistas(eid)]); setResp(r); setNombres(n); } catch (e) { setMsg({ t: 'error', m: textoError(e) }); } };
  useEffect(() => { cargar(); }, [eid]);
  if (!resp) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando…')}</p></div>;
  const R = resultadosConcurso(est, priv, resp, { descartar7, porCategoria });
  const hayCats = R.muestras.some(m => m.categoria);
  const jur = v => nombres[v] ? `${v} · ${nombres[v]}` : v;
  const premiadas = R.muestras.filter(m => m.medalla).length;
  const completas = R.muestras.filter(m => m.completo).length;
  const filasCSV = R.muestras.map((m, i) => ({ Puesto: i + 1, NumeroServicio: m.codigo, Muestra: m.vino, Categoria: m.categoria, Serie: m.sesion, Jurados: m.n,
    NotaFinal: m.nota == null ? '' : Math.round(m.nota * 100) / 100, PromedioSinDescartar: m.promedioBruto == null ? '' : Math.round(m.promedioBruto * 100) / 100,
    Descartadas: m.descartadas.join(' '), Eliminaciones: m.elim, Medalla: m.medalla, Observacion: m.fueraDeCupo ? tx('{0} sin medalla por el límite del 30 %', m.fueraDeCupo) : m.motivo || '',
    ...Object.fromEntries(est.panelistas.map(v => [v, m.notas[v] ? m.notas[v].total : ''])) }));
  const colsCSV = ['Puesto', 'NumeroServicio', 'Muestra', 'Categoria', 'Serie', 'Jurados', 'NotaFinal', 'PromedioSinDescartar', 'Descartadas', 'Eliminaciones', 'Medalla', 'Observacion', ...est.panelistas];
  const base = est.nombre.replace(/[^\w\-]+/g, '_');
  return (
    <div data-analisis-concurso>
      <Mensaje msg={msg}/>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mb-4">
        <p className="text-gray-700"><b>{completas}</b> {tx('de')} <b>{R.total}</b> {tx('muestras con todas las fichas ·')} <b>{premiadas}</b> {tx('premiadas')}
          (máximo {Object.values(R.cupos).reduce((a, c) => a + c.cupo, 0)}, el 30 %{porCategoria ? tx(' de cada categoría') : ''})</p>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={descartar7} onChange={e => setDescartar7(e.target.checked)} /> {tx('Descartar notas a 7 puntos o más del promedio')}</label>
        {hayCats && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={porCategoria} onChange={e => setPorCategoria(e.target.checked)} /> {tx('Límite del 30 % por categoría')}</label>}
        <span className="flex gap-2">
          <button onClick={() => descargar(`${base}_concurso.csv`, aCSV(filasCSV, colsCSV, ',', false))} className={btn + ' bg-emerald-600 hover:bg-emerald-700 text-white py-1.5 text-sm'}>{tx('CSV (R)')}</button>
          <button onClick={() => descargar(`${base}_concurso_excel.csv`, aCSV(filasCSV, colsCSV, ';', true))} className={btn + ' bg-emerald-100 hover:bg-emerald-200 text-emerald-800 py-1.5 text-sm'}>{tx('CSV (Excel)')}</button>
          <button onClick={cargar} className={btn + ' bg-gray-100 hover:bg-gray-200 py-1.5 text-sm'}>{tx('Actualizar')}</button>
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="text-sm w-full" data-ranking>
          <thead><tr className="text-left text-gray-500 border-b">
            <th className="py-2 pr-2">#</th><th className="py-2 pr-2">Nº</th><th className="py-2 pr-2">{tx('Muestra')}</th>{hayCats && <th className="py-2 pr-2">{tx('Categoría')}</th>}
            <th className="py-2 pr-2 text-right">{tx('Nota final')}</th><th className="py-2 pr-2">{tx('Medalla')}</th><th className="py-2 pr-2">{tx('Jurados')}</th><th className="py-2">{tx('Notas de los jurados')}</th>
          </tr></thead>
          <tbody>{R.muestras.map((m, i) => (<React.Fragment key={m.codigo}>
            <tr className="border-b hover:bg-gray-50 cursor-pointer" onClick={() => setAbierta(abierta === m.codigo ? null : m.codigo)} data-muestra={m.codigo}>
              <td className="py-2 pr-2 text-gray-400">{m.nota == null ? '' : i + 1}</td>
              <td className="py-2 pr-2 font-bold">{m.codigo}</td>
              <td className="py-2 pr-2">{m.vino}</td>
              {hayCats && <td className="py-2 pr-2 text-gray-500">{m.categoria}</td>}
              <td className="py-2 pr-2 text-right font-bold text-base tabular-nums">{f1(m.nota)}</td>
              <td className="py-2 pr-2">{m.medalla ? <span className={`text-xs font-bold px-2 py-1 rounded-full ${COLOR_MEDALLA[m.medalla]}`}>{m.medalla}</span>
                : <span className="text-xs text-gray-400">{m.fueraDeCupo ? tx('{0}: fuera del 30 %{1}', m.fueraDeCupo, m.empateCupo ? tx(' (empate)') : '') : m.motivo ? txSiHay(m.motivo) : ''}</span>}</td>
              <td className={`py-2 pr-2 ${m.completo ? 'text-gray-600' : 'text-amber-700'}`}>{m.n}/{est.panelistas.length}{m.elim ? <span className="text-red-600"> · {m.elim} {tx('elim.')}</span> : ''}</td>
              <td className="py-2 text-xs tabular-nums">{est.panelistas.map(v => {
                const n = m.notas[v]; if (!n) return <span key={v} className="inline-block w-9 text-gray-300">·</span>;
                const des = m.descartadas.includes(v);
                return <span key={v} title={jur(v)} className={`inline-block w-9 ${n.elim ? 'text-red-600 font-bold' : des ? 'text-gray-400' : 'text-gray-700'} ${des ? 'line-through' : ''}`}>{n.elim ? 'E' : n.total}</span>;
              })}</td>
            </tr>
            {abierta === m.codigo && (
              <tr className="bg-gray-50"><td colSpan={hayCats ? 8 : 7} className="p-3 text-sm">
                <p className="text-gray-600 mb-1">{tx('Promedio de todas las notas:')} <b>{f1(m.promedioBruto)}</b>{m.descartadas.length ? <> {tx('· descartadas (a 7 puntos o más):')} {m.descartadas.map(jur).join(', ')}</> : ''}</p>
                {Object.entries(m.notas).filter(([, n]) => n.obs).map(([v, n]) => <p key={v} className="text-gray-700"><b>{jur(v)}:</b> {n.obs}</p>)}
                {!Object.values(m.notas).some(n => n.obs) && <p className="text-gray-400">{tx('Sin observaciones.')}</p>}
              </td></tr>)}
          </React.Fragment>))}</tbody>
        </table>
      </div>
      <p className="text-xs text-gray-500 mt-2">{tx('Notas tachadas: descartadas por apartarse 7 puntos o más del promedio. E: eliminado por defecto mayor (nota 0); con 2 o más, la muestra no puede recibir medalla.')}
        {tx('Tocá una fila para ver las observaciones.')}</p>
      <h3 className="font-semibold text-gray-800 mt-6 mb-2">{tx('Jurados')}</h3>
      <table className="text-sm" data-jurados>
        <thead><tr className="text-left text-gray-500 border-b"><th className="py-1 pr-4">{tx('Jurado')}</th><th className="py-1 pr-4 text-right">{tx('Fichas')}</th><th className="py-1 pr-4 text-right">{tx('Nota media')}</th><th className="py-1 pr-4 text-right">{tx('Descartadas')}</th><th className="py-1 text-right">{tx('Eliminaciones')}</th></tr></thead>
        <tbody>{R.porJurado.map(j => (
          <tr key={j.v} className="border-b"><td className="py-1 pr-4">{jur(j.v)}</td><td className="py-1 pr-4 text-right">{j.n}</td><td className="py-1 pr-4 text-right tabular-nums">{f1(j.media)}</td>
            <td className={`py-1 pr-4 text-right ${j.descartadas > Math.max(1, j.n * 0.2) ? 'text-red-600 font-bold' : ''}`}>{j.descartadas}</td><td className="py-1 text-right">{j.eliminadas}</td></tr>))}</tbody>
      </table>
      <p className="text-xs text-gray-500 mt-1">{tx('Un jurado con muchas notas descartadas se aparta del resto: conviene revisarlo con el presidente del jurado.')}</p>
    </div>
  );
}

function Servicio({ est, priv }) {
  const [s, setS] = useState('');
  const [codigoServ, setCodigoServ] = useState('');
  const [nombres, setNombres] = useState({});
  useEffect(() => { if (est.accesoHash) datos.leerCodigoAcceso(est.id).then(setCodigoServ).catch(() => {}); }, [est.id, est.accesoHash]);
  useEffect(() => { if (est.ordenFijo || est.conNombre) datos.nombresPanelistas(est.id).then(setNombres).catch(() => {}); }, [est.id]);
  if (!est.sesiones.length) return <p className="text-gray-500">{tx('El estudio no tiene sesiones.')}</p>;
  const sel = s || est.sesiones[0].Sesion;
  const ses = est.sesiones.find(x => x.Sesion === sel);
  const filas = priv.filas.filter(d => d.Sesion === sel);
  const pans = [...new Set(filas.map(d => d.Valuador))].sort(ordenNatural);
  // una entrada por vino y repetición (si un vino se repite dentro de la sesión, cada copia tiene su código)
  const clave = {}; filas.forEach(d => { clave[`${d.NombreProducto}|${d.Rep}`] = { vino: d.NombreProducto, codigo: d.CodigoProducto, rep: d.Rep }; });
  const conNom = Object.keys(nombres).length > 0;
  const ordenClave = (a, b) => est.ordenFijo ? ordenNatural(clave[a].codigo, clave[b].codigo) : ordenNatural(clave[a].vino, clave[b].vino) || Number(clave[a].rep) - Number(clave[b].rep);
  const filasOrden = Object.keys(clave).sort(ordenClave).map(k => ({ Estudio: est.nombre, Sesion: sel, Producto: clave[k].vino, Repeticion: clave[k].rep, Codigo: clave[k].codigo }));
  const filasBandeja = pans.map(v => { const o = { Estudio: est.nombre, Sesion: sel, Panelista: v, ...(conNom ? { Nombre: nombres[v] || '' } : {}) };
    filas.filter(d => d.Valuador === v).sort((a, b) => a.Orden - b.Orden).forEach(d => { o[`${d.Orden}º`] = `${d.CodigoProducto} - ${d.NombreProducto}`; }); return o; });
  const colsBandeja = ['Estudio', 'Sesion', 'Panelista', ...(conNom ? ['Nombre'] : []), ...Array.from({ length: ses ? ses.NMuestras : 0 }, (_, i) => `${i + 1}º`)];
  return (
    <div>
      <div className="flex flex-wrap gap-3 items-center mb-4 no-print">
        <label className="font-semibold text-gray-700">{tx('Sesión')}</label>
        <select value={sel} onChange={e => setS(e.target.value)} className="border-2 border-gray-200 rounded-lg px-3 py-2">
          {est.sesiones.map(x => <option key={x.Sesion} value={x.Sesion}>{x.Sesion} — {x.NMuestras} {tx('muestras')}</option>)}
        </select>
        <button onClick={() => window.print()} className="bg-gray-800 text-white px-4 py-2 rounded-lg font-semibold">{tx('Imprimir')}</button>
      </div>
      <div className="flex items-start justify-between gap-4">
        <h2 className="text-xl font-bold mb-1">{est.nombre} — {tx('Sesión {0} ({1} muestras)', sel, ses.NMuestras)}</h2>
        {est.id && <div className="text-center shrink-0"><QR link={`${urlBase()}?e=${est.id}`} className="w-24 h-24" /><p className="text-[10px] text-gray-500">{tx('Panelistas: escaneen para entrar')}</p>
          {codigoServ && <p className="text-xs">{tx('Código:')} <b className="font-mono tracking-widest">{codigoServ}</b></p>}</div>}
      </div>
      {est.tecnica === 'flash' ? (
        <div>
          <p className="text-sm text-gray-600 mb-3">{tx('Perfil Flash: todos los panelistas reciben')} <b>{tx('las mismas muestras, juntas')}</b>{tx(', cada una marcada con su letra.')}
            {' '}{tx('Servir la misma cantidad, a la misma temperatura, en recipientes individuales que el panelista pueda mover; dejar agua y, si hace falta, más producto para volver a probar.')}</p>
          <table className="text-sm border mb-6">
            <thead className="bg-gray-100"><tr><th className="p-2 border">{tx('Letra')}</th><th className="p-2 border">{tx('Producto')}</th></tr></thead>
            <tbody>{Object.keys(clave).map(v => [clave[v].codigo, v]).sort((a, b) => a[0].localeCompare(b[0])).map(([c, v]) => (
              <tr key={c}><td className="p-2 border text-center font-black text-2xl">{c}</td><td className="p-2 border">{v}</td></tr>))}
            </tbody>
          </table>
          <h3 className="font-semibold mb-2">{tx('Etiquetas para las muestras ({0} juegos)', pans.length)}</h3>
          <div className="flex flex-wrap gap-2">{pans.flatMap(v => Object.values(clave).map(x => x.codigo).sort().map(c => (
            <div key={v + c} className="w-16 h-16 border-2 border-gray-800 rounded-lg flex flex-col items-center justify-center">
              <span className="font-black text-3xl leading-none">{c}</span><span className="text-[9px] text-gray-500">{v}</span>
            </div>)))}</div>
        </div>
      ) : (<>
      {priv.parametros && priv.parametros.repetirCodigos && est.sesiones.length > 1 &&
        <p className="mt-3 text-sm rounded-lg bg-amber-50 border border-amber-200 text-amber-900 p-2">{tx('Los códigos se repiten en todas las sesiones: cada producto que se repite conserva su código y,')}
          {' '}{tx('si en otra sesión hay productos distintos, reutilizan los mismos códigos. Revisá esta planilla para cada sesión antes de servir.')}</p>}
      <div className="flex flex-wrap items-center gap-3 mt-4 mb-2">
        <h3 className="font-semibold">{est.ordenFijo ? tx('Orden de servicio (igual para todos los panelistas)') : tx('Orden de servicio (producto → código)')}</h3>
        <DescargarTabla archivo={`${nombreBase(est)}_${sel}_orden_de_servicio`} filas={filasOrden} cols={['Estudio', 'Sesion', 'Producto', 'Repeticion', 'Codigo']} />
      </div>
      <table className="text-sm border mb-6">
        <thead className="bg-gray-100"><tr><th className="p-2 border">{tx('Producto')}</th><th className="p-2 border">{tx('Repetición')}</th><th className="p-2 border">{tx('Código')}</th></tr></thead>
        <tbody>{Object.keys(clave).sort(ordenClave).map(k => (
          <tr key={k}><td className="p-2 border">{clave[k].vino}</td><td className="p-2 border text-center">{clave[k].rep}</td><td className="p-2 border text-center font-bold text-lg">{clave[k].codigo}</td></tr>))}
        </tbody>
      </table>
      <div className="flex flex-wrap items-center gap-3 mb-2">
        <h3 className="font-semibold">{tx('Bandeja por panelista (orden de presentación)')}</h3>
        <DescargarTabla archivo={`${nombreBase(est)}_${sel}_bandejas`} filas={filasBandeja} cols={colsBandeja} />
      </div>
      <table className="text-sm border">
        <thead className="bg-gray-100"><tr><th className="p-2 border">{tx('Panelista')}</th>{Array.from({ length: ses.NMuestras }, (_, i) => <th key={i} className="p-2 border">{i + 1}º</th>)}</tr></thead>
        <tbody>{pans.map(v => (
          <tr key={v}><td className="p-2 border font-bold">{v}{nombres[v] && <div className="text-xs font-normal text-gray-600">{nombres[v]}</div>}</td>
            {filas.filter(d => d.Valuador === v).sort((a, b) => a.Orden - b.Orden).map(d =>
              <td key={d.Orden} className="p-2 border text-center"><div className="font-bold text-base">{d.CodigoProducto}</div><div className="text-xs text-gray-500">{d.NombreProducto}</div></td>)}
          </tr>))}
        </tbody>
      </table>
      </>)}
    </div>
  );
}

// arma las filas de resultados con el vino y la repetición (que el panelista nunca ve)
function filasResultados(est, priv, respuestas, nombres = {}) {
  const info = {}; priv.filas.forEach(d => { info[`${d.Valuador}_${d.Sesion}_${d.Orden}`] = d; });
  return respuestas.map(r => {
    const d = info[`${r.Valuador}_${r.Sesion}_${r.Orden}`] || {};
    const ideal = r.CodigoProducto === 'IDEAL';
    const o = { Estudio: est.nombre, Sesion: r.Sesion, Valuador: r.Valuador, Nombre: nombres[r.Valuador] || '', Orden: r.Orden,
      NombreProducto: ideal ? 'IDEAL' : d.NombreProducto || '', Rep: d.Rep || '', CodigoProducto: r.CodigoProducto, timestamp: r.ts || '' };
    if (est.tecnica === 'cata' || est.tecnica === 'jar') o[GUSTO] = ideal || !r.valores || r.valores[GUSTO] == null ? '' : r.valores[GUSTO];
    est.atributos.forEach(a => { o[a] = r.valores ? r.valores[a] : ''; });
    if (est.tecnica === 'concurso') {
      const v = r.valores || {}, elim = Number(v._elim) === 1;
      if (elim) est.atributos.forEach(a => { if (!(o[a] >= 0)) o[a] = ''; });
      o.Categoria = ((est.concurso && est.concurso.categorias) || {})[r.CodigoProducto] || '';
      o.Total = elim ? 0 : est.atributos.reduce((t, a) => t + (Number(v[a]) >= 0 ? Number(v[a]) : 0), 0);
      o.Eliminado = elim ? 1 : 0; o.Observaciones = v._obs || '';
    }
    return o;
  }).sort((a, b) => ordenNatural(a.Sesion, b.Sesion) || ordenNatural(a.Valuador, b.Valuador) || a.Orden - b.Orden);
}
function aCSV(filas, cols, sep, coma) {
  const esc = v => {
    let t = (typeof v === 'number' && coma) ? String(v).replace('.', ',') : String(v ?? '');
    return /["\n\r]/.test(t) || t.includes(sep) ? '"' + t.replace(/"/g, '""') + '"' : t;
  };
  return '﻿' + [cols.map(esc).join(sep)].concat(filas.map(f => cols.map(c => esc(f[c])).join(sep))).join('\r\n');
}
function descargar(nombre, texto) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }));
  a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---- Análisis en vivo: medias, frecuencias (RATA), ANOVA orientativa y PCA
const estrellas = p => p == null ? '' : p < 0.001 ? '***' : p < 0.01 ? '**' : p < 0.05 ? '*' : p < 0.1 ? '·' : 'ns';
const fmtP = p => p == null ? '—' : p < 0.001 ? `<0${decSep()}001` : p.toFixed(3).replace('.', decSep());
const fmt = (x, d = 2) => Number(x).toFixed(d).replace('.', decSep());

// acomoda etiquetas para que no se pisen: empuja las que se superponen (en x o en y, lo que sea menos),
// las mantiene dentro del gráfico y cerca de su punto; los puntos de los productos son obstáculos fijos
function acomodarEtiquetas(et, obst, W, H) {
  const todos = () => et.concat(obst);
  for (let it = 0; it < 300; it++) {
    let movio = false;
    const L = todos();
    for (let a = 0; a < et.length; a++) for (let b = 0; b < L.length; b++) {
      const A = et[a], B = L[b]; if (A === B) continue;
      const ox = (A.w + B.w) / 2 + 2 - Math.abs(A.x - B.x), oy = (A.h + B.h) / 2 + 1 - Math.abs(A.y - B.y);
      if (ox <= 0 || oy <= 0) continue;
      movio = true;
      const mitad = !B.fijo && b < et.length ? 0.5 : 1;   // contra un obstáculo fijo se mueve solo la etiqueta
      if (oy < ox) { const s = A.y <= B.y ? -1 : 1; A.y += s * oy * mitad; if (mitad < 1) B.y -= s * oy * mitad; }
      else { const s = A.x <= B.x ? -1 : 1; A.x += s * ox * mitad; if (mitad < 1) B.x -= s * ox * mitad; }
    }
    for (const A of et) {   // resorte suave hacia su punto y dentro de los bordes
      A.x += (A.x0 - A.x) * 0.02; A.y += (A.y0 - A.y) * 0.02;
      A.x = Math.min(W - 3 - A.w / 2, Math.max(3 + A.w / 2, A.x)); A.y = Math.min(H - 3 - A.h / 2, Math.max(3 + A.h / 2, A.y));
    }
    if (!movio && it > 20) break;
  }
  return et;
}

function Biplot({ pca, inv1, inv2, svgRef, acomodar = false }) {
  const W = 640, H = 520, m = 40;
  const s1 = inv1 ? -1 : 1, s2 = inv2 ? -1 : 1;
  const ind = pca.ind.map(p => ({ ...p, x: p.x * s1, y: p.y * s2 }));
  const vars = pca.vars.map(v => ({ ...v, x: v.x * s1, y: v.y * s2 }));
  const rInd = Math.max(1e-9, ...ind.map(p => Math.hypot(p.x, p.y)));
  const k = rInd * 0.95; // flechas (correlaciones, máx. 1) escaladas al tamaño de la nube de vinos
  const lim = rInd * 1.25;
  const X = x => W / 2 + (x / lim) * (W / 2 - m), Y = y => H / 2 - (y / lim) * (H / 2 - m);
  // etiquetas acomodadas: flechas casi iguales (menos de 10° y largo parecido) comparten una etiqueta; después se separan
  const etq = useMemo(() => {
    if (!acomodar) return null;
    const ancho = (t, fs, negrita) => t.length * fs * (negrita ? 0.62 : 0.56) + 4;
    const pv = vars.map(v => ({ ...v, ang: Math.atan2(v.y, v.x), len: Math.hypot(v.x, v.y) })).sort((a, b) => a.ang - b.ang);
    const grupos = [];
    for (const v of pv) {
      const g = grupos.find(g => g.some(u => { let d = Math.abs(u.ang - v.ang); d = Math.min(d, 2 * Math.PI - d);
        return d < (10 * Math.PI / 180) && Math.max(u.len, v.len) / Math.max(1e-9, Math.min(u.len, v.len)) < 1.25; }));
      if (g) g.push(v); else grupos.push([v]);
    }
    const et = grupos.map(g => {
      const x = g.reduce((s, v) => s + v.x, 0) / g.length, y = g.reduce((s, v) => s + v.y, 0) / g.length;
      const t = g.map(v => v.a).join(' · '), w = ancho(t, 11), ax = X(x * k * 1.0), ay = Y(y * k * 1.0);
      const cx = X(x * k * 1.1) + (x >= 0 ? w / 2 : -w / 2);
      return { t, tipo: 'var', w, h: 13, x: cx, y: Y(y * k * 1.1), x0: cx, y0: Y(y * k * 1.1), ax, ay };
    }).concat(ind.map(p => {
      const w = ancho(p.v, 13, true), der = X(p.x) > W * 0.62, cx = der ? X(p.x) - 7 - w / 2 : X(p.x) + 7 + w / 2, cy = Y(p.y) - 9;
      return { t: p.v, tipo: 'ind', w, h: 15, x: cx, y: cy, x0: cx, y0: cy, ax: X(p.x), ay: Y(p.y) };
    }));
    const obst = ind.map(p => ({ x: X(p.x), y: Y(p.y), w: 12, h: 12, fijo: true }));
    return acomodarEtiquetas(et, obst, W, H);
  }, [acomodar, pca, inv1, inv2]);
  // línea guía desde el punto hasta el borde más cercano de la etiqueta, si quedó lejos
  const guia = e => {
    const bx = Math.max(e.x - e.w / 2, Math.min(e.ax, e.x + e.w / 2)), by = Math.max(e.y - e.h / 2, Math.min(e.ay, e.y + e.h / 2));
    return Math.hypot(bx - e.ax, by - e.ay) > (e.tipo === 'ind' ? 16 : 10) ? { bx, by } : null;
  };
  return (
    <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="w-full h-auto bg-white border rounded-lg" xmlns="http://www.w3.org/2000/svg" fontFamily="sans-serif">
      <defs><marker id="flecha" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#db2777"/></marker></defs>
      <line x1={m} x2={W - m} y1={H / 2} y2={H / 2} stroke="#cbd5e1" strokeDasharray="4 4"/>
      <line y1={m} y2={H - m} x1={W / 2} x2={W / 2} stroke="#cbd5e1" strokeDasharray="4 4"/>
      <text x={W - 4} y={H / 2 + 16} textAnchor="end" fontSize="12" fill="#64748b">{tx('Dim 1 (')}{fmt(pca.pct[0], 1)}%)</text>
      <text x={W / 2 + 6} y={14} fontSize="12" fill="#64748b">{tx('Dim 2 (')}{fmt(pca.pct[1], 1)}%)</text>
      {vars.map(v => (
        <g key={v.a}>
          <line x1={X(0)} y1={Y(0)} x2={X(v.x * k)} y2={Y(v.y * k)} stroke="#db2777" strokeWidth="1.5" markerEnd="url(#flecha)" opacity="0.75"/>
          {!etq && <text x={X(v.x * k * 1.08)} y={Y(v.y * k * 1.08)} fontSize="11" fill="#be185d" textAnchor={v.x >= 0 ? 'start' : 'end'} dominantBaseline="middle">{v.a}</text>}
        </g>))}
      {ind.map(p => (
        <g key={p.v}>
          <circle cx={X(p.x)} cy={Y(p.y)} r="5" fill="#4f46e5"/>
          {!etq && <text x={X(p.x) > W * 0.62 ? X(p.x) - 7 : X(p.x) + 7} y={Y(p.y) - 7} textAnchor={X(p.x) > W * 0.62 ? 'end' : 'start'} fontSize="13" fontWeight="bold" fill="#1e1b4b">{p.v}</text>}
        </g>))}
      {etq && etq.map((e, i) => { const g = guia(e); return (
        <g key={'e' + i} data-etiqueta={e.tipo}>
          {g && <line x1={e.ax} y1={e.ay} x2={g.bx} y2={g.by} stroke="#94a3b8" strokeWidth="0.8"/>}
          <text x={e.x} y={e.y} textAnchor="middle" dominantBaseline="middle" fontSize={e.tipo === 'ind' ? 13 : 11} fontWeight={e.tipo === 'ind' ? 'bold' : undefined}
            fill={e.tipo === 'ind' ? '#1e1b4b' : '#be185d'}>{e.t}</text>
        </g>); })}
    </svg>
  );
}

// muestra un bloque (gráfico o tabla) a pantalla completa, con botón Ampliar / Cerrar y Esc para salir
function Ampliable({ titulo, children, grande }) {
  const [abierto, setAbierto] = useState(false);
  useEffect(() => {
    if (!abierto) return;
    const f = e => { if (e.key === 'Escape') setAbierto(false); };
    window.addEventListener('keydown', f); const ov = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', f); document.body.style.overflow = ov; };
  }, [abierto]);
  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-2">
        <h3 className="font-bold text-gray-800">{titulo}</h3>
        <button type="button" onClick={() => setAbierto(true)} className="no-print shrink-0 text-sm px-2.5 py-1 rounded-lg border-2 border-gray-200 text-gray-700 hover:border-purple-400 hover:text-purple-700" title={tx('Ver a pantalla completa (Esc para salir)')} data-ampliar>⛶ {tx('Ampliar')}</button>
      </div>
      {children}
      {abierto && (
        <div className="fixed inset-0 z-[60] bg-black/60 flex items-stretch justify-center p-3 sm:p-6" onClick={() => setAbierto(false)} role="dialog" aria-modal="true" aria-label={typeof titulo === 'string' ? titulo : undefined}>
          <div className="bg-white rounded-2xl w-full max-w-[1600px] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-3 px-5 py-3 border-b">
              <h3 className="font-bold text-gray-800">{titulo}</h3>
              <button type="button" onClick={() => setAbierto(false)} className="text-sm px-3 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 font-semibold" data-cerrar-ampliado>✕ {tx('Cerrar')}</button>
            </div>
            <div className="flex-1 min-h-0 overflow-auto p-4">{grande || children}</div>
          </div>
        </div>)}
    </div>);
}

function Analisis({ eid, est, priv }) {
  const [resp, setResp] = useState(null);
  const [msg, setMsg] = useState(null);
  const [filtro, setFiltro] = useState('todos');
  const [sesion, setSesion] = useState('');
  const [inv1, setInv1] = useState(false), [inv2, setInv2] = useState(false);
  const [acomodar, setAcomodar] = useState(false);   // prueba: acomodar las etiquetas del PCA con un botón
  const svgRef = React.useRef(null);
  useEffect(() => datos.observarRespuestas(eid, setResp, e => setMsg({ t: 'error', m: textoError(e) })), [eid]);
  const esRata = est.tecnica === 'rata';
  const res = useMemo(() => {
    if (!resp) return null;
    const filas = filasResultados(est, priv, resp).filter(f => !sesion || f.Sesion === sesion);
    const base = analizar(filas, est.atributos, { rata: esRata });
    let usar = est.atributos;
    if (filtro === 'p05') usar = usar.filter(a => base.anova[a].p != null && base.anova[a].p < 0.05);
    if (filtro === 'p10') usar = usar.filter(a => base.anova[a].p != null && base.anova[a].p < 0.10);
    if (filtro === 'cit10') usar = usar.filter(a => base.vinos.some(v => base.frec[v][a] >= 0.10));
    const final = usar.length === est.atributos.length ? base : { ...base, pca: analizar(filas, usar, { rata: esRata }).pca };
    return { ...final, filas, usar, panelistas: new Set(filas.map(f => f.Valuador)).size };
  }, [resp, filtro, sesion]);
  if (!res) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando respuestas…')}</p></div>;
  const orden = [...est.atributos].sort((a, b) => (res.anova[a].p ?? 2) - (res.anova[b].p ?? 2));
  const maxM = esRata ? (est.escala || 3) : 10;
  const color = x => `rgba(219,39,119,${Math.min(1, x / maxM) * 0.85})`;
  const minN = Math.min(...res.vinos.map(v => res.n[v]));
  const tablaMedias = (
          <table className="text-xs">
            <thead className="bg-gray-100 sticky top-0"><tr>
              <th className="p-2 text-left sticky left-0 bg-gray-100">{esRata ? tx('Descriptor') : tx('Atributo')}</th>
              {res.vinos.map(v => <th key={v} className="p-2 text-center whitespace-nowrap">{v}<div className="font-normal text-gray-500">n={res.n[v]}</div></th>)}
              <th className="p-2 text-center">F</th><th className="p-2 text-center">p</th>
            </tr></thead>
            <tbody>{orden.map(a => (
              <tr key={a} className={`border-t ${res.usar.includes(a) ? '' : 'opacity-50'}`}>
                <td className="p-2 font-semibold whitespace-nowrap sticky left-0 bg-white">{a}</td>
                {res.vinos.map(v => (
                  <td key={v} className="p-2 text-center whitespace-nowrap" style={{ background: color(res.medias[v][a]), color: res.medias[v][a] / maxM > 0.55 ? 'white' : undefined }}>
                    {fmt(res.medias[v][a])}{esRata && <span className="opacity-75"> ({Math.round(100 * res.frec[v][a])}%)</span>}
                  </td>))}
                <td className="p-2 text-center">{res.anova[a].p == null ? '—' : isFinite(res.anova[a].F) ? fmt(res.anova[a].F) : '∞'}</td>
                <td className="p-2 text-center whitespace-nowrap">{fmtP(res.anova[a].p)} <b>{estrellas(res.anova[a].p)}</b></td>
              </tr>))}
            </tbody>
          </table>
  );
  const bajarSVG = () => {
    const t = new XMLSerializer().serializeToString(svgRef.current);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'image/svg+xml' }));
    a.download = est.nombre.replace(/[^\w\-]+/g, '_') + '_PCA.svg'; a.click();
  };
  return (
    <div>
      <Mensaje msg={msg}/>
      <div className="flex flex-wrap items-center gap-3 mb-4 text-sm">
        <span className="text-gray-700"><b>{res.filas.length}</b> {tx('evaluaciones ·')} <b>{res.panelistas}</b> {tx('panelistas ·')} <b>{res.vinos.length}</b> {tx('productos')}</span>
        <span className="text-xs text-emerald-600">{tx('● en vivo')}</span>
        {esRata && <span className="ml-auto order-last"><BotonShiny eid={eid} tecnica="rata" setMsg={setMsg}/></span>}
        <select value={sesion} onChange={e => setSesion(e.target.value)} className="border-2 border-gray-200 rounded-lg px-2 py-1">
          <option value="">{tx('Todas las sesiones')}</option>
          {est.sesiones.map(s => <option key={s.Sesion} value={s.Sesion}>{tx('Sesión')} {s.Sesion}</option>)}
        </select>
        <select value={filtro} onChange={e => setFiltro(e.target.value)} className="border-2 border-gray-200 rounded-lg px-2 py-1">
          <option value="todos">{tx('PCA con todos los')} {esRata ? tx('descriptores') : tx('atributos')}</option>
          <option value="p05">{tx('Solo los que discriminan (p < 0,05)')}</option>
          <option value="p10">{tx('Solo los que discriminan (p < 0,10)')}</option>
          {esRata && <option value="cit10">{tx('Solo los citados ≥ 10% en algún producto')}</option>}
        </select>
      </div>
      {res.vinos.length > 0 && minN < 3 && (
        <p className="text-sm bg-amber-50 text-amber-800 p-3 rounded-lg mb-4">{tx('Todavía hay pocos datos (algún producto tiene')} {minN} {tx('evaluación')}{minN === 1 ? '' : 'es'}{tx('): los resultados van a cambiar bastante a medida que lleguen más respuestas.')}</p>
      )}
      <div className="grid xl:grid-cols-2 gap-6">
        <Ampliable titulo={tx('PCA (medias por producto, estandarizado)')}
          grande={res.pca && <div className="mx-auto" style={{ width: 'min(100%, calc((100vh - 9rem) * 640 / 520))' }}><Biplot pca={res.pca} inv1={inv1} inv2={inv2} acomodar={acomodar}/></div>}>
          {res.pca
            ? <>
                <Biplot pca={res.pca} inv1={inv1} inv2={inv2} svgRef={svgRef} acomodar={acomodar}/>
                <div className="flex flex-wrap gap-4 items-center text-xs text-gray-600 mt-2">
                  <button type="button" onClick={() => setAcomodar(!acomodar)} data-acomodar
                    className={`px-2.5 py-1 rounded-lg border-2 font-semibold ${acomodar ? 'border-purple-500 bg-purple-50 text-purple-800' : 'border-gray-200 text-gray-700 hover:border-purple-400'}`}>
                    {acomodar ? tx('↺ Etiquetas como antes') : tx('✨ Acomodar etiquetas')}</button>
                  <label className="flex items-center gap-1"><input type="checkbox" checked={inv1} onChange={e => setInv1(e.target.checked)}/> Invertir Dim 1</label>
                  <label className="flex items-center gap-1"><input type="checkbox" checked={inv2} onChange={e => setInv2(e.target.checked)}/> Invertir Dim 2</label>
                  <button onClick={bajarSVG} className="underline text-purple-700">{tx('Descargar gráfico (SVG)')}</button>
                  {res.pca.excluidos.length > 0 && <span>{tx('Sin variación (no entran):')} {res.pca.excluidos.join(', ')}</span>}
                </div>
                <p className="text-xs text-gray-500 mt-2">{tx('Igual que')} <code>FactoMineR::PCA(medias, scale.unit = TRUE)</code>{tx('. El signo de cada eje es arbitrario: si sale espejado respecto de R, usá “Invertir”.')}</p>
              </>
            : <p className="text-gray-500 border-2 border-dashed rounded-xl p-8 text-center">{tx('Se necesitan al menos 3 productos con datos y 2')} {esRata ? tx('descriptores') : tx('atributos')} {tx('que varíen entre productos.')}</p>}
        </Ampliable>
        <Ampliable titulo={<>{tx('Medias por producto')} {esRata && <span className="font-normal text-gray-500 text-sm">(0–{est.escala || 3}{tx('; entre paréntesis, % de citación)')}</span>}</>}
          grande={<div className="border rounded-lg overflow-auto text-sm [&_table]:text-sm">{tablaMedias}</div>}>
          <div className="overflow-auto max-h-[560px] border rounded-lg">
            {tablaMedias}
          </div>
          <p className="text-xs text-gray-500 mt-2">
            {tx('F y p: ANOVA de dos factores (vino + panelista) por')} {esRata ? tx('descriptor, con el 0 de “no marcado” incluido, como recomiendan Meyners, Jaeger y Ares (2016)') : tx('atributo')}.
            {tx('Es orientativa para mirar en el momento; para el análisis formal usá el CSV en R. *** p<0,001 · ** p<0,01 · * p<0,05 · “·” p<0,10.')}
          </p>
        </Ampliable>
      </div>
    </div>
  );
}

// ---- CATA: agrado, frecuencias (Q de Cochran), mapa de correspondencias y penalidades
// separa etiquetas que se pisan (empuja en vertical, unas pocas iteraciones)
function separarEtiquetas(et) {
  for (let it = 0; it < 60; it++) {
    let movio = false;
    for (let a = 0; a < et.length; a++) for (let b = a + 1; b < et.length; b++) {
      const A = et[a], B = et[b];
      const sx = (A.w + B.w) / 2 - Math.abs(A.x - B.x), sy = (A.h + B.h) / 2 - Math.abs(A.y - B.y);
      if (sx > 0 && sy > 0) { const d = sy / 2 + 0.5, s = A.y <= B.y ? -1 : 1; A.y += s * d; B.y -= s * d; movio = true; }
    }
    if (!movio) break;
  }
  return et;
}

function MapaCA({ ca, inv1, inv2, svgRef, fotos = null }) {
  const fotoDe = v => (fotos ? fotos[v] || fotos[String(v).replace(/ \(dup\)$/, '')] || null : null);
  const W = 640, H = 520, m = 40;
  const s1 = inv1 ? -1 : 1, s2 = inv2 ? -1 : 1;
  const P = arr => arr.map(p => ({ ...p, x: p.x * s1, y: p.y * s2 }));
  const fil = P(ca.filas), cols = P(ca.cols), sup = P(ca.sup);
  const lim = Math.max(1e-9, ...[...fil, ...cols, ...sup].map(p => Math.max(Math.abs(p.x), Math.abs(p.y)))) * 1.15;
  const X = x => W / 2 + (x / lim) * (W / 2 - m), Y = y => H / 2 - (y / lim) * (H / 2 - m);
  // con imágenes: las que caen casi en el mismo lugar se ponen una al lado de la otra (el punto real queda marcado)
  const lugar = {};
  if (fotos) {
    const conF = fil.filter(p => fotoDe(p.v)), hecho = new Set();
    conF.forEach(p => {
      if (hecho.has(p.v)) return;
      const grupo = conF.filter(q => !hecho.has(q.v) && Math.hypot(X(q.x) - X(p.x), Y(q.y) - Y(p.y)) < 46);
      const cx = grupo.reduce((a, q) => a + X(q.x), 0) / grupo.length, cy = grupo.reduce((a, q) => a + Y(q.y), 0) / grupo.length;
      grupo.forEach((q, i) => { hecho.add(q.v); lugar[q.v] = { x: Math.max(m, Math.min(W - m, cx + (i - (grupo.length - 1) / 2) * 52)), y: cy }; });
    });
  }
  const LX = p => (lugar[p.v] ? lugar[p.v].x : X(p.x)), LY = p => (lugar[p.v] ? lugar[p.v].y : Y(p.y));
  const et = separarEtiquetas([
    ...cols.map(c => ({ k: 'c' + c.a, t: c.a, tipo: 'col', px: X(c.x), py: Y(c.y), x: X(c.x), y: Y(c.y), w: String(c.a).length * 6.2 + 4, h: 13 })),
    ...fil.map(p => (fotoDe(p.v)
      ? { k: 'f' + p.v, t: p.v, tipo: 'fila', px: LX(p), py: LY(p) + 22, x: LX(p), y: LY(p) + 31, w: String(p.v).length * 6.4 + 4, h: 14, chico: true }
      : { k: 'f' + p.v, t: p.v, tipo: 'fila', px: X(p.x), py: Y(p.y), x: X(p.x) + 7 + String(p.v).length * 3.8, y: Y(p.y) - 9, w: String(p.v).length * 7.6 + 4, h: 15 })),
    ...sup.map(p => ({ k: 's' + p.v, t: p.v, tipo: 'sup', px: X(p.x), py: Y(p.y), x: X(p.x) + 10 + String(p.v).length * 3.8, y: Y(p.y) - 10, w: String(p.v).length * 7.6 + 4, h: 15 })),
  ]);
  return (
    <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="w-full h-auto bg-white border rounded-lg" xmlns="http://www.w3.org/2000/svg" fontFamily="sans-serif">
      <line x1={m} x2={W - m} y1={H / 2} y2={H / 2} stroke="#cbd5e1" strokeDasharray="4 4"/>
      <line y1={m} y2={H - m} x1={W / 2} x2={W / 2} stroke="#cbd5e1" strokeDasharray="4 4"/>
      <text x={W - 4} y={H / 2 + 16} textAnchor="end" fontSize="12" fill="#64748b">{tx('Dim 1 (')}{fmt(ca.pct[0], 1)}%)</text>
      <text x={W / 2 + 6} y={14} fontSize="12" fill="#64748b">{tx('Dim 2 (')}{fmt(ca.pct[1], 1)}%)</text>
      {fil.map(p => fotoDe(p.v)
        ? <g key={p.v}>{Math.hypot(LX(p) - X(p.x), LY(p) - Y(p.y)) > 3 && <><line x1={X(p.x)} y1={Y(p.y)} x2={LX(p)} y2={LY(p)} stroke="#a5b4fc" strokeWidth="1"/><circle cx={X(p.x)} cy={Y(p.y)} r="3" fill="#4f46e5"/></>}
            <rect x={LX(p) - 23} y={LY(p) - 23} width="46" height="46" rx="5" fill="#fff" stroke="#4f46e5" strokeWidth="2"/>
            <image href={fotoDe(p.v)} x={LX(p) - 21} y={LY(p) - 21} width="42" height="42" preserveAspectRatio="xMidYMid slice"/></g>
        : <circle key={p.v} cx={X(p.x)} cy={Y(p.y)} r="5" fill="#4f46e5"/>)}
      {sup.map(p => <text key={p.v} x={X(p.x)} y={Y(p.y)} fontSize="20" fill="#d97706" textAnchor="middle" dominantBaseline="middle">★</text>)}
      {et.map(e => (
        <g key={e.k}>
          {Math.hypot(e.x - e.px, e.y - e.py) > (e.tipo === 'col' ? 8 : 22) && <line x1={e.px} y1={e.py} x2={e.x} y2={e.y} stroke="#cbd5e1" strokeWidth="0.8"/>}
          <text x={e.x} y={e.y} textAnchor="middle" dominantBaseline="middle"
            fontSize={e.tipo === 'col' ? 11 : e.chico ? 11 : 13} fontWeight={e.tipo === 'col' ? 'normal' : 'bold'}
            fill={e.tipo === 'col' ? '#be185d' : e.tipo === 'sup' ? '#b45309' : '#1e1b4b'}>{e.t}</text>
        </g>))}
    </svg>
  );
}

// impacto de cada término en el agrado: x = % de citación, y = diferencia de agrado (con − sin)
function MapaImpacto({ impacto, svgRef }) {
  const W = 640, H = 380, m = 46;
  const pts = impacto.filter(i => i.efecto != null);
  if (!pts.length) return null;
  const ymax = Math.max(0.5, ...pts.map(p => Math.abs(p.efecto))) * 1.15, xmax = Math.max(10, ...pts.map(p => p.pct)) * 1.1;
  const X = x => m + (x / xmax) * (W - 2 * m), Y = y => H / 2 - (y / ymax) * (H / 2 - m / 2);
  return (
    <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="w-full h-auto bg-white border rounded-lg" xmlns="http://www.w3.org/2000/svg" fontFamily="sans-serif">
      <line x1={m} x2={W - m} y1={Y(0)} y2={Y(0)} stroke="#94a3b8"/>
      <line x1={m} x2={m} y1={m / 2} y2={H - m / 2} stroke="#cbd5e1"/>
      <text x={W - m} y={H - 6} textAnchor="end" fontSize="12" fill="#64748b">{tx('% de evaluaciones en que se marcó →')}</text>
      <text x={m + 4} y={m / 2 + 4} fontSize="12" fill="#15803d">{tx('↑ sube el agrado')}</text>
      <text x={m + 4} y={H - m / 2 - 4} fontSize="12" fill="#b91c1c">{tx('↓ baja el agrado')}</text>
      {pts.map(p => { const sig = p.p != null && p.p < 0.05; const col = !sig ? '#94a3b8' : p.efecto > 0 ? '#16a34a' : '#dc2626'; return (
        <g key={p.t}><circle cx={X(p.pct)} cy={Y(p.efecto)} r={sig ? 5 : 3.5} fill={col}/>
          <text x={X(p.pct) + 7} y={Y(p.efecto) + 4} fontSize="11" fill={sig ? '#0f172a' : '#64748b'} fontWeight={sig ? 'bold' : 'normal'}>{p.t}</text></g>); })}
    </svg>
  );
}

function AnalisisCata({ eid, est, priv }) {
  const [resp, setResp] = useState(null);
  const [perf, setPerf] = useState(null);
  const [seg, setSeg] = useState('');           // 'idPregunta|opción' para analizar solo un grupo de consumidores
  useEffect(() => { if (est.cuestionario) datos.perfilesEstudio(eid).then(setPerf).catch(() => setPerf([])); }, [eid]);
  const [msg, setMsg] = useState(null);
  const [sesion, setSesion] = useState('');
  const [inv1, setInv1] = useState(false), [inv2, setInv2] = useState(false);
  const svgCA = React.useRef(null), svgImp = React.useRef(null);
  useEffect(() => datos.observarRespuestas(eid, setResp, e => setMsg({ t: 'error', m: textoError(e) })), [eid]);
  const gusto = !(est.cata && est.cata.gusto === false);
  const res = useMemo(() => {
    if (!resp) return null;
    let todas = filasResultados(est, priv, resp);
    if (seg && perf) { const [qid, op] = seg.split('|'); const quienes = new Set(perf.filter(p => p.valores[qid] === op).map(p => p.Valuador)); todas = todas.filter(f => quienes.has(f.Valuador)); }
    const filas = todas.filter(f => f.CodigoProducto !== 'IDEAL' && (!sesion || f.Sesion === sesion));
    const ideales = {}; todas.filter(f => f.CodigoProducto === 'IDEAL').forEach(f => { ideales[f.Valuador] = f; });
    return { ...analizarCata(filas, est.atributos, { gusto, ideales: Object.keys(ideales).length ? ideales : null }), consumidores: new Set(filas.map(f => f.Valuador)).size };
  }, [resp, sesion, seg, perf]);
  if (!res) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando respuestas…')}</p></div>;
  const opcionesSeg = est.cuestionario && perf ? est.cuestionario.preguntas.filter(q => q.opciones.length).map(q => ({ q, ops: q.opciones.map(o => [o, perf.filter(p => p.valores[q.id] === o).length]).filter(([, n]) => n > 0) })).filter(x => x.ops.length) : [];
  const selectorSeg = opcionesSeg.length > 0 && (
    <label className="flex flex-wrap items-center gap-2 text-sm mb-4 rounded-lg bg-sky-50 border border-sky-200 px-3 py-2" data-segmento>
      <span className="font-semibold text-gray-700">{tx('Analizar:')}</span>
      <select value={seg} onChange={e => setSeg(e.target.value)} className="border rounded-lg px-2 py-1 bg-white">
        <option value="">{tx('Todos los consumidores')}</option>
        {opcionesSeg.map(({ q, ops }) => <optgroup key={q.id} label={q.texto}>{ops.map(([o, n]) => <option key={o} value={`${q.id}|${o}`}>{o} ({n})</option>)}</optgroup>)}
      </select>
      {seg && <span className="text-gray-600">· {res.consumidores} {tx('consumidores en este grupo')}{res.consumidores < 30 ? tx(' (pocos: tomalo con cuidado)') : ''}</span>}
    </label>);
  const bajar = (ref, suf) => {
    const t = new XMLSerializer().serializeToString(ref.current);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'image/svg+xml' }));
    a.download = est.nombre.replace(/[^\w\-]+/g, '_') + suf + '.svg'; a.click();
  };
  const orden = [...est.atributos].sort((a, b) => (res.q.porTermino[a].p ?? 2) - (res.q.porTermino[b].p ?? 2) || res.total[b] - res.total[a]);
  const pctCel = (c, n) => (n ? c / n : 0);
  const color = x => `rgba(14,165,233,${Math.min(1, x) * 0.85})`;
  const bajarFrec = () => {
    const filas = orden.map(t => ({ Termino: t, ...Object.fromEntries(res.vinos.map(v => [v, res.tabla[v][t]])),
      ...(res.ideal ? { Ideal: res.ideal.frec[t] } : {}), Q: res.q.porTermino[t].Q ?? '', p: res.q.porTermino[t].p ?? '' }));
    descargar(est.nombre.replace(/[^\w\-]+/g, '_') + '_frecuencias.csv', aCSV(filas, ['Termino', ...res.vinos, ...(res.ideal ? ['Ideal'] : []), 'Q', 'p'], ',', false));
  };
  const minN = res.vinos.length ? Math.min(...res.vinos.map(v => res.n[v])) : 0;
  return (
    <div className="space-y-8">
      <Mensaje msg={msg}/>
      {selectorSeg}
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="text-gray-700"><b>{res.N}</b> {tx('evaluaciones ·')} <b>{res.consumidores}</b> {tx('consumidores ·')} <b>{res.vinos.length}</b> {tx('productos')}{res.ideal ? <> · <b>{res.ideal.n}</b> {tx('ideales')}</> : ''}</span>
        <span className="text-xs text-emerald-600">{tx('● en vivo')}</span>
        <span className="ml-auto"><BotonShiny eid={eid} tecnica="cata" setMsg={setMsg}/></span>
        {est.sesiones.length > 1 && <select value={sesion} onChange={e => setSesion(e.target.value)} className="border-2 border-gray-200 rounded-lg px-2 py-1">
          <option value="">{tx('Todas las sesiones')}</option>
          {est.sesiones.map(s => <option key={s.Sesion} value={s.Sesion}>{tx('Sesión')} {s.Sesion}</option>)}
        </select>}
      </div>
      {res.vinos.length > 0 && minN < 20 && (
        <p className="text-sm bg-amber-50 text-amber-800 p-3 rounded-lg">{tx('Todavía hay pocos datos (algún producto tiene')} {minN} {tx('evaluación')}{minN === 1 ? '' : 'es'}{tx('). CATA necesita muchos consumidores: los resultados se estabilizan a partir de 50–100.')}</p>
      )}

      {res.agrado && (
        <section>
          <h3 className="font-bold text-gray-800 mb-2">{tx('Aceptabilidad (1 = me disgusta muchísimo · 9 = me gusta muchísimo)')}</h3>
          <div className="overflow-auto border rounded-lg">
            <table className="text-sm w-full">
              <thead className="bg-gray-100"><tr><th className="p-2 text-left">{tx('Producto')}</th><th className="p-2">n</th><th className="p-2">{tx('Media')}</th><th className="p-2">{tx('DE')}</th>
                <th className="p-2 text-left w-1/3"></th><th className="p-2">{tx('Le gusta (6–9)')}</th><th className="p-2">{tx('Le disgusta (1–4)')}</th></tr></thead>
              <tbody>{[...res.agrado.vinos].sort((a, b) => (b.media ?? 0) - (a.media ?? 0)).map(a => (
                <tr key={a.v} className="border-t">
                  <td className="p-2 font-semibold">{a.v}</td><td className="p-2 text-center">{a.n}</td>
                  <td className="p-2 text-center font-bold">{a.media == null ? '—' : fmt(a.media)}</td><td className="p-2 text-center">{a.sd == null ? '—' : fmt(a.sd)}</td>
                  <td className="p-2"><div className="bg-gray-100 rounded h-3"><div className="bg-gradient-to-r from-purple-500 to-pink-500 h-3 rounded" style={{ width: ((a.media || 1) - 1) / 8 * 100 + '%' }}/></div></td>
                  <td className="p-2 text-center">{a.n ? Math.round(100 * a.gustan / a.n) + '%' : '—'}</td><td className="p-2 text-center">{a.n ? Math.round(100 * a.disgustan / a.n) + '%' : '—'}</td>
                </tr>))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-gray-500 mt-2">{tx('Diferencia entre productos (ANOVA producto + consumidor): F =')} {res.agrado.F == null ? '—' : fmt(res.agrado.F)} · p = {fmtP(res.agrado.p)} <b>{estrellas(res.agrado.p)}</b>.
            {' '}{tx('Orientativo; para comparaciones de a pares usá el CSV en R.')}</p>
        </section>
      )}

      <section>
        <div className="flex flex-wrap items-baseline gap-3 mb-2">
          <h3 className="font-bold text-gray-800">{tx('Frecuencia de citación por producto')}</h3>
          <button onClick={bajarFrec} className="text-xs underline text-purple-700">{tx('Descargar tabla (CSV)')}</button>
        </div>
        <div className="overflow-auto max-h-[560px] border rounded-lg">
          <table className="text-xs">
            <thead className="bg-gray-100 sticky top-0"><tr>
              <th className="p-2 text-left sticky left-0 bg-gray-100">{tx('Término')}</th>
              {res.vinos.map(v => <th key={v} className="p-2 text-center whitespace-nowrap">{v}<div className="font-normal text-gray-500">n={res.n[v]}</div></th>)}
              {res.ideal && <th className="p-2 text-center text-amber-700">{tx('★ Ideal')}<div className="font-normal text-gray-500">n={res.ideal.n}</div></th>}
              <th className="p-2 text-center">Q</th><th className="p-2 text-center">p</th>
            </tr></thead>
            <tbody>{orden.map(t => (
              <tr key={t} className="border-t">
                <td className="p-2 font-semibold whitespace-nowrap sticky left-0 bg-white">{t}</td>
                {res.vinos.map(v => { const x = pctCel(res.tabla[v][t], res.n[v]); return (
                  <td key={v} className="p-2 text-center whitespace-nowrap" style={{ background: color(x), color: x > 0.55 ? 'white' : undefined }}>{res.tabla[v][t]} <span className="opacity-75">({Math.round(100 * x)}%)</span></td>); })}
                {res.ideal && <td className="p-2 text-center whitespace-nowrap bg-amber-50">{res.ideal.frec[t]} ({Math.round(100 * pctCel(res.ideal.frec[t], res.ideal.n))}%)</td>}
                <td className="p-2 text-center">{res.q.porTermino[t].Q == null ? '—' : fmt(res.q.porTermino[t].Q)}</td>
                <td className="p-2 text-center whitespace-nowrap">{fmtP(res.q.porTermino[t].p)} <b>{estrellas(res.q.porTermino[t].p)}</b></td>
              </tr>))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-gray-500 mt-2">{tx('Q de Cochran por término (¿se marca más en unos productos que en otros?), con')} {res.q.bloques} {res.q.bloques === 1 ? tx('consumidor') : tx('consumidores')} {tx('× repetición que evaluaron todos los productos.')}
          {' '}{tx('Ordenado de más a menos discriminante. *** p<0,001 · ** p<0,01 · * p<0,05 · “·” p<0,10.')}</p>
      </section>

      <section>
        <h3 className="font-bold text-gray-800 mb-2">{tx('Mapa de los productos y los términos (análisis de correspondencias)')}</h3>
        {res.ca ? (
          <div className="grid xl:grid-cols-3 gap-4">
            <div className="xl:col-span-2">
              <MapaCA ca={res.ca} inv1={inv1} inv2={inv2} svgRef={svgCA}/>
              <div className="flex flex-wrap gap-4 items-center text-xs text-gray-600 mt-2">
                <label className="flex items-center gap-1"><input type="checkbox" checked={inv1} onChange={e => setInv1(e.target.checked)}/> Invertir Dim 1</label>
                <label className="flex items-center gap-1"><input type="checkbox" checked={inv2} onChange={e => setInv2(e.target.checked)}/> Invertir Dim 2</label>
                <button onClick={() => bajar(svgCA, '_CA')} className="underline text-purple-700">{tx('Descargar gráfico (SVG)')}</button>
              </div>
            </div>
            <div className="text-xs text-gray-600 space-y-2">
              <p>{tx('Los productos cerca de un término son los que más se describieron con él. Como')} <code>FactoMineR::CA</code> {tx('sobre la tabla de frecuencias (mapa simétrico).')}
                {res.ideal && <> {tx('La ★ es el producto ideal, proyectado como fila suplementaria: los productos más cerca son los más parecidos a lo que buscan los consumidores.')}</>}</p>
              <p>{tx('Prueba χ² de independencia: χ² =')} {fmt(res.ca.chi2, 1)}, {tx('gl')} = {res.ca.gl}, p = {fmtP(res.ca.p)} <b>{estrellas(res.ca.p)}</b>.</p>
              {res.ca.fuera.length > 0 && <p>{tx('No entran (nunca marcados):')} {res.ca.fuera.join(', ')}</p>}
            </div>
          </div>
        ) : <p className="text-gray-500 border-2 border-dashed rounded-xl p-8 text-center">{tx('Se necesitan al menos 3 productos con términos marcados.')}</p>}
      </section>

      {res.impacto && (
        <section>
          <h3 className="font-bold text-gray-800 mb-2">{tx('¿Qué términos suben o bajan el agrado? (análisis de penalidades)')}</h3>
          <div className="grid xl:grid-cols-2 gap-4">
            <div>
              <MapaImpacto impacto={res.impacto} svgRef={svgImp}/>
              <button onClick={() => bajar(svgImp, '_penalidades')} className="text-xs underline text-purple-700 mt-2">{tx('Descargar gráfico (SVG)')}</button>
            </div>
            <div className="overflow-auto max-h-[420px] border rounded-lg">
              <table className="text-xs w-full">
                <thead className="bg-gray-100 sticky top-0"><tr><th className="p-2 text-left">{tx('Término')}</th><th className="p-2">{tx('% marcado')}</th><th className="p-2">{tx('Agrado con')}</th><th className="p-2">{tx('sin')}</th><th className="p-2">{tx('Diferencia')}</th><th className="p-2">p</th></tr></thead>
                <tbody>{[...res.impacto].sort((a, b) => (b.efecto ?? -99) - (a.efecto ?? -99)).map(i => { const sig = i.p != null && i.p < 0.05; return (
                  <tr key={i.t} className={`border-t ${sig ? (i.efecto > 0 ? 'bg-green-50' : 'bg-red-50') : ''}`}>
                    <td className="p-2 font-semibold">{i.t}</td><td className="p-2 text-center">{Math.round(i.pct)}%</td>
                    <td className="p-2 text-center">{i.con == null ? '—' : fmt(i.con)}</td><td className="p-2 text-center">{i.sin == null ? '—' : fmt(i.sin)}</td>
                    <td className={`p-2 text-center font-bold ${sig ? (i.efecto > 0 ? 'text-green-700' : 'text-red-700') : ''}`}>{i.efecto == null ? '—' : (i.efecto > 0 ? '+' : '') + fmt(i.efecto)}</td>
                    <td className="p-2 text-center whitespace-nowrap">{fmtP(i.p)} <b>{estrellas(i.p)}</b></td>
                  </tr>); })}
                </tbody>
              </table>
            </div>
          </div>
          <p className="text-xs text-gray-500 mt-2">{tx('Diferencia = agrado medio de las evaluaciones en que se marcó el término menos el de las que no (todas las muestras juntas); p de la prueba t de Welch.')}
            {tx('En verde, términos asociados a más agrado (impulsores); en rojo, a menos (defectos). Los que se marcan poco pesan poco aunque la diferencia sea grande.')}</p>
        </section>
      )}

      {res.penal && (
        <section>
          <h3 className="font-bold text-gray-800 mb-2">{tx('Penalidades respecto del ideal: qué le falta o le sobra a los productos')}</h3>
          <div className="overflow-auto max-h-[480px] border rounded-lg">
            <table className="text-xs w-full">
              <thead className="bg-gray-100 sticky top-0">
                <tr><th className="p-2 text-left" rowSpan="2">{tx('Término')}</th><th className="p-2 text-center border-l" colSpan="3">{tx('Falta (está en el ideal, no en el producto)')}</th><th className="p-2 text-center border-l" colSpan="3">{tx('Sobra (está en el producto, no en el ideal)')}</th><th className="p-2 border-l" rowSpan="2">{tx('Conclusión')}</th></tr>
                <tr><th className="p-2 border-l">{tx('% eval.')}</th><th className="p-2">{tx('Caída')}</th><th className="p-2">p</th><th className="p-2 border-l">{tx('% eval.')}</th><th className="p-2">{tx('Caída')}</th><th className="p-2">p</th></tr>
              </thead>
              <tbody>{[...res.penal].sort((a, b) => Math.max(b.falta.caida ?? -9, b.sobra.caida ?? -9) - Math.max(a.falta.caida ?? -9, a.sobra.caida ?? -9)).map(r => {
                const pesa = x => x.pct >= 20 && x.p != null && x.p < 0.05 && x.caida > 0;
                const conc = [pesa(r.falta) && tx('Debe estar: su falta penaliza'), pesa(r.sobra) && tx('No debe estar: penaliza')].filter(Boolean).join(' · ');
                const cel = x => <><td className="p-2 text-center border-l">{Math.round(x.pct)}%</td><td className={`p-2 text-center ${pesa(x) ? 'font-bold text-red-700' : ''}`}>{x.caida == null ? '—' : fmt(x.caida)}</td><td className="p-2 text-center whitespace-nowrap">{fmtP(x.p)} <b>{estrellas(x.p)}</b></td></>;
                return (
                  <tr key={r.t} className={`border-t ${conc ? 'bg-red-50' : ''}`}>
                    <td className="p-2 font-semibold">{r.t}</td>{cel(r.falta)}{cel(r.sobra)}<td className="p-2 border-l font-semibold text-red-700">{conc}</td>
                  </tr>); })}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-gray-500 mt-2">{tx('Como Ares et al. (2014): para cada término se compara el agrado cuando el producto coincide con el ideal y cuando no. “Caída” = cuántos puntos baja el agrado')}
            {tx('cuando falta (o sobra) el término; % eval. = en qué proporción de las evaluaciones pasa eso. Se destacan los que pasan en al menos el 20% de las evaluaciones con caída significativa (p < 0,05):')}
            {tx('son las primeras pistas para reformular.')}</p>
        </section>
      )}
    </div>
  );
}

// ---- resultados del cuestionario del consumidor: frecuencias por pregunta y descarga (una fila por panelista)
function PerfilConsumidores({ eid, est }) {
  const [perf, setPerf] = useState(null);
  const [nombres, setNombres] = useState({});
  const [msg, setMsg] = useState(null);
  const cargar = async () => { try { const [p, n] = await Promise.all([datos.perfilesEstudio(eid), datos.nombresPanelistas(eid).catch(() => ({}))]); setPerf(p); setNombres(n); } catch (e) { setMsg({ t: 'error', m: textoError(e) }); } };
  useEffect(() => { cargar(); }, [eid]);
  const preg = est.cuestionario.preguntas;
  if (!perf) return <div className="mb-6"><Mensaje msg={msg}/><p className="text-gray-500 text-sm">{tx('Cargando el cuestionario…')}</p></div>;
  const filas = perf.map(p => ({ Valuador: p.Valuador, Nombre: nombres[p.Valuador] || '', ...Object.fromEntries(preg.map(q => [q.texto, p.valores[q.id] || ''])), timestamp: p.ts }))
    .sort((a, b) => a.Valuador.localeCompare(b.Valuador, 'es', { numeric: true }));
  const cols = ['Valuador', ...(Object.keys(nombres).length ? ['Nombre'] : []), ...preg.map(q => q.texto), 'timestamp'];
  const base = est.nombre.replace(/[^\w\-]+/g, '_');
  return (
    <section className="mb-8 pb-6 border-b" data-perfil-consumidores>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <h3 className="font-bold text-gray-800">{tx('Cuestionario del consumidor')} <span className="font-normal text-gray-500">· {perf.length} {tx('de')} {est.panelistas.length} {tx('panelistas respondieron')}</span></h3>
        <span className="flex gap-2">
          <button onClick={() => descargar(`${base}_cuestionario.csv`, aCSV(filas, cols, ',', false))} disabled={!perf.length} className={btn + ' bg-emerald-600 hover:bg-emerald-700 text-white py-1.5 text-sm'}>{tx('CSV (R)')}</button>
          <button onClick={() => descargar(`${base}_cuestionario_excel.csv`, aCSV(filas, cols, ';', true))} disabled={!perf.length} className={btn + ' bg-emerald-100 hover:bg-emerald-200 text-emerald-800 py-1.5 text-sm'}>{tx('CSV (Excel)')}</button>
          <button onClick={cargar} className={btn + ' bg-gray-100 hover:bg-gray-200 py-1.5 text-sm'}>{tx('Actualizar')}</button>
        </span>
      </div>
      {!perf.length ? <p className="text-sm text-gray-500">{tx('Todavía nadie respondió el cuestionario.')}</p> : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {preg.map(q => {
            const resp = perf.map(p => p.valores[q.id]).filter(x => x);
            if (!q.opciones.length) return (
              <div key={q.id} className="border rounded-xl p-3"><p className="font-semibold text-sm text-gray-800 mb-1">{q.texto}</p>
                {resp.length ? <ul className="text-xs text-gray-600 max-h-32 overflow-y-auto">{resp.map((x, i) => <li key={i}>· {x}</li>)}</ul> : <p className="text-xs text-gray-400">{tx('Sin respuestas.')}</p>}</div>);
            const cuenta = Object.fromEntries(q.opciones.map(o => [o, resp.filter(x => x === o).length]));
            return (
              <div key={q.id} className="border rounded-xl p-3"><p className="font-semibold text-sm text-gray-800 mb-2">{q.texto}</p>
                <table className="w-full text-xs"><tbody>{q.opciones.map(o => { const pc = resp.length ? cuenta[o] / resp.length * 100 : 0; return (
                  <tr key={o}><td className="py-0.5 pr-2 text-gray-700 whitespace-nowrap">{o}</td>
                    <td className="w-full"><div className="h-3 rounded bg-gray-100 overflow-hidden"><div className="h-full bg-sky-500" style={{ width: `${pc}%` }} /></div></td>
                    <td className="pl-2 text-right tabular-nums whitespace-nowrap">{cuenta[o]} <span className="text-gray-400">({Math.round(pc)} %)</span></td></tr>); })}</tbody></table>
              </div>);
          })}
        </div>)}
    </section>
  );
}

function columnasResultados(est) {
  const conGusto = (est.tecnica === 'cata' && !(est.cata && est.cata.gusto === false)) || est.tecnica === 'jar';
  const esCon = est.tecnica === 'concurso';
  return ['Estudio', 'Sesion', 'Valuador', ...(est.ordenFijo || esCon || est.conNombre ? ['Nombre'] : []), 'Orden', 'NombreProducto', 'Rep', 'CodigoProducto', ...(esCon ? ['Categoria'] : []), 'timestamp', ...(conGusto ? [GUSTO] : []), ...est.atributos, ...(esCon ? ['Total', 'Eliminado', 'Observaciones'] : [])];
}

// ---- respaldo de un estudio en GitHub: una carpeta con README.md (qué es el estudio), los datos y una copia completa
const slugCarpeta = e => `${nombreArchivo(e.nombre).toLowerCase()}-${e.id.slice(0, 6)}`;
async function armarRespaldo(e) {
  const [priv, resp, nombres] = await Promise.all([datos.disenoPrivado(e.id), datos.respuestasEstudio(e.id), datos.nombresPanelistas(e.id).catch(() => ({}))]);
  const perf = e.cuestionario ? await datos.perfilesEstudio(e.id).catch(() => []) : [];
  let filas, cols;
  if (e.tecnica === 'formulario') ({ filas, cols } = filasFormulario(e, resp));
  else if (e.tecnica === 'ranking') { filas = filasRanking(e, priv, resp, nombres); cols = COLS_RANKING(e); } else if (e.tecnica === 'ti') { filas = filasTI(e, priv, resp, nombres); cols = COLS_TI(e); } else if (esTemporal(e.tecnica)) { filas = filasTemporal(e, priv, resp, nombres); cols = COLS_TEMPORAL(e); } else if (esDiferencia(e.tecnica)) { filas = filasDiferencia(e, priv, resp, nombres); cols = COLS_DIF; }
  else if (e.tecnica === 'triangular') { filas = filasTriangular(e, priv, resp, nombres); cols = COLS_TRIANGULAR; }
  else if (['descriptiva', 'rata', 'cata', 'concurso'].includes(e.tecnica)) { filas = filasResultados(e, priv, resp, nombres); cols = columnasResultados(e); }
  else {
    const prod = {}; priv.filas.forEach(f => { prod[`${f.Sesion}|${f.Valuador}|${f.Orden}`] = f; });
    const claves = [...new Set(resp.flatMap(r => Object.keys(r.valores || {})))].sort();
    filas = resp.map(r => { const f = prod[`${r.Sesion}|${r.Valuador}|${r.Orden}`] || {};
      return { Estudio: e.nombre, Sesion: r.Sesion, Valuador: r.Valuador, Nombre: nombres[r.Valuador] || '', Orden: r.Orden, CodigoProducto: r.CodigoProducto,
        NombreProducto: f.NombreProducto || '', Rep: f.Rep || '', timestamp: r.ts, ...Object.fromEntries(claves.map(k => [k, textoValor((r.valores || {})[k])])) }; });
    cols = ['Estudio', 'Sesion', 'Valuador', 'Nombre', 'Orden', 'CodigoProducto', 'NombreProducto', 'Rep', 'timestamp', ...claves];
  }
  const diseno = [...priv.filas].sort((a, b) => ordenNatural(a.Sesion, b.Sesion) || ordenNatural(a.Valuador, b.Valuador) || a.Orden - b.Orden)
    .map(f => ({ Sesion: f.Sesion, Valuador: f.Valuador, Nombre: nombres[f.Valuador] || '', Orden: f.Orden, CodigoProducto: f.CodigoProducto, NombreProducto: f.NombreProducto, Rep: f.Rep }));
  const P = priv.parametros || {};
  const vinos = P.vinos || [...new Set(priv.filas.map(f => f.NombreProducto))];
  const hoy = new Date();
  const fecha = d => (d ? new Date(d).toLocaleDateString(loc()) : '—');
  const bloque = (...l) => l.filter(x => x != null && x !== false && x !== '').join('\n');
  const md = [
    `# ${e.nombre}`,
    e.descripcion || '',
    bloque('| | |', '|---|---|',
      `| Técnica | ${nombreTecnica(e.tecnica)} |`,
      `| Estado | ${e.activo ? 'Activo' : 'Cerrado'}${e.carpeta ? ` · archivado en “${e.carpeta}”` : ''} |`,
      `| Creado | ${fecha(e.creado)}${e.dueno ? ` por ${e.dueno}` : ''} |`,
      e.tecnica !== 'formulario' && `| Sesiones | ${e.sesiones.length} |`, e.tecnica !== 'formulario' && `| Panelistas | ${e.panelistas.length}${Object.keys(nombres).length ? ` (${Object.keys(nombres).length} con nombre)` : ''} |`,
      e.tecnica !== 'formulario' && `| Muestras | ${vinos.length}${P.reps > 1 ? ` × ${P.reps} repeticiones` : ''} |`,
      `| Respuestas | ${resp.length} |`, e.cuestionario && `| Cuestionario del consumidor | ${perf.length} ${perf.length === 1 ? 'persona respondió' : 'personas respondieron'} |`,
      `| Respaldo | ${hoy.toLocaleString(loc())} |`),
    vinos.length ? `## Muestras\n\n${vinos.map(v => `- ${v}`).join('\n')}` : '',
    e.formulario ? `## Preguntas\n\n${e.formulario.preguntas.map(q => q.tipo === 'seccion' ? `**${q.titulo || 'Sección'}**` : `- ${q.titulo}${q.obligatoria ? ' *' : ''} (${tipoPregunta(q.tipo).toLowerCase()}${q.opciones ? ': ' + q.opciones.join(' / ') : q.filas ? ': ' + q.filas.join(' / ') : ''})`).join('\n')}` : '',
    e.atributos && e.atributos.length ? `## ${e.tecnica === 'concurso' ? 'Criterios de la ficha' : 'Atributos'}\n\n${e.atributos.map(a => `- ${a}`).join('\n')}` : '',
    P.pares ? `## Pares\n\n${P.pares.map((p, i) => `${i + 1}. ${p.a} vs ${p.b}`).join('\n')}` : '',
    e.cuestionario ? `## Cuestionario del consumidor\n\n${e.cuestionario.preguntas.map(q => `- ${q.texto}${q.opciones.length ? ` (${q.opciones.join(' / ')})` : ''}`).join('\n')}` : '',
    '## Archivos',
    bloque('- `respuestas.csv`: las respuestas (el mismo archivo de la pestaña Resultados; separador coma, para R).',
      '- `diseno.csv`: el orden de servicio (sesión, panelista, orden, código y producto).',
      perf.length && '- `cuestionario.csv`: respuestas al cuestionario del consumidor.',
      '- `respaldo.json`: copia completa del estudio (para restaurar o para otro análisis).',
      e.sorting && e.sorting.imagenes && '- `imagenes/`: las imágenes que agruparon los panelistas, con el nombre de cada producto.'),
    '_Generado por LibreSense · desarrollada por Aníbal Catania._',
  ].filter(Boolean).join('\n\n') + '\n';
  const carpeta = `estudios/${slugCarpeta(e)}`;
  const archivos = {
    [`${carpeta}/README.md`]: md,
    [`${carpeta}/respuestas.csv`]: aCSV(filas, cols, ',', false),
    [`${carpeta}/diseno.csv`]: aCSV(diseno, ['Sesion', 'Valuador', 'Nombre', 'Orden', 'CodigoProducto', 'NombreProducto', 'Rep'], ',', false),
    [`${carpeta}/respaldo.json`]: JSON.stringify({ app: 'LibreSense', fecha: hoy.toISOString(), estudio: e, diseno: priv, respuestas: resp, cuestionario: perf, nombres }, null, 1),
  };
  if (perf.length) archivos[`${carpeta}/cuestionario.csv`] = aCSV(perf.map(p => ({ Valuador: p.Valuador, Nombre: nombres[p.Valuador] || '', ...Object.fromEntries(e.cuestionario.preguntas.map(q => [q.texto, p.valores[q.id] || ''])) })),
    ['Valuador', 'Nombre', ...e.cuestionario.preguntas.map(q => q.texto)], ',', false);
  const resumen = { id: e.id, nombre: e.nombre, carpeta, tecnica: nombreTecnica(e.tecnica), descripcion: e.descripcion || '', creado: e.creado || '', dueno: e.dueno || '', respuestas: resp.length, respaldo: hoy.toISOString() };
  // Sorting con imágenes: se guardan como archivos (GitHub los recibe en base64)
  const ids = e.sorting && e.sorting.imagenes && priv.parametros && priv.parametros.imagenes;
  if (ids) for (const [v, id] of Object.entries(ids)) {
    const data = await datos.leerImagen(e.id, id).catch(() => null); const m = data && data.match(/^data:image\/(\w+)[^,]*;base64,(.*)$/);
    if (m) archivos[`${carpeta}/imagenes/${v.replace(/[\\/:*?"<>|#%]+/g, '_').slice(0, 60)}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`] = { base64: m[2] };
  }
  return { carpeta, archivos, resumen };
}
const readmeGeneral = indice => ['# Respaldos de LibreSense', '', 'Una carpeta por estudio, con su README, las respuestas, el diseño y una copia completa. Este archivo se actualiza solo en cada respaldo.', '',
  '| Estudio | Técnica | Creado | Respuestas | Último respaldo |', '|---|---|---|---|---|',
  ...[...indice].sort((a, b) => String(b.respaldo).localeCompare(String(a.respaldo))).map(x =>
    `| [${x.nombre.replace(/\|/g, '/')}](${encodeURI(x.carpeta)}/) | ${x.tecnica} | ${x.creado ? new Date(x.creado).toLocaleDateString(loc()) : ''} | ${x.respuestas} | ${new Date(x.respaldo).toLocaleString(loc())} |`), ''].join('\n');

function GuardarGithubDialogo({ estudio, cerrar, listo, irAConfig }) {
  const cfg = configGithub();
  const [estado, setEstado] = useState(cfg ? 'listo' : 'sinConfig');
  const [res, setRes] = useState(null);
  const [error, setError] = useState('');
  const subir = async () => {
    setEstado('subiendo'); setError('');
    try {
      const { carpeta, archivos, resumen } = await armarRespaldo(estudio);
      const r = await subirAGithub(cfg, archivos, tx('Respaldo: {0} ({1} respuestas)', estudio.nombre, resumen.respuestas),
        indice => { const nuevo = [...indice.filter(x => x.id !== estudio.id), resumen]; return { archivosExtra: { 'estudios.json': JSON.stringify(nuevo, null, 1), 'README.md': readmeGeneral(nuevo) } }; });
      const enlace = `${r.url}/tree/${r.rama}/${carpeta}`;
      await datos.actualizarEstudio(estudio.id, { github: { url: enlace, fecha: Date.now() } }).catch(() => {});
      setRes({ ...r, enlace, n: resumen.respuestas }); setEstado('hecho'); listo && listo();
    } catch (e) { setError(e.message || String(e)); setEstado('listo'); }
  };
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={cerrar}>
      <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md" onClick={e => e.stopPropagation()} role="dialog" aria-label={tx('Guardar en GitHub')}>
        <h3 className="text-lg font-bold text-gray-800 mb-2">{tx('📦 Guardar en GitHub:')} {estudio.nombre}</h3>
        {estado === 'sinConfig' && <>
          <p className="text-sm text-gray-700">{tx('Primero hay que conectar LibreSense con tu repositorio de respaldos (se hace una sola vez en cada computadora).')}</p>
          <div className="flex justify-end gap-2 mt-4"><button onClick={cerrar} className={btn + ' bg-gray-100'}>{tx('Cancelar')}</button>
            <button onClick={irAConfig} className={btn + ' bg-purple-600 text-white'}>{tx('Configurar GitHub')}</button></div>
        </>}
        {(estado === 'listo' || estado === 'subiendo') && <>
          <p className="text-sm text-gray-700">{tx('Se guarda en')} <b>{cfg.repo}</b>{tx(', en la carpeta')} <code className="text-xs bg-gray-100 px-1 rounded">estudios/{slugCarpeta(estudio)}</code>{tx(': un README con la descripción,')}
            {tx('la técnica y los datos del estudio, las respuestas y el diseño en CSV, y una copia completa. Si ya estaba guardado, se actualiza (GitHub conserva las versiones anteriores).')}</p>
          {estudio.github && <p className="text-xs text-gray-500 mt-2">{tx('Último respaldo:')} {new Date(estudio.github.fecha).toLocaleString(loc())}.</p>}
          {error && <p className="text-sm text-red-600 mt-3">{error}</p>}
          <div className="flex justify-end gap-2 mt-4"><button onClick={cerrar} className={btn + ' bg-gray-100'}>{tx('Cancelar')}</button>
            <button onClick={subir} disabled={estado === 'subiendo'} className={btn + ' bg-gray-900 hover:bg-black text-white'}>{estado === 'subiendo' ? tx('Guardando…') : tx('Guardar en GitHub')}</button></div>
        </>}
        {estado === 'hecho' && res && <>
          <p className="text-sm text-gray-700">{tx('Listo: se guardaron el estudio y sus {0} respuestas', res.n)}{res.privado ? tx(' en el repositorio privado') : ''}.</p>
          {!res.privado && <p className="text-sm text-amber-700 mt-2">{tx('⚠️ El repositorio es')} <b>{tx('público')}</b>{tx(': cualquiera puede ver estos datos. Conviene hacerlo privado en GitHub (Settings → Change visibility).')}</p>}
          <a href={res.enlace} target="_blank" rel="noopener" className="inline-block mt-3 text-purple-700 hover:underline text-sm" data-enlace-github>{tx('Ver la carpeta en GitHub ↗')}</a>
          <div className="flex justify-end mt-4"><button onClick={cerrar} className={btn + ' bg-gray-100'}>{tx('Cerrar')}</button></div>
        </>}
      </div>
    </div>
  );
}

// botón de respaldo dentro del estudio (pestaña Resultados y Configuración), con la fecha del último respaldo
function BarraGithub({ est, recargar, simple = false }) {
  if (__DEMO__) return null;   // la demo no usa el token de GitHub (está en el mismo sitio que la LibreSense real)
  const [abierto, setAbierto] = useState(false);
  const g = est.github;
  return (
    <div className={simple ? '' : 'mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2 no-print'} data-barra-github>
      <span className={simple ? 'flex flex-wrap items-center gap-3' : 'contents'}>
        <button onClick={() => setAbierto(true)} className={btn + ' bg-gray-900 hover:bg-black text-white py-1.5 text-sm'}>{tx('📦 Guardar en GitHub')}</button>
        <span className="text-sm text-gray-600">{g ? <>{tx('Último respaldo:')} {new Date(g.fecha).toLocaleString(loc(), { dateStyle: 'short', timeStyle: 'short' })} ·{' '}
          <a href={g.url} target="_blank" rel="noopener" className="text-purple-700 hover:underline">{tx('ver en GitHub ↗')}</a></> : tx('Todavía no se guardó en GitHub.')}</span>
      </span>
      {abierto && <GuardarGithubDialogo estudio={est} cerrar={() => setAbierto(false)} listo={() => recargar && recargar()} irAConfig={() => { setAbierto(false); location.hash = '#admin/uso'; }} />}
    </div>
  );
}

function ConfigGithub() {
  const cfg0 = configGithub();
  const [repo, setRepo] = useState((cfg0 && cfg0.repo) || 'libresense-respaldos');
  const [token, setToken] = useState('');
  const [info, setInfo] = useState(cfg0 && cfg0.usuario ? cfg0 : null);
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const probar = async () => {
    setOcupado(true); setMsg(null);
    const tk = token.trim() || (cfg0 && cfg0.token);
    try { const r = await probarGithub({ token: tk, repo: repo.trim() }); const c = { token: tk, repo: r.repo, usuario: r.usuario, url: r.url, privado: r.privado };
      guardarConfigGithub(c); setInfo(c); setToken('');
      setMsg({ t: r.privado ? 'ok' : 'error', m: r.privado ? tx('Conectado con {0}/{1} (privado). Ya podés usar “Guardar en GitHub” en el menú ⋮ de cada estudio.', r.usuario, r.repo) : tx('Conectado, pero {0}/{1} es PÚBLICO: hacelo privado en GitHub antes de guardar datos.', r.usuario, r.repo) }); }
    catch (e) { setMsg({ t: 'error', m: e.message }); }
    finally { setOcupado(false); }
  };
  return (
    <section className="mt-10 pt-6 border-t max-w-4xl" data-config-github>
      <h2 className="text-xl font-bold text-gray-800 mb-1">{tx('Respaldo en GitHub')}</h2>
      <p className="text-sm text-gray-600 mb-3">{tx('Guarda los estudios importantes en un repositorio privado tuyo, con una carpeta por estudio. Se usa desde el menú ⋮ de cada estudio →')} <b>{tx('Guardar en GitHub')}</b>.</p>
      {info && <p className="text-sm mb-3">{tx('Conectado con')} <a href={info.url} target="_blank" rel="noopener" className="text-purple-700 hover:underline font-semibold">{info.usuario}/{info.repo}</a>
        {info.privado ? tx(' · privado') : <b className="text-amber-700"> {tx('· público')}</b>}{tx(' · el token está guardado solo en este navegador.')}</p>}
      <ol className="text-sm text-gray-700 list-decimal ml-5 space-y-1 mb-3">
        <li>{tx('Creá un repositorio')} <b>{tx('privado')}</b> {tx('llamado')} <code>libresense-respaldos</code> {tx('en')} <a href="https://github.com/new" target="_blank" rel="noopener" className="text-purple-700 hover:underline">{tx('github.com/new')}</a>.</li>
        <li>{tx('Creá un token en')} <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener" className="text-purple-700 hover:underline">{tx('GitHub → tokens fine-grained')}</a>{tx(': en')} <i>{tx('Repository access')}</i> {tx('elegí')} <i>{tx('Only select repositories')}</i> {tx('→ ese repositorio, y en')} <i>{tx('Permissions → Contents')}</i> {tx('elegí')} <i>{tx('Read and write')}</i>.</li>
        <li>{tx('Pegá el token acá y tocá')} <b>{tx('Probar y guardar')}</b>.</li>
      </ol>
      <div className="grid sm:grid-cols-[1fr_2fr_auto] gap-2 items-end">
        <label className="text-sm">{tx('Repositorio')}<input className={inp} value={repo} onChange={e => setRepo(e.target.value)} /></label>
        <label className="text-sm">{tx('Token')} {info && <span className="text-gray-400">{tx('(dejalo vacío para usar el guardado)')}</span>}
          <input className={inp + ' font-mono'} type="password" autoComplete="off" value={token} onChange={e => setToken(e.target.value)} placeholder={tx('github_pat_…')} /></label>
        <button onClick={probar} disabled={ocupado || !repo.trim() || (!token.trim() && !info)} className={btn + ' bg-gray-900 hover:bg-black text-white'}>{ocupado ? tx('Probando…') : tx('Probar y guardar')}</button>
      </div>
      {info && <button onClick={() => { guardarConfigGithub(null); setInfo(null); setMsg({ t: 'ok', m: tx('Se borró el token de este navegador.') }); }} className="text-sm text-red-600 hover:underline mt-2">{tx('Olvidar el token en este navegador')}</button>}
      <Mensaje msg={msg}/>
    </section>
  );
}

// ---- descargar los datos de todos los estudios (los que este administrador puede ver) en un ZIP
const textoValor = v => (v == null ? '' : Array.isArray(v) ? v.map(textoValor).join(' | ') : typeof v === 'object' ? JSON.stringify(v) : v);
const nombreArchivo = t => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w\-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'estudio';
function DescargarTodo({ lista }) {
  const [estado, setEstado] = useState('');
  const [error, setError] = useState('');
  const bajar = async () => {
    setError('');
    try {
      const { zipSync, strToU8 } = await import('fflate');
      const archivos = {}, indice = [], todas = [], respaldo = [], cuestionarios = [];
      const colsTodas = ['EstudioId', 'Estudio', 'Tecnica', 'Sesion', 'Valuador', 'Nombre', 'Orden', 'CodigoProducto', 'NombreProducto', 'Rep', 'Variable', 'Valor', 'timestamp'];
      const usados = new Set();
      for (let i = 0; i < lista.length; i++) {
        const e = lista[i];
        setEstado(tx('Leyendo {0} de {1}: {2}…', i + 1, lista.length, e.nombre));
        const [priv, resp, nombres] = await Promise.all([datos.disenoPrivado(e.id), datos.respuestasEstudio(e.id), datos.nombresPanelistas(e.id).catch(() => ({}))]);
        // archivo por estudio: el mismo CSV que la pestaña Resultados (QDA, RATA, CATA, concurso);
        // para Flash, Napping y Sorting, una fila por respuesta con una columna por dato
        let filas, cols;
        if (e.tecnica === 'formulario') ({ filas, cols } = filasFormulario(e, resp));
        else if (e.tecnica === 'ranking') { filas = filasRanking(e, priv, resp, nombres); cols = COLS_RANKING(e); } else if (e.tecnica === 'ti') { filas = filasTI(e, priv, resp, nombres); cols = COLS_TI(e); } else if (esTemporal(e.tecnica)) { filas = filasTemporal(e, priv, resp, nombres); cols = COLS_TEMPORAL(e); } else if (esDiferencia(e.tecnica)) { filas = filasDiferencia(e, priv, resp, nombres); cols = COLS_DIF; }
        else if (e.tecnica === 'triangular') { filas = filasTriangular(e, priv, resp, nombres); cols = COLS_TRIANGULAR; }
        else if (['descriptiva', 'rata', 'cata', 'concurso'].includes(e.tecnica)) { filas = filasResultados(e, priv, resp, nombres); cols = columnasResultados(e); }
        else {
          const prod = {}; priv.filas.forEach(f => { prod[`${f.Sesion}|${f.Valuador}|${f.Orden}`] = f; });
          const claves = [...new Set(resp.flatMap(r => Object.keys(r.valores || {})))].sort();
          filas = resp.map(r => { const f = prod[`${r.Sesion}|${r.Valuador}|${r.Orden}`] || {};
            return { Estudio: e.nombre, Sesion: r.Sesion, Valuador: r.Valuador, Nombre: nombres[r.Valuador] || '', Orden: r.Orden, CodigoProducto: r.CodigoProducto,
              NombreProducto: f.NombreProducto || '', Rep: f.Rep || '', timestamp: r.ts, ...Object.fromEntries(claves.map(k => [k, textoValor((r.valores || {})[k])])) }; });
          cols = ['Estudio', 'Sesion', 'Valuador', 'Nombre', 'Orden', 'CodigoProducto', 'NombreProducto', 'Rep', 'timestamp', ...claves];
        }
        let nom = nombreArchivo(e.nombre); while (usados.has(nom)) nom += '_' + e.id.slice(0, 4); usados.add(nom);
        archivos[`por_estudio/${nom}.csv`] = strToU8(aCSV(filas, cols, ',', false));
        // todas las respuestas juntas, en formato largo (una fila por dato)
        const prod = {}; priv.filas.forEach(f => { prod[`${f.Sesion}|${f.Valuador}|${f.Orden}`] = f; });
        const porCodigo = {}; priv.filas.forEach(f => { porCodigo[f.CodigoProducto] = f; });
        const nomVar = e.tecnica === 'formulario' ? Object.fromEntries(columnasFormulario(e).map(m => [m.clave, m.col])) : {};
        resp.forEach(r => { const f = (e.tecnica === 'triangular' ? porCodigo[r.CodigoProducto] : prod[`${r.Sesion}|${r.Valuador}|${r.Orden}`]) || {};
          (e.tecnica === 'ti' && r.valores && r.valores.ti ? Object.entries(r.valores.ti).flatMap(([a, g]) => { const p = parametros(g); return ['Imax', 'Timax', 'Ttot', 'Area'].map(k => [`${a}: ${k}`, p[k] == null ? '' : r2(p[k])]); })
           : esTemporal(e.tecnica) && r.valores && Array.isArray(r.valores.t) ? intervalos(r.valores, e.tecnica).map(iv => [iv.a, `${r2(iv.ini)}-${r2(iv.fin)} s`]) : Object.entries(r.valores || {})).forEach(([k, v]) => todas.push({ EstudioId: e.id, Estudio: e.nombre, Tecnica: e.tecnica, Sesion: r.Sesion, Valuador: r.Valuador,
            Nombre: nombres[r.Valuador] || '', Orden: r.Orden, CodigoProducto: r.CodigoProducto, NombreProducto: f.NombreProducto || (r.CodigoProducto === 'IDEAL' ? 'IDEAL' : ''),
            Rep: f.Rep || '', Variable: nomVar[k] || k, Valor: textoValor(v), timestamp: r.ts })); });
        indice.push({ Id: e.id, Estudio: e.nombre, Archivo: `por_estudio/${nom}.csv`, Tecnica: nombreTecnica(e.tecnica), Descripcion: e.descripcion || '', Activo: e.activo ? 'sí' : 'no',
          Carpeta: e.carpeta || '', Creador: e.dueno || '', Creado: e.creado || '', Sesiones: e.sesiones.length, Panelistas: e.panelistas.length,
          Muestras: priv.filas.length, Respuestas: resp.length });
        let perf = [];
        if (e.cuestionario) {
          perf = await datos.perfilesEstudio(e.id).catch(() => []);
          perf.forEach(p => e.cuestionario.preguntas.forEach(q => cuestionarios.push({ EstudioId: e.id, Estudio: e.nombre, Valuador: p.Valuador, Nombre: nombres[p.Valuador] || '',
            Pregunta: q.texto, Respuesta: p.valores[q.id] || '', timestamp: p.ts })));
        }
        respaldo.push({ id: e.id, estudio: e, diseno: priv, respuestas: resp, cuestionario: perf, nombres });
      }
      setEstado(tx('Armando el archivo…'));
      const hoy = new Date().toISOString().slice(0, 10);
      archivos['estudios.csv'] = strToU8(aCSV(indice, ['Id', 'Estudio', 'Archivo', 'Tecnica', 'Descripcion', 'Activo', 'Carpeta', 'Creador', 'Creado', 'Sesiones', 'Panelistas', 'Muestras', 'Respuestas'], ',', false));
      archivos['todas_las_respuestas.csv'] = strToU8(aCSV(todas, colsTodas, ',', false));
      if (cuestionarios.length) archivos['cuestionarios_consumidor.csv'] = strToU8(aCSV(cuestionarios, ['EstudioId', 'Estudio', 'Valuador', 'Nombre', 'Pregunta', 'Respuesta', 'timestamp'], ',', false));
      archivos['respaldo_completo.json'] = strToU8(JSON.stringify({ app: 'LibreSense', fecha: new Date().toISOString(), estudios: respaldo }, null, 1));
      archivos['LEEME.txt'] = strToU8([
        tx('LibreSense · datos de {0} estudios · descargado el {1}', lista.length, hoy), '',
        tx('estudios.csv               Lista de estudios: técnica, creador, fechas, cantidad de respuestas y nombre de su archivo.'),
        tx('por_estudio/*.csv          Un archivo por estudio. Para QDA, RATA, CATA y concursos es el mismo CSV de la pestaña Resultados;'),
        tx('                           para Perfil Flash, Napping y Sorting, una fila por respuesta con una columna por dato'),
        tx('                           (los formatos específicos de esas técnicas siguen en la pestaña Resultados de cada estudio).'),
        tx('todas_las_respuestas.csv   Todas las respuestas de todos los estudios juntas, en formato largo: una fila por dato (Variable, Valor).'),
        tx('cuestionarios_consumidor.csv  Respuestas al cuestionario del consumidor (edad, género…), si algún estudio lo tenía: una fila por pregunta.'),
        tx('respaldo_completo.json     Copia completa (estudio, diseño con los productos, respuestas), para guardar como respaldo.'), '',
        tx('Los CSV usan coma como separador y punto decimal (para R). En R:  read.csv("todas_las_respuestas.csv", fileEncoding = "UTF-8-BOM")'),
        tx('Para Excel en español: Datos > Desde texto/CSV, origen UTF-8, delimitador coma.'),
      ].join('\r\n'));
      const zip = zipSync(archivos, { level: 6 });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([zip], { type: 'application/zip' }));
      a.download = `LibreSense_datos_${hoy}.zip`; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      setEstado(tx('Listo: {0} estudios en LibreSense_datos_{1}.zip', lista.length, hoy));
      setTimeout(() => setEstado(''), 8000);
    } catch (e) { setError(textoError(e)); setEstado(''); }
  };
  const trabajando = estado && !estado.startsWith('Listo');
  return (
    <span className="flex flex-col items-end">
      <button onClick={bajar} disabled={trabajando || !lista.length} data-descargar-todo title={tx('Un ZIP con un CSV por estudio, todas las respuestas juntas y un respaldo completo')}
        className={btn + ' bg-white border-2 border-emerald-600 text-emerald-700 hover:bg-emerald-50'}>{trabajando ? tx('Preparando…') : tx('⬇ Descargar todos los datos')}</button>
      {(estado || error) && <span className={`text-xs mt-1 ${error ? 'text-red-600' : 'text-gray-500'}`} data-estado-descarga>{error ? tx('No se pudo: ') + error : estado}</span>}
    </span>
  );
}

function Resultados({ eid, est, priv }) {
  const [filas, setFilas] = useState(null);
  const [msg, setMsg] = useState(null);
  const cargar = async () => {
    setMsg(null);
    try { const [resp, nombres] = await Promise.all([datos.respuestasEstudio(eid), est.ordenFijo || est.conNombre || est.tecnica === 'concurso' ? datos.nombresPanelistas(eid) : {}]); setFilas(filasResultados(est, priv, resp, nombres)); }
    catch (e) { setMsg({ t: 'error', m: textoError(e) }); }
  };
  useEffect(() => { cargar(); }, [eid]);
  const cols = columnasResultados(est);
  const base = est.nombre.replace(/[^\w\-]+/g, '_');
  const esperadas = priv.filas.length;
  const conGusto = est.tecnica === 'cata' && !(est.cata && est.cata.gusto === false);
  const nIdeal = filas ? filas.filter(f => f.CodigoProducto === 'IDEAL').length : 0;
  return (
    <div>
      <Mensaje msg={msg}/>
      {!filas ? <p className="text-gray-500">{tx('Cargando…')}</p> : (
        <div>
          <p className="text-gray-700 mb-4"><b>{filas.length - nIdeal}</b> {tx('respuestas de')} <b>{esperadas}</b> {tx('esperadas')}{nIdeal ? <> · <b>{nIdeal}</b> {tx('productos ideales')}</> : ''}.</p>
          <div className="flex flex-wrap gap-3 mb-5">
            <button onClick={() => descargar(`${base}_respuestas.csv`, aCSV(filas, cols, ',', false))} disabled={!filas.length}
              className={btn + ' bg-emerald-600 hover:bg-emerald-700 text-white'}>{tx('Descargar CSV (para R)')}</button>
            <button onClick={() => descargar(`${base}_respuestas_excel.csv`, aCSV(filas, cols, ';', true))} disabled={!filas.length}
              className={btn + ' bg-emerald-100 hover:bg-emerald-200 text-emerald-800'}>{tx('Descargar CSV (para Excel en español)')}</button>
            <button onClick={cargar} className={btn + ' bg-gray-100 hover:bg-gray-200'}>{tx('Actualizar')}</button>
            {est.tecnica === 'rata' && <BotonShiny eid={eid} tecnica="rata" setMsg={setMsg}/>}
          </div>
          <p className="text-xs text-gray-500 mb-2">{tx('“Para R”: separador coma y punto decimal (read.csv). “Para Excel”: separador punto y coma y coma decimal.')}
            {est.tecnica === 'rata' && <> {tx('En RATA cada descriptor vale 0 si no fue marcado y 1–')}{est.escala || 3} {tx('según la intensidad elegida.')}</>}
            {est.tecnica === 'cata' && <> {tx('En CATA cada término vale 1 si fue marcado y 0 si no')}{conGusto ? <>; {GUSTO} {tx('va de 1 (me disgusta muchísimo) a 9 (me gusta muchísimo)')}</> : ''}.
              {est.cata && est.cata.ideal && <> {tx('Las filas con NombreProducto = IDEAL son el producto ideal de cada consumidor (Orden 100).')}</>}</>}</p>
          {filas.length > 0 && (
            <div className="overflow-auto max-h-[50vh] border rounded-lg">
              <table className="text-xs">
                <thead className="bg-gray-100 sticky top-0"><tr>{cols.map(c => <th key={c} className="p-2 text-left whitespace-nowrap">{c}</th>)}</tr></thead>
                <tbody>{filas.slice(0, 200).map((f, i) => <tr key={i} className="border-t">{cols.map(c => <td key={c} className="p-2 whitespace-nowrap">{String(f[c])}</td>)}</tr>)}</tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---- Perfil Flash: armado de datos, análisis (AFM) y resultados
function datosFlash(est, priv, respuestas, sesion) {
  const info = {}; priv.filas.forEach(d => { info[`${d.Valuador}_${d.Sesion}_${d.Orden}`] = d; });
  const largo = [], pans = {}, prods = new Set();
  for (const r of respuestas) {
    if (sesion && r.Sesion !== sesion) continue;
    const d = info[`${r.Valuador}_${r.Sesion}_${r.Orden}`] || {};
    const prod = d.NombreProducto || r.CodigoProducto; prods.add(prod);
    const P = (pans[r.Valuador] = pans[r.Valuador] || { attrs: new Set(), def: {}, x: {} });
    Object.entries(r.valores || {}).forEach(([a, v]) => {
      P.attrs.add(a);
      ((P.x[a] = P.x[a] || {})[prod] = P.x[a][prod] || []).push(Number(v));
      largo.push({ Estudio: est.nombre, Sesion: r.Sesion, Valuador: r.Valuador, Orden: r.Orden, NombreProducto: prod, Rep: d.Rep || '',
        CodigoProducto: r.CodigoProducto, Atributo: a, Rango: Number(v), Definicion: (r.def && r.def[a]) || '', timestamp: r.ts || '' });
    });
    Object.assign(P.def, r.def || {});
  }
  const productos = [...prods].sort(ordenNatural);
  const vs = Object.keys(pans).sort(ordenNatural);
  const media = arr => arr && arr.length ? arr.reduce((s, y) => s + y, 0) / arr.length : null;
  const grupos = vs.map(v => {
    const attrs = [...pans[v].attrs].sort((a, b) => a.localeCompare(b, 'es'));
    return { v, def: pans[v].def, cols: attrs.map(a => ({ a, col: `${v}_${a}`, x: productos.map(p => media(pans[v].x[a][p])) })) };
  });
  largo.sort((a, b) => ordenNatural(a.Sesion, b.Sesion) || ordenNatural(a.Valuador, b.Valuador) || a.Atributo.localeCompare(b.Atributo, 'es') || a.Orden - b.Orden);
  return { largo, productos, grupos };
}

// Abre el análisis completo en Shiny (R) y le pasa la sesión del administrador por postMessage,
// solo al sitio configurado y solo a la ventana que se abrió desde acá. El token se renueva cada 45 min.
let temporizadorShiny = null;
function abrirShiny(eid, tecnica, setMsg) {
  const url = datos.configShiny(tecnica); if (!url) return;
  const origen = new URL(url).origin;
  // la app de R se abre en el idioma de LibreSense
  const w = window.open(url + (url.includes('?') ? '&' : '?') + 'e=' + encodeURIComponent(eid) + (getIdioma() === 'en' ? '&lang=en' : ''), 'pf_shiny_' + eid);
  if (!w) { setMsg && setMsg({ t: 'error', m: tx('El navegador bloqueó la ventana nueva: permití ventanas emergentes para este sitio.') }); return; }
  const enviar = async (destino, forzar) => {
    const token = await datos.tokenAdmin(forzar);
    if (token) destino.postMessage({ tipo: 'pf-token', token, proyecto: datos.proyectoId(), eid }, origen);
  };
  const oyente = ev => {
    if (ev.origin !== origen || !ev.data || ev.data.tipo !== 'pf-shiny-listo') return;
    let mia = ev.source === w; try { mia = mia || ev.source.top === w; } catch {}
    if (!mia) return;
    const fuente = ev.source;
    enviar(fuente, false);
    clearInterval(temporizadorShiny);
    temporizadorShiny = setInterval(() => {
      if (w.closed) { clearInterval(temporizadorShiny); window.removeEventListener('message', oyente); return; }
      enviar(fuente, true);
    }, 45 * 60 * 1000);
  };
  window.addEventListener('message', oyente);
}
const BotonShiny = ({ eid, tecnica = 'flash', setMsg }) => datos.configShiny(tecnica) && (!datos.misPermisos || datos.misPermisos().shiny)
  ? <button onClick={() => abrirShiny(eid, tecnica, setMsg)} className={btn + ' bg-indigo-600 hover:bg-indigo-700 text-white'}>{tx('Análisis completo en R (Shiny) ↗')}</button>
  : null;

function AnalisisFlash({ eid, est, priv }) {
  const [resp, setResp] = useState(null);
  const [msg, setMsg] = useState(null);
  const [sesion, setSesion] = useState('');
  const [mostrar, setMostrar] = useState('buenos');
  const [inv1, setInv1] = useState(false), [inv2, setInv2] = useState(false);
  const svgRef = React.useRef(null);
  useEffect(() => datos.observarRespuestas(eid, setResp, e => setMsg({ t: 'error', m: textoError(e) })), [eid]);
  const res = useMemo(() => {
    if (!resp) return null;
    const d = datosFlash(est, priv, resp, sesion);
    const bloques = d.grupos.map(g => ({ nombre: g.v, cols: g.cols.filter(c => c.x.every(v => v != null)).map(c => ({ a: `${g.v}: ${c.a}`, x: c.x })) }));
    const r = afm(d.productos, bloques);
    const terminos = {};
    d.grupos.forEach(g => g.cols.forEach(c => { const k = c.a.toLowerCase(); (terminos[k] = terminos[k] || new Set()).add(g.v); }));
    return { ...d, afm: r, terminos: Object.entries(terminos).map(([t, set]) => [t, set.size]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es')) };
  }, [resp, sesion]);
  if (!res) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando respuestas…')}</p></div>;
  const vis = res.afm ? { ...res.afm, vars: mostrar === 'ninguno' ? [] : mostrar === 'todos' ? res.afm.vars : res.afm.vars.filter(v => v.x * v.x + v.y * v.y >= 0.5) } : null;
  const bajarSVG = () => {
    const t = new XMLSerializer().serializeToString(svgRef.current);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'image/svg+xml' }));
    a.download = est.nombre.replace(/[^\w\-]+/g, '_') + '_AFM.svg'; a.click();
  };
  return (
    <div>
      <Mensaje msg={msg}/>
      <div className="flex flex-wrap items-center gap-3 mb-4 text-sm">
        <span className="text-gray-700"><b>{res.grupos.length}</b> {tx('panelistas con datos ·')} <b>{res.productos.length}</b> {tx('productos ·')} <b>{res.grupos.reduce((s, g) => s + g.cols.length, 0)}</b> {tx('descriptores en total')}</span>
        <span className="text-xs text-emerald-600">{tx('● en vivo')}</span>
        <span className="ml-auto"><BotonShiny eid={eid} setMsg={setMsg}/></span>
        {est.sesiones.length > 1 && (
          <select value={sesion} onChange={e => setSesion(e.target.value)} className="border-2 border-gray-200 rounded-lg px-2 py-1">
            <option value="">{tx('Todas las sesiones (rango medio)')}</option>
            {est.sesiones.map(s => <option key={s.Sesion} value={s.Sesion}>{tx('Sesión')} {s.Sesion}</option>)}
          </select>)}
        <select value={mostrar} onChange={e => setMostrar(e.target.value)} className="border-2 border-gray-200 rounded-lg px-2 py-1">
          <option value="buenos">{tx('Descriptores bien representados (r² ≥ 0,5)')}</option>
          <option value="todos">{tx('Todos los descriptores')}</option>
          <option value="ninguno">{tx('Solo los productos')}</option>
        </select>
      </div>
      <div className="grid xl:grid-cols-2 gap-6">
        <div>
          <h3 className="font-bold text-gray-800 mb-2">{tx('Mapa de consenso (Análisis Factorial Múltiple)')}</h3>
          {vis
            ? <>
                <Biplot pca={vis} inv1={inv1} inv2={inv2} svgRef={svgRef}/>
                <div className="flex flex-wrap gap-4 items-center text-xs text-gray-600 mt-2">
                  <label className="flex items-center gap-1"><input type="checkbox" checked={inv1} onChange={e => setInv1(e.target.checked)}/> Invertir Dim 1</label>
                  <label className="flex items-center gap-1"><input type="checkbox" checked={inv2} onChange={e => setInv2(e.target.checked)}/> Invertir Dim 2</label>
                  <button onClick={bajarSVG} className="underline text-purple-700">{tx('Descargar gráfico (SVG)')}</button>
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  {tx('Cada panelista es un grupo con sus propios descriptores (rangos, empates promediados). Igual que')} <code>FactoMineR::MFA(..., type = rep("s", {res.afm.grupos.length}))</code>;
                  {tx('según Delarue, GPA y MFA dan resultados muy parecidos (para GPA, descargá la matriz en Resultados).')}
                </p>
                <p className="text-xs text-amber-700 bg-amber-50 rounded p-2 mt-2">
                  {tx('El resultado principal es la')} <b>{tx('posición de los productos')}</b>{tx('. Interpretá las flechas con cuidado: dos panelistas pueden usar la misma palabra')}
                  {tx('para cosas distintas, o palabras distintas para lo mismo.')}
                </p>
                {res.productos.some(p => / \(dup\)$/.test(p)) && (
                  <p className="text-xs text-indigo-800 bg-indigo-50 rounded p-2 mt-2">
                    <b>{tx('Duplicados:')}</b> {tx('si cada “(dup)” queda cerca de su producto, el panel fue repetible. Si queda lejos, puede ser falta de repetibilidad')}
                    {tx('o que los vinos del set son muy parecidos entre sí (el perfil flash es comparativo).')}
                  </p>)}
              </>
            : <p className="text-gray-500 border-2 border-dashed rounded-xl p-8 text-center">{tx('Se necesitan al menos 3 productos y algún panelista que haya terminado la sesión.')}</p>}
        </div>
        <div className="space-y-6">
          <div>
            <h3 className="font-bold text-gray-800 mb-2">{tx('Términos más usados')}</h3>
            {!res.terminos.length ? <p className="text-gray-500 text-sm">{tx('Todavía no hay datos.')}</p>
              : <div className="flex flex-wrap gap-1">{res.terminos.slice(0, 60).map(([t, k]) => (
                  <span key={t} className="text-sm rounded-full px-3 py-1 bg-amber-100 text-amber-900" style={{ fontSize: `${Math.min(1.25, 0.8 + 0.1 * k)}rem` }}>{t} <b>{k}</b></span>))}</div>}
            <p className="text-xs text-gray-500 mt-1">{tx('El número es cuántos panelistas usaron ese término.')}</p>
          </div>
          <div>
            <h3 className="font-bold text-gray-800 mb-2">{tx('Descriptores de cada panelista y acuerdo con el consenso')}</h3>
            <div className="overflow-auto max-h-[420px] border rounded-lg">
              <table className="text-sm w-full">
                <thead className="bg-gray-100 sticky top-0 text-xs"><tr><th className="p-2 text-left">{tx('Panelista')}</th><th className="p-2 text-left">{tx('RV')}</th><th className="p-2 text-left">{tx('Descriptores')}</th></tr></thead>
                <tbody>{res.grupos.map(g => {
                  const rv = res.afm && (res.afm.grupos.find(x => x.nombre === g.v) || {}).rv;
                  return (
                  <tr key={g.v} className="border-t align-top">
                    <td className="p-2 font-bold whitespace-nowrap">{g.v}</td>
                    <td className="p-2 whitespace-nowrap">{rv == null ? '—' : (
                      <div className="flex items-center gap-1" title={tx('Coeficiente RV con la configuración de consenso (0 a 1)')}>
                        <div className="w-14 h-2 bg-gray-200 rounded"><div className={`h-2 rounded ${rv >= 0.7 ? 'bg-emerald-500' : rv >= 0.5 ? 'bg-amber-400' : 'bg-red-400'}`} style={{ width: `${Math.max(0, rv) * 100}%` }}/></div>
                        <span className="text-xs">{fmt(rv)}</span>
                      </div>)}</td>
                    <td className="p-2">{g.cols.map(c => (
                      <span key={c.a} title={g.def[c.a] || ''} className={`inline-block rounded px-2 py-0.5 mr-1 mb-1 ${g.def[c.a] ? 'bg-indigo-100 text-indigo-900 underline decoration-dotted' : 'bg-gray-100'}`}>{c.a}</span>))}</td>
                  </tr>); })}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-gray-500 mt-1">{tx('RV: parecido entre el mapa de cada panelista y el de consenso (1 = igual). Un valor bajo marca a alguien')}
              {tx('que vio las diferencias de otra manera (no necesariamente “mal”: en perfil flash las percepciones pueden diferir).')}
              {tx('Pasá el mouse sobre los subrayados para ver cómo evalúa cada descriptor.')}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function ResultadosFlash({ eid, est, priv }) {
  const [resp, setResp] = useState(null);
  const [msg, setMsg] = useState(null);
  const cargar = async () => { setMsg(null); try { setResp(await datos.respuestasEstudio(eid)); } catch (e) { setMsg({ t: 'error', m: textoError(e) }); } };
  useEffect(() => { cargar(); }, [eid]);
  if (!resp) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando…')}</p></div>;
  const d = datosFlash(est, priv, resp, '');
  const base = est.nombre.replace(/[^\w\-]+/g, '_');
  const colsL = ['Estudio', 'Sesion', 'Valuador', 'Orden', 'NombreProducto', 'Rep', 'CodigoProducto', 'Atributo', 'Rango', 'Definicion', 'timestamp'];
  const grupos = d.grupos.filter(g => g.cols.length);
  const colsM = ['Producto', ...grupos.flatMap(g => g.cols.map(c => c.col))];
  const matriz = d.productos.map((p, i) => { const o = { Producto: p }; grupos.forEach(g => g.cols.forEach(c => { o[c.col] = c.x[i] ?? ''; })); return o; });
  const tam = grupos.map(g => g.cols.length);
  // control del cap. 7: la suma de rangos de cada descriptor debe ser p(p+1)/2 por sesión
  const porSes = {}; resp.forEach(r => { Object.entries(r.valores || {}).forEach(([a, v]) => { const k = `${r.Valuador}|${r.Sesion}|${a}`; (porSes[k] = porSes[k] || []).push(Number(v)); }); });
  const malSuma = Object.entries(porSes).filter(([, vs]) => Math.abs(vs.reduce((s, x) => s + x, 0) - vs.length * (vs.length + 1) / 2) > 1e-6).map(([k]) => k.replace(/\|/g, ' · '));
  const codigoR = `library(FactoMineR)
d <- read.csv("${base}_matriz.csv", row.names = 1, check.names = FALSE)
grupos <- c(${tam.join(', ')})
nombres <- c(${grupos.map(g => `"${g.v}"`).join(', ')})
afm <- MFA(d, group = grupos, type = rep("s", length(grupos)), name.group = nombres)
gpa <- GPA(d, group = grupos, name.group = nombres)
afm$group$RV     # acuerdo de cada panelista con el consenso
gpa$consensus    # configuración de consenso (GPA)`;
  return (
    <div>
      <Mensaje msg={msg}/>
      <p className="text-gray-700 mb-4"><b>{new Set(resp.map(r => `${r.Valuador}_${r.Sesion}`)).size}</b> {tx('sesiones de panelista enviadas de')} <b>{est.panelistas.length * est.sesiones.length}</b> · {d.largo.length} {tx('rangos.')}</p>
      {d.largo.length > 0 && (malSuma.length
        ? <p className="text-sm bg-red-50 text-red-700 p-3 rounded-lg mb-3">{tx('Revisar: la suma de rangos no da p(p+1)/2 en')} {malSuma.join(', ')}.</p>
        : <p className="text-sm text-emerald-700 mb-3">{tx('✓ Control: en todos los descriptores la suma de rangos es p(p+1)/2.')}</p>)}
      <div className="flex flex-wrap gap-3 mb-3">
        <button onClick={() => descargar(`${base}_matriz.csv`, aCSV(matriz, colsM, ',', false))} disabled={!grupos.length}
          className={btn + ' bg-emerald-600 hover:bg-emerald-700 text-white'}>{tx('Matriz para MFA / GPA (R)')}</button>
        <button onClick={() => descargar(`${base}_matriz_excel.csv`, aCSV(matriz, colsM, ';', true))} disabled={!grupos.length}
          className={btn + ' bg-emerald-100 hover:bg-emerald-200 text-emerald-800'}>{tx('Matriz (Excel)')}</button>
        <button onClick={() => descargar(`${base}_rangos_largo.csv`, aCSV(d.largo, colsL, ',', false))} disabled={!d.largo.length}
          className={btn + ' bg-emerald-600 hover:bg-emerald-700 text-white'}>{tx('Formato largo (R)')}</button>
        <button onClick={() => descargar(`${base}_rangos_largo_excel.csv`, aCSV(d.largo, colsL, ';', true))} disabled={!d.largo.length}
          className={btn + ' bg-emerald-100 hover:bg-emerald-200 text-emerald-800'}>{tx('Formato largo (Excel)')}</button>
        <button onClick={cargar} className={btn + ' bg-gray-100 hover:bg-gray-200'}>{tx('Actualizar')}</button>
        <BotonShiny eid={eid} setMsg={setMsg}/>
      </div>
      <p className="text-xs text-gray-500 mb-4">
        <b>{tx('Matriz:')}</b> {tx('una fila por producto y una columna por descriptor de cada panelista (')}<code>V1_Frutado</code>{tx('…), con el rango')}
        {tx('(1 = menos intenso; empates promediados; si hubo repeticiones, rango medio). Es la entrada de MFA / GPA.')}
        <b> {tx('Formato largo:')}</b> {tx('una fila por panelista × muestra × descriptor, con la sesión, la repetición y cómo evalúa cada descriptor.')}
      </p>
      {grupos.length > 0 && (
        <>
          <p className="text-sm font-semibold text-gray-700 mb-1">{tx('Código R para esta matriz')}</p>
          <pre className="bg-gray-900 text-gray-100 text-xs rounded-lg p-3 overflow-auto mb-4">{codigoR}</pre>
          <div className="overflow-auto max-h-[50vh] border rounded-lg">
            <table className="text-xs">
              <thead className="bg-gray-100 sticky top-0"><tr>{colsM.map(c => <th key={c} className="p-2 text-left whitespace-nowrap">{c}</th>)}</tr></thead>
              <tbody>{matriz.map((f, i) => <tr key={i} className="border-t">{colsM.map(c => <td key={c} className="p-2 whitespace-nowrap">{typeof f[c] === 'number' ? fmt(f[c], f[c] % 1 ? 2 : 0) : f[c]}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

// ---- Napping: armado de datos, análisis (AFM con coordenadas sin estandarizar) y resultados
function datosNapping(est, priv, respuestas, { sesion = '', tarea = '' } = {}) {
  const cfg = est.napping || { hoja: 'rect', tareas: ['Global'] };
  const tareas = cfg.tareas && cfg.tareas.length ? cfg.tareas : ['Global'];
  const usar = tarea ? [tarea] : tareas;
  const info = {}; priv.filas.forEach(d => { info[`${d.Valuador}_${d.Sesion}_${d.Orden}`] = d; });
  const largo = [], prods = new Set(), grupos = {}, palabras = {};
  const variasSes = est.sesiones.length > 1;
  for (const r of respuestas) {
    if (sesion && r.Sesion !== sesion) continue;
    const d = info[`${r.Valuador}_${r.Sesion}_${r.Orden}`] || {};
    const prod = d.NombreProducto || r.CodigoProducto; prods.add(prod);
    for (const t of tareas) {
      const x = r.valores && r.valores[claveX(t)], y = r.valores && r.valores[claveY(t)];
      if (x == null || y == null) continue;
      const ws = ((r.def && r.def[t]) || '').split(';').map(w => w.trim()).filter(Boolean);
      largo.push({ Estudio: est.nombre, Sesion: r.Sesion, Valuador: r.Valuador, Tarea: t, Orden: r.Orden, NombreProducto: prod, Rep: d.Rep || '',
        CodigoProducto: r.CodigoProducto, X: x, Y: y, Palabras: ws.join(', '), timestamp: r.ts || '' });
      if (!usar.includes(t)) continue;
      const g = r.Valuador + (variasSes ? '_' + r.Sesion : '') + (usar.length > 1 ? '_' + t : '');
      (grupos[g] = grupos[g] || { v: r.Valuador, s: r.Sesion, t, pos: {} }).pos[prod] = [x, y];
      ws.forEach(w => { const k = usar.length > 1 && tareas.length > 1 ? `${t}: ${w}` : w; ((palabras[k] = palabras[k] || {})[prod] = (palabras[k][prod] || 0) + 1); });
    }
  }
  const productos = [...prods].sort(ordenNatural);
  const nombresG = Object.keys(grupos).sort(ordenNatural).filter(g => productos.every(p => grupos[g].pos[p]));
  largo.sort((a, b) => ordenNatural(a.Sesion, b.Sesion) || ordenNatural(a.Valuador, b.Valuador) || a.Tarea.localeCompare(b.Tarea) || a.Orden - b.Orden);
  return { cfg, tareas, largo, productos, grupos, nombresG, palabras };
}

// índice de desempeño de Hopfer y Heymann (2013): distancia duplicado–original / distancia máxima entre muestras de ese panelista
function indiceDesempeno(d) {
  const dups = d.productos.filter(p => / \(dup\)$/.test(p) && d.productos.includes(p.replace(/ \(dup\)$/, '')));
  if (!dups.length) return null;
  return d.nombresG.map(g => {
    const P = d.grupos[g].pos, dist = (a, b) => Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]);
    let mx = 0; d.productos.forEach((a, i) => d.productos.slice(i + 1).forEach(b => { mx = Math.max(mx, dist(a, b)); }));
    const vals = dups.map(p => (mx > 0 ? dist(p, p.replace(/ \(dup\)$/, '')) / mx : null));
    return { g, vals, media: vals.reduce((s, v) => s + v, 0) / vals.length };
  });
}

function MiniHoja({ grupo, productos, hoja, rv }) {
  const H = HOJAS[hoja] || HOJAS.rect, W = 220, h = W * H.alto / H.ancho, pad = 4;
  const X = x => pad + (x / H.ancho) * (W - 2 * pad), Y = y => h - pad - (y / H.alto) * (h - 2 * pad);
  return (
    <div className="border rounded-lg p-2 bg-white">
      <p className="text-xs font-bold text-gray-700 mb-1">{grupo.v}{grupo.s && ` · ${grupo.s}`}{rv != null && <span className="font-normal text-gray-500"> {tx('· RV')} {fmt(rv)}</span>}</p>
      <svg viewBox={`0 0 ${W} ${h}`} className="w-full">
        {H.redonda ? <circle cx={W / 2} cy={h / 2} r={W / 2 - 1} fill="#f8fafc" stroke="#cbd5e1"/> : <rect x="1" y="1" width={W - 2} height={h - 2} fill="#f8fafc" stroke="#cbd5e1" rx="3"/>}
        {productos.map(p => grupo.pos[p] && (
          <g key={p}><circle cx={X(grupo.pos[p][0])} cy={Y(grupo.pos[p][1])} r="3.5" fill={/ \(dup\)$/.test(p) ? 'none' : '#4f46e5'} stroke="#4f46e5"/>
            <text x={X(grupo.pos[p][0]) + 5} y={Y(grupo.pos[p][1]) + 3} fontSize="8" fill="#1e1b4b">{p}</text></g>))}
      </svg>
    </div>
  );
}

function AnalisisNapping({ eid, est, priv }) {
  const [resp, setResp] = useState(null);
  const [msg, setMsg] = useState(null);
  const [sesion, setSesion] = useState('');
  const [tarea, setTarea] = useState('');
  const [verPal, setVerPal] = useState(true);
  const [inv1, setInv1] = useState(false), [inv2, setInv2] = useState(false);
  const svgRef = React.useRef(null);
  useEffect(() => datos.observarRespuestas(eid, setResp, e => setMsg({ t: 'error', m: textoError(e) })), [eid]);
  const tareas = (est.napping && est.napping.tareas) || ['Global'];
  const res = useMemo(() => {
    if (!resp) return null;
    const d = datosNapping(est, priv, resp, { sesion, tarea: tarea || (tareas.length === 1 ? tareas[0] : '') });
    const bloques = d.nombresG.map(g => ({ nombre: g, cols: [{ a: 'X', x: d.productos.map(p => d.grupos[g].pos[p][0]) }, { a: 'Y', x: d.productos.map(p => d.grupos[g].pos[p][1]) }] }));
    const r = afm(d.productos, bloques, { escalar: false });
    // palabras: correlación de su frecuencia con las dimensiones (como variables suplementarias), las usadas al menos 2 veces
    let vars = [];
    if (r) {
      const F1 = r.ind.map(p => p.x), F2 = r.ind.map(p => p.y);
      const cor = (a, b) => { const n = a.length, ma = a.reduce((s, x) => s + x, 0) / n, mb = b.reduce((s, x) => s + x, 0) / n;
        let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; }
        return saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : 0; };
      vars = Object.entries(d.palabras).map(([w, f]) => { const x = d.productos.map(p => f[p] || 0); return { a: w, tot: x.reduce((s, v) => s + v, 0), x: cor(x, F1), y: cor(x, F2) }; })
        .filter(v => v.tot >= 2 && v.x * v.x + v.y * v.y >= 0.3);
    }
    const top = d.productos.map(p => ({ p, ws: Object.entries(d.palabras).map(([w, f]) => [w, f[p] || 0]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 6) }));
    return { ...d, afm: r, vars, top, ppi: indiceDesempeno(d) };
  }, [resp, sesion, tarea]);
  if (!res) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando respuestas…')}</p></div>;
  const rvDe = g => res.afm && (res.afm.grupos.find(x => x.nombre === g) || {}).rv;
  const vis = res.afm ? { ...res.afm, vars: verPal ? res.vars : [] } : null;
  const bajarSVG = () => {
    const t = new XMLSerializer().serializeToString(svgRef.current);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'image/svg+xml' }));
    a.download = est.nombre.replace(/[^\w\-]+/g, '_') + '_napping_AFM.svg'; a.click();
  };
  return (
    <div>
      <Mensaje msg={msg}/>
      <div className="flex flex-wrap items-center gap-3 mb-4 text-sm">
        <span className="text-gray-700"><b>{new Set(res.nombresG.map(g => res.grupos[g].v)).size}</b> {tx('panelistas con datos ·')} <b>{res.productos.length}</b> {tx('muestras')}</span>
        <span className="text-xs text-emerald-600">{tx('● en vivo')}</span>
        {tareas.length > 1 && (
          <select value={tarea} onChange={e => setTarea(e.target.value)} className="border-2 border-gray-200 rounded-lg px-2 py-1">
            <option value="">{tx('Todos los focos juntos')}</option>
            {tareas.map(t => <option key={t} value={t}>{tx('Napping parcial:')} {t}</option>)}
          </select>)}
        {est.sesiones.length > 1 && (
          <select value={sesion} onChange={e => setSesion(e.target.value)} className="border-2 border-gray-200 rounded-lg px-2 py-1">
            <option value="">{tx('Todas las sesiones')}</option>
            {est.sesiones.map(s => <option key={s.Sesion} value={s.Sesion}>{tx('Sesión')} {s.Sesion}</option>)}
          </select>)}
        <label className="flex items-center gap-1"><input type="checkbox" checked={verPal} onChange={e => setVerPal(e.target.checked)}/> {tx('Palabras en el mapa')}</label>
        <span className="ml-auto"><BotonShiny eid={eid} tecnica="napping" setMsg={setMsg}/></span>
      </div>
      <div className="grid xl:grid-cols-2 gap-6">
        <div>
          <h3 className="font-bold text-gray-800 mb-2">{tx('Mapa de consenso (Análisis Factorial Múltiple)')}</h3>
          {vis
            ? <>
                <Biplot pca={vis} inv1={inv1} inv2={inv2} svgRef={svgRef}/>
                <div className="flex flex-wrap gap-4 items-center text-xs text-gray-600 mt-2">
                  <label className="flex items-center gap-1"><input type="checkbox" checked={inv1} onChange={e => setInv1(e.target.checked)}/> Invertir Dim 1</label>
                  <label className="flex items-center gap-1"><input type="checkbox" checked={inv2} onChange={e => setInv2(e.target.checked)}/> Invertir Dim 2</label>
                  <button onClick={bajarSVG} className="underline text-purple-700">{tx('Descargar gráfico (SVG)')}</button>
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  {tx('Cada panelista aporta sus coordenadas X e Y (en cm, sin estandarizar), igual que')} <code>FactoMineR::MFA(..., type = rep("c", {res.afm.grupos.length}))</code>.
                  {tx('Las palabras (usadas al menos 2 veces) se muestran por su correlación con las dimensiones y no influyen en el mapa.')}
                </p>
                <p className="text-xs text-amber-700 bg-amber-50 rounded p-2 mt-2">{tx('El Napping es rápido pero poco preciso: interpretá sobre todo las dos primeras dimensiones y los grupos de muestras, no diferencias finas.')}</p>
              </>
            : <p className="text-gray-500 border-2 border-dashed rounded-xl p-8 text-center">{tx('Se necesitan al menos 3 muestras y algún panelista que haya terminado la sesión.')}</p>}
        </div>
        <div className="space-y-6">
          <div>
            <h3 className="font-bold text-gray-800 mb-2">{tx('Palabras más usadas por muestra')}</h3>
            {!Object.keys(res.palabras).length ? <p className="text-gray-500 text-sm">{tx('Todavía no hay palabras.')}</p>
              : <table className="text-sm w-full border rounded-lg"><tbody>{res.top.map(t => (
                  <tr key={t.p} className="border-t align-top"><td className="p-2 font-bold whitespace-nowrap">{t.p}</td>
                    <td className="p-2">{t.ws.map(([w, k]) => <span key={w} className="inline-block bg-emerald-50 text-emerald-900 rounded px-2 py-0.5 mr-1 mb-1">{w} <b>{k}</b></span>)}</td></tr>))}
                </tbody></table>}
          </div>
          <div>
            <h3 className="font-bold text-gray-800 mb-2">{tx('Panelistas')}</h3>
            <table className="text-sm w-full border rounded-lg">
              <thead className="bg-gray-100 text-xs"><tr><th className="p-2 text-left">{tx('Panelista')}</th><th className="p-2 text-left">{tx('RV con el consenso')}</th>{res.ppi && <th className="p-2 text-left">{tx('Índice de desempeño (duplicados)')}</th>}</tr></thead>
              <tbody>{res.nombresG.map(g => { const rv = rvDe(g), pp = res.ppi && res.ppi.find(x => x.g === g); return (
                <tr key={g} className="border-t"><td className="p-2 font-bold">{g}</td>
                  <td className="p-2">{rv == null ? '—' : <div className="flex items-center gap-1"><div className="w-16 h-2 bg-gray-200 rounded"><div className={`h-2 rounded ${rv >= 0.7 ? 'bg-emerald-500' : rv >= 0.5 ? 'bg-amber-400' : 'bg-red-400'}`} style={{ width: `${Math.max(0, rv) * 100}%` }}/></div><span className="text-xs">{fmt(rv)}</span></div>}</td>
                  {res.ppi && <td className="p-2 text-xs">{pp ? fmt(pp.media) : '—'}</td>}
                </tr>); })}</tbody>
            </table>
            <p className="text-xs text-gray-500 mt-1">{tx('RV: parecido del mapa de cada panelista con el consenso (1 = igual).')}
              {res.ppi && tx(' Índice de desempeño (Hopfer y Heymann, 2013): distancia entre el duplicado y su muestra dividida por la distancia máxima entre muestras de ese panelista; más bajo = mejor.')}</p>
          </div>
        </div>
      </div>
      <h3 className="font-bold text-gray-800 mt-6 mb-2">{tx('Mapas individuales')}</h3>
      <p className="text-xs text-gray-500 mb-2">{tx('Cómo ubicó cada panelista las muestras en su hoja. Sirve para ver estrategias distintas (en línea, en grupos, todas juntas…) que describe Dehlholm.')}</p>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
        {res.nombresG.map(g => <MiniHoja key={g} grupo={{ ...res.grupos[g], s: res.grupos[g].s && est.sesiones.length > 1 ? res.grupos[g].s : '' , v: g }} productos={res.productos} hoja={res.cfg.hoja} rv={rvDe(g)} />)}
      </div>
    </div>
  );
}

function ResultadosNapping({ eid, est, priv }) {
  const [resp, setResp] = useState(null);
  const [msg, setMsg] = useState(null);
  const [nombres, setNombres] = useState({});
  const cargar = async () => { setMsg(null); try { setResp(await datos.respuestasEstudio(eid)); if (est.ordenFijo) setNombres(await datos.nombresPanelistas(eid)); } catch (e) { setMsg({ t: 'error', m: textoError(e) }); } };
  useEffect(() => { cargar(); }, [eid]);
  if (!resp) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando…')}</p></div>;
  const d = datosNapping(est, priv, resp);
  if (est.ordenFijo) d.largo.forEach(x => { x.Nombre = nombres[x.Valuador] || ''; });
  const base = est.nombre.replace(/[^\w\-]+/g, '_');
  const colsL = ['Estudio', 'Sesion', 'Valuador', ...(est.ordenFijo ? ['Nombre'] : []), 'Tarea', 'Orden', 'NombreProducto', 'Rep', 'CodigoProducto', 'X', 'Y', 'Palabras', 'timestamp'];
  const palabras = Object.keys(d.palabras).sort((a, b) => a.localeCompare(b, 'es'));
  const colsC = d.nombresG.flatMap(g => [`${g}_X`, `${g}_Y`]);
  const colsM = ['Producto', ...colsC, ...palabras];
  const matriz = d.productos.map(p => { const o = { Producto: p };
    d.nombresG.forEach(g => { o[`${g}_X`] = d.grupos[g].pos[p][0]; o[`${g}_Y`] = d.grupos[g].pos[p][1]; });
    palabras.forEach(w => { o[w] = d.palabras[w][p] || 0; }); return o; });
  const textual = d.largo.filter(r => r.Palabras).map(r => ({ Valuador: r.Valuador, Tarea: r.Tarea, Producto: r.NombreProducto, Palabras: r.Palabras }));
  const k = d.nombresG.length;
  const codigoR = `library(FactoMineR); library(SensoMineR)
d <- read.csv("${base}_matriz.csv", row.names = 1, check.names = FALSE)
k <- ${k}   # grupos de coordenadas (X, Y de cada panelista${d.tareas.length > 1 ? ' y foco' : ''})${palabras.length ? `
afm <- MFA(d, group = c(rep(2, k), ${palabras.length}), type = c(rep("c", k), "f"),
           num.group.sup = k + 1, name.group = c(${d.nombresG.map(g => `"${g}"`).join(', ')}, tx('Palabras')))` : `
afm <- MFA(d, group = rep(2, k), type = rep("c", k), name.group = c(${d.nombresG.map(g => `"${g}"`).join(', ')}))`}
afm$group$RV                             # acuerdo de cada panelista con el consenso
coord <- d[, 1:(2 * k)]
pmfa(coord)                              # MFA con cada panelista superpuesto (SensoMineR)
boot(coord, method = "napping")          # elipses de confianza${palabras.length ? `
descfreq(d[, (2 * k + 1):ncol(d)])       # palabras que caracterizan a cada muestra` : ''}`;
  return (
    <div>
      <Mensaje msg={msg}/>
      <p className="text-gray-700 mb-4"><b>{new Set(resp.map(r => `${r.Valuador}_${r.Sesion}`)).size}</b> {tx('sesiones de panelista enviadas de')} <b>{est.panelistas.length * est.sesiones.length}</b>.
        Hoja: {(HOJAS[d.cfg.hoja] || HOJAS.rect).nombre}{tx('; coordenadas en cm desde la esquina inferior izquierda.')}</p>
      <div className="flex flex-wrap gap-3 mb-3">
        <button onClick={() => descargar(`${base}_matriz.csv`, aCSV(matriz, colsM, ',', false))} disabled={!k}
          className={btn + ' bg-emerald-600 hover:bg-emerald-700 text-white'}>{tx('Matriz para MFA (R)')}</button>
        <button onClick={() => descargar(`${base}_matriz_excel.csv`, aCSV(matriz, colsM, ';', true))} disabled={!k}
          className={btn + ' bg-emerald-100 hover:bg-emerald-200 text-emerald-800'}>{tx('Matriz (Excel)')}</button>
        <button onClick={() => descargar(`${base}_napping_largo.csv`, aCSV(d.largo, colsL, ',', false))} disabled={!d.largo.length}
          className={btn + ' bg-emerald-600 hover:bg-emerald-700 text-white'}>{tx('Formato largo (R)')}</button>
        <button onClick={() => descargar(`${base}_napping_largo_excel.csv`, aCSV(d.largo, colsL, ';', true))} disabled={!d.largo.length}
          className={btn + ' bg-emerald-100 hover:bg-emerald-200 text-emerald-800'}>{tx('Formato largo (Excel)')}</button>
        <button onClick={() => descargar(`${base}_palabras_textual.csv`, aCSV(textual, ['Valuador', 'Tarea', 'Producto', 'Palabras'], ',', false))} disabled={!textual.length}
          className={btn + ' bg-gray-100 hover:bg-gray-200'}>{tx('Palabras (para textual)')}</button>
        <button onClick={cargar} className={btn + ' bg-gray-100 hover:bg-gray-200'}>{tx('Actualizar')}</button>
        <BotonShiny eid={eid} tecnica="napping" setMsg={setMsg}/>
      </div>
      <p className="text-xs text-gray-500 mb-4">
        <b>{tx('Matriz:')}</b> {tx('una fila por muestra; dos columnas (X, Y) por panelista')}{d.tareas.length > 1 ? tx(' y foco') : ''}{tx(', y después la tabla de frecuencia de palabras')}
        {tx('(como la fig. 9.3 del capítulo).')} <b>{tx('Formato largo:')}</b> {tx('una fila por panelista × muestra × hoja.')} <b>{tx('Palabras:')}</b> {tx('panelista, muestra y palabras, para')} <code>FactoMineR::textual</code>.
      </p>
      {k > 0 && (
        <>
          <p className="text-sm font-semibold text-gray-700 mb-1">{tx('Código R para esta matriz')}</p>
          <pre className="bg-gray-900 text-gray-100 text-xs rounded-lg p-3 overflow-auto mb-4">{codigoR}</pre>
          <div className="overflow-auto max-h-[50vh] border rounded-lg">
            <table className="text-xs">
              <thead className="bg-gray-100 sticky top-0"><tr>{colsM.map(c => <th key={c} className="p-2 text-left whitespace-nowrap">{c}</th>)}</tr></thead>
              <tbody>{matriz.map((f, i) => <tr key={i} className="border-t">{colsM.map(c => <td key={c} className="p-2 whitespace-nowrap">{typeof f[c] === 'number' ? fmt(f[c], f[c] % 1 ? 1 : 0) : f[c]}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

// ---- Sorting: co-ocurrencias, mapa (MDS), palabras y grupos de cada panelista
function datosSorting(est, priv, respuestas, sesion = '') {
  const info = {}; priv.filas.forEach(d => { info[`${d.Valuador}_${d.Sesion}_${d.Orden}`] = d; });
  const nombre = r => (info[`${r.Valuador}_${r.Sesion}_${r.Orden}`] || {}).NombreProducto || r.CodigoProducto;
  const rs = respuestas.filter(r => !sesion || r.Sesion === sesion);
  const hojas = hojasSorting(rs, nombre).sort((a, b) => ordenNatural(a.Sesion, b.Sesion) || ordenNatural(a.Valuador, b.Valuador));
  const productos = [...new Set(rs.map(nombre))].sort(ordenNatural);
  const largo = rs.map(r => { const d = info[`${r.Valuador}_${r.Sesion}_${r.Orden}`] || {};
    return { Estudio: est.nombre, Sesion: r.Sesion, Valuador: r.Valuador, Orden: r.Orden, NombreProducto: nombre(r), Rep: d.Rep || '', CodigoProducto: r.CodigoProducto,
      Grupo: (r.valores || {}).Grupo, Palabras: ((r.def || {}).Palabras || '').replace(/;\s*/g, ', '), timestamp: r.ts || '' }; })
    .sort((a, b) => ordenNatural(a.Sesion, b.Sesion) || ordenNatural(a.Valuador, b.Valuador) || a.Grupo - b.Grupo || a.Orden - b.Orden);
  return { hojas, productos, largo };
}

function AnalisisSorting({ eid, est, priv }) {
  const [resp, setResp] = useState(null);
  const [msg, setMsg] = useState(null);
  const [sesion, setSesion] = useState('');
  const [minPal, setMinPal] = useState(2);
  const [k, setK] = useState(3);
  const [inv1, setInv1] = useState(false), [inv2, setInv2] = useState(false);
  const svgRef = React.useRef(null);
  useEffect(() => datos.observarRespuestas(eid, setResp, e => setMsg({ t: 'error', m: textoError(e) })), [eid]);
  const fotos = useFotosEstudio(eid, est, priv);
  const [conFotos, setConFotos] = useState(true);
  const res = useMemo(() => {
    if (!resp) return null;
    const d = datosSorting(est, priv, resp, sesion);
    const co = coocurrencias(d.productos, d.hojas);
    const mapa = mdsSorting(d.productos, co);
    const pal = palabrasSorting(d.productos, d.hojas);
    return { ...d, co, mapa, pal };
  }, [resp, sesion]);
  if (!res) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando respuestas…')}</p></div>;
  const P = res.productos, n = P.length;
  const ordenMapa = res.mapa ? [...res.mapa.filas].sort((a, b) => a.x - b.x).map(f => P.indexOf(f.v)) : P.map((_, i) => i);
  const prop = (i, j) => (res.co.N[i][j] ? res.co.C[i][j] / res.co.N[i][j] : 0);
  const kk = Math.min(Math.max(2, k), Math.max(2, n - 1));
  const cl = n >= 3 ? gruposSorting(P, res.co, kk) : [];
  const palMapa = res.mapa ? palabrasEnMapa(res.mapa, res.pal, minPal) : [];
  const nGr = res.hojas.map(h => new Set(Object.values(h.grupos)).size);
  const palabrasOrden = Object.entries(res.pal).map(([w, por]) => ({ w, tot: Object.values(por).reduce((s, x) => s + x, 0), por })).sort((a, b) => b.tot - a.tot);
  // duplicados: % de panelistas que pusieron el duplicado junto a su original
  const dups = P.filter(p => /\(dup\)$/.test(p)).map(p => { const o = p.replace(/\s*\(dup\)$/, ''); const i = P.indexOf(p), j = P.indexOf(o);
    return j < 0 ? null : { p: o, n: res.co.N[i][j], juntos: res.co.C[i][j] }; }).filter(Boolean);
  const bajarSVG = () => {
    const t = new XMLSerializer().serializeToString(svgRef.current);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'image/svg+xml' }));
    a.download = est.nombre.replace(/[^\w\-]+/g, '_') + '_sorting.svg'; a.click();
  };
  return (
    <div className="space-y-8">
      <Mensaje msg={msg}/>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="text-gray-700"><b>{res.hojas.length}</b> {tx('panelistas ·')} <b>{n}</b> {tx('muestras')}{nGr.length ? <> · <b>{fmt(nGr.reduce((s, x) => s + x, 0) / nGr.length, 1)}</b> {tx('grupos por panelista en promedio (')}{Math.min(...nGr)}–{Math.max(...nGr)})</> : ''}</span>
        <span className="text-xs text-emerald-600">{tx('● en vivo')}</span>
        {est.sesiones.length > 1 && <select value={sesion} onChange={e => setSesion(e.target.value)} className="border-2 border-gray-200 rounded-lg px-2 py-1">
          <option value="">{tx('Todas las sesiones')}</option>{est.sesiones.map(s => <option key={s.Sesion} value={s.Sesion}>{tx('Sesión')} {s.Sesion}</option>)}</select>}
        <span className="ml-auto"><BotonShiny eid={eid} tecnica="sorting" setMsg={setMsg}/></span>
      </div>
      {res.hojas.length > 0 && res.hojas.length < 15 && <p className="text-sm bg-amber-50 text-amber-800 p-3 rounded-lg">{tx('Todavía hay pocos panelistas (')}{res.hojas.length}{tx('): el mapa se estabiliza a partir de 15–20.')}</p>}

      <section className="grid xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2">
          <h3 className="font-bold text-gray-800 mb-2">{tx('Mapa de las muestras')}</h3>
          {res.mapa
            ? <>
                <MapaCA ca={{ filas: res.mapa.filas, cols: palMapa, sup: [], pct: res.mapa.pct }} inv1={inv1} inv2={inv2} svgRef={svgRef} fotos={conFotos ? fotos : null}/>
                <div className="flex flex-wrap gap-4 items-center text-xs text-gray-600 mt-2">
                  <label className="flex items-center gap-1"><input type="checkbox" checked={inv1} onChange={e => setInv1(e.target.checked)}/> Invertir Dim 1</label>
                  <label className="flex items-center gap-1"><input type="checkbox" checked={inv2} onChange={e => setInv2(e.target.checked)}/> Invertir Dim 2</label>
                  {fotos && <label className="flex items-center gap-1"><input type="checkbox" checked={conFotos} onChange={e => setConFotos(e.target.checked)} data-con-fotos/> {tx('Mostrar las imágenes')}</label>}
                  {palabrasOrden.length > 0 && <label className="flex items-center gap-1">{tx('Palabras usadas al menos')}
                    <select value={minPal} onChange={e => setMinPal(Number(e.target.value))} className="border rounded px-1">{[1, 2, 3, 5, 10, 1000].map(x => <option key={x} value={x}>{x === 1000 ? tx('ocultar') : x + tx(' veces')}</option>)}</select></label>}
                  <button onClick={bajarSVG} className="underline text-purple-700">{tx('Descargar gráfico (SVG)')}</button>
                </div>
                <p className="text-xs text-gray-500 mt-2">{tx('Muestras cerca = muchos panelistas las pusieron en el mismo grupo. MDS clásico (como')} <code>cmdscale</code>{tx(') sobre la disimilitud')}
                  {tx('1 − proporción de panelistas que las agruparon juntas. Las palabras se ubican en el promedio de las muestras donde se usaron.')}</p>
              </>
            : <p className="text-gray-500 border-2 border-dashed rounded-xl p-8 text-center">{tx('Se necesitan al menos 3 muestras y respuestas de más de un panelista.')}</p>}
        </div>
        <div>
          <h3 className="font-bold text-gray-800 mb-2">{tx('Grupos de muestras')}</h3>
          <label className="text-sm text-gray-600 flex items-center gap-2 mb-2">{tx('Cantidad de grupos')}
            <input type="number" min="2" max={Math.max(2, n - 1)} value={kk} onChange={e => setK(Number(e.target.value))} className="border-2 rounded px-2 py-1 w-16"/></label>
          <ol className="space-y-2">{cl.map((g, i) => (
            <li key={i} className="border rounded-lg p-2 text-sm"><b className="text-violet-700">{tx('Grupo')} {i + 1}:</b> {g.join(', ')}
              {fotos && <div className="flex flex-wrap gap-1 mt-1">{g.map(v => (fotos[v] || fotos[v.replace(/ \(dup\)$/, '')]) && <img key={v} src={fotos[v] || fotos[v.replace(/ \(dup\)$/, '')]} alt={v} title={v} className="w-10 h-10 object-cover rounded border" />)}</div>}</li>))}</ol>
          <p className="text-xs text-gray-500 mt-2">{tx('Clasificación jerárquica (enlace promedio) sobre las co-ocurrencias: muestras que el panel tendió a juntar.')}</p>
          {dups.length > 0 && (
            <div className="mt-4"><h4 className="font-semibold text-gray-800 text-sm mb-1">{tx('Duplicados')}</h4>
              <ul className="text-sm">{dups.map(d => <li key={d.p}>{d.p}: <b>{d.n ? Math.round(100 * d.juntos / d.n) : 0}%</b> {tx('de los panelistas lo puso junto a su duplicado (')}{d.juntos}/{d.n})</li>)}</ul></div>)}
        </div>
      </section>

      <section>
        <h3 className="font-bold text-gray-800 mb-2">{tx('Co-ocurrencias: % de panelistas que puso cada par en el mismo grupo')}</h3>
        <div className="overflow-auto border rounded-lg max-h-[560px]">
          <table className="text-xs">
            <thead className="bg-gray-100 sticky top-0"><tr><th className="p-2 sticky left-0 bg-gray-100"></th>{ordenMapa.map(j => <th key={j} className="p-2 whitespace-nowrap">{P[j]}</th>)}</tr></thead>
            <tbody>{ordenMapa.map(i => (
              <tr key={i} className="border-t"><td className="p-2 font-semibold whitespace-nowrap sticky left-0 bg-white">{P[i]}</td>
                {ordenMapa.map(j => { const x = i === j ? null : prop(i, j); return (
                  <td key={j} className="p-2 text-center" style={{ background: x == null ? '#f1f5f9' : `rgba(124,58,237,${x * 0.85})`, color: x != null && x > 0.55 ? 'white' : undefined }}>{x == null ? '' : Math.round(100 * x)}</td>); })}
              </tr>))}</tbody>
          </table>
        </div>
        <p className="text-xs text-gray-500 mt-2">{tx('Ordenadas según la primera dimensión del mapa. 100 = todos los panelistas las juntaron.')}</p>
      </section>

      {palabrasOrden.length > 0 && (
        <section>
          <h3 className="font-bold text-gray-800 mb-2">{tx('Palabras más usadas')}</h3>
          <div className="overflow-auto border rounded-lg max-h-[480px]">
            <table className="text-xs">
              <thead className="bg-gray-100 sticky top-0"><tr><th className="p-2 text-left sticky left-0 bg-gray-100">{tx('Palabra')}</th><th className="p-2">{tx('Total')}</th>{P.map(p => <th key={p} className="p-2 whitespace-nowrap">{p}</th>)}</tr></thead>
              <tbody>{palabrasOrden.slice(0, 60).map(({ w, tot, por }) => (
                <tr key={w} className="border-t"><td className="p-2 font-semibold sticky left-0 bg-white">{w}</td><td className="p-2 text-center font-bold">{tot}</td>
                  {P.map(p => <td key={p} className="p-2 text-center" style={{ background: por[p] ? `rgba(219,39,119,${Math.min(1, por[p] / Math.max(1, res.hojas.length * 0.5)) * 0.7})` : undefined }}>{por[p] || ''}</td>)}</tr>))}</tbody>
            </table>
          </div>
          <p className="text-xs text-gray-500 mt-2">{tx('Cuántos panelistas usaron cada palabra para describir el grupo donde puso cada muestra.')}</p>
        </section>
      )}

      <section>
        <h3 className="font-bold text-gray-800 mb-2">{tx('Grupos de cada panelista')}</h3>
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">{res.hojas.map(h => {
          const gs = {}; Object.entries(h.grupos).forEach(([p, g]) => { (gs[g] = gs[g] || []).push(p); });
          return (
            <div key={h.id} className="border rounded-lg p-3 text-sm">
              <p className="font-bold text-gray-800 mb-1">{h.Valuador}{est.sesiones.length > 1 ? ` · ${h.Sesion}` : ''} <span className="font-normal text-gray-500">· {Object.keys(gs).length} {tx('grupos')}</span></p>
              {Object.keys(gs).sort((a, b) => a - b).map(g => (
                <p key={g} className="text-xs mb-0.5"><span className="text-violet-700 font-semibold">{gs[g].sort(ordenNatural).join(', ')}</span>
                  {(h.pal[gs[g][0]] || []).length > 0 && <span className="text-gray-500"> — {h.pal[gs[g][0]].join(', ')}</span>}</p>))}
            </div>); })}</div>
      </section>
    </div>
  );
}

function ResultadosSorting({ eid, est, priv }) {
  const [resp, setResp] = useState(null);
  const [msg, setMsg] = useState(null);
  const cargar = async () => { setMsg(null); try { setResp(await datos.respuestasEstudio(eid)); } catch (e) { setMsg({ t: 'error', m: textoError(e) }); } };
  useEffect(() => { cargar(); }, [eid]);
  if (!resp) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando…')}</p></div>;
  const d = datosSorting(est, priv, resp);
  const base = est.nombre.replace(/[^\w\-]+/g, '_');
  const ids = d.hojas.map(h => est.sesiones.length > 1 ? h.id : h.Valuador);
  // matriz para R: una fila por muestra, una columna por panelista con el número de grupo
  const colsM = ['Producto', ...ids];
  const matriz = d.productos.map(p => Object.fromEntries([['Producto', p], ...d.hojas.map((h, i) => [ids[i], h.grupos[p] == null ? '' : 'G' + h.grupos[p]])]));
  // matriz FAST: en cada celda, las palabras del grupo (o G1, G2… si no hay)
  const fast = d.productos.map(p => Object.fromEntries([['Producto', p], ...d.hojas.map((h, i) => [ids[i], h.grupos[p] == null ? '' : ((h.pal[p] || []).join(' ') || 'G' + h.grupos[p])])]));
  const co = coocurrencias(d.productos, d.hojas);
  const coo = d.productos.map((p, i) => Object.fromEntries([['Producto', p], ...d.productos.map((q, j) => [q, co.C[i][j]])]));
  const colsL = ['Estudio', 'Sesion', 'Valuador', 'Orden', 'NombreProducto', 'Rep', 'CodigoProducto', 'Grupo', 'Palabras', 'timestamp'];
  const hayPal = d.largo.some(r => r.Palabras);
  const codigoR = `library(FactoMineR)
d <- read.csv("${base}_sorting_matriz.csv", row.names = 1, check.names = FALSE, colClasses = "character")
d[] <- lapply(d, factor)
acm <- MCA(d)                                  # mapa de las muestras (Cadoret, Lê y Pagès)
plot(acm, invisible = c("var", "quali.sup"))   # solo las muestras
HCPC(acm, nb.clust = -1)                       # clasificación de las muestras
co <- as.matrix(read.csv("${base}_coocurrencias.csv", row.names = 1, check.names = FALSE))
mds <- cmdscale(1 - co / ${d.hojas.length})${' '.repeat(Math.max(1, 21 - String(d.hojas.length).length))}# mapa por MDS clásico${hayPal ? `
library(SensoMineR)
f <- read.csv("${base}_sorting_fast.csv", row.names = 1, check.names = FALSE, colClasses = "character")
res <- fast(f, sep.words = " ")                # FAST: MCA + análisis de las palabras` : ''}`;
  const boton = (txt, f, filas, cols, principal) => (
    <button onClick={() => descargar(f, aCSV(filas, cols, ',', false))} disabled={!filas.length}
      className={btn + (principal ? ' bg-emerald-600 hover:bg-emerald-700 text-white' : ' bg-emerald-100 hover:bg-emerald-200 text-emerald-800')}>{txt}</button>);
  return (
    <div>
      <Mensaje msg={msg}/>
      <p className="text-gray-700 mb-4"><b>{d.hojas.length}</b> {tx('sesiones de panelista enviadas de')} <b>{est.panelistas.length * est.sesiones.length}</b>.</p>
      <div className="flex flex-wrap gap-3 mb-3">
        {boton(tx('Matriz de grupos (R)'), `${base}_sorting_matriz.csv`, matriz, colsM, true)}
        {hayPal && boton(tx('Matriz con palabras (FAST)'), `${base}_sorting_fast.csv`, fast, colsM, false)}
        {boton('Co-ocurrencias', `${base}_coocurrencias.csv`, coo, ['Producto', ...d.productos], false)}
        {boton(tx('Formato largo (R)'), `${base}_sorting_largo.csv`, d.largo, colsL, true)}
        <button onClick={() => descargar(`${base}_sorting_largo_excel.csv`, aCSV(d.largo, colsL, ';', true))} disabled={!d.largo.length}
          className={btn + ' bg-emerald-100 hover:bg-emerald-200 text-emerald-800'}>{tx('Formato largo (Excel)')}</button>
        <button onClick={cargar} className={btn + ' bg-gray-100 hover:bg-gray-200'}>{tx('Actualizar')}</button>
        <BotonShiny eid={eid} tecnica="sorting" setMsg={setMsg}/>
      </div>
      <p className="text-xs text-gray-500 mb-4">
        <b>{tx('Matriz de grupos:')}</b> {tx('una fila por muestra y una columna por panelista con su grupo (G1, G2…), el formato de')} <code>FactoMineR::MCA</code> {tx('y')} <code>SensoMineR::fast</code>.
        {hayPal && <> <b>{tx('Matriz con palabras:')}</b> {tx('igual, pero en cada celda las palabras con que el panelista describió el grupo.')}</>}
        {' '}<b>{tx('Co-ocurrencias:')}</b> {tx('cuántos panelistas pusieron cada par de muestras en el mismo grupo.')} <b>{tx('Formato largo:')}</b> {tx('una fila por panelista × muestra.')}
      </p>
      {d.hojas.length > 0 && (
        <>
          <p className="text-sm font-semibold text-gray-700 mb-1">{tx('Código R')}</p>
          <pre className="bg-gray-900 text-gray-100 text-xs rounded-lg p-3 overflow-auto mb-4">{codigoR}</pre>
          <div className="overflow-auto max-h-[50vh] border rounded-lg">
            <table className="text-xs">
              <thead className="bg-gray-100 sticky top-0"><tr>{colsM.map(c => <th key={c} className="p-2 text-left whitespace-nowrap">{c}</th>)}</tr></thead>
              <tbody>{matriz.map((f, i) => <tr key={i} className="border-t">{colsM.map(c => <td key={c} className="p-2 whitespace-nowrap">{f[c]}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

// Código de acceso del estudio (opcional; por defecto no se pide)
function SesionesEnOrdenConfig({ eid, est, recargar }) {
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState(null);
  const cambiar = async v => {
    setOcupado(true); setMsg(null);
    try { await datos.actualizarEstudio(eid, { sesionesEnOrden: v }); await recargar();
      setMsg({ t: 'ok', m: v ? tx('Listo: cada panelista va a poder abrir una sesión solo cuando haya terminado las anteriores.') : tx('Listo: los panelistas pueden hacer las sesiones en cualquier orden.') }); }
    catch (e) { setMsg({ t: 'error', m: textoError(e) }); }
    finally { setOcupado(false); }
  };
  const palabra = est.tecnica === 'concurso' ? 'serie' : tx('sesión');
  return (
    <section data-sesiones-en-orden>
      <h3 className="font-bold text-gray-800 mb-2">{tx('Orden de las')} {palabra === 'serie' ? tx('series') : tx('sesiones')}</h3>
      <label className="flex items-start gap-2 text-sm text-gray-700">
        <input type="checkbox" checked={!!est.sesionesEnOrden} disabled={ocupado} onChange={e => cambiar(e.target.checked)} className="w-4 h-4 mt-0.5" />
        <span><b>{tx('Hacer las')} {palabra === 'serie' ? tx('series') : tx('sesiones')} {tx('en orden')}</b>{tx(': un panelista no puede empezar la')} {palabra} {tx('2 sin haber terminado la 1, ni la 3 sin la 2, y así.')}
          <span className="block text-xs text-gray-500 mt-1">{tx('Se puede activar o desactivar en cualquier momento, sin borrar respuestas. Si alguien ya había empezado una')} {palabra} {tx('más adelante, la puede terminar.')}</span></span>
      </label>
      <Mensaje msg={msg}/>
    </section>
  );
}

function AccesoConfig({ eid, est, recargar }) {
  const activo = !!est.accesoHash;
  const [codigo, setCodigo] = useState('');
  const [editando, setEditando] = useState(false);
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (activo) datos.leerCodigoAcceso(eid).then(setCodigo).catch(() => {}); else setCodigo(''); }, [eid, activo]);
  const guardar = async (nuevo, texto) => {
    setOcupado(true); setMsg(null);
    try { await datos.cambiarCodigoAcceso(eid, nuevo); await recargar(); setEditando(false); setMsg({ t: 'ok', m: texto }); }
    catch (e) { setMsg({ t: 'error', m: textoError(e) }); }
    finally { setOcupado(false); }
  };
  return (
    <section>
      <h3 className="font-bold text-gray-800 mb-1">{tx('Código de acceso')}</h3>
      <p className="text-sm text-gray-600 mb-2">{tx('Como la contraseña de una reunión de Zoom: los panelistas lo escriben antes de elegir su número, y Firebase rechaza las respuestas que no lo traen.')}
        {' '}{tx('Cada dispositivo lo pide una sola vez.')}</p>
      {activo && !editando ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono font-black text-3xl tracking-[0.25em] bg-purple-50 border-2 border-purple-200 rounded-xl px-4 py-2 text-purple-800" data-codigo>{codigo || '…'}</span>
          <button onClick={() => { setEditando(true); setCodigo(codigo || generarCodigo()); }} className={btn + ' bg-gray-100 hover:bg-gray-200'}>{tx('Cambiar')}</button>
          <button disabled={ocupado} onClick={() => guardar(null, tx('Listo: el estudio ya no pide código.'))} className={btn + ' bg-gray-100 hover:bg-gray-200'}>{tx('Dejar de pedir código')}</button>
        </div>
      ) : !activo && !editando ? (
        <button onClick={() => { setEditando(true); setCodigo(generarCodigo()); }} className={btn + ' bg-purple-600 hover:bg-purple-700 text-white'}>{tx('Pedir un código para entrar')}</button>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <input value={codigo} onChange={e => setCodigo(normalizarCodigo(e.target.value))} maxLength={12} className="border-2 border-gray-200 rounded-lg px-3 py-2 w-40 font-mono font-bold tracking-widest uppercase" />
          <button type="button" onClick={() => setCodigo(generarCodigo())} className="text-xs text-purple-700 underline">{tx('Otro código')}</button>
          <button disabled={ocupado || normalizarCodigo(codigo).length < 4} onClick={() => guardar(codigo, tx('Listo: el estudio pide el código ') + normalizarCodigo(codigo) + '.')}
            className={btn + ' bg-purple-600 hover:bg-purple-700 text-white'}>{ocupado ? tx('Guardando…') : tx('Guardar')}</button>
          <button onClick={() => { setEditando(false); if (activo) datos.leerCodigoAcceso(eid).then(setCodigo); }} className="text-sm text-gray-500 hover:underline">{tx('Cancelar')}</button>
          {activo && <span className="text-xs text-amber-700 w-full">{tx('Al cambiarlo, los panelistas que ya habían entrado van a tener que escribir el código nuevo.')}</span>}
        </div>
      )}
      <div className="mt-2"><Mensaje msg={msg}/></div>
    </section>
  );
}

// Compartir un estudio con administradores puntuales (solo el administrador total): lo ven, no lo modifican
function Compartir({ eid, est, recargar }) {
  const [admins, setAdmins] = useState(null);
  const [sel, setSel] = useState(est.compartido || []);
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { datos.listarAdmins().then(l => setAdmins(l.filter(a => a.rol === 'admin' && a.email !== est.dueno))).catch(e => setMsg({ t: 'error', m: textoError(e) })); }, []);
  const cambio = JSON.stringify([...sel].sort()) !== JSON.stringify([...(est.compartido || [])].sort());
  const guardar = async () => {
    setOcupado(true); setMsg(null);
    try { await datos.actualizarEstudio(eid, { compartido: [...sel].sort() }); await recargar(); setMsg({ t: 'ok', m: sel.length ? tx('Listo: lo pueden ver ') + sel.join(', ') + '.' : tx('El estudio ya no está compartido.') }); }
    catch (e) { setMsg({ t: 'error', m: textoError(e) }); }
    finally { setOcupado(false); }
  };
  return (
    <section>
      <h3 className="font-bold text-gray-800 mb-1">{tx('Compartir con administradores')}</h3>
      <p className="text-sm text-gray-600 mb-2">{tx('Los administradores elegidos ven este estudio en su lista: progreso, planilla, análisis en vivo, resultados y análisis en R.')}
        <b> {tx('No lo pueden modificar, cerrar ni borrar.')}</b>{est.dueno && est.dueno !== datos.emailActual() ? <> {tx('Lo creó')} {est.dueno}{tx(', que ya lo ve.')}</> : ''}</p>
      {!admins ? <p className="text-sm text-gray-500">{tx('Cargando administradores…')}</p>
        : !admins.length ? <p className="text-sm text-gray-500">{tx('No hay otros administradores con rol “solo sus estudios”. Se agregan en Administradores.')}</p>
        : <div className="space-y-1 mb-3">{admins.map(a => (
            <label key={a.email} className="flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" className="w-4 h-4" checked={sel.includes(a.email)}
                onChange={e => setSel(x => e.target.checked ? [...new Set([...x, a.email])] : x.filter(y => y !== a.email))} />{a.email}</label>))}
          </div>}
      {admins && admins.length > 0 && <button disabled={!cambio || ocupado} onClick={guardar} className={btn + ' bg-sky-600 hover:bg-sky-700 text-white'}>{ocupado ? tx('Guardando…') : tx('Guardar')}</button>}
      <div className="mt-2"><Mensaje msg={msg}/></div>
    </section>
  );
}

// Código QR del link directo: se ve en pantalla, se descarga como imagen o se imprime en una hoja para la sala
// (la librería se carga solo cuando hace falta)
const libQR = async () => { const m = await import('qrcode'); return m.default || m; };
const svgQR = async (texto) => (await libQR()).toString(texto, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
function QR({ link, className = 'w-40 h-40' }) {
  const [svg, setSvg] = useState('');
  useEffect(() => { let vivo = true; svgQR(link).then(x => { if (vivo) setSvg(x); }).catch(e => console.error('QR', e)); return () => { vivo = false; }; }, [link]);
  return <div className={`bg-white ${className}`} data-qr={link} dangerouslySetInnerHTML={{ __html: svg }} />;
}
function CodigoQR({ link, nombre, eid, conCodigo }) {
  const archivo = nombre.replace(/[^\w\-]+/g, '_') + '_QR.png';
  const bajar = async () => {
    const url = await (await libQR()).toDataURL(link, { width: 1024, margin: 2, errorCorrectionLevel: 'M' });
    const a = document.createElement('a'); a.href = url; a.download = archivo; document.body.appendChild(a); a.click(); a.remove();
  };
  const imprimir = async () => {
    const w = window.open('', '_blank'); if (!w) return;
    const svg = await svgQR(link);
    const codigo = conCodigo ? await datos.leerCodigoAcceso(eid).catch(() => '') : '';
    const e = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    w.document.write(`<!DOCTYPE html><html lang="${getIdioma()}"><head><meta charset="utf-8"><title>QR · ${e(nombre)}</title>
      <style>body{font-family:system-ui,sans-serif;text-align:center;padding:12mm;color:#1e1b4b}h1{font-size:30pt;margin:0 0 4mm}
      p{font-size:15pt;color:#4b5563;margin:2mm 0}.qr{width:120mm;height:120mm;margin:8mm auto}.l{font-size:10pt;color:#6b7280;word-break:break-all}
      .pie{margin-top:12mm;font-size:9pt;color:#9ca3af}</style></head><body>
      <h1>${e(nombre)}</h1><p>${e(tx('Escaneá el código con la cámara del celular para entrar a la evaluación'))}</p>
      <div class="qr">${svg}</div>${codigo ? `<p style="font-size:18pt;color:#1e1b4b">${e(tx('Código de acceso:'))} <b style="font-family:monospace;letter-spacing:4px;font-size:26pt">${e(codigo)}</b></p>` : ''}<p class="l">${e(link)}</p><p class="pie">LibreSense</p>
      <script>window.onload=()=>setTimeout(()=>window.print(),300)<\/script></body></html>`);
    w.document.close();
  };
  return (
    <div className="flex flex-wrap items-center gap-4 mt-3">
      <QR link={link} className="w-40 h-40 border rounded-lg p-1" />
      <div className="space-y-2">
        <p className="text-sm text-gray-600 max-w-xs">{tx('Código QR del mismo link: los panelistas lo escanean con la cámara del celular y entran directo a este estudio.')}</p>
        <div className="flex flex-wrap gap-2">
          <button onClick={bajar} className={btn + ' bg-purple-600 hover:bg-purple-700 text-white'}>{tx('Descargar QR (imagen)')}</button>
          <button onClick={imprimir} className={btn + ' bg-gray-100 hover:bg-gray-200'}>{tx('Imprimir hoja con el QR')}</button>
        </div>
      </div>
    </div>
  );
}

function CuestionarioConfig({ eid, est, recargar }) {
  const [c, setC] = useState(est.cuestionario || null);
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const cambiado = JSON.stringify(c) !== JSON.stringify(est.cuestionario || null);
  const guardar = async () => {
    setOcupado(true); setMsg(null);
    try { await datos.actualizarEstudio(eid, { cuestionario: c && c.preguntas.length ? c : null }); setMsg({ t: 'ok', m: tx('Cuestionario guardado. Los panelistas lo ven la próxima vez que abran una sesión; las respuestas ya cargadas no cambian.') }); recargar(); }
    catch (e) { setMsg({ t: 'error', m: textoError(e) }); }
    finally { setOcupado(false); }
  };
  return (
    <section>
      <h3 className="font-bold text-gray-800 mb-2">{tx('Cuestionario del consumidor')}</h3>
      <p className="text-sm text-gray-600 mb-2">{tx('Se puede agregar, cambiar o sacar en cualquier momento, sin borrar respuestas.')}</p>
      <EditorCuestionario valor={c} cambiar={setC} />
      <button onClick={guardar} disabled={!cambiado || ocupado || (c && !c.preguntas.length)} className={btn + ' bg-purple-600 hover:bg-purple-700 text-white mt-2'}>{ocupado ? tx('Guardando…') : tx('Guardar el cuestionario')}</button>
      <Mensaje msg={msg}/>
    </section>
  );
}

function Configuracion({ eid, est, rol, recargar, borrado, editar }) {
  const [nombre, setNombre] = useState(est.nombre);
  const [descripcion, setDescripcion] = useState(est.descripcion || '');
  const [confirmaTxt, setConfirmaTxt] = useState('');
  const [msg, setMsg] = useState(null);
  const [copiado, setCopiado] = useState(false);
  const [nResp, setNResp] = useState(null);
  const [borrarPaso, setBorrarPaso] = useState(0);   // 0 = botón; 1 = pidiendo confirmación
  const [confirmaBorrar, setConfirmaBorrar] = useState('');
  const [borrando, setBorrando] = useState(false);
  useEffect(() => { datos.contarRespuestas(eid).then(setNResp).catch(() => {}); }, [eid, borrarPaso]);
  const link = `${urlBase()}?e=${eid}`;
  const hacer = async (fn, ok) => { setMsg(null); try { await fn(); setMsg({ t: 'ok', m: ok }); await recargar(); } catch (e) { setMsg({ t: 'error', m: textoError(e) }); } };
  return (
    <div className="space-y-6 max-w-2xl">
      <Mensaje msg={msg}/>
      <section>
        <h3 className="font-bold text-gray-800 mb-2">{est.tecnica === 'formulario' ? tx('Link para responder el cuestionario') : tx('Link directo para los panelistas')}</h3>
        <p className="text-sm text-gray-600 mb-2">{tx('Abre este estudio sin pasar por la lista: para mandar por WhatsApp o mostrar el código QR en la sala.')}</p>
        <div className="flex gap-2">
          <input readOnly value={link} className={inp + ' mt-0 text-sm'} onFocus={e => e.target.select()} />
          <button onClick={() => { navigator.clipboard && navigator.clipboard.writeText(link); setCopiado(true); setTimeout(() => setCopiado(false), 1500); }}
            className={btn + ' bg-gray-100 hover:bg-gray-200 whitespace-nowrap'}>{copiado ? tx('¡Copiado!') : tx('Copiar')}</button>
        </div>
        <CodigoQR link={link} nombre={est.nombre} eid={eid} conCodigo={!!est.accesoHash} />
      </section>
      {editar && est.tecnica !== 'formulario' && <section>
        <h3 className="font-bold text-gray-800 mb-2">{tx('Editar el estudio')}</h3>
        <p className="text-sm text-gray-600 mb-2">{tx('Cambiar productos, descriptores o términos, repeticiones, panelistas y demás opciones. Se mantienen el link, el QR y el código de acceso.')}
          {nResp > 0 && <> {tx('Como ya tiene respuestas, para guardar los cambios hay que borrarlas.')}</>}</p>
        <button onClick={editar} className={btn + ' bg-purple-600 hover:bg-purple-700 text-white'}>{tx('✏️ Editar el estudio')}</button>
      </section>}
      {rol === 'super' && <section>
        <h3 className="font-bold text-gray-800 mb-2">{tx('Respaldo en GitHub')}</h3>
        <p className="text-sm text-gray-600 mb-2">{tx('Guarda este estudio en tu repositorio privado de respaldos (una carpeta con su README, las respuestas, el diseño y una copia completa).')}</p>
        <BarraGithub est={est} recargar={recargar} simple />
      </section>}
      {est.sesiones.length > 1 && <SesionesEnOrdenConfig eid={eid} est={est} recargar={recargar} />}
      {!['concurso', 'formulario'].includes(est.tecnica) && <CuestionarioConfig eid={eid} est={est} recargar={recargar} />}
      {est.tecnica !== 'formulario' && <QuienEsQuien eid={eid} est={est} rol={rol} />}
      <AccesoConfig eid={eid} est={est} recargar={recargar} />
      <section>
        <h3 className="font-bold text-gray-800 mb-2">{tx('Estado')}</h3>
        <p className="text-sm text-gray-600 mb-2">{est.activo ? tx('Activo: aparece para los panelistas y acepta respuestas.') : tx('Cerrado: no aparece para los panelistas y no acepta respuestas nuevas.')}</p>
        <button onClick={() => hacer(() => datos.actualizarEstudio(eid, { activo: !est.activo }), est.activo ? tx('Estudio cerrado.') : tx('Estudio reabierto.'))}
          className={btn + (est.activo ? ' bg-amber-500 hover:bg-amber-600 text-white' : ' bg-emerald-600 hover:bg-emerald-700 text-white')}>
          {est.activo ? tx('Cerrar estudio') : tx('Reabrir estudio')}</button>
      </section>
      <section>
        <h3 className="font-bold text-gray-800 mb-2">{tx('Nombre y descripción')}</h3>
        <p className="text-sm text-gray-600 mb-2">{tx('Se cambian sin tocar las respuestas.')}</p>
        <input className={inp + ' mt-0'} value={nombre} onChange={e => setNombre(e.target.value)} aria-label={tx('Nombre')} />
        <textarea className={inp + ' h-24 text-sm'} value={descripcion} maxLength={2000} onChange={e => setDescripcion(e.target.value)} aria-label={tx('Descripción')}
          placeholder={tx('De qué se trata el estudio: objetivo, tratamientos, quién evalúa…')} />
        <button disabled={!nombre.trim() || (nombre === est.nombre && descripcion === (est.descripcion || ''))}
          onClick={() => hacer(() => datos.actualizarEstudio(eid, { nombre: nombre.trim(), descripcion: descripcion.trim().slice(0, 2000) }), tx('Nombre y descripción guardados.'))}
          className={btn + ' bg-purple-600 hover:bg-purple-700 text-white mt-2'}>{tx('Guardar')}</button>
      </section>
      {rol === 'super' && <Compartir eid={eid} est={est} recargar={recargar} />}
      <section className="border-2 border-amber-300 rounded-xl p-4">
        <h3 className="font-bold text-amber-800 mb-2">{tx('Borrar los datos (empezar de cero)')}</h3>
        <p className="text-sm text-gray-700 mb-2">
          {tx('Borra')} <b>{tx('todas las respuestas y el progreso')}</b> {tx('de los panelistas, pero')} <b>{tx('deja el estudio')}</b> {tx('con el mismo diseño, códigos y link.')}
          {' '}{tx('Sirve para probar el panel y después usarlo de verdad.')} {nResp != null && <>{tx('Ahora hay')} <b>{nResp}</b> {nResp === 1 ? tx('respuesta guardada') : tx('respuestas guardadas')}.</>}
        </p>
        {borrarPaso === 0 ? (
          <button disabled={!nResp} onClick={() => { setConfirmaBorrar(''); setBorrarPaso(1); }}
            className={btn + ' bg-amber-500 hover:bg-amber-600 text-white'}>{tx('Borrar datos…')}</button>
        ) : (
          <div className="bg-amber-50 rounded-lg p-3 space-y-2">
            <p className="text-sm text-amber-900">{tx('⚠️ Se van a borrar')} <b>{nResp}</b> {tx('respuestas.')} <b>{tx('No se puede deshacer')}</b>{tx(': si las necesitás, descargalas antes en Resultados.')}
              {tx('Para confirmar, escribí')} <b>{tx('BORRAR')}</b>:</p>
            <div className="flex gap-2">
              <input className={inp + ' mt-0'} value={confirmaBorrar} onChange={e => setConfirmaBorrar(e.target.value)} placeholder="BORRAR" />
              <button disabled={confirmaBorrar.trim().toUpperCase() !== 'BORRAR' || borrando}
                onClick={async () => {
                  setBorrando(true); setMsg(null);
                  try { const n = await datos.borrarRespuestas(eid); setMsg({ t: 'ok', m: tx('Listo: se borraron {0} respuestas. El estudio quedó vacío y listo para usar.', n) }); setBorrarPaso(0); await recargar(); }
                  catch (e) { setMsg({ t: 'error', m: textoError(e) }); }
                  finally { setBorrando(false); }
                }}
                className={btn + ' bg-red-600 hover:bg-red-700 text-white whitespace-nowrap'}>{borrando ? tx('Borrando…') : tx('Sí, borrar los datos')}</button>
              <button onClick={() => setBorrarPaso(0)} className={btn + ' bg-gray-100 hover:bg-gray-200'}>{tx('Cancelar')}</button>
            </div>
          </div>
        )}
      </section>
      <section className="border-2 border-red-200 rounded-xl p-4">
        <h3 className="font-bold text-red-700 mb-2">{tx('Borrar estudio')}</h3>
        <p className="text-sm text-gray-700 mb-2">{tx('Borra el estudio')} <b>{tx('y todas sus respuestas')}</b>{tx('. No se puede deshacer: descargá antes los resultados.')}
          {' '}{tx('Para confirmar, escribí el nombre del estudio:')}</p>
        <div className="flex gap-2">
          <input className={inp + ' mt-0'} value={confirmaTxt} onChange={e => setConfirmaTxt(e.target.value)} placeholder={est.nombre} />
          <button disabled={confirmaTxt !== est.nombre} onClick={async () => { try { await datos.borrarEstudio(eid); borrado(); } catch (e) { setMsg({ t: 'error', m: textoError(e) }); } }}
            className={btn + ' bg-red-600 hover:bg-red-700 text-white whitespace-nowrap'}>{tx('Borrar definitivamente')}</button>
        </div>
      </section>
    </div>
  );
}

// =====================================================================
// Cuestionario (técnica "formulario"): al estilo de los formularios de Google.
// Preguntas en est.formulario.preguntas; cada envío es una respuesta R…_F_1 (ver datos.guardarFormulario).
// =====================================================================
const idRespondente = () => 'R' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
// borrador (lo que se ve en pantalla) → valores que se guardan
function valoresFormulario(preguntas, B) {
  const v = {};
  preguntas.filter(esPregunta).forEach(q => {
    const x = B[q.id], otra = String(B[q.id + OTRA] || '').replace(/\s+/g, ' ').trim().slice(0, 300);
    if (q.tipo === 'casillas') { if (Array.isArray(x) && x.length) v[q.id] = x.map(o => (o === OTRA ? otra || tx('Otra') : o)); }
    else if (q.tipo === 'cuadricula') { if (x) q.filas.forEach((_, i) => { if (x[i] != null && x[i] !== '') v[`${q.id}__${i}`] = x[i]; }); }
    else if (q.tipo === 'multiple' && x === OTRA) v[q.id] = otra || tx('Otra');
    else if (x != null && String(x).trim() !== '') v[q.id] = ['escala', 'numero'].includes(q.tipo) ? Number(x) : String(x).trim().slice(0, q.tipo === 'parrafo' ? 5000 : 500);
  });
  return v;
}

// una pregunta, para responder (o para la vista previa)
function PreguntaFormulario({ q, v, otra, set, setOtra, mal }) {
  const fila = (sel, cuadrado, txt, onClick, extra = null) => (
    <label className="flex items-center gap-3 py-1.5 cursor-pointer">
      <input type={cuadrado ? 'checkbox' : 'radio'} checked={sel} onChange={onClick} onClick={!cuadrado && sel && !q.obligatoria ? () => set(undefined) : undefined}
        className="w-5 h-5 accent-purple-600 shrink-0" name={q.id} />
      <span className="text-gray-800">{txt}</span>{extra}
    </label>);
  const campoOtra = activo => <input value={otra || ''} maxLength={300} onChange={e => setOtra(e.target.value, activo ? undefined : q.tipo === 'casillas' ? [...(v || []), OTRA] : OTRA)}
    className="flex-1 border-b-2 border-gray-200 focus:border-purple-500 outline-none px-1 py-0.5 min-w-0" aria-label={tx('Otra')} />;
  const lista = Array.isArray(v) ? v : [];
  let cuerpo;
  if (q.tipo === 'corta') cuerpo = <input value={v || ''} maxLength={500} onChange={e => set(e.target.value)} placeholder={tx('Tu respuesta')} className="w-full sm:w-2/3 border-b-2 border-gray-200 focus:border-purple-500 outline-none py-1.5" />;
  else if (q.tipo === 'parrafo') cuerpo = <textarea value={v || ''} maxLength={5000} onChange={e => set(e.target.value)} placeholder={tx('Tu respuesta')} rows={3} className="w-full border-b-2 border-gray-200 focus:border-purple-500 outline-none py-1.5 resize-y" />;
  else if (q.tipo === 'numero') cuerpo = <input type="number" inputMode="decimal" step="any" value={v ?? ''} onChange={e => set(e.target.value)} placeholder={tx('Tu respuesta')} className="w-48 border-b-2 border-gray-200 focus:border-purple-500 outline-none py-1.5" />;
  else if (q.tipo === 'fecha') cuerpo = <input type="date" value={v || ''} onChange={e => set(e.target.value)} className="border-b-2 border-gray-200 focus:border-purple-500 outline-none py-1.5" />;
  else if (q.tipo === 'desplegable') cuerpo = (
    <select value={v || ''} onChange={e => set(e.target.value || undefined)} className="border-2 border-gray-200 focus:border-purple-500 rounded-lg px-3 py-2 bg-white max-w-full">
      <option value="">{tx('Elegir')}</option>{q.opciones.map(o => <option key={o} value={o}>{o}</option>)}</select>);
  else if (q.tipo === 'multiple') cuerpo = <div>{q.opciones.map(o => <React.Fragment key={o}>{fila(v === o, false, o, () => set(o))}</React.Fragment>)}
    {q.otra && fila(v === OTRA, false, tx('Otra:'), () => set(OTRA), campoOtra(v === OTRA))}
    {!q.obligatoria && v != null && v !== '' && <button type="button" onClick={() => set(undefined)} className="text-xs text-gray-500 hover:underline mt-1">{tx('Borrar selección')}</button>}</div>;
  else if (q.tipo === 'casillas') {
    const alternar = o => set(lista.includes(o) ? lista.filter(x => x !== o) : [...lista, o]);
    cuerpo = <div>{q.opciones.map(o => <React.Fragment key={o}>{fila(lista.includes(o), true, o, () => alternar(o))}</React.Fragment>)}
      {q.otra && fila(lista.includes(OTRA), true, tx('Otra:'), () => alternar(OTRA), campoOtra(lista.includes(OTRA)))}</div>;
  } else if (q.tipo === 'escala') {
    const nums = []; for (let i = Number(q.min); i <= Number(q.max); i++) nums.push(i);
    cuerpo = (
      <div className="flex items-end gap-2 overflow-x-auto pb-1">
        {q.etqMin && <span className="text-sm text-gray-600 pb-2 shrink-0 max-w-[7rem] text-right">{q.etqMin}</span>}
        {nums.map(n => (
          <button key={n} type="button" onClick={() => set(Number(v) === n && v !== undefined && !q.obligatoria ? undefined : n)} aria-pressed={Number(v) === n && v != null}
            className={`shrink-0 w-10 h-10 sm:w-11 sm:h-11 rounded-full border-2 font-bold ${v != null && Number(v) === n ? 'bg-purple-600 border-purple-600 text-white' : 'border-gray-300 text-gray-700 hover:border-purple-400'}`}>{n}</button>))}
        {q.etqMax && <span className="text-sm text-gray-600 pb-2 shrink-0 max-w-[7rem]">{q.etqMax}</span>}
      </div>);
  } else if (q.tipo === 'cuadricula') {
    const m = v || {};
    cuerpo = (
      <div className="overflow-x-auto"><table className="text-sm">
        <thead><tr><th />{q.columnas.map(c => <th key={c} className="px-2 pb-1 font-normal text-gray-600 text-center">{c}</th>)}</tr></thead>
        <tbody>{q.filas.map((f, i) => (
          <tr key={i} className={`${i % 2 ? '' : 'bg-gray-50'} ${mal && (m[i] == null || m[i] === '') ? 'bg-red-50' : ''}`}>
            <td className="px-2 py-2 text-gray-800 pr-4">{f}</td>
            {q.columnas.map(c => <td key={c} className="text-center px-2"><input type="radio" name={`${q.id}_${i}`} checked={m[i] === c} onChange={() => set({ ...m, [i]: c })} className="w-5 h-5 accent-purple-600" aria-label={`${f}: ${c}`} /></td>)}
          </tr>))}</tbody>
      </table></div>);
  }
  return (
    <div id={'fq-' + q.id} data-pregunta={q.titulo} className={`bg-white rounded-xl border p-5 ${mal ? 'border-red-400 ring-1 ring-red-300' : 'border-gray-200'}`}>
      <p className="text-gray-900 font-medium mb-1 whitespace-pre-line">{q.titulo}{q.obligatoria && <span className="text-red-600"> *</span>}</p>
      {q.ayuda && <p className="text-sm text-gray-500 mb-2 whitespace-pre-line">{q.ayuda}</p>}
      <div className="mt-2">{cuerpo}</div>
      {mal && <p className="text-sm text-red-600 mt-2">{tx('⚠ Esta pregunta es obligatoria')}</p>}
    </div>);
}

// el cuestionario para responder, con páginas (secciones). Lo usan los que responden y la vista previa del editor.
function FormularioVista({ nombre, descripcion, preguntas, borrador, setBorrador, alEnviar, prueba = false, pie = null }) {
  const pags = paginasFormulario(preguntas);
  const [pag, setPag] = useState(0);
  const [mal, setMal] = useState([]);
  const B = borrador;
  const p = pags[Math.min(pag, pags.length - 1)];
  const set = (id, x) => { const n = { ...B }; if (x === undefined) delete n[id]; else n[id] = x; setBorrador(n); setMal(m => m.filter(y => y !== id)); };
  const falta = q => q.obligatoria && (!respondida(q, B[q.id]) || ((B[q.id] === OTRA || (Array.isArray(B[q.id]) && B[q.id].includes(OTRA))) && !String(B[q.id + OTRA] || '').trim()));
  const validar = () => {
    const f = p.preguntas.filter(falta).map(q => q.id);
    setMal(f);
    if (f.length) { const el = document.getElementById('fq-' + f[0]); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    return !f.length;
  };
  const ir = i => { setPag(i); setMal([]); window.scrollTo(0, 0); };
  const ultima = pag >= pags.length - 1;
  const hayObligatorias = preguntas.some(q => q.obligatoria);
  return (
    <div className="space-y-3" data-formulario>
      <div className="bg-white rounded-xl border border-gray-200 border-t-8 border-t-purple-600 p-5">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">{nombre}</h1>
        {descripcion && <p className="text-gray-700 mt-2 whitespace-pre-line">{descripcion}</p>}
        {hayObligatorias && <p className="text-sm text-red-600 mt-3">{tx('* Indica que la pregunta es obligatoria')}</p>}
      </div>
      {p.seccion && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <p className="bg-purple-600 text-white text-sm font-semibold px-5 py-1.5">{tx('Sección {0} de {1}', pag + 1, pags.length)}</p>
          <div className="p-5"><p className="text-xl font-bold text-gray-900">{p.seccion.titulo || tx('Sin título')}</p>
            {p.seccion.ayuda && <p className="text-gray-600 mt-1 whitespace-pre-line">{p.seccion.ayuda}</p>}</div>
        </div>)}
      {p.preguntas.map(q => <PreguntaFormulario key={q.id} q={q} v={B[q.id]} otra={B[q.id + OTRA]} mal={mal.includes(q.id)}
        set={x => set(q.id, x)} setOtra={(t, nv) => { const n = { ...B, [q.id + OTRA]: t }; if (nv !== undefined) n[q.id] = nv; setBorrador(n); setMal(m => m.filter(y => y !== q.id)); }} />)}
      {mal.length > 0 && <p className="text-sm text-red-600">{tx('Faltan responder preguntas obligatorias.')}</p>}
      <div className="flex items-center gap-3 pt-1">
        {pag > 0 && <button type="button" onClick={() => ir(pag - 1)} className="px-5 py-2 rounded-lg font-semibold border-2 border-purple-200 text-purple-700 hover:bg-purple-50">{tx('Atrás')}</button>}
        {!ultima
          ? <button type="button" onClick={() => validar() && ir(pag + 1)} className="px-5 py-2 rounded-lg font-semibold bg-purple-600 hover:bg-purple-700 text-white">{tx('Siguiente')}</button>
          : <button type="button" onClick={() => validar() && alEnviar(valoresFormulario(preguntas, B))} className="px-6 py-2 rounded-lg font-semibold bg-purple-600 hover:bg-purple-700 text-white" data-enviar-formulario>{prueba ? tx('Enviar (prueba)') : tx('Enviar')}</button>}
        {pags.length > 1 && <div className="flex-1 flex items-center gap-2 justify-end"><div className="w-24 sm:w-40 h-2 rounded-full bg-gray-200 overflow-hidden"><div className="h-full bg-purple-600" style={{ width: `${((pag + 1) / pags.length) * 100}%` }} /></div>
          <span className="text-xs text-gray-500">{tx('Página {0} de {1}', pag + 1, pags.length)}</span></div>}
      </div>
      {pie}
    </div>);
}

// pantalla de quien responde (link o QR del cuestionario)
function ResponderFormulario({ estudio, eid, volver }) {
  const F = estudio.formulario || { preguntas: [] };
  const clave = `pf_form_${eid}_${estudio.reinicio || 0}`;
  const [borrador, setB] = useState(() => LS.get(clave + '_b', {}));
  const setBorrador = b => { setB(b); LS.set(clave + '_b', b); };
  const [enviado, setEnviado] = useState(false);
  const [vuelta, setVuelta] = useState(0);
  const [error, setError] = useState('');
  const yaRespondio = LS.get(clave, 0) > 0;
  const [rid, setRid] = useState(null);              // quien aceptó el consentimiento (mismo número que su respuesta)
  const [rechazo, setRechazo] = useState(false);
  const enviar = valores => {
    setError('');
    datos.guardarFormulario(eid, { Valuador: rid || idRespondente(), valores })
      .catch(e => setError(e && e.code === 'permission-denied' ? tx('El cuestionario está cerrado: tu respuesta no se pudo guardar.') : tx('No se pudo guardar la respuesta. Revisá la conexión.')));
    LS.set(clave, LS.get(clave, 0) + 1); setBorrador({}); setEnviado(true); window.scrollTo(0, 0);
  };
  const marco = c => <div className="min-h-[calc(100vh-2.5rem)] bg-[#f0ebf8] py-6 px-3"><div className="max-w-2xl mx-auto">{c}
    {volver && <p className="text-center mt-4"><button onClick={volver} className="text-sm text-purple-700 hover:underline">{tx('← Otros estudios')}</button></p>}</div></div>;
  if (enviado || (yaRespondio && !F.otraRespuesta)) return marco(
    <div className="bg-white rounded-xl border border-gray-200 border-t-8 border-t-purple-600 p-6" data-formulario-enviado>
      <h1 className="text-2xl font-bold text-gray-900">{estudio.nombre}</h1>
      {error ? <p className="text-red-600 mt-3">{error}</p>
        : <p className="text-gray-700 mt-3 whitespace-pre-line">{enviado ? (F.confirmacion || tx('Se registró tu respuesta. ¡Gracias!')) : tx('Ya respondiste este cuestionario desde este dispositivo. ¡Gracias!')}</p>}
      {F.otraRespuesta && <button onClick={() => { setEnviado(false); setRid(null); setVuelta(v => v + 1); }} className="mt-4 text-purple-700 font-semibold hover:underline" data-otra-respuesta>{tx('Enviar otra respuesta')}</button>}
    </div>);
  if (estudio.consentimiento && !rid) return marco(<div className="bg-white rounded-xl border border-gray-200 border-t-8 border-t-purple-600 p-6">
    {rechazo ? <ConsentimientoRechazado releer={() => setRechazo(false)} />
      : <ContenidoConsentimiento estudio={estudio} rechazar={() => setRechazo(true)}
        aceptar={() => { const id = idRespondente(); setRid(id); datos.registrarConsentimiento(eid, id, versionConsentimiento(estudio.consentimiento)).catch(() => {}); window.scrollTo(0, 0); }} />}
  </div>);
  return marco(<FormularioVista key={vuelta} nombre={estudio.nombre} descripcion={estudio.descripcion} preguntas={F.preguntas} borrador={borrador} setBorrador={setBorrador} alEnviar={enviar} />);
}

// ---- editor de una pregunta
function ListaEditable({ items, cambiar, marca, nombre = tx('Opción'), minimo = 1 }) {
  const refs = useRef([]);
  const [foco, setFoco] = useState(null);
  useEffect(() => { if (foco != null && refs.current[foco]) { refs.current[foco].focus(); refs.current[foco].select(); setFoco(null); } }, [foco, items.length]);
  const poner = (i, t) => {
    const partes = t.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
    if (partes.length > 1) { const n = [...items]; n.splice(i, 1, ...partes); return cambiar(n.slice(0, 60)); }
    cambiar(items.map((x, j) => (j === i ? t : x)));
  };
  return (
    <div className="space-y-1">
      {items.map((o, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="w-5 text-center text-gray-400 shrink-0">{marca === 'n' ? `${i + 1}.` : marca}</span>
          <input value={o} maxLength={200} onChange={e => poner(i, e.target.value)} onPaste={e => { const t = e.clipboardData.getData('text'); if (/\n/.test(t.trim())) { e.preventDefault(); poner(i, t); } }}
            ref={el => { refs.current[i] = el; }}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (items.length >= 60) return; const n = [...items]; n.splice(i + 1, 0, ''); cambiar(n); setFoco(i + 1); } }}
            className="flex-1 min-w-0 border-b border-transparent hover:border-gray-200 focus:border-purple-500 outline-none py-1" aria-label={`${nombre} ${i + 1}`} />
          {items.length > minimo && <button type="button" onClick={() => cambiar(items.filter((_, j) => j !== i))} className="text-gray-400 hover:text-red-600 px-1" title={tx('Quitar')}>✕</button>}
        </div>))}
      <div className="flex items-center gap-2"><span className="w-5 text-center text-gray-300">{marca === 'n' ? `${items.length + 1}.` : marca}</span>
        <button type="button" onClick={() => { cambiar([...items, `${nombre} ${items.length + 1}`]); setFoco(items.length); }} className="text-sm text-gray-500 hover:text-purple-700 py-1" data-agregar-opcion>{tx('Agregar')} {nombre.toLowerCase()}</button></div>
    </div>);
}

function EditorPregunta({ q, set, quitar, mover, duplicar, agregarDebajo, i, n }) {
  const esSec = q.tipo === 'seccion';
  const marca = q.tipo === 'casillas' ? '☐' : q.tipo === 'desplegable' ? 'n' : '○';
  return (
    <div className={`bg-white rounded-xl border-2 ${esSec ? 'border-purple-300' : 'border-gray-200'} focus-within:border-purple-500 p-4`} data-editor-pregunta={i}>
      {esSec && <p className="text-xs font-bold text-purple-700 uppercase tracking-wide mb-1">{tx('Sección nueva · empieza otra página')}</p>}
      <div className="flex flex-col sm:flex-row gap-2">
        <textarea value={q.titulo} rows={1} maxLength={500} onChange={e => set({ ...q, titulo: e.target.value })} placeholder={esSec ? tx('Título de la sección') : tx('Pregunta')}
          className="flex-1 bg-gray-50 border-b-2 border-gray-300 focus:border-purple-500 outline-none px-3 py-2 text-base font-medium resize-y" aria-label={tx('Pregunta')} />
        <select value={q.tipo} onChange={e => set(cambiarTipo(q, e.target.value))} className="border-2 border-gray-200 rounded-lg px-2 py-2 bg-white text-sm sm:w-60" aria-label={tx('Tipo de pregunta')}>
          {TIPOS_PREGUNTA.map(([k, t]) => <option key={k} value={k}>{txSiHay(t)}</option>)}</select>
      </div>
      <input value={q.ayuda || ''} maxLength={1000} onChange={e => set({ ...q, ayuda: e.target.value })} placeholder={tx('Descripción (opcional)')}
        className="w-full mt-2 text-sm border-b border-gray-200 focus:border-purple-500 outline-none py-1" aria-label={tx('Descripción')} />
      <div className="mt-3">
        {['multiple', 'casillas', 'desplegable'].includes(q.tipo) && <>
          <ListaEditable items={q.opciones} cambiar={o => set({ ...q, opciones: o })} marca={marca} />
          {q.tipo !== 'desplegable' && (q.otra
            ? <div className="flex items-center gap-2 mt-1"><span className="w-5 text-center text-gray-400">{marca}</span><span className="flex-1 text-gray-500 border-b border-dotted py-1">{tx('Otra…')}</span>
                <button type="button" onClick={() => set({ ...q, otra: false })} className="text-gray-400 hover:text-red-600 px-1" title={tx('Quitar')}>✕</button></div>
            : <button type="button" onClick={() => set({ ...q, otra: true })} className="text-sm text-purple-700 hover:underline ml-7">{tx('o agregar “Otra”')}</button>)}
        </>}
        {q.tipo === 'escala' && (
          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2">
              <select value={q.min} onChange={e => set({ ...q, min: Number(e.target.value) })} className="border rounded px-2 py-1 bg-white" aria-label={tx('Desde')}>{[0, 1].map(x => <option key={x}>{x}</option>)}</select>
              <span>a</span>
              <select value={q.max} onChange={e => set({ ...q, max: Number(e.target.value) })} className="border rounded px-2 py-1 bg-white" aria-label={tx('Hasta')}>{[2, 3, 4, 5, 6, 7, 8, 9, 10].map(x => <option key={x}>{x}</option>)}</select>
            </div>
            <div className="flex items-center gap-2"><span className="w-6 text-gray-500">{q.min}</span><input value={q.etqMin} maxLength={60} onChange={e => set({ ...q, etqMin: e.target.value })} placeholder={tx('Etiqueta (opcional)')} className="flex-1 border-b focus:border-purple-500 outline-none py-1" /></div>
            <div className="flex items-center gap-2"><span className="w-6 text-gray-500">{q.max}</span><input value={q.etqMax} maxLength={60} onChange={e => set({ ...q, etqMax: e.target.value })} placeholder={tx('Etiqueta (opcional)')} className="flex-1 border-b focus:border-purple-500 outline-none py-1" /></div>
          </div>)}
        {q.tipo === 'cuadricula' && (
          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <div><p className="font-semibold text-gray-700 mb-1">{tx('Filas')}</p><ListaEditable items={q.filas} cambiar={f => set({ ...q, filas: f })} marca="n" nombre={tx('Fila')} /></div>
            <div><p className="font-semibold text-gray-700 mb-1">{tx('Columnas')}</p><ListaEditable items={q.columnas} cambiar={c => set({ ...q, columnas: c })} marca="○" nombre={tx('Columna')} /></div>
          </div>)}
        {['corta', 'parrafo', 'numero', 'fecha'].includes(q.tipo) && <p className="text-sm text-gray-400 border-b border-dotted w-2/3 py-1">{{ corta: tx('Texto de respuesta corta'), parrafo: tx('Texto de respuesta larga'), numero: tx('Un número'), fecha: tx('Día, mes y año') }[q.tipo]}</p>}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-1 mt-3 pt-3 border-t text-gray-500">
        <button type="button" onClick={() => mover(-1)} disabled={i === 0} className="px-2 py-1 rounded hover:bg-gray-100 disabled:opacity-30" title={tx('Subir')}>↑</button>
        <button type="button" onClick={() => mover(1)} disabled={i === n - 1} className="px-2 py-1 rounded hover:bg-gray-100 disabled:opacity-30" title={tx('Bajar')}>↓</button>
        <button type="button" onClick={duplicar} className="px-2 py-1 rounded hover:bg-gray-100" title={tx('Duplicar')}>⧉</button>
        <button type="button" onClick={quitar} className="px-2 py-1 rounded hover:bg-gray-100 hover:text-red-600" title={tx('Eliminar')} data-eliminar-pregunta>🗑</button>
        <button type="button" onClick={agregarDebajo} className="px-2 py-1 rounded hover:bg-gray-100 text-sm" title={tx('Agregar una pregunta debajo')}>{tx('＋ debajo')}</button>
        {!esSec && <label className="flex items-center gap-2 ml-3 pl-3 border-l text-sm text-gray-700 cursor-pointer">{tx('Obligatoria')}
          <input type="checkbox" checked={!!q.obligatoria} onChange={e => set({ ...q, obligatoria: e.target.checked })} className="w-4 h-4 accent-purple-600" data-obligatoria /></label>}
      </div>
    </div>);
}

// limpia y controla las preguntas antes de guardar; devuelve { preguntas } o { error }
function prepararPreguntas(lista) {
  const limpio = t => String(t || '').replace(/[ \t]+/g, ' ').trim();
  const out = [];
  for (const [i, q0] of lista.entries()) {
    const q = { ...q0, titulo: limpio(q0.titulo).slice(0, 500), ayuda: limpio(q0.ayuda).slice(0, 1000) };
    const cual = tx('la {0} {1}{2}', q.tipo === 'seccion' ? tx('sección') : tx('pregunta'), i + 1, q.titulo ? ` (“${q.titulo.slice(0, 40)}”)` : '');
    if (!q.titulo && q.tipo !== 'seccion') return { error: tx('Falta el texto de {0}.', cual) };
    for (const k of ['opciones', 'filas', 'columnas']) if (q[k]) {
      q[k] = q[k].map(x => limpio(x).slice(0, 200)).filter(Boolean);
      if (!q[k].length) return { error: tx('Falta al menos una {0} en {1}.', k === 'opciones' ? tx('opción') : k === 'filas' ? tx('fila') : tx('columna'), cual) };
      if (new Set(q[k]).size !== q[k].length) return { error: tx('Hay {0} repetidas en {1}.', k === 'filas' ? 'filas' : k === 'columnas' ? 'columnas' : 'opciones', cual) };
      if (k === 'opciones' && q.otra && q[k].includes('Otra')) return { error: tx('En {0} hay una opción “Otra” y además la casilla “Otra…”: dejá una sola.', cual) };
    }
    if (q.tipo === 'escala' && !(q.min < q.max)) return { error: tx('La escala de {0} está al revés.', cual) };
    out.push(q);
  }
  if (!out.some(esPregunta)) return { error: tx('Agregá al menos una pregunta.') };
  if (out.length > 150) return { error: tx('Como máximo 150 preguntas y secciones.') };
  if (out.filter(q => q.tipo === 'cuadricula').reduce((a, q) => a + q.filas.length, 0) + out.length > 290) return { error: tx('Demasiadas preguntas y filas de cuadrícula (máximo 290 en total).') };
  return { preguntas: out };
}

function FormFormulario({ creado, cancelar, editar = null, base = null, cambiarTecnica = null, selectorTecnica = null, embebido = false }) {
  const desde = editar || base;
  const [ini, setIni] = useState(() => {
    const e = desde && desde.est, f = (e && e.formulario) || {};
    return { nombre: base ? base.nombre : e ? e.nombre : '', descripcion: e ? e.descripcion || '' : '',
      preguntas: f.preguntas && f.preguntas.length ? JSON.parse(JSON.stringify(f.preguntas)) : [{ ...nuevaPregunta('multiple'), titulo: '' }],
      confirmacion: f.confirmacion || '', otraRespuesta: !!f.otraRespuesta, cons: (e && e.consentimiento) || null };
  });
  const [nombre, setNombre] = useState(ini.nombre);
  const [descripcion, setDescripcion] = useState(ini.descripcion);
  const [preguntas, setPreguntas] = useState(ini.preguntas);
  const [confirmacion, setConfirmacion] = useState(ini.confirmacion);
  const [otraRespuesta, setOtraRespuesta] = useState(ini.otraRespuesta);
  const [consentimiento, setConsentimiento] = useState(ini.cons);
  const [previa, setPrevia] = useState(false);
  const [borrador, setBorrador] = useState({});
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [nResp, setNResp] = useState(0);
  useEffect(() => { if (editar) datos.contarRespuestas(editar.eid).then(setNResp).catch(() => {}); }, []);
  const cambiado = JSON.stringify([nombre, descripcion, preguntas, confirmacion, otraRespuesta, consentimiento]) !== JSON.stringify([ini.nombre, ini.descripcion, ini.preguntas, ini.confirmacion, ini.otraRespuesta, ini.cons]);
  const poner = (i, q) => setPreguntas(p => p.map((x, j) => (j === i ? q : x)));
  const insertar = (i, q) => setPreguntas(p => { const n = [...p]; n.splice(i, 0, q); return n; });
  const mover = (i, d) => setPreguntas(p => { const n = [...p]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n; });
  const guardar = async () => {
    setMsg(null);
    if (!nombre.trim()) return setMsg({ t: 'error', m: tx('Poné un título al cuestionario.') });
    const r = prepararPreguntas(preguntas);
    if (r.error) return setMsg({ t: 'error', m: r.error });
    if (errorConsentimiento(consentimiento)) return setMsg({ t: 'error', m: errorConsentimiento(consentimiento) });
    const formulario = { preguntas: r.preguntas, confirmacion: confirmacion.trim().slice(0, 1000), otraRespuesta };
    setOcupado(true);
    try {
      if (editar) {
        await datos.actualizarEstudio(editar.eid, { nombre: nombre.trim(), descripcion: descripcion.trim().slice(0, 2000), formulario, consentimiento: limpiarConsentimiento(consentimiento) });
        if (embebido) { setPreguntas(r.preguntas); setIni({ nombre, descripcion, preguntas: r.preguntas, confirmacion, otraRespuesta, cons: consentimiento }); setMsg({ t: 'ok', m: tx('Cambios guardados. Quien abra el link ya ve la versión nueva.') }); }
        creado(editar.eid);
      } else {
        creado(await datos.crearEstudio({
          nombre: nombre.trim(), descripcion: descripcion.trim().slice(0, 2000), tecnica: 'formulario', formulario, consentimiento: limpiarConsentimiento(consentimiento),
          atributos: [], estructura: null, escala: 3, ordenAzar: false, sugerencias: [], napping: null, sorting: null, cata: null, concurso: null, triangular: null, cuestionario: null, ordenFijo: false, codigoAcceso: '',
          sesiones: [{ Sesion: 'F', NMuestras: 1, Vinos: [] }], panelistas: [], diseno: [], parametros: {},
        }));
      }
    } catch (e) { setMsg({ t: 'error', m: textoError(e) }); }
    finally { setOcupado(false); }
  };
  const nPreg = preguntas.filter(esPregunta).length;
  return (
    <div className="max-w-3xl mx-auto" data-form-formulario>
      {!embebido && <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-gray-800">{editar ? tx('Editar cuestionario: {0}', editar.est.nombre) : base ? tx('Duplicar cuestionario: {0}', base.est.nombre) : tx('Nuevo cuestionario')}</h2>
        <button onClick={cancelar} className="text-sm text-gray-500 hover:underline">{tx('Cancelar')}</button>
      </div>}
      {!embebido && <div className="rounded-xl border-2 border-purple-200 bg-purple-50 p-3 flex items-center justify-between gap-2 mb-4" data-tecnica-elegida="formulario">
        <span className="text-sm text-gray-600">{tx('Técnica:')} <b className="text-gray-800">{tx('Cuestionario')}</b> {tx('(como los formularios de Google)')}</span>
        {cambiarTecnica ? <button type="button" onClick={cambiarTecnica} className="text-sm text-purple-700 hover:underline shrink-0">{tx('Cambiar')}</button> : selectorTecnica}
      </div>}
      {editar && nResp > 0 && <p className="mb-3 rounded-lg bg-sky-50 text-sky-900 text-sm p-3">{tx('Ya tiene')} <b>{nResp}</b> {tx('respuesta')}{nResp === 1 ? '' : 's'}{tx('. Podés cambiar las preguntas igual, sin borrarlas.')}
        {' '}{tx('Si eliminás una pregunta, sus respuestas dejan de aparecer en el resumen y en las descargas; si cambiás el texto de una opción, las respuestas viejas quedan con el texto anterior.')}</p>}
      <div className="flex items-center gap-2 mb-3">
        <div className="inline-flex rounded-lg bg-gray-100 p-1 text-sm">
          <button type="button" onClick={() => setPrevia(false)} className={`px-3 py-1 rounded-md font-semibold ${!previa ? 'bg-white shadow text-purple-700' : 'text-gray-600'}`}>{tx('✏️ Preguntas')}</button>
          <button type="button" onClick={() => { setPrevia(true); setBorrador({}); }} className={`px-3 py-1 rounded-md font-semibold ${previa ? 'bg-white shadow text-purple-700' : 'text-gray-600'}`} data-vista-previa-formulario>{tx('👁 Vista previa')}</button>
        </div>
        <span className="text-sm text-gray-500">{tx(nPreg === 1 ? tx('1 pregunta') : '{0} preguntas', nPreg)}</span>
      </div>
      {previa ? (
        <div className="bg-[#f0ebf8] rounded-2xl p-3 sm:p-5">
          <FormularioVista key={JSON.stringify(preguntas).length} nombre={nombre || tx('Sin título')} descripcion={descripcion} preguntas={prepararPreguntas(preguntas).preguntas || preguntas.filter(q => q.titulo || q.tipo === 'seccion')}
            borrador={borrador} setBorrador={setBorrador} prueba alEnviar={v => setMsg({ t: 'ok', m: tx('Vista previa: estas respuestas no se guardan ({0} respondidas).', Object.keys(v).length) })} />
          <Mensaje msg={msg}/>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="bg-white rounded-xl border-2 border-gray-200 border-t-8 border-t-purple-600 p-4">
            <input value={nombre} maxLength={200} onChange={e => setNombre(e.target.value)} placeholder={tx('Título del cuestionario')} aria-label={tx('Título del cuestionario')}
              className="w-full text-2xl font-bold border-b-2 border-gray-200 focus:border-purple-500 outline-none py-1" />
            <textarea value={descripcion} maxLength={2000} rows={2} onChange={e => setDescripcion(e.target.value)} placeholder={tx('Descripción (la ven quienes responden)')} aria-label={tx('Descripción')}
              className="w-full mt-2 text-sm border-b border-gray-200 focus:border-purple-500 outline-none py-1 resize-y" />
          </div>
          {preguntas.map((q, i) => <EditorPregunta key={q.id} q={q} i={i} n={preguntas.length} set={x => poner(i, x)} mover={d => mover(i, d)}
            quitar={() => setPreguntas(p => p.filter((_, j) => j !== i))} duplicar={() => insertar(i + 1, duplicarPregunta(q))}
            agregarDebajo={() => insertar(i + 1, nuevaPregunta(q.tipo === 'seccion' ? 'multiple' : q.tipo))} />)}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setPreguntas(p => [...p, nuevaPregunta('multiple')])} className={btn + ' bg-white border-2 border-purple-300 text-purple-700 hover:bg-purple-50'} data-agregar-pregunta>{tx('＋ Agregar pregunta')}</button>
            <button type="button" onClick={() => setPreguntas(p => [...p, nuevaPregunta('seccion')])} className={btn + ' bg-white border-2 border-gray-200 text-gray-700 hover:bg-gray-50'} data-agregar-seccion>{tx('＋ Agregar sección (página nueva)')}</button>
          </div>
          <div className="bg-white rounded-xl border-2 border-gray-200 p-4 space-y-3 text-sm">
            <p className="font-bold text-gray-800">{tx('Opciones')}</p>
            <label className="flex items-start gap-2"><input type="checkbox" checked={otraRespuesta} onChange={e => setOtraRespuesta(e.target.checked)} className="w-4 h-4 mt-0.5" data-otra-respuesta-op />
              <span>{tx('Permitir')} <b>{tx('enviar otra respuesta')}</b> {tx('desde el mismo dispositivo (por ejemplo, una tablet en un stand o en una degustación). Si no, cada dispositivo responde una vez.')}</span></label>
            <EditorConsentimiento valor={consentimiento} cambiar={setConsentimiento} />
            <label className="block"><span className="font-semibold text-gray-700">{tx('Mensaje al terminar')}</span>
              <input value={confirmacion} maxLength={1000} onChange={e => setConfirmacion(e.target.value)} placeholder={tx('Se registró tu respuesta. ¡Gracias!')} className={inp + ' text-sm'} /></label>
            <p className="text-xs text-gray-500">{tx('Las respuestas son anónimas. Para saber quién respondió, agregá una pregunta “Nombre”. El código de acceso, el link y el QR están en Configuración.')}</p>
          </div>
        </div>)}
      {!previa && <Mensaje msg={msg}/>}
      <div className={`flex gap-2 mt-4 ${embebido ? 'sticky bottom-2' : ''}`}>
        <button onClick={guardar} disabled={ocupado || (editar && !cambiado)} className={btn + ' flex-1 bg-emerald-600 hover:bg-emerald-700 text-white py-3 shadow'} data-guardar-formulario>
          {ocupado ? tx('Guardando…') : editar ? (cambiado ? tx('Guardar los cambios') : tx('Sin cambios')) : tx('Crear y publicar el cuestionario')}</button>
      </div>
    </div>);
}

// ---- respuestas: columnas (una por pregunta; la cuadrícula, una por fila), resumen e individuales
function columnasFormulario(est) {
  const usados = new Set(['Respuesta', 'Marca temporal', 'Id']);
  const nom = t => { const b = t || tx('Pregunta'); let n = b, k = 2; while (usados.has(n)) n = `${b} (${k++})`; usados.add(n); return n; };
  const out = [];
  ((est.formulario && est.formulario.preguntas) || []).filter(esPregunta).forEach(q => {
    if (q.tipo === 'cuadricula') q.filas.forEach((f, i) => out.push({ col: nom(`${q.titulo} [${f}]`), clave: `${q.id}__${i}`, q }));
    else out.push({ col: nom(q.titulo), clave: q.id, q });
  });
  return out;
}
const textoRespuesta = v => (v == null ? '' : Array.isArray(v) ? v.join('; ') : String(v));
const fechaHora = ts => { if (!ts) return ''; const d = new Date(ts); const z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`; };
function filasFormulario(est, resp) {
  const mapa = columnasFormulario(est);
  const filas = [...resp].filter(r => r.CodigoProducto === 'FORM').sort((a, b) => String(a.ts).localeCompare(String(b.ts)))
    .map((r, i) => ({ Respuesta: i + 1, 'Marca temporal': fechaHora(r.ts), Id: r.Valuador, ...Object.fromEntries(mapa.map(m => [m.col, textoRespuesta((r.valores || {})[m.clave])])) }));
  return { filas, cols: ['Respuesta', 'Marca temporal', ...mapa.map(m => m.col), 'Id'] };
}

function Barras({ datos: d, total, color = 'bg-purple-500' }) {
  const max = Math.max(1, ...d.map(x => x[1]));
  return (
    <div className="space-y-1.5">
      {d.map(([t, n]) => (
        <div key={t} className="grid grid-cols-[minmax(0,12rem)_1fr_auto] items-center gap-2 text-sm">
          <span className="truncate text-gray-700" title={t}>{t}</span>
          <div className="h-5 bg-gray-100 rounded"><div className={`h-full rounded ${color}`} style={{ width: `${(n / max) * 100}%` }} /></div>
          <span className="text-gray-600 tabular-nums w-20 text-right">{n} <span className="text-gray-400">({total ? Math.round((n / total) * 100) : 0} %)</span></span>
        </div>))}
    </div>);
}
function ResumenPregunta({ q, resp }) {
  const vals = resp.map(r => (r.valores || {})[q.id]).filter(v => v != null && v !== '' && !(Array.isArray(v) && !v.length));
  let cuerpo;
  if (['multiple', 'desplegable', 'casillas'].includes(q.tipo)) {
    const cuenta = Object.fromEntries(q.opciones.map(o => [o, 0])); const otras = [];
    vals.forEach(v => (Array.isArray(v) ? v : [v]).forEach(x => { if (x in cuenta) cuenta[x]++; else otras.push(x); }));
    const d = Object.entries(cuenta); if (otras.length) d.push(['Otra', otras.length]);
    cuerpo = <><Barras datos={d} total={vals.length} />
      {q.tipo === 'casillas' && <p className="text-xs text-gray-400 mt-1">{tx('Se podía marcar más de una: el porcentaje es sobre quienes respondieron.')}</p>}
      {otras.length > 0 && <p className="text-xs text-gray-600 mt-2"><b>{tx('Otra:')}</b> {otras.join(' · ')}</p>}</>;
  } else if (q.tipo === 'escala') {
    const nums = []; for (let i = q.min; i <= q.max; i++) nums.push(i);
    const cuenta = Object.fromEntries(nums.map(n => [n, 0])); vals.forEach(v => { if (v in cuenta) cuenta[v]++; });
    const max = Math.max(1, ...Object.values(cuenta));
    const media = vals.length ? vals.reduce((a, b) => a + Number(b), 0) / vals.length : null;
    cuerpo = (
      <div>
        <div className="flex items-end gap-2 h-32">
          {nums.map(n => (
            <div key={n} className="flex-1 max-w-[3rem] flex flex-col items-center justify-end h-full">
              <span className="text-xs text-gray-600">{cuenta[n]}</span>
              <div className="w-full bg-purple-500 rounded-t" style={{ height: `${(cuenta[n] / max) * 80}%`, minHeight: cuenta[n] ? 2 : 0 }} />
              <span className="text-xs font-semibold text-gray-700 mt-1">{n}</span>
            </div>))}
        </div>
        <p className="text-sm text-gray-600 mt-2">{q.etqMin && <>{q.min} = {q.etqMin} · </>}{q.etqMax && <>{q.max} = {q.etqMax} · </>}{media != null && <b>{tx('Media:')} {media.toLocaleString(loc(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b>}</p>
      </div>);
  } else if (q.tipo === 'cuadricula') {
    const n = resp.filter(r => q.filas.some((_, i) => (r.valores || {})[`${q.id}__${i}`])).length;
    const celdas = q.filas.map((_, i) => q.columnas.map(c => resp.filter(r => (r.valores || {})[`${q.id}__${i}`] === c).length));
    const max = Math.max(1, ...celdas.flat());
    cuerpo = (
      <div className="overflow-x-auto"><table className="text-sm">
        <thead><tr><th />{q.columnas.map(c => <th key={c} className="px-2 pb-1 font-semibold text-gray-600 text-center">{c}</th>)}</tr></thead>
        <tbody>{q.filas.map((f, i) => <tr key={i}><td className="pr-3 py-1 text-gray-800">{f}</td>
          {celdas[i].map((k, j) => <td key={j} className="text-center px-1"><span className="inline-block w-12 rounded py-1 font-semibold" style={{ background: `rgba(147, 51, 234, ${k ? 0.12 + 0.75 * k / max : 0.04})`, color: k / max > 0.55 ? 'white' : '#374151' }}>{k}</span></td>)}</tr>)}</tbody>
      </table><p className="text-xs text-gray-400 mt-1">{tx(n === 1 ? tx('1 respuesta') : '{0} respuestas', n)}</p></div>);
  } else {
    const grupos = {}; vals.forEach(v => { const t = String(v).trim(); grupos[t] = (grupos[t] || 0) + 1; });
    const lista = Object.entries(grupos).sort((a, b) => b[1] - a[1]);
    const nums = q.tipo === 'numero' ? vals.map(Number).filter(x => !isNaN(x)) : [];
    const f = x => (Math.round(x * 100) / 100).toLocaleString(loc());
    cuerpo = <>
      {nums.length > 0 && <p className="text-sm text-gray-700 mb-2"><b>{tx('Media')} {f(nums.reduce((a, b) => a + b, 0) / nums.length)}</b> {tx('· mínimo')} {f(Math.min(...nums))} {tx('· máximo')} {f(Math.max(...nums))}</p>}
      <div className="max-h-56 overflow-auto space-y-1">{lista.map(([t, k]) => <p key={t} className="text-sm bg-gray-50 rounded px-3 py-1.5 whitespace-pre-line">{t}{k > 1 && <span className="text-gray-400"> ×{k}</span>}</p>)}</div>
    </>;
  }
  const n = q.tipo === 'cuadricula' ? null : vals.length;
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5" data-resumen-pregunta={q.titulo}>
      <p className="font-semibold text-gray-900">{q.titulo}</p>
      {n != null && <p className="text-xs text-gray-500 mb-3">{tx(n === 1 ? tx('1 respuesta') : '{0} respuestas', n)}</p>}
      {n === 0 ? <p className="text-sm text-gray-400">{tx('Todavía no hay respuestas para esta pregunta.')}</p> : cuerpo}
    </div>);
}

function RespuestasFormulario({ eid, est, editable, recargar }) {
  const [resp, setResp] = useState(null);
  const [vista, setVista] = useState('resumen');
  const [idx, setIdx] = useState(0);
  const [borrar, setBorrar] = useState(false);
  const [msg, setMsg] = useState(null);
  useEffect(() => datos.observarRespuestas(eid, r => setResp(r.filter(x => x.CodigoProducto === 'FORM').sort((a, b) => String(a.ts).localeCompare(String(b.ts)))),
    e => setMsg({ t: 'error', m: textoError(e) })), [eid]);
  if (!resp) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando…')}</p></div>;
  const preguntas = ((est.formulario && est.formulario.preguntas) || []);
  const { filas, cols } = filasFormulario(est, resp);
  const i = Math.min(idx, Math.max(0, resp.length - 1)), r = resp[i];
  const activo = async () => { setMsg(null); try { await datos.actualizarEstudio(eid, { activo: !est.activo }); recargar(); } catch (e) { setMsg({ t: 'error', m: textoError(e) }); } };
  return (
    <div className="max-w-3xl space-y-4" data-respuestas-formulario>
      <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-wrap items-center gap-3">
        <p className="text-2xl font-bold text-gray-800" data-total-respuestas>{resp.length} <span className="text-base font-semibold text-gray-600">{resp.length === 1 ? tx('respuesta') : tx('respuestas')}</span></p>
        <span className="text-xs text-emerald-600">{tx('● en vivo')}</span>
        <span className="flex-1" />
        {editable && <label className="flex items-center gap-2 text-sm cursor-pointer" title={est.activo ? tx('Tocá para dejar de aceptar respuestas') : tx('Tocá para volver a aceptar respuestas')}>
          <span className={est.activo ? 'text-emerald-700 font-semibold' : 'text-gray-500'}>{est.activo ? tx('Acepta respuestas') : tx('No acepta respuestas')}</span>
          <input type="checkbox" checked={est.activo} onChange={activo} className="w-5 h-5 accent-emerald-600" data-acepta-respuestas /></label>}
        <DescargarTabla archivo={nombreArchivo(est.nombre) + '_respuestas'} filas={filas} cols={cols} />
      </div>
      <Mensaje msg={msg}/>
      <div className="inline-flex rounded-lg bg-gray-100 p-1 text-sm">
        {[['resumen', tx('Resumen')], ['individual', tx('Individual')], ['tabla', tx('Planilla')]].map(([k, t]) => (
          <button key={k} onClick={() => setVista(k)} className={`px-3 py-1 rounded-md font-semibold ${vista === k ? 'bg-white shadow text-purple-700' : 'text-gray-600'}`}>{t}</button>))}
      </div>
      {!resp.length ? <p className="text-gray-500 bg-white rounded-xl border p-5">{tx('Todavía no hay respuestas. Compartí el link o el QR (en Configuración).')}</p>
        : vista === 'resumen' ? <div className="space-y-3">{preguntas.map(q => q.tipo === 'seccion'
            ? <p key={q.id} className="text-sm font-bold text-purple-700 uppercase tracking-wide pt-2">{q.titulo || tx('Sección')}</p>
            : <ResumenPregunta key={q.id} q={q} resp={resp} />)}</div>
        : vista === 'individual' ? (
          <div className="space-y-3" data-individual>
            <div className="bg-white rounded-xl border p-3 flex items-center gap-3">
              <button onClick={() => { setIdx(i - 1); setBorrar(false); }} disabled={i === 0} className="px-3 py-1 rounded hover:bg-gray-100 disabled:opacity-30 text-lg">‹</button>
              <span className="text-sm"><b>{i + 1}</b> {tx('de')} {resp.length}</span>
              <button onClick={() => { setIdx(i + 1); setBorrar(false); }} disabled={i >= resp.length - 1} className="px-3 py-1 rounded hover:bg-gray-100 disabled:opacity-30 text-lg">›</button>
              <span className="text-xs text-gray-500">{fechaHora(r.ts)}</span>
              <span className="flex-1" />
              {editable && (borrar
                ? <span className="flex items-center gap-2 text-sm"><span className="text-red-700">{tx('¿Borrar esta respuesta? No se puede deshacer.')}</span>
                    <button onClick={async () => { try { await datos.borrarRespuestaSuelta(eid, r.Valuador, r.Sesion, r.Orden); setBorrar(false); } catch (e) { setMsg({ t: 'error', m: textoError(e) }); } }} className="px-2 py-1 rounded bg-red-600 text-white font-semibold">{tx('Sí, borrar')}</button>
                    <button onClick={() => setBorrar(false)} className="px-2 py-1 rounded bg-gray-100">{tx('No')}</button></span>
                : <button onClick={() => setBorrar(true)} className="text-sm text-red-700 hover:underline" data-borrar-respuesta>{tx('🗑 Borrar')}</button>)}
            </div>
            {preguntas.map(q => q.tipo === 'seccion'
              ? <p key={q.id} className="text-sm font-bold text-purple-700 uppercase tracking-wide pt-2">{q.titulo || tx('Sección')}</p>
              : <div key={q.id} className="bg-white rounded-xl border p-4">
                  <p className="font-semibold text-gray-900 mb-1">{q.titulo}</p>
                  {q.tipo === 'cuadricula'
                    ? <table className="text-sm">{q.filas.map((f, k) => <tr key={k}><td className="pr-4 text-gray-600">{f}</td><td className="font-medium">{(r.valores || {})[`${q.id}__${k}`] || '—'}</td></tr>)}</table>
                    : <p className="text-gray-800 whitespace-pre-line">{textoRespuesta((r.valores || {})[q.id]) || <span className="text-gray-400">{tx('Sin respuesta')}</span>}</p>}
                </div>)}
          </div>)
        : <div className="overflow-auto max-h-[70vh] border rounded-xl bg-white" style={{ maxWidth: 'calc(100vw - 3rem)' }}>
            <table className="text-sm whitespace-nowrap" data-planilla-formulario>
              <thead className="bg-gray-100 sticky top-0"><tr>{cols.filter(c => c !== 'Id').map(c => <th key={c} className="p-2 text-left max-w-[16rem] truncate" title={c}>{c}</th>)}</tr></thead>
              <tbody>{filas.map(f => <tr key={f.Id} className="border-t">{cols.filter(c => c !== 'Id').map(c => <td key={c} className="p-2 max-w-[16rem] truncate" title={f[c]}>{f[c]}</td>)}</tr>)}</tbody>
            </table></div>}
    </div>);
}

// =====================================================================
// TDS y TCATA: la evaluación con cronómetro (panelista) y el análisis con curvas (sin Shiny; ver temporal.js)
// =====================================================================
const COLORES_CURVAS = ['#7c3aed', '#db2777', '#0891b2', '#ea580c', '#16a34a', '#ca8a04', '#2563eb', '#dc2626', '#0d9488', '#9333ea', '#65a30d', '#c026d3', '#475569', '#b45309', '#0284c7', '#be123c'];
const esTemporal = t => t === 'tds' || t === 'tcata' || t === 'ti';   // con cronómetro (TI tiene su propio análisis: ver más abajo)
const r2 = x => Math.round(x * 100) / 100;

function EvaluacionTemporal({ modo, atributos, duracion = 60, fin = 'libre', valores, cambiar, faltan = [] }) {
  const previo = valores._reg || null;
  const [estado, setEstado] = useState(previo ? 'terminado' : 'listo');
  const [ahora, setAhora] = useState(0);
  const [activos, setActivos] = useState([]);     // TDS: [dominante]; TCATA: marcados
  const t0 = useRef(0), ev = useRef({ t: [], a: [], on: [] }), act = useRef([]);
  const transcurrido = () => r2((performance.now() - t0.current) / 1000);
  const terminar = () => {
    const dur = Math.min(duracion, transcurrido());
    const reg = { dur, t: ev.current.t, a: ev.current.a };
    if (modo === 'tcata') reg.on = ev.current.on;
    setEstado('terminado'); cambiar('_reg', reg);
  };
  useEffect(() => {
    if (estado !== 'corriendo') return;
    const id = setInterval(() => { const s = transcurrido(); setAhora(s); if (s >= duracion) terminar(); }, 100);
    return () => clearInterval(id);
  }, [estado]);
  const empezar = () => { t0.current = performance.now(); ev.current = { t: [], a: [], on: [] }; act.current = []; setActivos([]); setAhora(0); setEstado('corriendo'); cambiar('_reg', undefined); };
  const tocar = a => {
    if (estado !== 'corriendo') return;
    const t = Math.min(duracion, transcurrido());
    if (modo === 'tds') {
      if (act.current[0] === a) return;
      act.current = [a];
    } else {
      const on = !act.current.includes(a);
      act.current = on ? [...act.current, a] : act.current.filter(x => x !== a);
      ev.current.on.push(on);
    }
    ev.current.t.push(t); ev.current.a.push(a);
    setActivos(act.current);
  };
  const repetir = () => { setEstado('listo'); setActivos([]); setAhora(0); cambiar('_reg', undefined); };
  const esTds = modo === 'tds';
  const conBoton = !(modo === 'tcata' && fin === 'fijo');
  return (
    <div data-temporal={modo}>
      {estado === 'listo' && (
        <div className="text-white mb-4">
          <p className="font-bold text-lg">{esTds ? tx('Sensación dominante en el tiempo') : tx('Todo lo que percibís, en el tiempo')}</p>
          <p className="text-purple-100 text-sm mt-1">{esTds
            ? <>{tx('Llevá la muestra a la boca y tocá')} <b>{tx('Empezar')}</b>{tx('. En cada momento tocá la sensación')} <b>{tx('dominante')}</b>{tx(': la que más te llama la atención en ese instante. Podés cambiarla cuantas veces quieras. Cuando ya no sientas nada, tocá')} <b>{tx('Terminar')}</b>.</>
            : <>{tx('Llevá la muestra a la boca y tocá')} <b>{tx('Empezar')}</b>{tx('. Marcá')} <b>{tx('todas')}</b> {tx('las sensaciones que percibís y desmarcalas cuando dejes de percibirlas.')} {fin === 'fijo' ? <>{tx('Termina sola a los')} {duracion} {tx('segundos.')}</> : <>{tx('Cuando ya no sientas nada, tocá')} <b>{tx('Terminar')}</b>.</>}</>}</p>
          <button type="button" onClick={empezar} className="mt-4 w-full bg-emerald-500 hover:bg-emerald-600 text-white font-black text-xl py-4 rounded-xl shadow-lg" data-empezar>▶ {tx('Empezar')}</button>
        </div>)}
      {estado === 'corriendo' && (
        <div className="flex items-center gap-3 mb-4">
          <span className="text-white font-black text-3xl tabular-nums w-24" data-cronometro>{Math.floor(ahora)} s</span>
          <div className="flex-1 h-3 bg-white/20 rounded-full overflow-hidden"><div className="h-full bg-emerald-400" style={{ width: `${Math.min(100, (ahora / duracion) * 100)}%` }} /></div>
          {conBoton && <button type="button" onClick={terminar} className="bg-red-500 hover:bg-red-600 text-white font-bold px-5 py-3 rounded-xl" data-terminar>■ {tx('Terminar')}</button>}
        </div>)}
      {estado === 'terminado' && (
        <div className="mb-4 rounded-xl bg-emerald-500/20 border-2 border-emerald-300/60 p-4 text-white flex flex-wrap items-center gap-3" data-registrado>
          <span className="text-2xl">✓</span>
          <span className="flex-1">{tx('Registrado:')} {(valores._reg && valores._reg.t.length) || 0} {esTds ? tx('cambios de sensación dominante') : tx('marcas')} {tx('en {0} s.', Math.round((valores._reg && valores._reg.dur) || 0))}
            {esTds && valores._reg && !valores._reg.t.length && <b className="text-amber-200"> {tx('No elegiste ninguna sensación.')}</b>}</span>
          <button type="button" onClick={repetir} className="text-sm underline text-purple-100 hover:text-white" data-repetir-temporal>↺ {tx('Repetir esta muestra')}</button>
        </div>)}
      <div className={`grid grid-cols-2 sm:grid-cols-3 gap-3 ${estado === 'corriendo' ? '' : 'opacity-60'}`}>
        {atributos.map(a => {
          const on = activos.includes(a);
          return (
            <button key={a} type="button" onClick={() => tocar(a)} disabled={estado !== 'corriendo'} data-atributo-temporal={a} aria-pressed={on}
              className={`min-h-[4rem] rounded-xl border-2 px-3 py-3 font-bold text-base sm:text-lg transition select-none ${on ? 'bg-yellow-400 border-yellow-300 text-gray-900 shadow-lg scale-[1.02]' : 'bg-white/10 border-white/40 text-white'} ${estado === 'corriendo' ? 'active:scale-95' : 'cursor-default'}`}>
              {esTds ? '' : on ? '☑ ' : '☐ '}{a}</button>);
        })}
      </div>
    </div>);
}

// ---- gráfico de curvas (SVG), con línea que sigue al mouse
function GraficoCurvas({ x, series, yMin = 0, yMax = 1, lineas = [], xFormato = v => v, xTitulo = '', alto = 320, pct = true, fy = null, yTitulo = '', bandas = [] }) {
  const [hover, setHover] = useState(null);
  const W = 760, H = alto, m = { l: yTitulo ? 58 : 48, r: 26, t: 12, b: 38 };
  const X = i => m.l + (i / (x.length - 1)) * (W - m.l - m.r);
  const Y = v => m.t + (1 - (v - yMin) / (yMax - yMin)) * (H - m.t - m.b);
  const ticksY = []; const paso = (yMax - yMin) > 0.6 ? 0.2 : 0.1; for (let v = Math.ceil(yMin / paso) * paso; v <= yMax + 1e-9; v += paso) ticksY.push(Math.round(v * 100) / 100);
  const ticksX = [0, 0.25, 0.5, 0.75, 1].map(f => Math.round(f * (x.length - 1)));
  const camino = (vals, desde = 0, hasta = vals.length - 1) => vals.slice(desde, hasta + 1).map((v, j) => `${j ? 'L' : 'M'}${X(desde + j).toFixed(1)},${Y(v).toFixed(1)}`).join('');
  const tramos = s => { // tramos significativos (más gruesos) para las comparaciones
    if (!s.sig) return [];
    const out = []; let ini = null;
    s.sig.forEach((g, i) => { if (g && ini == null) ini = i; if ((!g || i === s.sig.length - 1) && ini != null) { out.push([ini, g ? i : i - 1]); ini = null; } });
    return out;
  };
  const mover = e => { const r = e.currentTarget.getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W; const i = Math.round(((px - m.l) / (W - m.l - m.r)) * (x.length - 1)); setHover(i >= 0 && i < x.length ? i : null); };
  const f = v => (fy ? fy(v) : pct ? `${Math.round(v * 100)} %` : v.toFixed(2));
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto select-none" onMouseMove={mover} onMouseLeave={() => setHover(null)} role="img">
        {ticksY.map(v => <g key={v}><line x1={m.l} x2={W - m.r} y1={Y(v)} y2={Y(v)} stroke={v === 0 ? '#9ca3af' : '#e5e7eb'} /><text x={m.l - 6} y={Y(v) + 4} textAnchor="end" fontSize="11" fill="#6b7280">{fy ? fy(v) : pct ? `${Math.round(v * 100)}%` : v}</text></g>)}
        {yTitulo && <text transform={`translate(12 ${(H - m.b + m.t) / 2}) rotate(-90)`} textAnchor="middle" fontSize="11" fill="#374151">{yTitulo}</text>}
        {bandas.map(b => <path key={'b' + b.nombre} d={camino(b.alto) + b.bajo.map((v, j) => `L${X(b.bajo.length - 1 - j).toFixed(1)},${Y(b.bajo[b.bajo.length - 1 - j]).toFixed(1)}`).join('') + 'Z'} fill={b.color} fillOpacity=".12" stroke="none" />)}
        {ticksX.map(i => <text key={i} x={X(i)} y={H - m.b + 16} textAnchor="middle" fontSize="11" fill="#6b7280">{xFormato(x[i])}</text>)}
        {xTitulo && <text x={(W + m.l) / 2} y={H - 4} textAnchor="middle" fontSize="11" fill="#374151">{xTitulo}</text>}
        {lineas.map((l, k) => <g key={k}><line x1={m.l} x2={W - m.r} y1={Y(l.y)} y2={Y(l.y)} stroke={l.color || '#6b7280'} strokeDasharray={l.guiones || '5 4'} /><text x={W - m.r - 4} y={Y(l.y) - 4} textAnchor="end" fontSize="10.5" fill={l.color || '#6b7280'}>{l.etiqueta}</text></g>)}
        {series.map(s => <path key={s.nombre} d={camino(s.valores)} fill="none" stroke={s.color} strokeWidth={s.sig ? 1.2 : 2.2} strokeOpacity={s.sig ? 0.45 : 1} strokeLinejoin="round" />)}
        {series.map(s => tramos(s).map(([a, b]) => <path key={s.nombre + a} d={camino(s.valores, Math.max(0, a - (a === b ? 1 : 0)), b)} fill="none" stroke={s.color} strokeWidth="4" strokeLinecap="round" />))}
        {hover != null && <line x1={X(hover)} x2={X(hover)} y1={m.t} y2={H - m.b} stroke="#111827" strokeOpacity=".3" />}
      </svg>
      {hover != null && (
        <div className="absolute top-2 left-14 bg-white/95 border rounded-lg shadow px-3 py-2 text-xs pointer-events-none max-h-[85%] overflow-hidden">
          <p className="font-semibold text-gray-700 mb-1">{xFormato(x[hover])}</p>
          {[...series].sort((a, b) => b.valores[hover] - a.valores[hover]).slice(0, 10).map(s => <p key={s.nombre} className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: s.color }} />{s.nombre}: <b>{f(s.valores[hover])}</b>{s.sig && s.sig[hover] ? ' *' : ''}</p>)}
        </div>)}
      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-xs">
        {series.map(s => <span key={s.nombre} className="flex items-center gap-1.5"><span className="w-4 h-1 rounded inline-block" style={{ background: s.color }} />{s.nombre}</span>)}
      </div>
    </div>);
}

// registros temporales de un estudio, unidos al diseño (vino, repetición)
function registrosTemporales(priv, resp) {
  const info = {}; priv.filas.forEach(d => { info[`${d.Valuador}_${d.Sesion}_${d.Orden}`] = d; });
  return resp.filter(r => r.valores && r.valores.dur != null && Array.isArray(r.valores.t)).map(r => {
    const d = info[`${r.Valuador}_${r.Sesion}_${r.Orden}`] || {};
    return { ...r.valores, Sesion: r.Sesion, Valuador: r.Valuador, Orden: r.Orden, CodigoProducto: r.CodigoProducto, vino: d.NombreProducto || r.CodigoProducto, Rep: d.Rep || '', ts: r.ts };
  });
}
function filasTemporal(est, priv, resp, nombres = {}) {
  const modo = est.tecnica, filas = [];
  registrosTemporales(priv, resp).sort((a, b) => ordenNatural(a.Sesion, b.Sesion) || ordenNatural(a.Valuador, b.Valuador) || a.Orden - b.Orden).forEach(r => {
    const [w0, w1] = ventana(r, modo === 'tds');
    const ivs = intervalos(r, modo);
    const base = { Estudio: est.nombre, Sesion: r.Sesion, Valuador: r.Valuador, Nombre: nombres[r.Valuador] || '', Orden: r.Orden, NombreProducto: r.vino, Rep: r.Rep, CodigoProducto: r.CodigoProducto, DuracionTotal: r2(r.dur) };
    if (!ivs.length) filas.push({ ...base, Atributo: '', Inicio: '', Fin: '', Duracion: '', InicioEstd: '', FinEstd: '' });
    ivs.forEach(iv => filas.push({ ...base, Atributo: iv.a, Inicio: r2(iv.ini), Fin: r2(iv.fin), Duracion: r2(iv.fin - iv.ini),
      InicioEstd: w1 > w0 ? Math.round(1000 * Math.max(0, (iv.ini - w0) / (w1 - w0))) / 1000 : '', FinEstd: w1 > w0 ? Math.round(1000 * Math.min(1, (iv.fin - w0) / (w1 - w0))) / 1000 : '' }));
  });
  return filas;
}
const COLS_TEMPORAL = est => ['Estudio', 'Sesion', 'Valuador', ...(est.conNombre || est.ordenFijo ? ['Nombre'] : []), 'Orden', 'NombreProducto', 'Rep', 'CodigoProducto', 'DuracionTotal', 'Atributo', 'Inicio', 'Fin', 'Duracion', 'InicioEstd', 'FinEstd'];

function AnalisisTemporal({ eid, est, priv }) {
  const modo = est.tecnica, esTds = modo === 'tds';
  const [resp, setResp] = useState(null);
  const [msg, setMsg] = useState(null);
  const [estd, setEstd] = useState(esTds);
  const [suave, setSuave] = useState(true);
  const [vista, setVista] = useState('curvas');
  const [vA, setVA] = useState(''), [vB, setVB] = useState('');
  const [ocultos, setOcultos] = useState([]);
  const [alfa, setAlfa] = useState(0.05);
  useEffect(() => datos.observarRespuestas(eid, setResp, e => setMsg({ t: 'error', m: textoError(e) })), [eid]);
  const regs = useMemo(() => (resp ? registrosTemporales(priv, resp) : []), [resp]);
  const vinos = useMemo(() => { const P = priv.parametros || {}; const usados = [...new Set(regs.map(r => r.vino))]; return [...(P.vinos || []).filter(v => usados.includes(v)), ...usados.filter(v => !(P.vinos || []).includes(v))]; }, [regs]);
  if (!resp) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando respuestas…')}</p></div>;
  const attrs = est.atributos;
  const color = Object.fromEntries(attrs.map((a, i) => [a, COLORES_CURVAS[i % COLORES_CURVAS.length]]));
  const tMax = Math.max(1, ...(est.temporal && est.temporal.duracion ? [est.temporal.duracion] : []), ...regs.map(r => Number(r.dur) || 0));
  const opc = { estandarizar: estd, puntos: 101, tMax };
  const k = suave ? 7 : 1;
  const xFmt = v => (estd ? `${Math.round(v * 100)}%` : `${Math.round(v * 10) / 10} s`.replace('.', decSep()));
  const xTit = estd ? tx('Tiempo estandarizado (del primer toque al final)') : tx('Segundos desde “Empezar”');
  const visibles = attrs.filter(a => !ocultos.includes(a));
  const A = vA || vinos[0] || '', B = vB || vinos[1] || '';
  const res = resumen(regs, attrs, modo);
  return (
    <div className="space-y-5" data-analisis-temporal={modo}>
      <Mensaje msg={msg}/>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="text-xs text-emerald-600">{tx('● en vivo')}</span>
        <span className="text-gray-600"><b>{regs.length}</b> {tx('evaluaciones de')} {priv.filas.length}</span>
        <div className="inline-flex rounded-lg bg-gray-100 p-1">
          {[['curvas', esTds ? tx('Curvas TDS') : tx('Curvas TCATA')], ['comparar', tx('Comparar dos productos')], ['tabla', tx('Tabla')]].map(([v, t]) =>
            <button key={v} onClick={() => setVista(v)} className={`px-3 py-1 rounded-md font-semibold ${vista === v ? 'bg-white shadow text-purple-700' : 'text-gray-600'}`}>{t}</button>)}
        </div>
        {vista !== 'tabla' && <>
          <label className="flex items-center gap-1"><input type="checkbox" checked={estd} onChange={e => setEstd(e.target.checked)} /> {tx('Tiempo estandarizado')}</label>
          <label className="flex items-center gap-1"><input type="checkbox" checked={suave} onChange={e => setSuave(e.target.checked)} /> {tx('Suavizar')}</label>
        </>}
        <span className="ml-auto"><BotonShiny eid={eid} tecnica={modo} setMsg={setMsg}/></span>
      </div>
      {!regs.length ? <p className="text-gray-500 border-2 border-dashed rounded-xl p-8 text-center">{tx('Todavía no hay evaluaciones.')}</p> : <>
      {vista !== 'tabla' && (
        <div className="flex flex-wrap gap-1.5 text-xs">
          {attrs.map(a => <button key={a} onClick={() => setOcultos(o => (o.includes(a) ? o.filter(x => x !== a) : [...o, a]))}
            className={`px-2 py-1 rounded-full border flex items-center gap-1 ${ocultos.includes(a) ? 'opacity-40 border-gray-200' : 'border-gray-300'}`}><span className="w-2.5 h-2.5 rounded-full" style={{ background: color[a] }} />{a}</button>)}
          <span className="text-gray-400 self-center ml-1">{tx('tocá un atributo para ocultarlo o mostrarlo')}</span>
        </div>)}
      {vista === 'curvas' && vinos.map(v => {
        const rv = regs.filter(r => r.vino === v);
        const c = curvas(rv, attrs, modo, opc);
        const niv = nivelesTDS(attrs.length, c.n);
        const yMax = Math.max(0.4, Math.min(1, Math.ceil(Math.max(...visibles.map(a => Math.max(...c.prop[a])), niv.ps || 0) * 10 + 0.5) / 10));
        return (
          <div key={v} className="border rounded-2xl p-4" data-curvas-vino={v}>
            <h3 className="font-bold text-gray-800">{v} <span className="text-sm font-normal text-gray-500">· {c.n} {tx('evaluaciones')}</span></h3>
            <GraficoCurvas x={c.x} xFormato={xFmt} xTitulo={xTit} yMax={yMax}
              series={visibles.map(a => ({ nombre: a, color: color[a], valores: suavizar(c.prop[a], k) }))}
              lineas={esTds && c.n ? [{ y: niv.p0, etiqueta: `azar (1/${attrs.length})`, color: '#9ca3af' }, { y: niv.ps, etiqueta: tx('significación (α = 0,05)'), color: '#111827' }] : []} />
          </div>);
      })}
      {vista === 'curvas' && <p className="text-xs text-gray-500">{esTds
        ? <>{tx('Tasa de dominancia: porcentaje de evaluaciones en que cada atributo es el dominante en cada instante. Por encima de la línea negra, la dominancia es mayor que la que se esperaría por azar (Pineau et al., 2009: P₀ = 1/k atributos; Pₛ = P₀ + 1,645·√(P₀(1−P₀)/n)). En TDS se acostumbra estandarizar el tiempo de cada evaluación, del primer toque al final.')}</>
        : <>{tx('Proporción de citación: porcentaje de evaluaciones en que cada atributo estaba marcado en cada instante (Castura, Antúnez, Giménez y Ares, 2016).')}</>}</p>}
      {vista === 'comparar' && (() => {
        if (vinos.length < 2) return <p className="text-gray-500">{tx('Hacen falta al menos dos productos con evaluaciones.')}</p>;
        const cA = curvas(regs.filter(r => r.vino === A), attrs, modo, opc), cB = curvas(regs.filter(r => r.vino === B), attrs, modo, opc);
        const cmp = comparar(cA, cB, attrs, modo, alfa);
        const lim = Math.max(0.3, Math.min(1, Math.ceil(Math.max(...visibles.map(a => Math.max(...cmp[a].d.map(Math.abs)))) * 10 + 0.5) / 10));
        return (
          <div className="border rounded-2xl p-4 space-y-3" data-comparar>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <select value={A} onChange={e => setVA(e.target.value)} className="border rounded px-2 py-1">{vinos.map(v => <option key={v}>{v}</option>)}</select>
              <span className="text-gray-500">{tx('menos')}</span>
              <select value={B} onChange={e => setVB(e.target.value)} className="border rounded px-2 py-1">{vinos.map(v => <option key={v}>{v}</option>)}</select>
              <label className="ml-3">α <select value={alfa} onChange={e => setAlfa(Number(e.target.value))} className="border rounded px-1 py-0.5">{[0.1, 0.05, 0.01].map(x => <option key={x} value={x}>{x}</option>)}</select></label>
              <span className="text-gray-500">({cA.n} {tx('y')} {cB.n} {tx('evaluaciones)')}</span>
            </div>
            {A === B ? <p className="text-gray-500">{tx('Elegí dos productos distintos.')}</p> : <>
              <GraficoCurvas x={cA.x} xFormato={xFmt} xTitulo={xTit} yMin={-lim} yMax={lim}
                series={visibles.map(a => ({ nombre: a, color: color[a], valores: suavizar(cmp[a].d, k), sig: cmp[a].sig }))}
                lineas={[{ y: 0, etiqueta: '', color: '#6b7280', guiones: '0' }]} />
              <p className="text-xs text-gray-500">{tx('Diferencia de')} {esTds ? tx('dominancia') : tx('citación')}{tx(': por encima de 0, el atributo aparece más en')} {A}{tx('; por debajo, más en')} {B}{tx('. Los tramos gruesos son los instantes con diferencia significativa')}
                ({esTds ? tx('prueba z de dos proporciones') : tx('prueba exacta de Fisher')}, α = {alfa}{tx(', sin corrección por comparaciones múltiples).')}</p>
              <p className="text-sm"><b>{tx('Con diferencias significativas:')}</b> {attrs.filter(a => cmp[a].algun).join(', ') || tx('ninguno')}</p>
            </>}
          </div>);
      })()}
      {vista === 'tabla' && (() => {
        const porVino = Object.fromEntries(vinos.map(v => [v, resumen(regs.filter(r => r.vino === v), attrs, modo)]));
        return (
          <div className="overflow-x-auto" data-tabla-temporal>
            <table className="text-sm border">
              <thead className="bg-gray-100"><tr><th className="p-2 text-left">{tx('Atributo')}</th>{vinos.map(v => <th key={v} className="p-2 text-center">{v}<br/><span className="font-normal text-xs text-gray-500">n = {porVino[v].n}</span></th>)}<th className="p-2 text-center">{tx('Todos')}</th></tr></thead>
              <tbody>{attrs.map(a => <tr key={a} className="border-t"><td className="p-2 font-medium"><span className="inline-block w-2.5 h-2.5 rounded-full mr-1.5" style={{ background: color[a] }} />{a}</td>
                {[...vinos.map(v => porVino[v]), res].map((R, i) => { const o = R.porAtributo[a]; return <td key={i} className="p-2 text-center tabular-nums">{Math.round(o.fracMedia * 100)} %<span className="text-xs text-gray-400"> · {Math.round(o.pVeces * 100)} %</span></td>; })}</tr>)}</tbody>
            </table>
            <p className="text-xs text-gray-500 mt-2">{tx('Primer número: porcentaje medio del tiempo en que el atributo fue')} {esTds ? tx('dominante (tiempo estandarizado)') : tx('marcado')}{tx('. Segundo: porcentaje de evaluaciones en que')} {esTds ? tx('fue dominante al menos una vez') : tx('se marcó al menos una vez')}.</p>
          </div>);
      })()}
      </>}
    </div>);
}

function ResultadosTemporal({ eid, est, priv }) {
  const [filas, setFilas] = useState(null), [curv, setCurv] = useState(null);
  const [msg, setMsg] = useState(null);
  useEffect(() => { (async () => {
    try {
      const [resp, nombres] = await Promise.all([datos.respuestasEstudio(eid), est.conNombre || est.ordenFijo ? datos.nombresPanelistas(eid) : {}]);
      setFilas(filasTemporal(est, priv, resp, nombres));
      const regs = registrosTemporales(priv, resp), modo = est.tecnica, out = [];
      [...new Set(regs.map(r => r.vino))].forEach(v => [true, false].forEach(estd => {
        const c = curvas(regs.filter(r => r.vino === v), est.atributos, modo, { estandarizar: estd, puntos: 101, tMax: Math.max(1, (est.temporal && est.temporal.duracion) || 0, ...regs.map(r => r.dur)) });
        c.x.forEach((x, i) => est.atributos.forEach(a => out.push({ Producto: v, Tiempo: estd ? 'estandarizado' : 'segundos', x: estd ? Math.round(x * 100) / 100 : r2(x), Atributo: a, Proporcion: Math.round(c.prop[a][i] * 10000) / 10000, n: c.n })));
      }));
      setCurv(out);
    } catch (e) { setMsg({ t: 'error', m: textoError(e) }); }
  })(); }, [eid]);
  const base = nombreArchivo(est.nombre);
  return (
    <div className="space-y-5 max-w-3xl">
      <Mensaje msg={msg}/>
      {!filas ? <p className="text-gray-500">{tx('Cargando…')}</p> : <>
        <div className="border rounded-2xl p-4">
          <h3 className="font-bold text-gray-800">{tx('Intervalos: una fila por')} {est.tecnica === 'tds' ? tx('período de dominancia') : tx('período marcado')}</h3>
          <p className="text-sm text-gray-600 mb-3">{tx('Para cada evaluación (panelista, producto, repetición): el atributo, cuándo empezó y terminó en segundos y en tiempo estandarizado (0 a 1).')} {filas.length} {tx('filas.')}</p>
          <DescargarTabla archivo={base + '_intervalos'} filas={filas} cols={COLS_TEMPORAL(est)} />
        </div>
        <div className="border rounded-2xl p-4">
          <h3 className="font-bold text-gray-800">{tx('Curvas')}</h3>
          <p className="text-sm text-gray-600 mb-3">{tx('La proporción de')} {est.tecnica === 'tds' ? tx('dominancia') : tx('citación')} {tx('de cada atributo en 101 puntos del tiempo, por producto, estandarizado y en segundos: sirve para hacer los gráficos en Excel o en R.')}</p>
          {curv && <DescargarTabla archivo={base + '_curvas'} filas={curv} cols={['Producto', 'Tiempo', 'x', 'Atributo', 'Proporcion', 'n']} />}
        </div>
        <p className="text-sm text-gray-500">{tx('Las curvas, las comparaciones y la tabla resumen se ven en')} <b>{tx('Análisis en vivo')}</b>. {tx('El análisis completo en R (paquete tempR: bandas de confianza, band plot, comparaciones entre productos, parámetros con ANOVA, trayectorias e informe) se abre con el botón de abajo; también acepta el CSV de intervalos.')}</p>
        <BotonShiny eid={eid} tecnica={est.tecnica} setMsg={setMsg}/>
      </>}
    </div>);
}

// =====================================================================
// Ranking: análisis en vivo, resultados e informe
// =====================================================================
const pIgual = v => { const t = fP(v); return /^[<>≤≥]/.test(t) ? 'p ' + t : 'p = ' + t; };
const COLORES_INTENSIDAD = ['#dbeafe', '#bfdbfe', '#93c5fd', '#60a5fa', '#3b82f6', '#2563eb', '#1d4ed8', '#1e40af', '#1e3a8a', '#172554', '#0f172a', '#020617'];
const coloresRanking = (est, k) => (est.ranking && est.ranking.tipo === 'intensidad' ? Array.from({ length: k }, (_, i) => COLORES_INTENSIDAD[Math.round(i * (COLORES_INTENSIDAD.length - 1) / Math.max(1, k - 1))]) : COLORES_RANGO);
const COLORES_RANGO = ['#15803d', '#65a30d', '#ca8a04', '#ea580c', '#dc2626', '#9f1239', '#7c3aed', '#4338ca', '#0369a1', '#0f766e', '#475569', '#1f2937'];
const productosRanking = priv => { const P = priv.parametros || {}; return P.vinos && P.vinos.length ? P.vinos : [...new Set(priv.filas.map(f => f.NombreProducto))]; };
const lecturaRanking = est => (est.ranking && est.ranking.tipo === 'intensidad'
  ? tx('1 = menos {0}. Un rango medio más alto indica más {0}.', est.ranking.atributo || tx('intensidad'))
  : tx('1 = la que más gusta. Un rango medio más bajo indica una muestra más preferida.'));

function AnalisisRanking({ eid, est, priv }) {
  const [resp, setResp] = useState(null);
  const [msg, setMsg] = useState(null);
  const [sesion, setSesion] = useState('');
  useEffect(() => datos.observarRespuestas(eid, setResp, e => setMsg({ t: 'error', m: textoError(e) })), [eid]);
  if (!resp) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando respuestas…')}</p></div>;
  const prods = productosRanking(priv);
  const bloques = bloquesRanking(priv, resp).filter(b => !sesion || b.Sesion === sesion);
  const A = analizarRanking(bloques, prods);
  const orden = [...prods].sort((a, b) => (A.suma[a] - A.suma[b]) || ordenNatural(a, b));
  const sig = A.p != null && A.p <= 0.05;
  const k = prods.length, COL = coloresRanking(est, k);
  return (
    <div className="space-y-6" data-analisis-ranking>
      <Mensaje msg={msg}/>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="text-gray-700"><b>{A.b}</b> {A.b === 1 ? tx('ranking completo') : tx('rankings completos')} · <b>{k}</b> {tx('muestras')}</span>
        <span className="text-xs text-emerald-600">● {tx('en vivo')}</span>
        {est.sesiones.length > 1 && <select value={sesion} onChange={e => setSesion(e.target.value)} className="border-2 border-gray-200 rounded-lg px-2 py-1">
          <option value="">{tx('Todas las sesiones')}</option>{est.sesiones.map(s => <option key={s.Sesion} value={s.Sesion}>{tx('Sesión')} {s.Sesion}</option>)}</select>}
      </div>
      {A.b < 2 ? <p className="text-gray-500 border-2 border-dashed rounded-xl p-8 text-center">{tx('Hacen falta al menos 2 rankings completos.')}</p> : <>
        <div className={`rounded-2xl p-4 ${sig ? 'bg-emerald-50 border border-emerald-200' : 'bg-gray-50 border'}`} data-friedman>
          <p className="text-lg font-bold text-gray-800">{sig ? tx('Hay diferencias entre las muestras') : tx('No se encontraron diferencias entre las muestras')}</p>
          <p className="text-sm text-gray-700">{tx('Test de Friedman: χ² = {0}, {1} gl, {2}', fx(A.chi2), A.gl, pIgual(A.p))}{sig ? tx('. Las muestras con distinta letra difieren (diferencia mínima entre sumas de rangos: {0}).', fx(A.dms)) : '.'}</p>
        </div>
        <div className="overflow-x-auto">
          <table className="text-sm border w-full" data-tabla-ranking>
            <thead className="bg-gray-100"><tr>
              <th className="p-2 text-left">{tx('Muestra')}</th><th className="p-2 text-center">{tx('Suma de rangos')}</th><th className="p-2 text-center">{tx('Rango medio')}</th>{sig && <th className="p-2 text-center">{tx('Grupo')}</th>}
              <th className="p-2 text-left min-w-[260px]">{tx('Cuántas veces quedó en cada lugar')}</th></tr></thead>
            <tbody>{orden.map(p => (
              <tr key={p} className="border-t">
                <td className="p-2 font-semibold">{p}</td>
                <td className="p-2 text-center tabular-nums">{A.suma[p]}</td>
                <td className="p-2 text-center tabular-nums">{fmt(A.media[p], 2)}</td>
                {sig && <td className="p-2 text-center font-bold text-purple-700">{A.letras[p]}</td>}
                <td className="p-2"><div className="flex h-6 rounded overflow-hidden">{A.dist[p].map((c, i) => c > 0 && (
                  <div key={i} title={tx('{0}.º lugar: {1} veces', i + 1, c)} className="flex items-center justify-center text-[11px] font-semibold" style={{ width: `${c / A.b * 100}%`, background: COL[i % COL.length], color: est.ranking && est.ranking.tipo === 'intensidad' && i < k / 2 ? '#1e3a8a' : '#fff' }}>{c / A.b >= 0.08 ? c : ''}</div>))}</div></td>
              </tr>))}</tbody>
          </table>
          <div className="flex flex-wrap gap-3 text-xs text-gray-600 mt-2">{Array.from({ length: k }, (_, i) => <span key={i}><span className="inline-block w-3 h-3 rounded-sm align-middle mr-1" style={{ background: COL[i % COL.length] }} />{tx('{0}.º', i + 1)}</span>)}</div>
          <p className="text-xs text-gray-500 mt-2">{lecturaRanking(est)} {tx('Friedman sobre los rankings completos (un bloque por panelista y sesión); comparaciones de a pares de las sumas de rangos según la ISO 8587 (z, α = 0,05).')}</p>
        </div>
        <details className="text-sm">
          <summary className="cursor-pointer text-purple-700 font-semibold">{tx('Comparaciones de a pares')}</summary>
          <table className="text-sm border mt-2"><thead className="bg-gray-100"><tr><th className="p-2 text-left">{tx('Par')}</th><th className="p-2">{tx('Diferencia de sumas')}</th><th className="p-2">p</th></tr></thead>
            <tbody>{A.pares.map(q => <tr key={q.a + q.b} className="border-t"><td className="p-2">{q.a} – {q.b}</td><td className="p-2 text-center tabular-nums">{q.dif}</td>
              <td className={`p-2 text-center tabular-nums ${q.p <= 0.05 ? 'font-bold text-emerald-700' : 'text-gray-500'}`}>{fP(q.p)}</td></tr>)}</tbody></table>
        </details>
      </>}
    </div>);
}

function filasRanking(est, priv, resp, nombres = {}) {
  return bloquesRanking(priv, resp).sort((a, b) => ordenNatural(a.Sesion, b.Sesion) || ordenNatural(a.Valuador, b.Valuador))
    .flatMap(b => Object.entries(b.rangos).sort((x, y) => x[1] - y[1]).map(([p, r]) => ({ Estudio: est.nombre, Sesion: b.Sesion, Valuador: b.Valuador, Nombre: nombres[b.Valuador] || '', NombreProducto: p, CodigoProducto: b.codigos[p], Rango: r })));
}
const COLS_RANKING = est => ['Estudio', 'Sesion', 'Valuador', ...(est.conNombre ? ['Nombre'] : []), 'NombreProducto', 'CodigoProducto', 'Rango'];

function ResultadosRanking({ eid, est, priv }) {
  const [x, setX] = useState(null);
  const [msg, setMsg] = useState(null);
  useEffect(() => { (async () => {
    try {
      const [resp, nombres] = await Promise.all([datos.respuestasEstudio(eid), est.conNombre ? datos.nombresPanelistas(eid) : {}]);
      const prods = productosRanking(priv);
      const ancho = bloquesRanking(priv, resp).filter(b => prods.every(p => b.rangos[p])).sort((a, b) => ordenNatural(a.Sesion, b.Sesion) || ordenNatural(a.Valuador, b.Valuador))
        .map(b => ({ Valuador: b.Valuador, Sesion: b.Sesion, ...Object.fromEntries(prods.map(p => [p, b.rangos[p]])) }));
      setX({ largo: filasRanking(est, priv, resp, nombres), ancho, prods });
    } catch (e) { setMsg({ t: 'error', m: textoError(e) }); }
  })(); }, [eid]);
  const base = nombreArchivo(est.nombre);
  const codigoR = `# matriz: una fila por panelista y sesión, una columna por muestra (rangos)
d <- read.csv("${base}_matriz.csv", check.names = FALSE)
m <- as.matrix(d[, -(1:2)])
friedman.test(m)
colSums(m)   # suma de rangos de cada muestra`;
  return (
    <div className="space-y-5 max-w-3xl">
      <Mensaje msg={msg}/>
      {!x ? <p className="text-gray-500">{tx('Cargando…')}</p> : <>
        <div className="border rounded-2xl p-4">
          <h3 className="font-bold text-gray-800">{tx('Rangos: una fila por muestra')}</h3>
          <p className="text-sm text-gray-600 mb-3">{tx('Panelista, sesión, muestra, código y el lugar en que la puso. {0} filas.', x.largo.length)} {lecturaRanking(est)}</p>
          <DescargarTabla archivo={base + '_rangos'} filas={x.largo} cols={COLS_RANKING(est)} />
        </div>
        <div className="border rounded-2xl p-4">
          <h3 className="font-bold text-gray-800">{tx('Matriz para R')}</h3>
          <p className="text-sm text-gray-600 mb-3">{tx('Una fila por panelista y sesión (solo rankings completos) y una columna por muestra: es el formato de friedman.test.')}</p>
          <DescargarTabla archivo={base + '_matriz'} filas={x.ancho} cols={['Valuador', 'Sesion', ...x.prods]} />
          <pre className="bg-gray-900 text-gray-100 text-xs rounded-lg p-3 overflow-auto mt-3">{codigoR}</pre>
        </div>
      </>}
    </div>);
}

// =====================================================================
// Tiempo-intensidad (TI): una barra de 0 a 10 que el panelista mueve mientras prueba la muestra (ver ti.js)
// =====================================================================
const NOMBRES_PARAM_TI = () => ({ Imax: tx('Intensidad máxima'), Timax: tx('Tiempo al máximo (s)'), Tini: tx('Inicio (s)'), Ttot: tx('Tiempo total (s)'), Duracion: tx('Duración (s)'), Area: tx('Área bajo la curva'), Plateau: tx('Plateau (s)'), Td: tx('Td: empieza a bajar (s)') });
const fmtTI = v => (v == null || !isFinite(v) ? '—' : (Math.round(v * 10) / 10).toLocaleString(loc()));

// barra vertical: se toca o se arrastra; también con las flechas del teclado
function BarraIntensidad({ valor, cambiar, activa }) {
  const ref = useRef(null), apretado = useRef(false);
  const desde = e => { const r = ref.current.getBoundingClientRect(); const v = (1 - (e.clientY - r.top) / r.height) * ESCALA_TI; cambiar(Math.max(0, Math.min(ESCALA_TI, Math.round(v * 10) / 10))); };
  const abajo = e => { if (!activa) return; apretado.current = true; try { e.currentTarget.setPointerCapture(e.pointerId); } catch {} desde(e); };
  const mover = e => { if (activa && apretado.current) desde(e); };
  const soltar = () => { apretado.current = false; };
  const tecla = e => { if (!activa) return; const d = { ArrowUp: 0.5, ArrowRight: 0.5, ArrowDown: -0.5, ArrowLeft: -0.5, PageUp: 2, PageDown: -2 }[e.key]; if (d != null) { e.preventDefault(); cambiar(Math.max(0, Math.min(ESCALA_TI, Math.round((valor + d) * 10) / 10))); } else if (e.key === 'Home' || e.key === '0') { e.preventDefault(); cambiar(0); } };
  const alto = `${(valor / ESCALA_TI) * 100}%`;
  return (
    <div className="flex items-stretch justify-center gap-3 select-none">
      <div className="flex flex-col justify-between text-right text-white/90 text-sm py-1 w-28 sm:w-36">
        <span className="font-semibold">{tx('Extremadamente intenso')}</span><span className="text-white/60">{tx('Moderado')}</span><span className="font-semibold">{tx('Nada')}</span>
      </div>
      <div ref={ref} role="slider" tabIndex={0} aria-label={tx('Intensidad')} aria-valuemin={0} aria-valuemax={ESCALA_TI} aria-valuenow={valor}
        onPointerDown={abajo} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar} onKeyDown={tecla} data-barra-ti
        className={`relative w-24 sm:w-28 h-[46vh] min-h-[260px] max-h-[420px] rounded-2xl border-2 overflow-hidden focus:outline-none focus:ring-4 focus:ring-yellow-300/60 ${activa ? 'border-white/70 bg-white/10 cursor-pointer' : 'border-white/30 bg-white/5 opacity-60'}`}
        style={{ touchAction: 'none' }}>
        {Array.from({ length: 11 }, (_, i) => <div key={i} className="absolute left-0 right-0 border-t border-white/20" style={{ bottom: `${i * 10}%` }} />)}
        <div className="absolute left-0 right-0 bottom-0 bg-gradient-to-t from-yellow-500 to-yellow-300" style={{ height: alto }} />
        <div className="absolute left-0 right-0 h-1.5 bg-white shadow" style={{ bottom: `calc(${alto} - 3px)` }} />
      </div>
      <div className="flex flex-col justify-center w-16 sm:w-20"><span className="text-white font-black text-4xl tabular-nums" data-valor-ti>{fmtTI(valor)}</span></div>
    </div>);
}

function EvaluacionTI({ atributos, duracion = 60, fin = 'libre', valores, cambiar }) {
  const hechos = valores._ti || {};
  const actual = atributos.find(a => !hechos[a]);
  const [estado, setEstado] = useState('listo');
  const [ahora, setAhora] = useState(0);
  const [nivel, setNivel] = useState(0);
  const t0 = useRef(0), ev = useRef({ t: [0], y: [0] }), nivelRef = useRef(0);
  const transcurrido = () => r2((performance.now() - t0.current) / 1000);
  const guardar = nuevo => { cambiar('_ti', nuevo); cambiar('_reg', atributos.every(a => nuevo[a]) ? { ti: nuevo } : undefined); };
  const terminar = () => {
    const dur = Math.min(duracion, transcurrido());
    const reg = { dur, t: ev.current.t.filter(t => t <= dur), y: ev.current.y.slice(0, ev.current.t.filter(t => t <= dur).length) };
    setEstado('listo'); setNivel(0); nivelRef.current = 0;
    guardar({ ...hechos, [actual]: reg });
  };
  useEffect(() => {
    if (estado !== 'corriendo') return;
    const id = setInterval(() => { const s = transcurrido(); setAhora(s); if (s >= duracion) terminar(); }, 100);
    return () => clearInterval(id);
  }, [estado, actual]);
  const empezar = () => { t0.current = performance.now(); ev.current = { t: [0], y: [0] }; nivelRef.current = 0; setNivel(0); setAhora(0); setEstado('corriendo'); cambiar('_reg', undefined); };
  const mover = v => {
    if (estado !== 'corriendo') return;
    nivelRef.current = v; setNivel(v);
    const t = Math.min(duracion, transcurrido()), T = ev.current.t, Y = ev.current.y, k = T.length - 1;
    if (Y[k] === v) return;
    if (t - T[k] < 0.1 && k > 0) { Y[k] = v; if (Y[k] === Y[k - 1]) { T.pop(); Y.pop(); } }
    else { T.push(t); Y.push(v); }
  };
  const repetir = a => { const n = { ...hechos }; delete n[a]; guardar(n); setEstado('listo'); };
  const varios = atributos.length > 1;
  return (
    <div data-ti>
      {atributos.filter(a => hechos[a]).length > 0 && (
        <div className="space-y-2 mb-4">
          {atributos.filter(a => hechos[a]).map(a => { const p = parametros(hechos[a]); return (
            <div key={a} className="rounded-xl bg-emerald-500/20 border-2 border-emerald-300/60 px-4 py-2 text-white flex flex-wrap items-center gap-3" data-ti-registrado={a}>
              <span className="text-xl">✓</span>
              <span className="flex-1"><b>{a}</b>: {tx('máximo {0} a los {1} s · {2} s en total', fmtTI(p.Imax), fmtTI(p.Timax), fmtTI(hechos[a].dur))}</span>
              {estado !== 'corriendo' && <button type="button" onClick={() => repetir(a)} className="text-sm underline text-purple-100 hover:text-white" data-repetir-ti={a}>↺ {tx('Repetir')}</button>}
            </div>); })}
        </div>)}
      {actual ? <>
        <p className="text-white font-bold text-lg">{varios ? tx('Atributo {0} de {1}:', atributos.indexOf(actual) + 1, atributos.length) : tx('Intensidad en el tiempo:')} <span className="text-yellow-300" data-ti-atributo>{actual}</span></p>
        {estado === 'listo' && <>
          <p className="text-purple-100 text-sm mt-1">{Object.keys(hechos).length > 0 && <>{tx('Volvé a probar la muestra para este atributo.')} </>}
            {tx('Llevá la muestra a la boca y tocá')} <b>{tx('Empezar')}</b>{tx('. Mové la barra según la intensidad que sentís en cada momento: subila cuando aumenta y bajala cuando disminuye.')} {fin === 'fijo' ? tx('Termina sola a los {0} segundos.', duracion) : <>{tx('Cuando ya no sientas nada, bajala a 0 y tocá')} <b>{tx('Terminar')}</b>.</>}</p>
          <button type="button" onClick={empezar} className="mt-4 mb-4 w-full bg-emerald-500 hover:bg-emerald-600 text-white font-black text-xl py-4 rounded-xl shadow-lg" data-empezar>▶ {tx('Empezar')}</button>
        </>}
        {estado === 'corriendo' && (
          <div className="flex items-center gap-3 my-4">
            <span className="text-white font-black text-3xl tabular-nums w-24" data-cronometro>{Math.floor(ahora)} s</span>
            <div className="flex-1 h-3 bg-white/20 rounded-full overflow-hidden"><div className="h-full bg-emerald-400" style={{ width: `${Math.min(100, (ahora / duracion) * 100)}%` }} /></div>
            {fin !== 'fijo' && <button type="button" onClick={terminar} className="bg-red-500 hover:bg-red-600 text-white font-bold px-5 py-3 rounded-xl" data-terminar>■ {tx('Terminar')}</button>}
          </div>)}
        <BarraIntensidad valor={nivel} cambiar={mover} activa={estado === 'corriendo'} />
      </> : <p className="text-white font-semibold">{varios ? tx('Listo: registraste todos los atributos de esta muestra.') : tx('Listo: registraste esta muestra.')}</p>}
    </div>);
}

// ---- análisis
function filasTI(est, priv, resp, nombres = {}) {
  return registrosTI(priv, resp).sort((a, b) => ordenNatural(a.Sesion, b.Sesion) || ordenNatural(a.Valuador, b.Valuador) || a.Orden - b.Orden || est.atributos.indexOf(a.atributo) - est.atributos.indexOf(b.atributo)).map(r => {
    const p = parametros(r);
    return { Estudio: est.nombre, Sesion: r.Sesion, Valuador: r.Valuador, Nombre: nombres[r.Valuador] || '', Orden: r.Orden, NombreProducto: r.vino, Rep: r.Rep, CodigoProducto: r.CodigoProducto, Atributo: r.atributo,
      ...Object.fromEntries(PARAMETROS_TI.map(k => [k, p[k] == null ? '' : r2(p[k])])), DuracionRegistro: r2(r.dur) };
  });
}
const COLS_TI = est => ['Estudio', 'Sesion', 'Valuador', ...(est.conNombre || est.ordenFijo ? ['Nombre'] : []), 'Orden', 'NombreProducto', 'Rep', 'CodigoProducto', 'Atributo', ...PARAMETROS_TI, 'DuracionRegistro'];
const tMaxTI = (est, regs) => Math.max(1, (est.temporal && est.temporal.duracion) || 0, ...regs.map(r => r.dur));
const productosTI = (priv, regs) => { const P = priv.parametros || {}; const usados = [...new Set(regs.map(r => r.vino))]; return [...(P.vinos || []).filter(v => usados.includes(v)), ...usados.filter(v => !(P.vinos || []).includes(v))]; };
// tabla de parámetros: medias por producto, letras (LSD de Fisher) y p de la ANOVA
function tablaParametrosTI(regs, prods, params = ['Imax', 'Timax', 'Ttot', 'Area', 'Plateau']) {
  const pr = regs.map(r => ({ r, p: parametros(r) }));
  return Object.fromEntries(params.map(k => [k, anovaLSD(pr.map(({ r, p }) => ({ producto: r.vino, panelista: r.Valuador, valor: p[k] })).filter(f => prods.includes(f.producto)))]));
}

function AnalisisTI({ eid, est, priv }) {
  const [resp, setResp] = useState(null);
  const [msg, setMsg] = useState(null);
  const [attr, setAttr] = useState(est.atributos[0]);
  const [vista, setVista] = useState('curvas');
  const [individual, setIndividual] = useState('');
  const [banda, setBanda] = useState(false);
  useEffect(() => datos.observarRespuestas(eid, setResp, e => setMsg({ t: 'error', m: textoError(e) })), [eid]);
  const todos = useMemo(() => (resp ? registrosTI(priv, resp) : []), [resp]);
  if (!resp) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando respuestas…')}</p></div>;
  const regs = todos.filter(r => r.atributo === attr);
  const prods = productosTI(priv, todos);
  const color = Object.fromEntries(prods.map((v, i) => [v, COLORES_CURVAS[i % COLORES_CURVAS.length]]));
  const tMax = tMaxTI(est, todos);
  const xFmt = v => `${Math.round(v)} s`;
  const fy = v => fmtTI(v * ESCALA_TI);
  const nEval = new Set(resp.filter(r => r.valores && r.valores.ti).map(r => `${r.Valuador}_${r.Sesion}_${r.Orden}`)).size;
  const NP = NOMBRES_PARAM_TI();
  return (
    <div className="space-y-5" data-analisis-ti>
      <Mensaje msg={msg}/>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="text-xs text-emerald-600">● {tx('en vivo')}</span>
        <span className="text-gray-600">{tx('{0} evaluaciones de {1}', nEval, priv.filas.length)}</span>
        {est.atributos.length > 1 && <label className="flex items-center gap-1">{tx('Atributo')} <select value={attr} onChange={e => setAttr(e.target.value)} className="border rounded px-2 py-1" data-atributo-ti>{est.atributos.map(a => <option key={a}>{a}</option>)}</select></label>}
        <div className="inline-flex rounded-lg bg-gray-100 p-1">
          {[['curvas', tx('Curvas')], ['parametros', tx('Parámetros')], ['panelistas', tx('Curvas por panelista')]].map(([v, t]) =>
            <button key={v} onClick={() => setVista(v)} data-vista-ti={v} className={`px-3 py-1 rounded-md font-semibold ${vista === v ? 'bg-white shadow text-purple-700' : 'text-gray-600'}`}>{t}</button>)}
        </div>
      </div>
      {!regs.length ? <p className="text-gray-500 border-2 border-dashed rounded-xl p-8 text-center">{tx('Todavía no hay evaluaciones.')}</p> : <>
      {vista === 'curvas' && (() => {
        const cs = Object.fromEntries(prods.map(v => [v, curvaMedia(regs.filter(r => r.vino === v), tMax)]));
        const yMax = Math.min(1, Math.max(0.4, Math.ceil(Math.max(...prods.map(v => Math.max(...cs[v].media.map((m, i) => m + (banda ? cs[v].de[i] : 0))))) / ESCALA_TI * 5 + 0.2) / 5));
        const x = cs[prods[0]].x;
        return (
          <div className="border rounded-2xl p-4" data-curvas-ti>
            <div className="flex flex-wrap items-center gap-3 mb-1">
              <h3 className="font-bold text-gray-800">{tx('{0}: curva media por producto', attr)}</h3>
              <label className="flex items-center gap-1 text-sm ml-auto"><input type="checkbox" checked={banda} onChange={e => setBanda(e.target.checked)} /> {tx('Mostrar ± 1 desvío')}</label>
            </div>
            <GraficoCurvas x={x} xFormato={xFmt} xTitulo={tx('Segundos desde “Empezar”')} yTitulo={tx('Intensidad (0 a 10)')} yMax={yMax} fy={fy}
              series={prods.map(v => ({ nombre: `${v} (n = ${cs[v].n})`, color: color[v], valores: cs[v].media.map(m => m / ESCALA_TI) }))}
              bandas={banda ? prods.map(v => ({ nombre: v, color: color[v], alto: cs[v].media.map((m, i) => Math.min(ESCALA_TI, m + cs[v].de[i]) / ESCALA_TI), bajo: cs[v].media.map((m, i) => Math.max(0, m - cs[v].de[i]) / ESCALA_TI) })) : []} />
            <p className="text-xs text-gray-500 mt-2">{tx('Promedio de las curvas individuales en cada instante (después de que un panelista toca Terminar, su intensidad cuenta como 0). El promedio suaviza las diferencias de forma entre panelistas: mirá también los parámetros y las curvas por panelista.')}</p>
          </div>);
      })()}
      {vista === 'parametros' && (() => {
        const T = tablaParametrosTI(regs, prods, PARAMETROS_TI);
        return (
          <div className="overflow-x-auto" data-parametros-ti>
            <table className="text-sm border">
              <thead className="bg-gray-100"><tr><th className="p-2 text-left">{tx('Parámetro')}</th>{prods.map(v => <th key={v} className="p-2 text-center"><span className="inline-block w-2.5 h-2.5 rounded-full mr-1" style={{ background: color[v] }} />{v}</th>)}<th className="p-2 text-center">F</th><th className="p-2 text-center">p</th></tr></thead>
              <tbody>{PARAMETROS_TI.map(k => { const A = T[k], sig = A.p != null && A.p <= 0.05; return (
                <tr key={k} className="border-t"><td className="p-2 font-medium">{NP[k]}</td>
                  {prods.map(v => <td key={v} className="p-2 text-center tabular-nums">{A.media[v] == null ? '—' : fmtTI(A.media[v])}{sig && A.letras[v] ? <sup className="ml-0.5 text-purple-700 font-bold">{A.letras[v]}</sup> : null}</td>)}
                  <td className="p-2 text-center tabular-nums">{A.F == null ? '—' : fx(A.F)}</td><td className={`p-2 text-center tabular-nums ${sig ? 'font-bold text-emerald-700' : 'text-gray-500'}`}>{fP(A.p)}</td></tr>); })}</tbody>
            </table>
            <p className="text-xs text-gray-500 mt-2">{tx('Medias de los parámetros de cada curva individual. ANOVA con producto y panelista; cuando p ≤ 0,05, los productos con distinta letra difieren (LSD de Fisher, α = 0,05). Plateau: tiempo alrededor del máximo con al menos el 90 % de la intensidad máxima; Td: cuando la intensidad empieza a bajar de ese nivel. Área en unidades de intensidad × segundo. Inicio y tiempo total se miden solo en las curvas que pasaron de 0.')}</p>
          </div>);
      })()}
      {vista === 'panelistas' && (() => {
        const v = individual || prods[0];
        const rv = regs.filter(r => r.vino === v).sort((a, b) => ordenNatural(a.Valuador, b.Valuador));
        const x = curvaMedia([], tMax).x;
        const pans = [...new Set(rv.map(r => r.Valuador))];
        const cp = Object.fromEntries(pans.map((p, i) => [p, COLORES_CURVAS[i % COLORES_CURVAS.length]]));
        const med = curvaMedia(rv, tMax);
        return (
          <div className="border rounded-2xl p-4" data-individuales-ti>
            <div className="flex flex-wrap items-center gap-2 mb-1 text-sm">
              <h3 className="font-bold text-gray-800">{tx('{0}: curvas individuales de', attr)}</h3>
              <select value={v} onChange={e => setIndividual(e.target.value)} className="border rounded px-2 py-1">{prods.map(p => <option key={p}>{p}</option>)}</select>
            </div>
            <GraficoCurvas x={x} xFormato={xFmt} xTitulo={tx('Segundos desde “Empezar”')} yTitulo={tx('Intensidad (0 a 10)')} yMax={1} fy={fy}
              series={[...rv.map(r => ({ nombre: `${r.Valuador}${r.Rep && Number(r.Rep) > 1 ? ' · ' + tx('rep. {0}', r.Rep) : ''}`, color: cp[r.Valuador], valores: x.map(s => (s <= r.dur ? valorEn(r, s) : 0) / ESCALA_TI) })),
                { nombre: tx('Media'), color: '#111827', valores: med.media.map(m => m / ESCALA_TI) }]} />
            <p className="text-xs text-gray-500 mt-2">{tx('Cada panelista tiene su “firma”: su forma propia de curva. Sirve para ver quién no siguió la consigna (por ejemplo, una barra que nunca vuelve a 0) antes de sacar conclusiones.')}</p>
          </div>);
      })()}
      </>}
    </div>);
}

function ResultadosTI({ eid, est, priv }) {
  const [filas, setFilas] = useState(null), [curv, setCurv] = useState(null), [crudos, setCrudos] = useState(null);
  const [msg, setMsg] = useState(null);
  useEffect(() => { (async () => {
    try {
      const [resp, nombres] = await Promise.all([datos.respuestasEstudio(eid), est.conNombre || est.ordenFijo ? datos.nombresPanelistas(eid) : {}]);
      setFilas(filasTI(est, priv, resp, nombres));
      const regs = registrosTI(priv, resp), prods = productosTI(priv, regs), tMax = tMaxTI(est, regs), out = [], raw = [];
      est.atributos.forEach(a => prods.forEach(v => { const c = curvaMedia(regs.filter(r => r.atributo === a && r.vino === v), tMax); if (!c.n) return;
        c.x.forEach((x, i) => out.push({ Atributo: a, Producto: v, Segundo: r2(x), IntensidadMedia: r2(c.media[i]), Desvio: r2(c.de[i]), n: c.n })); }));
      regs.forEach(r => r.t.forEach((t, i) => raw.push({ Estudio: est.nombre, Sesion: r.Sesion, Valuador: r.Valuador, Nombre: nombres[r.Valuador] || '', NombreProducto: r.vino, Rep: r.Rep, CodigoProducto: r.CodigoProducto, Atributo: r.atributo, Segundo: t, Intensidad: r.y[i] })));
      setCurv(out); setCrudos(raw);
    } catch (e) { setMsg({ t: 'error', m: textoError(e) }); }
  })(); }, [eid]);
  const base = nombreArchivo(est.nombre);
  return (
    <div className="space-y-5 max-w-3xl">
      <Mensaje msg={msg}/>
      {!filas ? <p className="text-gray-500">{tx('Cargando…')}</p> : <>
        <div className="border rounded-2xl p-4">
          <h3 className="font-bold text-gray-800">{tx('Parámetros: una fila por curva')}</h3>
          <p className="text-sm text-gray-600 mb-3">{tx('Para cada evaluación (panelista, producto, repetición) y atributo: intensidad máxima, tiempo al máximo, inicio, tiempo total, duración, área, plateau y Td. Es la tabla para hacer la ANOVA en R o en Excel. {0} filas.', filas.length)}</p>
          <DescargarTabla archivo={base + '_parametros'} filas={filas} cols={COLS_TI(est)} />
        </div>
        <div className="border rounded-2xl p-4">
          <h3 className="font-bold text-gray-800">{tx('Curvas medias')}</h3>
          <p className="text-sm text-gray-600 mb-3">{tx('Intensidad media y desvío de cada producto y atributo en 121 instantes: sirve para hacer los gráficos en Excel o en R.')}</p>
          {curv && <DescargarTabla archivo={base + '_curvas'} filas={curv} cols={['Atributo', 'Producto', 'Segundo', 'IntensidadMedia', 'Desvio', 'n']} />}
        </div>
        <div className="border rounded-2xl p-4">
          <h3 className="font-bold text-gray-800">{tx('Registros completos')}</h3>
          <p className="text-sm text-gray-600 mb-3">{tx('Cada movimiento de la barra: segundo e intensidad desde ese momento (la intensidad se mantiene hasta el siguiente movimiento).')}</p>
          {crudos && <DescargarTabla archivo={base + '_registros'} filas={crudos} cols={['Estudio', 'Sesion', 'Valuador', ...(est.conNombre || est.ordenFijo ? ['Nombre'] : []), 'NombreProducto', 'Rep', 'CodigoProducto', 'Atributo', 'Segundo', 'Intensidad']} />}
        </div>
        <p className="text-sm text-gray-500">{tx('Las curvas, los parámetros con su ANOVA y las curvas por panelista se ven en')} <b>{tx('Análisis en vivo')}</b>{tx('; no hace falta Shiny.')}</p>
      </>}
    </div>);
}

// =====================================================================
// Dúo-trío, tétrada e igual-diferente (ver diferencia.js). La triangular sigue con sus propios componentes.
// =====================================================================
const esDiferencia = t => t === 'duotrio' || t === 'tetrada' || t === 'igualdif';
// textos de cada prueba de diferencia (función: se arma en el idioma elegido)
const TEXTO_DIF = () => ({
  duotrio: { como: <>{tx('Cada panelista recibe, por cada par,')} <b>{tx('una muestra de referencia (R) y dos muestras con códigos')}</b>{tx(': una es igual a la referencia. Marca cuál (elección forzada). Por azar acierta 1 de cada 2.')}</>,
    calc: true, ayudaPan: tx('Conviene un múltiplo de 4 (referencia balanceada) o de 2 (referencia constante).'), mult: ref => (ref ? 2 : 4) },
  tetrada: { como: <>{tx('Cada panelista recibe, por cada par,')} <b>{tx('cuatro muestras con códigos')}</b>{tx(': dos de una muestra y dos de la otra. Tiene que formar los dos pares de muestras iguales. Por azar acierta 1 de cada 3,')}
    {' '}{tx('pero necesita')} <b>{tx('menos panelistas que la triangular')}</b> {tx('para detectar la misma diferencia sensorial (Ennis, 2012).')}</>, calc: true, ayudaPan: tx('Conviene un múltiplo de 6, para que los 6 órdenes salgan la misma cantidad de veces.'), mult: () => 6 },
  igualdif: { como: <>{tx('Cada panelista recibe, por cada par,')} <b>{tx('dos pares de muestras')}</b>{tx(': uno con la misma muestra dos veces y otro con una de cada. Para cada par dice si son')} <b>{tx('iguales o distintas')}</b>.
    {' '}{tx('Sirve cuando las muestras son intensas o cansadoras y conviene probar pocas.')}</>, calc: false, ayudaPan: tx('Conviene un múltiplo de 4.'), mult: () => 4 },
});

function FormDiferencia({ tipo, creado, cancelar, editar = null, base = null, cambiarTecnica = null, selectorTecnica = null }) {
  const info = INFO_DIF[tipo], T = TEXTO_DIF()[tipo];
  const desde = editar || base;
  const ini = useMemo(() => {
    if (!desde) return { nombre: '', descripcion: '', paresTxt: '', nPan: tipo === 'duotrio' ? 32 : 24, comentario: true, cuest: null, cons: null, refConstante: false };
    const e = desde.est, P = desde.priv.parametros || {};
    return { nombre: base ? base.nombre : e.nombre, descripcion: e.descripcion || '', paresTxt: (P.pares || []).map(p => `${p.a} ; ${p.b}`).join('\n'),
      nPan: e.panelistas.length, comentario: !(e.diferencia && e.diferencia.comentario === false), cuest: e.cuestionario || null, cons: e.consentimiento || null, refConstante: !!(e.diferencia && e.diferencia.refConstante) };
  }, []);
  const [nombre, setNombre] = useState(ini.nombre);
  const [descripcion, setDescripcion] = useState(ini.descripcion);
  const [paresTxt, setParesTxt] = useState(ini.paresTxt);
  const [nPan, setNPan] = useState(ini.nPan);
  const [comentario, setComentario] = useState(ini.comentario);
  const [refConstante, setRefConstante] = useState(ini.refConstante);
  const [cuestionario, setCuestionario] = useState(ini.cuest);
  const [consentimiento, setConsentimiento] = useState(ini.cons);
  const [semilla] = useState(() => Math.floor(Math.random() * 1e6));
  const [prev, setPrev] = useState(null);
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [nResp, setNResp] = useState(editar ? null : 0);
  const [aceptaBorrar, setAceptaBorrar] = useState(false);
  const [calc, setCalc] = useState({ alfa: 0.05, beta: 0.2, pd: 0.3 });
  useEffect(() => { if (editar) datos.contarRespuestas(editar.eid).then(setNResp).catch(() => setNResp(0)); }, []);
  const pares = paresTxt.split(/\r?\n/).map(l => l.split(/;|\t/).map(x => x.replace(/\s+/g, ' ').trim())).filter(x => x[0]).map(x => ({ a: x[0], b: x[1] || '' }));
  useEffect(() => { setPrev(null); }, [paresTxt, nPan, refConstante]);
  const tam = TAM_DIF[tipo], porPan = tipo === 'igualdif' ? 2 : 1;
  const generar = () => {
    setMsg(null);
    if (!nombre.trim()) return setMsg({ t: 'error', m: tx('Poné un nombre a la prueba.') });
    if (errorConsentimiento(consentimiento)) return setMsg({ t: 'error', m: errorConsentimiento(consentimiento) });
    if (!pares.length) return setMsg({ t: 'error', m: tx('Cargá al menos un par de muestras: “Muestra A ; Muestra B”.') });
    const malo = pares.find(p => !p.b || p.a === p.b);
    if (malo) return setMsg({ t: 'error', m: tx('En la línea “{0}” faltan las dos muestras separadas por punto y coma (y tienen que ser distintas).', malo.a) });
    if (pares.length > 10) return setMsg({ t: 'error', m: tx('Como máximo 10 pares por estudio.') });
    if (pares.some(p => (p.a + p.b).includes('|'))) return setMsg({ t: 'error', m: tx('Los nombres no pueden tener el carácter |.') });
    const n = Number(nPan);
    if (!(n >= 2 && n <= 200)) return setMsg({ t: 'error', m: tx('La cantidad de panelistas tiene que estar entre 2 y 200.') });
    if (n * pares.length * porPan * (tipo === 'duotrio' ? 2 : tam) > 900) return setMsg({ t: 'error', m: tx('Demasiadas muestras para códigos de 3 cifras: bajá los panelistas o los pares.') });
    setPrev(generarDisenoDiferencia({ tipo, pares, nPanelistas: n, semilla, refConstante }));
  };
  const guardar = async () => {
    setOcupado(true); setMsg(null);
    try {
      if (editar && nResp > 0) { if (!aceptaBorrar) throw new Error(tx('Para guardar los cambios hay que borrar las respuestas.')); await datos.borrarRespuestas(editar.eid); }
      const campos = {
        nombre: nombre.trim(), descripcion: descripcion.trim().slice(0, 2000), tecnica: tipo,
        atributos: [], estructura: null, escala: 3, ordenAzar: false, sugerencias: [], napping: null, sorting: null, cata: null, concurso: null, ordenFijo: false, codigoAcceso: '',
        diferencia: { pares: pares.length, comentario, ...(tipo === 'duotrio' ? { refConstante } : {}) }, cuestionario: cuestionario && cuestionario.preguntas.length ? cuestionario : null, consentimiento: limpiarConsentimiento(consentimiento),
        sesiones: prev.sesiones, panelistas: Array.from({ length: Number(nPan) }, (_, i) => 'V' + (i + 1)), diseno: prev.diseno,
        parametros: { vinos: [...new Set(pares.flatMap(p => [p.a, p.b]))], pares, duplicados: [], reps: 1, porSesion: pares.length * porPan, nPanelistas: Number(nPan), parejo: true, semilla },
      };
      if (editar) { await datos.editarEstudio(editar.eid, campos); creado(editar.eid); return; }
      creado(await datos.crearEstudio(campos));
    } catch (e) { setMsg({ t: 'error', m: textoError(e) }); setOcupado(false); }
  };
  const necesarios = T.calc ? panelistasNecesariosP(calc.alfa, calc.beta, calc.pd, P0_DIF[tipo]) : null;
  const mult = T.mult(refConstante);
  const conteo = prev ? Object.fromEntries(prev.pares.map((_, i) => [i, {}])) : null;
  if (prev) prev.diseno.filter(d => (d.Orden - 1) % tam === 0).forEach(d => { const c = conteo[d.Rep - 1]; c[d.Patron] = (c[d.Patron] || 0) + 1; });
  return (
    <div data-form-diferencia={tipo}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-gray-800">{editar ? tx('Editar prueba: {0}', editar.est.nombre) : base ? tx('Duplicar prueba: {0}', base.est.nombre) : tx('Nueva {0}', txSiHay(info.nombre).toLowerCase())}</h2>
        <button onClick={cancelar} className="text-sm text-gray-500 hover:underline">{tx('Cancelar')}</button>
      </div>
      {editar && nResp > 0 && (
        <div className="mb-4 rounded-xl border-2 border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 space-y-2">
          <p>{tx('⚠️ Esta prueba ya tiene')} <b>{nResp}</b> {tx('respuesta')}{nResp === 1 ? '' : 's'}{tx('. Para guardar cambios hay que borrarlas (descargalas antes en Resultados).')}</p>
          <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={aceptaBorrar} onChange={e => setAceptaBorrar(e.target.checked)} className="w-4 h-4" /> {tx('Borrar las respuestas al guardar')}</label>
        </div>)}
      <div className="grid lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-xl border-2 border-purple-200 bg-purple-50 p-3 flex items-center justify-between gap-2" data-tecnica-elegida={tipo}>
            <span className="text-sm text-gray-600">{tx('Técnica:')} <b className="text-gray-800">{txSiHay(info.nombre)}</b> <span className="text-gray-500">({txSiHay(info.norma)})</span></span>
            {cambiarTecnica ? <button type="button" onClick={cambiarTecnica} className="text-sm text-purple-700 hover:underline shrink-0">{tx('Cambiar')}</button> : selectorTecnica}
          </div>
          <Campo label={tx('Nombre de la prueba')}><input className={inp} value={nombre} onChange={e => setNombre(e.target.value)} placeholder={tx('Ej: Corcho natural vs técnico')} /></Campo>
          <Campo label={tx('Descripción (opcional)')} ayuda={tx('La ven solo los administradores.')}>
            <textarea className={inp + ' h-16 text-sm'} value={descripcion} maxLength={2000} onChange={e => setDescripcion(e.target.value)} /></Campo>
          <Campo label={tx('Pares de muestras ({0})', pares.length)} ayuda={tx('Un par por línea: las dos muestras a comparar, separadas por punto y coma.')}>
            <textarea className={inp + ' h-28 font-mono text-sm'} value={paresTxt} onChange={e => setParesTxt(e.target.value)} placeholder={tx('Yogur testigo ; Yogur con menos azúcar\nYogur testigo ; Yogur con otro cultivo')} />
          </Campo>
          {tipo === 'duotrio' && (
            <div className="text-sm space-y-1">
              <label className="flex items-start gap-2"><input type="radio" checked={!refConstante} onChange={() => setRefConstante(false)} className="mt-1" /><span><b>{tx('Referencia balanceada')}</b>{tx(': la mitad recibe A como referencia y la otra mitad B. Lo habitual.')}</span></label>
              <label className="flex items-start gap-2"><input type="radio" checked={refConstante} onChange={() => setRefConstante(true)} className="mt-1" /><span><b>{tx('Referencia constante')}</b>{tx(': siempre A (la primera del par), por ejemplo el producto de siempre, que el panel conoce.')}</span></label>
            </div>)}
          <Campo label={tx('Panelistas')} ayuda={T.ayudaPan}>
            <input type="number" min="2" className={inp} value={nPan} onChange={e => setNPan(e.target.value)} /></Campo>
          {Number(nPan) % mult !== 0 && <p className="text-xs text-amber-800">{tx('Con {0} panelistas los órdenes no quedan perfectamente balanceados (lo ideal: {1}).', nPan, Math.ceil(Number(nPan) / mult) * mult)}</p>}
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={comentario} onChange={e => setComentario(e.target.checked)} className="w-4 h-4 mt-0.5" />
            <span>{tx('Pedir un comentario opcional: “¿en qué se diferencian?”')}</span></label>
          <EditorCuestionario valor={cuestionario} cambiar={setCuestionario} />
          <EditorConsentimiento valor={consentimiento} cambiar={setConsentimiento} />
          <button onClick={generar} className={btn + ' w-full bg-purple-600 hover:bg-purple-700 text-white'}>{tx('Generar vista previa')}</button>
          <Mensaje msg={msg}/>
        </div>
        <div className="lg:col-span-3 space-y-4">
          {prev ? (
            <div>
              <p className="text-sm text-gray-700 mb-2"><b>{prev.pares.length}</b> {tx('par')}{prev.pares.length === 1 ? '' : 'es'} · <b>{nPan}</b> {tx('panelistas ·')} <b>{prev.diseno.length}</b> {tx('muestras')}</p>
              <div className="space-y-2" data-vista-previa>
                {prev.pares.map((p, i) => (
                  <div key={i} className="border rounded-xl p-3 text-sm">
                    <p className="font-semibold text-gray-800">{tx('Par')} {i + 1}: {p.a} <span className="text-gray-400">{tx('vs')}</span> {p.b}</p>
                    <p className="text-xs text-gray-500 mt-1">{tx('Órdenes de presentación:')} {Object.entries(conteo[i]).sort().map(([o, k]) => `${tipo === 'duotrio' ? `R=${o[0]} · ${o.slice(1)}` : o} ×${k}`).join(' · ')}</p>
                  </div>))}
              </div>
              <p className="text-xs text-gray-500 mt-2">A = {prev.pares[0].a}; B = {prev.pares[0].b}{tx('. La planilla de servicio dice qué lleva cada muestra.')}</p>
              <button onClick={guardar} disabled={ocupado || (editar && (nResp == null || (nResp > 0 && !aceptaBorrar)))}
                className={btn + ' w-full mt-3 bg-emerald-600 hover:bg-emerald-700 text-white py-3'}>{ocupado ? tx('Guardando…') : editar ? tx('Guardar los cambios') : tx('Crear y publicar la prueba')}</button>
            </div>
          ) : (
            <div className="border-2 border-dashed rounded-xl p-5 text-sm text-gray-600 space-y-2">
              <p className="font-semibold text-gray-800">{tx('Cómo funciona')}</p>
              <p>{T.como}</p>
            </div>)}
          {T.calc && (
            <div className="rounded-xl bg-gray-50 border p-4 text-sm" data-calculadora>
              <p className="font-semibold text-gray-800 mb-2">{tx('¿Cuántos panelistas hacen falta?')}</p>
              <div className="flex flex-wrap gap-3 items-center">
                <label>α <select value={calc.alfa} onChange={e => setCalc({ ...calc, alfa: Number(e.target.value) })} className="border rounded px-1 py-0.5 bg-white">{[0.1, 0.05, 0.01].map(x => <option key={x} value={x}>{x}</option>)}</select></label>
                <label>β <select value={calc.beta} onChange={e => setCalc({ ...calc, beta: Number(e.target.value) })} className="border rounded px-1 py-0.5 bg-white">{[0.2, 0.1, 0.05].map(x => <option key={x} value={x}>{x}</option>)}</select></label>
                <label>{tx('Discriminadores (pd)')} <select value={calc.pd} onChange={e => setCalc({ ...calc, pd: Number(e.target.value) })} className="border rounded px-1 py-0.5 bg-white">{[0.5, 0.4, 0.3, 0.25, 0.2].map(x => <option key={x} value={x}>{Math.round(x * 100)} %</option>)}</select></label>
                <span>→ <b className="text-lg">{necesarios ?? tx('más de 400')}</b> {tx('panelistas')}</span>
              </div>
              <p className="text-xs text-gray-500 mt-2">{tx('α: riesgo de decir que hay diferencia cuando no la hay. β: riesgo de no detectarla si al menos un')} {Math.round(calc.pd * 100)} {tx('% de las personas la percibe.')}
                {tipo === 'tetrada' && tx(' Con este cálculo (por proporción de discriminadores) la tétrada da lo mismo que la triangular; su ventaja aparece cuando se piensa en la diferencia sensorial (d′): la tétrada la detecta con bastantes menos personas.')}</p>
            </div>)}
        </div>
      </div>
    </div>
  );
}

// pantalla del panelista: un juego de copas
function EvaluacionDiferencia({ tipo, copas, valores, cambiar, faltan = [], comentario = true }) {
  const copa = (c, i, sel, onClick, etiqueta, extra = '') => (
    <button key={c + i} type="button" onClick={onClick} aria-pressed={sel} data-copa={c} disabled={!onClick}
      className={`rounded-2xl py-5 flex flex-col items-center gap-1 border-4 transition ${sel ? 'bg-yellow-400 border-yellow-200 text-gray-900 scale-105 shadow-2xl' : onClick ? 'bg-white/10 border-white/20 hover:bg-white/20' : 'bg-sky-400/20 border-sky-200/60'} ${extra}`}>
      <span className="w-10 h-10"><Wine/></span>
      <span className="text-xs opacity-80">{etiqueta}</span>
      <span className="text-3xl font-black">{c === 'REF' ? 'R' : c}</span>
      {sel && <span className="text-xs font-bold">{tipo === 'duotrio' ? tx('IGUAL A R') : tx('JUNTAS')}</span>}
    </button>);
  const marco = faltan.length ? 'ring-2 ring-red-400 p-1' : '';
  return (
    <div className="text-white" data-juego={tipo}>
      {tipo === 'duotrio' && <>
        <p className="text-lg font-bold mb-1">{tx('Probá primero la referencia (R). Una de las otras dos muestras es igual a la referencia.')}</p>
        <p className="text-purple-200 text-sm mb-4">{tx('Tocá la muestra que es')} <b>{tx('igual a R')}</b>{tx('. Si no estás seguro, elegí igual la que más te parezca.')}</p>
        <div className={`grid grid-cols-3 gap-3 rounded-xl ${marco}`}>
          {copa(copas[0], 0, false, null, tx('Referencia'))}
          {copas.slice(1).map((c, i) => copa(c, i + 1, valores.elegida === c, () => cambiar('elegida', c), tx('{0}ª muestra', i + 1)))}
        </div>
      </>}
      {tipo === 'tetrada' && (() => {
        const g = Array.isArray(valores.grupo) ? valores.grupo : [];
        const tocar = c => cambiar('grupo', g.includes(c) ? g.filter(x => x !== c) : [...g, c].slice(-2));
        return <>
          <p className="text-lg font-bold mb-1">{tx('Hay dos productos distintos: dos muestras de uno y dos del otro.')}</p>
          <p className="text-purple-200 text-sm mb-4">{tx('Probalas de izquierda a derecha y tocá las')} <b>{tx('dos muestras que van juntas')}</b> {tx('(las otras dos forman el otro par). Si no estás seguro, elegí igual.')}</p>
          <div className={`grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl ${marco}`}>{copas.map((c, i) => copa(c, i, g.includes(c), () => tocar(c), tx('{0}ª muestra', i + 1)))}</div>
          {g.length === 2 && <p className="text-sm text-yellow-200 mt-3">{tx('Juntaste {0}; las otras dos ({1}) quedan como el otro par.', g.join(tx(' y ')), copas.filter(c => !g.includes(c)).join(tx(' y ')))}</p>}
        </>;
      })()}
      {tipo === 'igualdif' && <>
        <p className="text-lg font-bold mb-1">{tx('Probá estas dos muestras, de izquierda a derecha.')}</p>
        <p className="text-purple-200 text-sm mb-4">{tx('¿Son la')} <b>{tx('misma')}</b> {tx('muestra o son')} <b>{tx('distintas')}</b>?</p>
        <div className="grid grid-cols-2 gap-3 mb-4">{copas.map((c, i) => copa(c, i, false, null, tx('{0}ª muestra', i + 1), 'cursor-default'))}</div>
        <div className={`grid grid-cols-2 gap-3 rounded-xl ${marco}`}>
          {[['igual', tx('Iguales')], ['distinto', tx('Distintas')]].map(([k, t]) => (
            <button key={k} type="button" onClick={() => cambiar('respuesta', k)} aria-pressed={valores.respuesta === k} data-respuesta-dif={k}
              className={`py-4 rounded-xl text-xl font-black border-4 ${valores.respuesta === k ? 'bg-yellow-400 border-yellow-200 text-gray-900' : 'bg-white/10 border-white/20 hover:bg-white/20'}`}>{t}</button>))}
        </div>
      </>}
      {comentario && <textarea value={valores.comentario || ''} onChange={e => cambiar('comentario', e.target.value)} maxLength={300}
        placeholder={tx('¿En qué se diferencian? (opcional)')} className="w-full mt-4 rounded-xl p-3 text-gray-900 text-base h-20" />}
    </div>
  );
}
const faltaDif = (tipo, v) => (tipo === 'duotrio' ? !v.elegida : tipo === 'tetrada' ? !(Array.isArray(v.grupo) && v.grupo.length === 2) : !v.respuesta);

function ServicioDiferencia({ est, priv }) {
  const tipo = est.tecnica, info = INFO_DIF[tipo], tam = TAM_DIF[tipo];
  const pares = (priv.parametros && priv.parametros.pares) || [];
  const R = analizarDiferencia(tipo, priv, []);
  const porPan = est.panelistas.map(v => ({ v, js: R.juegos.filter(t => t.Valuador === v).sort((a, b) => a.t - b.t) }));
  const clave = t => (tipo === 'duotrio' ? (t.copas.slice(1).find(c => c.producto === t.copas[0].producto) || {}).codigo
    : tipo === 'tetrada' ? (() => { const a = t.copas.filter(c => c.letra === 'A').map(c => c.codigo); return `${a.join('+')} / ${t.copas.filter(c => c.letra === 'B').map(c => c.codigo).join('+')}`; })()
    : t.iguales ? tx('Iguales') : tx('Distintas'));
  const titClave = tipo === 'duotrio' ? tx('Igual a R') : tipo === 'tetrada' ? tx('Pares correctos') : tx('Respuesta correcta');
  const nombreCopa = (c, k) => (tipo === 'duotrio' && k === 0 ? tx('R (referencia)') : c.codigo);
  return (
    <div>
      <div className="flex items-start justify-between gap-4 mb-3 no-print">
        <p className="text-sm text-gray-600 max-w-2xl">{tx('Cada panelista recibe sus {0} en este orden; dentro de cada uno, las muestras van de izquierda a derecha.', txSiHay(info.juegos))}
          {tipo === 'duotrio' && tx(' La primera es la referencia: se marca con R.')} <b>{tx('La última columna es solo para quien sirve.')}</b></p>
        <button onClick={() => window.print()} className={btn + ' bg-gray-100 hover:bg-gray-200 shrink-0'}>{tx('Imprimir')}</button>
      </div>
      <div className="flex flex-wrap items-center gap-3 mb-3">
        <p className="text-sm">{pares.map((p, i) => <span key={i} className="mr-4"><b>{tx('Par')} {i + 1}:</b> A = {p.a} · B = {p.b}</span>)}</p>
        <DescargarTabla archivo={`${nombreBase(est)}_orden_de_servicio`}
          cols={['Estudio', 'Panelista', 'Juego', 'Par', ...Array.from({ length: tam }, (_, k) => [`Codigo${k + 1}`, `Producto${k + 1}`]).flat(), 'Clave']}
          filas={porPan.flatMap(({ v, js }) => js.map(t => ({ Estudio: est.nombre, Panelista: v, Juego: t.t, Par: t.par,
            ...Object.fromEntries(t.copas.flatMap((c, k) => [[`Codigo${k + 1}`, nombreCopa(c, k)], [`Producto${k + 1}`, `${c.letra} - ${c.producto}`]])), Clave: clave(t) })))} />
      </div>
      <table className="text-sm border" data-servicio-diferencia>
        <thead className="bg-gray-100"><tr><th className="p-2 border">{tx('Panelista')}</th><th className="p-2 border">{txSiHay(info.juego)[0].toUpperCase() + txSiHay(info.juego).slice(1)}</th><th className="p-2 border">{tx('Par')}</th>
          {Array.from({ length: tam }, (_, k) => <th key={k} className="p-2 border">{tipo === 'duotrio' && k === 0 ? tx('Referencia') : tx('{0}ª muestra', tipo === 'duotrio' ? k : k + 1)}</th>)}<th className="p-2 border">{titClave}</th></tr></thead>
        <tbody>{porPan.flatMap(({ v, js }) => js.map((t, i) => (
          <tr key={v + t.t} className={i === 0 ? 'border-t-2 border-gray-400' : ''}>
            {i === 0 && <td className="p-2 border font-bold align-top" rowSpan={js.length}>{v}</td>}
            <td className="p-2 border text-center">{t.t}</td><td className="p-2 border text-center">{t.par}</td>
            {t.copas.map((c, k) => <td key={k} className="p-2 border"><b className="text-base">{nombreCopa(c, k)}</b> <span className="text-gray-500">{c.letra} · {c.producto}</span></td>)}
            <td className="p-2 border text-center font-semibold">{clave(t)}</td>
          </tr>)))}</tbody>
      </table>
    </div>
  );
}

function AnalisisDiferencia({ eid, est, priv }) {
  const tipo = est.tecnica, info = INFO_DIF[tipo], p0 = P0_DIF[tipo];
  const [resp, setResp] = useState(null);
  const [msg, setMsg] = useState(null);
  const [alfa, setAlfa] = useState(0.05);
  const [beta, setBeta] = useState(0.05);
  useEffect(() => datos.observarRespuestas(eid, setResp, e => setMsg({ t: 'error', m: textoError(e) })), [eid]);
  if (!resp) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando respuestas…')}</p></div>;
  const R = analizarDiferencia(tipo, priv, resp);
  const caja = (tit, val, nota) => <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">{tit}</p><p className="text-2xl font-black">{val}</p>{nota && <p className="text-xs text-gray-400">{nota}</p>}</div>;
  return (
    <div className="space-y-6" data-analisis-diferencia={tipo}>
      <Mensaje msg={msg}/>
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <span className="text-xs text-emerald-600">{tx('● en vivo')}</span>
        <label>{tx('Nivel de significación α')} <select value={alfa} onChange={e => setAlfa(Number(e.target.value))} className="border rounded px-1 py-0.5">{[0.1, 0.05, 0.01, 0.001].map(x => <option key={x} value={x}>{x}</option>)}</select></label>
        {tipo !== 'igualdif' && <label>{tx('Para similitud: β')} <select value={beta} onChange={e => setBeta(Number(e.target.value))} className="border rounded px-1 py-0.5">{[0.2, 0.1, 0.05, 0.01].map(x => <option key={x} value={x}>{x}</option>)}</select></label>}
      </div>
      {R.porPar.map(p => {
        const hay = p.p != null && p.p <= alfa;
        let cuerpo;
        if (!p.n) cuerpo = <p className="text-gray-500">{tx('Todavía no hay respuestas.')}</p>;
        else if (tipo === 'igualdif') {
          cuerpo = <>
            <div className="grid sm:grid-cols-3 gap-3 mb-4">
              {caja(tx('Pares distintos dichos “distintos”'), `${p.hD} de ${p.nD}`, p.nD ? pct(p.hD / p.nD) : '')}
              {caja(tx('Pares iguales dichos “distintos”'), `${p.fS} de ${p.nS}`, p.nS ? `${pct(p.fS / p.nS)} (falsas alarmas)` : '')}
              {caja(tx('Valor p (Fisher, unilateral)'), fP(p.p), estrellas(p.p))}
            </div>
            <p className={`rounded-xl p-3 text-sm ${hay ? 'bg-emerald-50 text-emerald-900 border border-emerald-200' : 'bg-sky-50 text-sky-900 border border-sky-200'}`} data-conclusion>
              {p.p == null ? tx('Faltan respuestas de pares iguales o distintos para comparar.') : hay
                ? <><b>{tx('Hay diferencia perceptible')}</b> (α = {alfa}{tx('): cuando las muestras eran distintas, se dijo “distintas” bastante más seguido que cuando eran iguales.')}</>
                : <><b>{tx('No se demostró diferencia')}</b> (α = {alfa}{tx('): se dijo “distintas” con una frecuencia parecida en los pares iguales y en los distintos.')}</>}
            </p>
          </>;
        } else {
          const min = minimoCorrectasP(p.n, alfa, p0), d = discriminadoresP(p.x, p.n, p0, beta);
          cuerpo = <>
            <div className="grid sm:grid-cols-4 gap-3 mb-4">
              {caja(tx('Aciertos'), <>{p.x} <span className="text-base font-normal text-gray-500">{tx('de')} {p.n} ({pct(p.x / p.n)})</span></>, tx('por azar se espera {0} ({1})', txSiHay(info.azar), Math.round(p.n * p0)))}
              {caja(tx('Mínimo para α = {0}', alfa), min ?? '—', tx('aciertos con {0} respuestas', p.n))}
              {caja(tx('Valor p (binomial, p₀ = {0})', tipo === 'duotrio' ? '1/2' : '1/3'), fP(p.p), estrellas(p.p))}
              {caja(tx('Discriminadores (pd)'), pct(d.pd), tx('como mucho {0} (confianza {1} %)', pct(d.limSup), Math.round((1 - beta) * 100)))}
            </div>
            <p className={`rounded-xl p-3 text-sm ${hay ? 'bg-emerald-50 text-emerald-900 border border-emerald-200' : 'bg-sky-50 text-sky-900 border border-sky-200'}`} data-conclusion>
              {hay ? <><b>{tx('Hay diferencia perceptible')}</b> {tx('entre las muestras (α =')} {alfa}): {p.x} {tx('aciertos de')} {p.n} {tx('es más de lo esperable por azar (hacían falta')} {min}).</>
                : <><b>{tx('No se demostró diferencia')}</b> (α = {alfa}): {p.x} {tx('aciertos de')} {p.n} {tx('no alcanzan el mínimo de')} {min ?? '—'}{tx('. Con un')} {Math.round((1 - beta) * 100)} {tx('% de confianza,')}
                  {tx('como mucho el')} <b>{pct(d.limSup)}</b> {tx('de las personas percibe la diferencia: si esa proporción te parece despreciable, se puede hablar de')} <b>{tx('similitud')}</b>{tx('; si no, harían falta más panelistas.')}</>}
            </p>
          </>;
        }
        return (
          <div key={p.i} className="border rounded-2xl p-5" data-par={p.i}>
            <div className="flex flex-wrap items-baseline justify-between gap-3 mb-3">
              <h3 className="text-lg font-bold text-gray-800">{tx('Par')} {p.i}: {p.a} <span className="text-gray-400 font-normal">{tx('vs')}</span> {p.b}</h3>
              <span className="text-sm text-gray-500">{p.n} {info.juegos} {info.resp}</span>
            </div>
            {cuerpo}
            {p.n > 0 && <details className="mt-3 text-sm">
              <summary className="cursor-pointer text-purple-700">{tx('Respuestas por panelista y comentarios')}</summary>
              <div className="mt-2 flex flex-wrap gap-1">{[...p.juegos].sort((a, b) => a.Valuador.localeCompare(b.Valuador, 'es', { numeric: true })).map(t => (
                <span key={t.Valuador + t.t} title={t.comentario || ''} className={`text-xs px-2 py-1 rounded ${t.correcta ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-500'}`}>
                  {t.Valuador}{tipo === 'igualdif' ? ` ${t.iguales ? '(=)' : '(≠)'}` : ''} {t.correcta ? '✓' : '✗'}</span>))}</div>
              {p.juegos.some(t => t.comentario) && <ul className="mt-2 text-gray-700 space-y-0.5">{p.juegos.filter(t => t.comentario).map(t => (
                <li key={t.Valuador + t.t}><b>{t.Valuador}</b> {t.correcta ? tx('(acertó)') : tx('(no acertó)')}: {t.comentario}</li>))}</ul>}
            </details>}
          </div>);
      })}
      <p className="text-xs text-gray-500">{tipo === 'igualdif'
        ? tx('Igual-diferente: se compara la proporción de respuestas “distintas” en los pares distintos y en los iguales (tabla 2 × 2, prueba exacta de Fisher unilateral). Cada panelista aporta un par de cada tipo.')
        : tx('Elección forzada: con muestras iguales, la probabilidad de acertar es {0}. Valor p: probabilidad de obtener esos aciertos o más solo por azar (binomial exacta). pd = (aciertos − p₀)/(1 − p₀): proporción estimada de personas que perciben la diferencia.', tipo === 'duotrio' ? '1/2' : '1/3')}</p>
    </div>
  );
}

function filasDiferencia(est, priv, resp, nombres = {}) {
  const tipo = est.tecnica, pares = (priv.parametros && priv.parametros.pares) || [], tam = TAM_DIF[tipo];
  return analizarDiferencia(tipo, priv, resp).juegos.filter(t => t.respondida).sort((a, b) => a.Valuador.localeCompare(b.Valuador, 'es', { numeric: true }) || a.t - b.t).map(t => ({
    Estudio: est.nombre, Prueba: tipo, Valuador: t.Valuador, Nombre: nombres[t.Valuador] || '', Juego: t.t, Par: t.par, MuestraA: (pares[t.par - 1] || {}).a, MuestraB: (pares[t.par - 1] || {}).b, Patron: t.patron,
    ...Object.fromEntries(Array.from({ length: 4 }, (_, k) => [`Codigo${k + 1}`, k < tam && t.copas[k] ? t.copas[k].codigo : ''])),
    Respuesta: tipo === 'duotrio' ? t.elegida : tipo === 'tetrada' ? (t.grupo || []).join('+') : t.respuesta, ParIgual: tipo === 'igualdif' ? (t.iguales ? 1 : 0) : '',
    Correcta: t.correcta ? 1 : 0, Comentario: t.comentario, timestamp: t.ts }));
}
const COLS_DIF = ['Estudio', 'Prueba', 'Valuador', 'Nombre', 'Juego', 'Par', 'MuestraA', 'MuestraB', 'Patron', 'Codigo1', 'Codigo2', 'Codigo3', 'Codigo4', 'Respuesta', 'ParIgual', 'Correcta', 'Comentario', 'timestamp'];
function ResultadosDiferencia({ eid, est, priv }) {
  const [filas, setFilas] = useState(null);
  const [msg, setMsg] = useState(null);
  useEffect(() => { datos.respuestasEstudio(eid).then(r => setFilas(filasDiferencia(est, priv, r))).catch(e => setMsg({ t: 'error', m: textoError(e) })); }, [eid]);
  if (!filas) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando…')}</p></div>;
  const tipo = est.tecnica, info = INFO_DIF[tipo];
  return (
    <div className="space-y-4 max-w-4xl">
      <p className="text-gray-700"><b>{filas.length}</b> {info.juegos} {info.resp}.</p>
      <DescargarTabla archivo={`${nombreBase(est)}_${tipo}`} filas={filas} cols={COLS_DIF} />
      <p className="text-xs text-gray-500">{tx('Una fila por')} {info.juego}{tx('. Correcta = 1 si acertó.')}{tipo === 'igualdif'
        ? <> {tx('ParIgual = 1 si las dos muestras eran la misma muestra. En R:')} <code>fisher.test(table(d$ParIgual, d$Respuesta))</code> {tx('(por par).')}</>
        : <> {tx('En R:')} <code>binom.test(sum(d$Correcta), nrow(d), p = {tipo === 'duotrio' ? '1/2' : '1/3'}, alternative = "greater")</code> {tx('(por par).')}</>}</p>
      <div className="overflow-x-auto border rounded-xl"><table className="text-sm">
        <thead className="bg-gray-50"><tr>{COLS_DIF.filter(c => !['Estudio', 'Nombre', 'Prueba'].includes(c)).map(c => <th key={c} className="px-2 py-2 text-left">{c}</th>)}</tr></thead>
        <tbody>{filas.slice(0, 200).map((f, i) => <tr key={i} className="border-t">{COLS_DIF.filter(c => !['Estudio', 'Nombre', 'Prueba'].includes(c)).map(c => <td key={c} className="px-2 py-1">{String(f[c] ?? '')}</td>)}</tr>)}</tbody>
      </table></div>
    </div>);
}

// =====================================================================
// Aceptabilidad con JAR: pantalla del panelista y análisis de penalidades (ver jar.js)
// =====================================================================
function EvaluacionJar({ bloques, escala = 5, valores, cambiar, faltan }) {
  const g = valores[GUSTO] || 0, faltaG = faltan.includes(GUSTO);
  const et = ETIQUETAS_JAR[escala] || ETIQUETAS_JAR[5], centro = (escala + 1) / 2;
  return (
    <div>
      <div id="gusto" className={`mb-6 rounded-xl p-4 bg-slate-800/70 border-2 ${faltaG ? 'border-red-500 ring-4 ring-red-500' : 'border-slate-600/60'}`}>
        <h3 className="text-xl font-bold text-white mb-1">{tx('¿Cuánto te gusta esta muestra?')}</h3>
        <p className="text-purple-200 text-sm mb-3">{tx('Elegí una opción.')}</p>
        <div className="grid gap-1.5">
          {HEDONICA.map((_, i) => { const v = 9 - i, txt = txSiHay(HEDONICA[v - 1]); return (
            <button key={v} type="button" onClick={() => cambiar(GUSTO, v)} data-agrado={v}
              className={`flex items-center gap-3 text-left px-3 py-2 rounded-lg border-2 font-semibold ${g === v ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white border-transparent' : 'bg-white/90 text-gray-800 border-transparent hover:border-purple-400'}`}>
              <span className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-sm font-black ${g === v ? 'bg-white text-purple-700' : 'bg-purple-100 text-purple-700'}`}>{v}</span>{txt}
            </button>); })}
        </div>
      </div>
      <h3 className="text-xl font-bold text-white mb-1">{tx('Para cada característica, ¿cómo está?')}</h3>
      <p className="text-purple-100 text-sm mb-4">{tx('Compará con lo que a vos te gusta: ¿le falta, está justo o le sobra?')}</p>
      {bloques.map((b, bi) => (
        <div key={bi}>
          <TituloGrupo b={b}/>
          {b.attrs.map(({ k, n }) => {
            const v = Number(valores[k]) || 0, falta = faltan.includes(k);
            return (
              <div key={k} id={'attr-' + k} className={`mb-4 rounded-xl p-3 bg-slate-800/70 border-2 ${falta ? 'border-red-500 ring-2 ring-red-500' : 'border-slate-600/60'}`} data-jar={k}>
                <p className="text-white font-bold text-lg mb-2">{n}</p>
                <div className={`grid gap-1.5 ${escala === 3 ? 'grid-cols-3' : 'grid-cols-1 sm:grid-cols-5'}`}>
                  {et.map((t, i) => { const x = i + 1, sel = v === x, esC = x === centro; return (
                    <button key={x} type="button" onClick={() => cambiar(k, x)} data-jar-valor={x}
                      className={`px-2 py-2 rounded-lg text-sm font-semibold border-2 text-center ${sel ? (esC ? 'bg-emerald-500 border-emerald-300 text-white' : 'bg-yellow-400 border-yellow-200 text-gray-900') : esC ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-white/90 border-transparent text-gray-800 hover:border-purple-400'}`}>{txSiHay(t)}</button>); })}
                </div>
              </div>);
          })}
        </div>))}
    </div>);
}

function AnalisisJar({ eid, est, priv }) {
  const escala = est.escala === 3 ? 3 : 5;
  const [resp, setResp] = useState(null);
  const [msg, setMsg] = useState(null);
  const [vino, setVino] = useState('__todos');
  useEffect(() => datos.observarRespuestas(eid, setResp, e => setMsg({ t: 'error', m: textoError(e) })), [eid]);
  const R = useMemo(() => (resp ? analizarJar(filasResultados(est, priv, resp), est.atributos, escala) : null), [resp]);
  if (!R) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando respuestas…')}</p></div>;
  if (!R.n) return <div><Mensaje msg={msg}/><p className="text-gray-500 border-2 border-dashed rounded-xl p-8 text-center">{tx('Todavía no hay evaluaciones.')}</p></div>;
  const P = vino === '__todos' ? R.todos : R.porVino[vino] || R.todos;
  const f1 = x => (x == null ? '—' : x.toFixed(2).replace('.', decSep()));
  const puntos = est.atributos.flatMap(a => ['poco', 'mucho'].map(gr => ({ a, gr, ...P[a][gr] }))).filter(x => x.n > 0 && x.caida != null);
  const maxC = Math.max(1.5, ...puntos.map(x => x.caida)), minC = Math.min(-0.5, ...puntos.map(x => x.caida));
  const W = 640, H = 340, m = { l: 48, r: 16, t: 14, b: 40 };
  const X = v => m.l + v * (W - m.l - m.r), Y = v => m.t + (1 - (v - minC) / (maxC - minC)) * (H - m.t - m.b);
  const nombreGr = gr => (gr === 'poco' ? tx('le falta') : tx('le sobra'));
  return (
    <div className="space-y-6" data-analisis-jar>
      <Mensaje msg={msg}/>
      <div className="flex items-center gap-3 text-sm"><span className="text-xs text-emerald-600">{tx('● en vivo')}</span><span className="text-gray-600"><b>{R.n}</b> {tx('evaluaciones')}</span></div>
      <section className="border rounded-2xl p-5">
        <h3 className="font-bold text-gray-800 mb-2">{tx('Aceptabilidad (1 a 9)')}</h3>
        <table className="text-sm"><thead><tr className="text-gray-500"><th className="text-left pr-6">{tx('Producto')}</th><th className="px-3">n</th><th className="px-3">{tx('Media')}</th><th className="px-3">{tx('Desvío')}</th><th className="px-3">{tx('Les gusta (6 a 9)')}</th><th /></tr></thead>
          <tbody>{[...R.agrado.vinos].sort((a, b) => (b.media || 0) - (a.media || 0)).map(x => (
            <tr key={x.v} className="border-t"><td className="pr-6 py-1.5 font-medium">{x.v}</td><td className="px-3 text-center">{x.n}</td><td className="px-3 text-center font-bold">{f1(x.media)}</td><td className="px-3 text-center">{f1(x.sd)}</td>
              <td className="px-3 text-center">{x.n ? pct(x.gustan / x.n) : '—'}</td><td className="w-48"><div className="h-3 bg-gray-100 rounded"><div className="h-full bg-purple-500 rounded" style={{ width: `${((x.media || 0) / 9) * 100}%` }} /></div></td></tr>))}</tbody></table>
        <p className="text-xs text-gray-500 mt-2">{tx('ANOVA (producto + consumidor): F =')} {R.agrado.F == null ? '—' : f1(R.agrado.F)}, p = {fP(R.agrado.p)} {estrellas(R.agrado.p)}</p>
      </section>
      <section className="border rounded-2xl p-5">
        <h3 className="font-bold text-gray-800 mb-1">{tx('¿Cómo está cada característica?')}</h3>
        <p className="text-xs text-gray-500 mb-3">{tx('Porcentaje de consumidores para los que le falta (naranja), está justo (verde) o le sobra (rojo). Como referencia, se busca que “justo” supere el 70 %.')}</p>
        <div className="space-y-4">{est.atributos.map(a => (
          <div key={a}>
            <p className="font-semibold text-gray-800 text-sm mb-1">{a}</p>
            {R.vinos.map(v => { const d = R.porVino[v][a]; if (!d.n) return null; const poco = d.poco.pct, mucho = d.mucho.pct, justo = d.pJusto; return (
              <div key={v} className="grid grid-cols-[minmax(0,10rem)_1fr] items-center gap-2 text-xs mb-1" data-dist-jar={`${a}|${v}`}>
                <span className="truncate text-gray-600" title={v}>{v}</span>
                <div className="flex h-5 rounded overflow-hidden text-white font-semibold">
                  <div className="bg-orange-400 flex items-center justify-center" style={{ width: `${poco * 100}%` }}>{poco >= 0.08 ? pct(poco) : ''}</div>
                  <div className={`flex items-center justify-center ${justo >= 0.7 ? 'bg-emerald-500' : 'bg-emerald-400'}`} style={{ width: `${justo * 100}%` }}>{justo >= 0.08 ? pct(justo) : ''}</div>
                  <div className="bg-red-500 flex items-center justify-center" style={{ width: `${mucho * 100}%` }}>{mucho >= 0.08 ? pct(mucho) : ''}</div>
                </div>
              </div>); })}
          </div>))}</div>
      </section>
      <section className="border rounded-2xl p-5" data-penalidades>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <h3 className="font-bold text-gray-800">{tx('Penalidades')}</h3>
          <select value={vino} onChange={e => setVino(e.target.value)} className="border rounded px-2 py-1 text-sm"><option value="__todos">{tx('Todos los productos juntos')}</option>{R.vinos.map(v => <option key={v}>{v}</option>)}</select>
        </div>
        <p className="text-xs text-gray-500 mb-3">{tx('Para cada característica, cuánto baja la aceptabilidad de los que dicen que le falta o le sobra, comparados con los que dicen que está justo.')}
          {tx('Lo que conviene corregir está')} <b>{tx('arriba a la derecha')}</b>{tx(': muchos consumidores (20 % o más) y una caída grande (1 punto o más en la escala de 9).')}</p>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-2xl h-auto">
          <rect x={X(0.2)} y={m.t} width={X(1) - X(0.2)} height={Y(1) - m.t} fill="#fee2e2" opacity=".6" />
          {[0, 0.2, 0.4, 0.6, 0.8, 1].map(v => <g key={v}><line x1={X(v)} x2={X(v)} y1={m.t} y2={H - m.b} stroke="#f3f4f6" /><text x={X(v)} y={H - m.b + 15} textAnchor="middle" fontSize="11" fill="#6b7280">{Math.round(v * 100)}%</text></g>)}
          {[...Array(Math.floor(maxC) - Math.ceil(minC) + 1)].map((_, i) => Math.ceil(minC) + i).map(v => <g key={v}><line x1={m.l} x2={W - m.r} y1={Y(v)} y2={Y(v)} stroke={v === 0 ? '#9ca3af' : '#f3f4f6'} /><text x={m.l - 6} y={Y(v) + 4} textAnchor="end" fontSize="11" fill="#6b7280">{v}</text></g>)}
          <line x1={X(0.2)} x2={X(0.2)} y1={m.t} y2={H - m.b} stroke="#ef4444" strokeDasharray="4 3" /><line x1={m.l} x2={W - m.r} y1={Y(1)} y2={Y(1)} stroke="#ef4444" strokeDasharray="4 3" />
          <text x={(W + m.l) / 2} y={H - 6} textAnchor="middle" fontSize="11" fill="#374151">{tx('% de consumidores en el grupo')}</text>
          <text x={12} y={(H - m.b + m.t) / 2} textAnchor="middle" fontSize="11" fill="#374151" transform={`rotate(-90 12 ${(H - m.b + m.t) / 2})`}>{tx('Caída de aceptabilidad')}</text>
          {puntos.map((x, i) => <g key={i}><circle cx={X(x.pct)} cy={Y(x.caida)} r="5" fill={x.gr === 'poco' ? '#fb923c' : '#ef4444'} stroke="white" />
            <text x={X(x.pct) + 7} y={Y(x.caida) + 4} fontSize="11" fill="#111827">{x.a} ({nombreGr(x.gr)})</text></g>)}
        </svg>
        <div className="overflow-x-auto mt-3"><table className="text-sm">
          <thead><tr className="text-gray-500 text-xs"><th className="text-left pr-4">{tx('Característica')}</th><th className="px-2">{tx('Grupo')}</th><th className="px-2">{tx('% consumidores')}</th><th className="px-2">{tx('Media del grupo')}</th><th className="px-2">{tx('Media “justo”')}</th><th className="px-2">{tx('Caída')}</th><th className="px-2">{tx('Ponderada')}</th><th className="px-2">p</th><th /></tr></thead>
          <tbody>{[...puntos].sort((a, b) => (b.ponderada || 0) - (a.ponderada || 0)).map((x, i) => {
            const grave = x.pct >= 0.2 && x.caida >= 1;
            return <tr key={i} className={`border-t ${grave ? 'bg-red-50' : ''}`}><td className="pr-4 py-1 font-medium">{x.a}</td><td className="px-2">{nombreGr(x.gr)}</td><td className="px-2 text-center">{pct(x.pct)}</td>
              <td className="px-2 text-center">{f1(x.media)}</td><td className="px-2 text-center">{f1(P[x.a].mediaJusto)}</td><td className="px-2 text-center font-bold">{f1(x.caida)}</td><td className="px-2 text-center">{f1(x.ponderada)}</td>
              <td className="px-2 text-center">{fP(x.p)}</td><td className="px-2 text-xs text-red-700 font-semibold">{grave ? tx('a corregir') : ''}</td></tr>;
          })}</tbody></table></div>
        <p className="text-xs text-gray-500 mt-2">{tx('Caída = media de los que dicen “justo” menos media del grupo. Ponderada = caída × proporción del grupo. p: prueba t de Welch entre el grupo y los que dicen “justo”.')}
          {tx('El análisis de penalidades muestra asociaciones: confirmá los cambios con una prueba nueva (Rothman y Parker, 2009).')}</p>
      </section>
    </div>);
}

// =====================================================================
// Fichero de panelistas: personas, su participación en los estudios y su desempeño (ver desempeno.js)
// =====================================================================
const GRUPOS_FICHERO = ['Entrenado', 'Semientrenado', 'Consumidor', 'Experto', 'Estudiante'];
const normNombre = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const errorFichero = e => (e && e.code === 'permission-denied'
  ? tx('Firebase no deja leer el fichero: hay que publicar las reglas nuevas (firestore.rules) en la consola de Firebase. Está explicado en el manual, en “Configuración, fichero de panelistas y buenas prácticas”.')
  : textoError(e));

function FormPersona({ inicial = {}, guardar, cancelar, boton = tx('Guardar') }) {
  const [p, setP] = useState({ nombre: '', email: '', telefono: '', grupo: '', notas: '', activo: true, ...inicial });
  const c = (k, v) => setP(x => ({ ...x, [k]: v }));
  return (
    <div className="grid sm:grid-cols-2 gap-3" data-form-persona>
      <Campo label={tx('Nombre y apellido')}><input className={inp} value={p.nombre} onChange={e => c('nombre', e.target.value)} maxLength={120} /></Campo>
      <Campo label={tx('Grupo')}><select className={inp} value={p.grupo} onChange={e => c('grupo', e.target.value)}><option value="">—</option>{GRUPOS_FICHERO.map(g => <option key={g} value={g}>{txSiHay(g)}</option>)}</select></Campo>
      <Campo label={tx('Email (opcional)')}><input className={inp} value={p.email} onChange={e => c('email', e.target.value)} maxLength={120} /></Campo>
      <Campo label={tx('Teléfono (opcional)')}><input className={inp} value={p.telefono} onChange={e => c('telefono', e.target.value)} maxLength={40} /></Campo>
      <div className="sm:col-span-2"><Campo label={tx('Notas (opcional)')} ayuda={tx('Entrenamiento, alergias, disponibilidad…')}><textarea className={inp + ' h-16 text-sm'} value={p.notas} onChange={e => c('notas', e.target.value)} maxLength={2000} /></Campo></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.activo} onChange={e => c('activo', e.target.checked)} /> {tx('Activo (sigue en el panel)')}</label>
      <div className="flex gap-2 justify-end sm:col-span-1">
        {cancelar && <button type="button" onClick={cancelar} className={btn + ' bg-gray-100'}>{tx('Cancelar')}</button>}
        <button type="button" disabled={!p.nombre.trim()} onClick={() => guardar(p)} className={btn + ' bg-purple-600 hover:bg-purple-700 text-white'} data-guardar-persona>{boton}</button>
      </div>
    </div>);
}

function Fichero({ rol, abrir }) {
  const [lista, setLista] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busca, setBusca] = useState('');
  const [grupo, setGrupo] = useState('');
  const [modo, setModo] = useState('');      // '' | 'nueva' | 'importar'
  const [txt, setTxt] = useState('');
  const [ver, setVer] = useState('personas');   // 'personas' | 'desempeno'
  const cargar = () => datos.fichero(rol === 'super').then(setLista).catch(e => { setLista([]); setMsg({ t: 'error', m: errorFichero(e) }); });
  useEffect(() => { cargar(); }, []);
  const importar = async () => {
    const filas = txt.split(/\r?\n/).map(l => l.split(/;|\t/).map(x => x.trim())).filter(x => x[0]);
    if (!filas.length) return;
    try { await datos.guardarPersonas(filas.map(([nombre, email = '', telefono = '', g = '']) => ({ nombre, email, telefono, grupo: GRUPOS_FICHERO.find(x => normNombre(x) === normNombre(g)) || '' })));
      setMsg({ t: 'ok', m: tx('Se agregaron {0} personas.', filas.length) }); setTxt(''); setModo(''); cargar(); }
    catch (e) { setMsg({ t: 'error', m: errorFichero(e) }); }
  };
  if (!lista) return <p className="text-gray-500">{tx('Cargando…')}</p>;
  const vistos = lista.filter(p => (!grupo || p.grupo === grupo) && (!busca || normNombre(`${p.nombre} ${p.email}`).includes(normNombre(busca))))
    .sort((a, b) => (b.activo !== false) - (a.activo !== false) || a.nombre.localeCompare(b.nombre, 'es'));
  return (
    <div data-fichero>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
        <h2 className="text-xl font-bold text-gray-800">{tx('Fichero de panelistas')} <span className="text-base font-normal text-gray-500">({lista.length})</span></h2>
        <div className="flex gap-2">
          <button onClick={() => setModo(modo === 'nueva' ? '' : 'nueva')} className={btn + ' bg-purple-600 hover:bg-purple-700 text-white'} data-nueva-persona>{tx('+ Persona')}</button>
          <button onClick={() => setModo(modo === 'importar' ? '' : 'importar')} className={btn + ' bg-purple-100 hover:bg-purple-200 text-purple-800'}>{tx('Pegar una lista')}</button>
        </div>
      </div>
      <p className="text-sm text-gray-600 mb-4 max-w-3xl">{tx('Las personas de tu panel, con su historial. En cada estudio, en')} <b>{tx('Configuración → ¿Quién es quién?')}</b>{tx(', se indica qué número (V1, V2…) fue cada una;')}{' '}
        {tx('así se arma su historial y su desempeño.')} {rol === 'super' ? tx('Ves las personas de todos los administradores.') : tx('Solo vos ves las personas que cargás.')}</p>
      <Mensaje msg={msg}/>
      {lista.length > 0 && <div className="inline-flex rounded-lg bg-gray-100 p-1 text-sm mb-4" role="tablist">
        {[['personas', tx('Personas')], ['desempeno', tx('📈 Desempeño del panel')]].map(([k, t]) => <button key={k} role="tab" aria-selected={ver === k} onClick={() => setVer(k)} data-ver-fichero={k}
          className={`px-3 py-1.5 rounded-md ${ver === k ? 'bg-white shadow font-semibold text-purple-700' : 'text-gray-600'}`}>{t}</button>)}
      </div>}
      {ver === 'desempeno' && lista.length > 0 ? <DesempenoFichero lista={lista} abrir={abrir} /> : <>
      {modo === 'nueva' && <div className="border rounded-2xl p-4 mb-4 bg-purple-50/40"><FormPersona boton={tx('Agregar')} cancelar={() => setModo('')}
        guardar={async p => { try { await datos.guardarPersona(p); setModo(''); cargar(); } catch (e) { setMsg({ t: 'error', m: errorFichero(e) }); } }} /></div>}
      {modo === 'importar' && (
        <div className="border rounded-2xl p-4 mb-4 bg-purple-50/40 space-y-2">
          <p className="text-sm text-gray-700">{tx('Una persona por línea:')} <code>{tx('Nombre ; email ; teléfono ; grupo')}</code> {tx('(solo el nombre es obligatorio). Se puede pegar desde Excel.')}</p>
          <textarea className={inp + ' h-32 font-mono text-sm'} value={txt} onChange={e => setTxt(e.target.value)} placeholder={tx('Ana Pérez ; ana@mail.com ; 261 555 1234 ; Entrenado\nJuan Gómez')} />
          <div className="flex gap-2 justify-end"><button onClick={() => setModo('')} className={btn + ' bg-gray-100'}>{tx('Cancelar')}</button>
            <button onClick={importar} className={btn + ' bg-purple-600 text-white'}>{tx('Agregar')} {txt.split(/\r?\n/).filter(l => l.trim()).length || ''} {tx('personas')}</button></div>
        </div>)}
      <div className="flex flex-wrap gap-2 mb-3">
        <input value={busca} onChange={e => setBusca(e.target.value)} placeholder={tx('Buscar por nombre o email')} className="border-2 border-gray-200 rounded-lg px-3 py-1.5 text-sm w-64" />
        <select value={grupo} onChange={e => setGrupo(e.target.value)} className="border-2 border-gray-200 rounded-lg px-2 py-1.5 text-sm"><option value="">{tx('Todos los grupos')}</option>{GRUPOS_FICHERO.map(g => <option key={g} value={g}>{txSiHay(g)}</option>)}</select>
      </div>
      {!lista.length ? <p className="text-gray-500 border-2 border-dashed rounded-xl p-8 text-center">{tx('Todavía no hay personas en el fichero.')}</p> : (
        <table className="text-sm w-full">
          <thead className="bg-gray-50 text-gray-600"><tr><th className="p-2 text-left">{tx('Nombre')}</th><th className="p-2 text-left">{tx('Grupo')}</th><th className="p-2 text-left">{tx('Email')}</th><th className="p-2 text-center">{tx('Estudios')}</th><th className="p-2" /></tr></thead>
          <tbody>{vistos.map(p => (
            <tr key={p.id} onClick={() => abrir(p.id)} className={`border-t cursor-pointer hover:bg-purple-50 ${p.activo === false ? 'text-gray-400' : ''}`} data-persona={p.nombre}>
              <td className="p-2 font-medium">{p.nombre}</td><td className="p-2">{p.grupo ? txSiHay(p.grupo) : '—'}</td><td className="p-2">{p.email}</td>
              <td className="p-2 text-center">{Object.keys(p.estudios || {}).length}</td><td className="p-2 text-xs">{p.activo === false ? tx('inactivo') : ''}</td></tr>))}</tbody>
        </table>)}
      </>}
    </div>);
}

// desempeño de un estudio para el historial (se guarda unos minutos: la ficha de una persona y la del panel lo comparten)
const cacheDesemp = new Map();   // eid → { t, prom }
function desempenoDe(est) {
  const c = cacheDesemp.get(est.id);
  if (c && Date.now() - c.t < 5 * 60 * 1000) return c.prom;
  const prom = Promise.all([datos.disenoPrivado(est.id), datos.respuestasEstudio(est.id)]).then(([priv, resp]) => {
    const d = desempenoEstudio(est, priv, resp, { filas: filasResultados(est, priv, resp), regs: (est.tecnica === 'tds' || est.tecnica === 'tcata') ? registrosTemporales(priv, resp) : [] });
    const div = est.tecnica === 'triangular' ? 3 : (TAM_DIF[est.tecnica] || 1);
    d.esperadas = V => priv.filas.filter(f => f.Valuador === V).length / div;
    return d;
  });
  prom.catch(() => cacheDesemp.delete(est.id));
  cacheDesemp.set(est.id, { t: Date.now(), prom });
  return prom;
}
// medidas del historial: cómo se leen, cómo se muestran y cuándo avisan
const medidasHist = () => [
  { k: 'acuerdo', t: tx('Acuerdo con el panel'), f: m => m.acuerdo, txt: x => fmt(x), mal: x => x < 0.5, min: -0.2, max: 1 },
  { k: 'discrimina', t: tx('Discriminación'), f: m => m.discrimina, txt: x => pct(x), mal: x => x < 0.25, min: 0, max: 1 },
  { k: 'repetibilidad', t: tx('Repetibilidad'), f: m => m.repetibilidad, txt: x => tx('{0} × la mediana', fmt(x)), mal: x => x > 1.75, min: 0, max: 3, alReves: true, tope: true },
  { k: 'aciertos', t: tx('Aciertos'), f: m => (m.aciertos && m.aciertos.n ? m.aciertos.x / m.aciertos.n : null), txt: x => pct(x), mal: () => false, min: 0, max: 1 },
];
const tecnicaCorta = t => txSiHay((TECNICAS[t] || TECNICAS.descriptiva).corto);
const fechaCorta = e => (e.creado ? new Date(e.creado).toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: '2-digit' }) : '');

// evolución de una medida a lo largo de los estudios (la persona y la mediana del panel en cada uno)
function GraficoEvolucion({ med, puntos }) {
  const W = 640, H = 190, iz = 48, de = 40, ar = 14, ab = 40;
  const ys = med.tope ? [] : puntos.flatMap(p => [p.y, p.panel]).filter(v => v != null);
  const min = Math.min(med.min, ...ys), max = Math.max(med.max, ...ys);
  const lim = v => (v == null ? v : Math.max(min, Math.min(max, v)));   // con tope (repetibilidad): lo que se pasa queda en el borde
  const X = i => iz + (puntos.length === 1 ? (W - iz - de) / 2 : (i * (W - iz - de)) / (puntos.length - 1));
  const Y = v => ar + ((max - lim(v)) * (H - ar - ab)) / (max - min || 1);
  const linea = k => puntos.map((p, i) => (p[k] == null ? null : `${X(i)},${Y(p[k])}`)).filter(Boolean).join(' ');
  const marcas = [min, (min + max) / 2, max];
  return (
    <figure className="rounded-xl border border-gray-200 p-3" data-grafico-evolucion={med.k}>
      <figcaption className="text-sm font-semibold text-gray-700 mb-1">{med.t} <span className="font-normal text-gray-500">{med.alReves ? tx('(más bajo es mejor)') : ''}</span></figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={med.t}>
        {marcas.map(v => <g key={v}><line x1={iz} x2={W - de} y1={Y(v)} y2={Y(v)} stroke="#e5e7eb" /><text x={iz - 6} y={Y(v) + 4} textAnchor="end" fontSize="11" fill="#6b7280">{med.k === 'acuerdo' || med.k === 'repetibilidad' ? fmt(v, 1) : pct(v)}</text></g>)}
        <polyline points={linea('panel')} fill="none" stroke="#9ca3af" strokeWidth="2" strokeDasharray="5 4" />
        <polyline points={linea('y')} fill="none" stroke="#7c3aed" strokeWidth="2.5" />
        {puntos.map((p, i) => <g key={i}>
          {p.panel != null && <circle cx={X(i)} cy={Y(p.panel)} r="3" fill="#9ca3af" />}
          {p.y != null && <circle cx={X(i)} cy={Y(p.y)} r="5" fill={med.mal(p.y) ? '#d97706' : '#7c3aed'}><title>{`${p.nombre}: ${med.txt(p.y)}${p.panel != null ? ' · ' + tx('panel') + ' ' + med.txt(p.panel) : ''}`}</title></circle>}
          <text x={X(i)} y={H - ab + 16} textAnchor="middle" fontSize="11" fill="#374151">{p.fecha || i + 1}</text>
          <text x={X(i)} y={H - ab + 30} textAnchor="middle" fontSize="10" fill="#9ca3af">{p.tecnica}</text>
        </g>)}
      </svg>
      <p className="text-xs text-gray-500 flex gap-4"><span><span className="inline-block w-4 border-t-2 border-violet-600 align-middle mr-1" />{tx('esta persona')}</span>
        <span><span className="inline-block w-4 border-t-2 border-dashed border-gray-400 align-middle mr-1" />{tx('mediana del panel en ese estudio')}</span></p>
    </figure>);
}

// una medida en la tabla del historial: valor, mediana del panel y puesto
function CeldaMedida({ med, m, d }) {
  const x = m ? med.f(m) : null;
  if (x == null || !isFinite(x)) return <td className="p-2 text-center text-gray-300">—</td>;
  const pu = m.puesto && m.puesto[med.k], md = d.panel.medianas[med.k];
  return (
    <td className="p-2 text-center" data-medida={med.k}>
      <b className={med.mal(x) ? 'text-amber-700' : 'text-gray-800'}>{med.k === 'aciertos' ? tx('{0} de {1}', m.aciertos.x, m.aciertos.n) : med.txt(x)}</b>
      <div className="text-[11px] text-gray-500 leading-tight">{md != null && pu && pu.de > 1 ? tx('panel {0} · {1}º de {2}', med.txt(md), pu.n, pu.de) : ''}</div>
    </td>);
}

// filas del historial de una persona, en orden cronológico
const historialPersona = (p, estudios, desemp) => [...(estudios || [])].sort((a, b) => String(a.creado || '').localeCompare(String(b.creado || '')))
  .map(est => ({ est, V: p.estudios[est.id], d: desemp[est.id] && !desemp[est.id].error ? desemp[est.id] : null }));

function csvHistorial(nombre, hist) {
  const filas = hist.map(({ est, V, d }) => { const m = d && d.porV[V];
    return { Persona: nombre, Estudio: est.nombre, Fecha: est.creado ? String(est.creado).slice(0, 10) : '', Tecnica: est.tecnica, Numero: V,
      Evaluaciones: m ? m.evaluaciones : 0, Esperadas: d ? d.esperadas(V) : '',
      Acuerdo: m && m.acuerdo != null ? +m.acuerdo.toFixed(3) : '', AcuerdoPanel: d && d.panel.medianas.acuerdo != null ? +d.panel.medianas.acuerdo.toFixed(3) : '',
      Discrimina: m && m.discrimina != null ? +m.discrimina.toFixed(3) : '', Repetibilidad: m && m.repetibilidad != null ? +m.repetibilidad.toFixed(3) : '',
      Aciertos: m && m.aciertos ? m.aciertos.x : '', Respondidas: m && m.aciertos ? m.aciertos.n : '', Alertas: m ? m.alertas.join('; ') : '' }; });
  return filas;
}
const COLS_HIST = ['Persona', 'Estudio', 'Fecha', 'Tecnica', 'Numero', 'Evaluaciones', 'Esperadas', 'Acuerdo', 'AcuerdoPanel', 'Discrimina', 'Repetibilidad', 'Aciertos', 'Respondidas', 'Alertas'];

// desempeño de todo el panel: una fila por persona con el resumen de su historial (para entrenar y seleccionar)
function DesempenoFichero({ lista, abrir }) {
  const [ests, setEsts] = useState(null);
  const [desemp, setDesemp] = useState({});
  const [orden, setOrden] = useState({ k: 'acuerdo', dir: -1 });
  const [soloActivos, setSoloActivos] = useState(true);
  useEffect(() => {
    const ids = [...new Set(lista.flatMap(p => Object.keys(p.estudios || {})))];
    Promise.all(ids.map(e => datos.leerEstudio(e).then(est => ({ ...est, id: e })).catch(() => null))).then(xs => {
      const ok = xs.filter(Boolean); setEsts(ok);
      ok.filter(e => TECNICAS_HISTORIAL.includes(e.tecnica)).forEach(est => desempenoDe(est).then(d => setDesemp(m => ({ ...m, [est.id]: d }))).catch(() => setDesemp(m => ({ ...m, [est.id]: { error: true } }))));
    });
  }, []);
  if (!ests) return <p className="text-gray-500">{tx('Cargando los estudios…')}</p>;
  const conHist = ests.filter(e => TECNICAS_HISTORIAL.includes(e.tecnica));
  const listos = conHist.filter(e => desemp[e.id]).length;
  const filas = lista.filter(p => Object.keys(p.estudios || {}).length && (!soloActivos || p.activo !== false)).map(p => {
    const hist = historialPersona(p, ests.filter(e => p.estudios[e.id]), desemp);
    return { p, hist, R: resumenPersona(hist.filter(h => h.d)) };
  });
  const val = (f, k) => (k === 'nombre' ? f.p.nombre : k === 'aciertos' ? (f.R.aciertos && f.R.aciertos.n ? f.R.aciertos.x / f.R.aciertos.n : null) : f.R[k]);
  const ordenadas = [...filas].sort((a, b) => { const x = val(a, orden.k), y = val(b, orden.k);
    if (x == null && y == null) return a.p.nombre.localeCompare(b.p.nombre, 'es'); if (x == null) return 1; if (y == null) return -1;
    return (typeof x === 'string' ? x.localeCompare(y, 'es') : x - y) * orden.dir; });
  const Th = ({ k, children, izq }) => <th className={`p-2 ${izq ? 'text-left' : 'text-center'} cursor-pointer select-none hover:text-purple-700`} onClick={() => setOrden(o => ({ k, dir: o.k === k ? -o.dir : (k === 'nombre' || k === 'repetibilidad' ? 1 : -1) }))} data-ordenar={k}>
    {children}{orden.k === k ? (orden.dir > 0 ? ' ▲' : ' ▼') : ''}</th>;
  const M = Object.fromEntries(medidasHist().map(m => [m.k, m]));
  const celda = (k, x, extra) => (x == null || !isFinite(x) ? <td className="p-2 text-center text-gray-300">—</td>
    : <td className="p-2 text-center"><b className={M[k].mal(x) ? 'text-amber-700' : ''}>{extra || M[k].txt(x)}</b></td>);
  return (
    <div data-desempeno-fichero>
      <p className="text-sm text-gray-600 mb-3 max-w-3xl">{tx('Resumen del historial de cada persona en los estudios donde está vinculada (QDA, RATA, JAR, CATA, Ranking, TDS, TCATA y pruebas de diferencia). Tocá un encabezado para ordenar y un nombre para ver su ficha.')}</p>
      <div className="flex flex-wrap items-center gap-3 mb-3">
        <span className="text-sm text-gray-500" data-progreso-desempeno>{listos < conHist.length ? tx('Calculando {0} de {1} estudios…', listos, conHist.length) : tx('{0} estudios analizados', conHist.length)}</span>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={soloActivos} onChange={e => setSoloActivos(e.target.checked)} />{tx('Solo activos')}</label>
        <button onClick={() => descargar('desempeno_panel.csv', aCSV(filas.flatMap(f => csvHistorial(f.p.nombre, f.hist)), COLS_HIST, ';', true))} className={btn + ' bg-gray-100 text-sm ml-auto'} data-csv-panel>{tx('Descargar CSV')}</button>
      </div>
      {!filas.length ? <p className="text-gray-500 border-2 border-dashed rounded-xl p-8 text-center">{tx('Nadie está vinculado a un estudio todavía. Se hace en cada estudio, en Configuración → ¿Quién es quién?')}</p> : (
        <div className="overflow-x-auto"><table className="text-sm w-full" data-tabla-panel>
          <thead className="bg-gray-50 text-gray-600"><tr><Th k="nombre" izq>{tx('Nombre')}</Th><th className="p-2 text-left">{tx('Grupo')}</th><Th k="estudios">{tx('Estudios')}</Th>
            <Th k="acuerdo">{tx('Acuerdo')}</Th><Th k="tendencia">{tx('Tendencia')}</Th><Th k="discrimina">{tx('Discriminación')}</Th><Th k="repetibilidad">{tx('Repetibilidad')}</Th><Th k="aciertos">{tx('Aciertos')}</Th><th className="p-2 text-left">{tx('Último estudio')}</th></tr></thead>
          <tbody>{ordenadas.map(({ p, R }) => (
            <tr key={p.id} className={`border-t ${p.activo === false ? 'text-gray-400' : ''}`} data-fila-panel={p.nombre}>
              <td className="p-2"><button onClick={() => abrir(p.id)} className="text-purple-700 hover:underline font-medium text-left">{p.nombre}</button></td>
              <td className="p-2">{p.grupo ? txSiHay(p.grupo) : '—'}</td>
              <td className="p-2 text-center">{R.estudios}</td>
              {celda('acuerdo', R.acuerdo)}
              <td className="p-2 text-center">{R.tendencia == null ? <span className="text-gray-300">—</span> : R.tendencia > 0.05 ? <span className="text-emerald-700 font-semibold">{tx('↑ mejora')}</span> : R.tendencia < -0.05 ? <span className="text-amber-700 font-semibold">{tx('↓ baja')}</span> : <span className="text-gray-500">{tx('= estable')}</span>}</td>
              {celda('discrimina', R.discrimina)}
              {celda('repetibilidad', R.repetibilidad)}
              {celda('aciertos', R.aciertos && R.aciertos.n ? R.aciertos.x / R.aciertos.n : null, R.aciertos ? tx('{0} de {1}', R.aciertos.x, R.aciertos.n) : '')}
              <td className="p-2 text-xs">{R.alertasUltimo.length ? <span className="text-amber-700 font-semibold">⚠ {R.alertasUltimo.map(txSiHay).join(', ')}</span> : R.estudios ? <span className="text-gray-400">{tx('sin alertas')}</span> : ''}</td>
            </tr>))}</tbody>
        </table></div>)}
      <AyudaMedidas />
    </div>);
}

const AyudaMedidas = () => (
  <details className="mt-4 text-xs text-gray-600 max-w-3xl">
    <summary className="cursor-pointer font-semibold text-gray-700">{tx('Cómo se calcula cada medida')}</summary>
    <ul className="list-disc ml-5 mt-2 space-y-1">
      <li><b>{tx('Acuerdo con el panel:')}</b> {tx('correlación con el resto del panel, sin la persona (1 = igual que el resto; menos de 0,5 avisa). En QDA, RATA y JAR, con sus medias por producto y atributo; en CATA, con la proporción de citación de cada término; en Ranking, con el rango medio de cada producto (Spearman); en TDS y TCATA, con las curvas de cada producto (tiempo estandarizado).')}</li>
      <li><b>{tx('Discriminación (QDA, RATA y JAR con repeticiones):')}</b> {tx('en qué parte de los atributos sus puntajes separan los productos (ANOVA con sus repeticiones, p ≤ 0,05). Menos del 25 % avisa.')}</li>
      <li><b>{tx('Repetibilidad (con repeticiones):')}</b> {tx('su error entre repeticiones comparado con la mediana del panel en ese estudio: 1 = igual, más bajo es mejor, más de 1,75 avisa.')}</li>
      <li><b>{tx('Aciertos:')}</b> {tx('respuestas correctas en triangulares, dúo-trío, tétradas e igual-diferente.')}</li>
      <li><b>{tx('Tendencia:')}</b> {tx('con 4 estudios o más, compara su acuerdo medio en la segunda mitad de sus estudios con el de la primera.')}</li>
    </ul>
  </details>);

function PersonaFichero({ id, rol, volver, abrirEstudio }) {
  const [p, setP] = useState(null);
  const [estudios, setEstudios] = useState(null);
  const [desemp, setDesemp] = useState({});
  const [editando, setEditando] = useState(false);
  const [borrar, setBorrar] = useState(false);
  const [msg, setMsg] = useState(null);
  const cargar = async () => {
    try {
      const lista = await datos.fichero(rol === 'super'); const x = lista.find(q => q.id === id) || null; setP(x);
      if (!x) return;
      const ids = Object.keys(x.estudios || {});
      const ests = (await Promise.all(ids.map(e => datos.leerEstudio(e).then(est => ({ ...est, id: e })).catch(() => null)))).filter(Boolean);
      setEstudios(ests.sort((a, b) => String(b.creado || '').localeCompare(String(a.creado || ''))));
      ests.filter(est => TECNICAS_HISTORIAL.includes(est.tecnica)).forEach(est => desempenoDe(est).then(d => setDesemp(m => ({ ...m, [est.id]: d }))).catch(() => setDesemp(m => ({ ...m, [est.id]: { error: true } }))));
    } catch (e) { setMsg({ t: 'error', m: errorFichero(e) }); setP(false); }
  };
  useEffect(() => { cargar(); }, [id]);
  if (p === null) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando…')}</p></div>;
  if (p === false || !p) return <div><Mensaje msg={msg}/><button onClick={volver} className="text-purple-700 hover:underline">{tx('← Fichero')}</button><p className="text-gray-500 mt-3">{tx('No se encontró la persona.')}</p></div>;
  const hist = historialPersona(p, estudios, desemp), R = resumenPersona(hist.filter(h => h.d)), MED = medidasHist();
  const serie = med => hist.filter(h => h.d && h.d.porV[h.V] && med.f(h.d.porV[h.V]) != null)
    .map(h => ({ y: med.f(h.d.porV[h.V]), panel: h.d.panel.medianas[med.k], fecha: fechaCorta(h.est), tecnica: tecnicaCorta(h.est.tecnica), nombre: h.est.nombre }));
  const graficos = MED.filter(m => m.k !== 'aciertos').map(m => [m, serie(m)]).filter(([, pts]) => pts.length >= 2);
  const calculando = (estudios || []).some(e => TECNICAS_HISTORIAL.includes(e.tecnica) && !desemp[e.id]);
  return (
    <div data-ficha-persona>
      <button onClick={volver} className="text-sm text-purple-700 hover:underline mb-2">{tx('← Fichero')}</button>
      <Mensaje msg={msg}/>
      {editando ? <div className="border rounded-2xl p-4 mb-4"><FormPersona inicial={p} cancelar={() => setEditando(false)}
          guardar={async x => { try { await datos.guardarPersona({ ...x, id }); setEditando(false); cargar(); } catch (e) { setMsg({ t: 'error', m: errorFichero(e) }); } }} /></div>
        : <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="text-2xl font-bold text-gray-800">{p.nombre} {p.activo === false && <span className="text-sm font-normal text-gray-400">{tx('(inactivo)')}</span>}</h2>
              <p className="text-sm text-gray-600">{[p.grupo && txSiHay(p.grupo), p.email, p.telefono].filter(Boolean).join(' · ') || tx('Sin datos de contacto')}</p>
              {p.notas && <p className="text-sm text-gray-500 mt-1 whitespace-pre-line">{p.notas}</p>}
              {rol === 'super' && p.dueno && <p className="text-xs text-gray-400 mt-1">{tx('Cargada por')} {p.dueno}</p>}
            </div>
            <div className="flex gap-2 text-sm">
              <button onClick={() => setEditando(true)} className={btn + ' bg-gray-100'}>{tx('Editar')}</button>
              {borrar ? <span className="flex items-center gap-2"><span className="text-red-700">{tx('¿Borrar del fichero? (sus respuestas en los estudios quedan)')}</span>
                  <button onClick={async () => { try { await datos.borrarPersona(id); volver(); } catch (e) { setMsg({ t: 'error', m: errorFichero(e) }); } }} className={btn + ' bg-red-600 text-white'}>{tx('Sí, borrar')}</button>
                  <button onClick={() => setBorrar(false)} className={btn + ' bg-gray-100'}>{tx('No')}</button></span>
                : <button onClick={() => setBorrar(true)} className={btn + ' bg-red-50 text-red-700'}>{tx('Borrar')}</button>}
            </div>
          </div>}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-5" data-resumen-persona>
        <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">{tx('Estudios')}</p><p className="text-2xl font-black">{(estudios || []).length}</p></div>
        <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">{tx('Acuerdo medio con el panel')}</p><p className="text-2xl font-black">{R.acuerdo != null ? fmt(R.acuerdo) : '—'}</p>
          <p className="text-xs text-gray-400">{R.tendencia == null ? tx('correlación: 1 = igual que el resto') : R.tendencia > 0.05 ? tx('↑ mejora en sus últimos estudios') : R.tendencia < -0.05 ? tx('↓ baja en sus últimos estudios') : tx('= estable')}</p></div>
        <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">{tx('Discriminación media')}</p><p className="text-2xl font-black">{R.discrimina != null ? pct(R.discrimina) : '—'}</p><p className="text-xs text-gray-400">{tx('de los atributos (con repeticiones)')}</p></div>
        <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">{tx('Repetibilidad media')}</p><p className="text-2xl font-black">{R.repetibilidad != null ? '× ' + fmt(R.repetibilidad) : '—'}</p><p className="text-xs text-gray-400">{tx('la mediana del panel = 1')}</p></div>
        <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">{tx('Aciertos en pruebas de diferencia')}</p><p className="text-2xl font-black">{R.aciertos ? tx('{0} de {1}', R.aciertos.x, R.aciertos.n) : '—'}</p></div>
      </div>
      {graficos.length > 0 && <div className={`grid gap-3 mb-5 ${graficos.length > 1 ? 'lg:grid-cols-2' : ''}`} data-evolucion>
        {graficos.map(([m, pts]) => <GraficoEvolucion key={m.k} med={m} puntos={pts} />)}
      </div>}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <h3 className="font-bold text-gray-800">{tx('Historial')} {calculando && <span className="font-normal text-sm text-gray-400">{tx('calculando…')}</span>}</h3>
        {hist.length > 0 && <button onClick={() => descargar(`historial_${normNombre(p.nombre).replace(/\s+/g, '_') || 'panelista'}.csv`, aCSV(csvHistorial(p.nombre, hist), COLS_HIST, ';', true))} className={btn + ' bg-gray-100 text-sm'} data-csv-historial>{tx('Descargar CSV')}</button>}
      </div>
      {!estudios ? <p className="text-gray-500">{tx('Cargando estudios…')}</p> : !estudios.length ? <p className="text-gray-500 text-sm">{tx('Todavía no está vinculada a ningún estudio. Se hace en cada estudio, en Configuración → ¿Quién es quién?')}</p> : (
        <div className="overflow-x-auto"><table className="text-sm w-full" data-historial>
          <thead className="bg-gray-50 text-gray-600"><tr><th className="p-2 text-left">{tx('Estudio')}</th><th className="p-2 text-left">{tx('Técnica')}</th><th className="p-2">{tx('Número')}</th><th className="p-2">{tx('Evaluó')}</th>
            {MED.map(m => <th key={m.k} className="p-2">{m.t}</th>)}</tr></thead>
          <tbody>{[...hist].reverse().map(({ est: e, V, d: d0 }) => { const d = desemp[e.id], m = d0 && d0.porV[V], soporta = TECNICAS_HISTORIAL.includes(e.tecnica); return (<React.Fragment key={e.id}>
            <tr className="border-t align-top">
              <td className="p-2"><button onClick={() => abrirEstudio(e.id)} className="text-purple-700 hover:underline text-left font-medium">{e.nombre}</button><div className="text-xs text-gray-400">{e.creado ? new Date(e.creado).toLocaleDateString(loc()) : ''}</div></td>
              <td className="p-2"><span className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full ${(TECNICAS[e.tecnica] || TECNICAS.descriptiva).color}`}><IconoTecnica k={e.tecnica} className="w-3.5 h-3.5" />{tecnicaCorta(e.tecnica)}</span></td>
              <td className="p-2 text-center font-mono">{V}</td>
              <td className="p-2 text-center">{!soporta ? '—' : d ? (d.error ? '—' : tx('{0} de {1}', m ? m.evaluaciones : 0, d.esperadas(V))) : '…'}</td>
              {!soporta ? <td colSpan={MED.length} className="p-2 text-xs text-gray-400">{tx('Sin medidas de desempeño para esta técnica.')}</td>
                : !d ? <td colSpan={MED.length} className="p-2 text-xs text-gray-400">{tx('calculando…')}</td>
                : d.error ? <td colSpan={MED.length} className="p-2 text-xs text-gray-400">{tx('no se pudo leer')}</td>
                : MED.map(med => <CeldaMedida key={med.k} med={med} m={m} d={d} />)}
            </tr>
            {m && m.alertas.length > 0 && <tr><td colSpan={4 + MED.length} className="px-2 pb-2 text-xs text-amber-700 font-semibold">⚠ {m.alertas.map(txSiHay).join(', ')}</td></tr>}
          </React.Fragment>); })}</tbody>
        </table></div>)}
      <AyudaMedidas />
    </div>);
}

// en cada estudio: qué persona del fichero fue cada número
function QuienEsQuien({ eid, est, rol }) {
  const [lista, setLista] = useState(null);
  const [nombres, setNombres] = useState({});
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const cargar = () => Promise.all([datos.fichero(rol === 'super'), datos.nombresPanelistas(eid).catch(() => ({}))])
    .then(([l, n]) => { setLista(l); setNombres(n); }).catch(e => { setLista([]); setMsg({ t: 'error', m: errorFichero(e) }); });
  useEffect(() => { cargar(); }, [eid]);
  if (!lista) return <section><h3 className="font-bold text-gray-800 mb-2">{tx('¿Quién es quién?')}</h3><p className="text-gray-500 text-sm">{tx('Cargando el fichero…')}</p></section>;
  const deV = Object.fromEntries(lista.filter(p => p.estudios && p.estudios[eid]).map(p => [p.estudios[eid], p]));
  const asignar = async (V, pid) => { setMsg(null); try { await datos.asignarPersona(eid, V, pid || null, deV[V] ? deV[V].id : null); await cargar(); } catch (e) { setMsg({ t: 'error', m: errorFichero(e) }); } };
  const conNombre = est.panelistas.filter(V => nombres[V] && !deV[V]);
  const vincular = async () => {
    setOcupado(true); setMsg(null);
    try {
      let n = 0, nuevos = 0;
      const usados = new Set(Object.values(deV).map(p => p.id));
      for (const V of conNombre) {
        let p = lista.find(q => normNombre(q.nombre) === normNombre(nombres[V]) && !usados.has(q.id) && !(q.estudios && q.estudios[eid]));
        let pid = p && p.id;
        if (!pid) { pid = await datos.guardarPersona({ nombre: nombres[V] }); nuevos++; }
        usados.add(pid); await datos.asignarPersona(eid, V, pid, null); n++;
      }
      setMsg({ t: 'ok', m: (n === 1 ? tx('Se vinculó 1 panelista') : tx('Se vincularon {0} panelistas', n)) + (nuevos ? (nuevos === 1 ? tx(' (1 se agregó al fichero)') : tx(' ({0} se agregaron al fichero)', nuevos)) : '') + '.' }); await cargar();
    } catch (e) { setMsg({ t: 'error', m: errorFichero(e) }); }
    setOcupado(false);
  };
  const ordenados = [...lista].filter(p => p.activo !== false || Object.values(deV).includes(p)).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  return (
    <section data-quien-es-quien>
      <h3 className="font-bold text-gray-800 mb-1">{tx('¿Quién es quién?')} <span className="font-normal text-gray-500 text-sm">{tx('(fichero de panelistas)')}</span></h3>
      <p className="text-sm text-gray-600 mb-3">{tx('Indicá qué persona del fichero fue cada número. Sirve para su historial y su desempeño; los panelistas no lo ven.')}</p>
      <Mensaje msg={msg}/>
      {conNombre.length > 0 && <button onClick={vincular} disabled={ocupado} className={btn + ' bg-purple-100 hover:bg-purple-200 text-purple-800 mb-3'} data-vincular-nombres>
        {ocupado ? tx('Vinculando…') : tx('Vincular por el nombre que escribieron ({0})', conNombre.length)}</button>}
      {!lista.length && !conNombre.length ? <p className="text-sm text-gray-500">{tx('El fichero está vacío: cargá personas en')} <b>{tx('Panelistas')}</b> {tx('(arriba).')}</p> : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {est.panelistas.map(V => (
            <label key={V} className="flex items-center gap-2 text-sm border rounded-lg px-2 py-1.5" data-asignar={V}>
              <b className="w-10 font-mono">{V}</b>
              <select value={deV[V] ? deV[V].id : ''} onChange={e => asignar(V, e.target.value)} className="flex-1 min-w-0 border rounded px-1 py-1 bg-white">
                <option value="">{nombres[V] ? tx('— (escribió “{0}”)', nombres[V]) : tx('— sin asignar —')}</option>
                {ordenados.map(p => <option key={p.id} value={p.id} disabled={!!(p.estudios && p.estudios[eid] && p.estudios[eid] !== V)}>{p.nombre}{p.estudios && p.estudios[eid] && p.estudios[eid] !== V ? tx(' (es {0})', p.estudios[eid]) : ''}</option>)}
              </select>
            </label>))}
        </div>)}
    </section>);
}

// desempeño del panel en QDA y RATA (dentro de Análisis en vivo)
function AnalisisConDesempeno({ eid, est, priv, rol }) {
  const [ver, setVer] = useState('panel');
  return (<div>
    <div className="inline-flex rounded-lg bg-gray-100 p-1 text-sm mb-4">
      {[['panel', tx('Resultados del panel')], ['desempeno', tx('Desempeño de los panelistas')]].map(([k, t]) => <button key={k} onClick={() => setVer(k)} data-ver={k}
        className={`px-3 py-1 rounded-md font-semibold ${ver === k ? 'bg-white shadow text-purple-700' : 'text-gray-600'}`}>{t}</button>)}
    </div>
    {ver === 'panel' ? <Analisis eid={eid} est={est} priv={priv} /> : <DesempenoPanel eid={eid} est={est} priv={priv} rol={rol} />}
  </div>);
}
function DesempenoPanel({ eid, est, priv, rol }) {
  const [resp, setResp] = useState(null);
  const [personas, setPersonas] = useState({});
  const [msg, setMsg] = useState(null);
  const [atr, setAtr] = useState('');
  useEffect(() => datos.observarRespuestas(eid, setResp, e => setMsg({ t: 'error', m: textoError(e) })), [eid]);
  useEffect(() => { Promise.all([datos.fichero(rol === 'super').catch(() => []), datos.nombresPanelistas(eid).catch(() => ({}))]).then(([l, n]) => {
    const m = { ...n }; l.forEach(p => { if (p.estudios && p.estudios[eid]) m[p.estudios[eid]] = p.nombre; }); setPersonas(m); }); }, [eid]);
  const D = useMemo(() => (resp ? desempenoPanel(filasResultados(est, priv, resp), est.atributos) : null), [resp]);
  if (!D) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando…')}</p></div>;
  if (!D.panelistas.length) return <p className="text-gray-500 border-2 border-dashed rounded-xl p-8 text-center">{tx('Todavía no hay evaluaciones.')}</p>;
  const f2 = x => (x == null ? '—' : x.toFixed(2).replace('.', decSep()));
  const colorR = r => (r == null ? '' : r >= 0.7 ? 'bg-emerald-100 text-emerald-900' : r >= 0.5 ? 'bg-amber-50 text-amber-900' : 'bg-red-100 text-red-900');
  const colorP = p => (p == null ? '' : p <= 0.05 ? 'bg-emerald-100 text-emerald-900' : p <= 0.2 ? 'bg-amber-50 text-amber-900' : 'bg-gray-50 text-gray-500');
  return (
    <div className="space-y-5" data-desempeno>
      <Mensaje msg={msg}/>
      {!D.conReps && <p className="text-sm bg-sky-50 text-sky-900 rounded-lg p-3">{tx('Este estudio no tiene repeticiones: se puede medir el')} <b>{tx('acuerdo')}</b> {tx('de cada panelista con el panel, pero no su discriminación ni su repetibilidad (para eso, cada panelista tiene que probar cada producto al menos dos veces).')}</p>}
      <table className="text-sm" data-tabla-desempeno>
        <thead className="bg-gray-50 text-gray-600"><tr><th className="p-2 text-left">{tx('Panelista')}</th><th className="p-2">{tx('Evaluaciones')}</th><th className="p-2">{tx('Acuerdo (r)')}</th>{D.conReps && <><th className="p-2">{tx('Discrimina')}</th><th className="p-2">{tx('Repetibilidad')}</th></>}<th className="p-2 text-left">{tx('Atención')}</th></tr></thead>
        <tbody>{D.panelistas.map(V => { const R = D.res[V]; return (
          <tr key={V} className="border-t">
            <td className="p-2"><b className="font-mono">{V}</b> {personas[V] && <span className="text-gray-600">· {personas[V]}</span>}</td>
            <td className="p-2 text-center">{R.evaluaciones}</td>
            <td className={`p-2 text-center font-semibold ${colorR(R.acuerdo)}`}>{f2(R.acuerdo)}</td>
            {D.conReps && <><td className="p-2 text-center">{R.discrimina == null ? '—' : pct(R.discrimina)}</td>
              <td className={`p-2 text-center ${R.repetibilidad > 1.75 ? 'bg-red-100 text-red-900' : ''}`}>{f2(R.repetibilidad)}</td></>}
            <td className="p-2 text-xs text-amber-800 font-semibold">{R.alertas.map(txSiHay).join(', ')}</td>
          </tr>); })}</tbody>
      </table>
      <div>
        <div className="flex items-center gap-2 mb-2"><h3 className="font-bold text-gray-800">{tx('Por atributo')}</h3>
          <select value={atr} onChange={e => setAtr(e.target.value)} className="border rounded px-2 py-1 text-sm"><option value="">{tx('Acuerdo en todos los atributos')}</option>{est.atributos.map(a => <option key={a}>{a}</option>)}</select></div>
        {!atr ? (
          <div className="overflow-x-auto"><table className="text-xs">
            <thead><tr><th className="p-1 text-left">{tx('Atributo')}</th>{D.panelistas.map(V => <th key={V} className="p-1 font-mono">{V}</th>)}</tr></thead>
            <tbody>{est.atributos.map(a => <tr key={a}><td className="p-1 pr-3 whitespace-nowrap">{a}</td>{D.panelistas.map(V => { const r = D.res[V].porAtr[a].r; return <td key={V} className={`p-1 text-center rounded ${colorR(r)}`}>{f2(r)}</td>; })}</tr>)}</tbody>
          </table></div>
        ) : (
          <table className="text-sm"><thead className="bg-gray-50 text-gray-600"><tr><th className="p-2 text-left">{tx('Panelista')}</th><th className="p-2">{tx('Acuerdo (r)')}</th>{D.conReps && <><th className="p-2">F</th><th className="p-2">p</th><th className="p-2">{tx('MSE')}</th></>}</tr></thead>
            <tbody>{D.panelistas.map(V => { const x = D.res[V].porAtr[atr]; return <tr key={V} className="border-t"><td className="p-2 font-mono">{V}</td><td className={`p-2 text-center ${colorR(x.r)}`}>{f2(x.r)}</td>
              {D.conReps && <><td className="p-2 text-center">{f2(x.F)}</td><td className={`p-2 text-center ${colorP(x.p)}`}>{fP(x.p)}</td><td className="p-2 text-center">{f2(x.mse)}</td></>}</tr>; })}</tbody></table>)}
      </div>
      <p className="text-xs text-gray-500">{tx('Acuerdo: correlación entre las medias por producto del panelista y las del resto del panel (verde ≥ 0,7; rojo < 0,5). Discrimina: porcentaje de atributos en que sus puntajes separan los productos')}
        {tx('(ANOVA de un factor con sus repeticiones, p ≤ 0,05). Repetibilidad: su cuadrado medio del error dividido por la mediana del panel (1 = como el panel; más de 1,75 = poco repetible). Mismo enfoque que PanelCheck y SensoMineR::panelperf.')}</p>
    </div>);
}

// =====================================================================
// Informe automático de un estudio: un mismo contenido (bloques) se muestra en pantalla (imprimible como PDF) y se exporta a Word.
//   bloque: { t: 'h2' | 'h3' | 'p' | 'lista' | 'tabla' | 'fig', ... }
// =====================================================================
const fx = (x, d = 2) => (x == null || !isFinite(x) ? '—' : x.toFixed(d).replace('.', decSep()));
const PALETA_INF = ['#7c3aed', '#db2777', '#0891b2', '#ea580c', '#16a34a', '#ca8a04', '#2563eb', '#dc2626', '#0d9488', '#9333ea', '#65a30d', '#475569'];

// figuras en SVG puro (con su leyenda adentro), para poder pasarlas a imagen en el Word
function svgBarrasInf(items, max, titulo = '') {
  const W = 640, fila = 26, H = 20 + items.length * fila, l = 170;
  return <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} xmlns="http://www.w3.org/2000/svg" fontFamily="Arial, sans-serif">
    {items.map((it, i) => <g key={i} transform={`translate(0 ${10 + i * fila})`}>
      <text x={l - 8} y={15} textAnchor="end" fontSize="12" fill="#111827">{String(it.label).slice(0, 26)}</text>
      <rect x={l} y={3} width={W - l - 70} height={16} fill="#f3f4f6" rx="3" />
      <rect x={l} y={3} width={Math.max(0, (W - l - 70) * (it.valor || 0) / max)} height={16} fill="#7c3aed" rx="3" />
      <text x={W - 62} y={15} fontSize="12" fill="#111827">{fx(it.valor)}</text></g>)}
  </svg>;
}
function svgCurvasInf(x, series, { estd, lineas = [], yMax = 1, yMin = 0, fy = null, xTit = null }) {
  const W = 680, m = { l: 44, r: 12, t: 10, b: 34 }, Hp = 240, leyFilas = Math.ceil(series.length / 4), H = Hp + 8 + leyFilas * 18;
  const X = i => m.l + (i / (x.length - 1)) * (W - m.l - m.r), Y = v => m.t + (1 - (v - yMin) / (yMax - yMin)) * (Hp - m.t - m.b);
  const camino = v => v.map((y, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(y).toFixed(1)}`).join('');
  const ticks = []; for (let v = Math.ceil(yMin * 10) / 10; v <= yMax + 1e-9; v += yMax - yMin > 0.6 ? 0.2 : 0.1) ticks.push(Math.round(v * 100) / 100);
  return <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} xmlns="http://www.w3.org/2000/svg" fontFamily="Arial, sans-serif">
    <rect width={W} height={H} fill="white" />
    {ticks.map(v => <g key={v}><line x1={m.l} x2={W - m.r} y1={Y(v)} y2={Y(v)} stroke={v === 0 ? '#9ca3af' : '#e5e7eb'} /><text x={m.l - 5} y={Y(v) + 4} textAnchor="end" fontSize="10" fill="#6b7280">{fy ? fy(v) : `${Math.round(v * 100)}%`}</text></g>)}
    {[0, 0.25, 0.5, 0.75, 1].map(f => { const i = Math.round(f * (x.length - 1)); return <text key={f} x={X(i)} y={Hp - m.b + 14} textAnchor="middle" fontSize="10" fill="#6b7280">{estd ? `${Math.round(x[i] * 100)}%` : `${Math.round(x[i])} s`}</text>; })}
    <text x={(W + m.l) / 2} y={Hp - 6} textAnchor="middle" fontSize="10" fill="#374151">{xTit || (estd ? tx('Tiempo estandarizado') : tx('Segundos'))}</text>
    {lineas.map((l, k) => <g key={k}><line x1={m.l} x2={W - m.r} y1={Y(l.y)} y2={Y(l.y)} stroke={l.color} strokeDasharray="5 4" /><text x={W - m.r - 3} y={Y(l.y) - 3} textAnchor="end" fontSize="9.5" fill={l.color}>{l.etiqueta}</text></g>)}
    {series.map(s => <path key={s.nombre} d={camino(s.valores)} fill="none" stroke={s.color} strokeWidth="2" />)}
    {series.map((s, i) => <g key={'l' + i} transform={`translate(${m.l + (i % 4) * 155} ${Hp + 8 + Math.floor(i / 4) * 18})`}><rect width="14" height="4" y="5" fill={s.color} /><text x="19" y="11" fontSize="11" fill="#111827">{s.nombre.slice(0, 20)}</text></g>)}
  </svg>;
}

function bloquesInforme(est, priv, resp, nombres = {}) {
  const B = [], tec = TECNICAS[est.tecnica] || TECNICAS.descriptiva, P = priv.parametros || {};
  const vinos = P.vinos || [...new Set(priv.filas.map(f => f.NombreProducto))];
  const reales = resp.filter(r => r.CodigoProducto !== 'PERFIL');
  // ---- 1. el estudio
  B.push({ t: 'h2', x: tx('1. El estudio') });
  B.push({ t: 'tabla', cols: ['', ''], sinEncabezado: true, filas: [
    [tx('Técnica'), txSiHay(tec.nombre)], [tx('Fecha de creación'), est.creado ? new Date(est.creado).toLocaleDateString(loc()) : '—'], [tx('Estado'), est.activo ? tx('Activo') : tx('Cerrado')],
    ...(est.tecnica === 'formulario' ? [] : [[tx('Muestras'), vinos.join(', ') || '—'], [tx('Panelistas'), String(est.panelistas.length)], [tx('Sesiones'), String(est.sesiones.length)],
      ...(P.reps > 1 ? [[tx('Repeticiones'), String(P.reps)]] : [])]),
    ...(est.atributos && est.atributos.length ? [[`${palabraLista(est.tecnica)[0].toUpperCase()}${palabraLista(est.tecnica).slice(1)}`, est.atributos.join(', ')]] : []),
    ...(est.temporal ? [[tx('Duración de cada muestra'), `${est.temporal.duracion} s (${est.temporal.fin === 'fijo' ? tx('fija') : tx('la termina el panelista')})`]] : []),
  ] });
  if (est.descripcion) B.push({ t: 'p', x: est.descripcion });
  if (!['formulario', 'triangular', 'concurso'].includes(est.tecnica) && !esDiferencia(est.tecnica))
    B.push({ t: 'p', chico: true, x: tx('Las muestras se presentaron con códigos de tres cifras al azar, en un orden de presentación balanceado (diseño de Williams) para controlar los efectos de orden y de arrastre.') });
  // ---- 2. participación
  B.push({ t: 'h2', x: tx('2. Participación') });
  if (est.tecnica === 'formulario') B.push({ t: 'p', x: tx('Se recibieron {0} respuestas.', resp.filter(r => r.CodigoProducto === 'FORM').length) });
  else {
    const porV = {}; reales.forEach(r => { porV[r.Valuador] = (porV[r.Valuador] || 0) + 1; });
    const esperadas = esDiferencia(est.tecnica) ? priv.filas.length / TAM_DIF[est.tecnica] : est.tecnica === 'triangular' ? priv.filas.length / 3 : priv.filas.length;
    B.push({ t: 'p', x: tx('Se recibieron {0} de {1} evaluaciones previstas ({2}), de {3} de {4} panelistas.', reales.length, Math.round(esperadas), esperadas ? pct(reales.length / esperadas) : '—', Object.keys(porV).length, est.panelistas.length) });
  }
  // ---- 3. resultados
  B.push({ t: 'h2', x: tx('3. Resultados') });
  const t = est.tecnica;
  if (t === 'descriptiva' || t === 'rata') {
    const filas = filasResultados(est, priv, resp), R = analizar(filas, est.atributos, { rata: t === 'rata' });
    B.push({ t: 'p', x: tx('Medias por muestra ({0}) y ANOVA de dos factores (muestra + panelista) por atributo.', t === 'rata' ? tx('escala 0–{0}, 0 = no marcado', est.escala || 3) : tx('escala 0–10')) });
    B.push({ t: 'tabla', cols: [tx('Atributo'), ...R.vinos, 'F', 'p'], filas: est.atributos.map(a => [a, ...R.vinos.map(v => fx(R.medias[v][a], 1)), fx(R.anova[a].F), `${fP(R.anova[a].p)} ${estrellas(R.anova[a].p)}`]) });
    const sig = est.atributos.filter(a => R.anova[a].p != null && R.anova[a].p <= 0.05);
    B.push({ t: 'p', x: sig.length ? tx('Las muestras difieren significativamente (p ≤ 0,05) en: {0}.', sig.join(', ')) : tx('No se encontraron diferencias significativas entre las muestras (p ≤ 0,05).') });
    const D = desempenoPanel(filas, est.atributos);
    B.push({ t: 'h3', x: tx('Desempeño de los panelistas') });
    B.push({ t: 'tabla', cols: [tx('Panelista'), tx('Acuerdo (r)'), ...(D.conReps ? [tx('Discrimina'), tx('Repetibilidad')] : []), tx('Atención')],
      filas: D.panelistas.map(V => { const x = D.res[V]; return [nombres[V] ? `${V} (${nombres[V]})` : V, fx(x.acuerdo), ...(D.conReps ? [x.discrimina == null ? '—' : pct(x.discrimina), fx(x.repetibilidad)] : []), x.alertas.map(txSiHay).join(', ')]; }) });
    B.push({ t: 'p', chico: true, x: tx('Acuerdo: correlación de las medias del panelista con las del resto del panel. Discrimina: porcentaje de atributos en que separa las muestras (ANOVA con sus repeticiones). Repetibilidad: su error relativo a la mediana del panel (1 = igual).') });
  } else if (t === 'cata') {
    const conG = !(est.cata && est.cata.gusto === false), filas = filasResultados(est, priv, resp).filter(f => f.CodigoProducto !== 'IDEAL');
    const R = analizarCata(filas, est.atributos, { gusto: conG });
    if (conG && R.agrado) {
      B.push({ t: 'h3', x: tx('Aceptabilidad (1 a 9)') });
      B.push({ t: 'fig', titulo: tx('Aceptabilidad media por muestra'), svg: svgBarrasInf(R.agrado.vinos.map(x => ({ label: x.v, valor: x.media })), 9) });
      B.push({ t: 'p', chico: true, x: tx('ANOVA (muestra + consumidor): F = {0}, {1}.', fx(R.agrado.F), pIgual(R.agrado.p)) });
    }
    B.push({ t: 'h3', x: tx('Frecuencia de citación de los términos') });
    B.push({ t: 'tabla', cols: [tx('Término'), ...R.vinos, tx('p (Q de Cochran)')], filas: est.atributos.map(a => [a, ...R.vinos.map(v => (R.n[v] ? pct(R.tabla[v][a] / R.n[v]) : '—')), fP(R.q && R.q.porTermino && R.q.porTermino[a] ? R.q.porTermino[a].p : null)]) });
  } else if (t === 'jar') {
    const escala = est.escala === 3 ? 3 : 5, R = analizarJar(filasResultados(est, priv, resp), est.atributos, escala);
    B.push({ t: 'h3', x: tx('Aceptabilidad (1 a 9)') });
    B.push({ t: 'fig', titulo: tx('Aceptabilidad media por muestra'), svg: svgBarrasInf(R.agrado.vinos.map(x => ({ label: x.v, valor: x.media })), 9) });
    B.push({ t: 'tabla', cols: [tx('Muestra'), 'n', tx('Media'), tx('Desvío'), tx('Les gusta (6–9)')], filas: R.agrado.vinos.map(x => [x.v, String(x.n), fx(x.media), fx(x.sd), x.n ? pct(x.gustan / x.n) : '—']) });
    B.push({ t: 'p', chico: true, x: tx('ANOVA (muestra + consumidor): F = {0}, {1}.', fx(R.agrado.F), pIgual(R.agrado.p)) });
    B.push({ t: 'h3', x: tx('Distribución JAR (le falta / justo / le sobra)') });
    B.push({ t: 'tabla', cols: [tx('Característica'), ...R.vinos], filas: est.atributos.map(a => [a, ...R.vinos.map(v => { const d = R.porVino[v][a]; return d.n ? `${pct(d.poco.pct)} / ${pct(d.pJusto)} / ${pct(d.mucho.pct)}` : '—'; })]) });
    B.push({ t: 'h3', x: tx('Penalidades (todas las muestras juntas)') });
    const pen = est.atributos.flatMap(a => ['poco', 'mucho'].map(gr => ({ a, gr, ...R.todos[a][gr] }))).filter(x => x.n && x.caida != null).sort((a, b) => (b.ponderada || 0) - (a.ponderada || 0));
    B.push({ t: 'tabla', cols: [tx('Característica'), tx('Grupo'), tx('% consumidores'), tx('Caída'), tx('Ponderada'), 'p'], filas: pen.map(x => [x.a, x.gr === 'poco' ? tx('le falta') : tx('le sobra'), pct(x.pct), fx(x.caida), fx(x.ponderada), fP(x.p)]) });
    const graves = pen.filter(x => x.pct >= 0.2 && x.caida >= 1);
    B.push({ t: 'p', x: graves.length ? tx('Conviene revisar: {0}.', graves.map(x => tx('{0} ({1} para el {2}, con una caída de {3} puntos)', x.a, x.gr === 'poco' ? tx('le falta') : tx('le sobra'), pct(x.pct), fx(x.caida))).join('; ')) : tx('Ninguna característica supera a la vez el 20 % de consumidores y una caída de 1 punto.') });
  } else if (t === 'triangular' || esDiferencia(t)) {
    const esTri = t === 'triangular', p0 = esTri ? 1 / 3 : P0_DIF[t];
    const pares = esTri ? analizarTriangular(priv, resp).porPar : analizarDiferencia(t, priv, resp).porPar;
    if (t === 'igualdif') B.push({ t: 'tabla', cols: [tx('Par'), tx('Distintos dichos “distintos”'), tx('Iguales dichos “distintos”'), tx('p (Fisher)'), tx('Conclusión')],
      filas: pares.map(p => [`${p.a} vs ${p.b}`, tx('{0} de {1}', p.hD, p.nD), tx('{0} de {1}', p.fS, p.nS), fP(p.p), p.p != null && p.p <= 0.05 ? tx('Hay diferencia') : tx('No se demostró diferencia')]) });
    else B.push({ t: 'tabla', cols: [tx('Par'), tx('Aciertos'), tx('Mínimo (α = 0,05)'), 'p', tx('pd (lím. sup. 95 %)'), tx('Conclusión')],
      filas: pares.map(p => { const min = p.n ? minimoCorrectasP(p.n, 0.05, p0) : null, d = discriminadoresP(p.x, p.n, p0, 0.05);
        return [`${p.a} vs ${p.b}`, tx('{0} de {1}', p.x, p.n), min == null ? '—' : String(min), fP(p.p), `${pct(d.pd)} (${pct(d.limSup)})`, p.p != null && p.p <= 0.05 ? tx('Hay diferencia') : tx('No se demostró diferencia')]; }) });
    B.push({ t: 'p', chico: true, x: t === 'igualdif' ? tx('Prueba exacta de Fisher unilateral sobre la tabla tipo de par × respuesta.') : tx('Binomial exacta con p₀ = {0}. pd: proporción estimada de personas que perciben la diferencia.', p0 === 0.5 ? '1/2' : '1/3') });
  } else if (t === 'ranking') {
    const prods = productosRanking(priv), A = analizarRanking(bloquesRanking(priv, resp), prods);
    const sig = A.p != null && A.p <= 0.05;
    if (A.b >= 2) {
      B.push({ t: 'p', x: tx('{0} (test de Friedman: χ² = {1}, {2} gl, {3}; {4} rankings completos).', sig ? tx('Hay diferencias entre las muestras') : tx('No se encontraron diferencias entre las muestras'), fx(A.chi2), A.gl, pIgual(A.p), A.b) });
      B.push({ t: 'tabla', cols: [tx('Muestra'), tx('Suma de rangos'), tx('Rango medio'), ...(sig ? [tx('Grupo')] : []), ...Array.from({ length: A.k }, (_, i) => tx('{0}.º', i + 1))],
        filas: [...prods].sort((a, b) => A.suma[a] - A.suma[b]).map(p => [p, String(A.suma[p]), fmt(A.media[p], 2), ...(sig ? [A.letras[p]] : []), ...A.dist[p].map(String)]) });
      B.push({ t: 'p', chico: true, x: `${lecturaRanking(est)} ${tx('Las columnas 1.º, 2.º… dicen cuántas veces quedó cada muestra en cada lugar.')}${sig ? ' ' + tx('Muestras con distinta letra difieren: comparación de sumas de rangos de la ISO 8587 (diferencia mínima {0}, α = 0,05).', fx(A.dms)) : ''}` });
    }
  } else if (t === 'ti') {
    const todos = registrosTI(priv, resp), prods = productosTI(priv, todos), tMax = tMaxTI(est, todos), NP = NOMBRES_PARAM_TI();
    est.atributos.forEach(a => {
      const regs = todos.filter(r => r.atributo === a); if (!regs.length) return;
      const cs = prods.map(v => ({ v, c: curvaMedia(regs.filter(r => r.vino === v), tMax) })).filter(o => o.c.n);
      const yMax = Math.min(1, Math.max(0.4, Math.ceil(Math.max(...cs.map(o => Math.max(...o.c.media))) / ESCALA_TI * 5 + 0.2) / 5));
      if (est.atributos.length > 1) B.push({ t: 'h3', x: a });
      B.push({ t: 'fig', titulo: tx('{0}: curva media de intensidad por producto', a), svg: svgCurvasInf(cs[0].c.x, cs.map((o, i) => ({ nombre: o.v, color: PALETA_INF[i % PALETA_INF.length], valores: o.c.media.map(m => m / ESCALA_TI) })), { yMax, fy: v => fmtTI(v * ESCALA_TI), xTit: tx('Segundos (intensidad de 0 a 10)') }) });
      const T = tablaParametrosTI(regs, cs.map(o => o.v));
      B.push({ t: 'tabla', cols: [tx('Parámetro'), ...cs.map(o => o.v), tx('p (ANOVA)')], filas: Object.keys(T).map(k => [NP[k], ...cs.map(o => `${fmtTI(T[k].media[o.v])}${T[k].p != null && T[k].p <= 0.05 && T[k].letras[o.v] ? ' ' + T[k].letras[o.v] : ''}`), fP(T[k].p)]) });
    });
    B.push({ t: 'p', chico: true, x: tx('Medias de los parámetros de las curvas individuales; ANOVA con producto y panelista. Si p ≤ 0,05, los productos con distinta letra difieren (LSD de Fisher, α = 0,05). Plateau: tiempo con al menos el 90 % de la intensidad máxima. Área en intensidad × segundo.') });
  } else if (esTemporal(t)) {
    const regs = registrosTemporales(priv, resp), esT = t === 'tds', tMax = Math.max(1, (est.temporal && est.temporal.duracion) || 0, ...regs.map(r => r.dur));
    const usados = new Set(regs.map(r => r.vino)), vs = [...vinos.filter(v => usados.has(v)), ...[...usados].filter(v => !vinos.includes(v))];
    vs.forEach(v => {
      const c = curvas(regs.filter(r => r.vino === v), est.atributos, t, { estandarizar: esT, puntos: 101, tMax }), niv = nivelesTDS(est.atributos.length, c.n);
      const yMax = Math.max(0.4, Math.min(1, Math.ceil(Math.max(...est.atributos.map(a => Math.max(...c.prop[a])), niv.ps || 0) * 10 + 0.5) / 10));
      B.push({ t: 'fig', titulo: tx('{0}: {1} ({2} evaluaciones)', v, esT ? tx('tasa de dominancia') : tx('proporción de citación'), c.n),
        svg: svgCurvasInf(c.x, est.atributos.map((a, i) => ({ nombre: a, color: PALETA_INF[i % PALETA_INF.length], valores: suavizar(c.prop[a], 7) })), { estd: esT, yMax,
          lineas: esT && c.n ? [{ y: niv.p0, etiqueta: tx('azar'), color: '#9ca3af' }, { y: niv.ps, etiqueta: tx('significación'), color: '#111827' }] : [] }) });
    });
    const porV = Object.fromEntries(vs.map(v => [v, resumen(regs.filter(r => r.vino === v), est.atributos, t)]));
    B.push({ t: 'tabla', cols: [tx('Atributo'), ...vs], filas: est.atributos.map(a => [a, ...vs.map(v => pct(porV[v].porAtributo[a].fracMedia))]) });
    B.push({ t: 'p', chico: true, x: tx('Porcentaje medio del tiempo en que cada atributo fue {0}.', esT ? tx('dominante (tiempo estandarizado; Pineau et al., 2009)') : tx('marcado (Castura et al., 2016)')) });
  } else if (t === 'concurso') {
    const R = resultadosConcurso(est, priv, resp);
    B.push({ t: 'tabla', cols: [tx('Muestra'), tx('Producto'), tx('Categoría'), tx('Nota'), tx('Medalla')], filas: R.muestras.map(m => [m.codigo, m.vino, m.categoria || '', fx(m.nota, 1), m.medalla || m.motivo || '']) });
    B.push({ t: 'p', chico: true, x: tx('Nota: promedio de los jurados después de descartar las notas que se apartan 7 puntos o más; medallas según la norma OIV, con el límite del 30 % de las muestras.') });
  } else if (t === 'formulario') {
    const fr = resp.filter(r => r.CodigoProducto === 'FORM');
    ((est.formulario && est.formulario.preguntas) || []).filter(q => ['multiple', 'casillas', 'desplegable'].includes(q.tipo)).forEach(q => {
      const vals = fr.map(r => (r.valores || {})[q.id]).filter(v => v != null && v !== '');
      const cuenta = Object.fromEntries(q.opciones.map(o => [o, 0])); let otras = 0;
      vals.forEach(v => (Array.isArray(v) ? v : [v]).forEach(x => { if (x in cuenta) cuenta[x]++; else otras++; }));
      B.push({ t: 'h3', x: q.titulo });
      B.push({ t: 'tabla', cols: [tx('Opción'), tx('Respuestas'), '%'], filas: [...Object.entries(cuenta), ...(otras ? [[tx('Otra'), otras]] : [])].map(([o, k]) => [o, String(k), vals.length ? pct(k / vals.length) : '—']) });
    });
    ((est.formulario && est.formulario.preguntas) || []).filter(q => ['escala', 'numero'].includes(q.tipo)).forEach(q => {
      const vals = fr.map(r => Number((r.valores || {})[q.id])).filter(x => isFinite(x));
      B.push({ t: 'p', x: tx('{0}: media {1} ({2} respuestas).', q.titulo, fx(vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null), vals.length) });
    });
  } else {
    B.push({ t: 'p', x: tx('Los resultados de {0} (mapas y grupos) se ven en el Análisis en vivo de LibreSense y en la app de análisis en R; este informe resume el diseño y la participación.', txSiHay(tec.nombre)) });
  }
  // ---- 4. método y datos
  B.push({ t: 'h2', x: tx('4. Datos') });
  B.push({ t: 'p', chico: true, x: tx('Datos recogidos y analizados con LibreSense (https://anibalacatania.github.io/libresense/). Informe generado el {0}. Los datos completos se descargan desde la pestaña Resultados del estudio.', new Date().toLocaleDateString(loc())) });
  return B;
}

function BloqueInforme({ b, i }) {
  if (b.t === 'h2') return <h2 className="text-xl font-bold text-gray-900 mt-6 mb-2 border-b pb-1">{b.x}</h2>;
  if (b.t === 'h3') return <h3 className="text-base font-bold text-gray-800 mt-4 mb-1">{b.x}</h3>;
  if (b.t === 'p') return <p className={`${b.chico ? 'text-xs text-gray-500' : 'text-sm text-gray-800'} my-2 whitespace-pre-line`}>{b.x}</p>;
  if (b.t === 'lista') return <ul className="list-disc pl-5 text-sm my-2">{b.items.map((x, k) => <li key={k}>{x}</li>)}</ul>;
  if (b.t === 'tabla') return (
    <div className="overflow-x-auto my-2"><table className="text-xs border border-gray-300 border-collapse">
      {!b.sinEncabezado && <thead><tr className="bg-gray-100">{b.cols.map((c, k) => <th key={k} className="border border-gray-300 px-2 py-1 text-left">{c}</th>)}</tr></thead>}
      <tbody>{b.filas.map((f, r) => <tr key={r}>{f.map((c, k) => <td key={k} className={`border border-gray-300 px-2 py-1 ${b.sinEncabezado && k === 0 ? 'font-semibold bg-gray-50' : ''}`}>{c}</td>)}</tr>)}</tbody>
    </table></div>);
  if (b.t === 'fig') return <figure className="my-3 break-inside-avoid" data-fig={i}><div className="max-w-full overflow-x-auto">{b.svg}</div><figcaption className="text-xs text-gray-500 mt-1">{b.titulo}</figcaption></figure>;
  return null;
}

// SVG del informe → PNG (para el Word)
function svgAPng(svg) {
  return new Promise((res, rej) => {
    const w = Number(svg.getAttribute('width')) || 600, h = Number(svg.getAttribute('height')) || 300, esc = 2;
    const xml = new XMLSerializer().serializeToString(svg);
    const img = new Image();
    img.onload = () => { const c = document.createElement('canvas'); c.width = w * esc; c.height = h * esc; const x = c.getContext('2d'); x.fillStyle = 'white'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(b => b.arrayBuffer().then(buf => res({ datos: new Uint8Array(buf), w, h })), 'image/png'); };
    img.onerror = rej;
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
  });
}
async function informeWord(est, bloques, raiz) {
  const D = await import('docx');
  const { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, ImageRun, ShadingType, AlignmentType } = D;
  const hijos = [
    new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun(est.nombre)] }),
    new Paragraph({ children: [new TextRun({ text: `${tx('Informe de LibreSense ·')} ${txSiHay((TECNICAS[est.tecnica] || TECNICAS.descriptiva).nombre)}`, color: '6B7280' })] }),
  ];
  for (const [i, b] of bloques.entries()) {
    if (b.t === 'h2') hijos.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(b.x)] }));
    else if (b.t === 'h3') hijos.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(b.x)] }));
    else if (b.t === 'p') hijos.push(new Paragraph({ children: [new TextRun({ text: b.x, size: b.chico ? 18 : 22, color: b.chico ? '6B7280' : '111827' })] }));
    else if (b.t === 'lista') b.items.forEach(x => hijos.push(new Paragraph({ bullet: { level: 0 }, children: [new TextRun(x)] })));
    else if (b.t === 'tabla') {
      const celda = (x, enc) => new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: String(x ?? ''), bold: enc, size: 18 })] })],
        ...(enc ? { shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F3F4F6' } } : {}) });
      const filas = [...(b.sinEncabezado ? [] : [new TableRow({ tableHeader: true, children: b.cols.map(c => celda(c, true)) })]),
        ...b.filas.map(f => new TableRow({ children: f.map((c, k) => celda(c, b.sinEncabezado && k === 0)) }))];
      hijos.push(new Table({ rows: filas, width: { size: 100, type: WidthType.PERCENTAGE } }));
      hijos.push(new Paragraph(''));
    } else if (b.t === 'fig') {
      const svg = raiz.querySelector(`[data-fig="${i}"] svg`);
      if (svg) {
        const img = await svgAPng(svg), ancho = Math.min(600, img.w);
        hijos.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ type: 'png', data: img.datos, transformation: { width: ancho, height: Math.round(img.h * ancho / img.w) } })] }));
      }
      hijos.push(new Paragraph({ children: [new TextRun({ text: b.titulo, italics: true, size: 18, color: '6B7280' })] }));
    }
  }
  const doc = new Document({ creator: 'LibreSense', title: est.nombre, styles: { default: { document: { run: { font: 'Calibri' } } } }, sections: [{ children: hijos }] });
  const blob = await Packer.toBlob(doc);
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${nombreArchivo(est.nombre)}_informe.docx`; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function InformeEstudio({ eid, rol, volver }) {
  const [x, setX] = useState(null);
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const raiz = useRef(null);
  useEffect(() => { (async () => {
    try {
      const [est, priv, resp] = await Promise.all([datos.leerEstudio(eid), datos.disenoPrivado(eid), datos.respuestasEstudio(eid)]);
      const nombres = { ...(await datos.nombresPanelistas(eid).catch(() => ({}))) };
      (await datos.fichero(rol === 'super').catch(() => [])).forEach(p => { if (p.estudios && p.estudios[eid]) nombres[p.estudios[eid]] = p.nombre; });
      setX({ est: { ...est, id: eid }, bloques: bloquesInforme({ ...est, id: eid }, priv, resp, nombres) });
    } catch (e) { setMsg({ t: 'error', m: textoError(e) }); }
  })(); }, [eid]);
  if (!x) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Armando el informe…')}</p></div>;
  const word = async () => { setOcupado(true); setMsg(null); try { await informeWord(x.est, x.bloques, raiz.current); } catch (e) { setMsg({ t: 'error', m: tx('No se pudo armar el Word: ') + textoError(e) }); } setOcupado(false); };
  return (
    <div data-informe>
      <div className="flex flex-wrap items-center gap-2 mb-4 no-print">
        <button onClick={volver} className="text-sm text-purple-700 hover:underline mr-2">{tx('← Volver al estudio')}</button>
        <button onClick={word} disabled={ocupado} className={btn + ' bg-blue-700 hover:bg-blue-800 text-white'} data-informe-word>{ocupado ? tx('Armando…') : tx('⬇ Descargar Word (.docx)')}</button>
        <button onClick={() => window.print()} className={btn + ' bg-gray-800 hover:bg-gray-900 text-white'} data-informe-pdf>{tx('🖨 Imprimir o guardar PDF')}</button>
        <span className="text-xs text-gray-500">{tx('Para el PDF, elegí “Guardar como PDF” en la ventana de impresión.')}</span>
      </div>
      <Mensaje msg={msg}/>
      <article ref={raiz} className="max-w-3xl mx-auto bg-white">
        <h1 className="text-3xl font-bold text-gray-900">{x.est.nombre}</h1>
        <p className="text-sm text-gray-500 mb-2">{tx('Informe de LibreSense ·')} {txSiHay((TECNICAS[x.est.tecnica] || TECNICAS.descriptiva).nombre)}</p>
        {x.bloques.map((b, i) => <BloqueInforme key={i} b={b} i={i} />)}
      </article>
    </div>);
}

// panel de permisos de un administrador "solo sus estudios": técnicas para crear estudios y análisis en R
function PermisosAdmin({ a, guardar, cerrar }) {
  const todas = todasLasTecnicas().map(x => x.k);
  const [sel, setSel] = useState(new Set(a.tecnicas || todas));
  const [shiny, setShiny] = useState(a.shiny);
  const cambiar = (k, v) => { const n = new Set(sel); v ? n.add(k) : n.delete(k); setSel(n); };
  const lista = todas.filter(k => sel.has(k));
  return (
    <div className="w-full rounded-lg border border-purple-200 bg-purple-50 p-3 mt-1" data-panel-permisos={a.email}>
      <div className="flex items-center justify-between gap-2 mb-2">
        <b className="text-sm text-gray-800">{tx('Puede crear estudios de:')}</b>
        <span className="text-xs space-x-3">
          <button type="button" onClick={() => setSel(new Set(todas))} className="text-purple-700 hover:underline">{tx('Todas')}</button>
          <button type="button" onClick={() => setSel(new Set())} className="text-purple-700 hover:underline">{tx('Ninguna')}</button>
        </span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1 mb-3">
        {todasLasTecnicas().map(x => (
          <label key={x.k} className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={sel.has(x.k)} onChange={e => cambiar(x.k, e.target.checked)} className="w-4 h-4" data-permiso-tecnica={x.k} />
            {txSiHay(TECNICAS[x.k].corto)}
          </label>))}
      </div>
      <label className="flex items-center gap-2 text-sm mb-3">
        <input type="checkbox" checked={shiny} onChange={e => setShiny(e.target.checked)} className="w-4 h-4" data-permiso-shiny />
        <span><b>{tx('Análisis completo en R (Shiny)')}</b> {tx('desde sus estudios')}</span>
      </label>
      <div className="flex gap-2">
        <button onClick={() => guardar({ tecnicas: lista.length === todas.length ? null : lista, shiny })} className={btn + ' bg-purple-600 hover:bg-purple-700 text-white'}>{tx('Guardar')}</button>
        <button onClick={cerrar} className="text-sm text-gray-500 hover:underline">{tx('Cancelar')}</button>
      </div>
    </div>);
}

function Administradores({ yo }) {
  const [lista, setLista] = useState(null);
  const [nuevo, setNuevo] = useState('');
  const [rolNuevo, setRolNuevo] = useState('admin');
  const [msg, setMsg] = useState(null);
  const [abierto, setAbierto] = useState(null);   // administrador con el panel de permisos abierto
  const resumenPermisos = a => [
    a.tecnicas ? tx('Técnicas: {0}', a.tecnicas.length ? a.tecnicas.map(k => txSiHay((TECNICAS[k] || {}).corto || k)).join(', ') : tx('ninguna')) : tx('Todas las técnicas'),
    a.shiny ? tx('con análisis en R') : tx('sin análisis en R')].join(' · ');
  const cargar = () => datos.listarAdmins().then(setLista).catch(e => setMsg({ t: 'error', m: textoError(e) }));
  useEffect(() => { cargar(); }, []);
  const valido = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(nuevo.trim());
  const hacer = async (fn) => { setMsg(null); try { await fn(); cargar(); } catch (x) { setMsg({ t: 'error', m: textoError(x) }); } };
  const ROLES = { admin: tx('Administrador (solo sus estudios)'), super: tx('Administrador total') };
  return (
    <div className="max-w-2xl">
      <h2 className="text-xl font-bold text-gray-800 mb-1">{tx('Administradores')}</h2>
      <p className="text-sm text-gray-600 mb-1">{tx('Cuentas de Google que pueden entrar a la administración.')}</p>
      <ul className="text-sm text-gray-600 mb-4 list-disc ml-5">
        <li><b>{tx('Administrador:')}</b> {tx('crea estudios y solo ve y maneja los suyos (resultados, análisis, configuración). No ve los de los demás ni esta lista.')}</li>
        <li><b>{tx('Administrador total:')}</b> {tx('ve y maneja todos los estudios y agrega o quita administradores.')}</li>
      </ul>
      <p className="text-sm text-gray-600 mb-4">{tx('Con “Permisos” elegís, para cada administrador, con qué técnicas puede crear estudios nuevos y si puede abrir el análisis completo en R. Sus estudios ya creados no cambian.')}</p>
      <Mensaje msg={msg}/>
      {!lista ? <p className="text-gray-500">{tx('Cargando…')}</p> : (
        <ul className="divide-y border rounded-lg mb-4">{lista.map(a => (
          <li key={a.email} className="flex flex-wrap items-center justify-between gap-2 p-3">
            <span>{a.email}{a.email === yo && <span className="text-xs text-gray-400 ml-2">{tx('(vos)')}</span>}</span>
            {a.email === yo
              ? <span className="text-xs font-bold px-2 py-1 rounded-full bg-purple-100 text-purple-700">{ROLES[a.rol]}</span>
              : <span className="flex items-center gap-3">
                  <select value={a.rol} onChange={e => hacer(() => datos.cambiarRolAdmin(a.email, e.target.value))} className="border rounded px-2 py-1 text-sm">
                    {Object.entries(ROLES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
                  </select>
                  {a.rol === 'admin' && <button onClick={() => setAbierto(abierto === a.email ? null : a.email)} aria-expanded={abierto === a.email}
                    className="text-sm text-purple-700 hover:underline" data-permisos-de={a.email}>{tx('Permisos')}</button>}
                  <button onClick={() => hacer(() => datos.quitarAdmin(a.email))} className="text-sm text-red-600 hover:underline">{tx('Quitar')}</button>
                </span>}
            {a.email !== yo && a.rol === 'admin' && <p className="w-full text-xs text-gray-500 -mt-1">{resumenPermisos(a)}</p>}
            {abierto === a.email && a.rol === 'admin' && <PermisosAdmin a={a} cerrar={() => setAbierto(null)}
              guardar={p => hacer(async () => { await datos.cambiarPermisosAdmin(a.email, p); setAbierto(null); })} />}
          </li>))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <input className={inp + ' mt-0 flex-1 min-w-[14rem]'} value={nuevo} onChange={e => setNuevo(e.target.value)} placeholder="correo@gmail.com" />
        <select value={rolNuevo} onChange={e => setRolNuevo(e.target.value)} className="border-2 border-gray-200 rounded-lg px-2 text-sm">
          {Object.entries(ROLES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
        </select>
        <button disabled={!valido} onClick={() => hacer(async () => { await datos.agregarAdmin(nuevo, rolNuevo); setNuevo(''); setRolNuevo('admin'); })}
          className={btn + ' bg-purple-600 hover:bg-purple-700 text-white whitespace-nowrap'}>{tx('Agregar')}</button>
      </div>
    </div>
  );
}

// =====================================================================
// autoría: una línea discreta al pie de todas las pantallas (panelistas y administración)
const AUTOR = 'Aníbal Catania', CORREO = 'anibalacatania@gmail.com';

// selector de idioma ES / EN (queda guardado en el dispositivo)
function SelectorIdioma({ claro = false, className = '' }) {
  const l = getIdioma();
  const b = k => `px-2 py-0.5 rounded-full text-xs font-bold transition ${l === k
    ? (claro ? 'bg-gray-800 text-white' : 'bg-white text-purple-800') : (claro ? 'text-gray-600 hover:bg-gray-200' : 'text-white/80 hover:bg-white/20')}`;
  return (
    <div className={`inline-flex items-center gap-0.5 rounded-full p-0.5 ${claro ? 'bg-gray-100' : 'bg-black/30 backdrop-blur'} ${className}`} role="group" aria-label="Idioma / Language" data-idioma={l}>
      <button type="button" onClick={() => setIdioma('es')} className={b('es')} aria-pressed={l === 'es'} lang="es" title="Español">ES</button>
      <button type="button" onClick={() => setIdioma('en')} className={b('en')} aria-pressed={l === 'en'} lang="en" title="English">EN</button>
    </div>);
}
const Firma = () => (
  <footer className="no-print text-center text-xs text-white/50 px-4 pb-4 leading-relaxed">
    {tx('LibreSense · desarrollada por')} {AUTOR} ·{' '}
    <a href={`mailto:${CORREO}`} className="underline decoration-white/30 hover:text-white/80">{CORREO}</a> ·{' '}
    <a href={(__DEMO__ ? '../web/' : 'web/') + (getIdioma() === 'en' ? 'en/' : '')} className="underline decoration-white/30 hover:text-white/80">{tx('Qué es LibreSense')}</a>
    {/* solo en la administración: a los panelistas no se los distrae mientras evalúan */}
    {location.hash.startsWith('#admin') && <> ·{' '}<a href="https://cafecito.app/acatania77" target="_blank" rel="noopener" className="underline decoration-white/30 hover:text-white/80" data-cafecito>{tx('☕ Invitame un café')}</a></>}
  </footer>
);

// modo demostración: aviso fijo arriba, con el botón para volver a empezar
function AvisoDemo() {
  const [seguro, setSeguro] = useState(false);
  return (
    <div className="no-print sticky top-0 z-50 bg-amber-300 text-amber-950 text-sm px-4 py-2 flex flex-wrap items-center gap-x-4 gap-y-1 shadow" data-aviso-demo>
      <span><b>{tx('🧪 Modo demostración.')}</b> {tx('Probá LibreSense con estudios de ejemplo: lo que hagas queda solo en este navegador y no se guarda en la nube.')}
        <span className="hidden md:inline"> {tx('Para hacer de panelista, abrí el link de un estudio (en Configuración) en otra pestaña y elegí uno de los últimos 3 números: todavía no respondieron.')}</span></span>
      <span className="ml-auto flex items-center gap-3">
        {seguro ? <><span>{tx('¿Borrar todo y volver a los ejemplos?')}</span><button onClick={() => import('./demo.js').then(m => m.reiniciarDemo())} className="font-bold underline" data-reiniciar-demo>{tx('Sí, empezar de nuevo')}</button>
            <button onClick={() => setSeguro(false)} className="underline">{tx('No')}</button></>
          : <button onClick={() => setSeguro(true)} className="font-semibold underline">{tx('Volver a empezar')}</button>}
        <a href={getIdioma() === 'en' ? '../web/en/#empezar' : '../web/#empezar'} className="font-semibold underline">{tx('Usar LibreSense de verdad')}</a>
        <SelectorIdioma claro />
      </span>
    </div>);
}

function Raiz() {
  const [hash, setHash] = useState(location.hash);
  const [listo, setListo] = useState(!__DEMO__);
  const [, setIdiomaVisto] = useState(getIdioma());
  useEffect(() => alCambiarIdioma(setIdiomaVisto), []);   // al cambiar de idioma se vuelve a dibujar todo
  useEffect(() => { const f = () => setHash(location.hash); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  useEffect(() => {
    if (!__DEMO__) return;
    if (!location.hash && !location.search) location.hash = '#admin';   // la demo arranca en la administración
    import('./demo.js').then(m => m.sembrarDemo(datos)).catch(e => console.error(e)).finally(() => setListo(true));
  }, []);
  if (!listo) return <div className="min-h-screen grid place-items-center text-white text-lg">{tx('Preparando la demostración…')}</div>;
  const admin = esRutaAdmin(hash);
  return <>{__DEMO__ && <AvisoDemo/>}
    {!__DEMO__ && !admin && <SelectorIdioma className="no-print fixed top-2 right-2 z-40" />}
    {admin ? <AdminApp/> : <PanelApp/>}<Firma/>
    {!__DEMO__ && admin && <div className="no-print text-center pb-4"><SelectorIdioma /></div>}</>;
}
createRoot(document.getElementById('root')).render(<Raiz/>);
