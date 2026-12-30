// TDS y TCATA: evaluación con cronómetro y análisis con curvas.
import React, { useState, useEffect, useMemo, useRef } from 'react';
import * as datos from 'datos';
import { ordenNatural } from '../diseno.js';
import { intervalos, ventana, curvas, suavizar, nivelesTDS, resumen, comparar } from '../temporal.js';
import { tx } from '../i18n.js';
import { Mensaje, decSep, textoError } from './comun.jsx';
import { DescargarTabla } from './estudio.jsx';
import { nombreArchivo } from './respaldo.jsx';
import { BotonShiny } from './flash.jsx';

// =====================================================================
// TDS y TCATA: la evaluación con cronómetro (panelista) y el análisis con curvas (sin Shiny; ver temporal.js)
// =====================================================================
export const COLORES_CURVAS = ['#7c3aed', '#db2777', '#0891b2', '#ea580c', '#16a34a', '#ca8a04', '#2563eb', '#dc2626', '#0d9488', '#9333ea', '#65a30d', '#c026d3', '#475569', '#b45309', '#0284c7', '#be123c'];
export const esTemporal = t => t === 'tds' || t === 'tcata' || t === 'ti';   // con cronómetro (TI tiene su propio análisis: ver más abajo)
export const r2 = x => Math.round(x * 100) / 100;

export function EvaluacionTemporal({ modo, atributos, duracion = 60, fin = 'libre', valores, cambiar, faltan = [] }) {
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
export function GraficoCurvas({ x, series, yMin = 0, yMax = 1, lineas = [], xFormato = v => v, xTitulo = '', alto = 320, pct = true, fy = null, yTitulo = '', bandas = [] }) {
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
export function registrosTemporales(priv, resp) {
  const info = {}; priv.filas.forEach(d => { info[`${d.Valuador}_${d.Sesion}_${d.Orden}`] = d; });
  return resp.filter(r => r.valores && r.valores.dur != null && Array.isArray(r.valores.t)).map(r => {
    const d = info[`${r.Valuador}_${r.Sesion}_${r.Orden}`] || {};
    return { ...r.valores, Sesion: r.Sesion, Valuador: r.Valuador, Orden: r.Orden, CodigoProducto: r.CodigoProducto, vino: d.NombreProducto || r.CodigoProducto, Rep: d.Rep || '', ts: r.ts };
  });
}
export function filasTemporal(est, priv, resp, nombres = {}) {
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
export const COLS_TEMPORAL = est => ['Estudio', 'Sesion', 'Valuador', ...(est.conNombre || est.ordenFijo ? ['Nombre'] : []), 'Orden', 'NombreProducto', 'Rep', 'CodigoProducto', 'DuracionTotal', 'Atributo', 'Inicio', 'Fin', 'Duracion', 'InicioEstd', 'FinEstd'];

export function AnalisisTemporal({ eid, est, priv }) {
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

export function ResultadosTemporal({ eid, est, priv }) {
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
