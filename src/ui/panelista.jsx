// App del panelista: elegir estudio, número o nombre, sesiones y evaluación muestra por muestra.
import React, { useState, useEffect, useMemo, useRef } from 'react';
import * as datos from 'datos';
import { ordenNatural, TAM_DIF } from '../diseno.js';
import { INFO_DIF } from '../diferencia.js';
import { GUSTO } from '../cata.js';
import { codigoCorrecto, normalizarCodigo } from '../acceso.js';
import { fichaDe, TECNICAS, nombreTecnica, palabraLista, etiquetasRata, bloquesDe } from '../tecnicas.js';
import { tx, txSiHay, getIdioma } from '../i18n.js';
import { Cargando, Check, EstadoNube, LS, Lock, manualUrl, Tarjeta, Wine, usePendientes } from './comun.jsx';
import { ConsentimientoRechazado, ContenidoConsentimiento, versionConsentimiento } from './consentimiento.jsx';
import { EvaluacionTriangular } from './triangular.jsx';
import { FichaConcurso } from './concurso.jsx';
import { EvaluacionDescriptiva, EvaluacionRata } from './evaluacion.jsx';
import { EvaluacionCata } from './cata.jsx';
import { SesionFlash } from './flash.jsx';
import { SesionNapping } from './napping.jsx';
import { SesionRanking } from './ranking.jsx';
import { SesionSorting } from './sorting.jsx';
import { ResponderFormulario } from './formulario.jsx';
import { EvaluacionTemporal, esTemporal } from './temporal.jsx';
import { EvaluacionTI } from './ti.jsx';
import { EvaluacionDiferencia, esDiferencia, faltaDif } from './diferencia.jsx';
import { EvaluacionJar } from './jar.jsx';
import { PantallaDescanso, admiteDescanso, segundosDescanso } from './descanso.jsx';
import { DescriptoresLibre } from './libre.jsx';
import { EvaluacionPSP, faltaPSP, valoresPSP } from './psp.jsx';
import { EvaluacionAbierta, configAbierta, faltaAbierta, valoresAbierta } from './abiertas.jsx';
import { EvaluacionIdeal, faltaIdeal, valoresIdeal } from './ideal.jsx';

export function PanelApp() {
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
  const [descanso, setDescanso] = useState(null);       // { hasta, largo, ses }: cuenta regresiva entre muestras
  const reinVisto = useRef(undefined);
  const pendN = usePendientes();
  const pendientes = Math.max(pendN, progPend ? 1 : 0);

  const estudio = (estudios || []).find(e => e.id === eid) || null;
  // Perfil de libre elección: cada panelista evalúa con su propia lista (progreso._atributos)
  const esLibre = !!(estudio && estudio.tecnica === 'libre');
  const [atribLocal, setAtribLocal] = useState(null);
  const [sesionTrasDesc, setSesionTrasDesc] = useState(null);
  const misAtributos = esLibre ? (atribLocal || (progreso && progreso._atributos) || []) : null;
  const atributos = estudio ? (esLibre ? misAtributos : estudio.atributos) : [];
  const unicoEstudio = estudios && estudios.length === 1;
  const esRata = estudio && estudio.tecnica === 'rata';
  const esCata = estudio && estudio.tecnica === 'cata';
  const esJar = !!(estudio && estudio.tecnica === 'jar');
  const conGusto = esCata && !(estudio.cata && estudio.cata.gusto === false);
  const conIdeal = esCata && !!(estudio.cata && estudio.cata.ideal);
  const [idealLocal, setIdealLocal] = useState(false);
  const idealHecho = idealLocal || !!(progreso && progreso._ideal && progreso._ideal.length);
  const claves = conGusto || esJar ? [GUSTO, ...atributos] : atributos;
  const bloques = useMemo(() => (estudio ? bloquesDe(esLibre ? { atributos, estructura: null } : estudio, `${eid}|${valuador}`) : []), [estudio, eid, valuador, esLibre && atributos.join('|')]);
  // código de acceso: si el estudio lo pide, se ingresa una vez y queda recordado en el dispositivo
  const [, setAccesoTick] = useState(0);
  const codGuardado = estudio && estudio.accesoHash ? LS.get('pf_acc_' + eid, '') : '';
  const accesoOk = !estudio || !estudio.accesoHash || (!!codGuardado && codigoCorrecto(estudio, codGuardado));
  if (estudio) datos.fijarCodigo(eid, estudio.accesoHash && accesoOk ? codGuardado : null);

  const esConcurso = !!(estudio && estudio.tecnica === 'concurso');
  const esTempo = !!(estudio && esTemporal(estudio.tecnica));
  const esTriangular = !!(estudio && estudio.tecnica === 'triangular');
  const esDif = !!(estudio && esDiferencia(estudio.tecnica));
  const esJuego = esTriangular || esDif;
  const esPsp = !!(estudio && estudio.tecnica === 'psp');
  const esAb = !!(estudio && estudio.tecnica === 'abierta'), cfgAb = esAb ? configAbierta(estudio) : null;
  const esIdealT = !!(estudio && estudio.tecnica === 'ideal');
  const polosP = (esPsp && estudio.psp && estudio.psp.polos) || [], modoP = (esPsp && estudio.psp && estudio.psp.modo) || 'escala';   // cada "muestra" de la sesión es un juego de varias copas
  const conNombre = !!(estudio && (estudio.ordenFijo || esConcurso || estudio.conNombre));   // opción didáctica y concursos: el panelista (jurado) pone su nombre
  const claveNombre = estudio ? `pf_nom_${eid}_${estudio.reinicio || 0}` : '';
  const quien = nombre || (esConcurso ? tx('Jurado {0}', String(valuador).replace(/^V/, '')) : tx('Panelista {0}', valuador));
  const entrarComo = (v, n = '') => { setValuador(v); setNombre(n); setHechasLocal({}); setIdealLocal(false); setPerfilLocal(false); setAtribLocal(null); setVista('sesiones'); };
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
    if (!progreso._atributos) setAtribLocal(null);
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

  const ceros = () => { const o = {}; if (!esJuego && !esIdealT) claves.forEach(a => o[a] = esConcurso ? -1 : 0); return o; };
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
  // descanso obligatorio entre muestras: se guarda en el dispositivo para que siga si recarga la página
  const claveDescanso = () => `pf_desc_${eid}_${valuador}`;
  const empezarDescanso = nHechas => {
    const seg = estudio && admiteDescanso(estudio.tecnica) ? segundosDescanso(estudio.descanso, nHechas) : 0;
    if (!seg) return;
    const d = { hasta: Date.now() + seg * 1000, largo: seg !== estudio.descanso.seg, ses: sesion.Sesion };
    LS.set(claveDescanso(), d); setDescanso(d);
  };
  const terminarDescanso = () => { LS.set(claveDescanso(), null); setDescanso(null); };
  const abrirSesion = (s, saltarPerfil = false, atrNuevos = null) => {
    setAviso('');
    if (sesionPendienteAntes(s)) return;
    if (cuest && cuest.momento === 'inicio' && !perfilHecho && !saltarPerfil) { setSesionTrasPerfil(s); setVista('cuestionario'); window.scrollTo(0, 0); return; }
    if (esLibre && !(atrNuevos || misAtributos).length) { setSesionTrasDesc(s); setVista('libreDesc'); window.scrollTo(0, 0); return; }
    const hechas = respondidas(s.Sesion);
    const primera = s.filas.findIndex(f => !hechas.has(f.Orden));
    const guardadas = esConcurso ? LS.get(claveFichas(s.Sesion), {}) || {} : {};
    setSesion(s); setFilas(s.filas); setBuffer(guardadas);
    const dd = LS.get(claveDescanso(), null);
    setDescanso(dd && dd.ses === s.Sesion && dd.hasta > Date.now() && estudio.descanso ? dd : null);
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
      empezarDescanso(todas.size); setIdx(sig); setValores(nb[filas[sig].Orden] || {}); window.scrollTo(0, 0); return;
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
      empezarDescanso(todas.size); setIdx(sig); setValores(nb[filas[sig].Orden] || {}); window.scrollTo(0, 0); return;
    }
    if (esPsp || esAb || esIdealT) {
      const fal = esIdealT ? faltaIdeal(atributos, valores) : esAb ? faltaAbierta(cfgAb, valores) : faltaPSP(polosP, modoP, valores);
      if (fal.length && esIdealT) { const el = document.getElementById(fal[0] === GUSTO ? 'gusto' : 'attr-' + fal[0]); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      if (fal.length) { setFaltan(fal); return; }
      setFaltan([]);
      datos.guardarRespuesta(eid, { Sesion: sesion.Sesion, Valuador: valuador, Orden: f.Orden, CodigoProducto: f.CodigoProducto, valores: esIdealT ? valoresIdeal(atributos, valores) : esAb ? valoresAbierta(cfgAb, valores) : valoresPSP(polosP, modoP, valores) })
        .catch(e => { if (e && e.code === 'permission-denied') setCerrado(true); });
      const nb = { ...buffer, [f.Orden]: { ...valores } }; setBuffer(nb);
      const hechas = new Set([...(hechasLocal[sesion.Sesion] || []), f.Orden]);
      setHechasLocal(prev => ({ ...prev, [sesion.Sesion]: [...hechas] }));
      const todas = respondidas(sesion.Sesion); hechas.forEach(o => todas.add(o));
      let sig = filas.findIndex((x, i) => i > idx && !todas.has(x.Orden));
      if (sig === -1) sig = filas.findIndex(x => !todas.has(x.Orden));
      if (sig === -1) { setVista('finSesion'); window.scrollTo(0, 0); return; }
      empezarDescanso(todas.size); setIdx(sig); setValores(nb[filas[sig].Orden] || {}); window.scrollTo(0, 0); return;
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
    empezarDescanso(todas.size); setIdx(sig); setValores(nb[filas[sig].Orden] || ceros()); window.scrollTo(0, 0);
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
        <p className="text-center mt-5"><a href={manualUrl()} target="_blank" rel="noopener" className="text-xs text-gray-400 hover:text-purple-600 hover:underline">{tx('Manual de uso (PDF, en español)')}</a></p>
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
        {esLibre && listo && misAtributos.length > 0 && (() => {
          const empezo = misSesiones.some(x => respondidas(x.Sesion).size > 0);
          return (
            <div className="mb-4 rounded-xl bg-orange-50 border border-orange-200 p-3 text-sm" data-mis-descriptores>
              <p className="text-orange-900"><b>{tx('Tus descriptores ({0}):', misAtributos.length)}</b> {misAtributos.join(' · ')}</p>
              {!empezo && <button onClick={() => { setSesionTrasDesc(null); setVista('libreDesc'); }} className="mt-1 text-orange-700 underline" data-cambiar-descriptores>{tx('Cambiar mi lista')}</button>}
            </div>);
        })()}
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

  if (vista === 'libreDesc' && esLibre) {
    return <DescriptoresLibre eid={eid} estudio={estudio} valuador={valuador} quien={quien} previos={misAtributos} defPrevios={(progreso && progreso._defLibre) || {}}
      pendientes={pendientes} cerrado={cerrado} volver={() => setVista('sesiones')}
      guardar={(lista, def) => {
        setAtribLocal(lista);
        datos.guardarAtributosLibre(eid, { Valuador: valuador, atributos: lista, def }).catch(e => { if (e && e.code === 'permission-denied') setCerrado(true); });
        if (sesionTrasDesc) { const s = sesionTrasDesc; setSesionTrasDesc(null); abrirSesion(s, true, lista); } else { setVista('sesiones'); window.scrollTo(0, 0); }
      }} />;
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
  if (descanso && descanso.ses === sesion.Sesion) {
    return <PantallaDescanso hasta={descanso.hasta} largo={descanso.largo} quien={quien} proxima={esJuego ? null : (filas[idx] || {}).CodigoProducto}
      salir={seguir => { if (seguir) terminarDescanso(); else { setDescanso(null); setVista('sesiones'); } window.scrollTo(0, 0); }} />;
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
            : esIdealT
            ? <EvaluacionIdeal bloques={bloques} valores={valores} cambiar={cambiar} faltan={faltan} />
            : esAb
            ? <EvaluacionAbierta cfg={cfgAb} valores={valores} cambiar={cambiar} faltan={faltan} />
            : esPsp
            ? <EvaluacionPSP polos={polosP} modo={modoP} valores={valores} cambiar={cambiar} faltan={faltan} />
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
            {esIdealT ? (faltan.includes(GUSTO) ? tx('Falta indicar cuánto te gusta la muestra') : tx('Falta marcar (la muestra y tu ideal): {0}', faltan.join(', '))) : esAb ? (faltan.includes(GUSTO) ? tx('Falta indicar cuánto te gusta la muestra') : tx('Escribí algo sobre la muestra antes de seguir')) : esPsp ? (modoP === 'triadica' ? tx('Elegí a qué referencia se parece más y a cuál menos') : tx('Falta marcar la referencia: {0}', faltan.join(', '))) : esJar ? (faltan.includes(GUSTO) ? tx('Falta indicar cuánto te gusta la muestra') : tx('Falta responder: {0}', faltan.map(txSiHay).join(', '))) : esDif ? (estudio.tecnica === 'duotrio' ? tx('Elegí cuál muestra es igual a la referencia (aunque no estés seguro)') : estudio.tecnica === 'tetrada' ? tx('Elegí las dos muestras que van juntas (aunque no estés seguro)') : tx('Indicá si las muestras son iguales o distintas')) : esTempo ? (faltan[0] === '_vacio' ? tx('No elegiste ninguna sensación dominante: tocá “Repetir esta muestra” y volvé a probarla') : (estudio.tecnica === 'ti' ? tx('Falta registrar: {0}', bloques.flatMap(b => b.attrs.map(x => x.k)).filter(a => !(valores._ti || {})[a]).join(', ')) : tx('Primero tocá Empezar y registrá la muestra hasta el final'))) : esTriangular ? tx('Elegí cuál es la muestra distinta (aunque no estés seguro)') : esCata ? tx('Falta indicar cuánto te gustó la muestra') : esConcurso ? (faltan.length > 3 ? tx('Faltan puntuar {0} criterios (marcados en rojo)', faltan.length) : tx('Falta puntuar: {0}', faltan.map(txSiHay).join(', '))) : tx('Falta indicar la intensidad de: {0}', faltan.join(', '))}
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

// cuestionario del consumidor (una vez por panelista)
export function CuestionarioConsumidor({ cuest, eid, valuador, quien, listo, alFinal = false }) {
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

export function PantallaNombre({ estudio, eid, guardado, listo, olvidar, otroEstudio, pendientes }) {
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

export function PantallaCodigo({ estudio, ok, volver }) {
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
