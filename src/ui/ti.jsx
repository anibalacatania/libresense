// Tiempo-intensidad: barra del panelista y análisis de curvas y parámetros.
import React, { useState, useEffect, useMemo, useRef } from 'react';
import * as datos from 'datos';
import { ordenNatural } from '../diseno.js';
import { ESCALA_TI, parametros, PARAMETROS_TI, curvaMedia, anovaLSD, registrosTI, valorEn } from '../ti.js';
import { tx, loc } from '../i18n.js';
import { Mensaje, textoError } from './comun.jsx';
import { DescargarTabla } from './estudio.jsx';
import { fP } from './triangular.jsx';
import { nombreArchivo } from './respaldo.jsx';
import { COLORES_CURVAS, GraficoCurvas, r2 } from './temporal.jsx';
import { fx } from './informe.jsx';

// =====================================================================
// Tiempo-intensidad (TI): una barra de 0 a 10 que el panelista mueve mientras prueba la muestra (ver ti.js)
// =====================================================================
export const NOMBRES_PARAM_TI = () => ({ Imax: tx('Intensidad máxima'), Timax: tx('Tiempo al máximo (s)'), Tini: tx('Inicio (s)'), Ttot: tx('Tiempo total (s)'), Duracion: tx('Duración (s)'), Area: tx('Área bajo la curva'), Plateau: tx('Plateau (s)'), Td: tx('Td: empieza a bajar (s)') });
export const fmtTI = v => (v == null || !isFinite(v) ? '—' : (Math.round(v * 10) / 10).toLocaleString(loc()));

// barra vertical: se toca o se arrastra; también con las flechas del teclado
export function BarraIntensidad({ valor, cambiar, activa }) {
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

export function EvaluacionTI({ atributos, duracion = 60, fin = 'libre', valores, cambiar }) {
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
export function filasTI(est, priv, resp, nombres = {}) {
  return registrosTI(priv, resp).sort((a, b) => ordenNatural(a.Sesion, b.Sesion) || ordenNatural(a.Valuador, b.Valuador) || a.Orden - b.Orden || est.atributos.indexOf(a.atributo) - est.atributos.indexOf(b.atributo)).map(r => {
    const p = parametros(r);
    return { Estudio: est.nombre, Sesion: r.Sesion, Valuador: r.Valuador, Nombre: nombres[r.Valuador] || '', Orden: r.Orden, NombreProducto: r.vino, Rep: r.Rep, CodigoProducto: r.CodigoProducto, Atributo: r.atributo,
      ...Object.fromEntries(PARAMETROS_TI.map(k => [k, p[k] == null ? '' : r2(p[k])])), DuracionRegistro: r2(r.dur) };
  });
}
export const COLS_TI = est => ['Estudio', 'Sesion', 'Valuador', ...(est.conNombre || est.ordenFijo ? ['Nombre'] : []), 'Orden', 'NombreProducto', 'Rep', 'CodigoProducto', 'Atributo', ...PARAMETROS_TI, 'DuracionRegistro'];
export const tMaxTI = (est, regs) => Math.max(1, (est.temporal && est.temporal.duracion) || 0, ...regs.map(r => r.dur));
export const productosTI = (priv, regs) => { const P = priv.parametros || {}; const usados = [...new Set(regs.map(r => r.vino))]; return [...(P.vinos || []).filter(v => usados.includes(v)), ...usados.filter(v => !(P.vinos || []).includes(v))]; };
// tabla de parámetros: medias por producto, letras (LSD de Fisher) y p de la ANOVA
export function tablaParametrosTI(regs, prods, params = ['Imax', 'Timax', 'Ttot', 'Area', 'Plateau']) {
  const pr = regs.map(r => ({ r, p: parametros(r) }));
  return Object.fromEntries(params.map(k => [k, anovaLSD(pr.map(({ r, p }) => ({ producto: r.vino, panelista: r.Valuador, valor: p[k] })).filter(f => prods.includes(f.producto)))]));
}

export function AnalisisTI({ eid, est, priv }) {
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

export function ResultadosTI({ eid, est, priv }) {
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
