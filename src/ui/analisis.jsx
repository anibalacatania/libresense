// Análisis en vivo de QDA y RATA (medias, ANOVA, PCA) y cuestionario del consumidor.
import React, { useState, useEffect, useMemo } from 'react';
import * as datos from 'datos';
import { GUSTO } from '../cata.js';
import { analizar } from '../analisis.js';
import { tx } from '../i18n.js';
import { Mensaje, aCSV, btn, descargar, estrellas, filasResultados, fmt, fmtP, textoError } from './comun.jsx';
import { BotonShiny } from './flash.jsx';

// acomoda etiquetas para que no se pisen: empuja las que se superponen (en x o en y, lo que sea menos),
// las mantiene dentro del gráfico y cerca de su punto; los puntos de los productos son obstáculos fijos
export function acomodarEtiquetas(et, obst, W, H) {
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

export function Biplot({ pca, inv1, inv2, svgRef, acomodar = false, fotos = null }) {
  const fotoDe = v => (fotos ? fotos[v] || fotos[String(v).replace(/ \(dup\)$/, '')] || null : null);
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
          {fotoDe(p.v)
            ? <g data-foto-mapa={p.v}><rect x={X(p.x) - 21} y={Y(p.y) - 21} width="42" height="42" rx="5" fill="#fff" stroke="#4f46e5" strokeWidth="2"/>
                <image href={fotoDe(p.v)} x={X(p.x) - 19} y={Y(p.y) - 19} width="38" height="38" preserveAspectRatio="xMidYMid slice"/></g>
            : <circle cx={X(p.x)} cy={Y(p.y)} r="5" fill="#4f46e5"/>}
          {!etq && <text x={X(p.x) > W * 0.62 ? X(p.x) - (fotoDe(p.v) ? 24 : 7) : X(p.x) + (fotoDe(p.v) ? 24 : 7)} y={Y(p.y) - 7} textAnchor={X(p.x) > W * 0.62 ? 'end' : 'start'} fontSize="13" fontWeight="bold" fill="#1e1b4b">{p.v}</text>}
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
export function Ampliable({ titulo, children, grande }) {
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

export function Analisis({ eid, est, priv }) {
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

// ---- resultados del cuestionario del consumidor: frecuencias por pregunta y descarga (una fila por panelista)
export function PerfilConsumidores({ eid, est }) {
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

export function columnasResultados(est) {
  const conGusto = (est.tecnica === 'cata' && !(est.cata && est.cata.gusto === false)) || est.tecnica === 'jar';
  const esCon = est.tecnica === 'concurso';
  return ['Estudio', 'Sesion', 'Valuador', ...(est.ordenFijo || esCon || est.conNombre ? ['Nombre'] : []), 'Orden', 'NombreProducto', 'Rep', 'CodigoProducto', ...(esCon ? ['Categoria'] : []), 'timestamp', ...(conGusto ? [GUSTO] : []), ...est.atributos, ...(esCon ? ['Total', 'Eliminado', 'Observaciones'] : [])];
}
