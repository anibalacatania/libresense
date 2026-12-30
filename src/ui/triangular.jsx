// Prueba triangular: pantalla del panelista, formulario de armado, planilla de servicio, análisis y resultados.
import React, { useState, useEffect, useMemo } from 'react';
import * as datos from 'datos';
import { generarDisenoTriangular } from '../diseno.js';
import { analizarTriangular, panelistasNecesarios, minimoCorrectas } from '../triangular.js';
import { tx, loc } from '../i18n.js';
import { Campo, Mensaje, Wine, aCSV, btn, decSep, descargar, estrellas, inp, textoError } from './comun.jsx';
import { EditorConsentimiento, errorConsentimiento, limpiarConsentimiento } from './consentimiento.jsx';
import { EditorCuestionario } from './armado.jsx';
import { DescargarTabla, nombreBase } from './estudio.jsx';

// ---- código de acceso del estudio (como la contraseña de una reunión de Zoom)
// modo didáctico: en vez de elegir un número, el panelista escribe su nombre; la app le asigna un lugar libre
// prueba triangular: tres copas, elegir la distinta (elección forzada)
export function EvaluacionTriangular({ copas, valores, cambiar, faltan = [], comentario = true }) {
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

// ---- Prueba triangular: formulario propio
export function FormTriangular({ creado, cancelar, editar = null, base = null, cambiarTecnica = null, selectorTecnica = null }) {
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

// ---- Prueba triangular: planilla de servicio, análisis y resultados
export function ServicioTriangular({ est, priv }) {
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

export const fP = p => (p == null ? '—' : p < 0.001 ? `< 0${decSep()}001` : p.toLocaleString(loc(), { maximumFractionDigits: 3 }));
export const pct = x => `${Math.round(x * 100)} %`;
export function AnalisisTriangular({ eid, est, priv }) {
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

export function filasTriangular(est, priv, resp, nombres = {}) {
  const pares = (priv.parametros && priv.parametros.pares) || [];
  return analizarTriangular(priv, resp).triadas.filter(t => t.elegida).sort((a, b) => a.Valuador.localeCompare(b.Valuador, 'es', { numeric: true }) || a.t - b.t).map(t => ({
    Estudio: est.nombre, Valuador: t.Valuador, Nombre: nombres[t.Valuador] || '', Triada: t.t, Par: t.par, MuestraA: (pares[t.par - 1] || {}).a, MuestraB: (pares[t.par - 1] || {}).b,
    Patron: t.patron, Codigo1: t.copas[0] && t.copas[0].codigo, Codigo2: t.copas[1] && t.copas[1].codigo, Codigo3: t.copas[2] && t.copas[2].codigo,
    Distinta: t.distinta && t.distinta.codigo, ProductoDistinto: t.distinta && t.distinta.producto, Elegida: t.elegida, Correcta: t.correcta ? 1 : 0, Comentario: t.comentario, timestamp: t.ts }));
}
export const COLS_TRIANGULAR = ['Estudio', 'Valuador', 'Nombre', 'Triada', 'Par', 'MuestraA', 'MuestraB', 'Patron', 'Codigo1', 'Codigo2', 'Codigo3', 'Distinta', 'ProductoDistinto', 'Elegida', 'Correcta', 'Comentario', 'timestamp'];
export function ResultadosTriangular({ eid, est, priv }) {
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
