// Aceptabilidad con JAR: pantalla del panelista y análisis de penalidades.
import React, { useState, useEffect, useMemo } from 'react';
import * as datos from 'datos';
import { GUSTO, HEDONICA } from '../cata.js';
import { analizarJar, ETIQUETAS_JAR } from '../jar.js';
import { tx, txSiHay } from '../i18n.js';
import { Mensaje, decSep, estrellas, filasResultados, textoError } from './comun.jsx';
import { TituloGrupo } from './evaluacion.jsx';
import { fP, pct } from './triangular.jsx';

// =====================================================================
// Aceptabilidad con JAR: pantalla del panelista y análisis de penalidades (ver jar.js)
// =====================================================================
export function EvaluacionJar({ bloques, escala = 5, valores, cambiar, faltan }) {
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

export function AnalisisJar({ eid, est, priv }) {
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
