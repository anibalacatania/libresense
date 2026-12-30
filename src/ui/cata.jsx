// CATA: pantalla del panelista y análisis (Q de Cochran, correspondencias, penalidades).
import React, { useState, useEffect, useMemo } from 'react';
import * as datos from 'datos';
import { GUSTO, HEDONICA, analizarCata } from '../cata.js';
import { tx, txSiHay } from '../i18n.js';
import { TituloGrupo } from './evaluacion.jsx';
import { Mensaje, aCSV, descargar, estrellas, filasResultados, fmt, fmtP, textoError } from './comun.jsx';
import { BotonShiny } from './flash.jsx';

// CATA: primero cuánto gusta (escala hedónica de 9 puntos) y después todos los términos que describen la muestra.
// Valores: Aceptabilidad 1–9 (0 = sin responder); cada término 1 = marcado, 0 = no.
export function EvaluacionCata({ bloques, valores, cambiar, gusto, faltan, ideal = false }) {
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

// ---- CATA: agrado, frecuencias (Q de Cochran), mapa de correspondencias y penalidades
// separa etiquetas que se pisan (empuja en vertical, unas pocas iteraciones)
export function separarEtiquetas(et) {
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

export function MapaCA({ ca, inv1, inv2, svgRef, fotos = null }) {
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
export function MapaImpacto({ impacto, svgRef }) {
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

export function AnalisisCata({ eid, est, priv }) {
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
