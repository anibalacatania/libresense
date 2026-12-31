// Perfil ideal (cap. 4 de Varela y Ares): pantalla del consumidor (agrado + percibido e ideal por atributo), análisis y resultados.
// Respuesta: { Aceptabilidad, <atributo>: percibido, '<atributo>|ideal': ideal } (escalas de 0 a 10).
import React, { useState, useEffect, useMemo } from 'react';
import * as datos from 'datos';
import { tx, txSiHay } from '../i18n.js';
import { GUSTO, HEDONICA } from '../cata.js';
import { CLAVE_IDEAL, porConsumidor, desviaciones, idealesCorregidos, acpConSuplementarios, consistencia, penalidades, agradoIdeal } from '../ideal.js';
import { TituloGrupo } from './evaluacion.jsx';
import { Mensaje, btn, aCSV, descargar, fmt, fmtP, textoError } from './comun.jsx';

const est3 = p => (p == null ? '' : p <= 0.001 ? '***' : p <= 0.01 ? '**' : p <= 0.05 ? '*' : '');

// ------------------------------------------------------------------ consumidor
function Barra({ v, cambiar, color, etiqueta, dato }) {
  const hay = v != null && v >= 0;
  return (
    <div className="mt-2" data-escala-ideal={dato}>
      <div className="flex justify-between items-center mb-1">
        <span className="text-sm font-semibold text-purple-100">{etiqueta}</span>
        <span className={`px-3 py-0.5 rounded-full font-bold min-w-[52px] text-center ${hay ? `${color} text-white` : 'bg-white/10 text-white/50'}`}>{hay ? fmt(v, 1) : '—'}</span>
      </div>
      <input type="range" min="0" max="10" step="0.1" value={hay ? v : 5} onChange={e => cambiar(Number(e.target.value))} onClick={e => { if (!hay) cambiar(Number(e.target.value)); }}
        className={`w-full h-3 rounded-lg appearance-none cursor-pointer ${hay ? '' : 'opacity-50'}`} style={{ background: hay ? `linear-gradient(to right,#f59e0b 0%,#f59e0b ${v * 10}%,#cbd5e1 ${v * 10}%,#cbd5e1 100%)` : '#cbd5e1' }} />
    </div>);
}
export function EvaluacionIdeal({ bloques, valores, cambiar, faltan = [] }) {
  const g = valores[GUSTO] || 0;
  return (
    <div data-eval-ideal>
      <div id="gusto" className={`mb-6 rounded-xl p-4 bg-slate-800/70 border-2 ${faltan.includes(GUSTO) ? 'border-red-500 ring-4 ring-red-500' : 'border-slate-600/60'}`}>
        <h3 className="text-xl font-bold text-white mb-3">{tx('¿Cuánto te gusta esta muestra?')}</h3>
        <div className="grid gap-1.5">{HEDONICA.map((_, i) => { const v = 9 - i; return (
          <button key={v} type="button" onClick={() => cambiar(GUSTO, v)} data-agrado={v}
            className={`flex items-center gap-3 text-left px-3 py-2 rounded-lg border-2 font-semibold ${g === v ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white border-transparent' : 'bg-white/90 text-gray-800 border-transparent hover:border-purple-400'}`}>
            <span className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-sm font-black ${g === v ? 'bg-white text-purple-700' : 'bg-purple-100 text-purple-700'}`}>{v}</span>{txSiHay(HEDONICA[v - 1])}
          </button>); })}</div>
      </div>
      <h3 className="text-xl font-bold text-white mb-1">{tx('Cómo es la muestra y cómo te gustaría')}</h3>
      <p className="text-purple-100 text-sm mb-4">{tx('Para cada característica marcá dos cosas: cuánto tiene esta muestra y cuánto querrías que tuviera tu producto ideal (0 = nada, 10 = mucho). Tocá o arrastrá cada barra.')}</p>
      {bloques.map((b, i) => (
        <div key={i}><TituloGrupo b={b} />
          <div className="space-y-3 mb-4">{b.attrs.map(({ k, n }) => (
            <div key={k} id={'attr-' + k} className={`rounded-lg p-4 border-2 bg-gradient-to-r from-slate-800/80 to-slate-700/80 ${faltan.includes(k) ? 'border-red-400' : 'border-slate-600/50'}`} data-atributo-ideal={k}>
              <p className="text-white font-semibold text-lg">{n}</p>
              <Barra v={valores[k]} cambiar={v => cambiar(k, v)} color="bg-gradient-to-r from-pink-500 to-rose-500" etiqueta={tx('Esta muestra')} dato="y" />
              <Barra v={valores[CLAVE_IDEAL(k)]} cambiar={v => cambiar(CLAVE_IDEAL(k), v)} color="bg-gradient-to-r from-emerald-500 to-teal-500" etiqueta={tx('Tu ideal')} dato="z" />
            </div>))}</div>
        </div>))}
    </div>);
}
export const faltaIdeal = (atributos, v) => [...(v[GUSTO] >= 1 ? [] : [GUSTO]), ...atributos.filter(a => !(v[a] >= 0) || !(v[CLAVE_IDEAL(a)] >= 0))];
export const valoresIdeal = (atributos, v) => ({ [GUSTO]: Number(v[GUSTO]), ...Object.fromEntries(atributos.flatMap(a => [[a, Math.round(v[a] * 10) / 10], [CLAVE_IDEAL(a), Math.round(v[CLAVE_IDEAL(a)] * 10) / 10]])) });

// ------------------------------------------------------------------ administrador
export function datosIdeal(est, priv, respuestas) {
  const A = est.atributos || [];
  const info = {}; priv.filas.forEach(d => { info[`${d.Valuador}_${d.Sesion}_${d.Orden}`] = d; });
  const filas = [];
  for (const r of respuestas) {
    const d = info[`${r.Valuador}_${r.Sesion}_${r.Orden}`]; if (!d || !r.valores) continue;
    const v = r.valores, num = x => (x === '' || x == null ? NaN : Number(x));
    filas.push({ Valuador: r.Valuador, Sesion: r.Sesion, Repeticion: d.Rep, Producto: d.NombreProducto, Codigo: r.CodigoProducto, h: num(v[GUSTO]),
      y: Object.fromEntries(A.map(a => [a, num(v[a])])), z: Object.fromEntries(A.map(a => [a, num(v[CLAVE_IDEAL(a)])])) });
  }
  const productos = [...new Set(priv.filas.map(d => d.NombreProducto))].sort((a, b) => String(a).localeCompare(String(b), 'es', { numeric: true }));
  return { A, filas, productos, C: porConsumidor(filas, A) };
}
export function analisisIdeal(D) {
  const { A, C, productos } = D;
  const prodsCon = productos.filter(p => C.some(c => c.Producto === p));
  const dev = desviaciones(C, prodsCon, A);
  const medias = Object.fromEntries(prodsCon.map(p => [p, Object.fromEntries(A.map(a => [a, dev[p][a].y ?? 0]))]));
  const Z = idealesCorregidos(C, A);
  const zMedio = Z.length ? Object.fromEntries(A.map(a => [a, Z.reduce((s, x) => s + x.z[a], 0) / Z.length])) : null;
  const acp = acpConSuplementarios(prodsCon, A, medias, [...Z.map(x => ({ v: x.v, x: x.z })), ...(zMedio ? [{ v: 'IDEAL', x: zMedio }] : [])]);
  return { prodsCon, dev, Z, zMedio, acp, cons: consistencia(C, A), pen: penalidades(C, A, 1), agr: agradoIdeal(C, prodsCon) };
}

function MapaIdeal({ acp, inv1, inv2 }) {
  const W = 640, H = 500, m = 36, s1 = inv1 ? -1 : 1, s2 = inv2 ? -1 : 1;
  const ideales = acp.sup.filter(p => p.v !== 'IDEAL'), medio = acp.sup.find(p => p.v === 'IDEAL');
  const pts = [...acp.ind, ...acp.sup];
  const lim = Math.max(1e-9, ...pts.map(p => Math.max(Math.abs(p.x), Math.abs(p.y)))) * 1.12;
  const X = x => W / 2 + (s1 * x / lim) * (W / 2 - m), Y = y => H / 2 - (s2 * y / lim) * (H / 2 - m);
  const rv = Math.max(...acp.ind.map(p => Math.hypot(p.x, p.y))) * 0.9;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto bg-white border rounded-lg" fontFamily="sans-serif" data-mapa-ideal>
      <line x1={m} x2={W - m} y1={H / 2} y2={H / 2} stroke="#cbd5e1" strokeDasharray="4 4" /><line y1={m} y2={H - m} x1={W / 2} x2={W / 2} stroke="#cbd5e1" strokeDasharray="4 4" />
      <text x={W - 4} y={H / 2 + 16} textAnchor="end" fontSize="12" fill="#64748b">{tx('Dim 1 ({0} %)', fmt(acp.pct[0], 1))}</text>
      <text x={W / 2 + 6} y={14} fontSize="12" fill="#64748b">{tx('Dim 2 ({0} %)', fmt(acp.pct[1], 1))}</text>
      {acp.vars.map(v => <g key={v.a}><line x1={W / 2} y1={H / 2} x2={X(v.x * rv)} y2={Y(v.y * rv)} stroke="#f9a8d4" />
        <text x={X(v.x * rv)} y={Y(v.y * rv)} fontSize="10.5" fill="#be185d" textAnchor={s1 * v.x >= 0 ? 'start' : 'end'}>{v.a}</text></g>)}
      {ideales.map(p => <circle key={p.v} cx={X(p.x)} cy={Y(p.y)} r="3" fill="#10b981" fillOpacity=".35" />)}
      {acp.ind.map(p => <g key={p.v}><circle cx={X(p.x)} cy={Y(p.y)} r="6" fill="#4f46e5" /><text x={X(p.x) + 9} y={Y(p.y) + 4} fontSize="13" fontWeight="bold" fill="#1e1b4b">{p.v}</text></g>)}
      {medio && <g><text x={X(medio.x)} y={Y(medio.y)} fontSize="24" fill="#047857" textAnchor="middle" dominantBaseline="middle">★</text>
        <text x={X(medio.x) + 12} y={Y(medio.y) - 10} fontSize="12" fontWeight="bold" fill="#047857">{tx('Ideal')}</text></g>}
    </svg>);
}

function BarrasDesvio({ dev, A }) {
  const W = 560, fila = 26, H = A.length * fila + 34, c = W / 2 + 70, k = (W / 2 - 90) / 5;   // ±5 puntos de escala
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-2xl h-auto bg-white border rounded-lg" fontFamily="sans-serif" data-barras-ideal>
      <text x={c - 6} y={14} textAnchor="end" fontSize="11" fill="#b45309">{tx('← le falta')}</text><text x={c + 6} y={14} fontSize="11" fill="#be123c">{tx('le sobra →')}</text>
      <line x1={c} x2={c} y1={20} y2={H - 6} stroke="#94a3b8" />
      {A.map((a, i) => { const d = dev[a].d ?? 0, y = 24 + i * fila, w = Math.min(5, Math.abs(d)) * k, sig = est3(dev[a].p);
        return <g key={a}><text x={8} y={y + 14} fontSize="12" fill="#1f2937">{a}</text>
          <rect x={d < 0 ? c - w : c} y={y + 3} width={w} height={fila - 8} rx="3" fill={sig ? (d < 0 ? '#f59e0b' : '#f43f5e') : '#cbd5e1'} />
          <text x={d < 0 ? c - w - 4 : c + w + 4} y={y + 15} fontSize="11" textAnchor={d < 0 ? 'end' : 'start'} fill="#334155">{fmt(d, 1)}{sig}</text></g>; })}
    </svg>);
}

export function AnalisisIdeal({ eid, est, priv }) {
  const [D, setD] = useState(null), [msg, setMsg] = useState(null);
  const [prod, setProd] = useState(''), [inv1, setInv1] = useState(false), [inv2, setInv2] = useState(false);
  useEffect(() => { datos.respuestasEstudio(eid).then(r => setD(datosIdeal(est, priv, r))).catch(e => setMsg({ t: 'error', m: textoError(e) })); }, [eid]);
  const R = useMemo(() => (D && D.C.length ? analisisIdeal(D) : null), [D]);
  if (msg) return <Mensaje msg={msg} />;
  if (!D) return <p className="text-gray-500">{tx('Cargando…')}</p>;
  if (!R) return <p className="text-gray-500">{tx('Todavía no hay respuestas.')}</p>;
  const { A } = D, orden = [...R.prodsCon].sort((a, b) => (R.agr.medias[b].media ?? 0) - (R.agr.medias[a].media ?? 0));
  const sel = prod || orden[0];
  const neg = R.cons.filter(c => c.r < 0).length, mediana = R.cons.length ? [...R.cons].map(c => c.r).sort((a, b) => a - b)[Math.floor(R.cons.length / 2)] : null;
  const pen = R.pen.flatMap(x => ['poco', 'mucho'].map(g => ({ a: x.a, g, ...x[g] }))).filter(x => x.n && x.caida != null).sort((a, b) => b.ponderada - a.ponderada).slice(0, 12);
  return (
    <div className="space-y-7" data-analisis-ideal>
      <section>
        <h3 className="font-bold text-gray-800 mb-1">{tx('Aceptabilidad (1 a 9)')}</h3>
        <table className="text-sm border" data-agrado-ideal><thead className="bg-gray-100"><tr><th className="p-2 text-left">{tx('Producto')}</th><th className="p-2">n</th><th className="p-2">{tx('Media')}</th></tr></thead>
          <tbody>{orden.map(p => <tr key={p} className="border-t"><td className="p-2">{p}</td><td className="p-2 text-center">{R.agr.medias[p].n}</td><td className="p-2 text-center font-mono">{fmt(R.agr.medias[p].media, 2)}</td></tr>)}</tbody></table>
        <p className="text-xs text-gray-500 mt-1">{tx('ANOVA (producto + consumidor): F = {0}, p = {1}.', fmt(R.agr.F, 2), fmtP(R.agr.p)).replace('= <', '< ')}</p>
      </section>
      <section>
        <h3 className="font-bold text-gray-800 mb-1">{tx('Cuánto se aparta cada producto del ideal')}</h3>
        <p className="text-sm text-gray-600 mb-2">{tx('Para cada atributo, la diferencia media entre lo que percibieron los consumidores y su ideal (percibido − ideal), con una prueba t pareada. Negativo: le falta; positivo: le sobra.')}</p>
        <div className="overflow-x-auto"><table className="text-sm border" data-tabla-ideal>
          <thead className="bg-gray-100"><tr><th className="p-2 text-left">{tx('Atributo')}</th>{orden.map(p => <th key={p} className="p-2">{p}</th>)}</tr></thead>
          <tbody>{A.map(a => <tr key={a} className="border-t"><td className="p-2 font-semibold">{a}</td>{orden.map(p => { const x = R.dev[p][a], s = est3(x.p);
            return <td key={p} className={`p-2 text-center font-mono ${s ? (x.d < 0 ? 'bg-amber-100 text-amber-900' : 'bg-rose-100 text-rose-900') : ''}`} data-celda-ideal={`${a}|${p}`} title={tx('percibido {0} · ideal {1}', fmt(x.y, 1), fmt(x.z, 1))}>{x.d == null ? '—' : fmt(x.d, 1)}{s && <sup>{s}</sup>}</td>; })}</tr>)}</tbody>
        </table></div>
        <p className="text-xs text-gray-500 mt-1">{tx('Productos ordenados de más a menos aceptado. Ámbar: le falta; rojo: le sobra (* p ≤ 0,05; ** p ≤ 0,01; *** p ≤ 0,001). Pasando el mouse se ven la media percibida y la ideal.')}</p>
        <div className="mt-3">
          <label className="text-sm text-gray-700">{tx('Ver el perfil de')} <select value={sel} onChange={e => setProd(e.target.value)} className="border rounded px-1 py-0.5" data-prod-ideal>{orden.map(p => <option key={p} value={p}>{p}</option>)}</select></label>
          <div className="mt-2"><BarrasDesvio dev={R.dev[sel]} A={A} /></div>
        </div>
      </section>
      {R.acp && <section>
        <h3 className="font-bold text-gray-800 mb-1">{tx('Espacio sensorial con los ideales')}</h3>
        <p className="text-sm text-gray-600 mb-2">{tx('ACP de los perfiles medios percibidos. Los puntos verdes son el ideal de cada consumidor (corregido por su uso de la escala) y la estrella, el ideal medio. Si los ideales son consistentes, caen hacia los productos más aceptados.')}</p>
        <div className="flex gap-4 text-sm text-gray-700 mb-2">
          <label className="flex items-center gap-1"><input type="checkbox" checked={inv1} onChange={e => setInv1(e.target.checked)} /> {tx('Invertir Dim 1')}</label>
          <label className="flex items-center gap-1"><input type="checkbox" checked={inv2} onChange={e => setInv2(e.target.checked)} /> {tx('Invertir Dim 2')}</label>
        </div>
        <div className="max-w-3xl"><MapaIdeal acp={R.acp} inv1={inv1} inv2={inv2} /></div>
      </section>}
      {R.cons.length > 0 && <section>
        <h3 className="font-bold text-gray-800 mb-1">{tx('Consistencia de los ideales')}</h3>
        <p className="text-sm text-gray-700" data-consistencia-ideal>{tx('En {0} de {1} consumidores ({2} %), el agrado baja cuando el producto se aleja de su propio ideal (correlación negativa); mediana de la correlación: {3}.', neg, R.cons.length, fmt(100 * neg / R.cons.length, 0), fmt(mediana, 2))}</p>
        {R.cons.some(c => c.r > 0.3) && <p className="text-xs text-amber-700 mt-1">{tx('Ideales poco consistentes con su agrado (r > 0,3): {0}. Conviene revisarlos o analizar sin ellos.', R.cons.filter(c => c.r > 0.3).map(c => c.v).join(', '))}</p>}
        <p className="text-xs text-gray-500 mt-1">{tx('Versión simplificada del control de consistencia hedónica del capítulo: con ideales coherentes, cuanto más lejos del ideal, menos agrado. Hacen falta al menos 3 productos por consumidor.')}</p>
      </section>}
      <section>
        <h3 className="font-bold text-gray-800 mb-1">{tx('Penalidades: qué desviación del ideal baja más el agrado')}</h3>
        <p className="text-sm text-gray-600 mb-2">{tx('Como en JAR: para cada atributo, cuánto baja el agrado cuando al producto le falta o le sobra más de 1 punto respecto del ideal del consumidor, comparado con los que están cerca de su ideal. Ponderada = caída × porcentaje.')}</p>
        {pen.length ? <table className="text-sm border" data-penalidades-ideal><thead className="bg-gray-100"><tr><th className="p-2 text-left">{tx('Atributo')}</th><th className="p-2">{tx('Grupo')}</th><th className="p-2">%</th><th className="p-2">{tx('Caída')}</th><th className="p-2">{tx('Ponderada')}</th><th className="p-2">p</th></tr></thead>
          <tbody>{pen.map((x, i) => <tr key={i} className={`border-t ${x.pct >= 0.2 && x.caida >= 1 ? 'bg-rose-50' : ''}`}><td className="p-2">{x.a}</td><td className="p-2">{x.g === 'poco' ? tx('le falta') : tx('le sobra')}</td>
            <td className="p-2 text-center">{fmt(100 * x.pct, 0)}</td><td className="p-2 text-center font-mono">{fmt(x.caida, 2)}</td><td className="p-2 text-center font-mono">{fmt(x.ponderada, 2)}</td><td className="p-2 text-center">{fmtP(x.p)}</td></tr>)}</tbody></table>
          : <p className="text-sm text-gray-500">{tx('Todavía no hay datos suficientes.')}</p>}
        <p className="text-xs text-gray-500 mt-1">{tx('Resaltado: 20 % o más de los casos con una caída de 1 punto o más. Las penalidades muestran asociaciones, no causas.')}</p>
      </section>
    </div>);
}

export function ResultadosIdeal({ eid, est, priv }) {
  const [D, setD] = useState(null), [msg, setMsg] = useState(null);
  useEffect(() => { datos.respuestasEstudio(eid).then(r => setD(datosIdeal(est, priv, r))).catch(e => setMsg({ t: 'error', m: textoError(e) })); }, [eid]);
  if (msg) return <Mensaje msg={msg} />;
  if (!D) return <p className="text-gray-500">{tx('Cargando…')}</p>;
  const nom = (est.nombre || 'estudio').replace(/[^\wáéíóúñÁÉÍÓÚÑ-]+/g, '_'), A = D.A;
  const cols = ['Panelista', 'Sesion', 'Repeticion', 'Producto', 'Codigo', 'Aceptabilidad', ...A.flatMap(a => [a, `${a}_ideal`])];
  const filas = D.filas.map(f => ({ Panelista: f.Valuador, Sesion: f.Sesion, Repeticion: f.Repeticion, Producto: f.Producto, Codigo: f.Codigo, Aceptabilidad: f.h, ...Object.fromEntries(A.flatMap(a => [[a, f.y[a]], [`${a}_ideal`, f.z[a]]])) }));
  const codigoR = `d <- read.csv("${nom}_respuestas.csv", check.names = FALSE)
A <- c(${A.map(a => `"${a}"`).join(', ')})
# desviación del ideal (percibido − ideal) por producto y atributo, con t pareada
for (p in unique(d$Producto)) for (a in A) { s <- d[d$Producto == p, ]; print(c(p, a, t.test(s[[a]], s[[paste0(a, "_ideal")]], paired = TRUE)$p.value)) }
# el paquete SensoMineR tiene el análisis completo del capítulo: IPM(), IdMap() y WarpingIdeal()`;
  return (
    <div className="space-y-3" data-resultados-ideal>
      <button onClick={() => descargar(`${nom}_respuestas.csv`, aCSV(filas, cols))} className={btn + ' bg-purple-600 hover:bg-purple-700 text-white'} data-descargar-ideal>{tx('Respuestas (CSV)')}</button>
      <p className="text-xs text-gray-500">{tx('Una fila por evaluación: aceptabilidad (1 a 9) y, para cada atributo, la intensidad percibida y la ideal (columna “_ideal”), de 0 a 10. En R:')}</p>
      <pre className="text-xs bg-gray-50 border rounded p-2 overflow-x-auto">{codigoR}</pre>
      <p className="text-sm text-gray-600">{tx('{0} evaluaciones de {1} consumidores.', D.filas.length, new Set(D.filas.map(f => f.Valuador)).size)}</p>
    </div>);
}
