// Dúo-trío, tétrada e igual-diferente: pantalla del panelista, armado, servicio y análisis.
import React, { useState, useEffect, useMemo } from 'react';
import * as datos from 'datos';
import { generarDisenoDiferencia, TAM_DIF } from '../diseno.js';
import { analizarDiferencia, INFO_DIF, P0_DIF, minimoCorrectasP, discriminadoresP, panelistasNecesariosP } from '../diferencia.js';
import { tx, txSiHay } from '../i18n.js';
import { Campo, Mensaje, Wine, btn, estrellas, inp, textoError } from './comun.jsx';
import { EditorConsentimiento, errorConsentimiento, limpiarConsentimiento } from './consentimiento.jsx';
import { EditorCuestionario } from './armado.jsx';
import { DescargarTabla, nombreBase } from './estudio.jsx';
import { fP, pct } from './triangular.jsx';

// =====================================================================
// Dúo-trío, tétrada e igual-diferente (ver diferencia.js). La triangular sigue con sus propios componentes.
// =====================================================================
export const esDiferencia = t => t === 'duotrio' || t === 'tetrada' || t === 'igualdif';
// textos de cada prueba de diferencia (función: se arma en el idioma elegido)
export const TEXTO_DIF = () => ({
  duotrio: { como: <>{tx('Cada panelista recibe, por cada par,')} <b>{tx('una muestra de referencia (R) y dos muestras con códigos')}</b>{tx(': una es igual a la referencia. Marca cuál (elección forzada). Por azar acierta 1 de cada 2.')}</>,
    calc: true, ayudaPan: tx('Conviene un múltiplo de 4 (referencia balanceada) o de 2 (referencia constante).'), mult: ref => (ref ? 2 : 4) },
  tetrada: { como: <>{tx('Cada panelista recibe, por cada par,')} <b>{tx('cuatro muestras con códigos')}</b>{tx(': dos de una muestra y dos de la otra. Tiene que formar los dos pares de muestras iguales. Por azar acierta 1 de cada 3,')}
    {' '}{tx('pero necesita')} <b>{tx('menos panelistas que la triangular')}</b> {tx('para detectar la misma diferencia sensorial (Ennis, 2012).')}</>, calc: true, ayudaPan: tx('Conviene un múltiplo de 6, para que los 6 órdenes salgan la misma cantidad de veces.'), mult: () => 6 },
  igualdif: { como: <>{tx('Cada panelista recibe, por cada par,')} <b>{tx('dos pares de muestras')}</b>{tx(': uno con la misma muestra dos veces y otro con una de cada. Para cada par dice si son')} <b>{tx('iguales o distintas')}</b>.
    {' '}{tx('Sirve cuando las muestras son intensas o cansadoras y conviene probar pocas.')}</>, calc: false, ayudaPan: tx('Conviene un múltiplo de 4.'), mult: () => 4 },
});

export function FormDiferencia({ tipo, creado, cancelar, editar = null, base = null, cambiarTecnica = null, selectorTecnica = null }) {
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
export function EvaluacionDiferencia({ tipo, copas, valores, cambiar, faltan = [], comentario = true }) {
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
export const faltaDif = (tipo, v) => (tipo === 'duotrio' ? !v.elegida : tipo === 'tetrada' ? !(Array.isArray(v.grupo) && v.grupo.length === 2) : !v.respuesta);

export function ServicioDiferencia({ est, priv }) {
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

export function AnalisisDiferencia({ eid, est, priv }) {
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

export function filasDiferencia(est, priv, resp, nombres = {}) {
  const tipo = est.tecnica, pares = (priv.parametros && priv.parametros.pares) || [], tam = TAM_DIF[tipo];
  return analizarDiferencia(tipo, priv, resp).juegos.filter(t => t.respondida).sort((a, b) => a.Valuador.localeCompare(b.Valuador, 'es', { numeric: true }) || a.t - b.t).map(t => ({
    Estudio: est.nombre, Prueba: tipo, Valuador: t.Valuador, Nombre: nombres[t.Valuador] || '', Juego: t.t, Par: t.par, MuestraA: (pares[t.par - 1] || {}).a, MuestraB: (pares[t.par - 1] || {}).b, Patron: t.patron,
    ...Object.fromEntries(Array.from({ length: 4 }, (_, k) => [`Codigo${k + 1}`, k < tam && t.copas[k] ? t.copas[k].codigo : ''])),
    Respuesta: tipo === 'duotrio' ? t.elegida : tipo === 'tetrada' ? (t.grupo || []).join('+') : t.respuesta, ParIgual: tipo === 'igualdif' ? (t.iguales ? 1 : 0) : '',
    Correcta: t.correcta ? 1 : 0, Comentario: t.comentario, timestamp: t.ts }));
}
export const COLS_DIF = ['Estudio', 'Prueba', 'Valuador', 'Nombre', 'Juego', 'Par', 'MuestraA', 'MuestraB', 'Patron', 'Codigo1', 'Codigo2', 'Codigo3', 'Codigo4', 'Respuesta', 'ParIgual', 'Correcta', 'Comentario', 'timestamp'];
export function ResultadosDiferencia({ eid, est, priv }) {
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
