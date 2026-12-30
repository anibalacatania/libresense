// Perfil de libre elección (Free-Choice Profile; Tárrega y Tarancón, cap. 6 de Varela y Ares, eds., 2014):
// cada panelista arma su propia lista de descriptores y después puntúa cada muestra, de a una (orden de Williams),
// en una escala de 0 a 10 con esa lista. La lista queda en progreso/{V}: _atributos y _defLibre (aclaraciones).
// Análisis: Análisis Procrustes Generalizado (src/gpa.js), validado contra FactoMineR::GPA.
import React, { useState, useEffect, useMemo } from 'react';
import * as datos from 'datos';
import { tx } from '../i18n.js';
import { GUSTO } from '../cata.js';
import { bloquesDe, parsearDescriptores } from '../tecnicas.js';
import { gpa, permutacionGPA } from '../gpa.js';
import { EstadoNube, LS, Mensaje, btn, aCSV, descargar, fmt, fmtP } from './comun.jsx';

export const MIN_LIBRE = 2, MAX_LIBRE = 30;
const limpiarNombre = t => String(t || '').replace(/\s+/g, ' ').trim().replace(/\|/g, '/').replace(/^[_.\s]+/, '').slice(0, 40);

// ------------------------------------------------------------------ panelista: su lista de descriptores
export function DescriptoresLibre({ eid, estudio, valuador, quien, previos, defPrevios, pendientes, cerrado, guardar, volver }) {
  const clave = `pf_libre_${eid}_${estudio.reinicio || 0}_${valuador}`;
  const [lista, setLista] = useState(() => LS.get(clave, null) || (previos || []).map(n => ({ n, def: (defPrevios || {})[n] || '' })));
  const [nuevo, setNuevo] = useState('');
  const [aviso, setAviso] = useState('');
  useEffect(() => { LS.set(clave, lista); }, [lista]);
  const nombres = lista.map(a => a.n);
  const ideas = useMemo(() => {
    const p = parsearDescriptores((estudio.sugerencias || []).join('\n'));
    return bloquesDe({ estructura: p.estructura, atributos: p.claves }, '').map(b => ({ ...b, attrs: [...b.attrs].sort((x, y) => x.n.localeCompare(y.n, 'es')) }));
  }, [estudio]);
  const agregar = txt => {
    const t = limpiarNombre(txt);
    if (!t) return false;
    if (nombres.some(x => x.toLowerCase() === t.toLowerCase())) { setAviso(tx('“{0}” ya está en tu lista.', t)); return false; }
    if (t.toLowerCase() === GUSTO.toLowerCase()) { setAviso(tx('Anotá características de la muestra, no cuánto te gusta.')); return false; }
    if (lista.length >= MAX_LIBRE) { setAviso(tx('Máximo {0} descriptores.', MAX_LIBRE)); return false; }
    setAviso(''); setLista(l => [...l, { n: t, def: '' }]); return true;
  };
  const listo = () => {
    if (lista.length < MIN_LIBRE) { setAviso(tx('Anotá al menos {0} descriptores.', MIN_LIBRE)); return; }
    const def = {}; lista.forEach(a => { if (a.def.trim()) def[a.n] = a.def.trim().slice(0, 200); });
    try { localStorage.removeItem(clave); } catch {}
    guardar(nombres, def);
  };
  const caja = 'bg-white/10 backdrop-blur-lg rounded-2xl p-5 mb-5 border border-white/20';
  return (
    <div className="min-h-screen py-6 px-4"><div className="max-w-3xl mx-auto" data-descriptores-libre>
      <div className={caja}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-white">{quien}</h2>
            <p className="text-purple-200">{tx('Perfil de libre elección · tus descriptores')}</p>
            <div className="mt-1"><EstadoNube pendientes={pendientes} oscuro /></div>
          </div>
          <button onClick={volver} className="text-sm text-purple-200 hover:text-white underline">{tx('Volver')}</button>
        </div>
        {cerrado && <p className="text-sm bg-red-50 text-red-700 p-3 rounded-lg mt-3">{tx('Este estudio fue cerrado por el administrador: las respuestas nuevas no se pueden guardar.')}</p>}
      </div>
      <div className={caja}>
        <h3 className="text-xl font-bold text-white mb-2">{tx('Armá tu lista de descriptores')}</h3>
        <div className="text-purple-100 text-sm space-y-2 mb-4">
          <p>{tx('Probá las muestras que te da el organizador, comparándolas entre sí, y anotá las')} <b>{tx('características que te sirven para diferenciarlas')}</b>{tx(': color, aroma, sabor, textura…')}
            {' '}{tx('Usá tus propias palabras; no hay respuestas correctas.')} <b>{tx('Nada de gustos')}</b> {tx('(“rico”, “feo”): solo características.')}</p>
          <p>{tx('Después vas a probar cada muestra de a una y puntuar')} <b>{tx('cada descriptor de tu lista de 0 a 10')}</b> {tx('(0 = no lo percibo, 10 = muy intenso). Lo habitual es entre 5 y 12 descriptores.')}</p>
        </div>
        <details className="mb-4 bg-white/5 rounded-xl p-3 border border-white/10">
          <summary className="text-sm text-pink-200 cursor-pointer font-semibold">{tx('¿No se te ocurren? Probá con tres muestras')}</summary>
          <p className="text-sm text-purple-100 mt-2">{tx('Tomá tres muestras y preguntate: ¿en qué se parecen dos de ellas y se diferencian de la tercera? Cada diferencia es un descriptor (por ejemplo, “más ácido”, “color más oscuro”). Repetí con otras combinaciones hasta que no aparezcan diferencias nuevas.')}</p>
        </details>
        <div className="flex gap-2 mb-2">
          <input value={nuevo} onChange={e => setNuevo(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && agregar(nuevo)) setNuevo(''); }}
            placeholder={tx('Escribí un descriptor, ej: Frutos rojos')} className="flex-1 min-w-0 rounded-lg px-4 py-3 text-lg text-gray-900" data-nuevo-descriptor />
          <button onClick={() => { if (agregar(nuevo)) setNuevo(''); }} className="bg-pink-500 hover:bg-pink-600 text-white font-bold px-5 rounded-lg" data-agregar-descriptor>{tx('Agregar')}</button>
        </div>
        {aviso && <p className="text-amber-300 text-sm mb-2" data-aviso-libre>{aviso}</p>}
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
          {lista.map((a, i) => (
            <div key={a.n} className="bg-slate-800/70 border border-slate-600/60 rounded-xl p-3" data-descriptor-propio={a.n}>
              <div className="flex items-center gap-3">
                <span className="text-purple-300 font-bold w-6 text-right">{i + 1}.</span>
                <span className="text-white font-semibold text-lg flex-1">{a.n}</span>
                {i > 0 && <button onClick={() => setLista(l => { const c = [...l]; [c[i - 1], c[i]] = [c[i], c[i - 1]]; return c; })} className="text-slate-300 hover:text-white px-1" title={tx('Subir')}>↑</button>}
                <button onClick={() => setLista(l => l.filter(x => x.n !== a.n))} className="text-slate-300 hover:text-red-400 text-xl px-2" title={tx('Quitar')}>✕</button>
              </div>
              <input value={a.def} maxLength={200} onChange={e => setLista(l => l.map(x => (x.n === a.n ? { ...x, def: e.target.value } : x)))}
                placeholder={tx('Opcional: qué querés decir o cómo lo evaluás (ej: en boca, al final)')} className="mt-2 ml-9 w-[calc(100%-2.25rem)] rounded-lg px-3 py-1.5 text-sm bg-white/90 text-gray-800" />
            </div>
          ))}
          {!lista.length && <p className="text-purple-200 text-sm italic">{tx('Todavía no agregaste descriptores.')}</p>}
        </div>
      </div>
      <button onClick={listo} disabled={lista.length < MIN_LIBRE} data-listo-descriptores
        className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-bold py-4 rounded-xl shadow-2xl text-lg disabled:opacity-40">
        {tx('Listo: empezar a puntuar las muestras ({0} descriptores) →', lista.length)}</button>
      <p className="text-xs text-purple-300 mt-3 text-center">{tx('Mientras no envíes la primera muestra, podés volver a cambiar la lista.')}</p>
    </div></div>
  );
}

// ------------------------------------------------------------------ administrador: datos, análisis y resultados
// progreso: { V: { _atributos, _defLibre } } (de observarProgresoEstudio)
export function datosLibre(est, priv, respuestas, progreso) {
  const info = {}; priv.filas.forEach(d => { info[`${d.Valuador}_${d.Sesion}_${d.Orden}`] = d; });
  const largo = [], acum = {}, prods = new Set();
  for (const r of respuestas) {
    const d = info[`${r.Valuador}_${r.Sesion}_${r.Orden}`]; if (!d) continue;
    const atr = ((progreso[r.Valuador] || {})._atributos) || Object.keys(r.valores || {});
    prods.add(d.NombreProducto);
    for (const a of atr) {
      const y = Number((r.valores || {})[a]); if (!Number.isFinite(y)) continue;
      largo.push({ Panelista: r.Valuador, Sesion: r.Sesion, Repeticion: d.Rep, Producto: d.NombreProducto, Codigo: r.CodigoProducto, Descriptor: a, Valor: y });
      const k = `${r.Valuador}|${a}|${d.NombreProducto}`; (acum[k] = acum[k] || []).push(y);
    }
  }
  const productos = [...prods].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  const pans = [...new Set(largo.map(x => x.Panelista))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  // bloques para el GPA: medias por producto; solo panelistas que evaluaron todos los productos
  const bloques = [], incompletos = [];
  for (const v of pans) {
    const atr = [...new Set(largo.filter(x => x.Panelista === v).map(x => x.Descriptor))];
    const cols = atr.map(a => ({ a: `${v}: ${a}`, d: a, x: productos.map(p => { const z = acum[`${v}|${a}|${p}`]; return z ? z.reduce((s, y) => s + y, 0) / z.length : null; }) }));
    if (cols.some(c => c.x.some(y => y == null))) { incompletos.push(v); continue; }
    bloques.push({ nombre: v, cols });
  }
  return { largo, productos, pans, bloques, incompletos };
}

const leerProgreso = eid => new Promise(res => { let fin = null; fin = datos.observarProgresoEstudio(eid, p => { res(p || {}); setTimeout(() => fin && fin(), 0); }); });

function MapaGPA({ g, inv1, inv2, mostrarVars, umbral }) {
  const W = 620, H = 460, m = 40;
  const s1 = inv1 ? -1 : 1, s2 = inv2 ? -1 : 1;
  const lim = Math.max(...g.ind.flatMap(p => [Math.abs(p.x), Math.abs(p.y)]), 1e-9) * 1.25;
  const X = x => W / 2 + (s1 * x / lim) * (W / 2 - m), Y = y => H / 2 - (s2 * y / lim) * (H / 2 - m);
  const r0 = (W / 2 - m) * 0.9, k0 = (H / 2 - m) / (W / 2 - m);
  const vars = (mostrarVars ? g.vars.filter(v => Math.hypot(v.x, v.y) >= umbral) : [])
    .map(v => { const x2 = W / 2 + s1 * v.x * r0, y2 = H / 2 - s2 * v.y * r0 * k0; return { ...v, x2, y2, ty: y2 }; });
  // etiquetas que se pisan: se separan en vertical (11 px), por lado
  [true, false].forEach(der => {
    const l = vars.filter(v => (v.x2 > W / 2) === der).sort((a, b) => a.ty - b.ty);
    for (let i = 1; i < l.length; i++) if (l[i].ty - l[i - 1].ty < 11) l[i].ty = l[i - 1].ty + 11;
  });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-3xl border rounded-lg bg-white" data-mapa-gpa>
      <line x1={m / 2} y1={H / 2} x2={W - m / 2} y2={H / 2} stroke="#d1d5db" /><line x1={W / 2} y1={m / 2} x2={W / 2} y2={H - m / 2} stroke="#d1d5db" />
      <text x={W - m / 2} y={H / 2 - 6} textAnchor="end" fontSize="11" fill="#6b7280">{tx('Dim 1 ({0} %)', fmt(g.pct[0], 1))}</text>
      <text x={W / 2 + 6} y={m / 2 + 4} fontSize="11" fill="#6b7280">{tx('Dim 2 ({0} %)', fmt(g.pct[1], 1))}</text>
      {vars.map((v, i) => <g key={i}><line x1={W / 2} y1={H / 2} x2={v.x2} y2={v.y2} stroke="#fb923c" strokeOpacity=".5" />
        <text x={v.x2 + (v.x2 > W / 2 ? 3 : -3)} y={v.ty + 3} fontSize="9.5" fill="#c2410c" textAnchor={v.x2 > W / 2 ? 'start' : 'end'}>{v.a}</text></g>)}
      {g.ind.map(p => <g key={p.v}><circle cx={X(p.x)} cy={Y(p.y)} r="6" fill="#7c3aed" />
        <text x={X(p.x) + 9} y={Y(p.y) + 4} fontSize="13" fontWeight="bold" fill="#1f2937">{p.v}</text></g>)}
    </svg>
  );
}

export function AnalisisLibre({ eid, est, priv }) {
  const [base, setBase] = useState(null);
  const [msg, setMsg] = useState(null);
  const [inv1, setInv1] = useState(false), [inv2, setInv2] = useState(false);
  const [mostrarVars, setMostrarVars] = useState(true);
  const [umbral, setUmbral] = useState(0.7);
  const [perm, setPerm] = useState(null);
  useEffect(() => {
    let vivo = true;
    Promise.all([datos.respuestasEstudio(eid), leerProgreso(eid)])
      .then(([r, p]) => vivo && setBase(datosLibre(est, priv, r, p))).catch(e => setMsg({ t: 'error', m: String(e.message || e) }));
    return () => { vivo = false; };
  }, [eid]);
  const g = useMemo(() => (base ? gpa(base.productos, base.bloques) : null), [base]);
  useEffect(() => { setPerm(null); if (!g) return; const t = setTimeout(() => setPerm(permutacionGPA(base.productos, base.bloques, g.consensoPct, { veces: 199 })), 50); return () => clearTimeout(t); }, [g]);
  if (msg) return <Mensaje msg={msg} />;
  if (!base) return <p className="text-gray-500">{tx('Cargando…')}</p>;
  if (!g) return (
    <div className="text-gray-600 space-y-2">
      <p>{tx('Todavía no hay datos suficientes para el mapa de consenso: hacen falta al menos 2 panelistas que hayan evaluado todos los productos (mínimo 3).')}</p>
      {base.incompletos.length > 0 && <p className="text-sm">{tx('Con evaluaciones incompletas (todavía no entran): {0}', base.incompletos.join(', '))}</p>}
    </div>);
  const malAjuste = g.panelistas.filter(p => p.residuoPct > 1.5 * (100 / g.panelistas.length));
  const porDim = d => g.vars.filter(v => Math.abs(d === 1 ? v.x : v.y) >= umbral).sort((a, b) => Math.abs(d === 1 ? b.x : b.y) - Math.abs(d === 1 ? a.x : a.y));
  return (
    <div className="space-y-6" data-analisis-libre>
      <section>
        <h3 className="font-bold text-gray-800 mb-1">{tx('Mapa de consenso (Análisis Procrustes Generalizado)')}</h3>
        <p className="text-sm text-gray-600 mb-2">{tx('{0} panelistas · {1} productos · {2} descriptores en total.', g.panelistas.length, base.productos.length, g.vars.length)}
          {' '}{tx('Productos cerca = el panel los describe parecido, aunque cada uno use sus palabras. Las flechas son los descriptores de cada panelista más relacionados con el mapa.')}</p>
        <p className="text-sm mb-3" data-consenso-gpa><b>{tx('Consenso: {0} % de la variación', fmt(g.consensoPct, 1))}</b>
          {perm ? <span className={perm.p <= 0.05 ? ' text-emerald-700' : ' text-amber-700'}> · {tx('prueba de permutaciones: p = {0}', fmtP(perm.p))} {perm.p <= 0.05 ? tx('(el consenso es real, no del azar)') : tx('(el consenso no se distingue del azar)')}</span>
            : <span className="text-gray-400"> · {tx('calculando la prueba de permutaciones…')}</span>}</p>
        {base.incompletos.length > 0 && <p className="text-xs text-amber-700 mb-2">{tx('Con evaluaciones incompletas (todavía no entran): {0}', base.incompletos.join(', '))}</p>}
        <div className="flex flex-wrap items-center gap-4 mb-2 text-sm text-gray-700">
          <label className="flex items-center gap-1"><input type="checkbox" checked={mostrarVars} onChange={e => setMostrarVars(e.target.checked)} /> {tx('Mostrar descriptores con correlación ≥')}</label>
          <select value={umbral} onChange={e => setUmbral(Number(e.target.value))} className="border rounded px-1 py-0.5">{[0.5, 0.7, 0.8, 0.9].map(u => <option key={u} value={u}>{fmt(u, 1)}</option>)}</select>
          <label className="flex items-center gap-1"><input type="checkbox" checked={inv1} onChange={e => setInv1(e.target.checked)} /> {tx('Invertir Dim 1')}</label>
          <label className="flex items-center gap-1"><input type="checkbox" checked={inv2} onChange={e => setInv2(e.target.checked)} /> {tx('Invertir Dim 2')}</label>
        </div>
        <MapaGPA g={g} inv1={inv1} inv2={inv2} mostrarVars={mostrarVars} umbral={umbral} />
        <p className="text-xs text-gray-500 mt-1">{tx('Porcentajes: parte del consenso que explica cada dimensión.')} {g.pct.length > 2 && tx('Dim 3: {0} %.', fmt(g.pct[2], 1))}</p>
      </section>
      <section className="grid md:grid-cols-2 gap-6">
        {[1, 2].map(d => (
          <div key={d}>
            <h4 className="font-semibold text-gray-800 mb-1">{tx('Qué describe la Dim {0}', d)} <span className="text-xs font-normal text-gray-500">{tx('(|r| ≥ {0})', fmt(umbral, 1))}</span></h4>
            {porDim(d).length ? <table className="text-sm w-full" data-dim-gpa={d}><tbody>{porDim(d).map((v, i) => {
              const r = d === 1 ? v.x : v.y, s = (d === 1 ? inv1 : inv2) ? -r : r;
              return <tr key={i} className="border-t"><td className="py-1 pr-2">{v.a}</td><td className={`py-1 text-right font-mono ${s > 0 ? 'text-emerald-700' : 'text-rose-700'}`}>{fmt(s, 2)}</td></tr>; })}</tbody></table>
              : <p className="text-sm text-gray-500">{tx('Ningún descriptor supera ese umbral.')}</p>}
          </div>))}
        <p className="md:col-span-2 text-xs text-gray-500">{tx('Correlación de cada descriptor (medias por producto) con la dimensión: positiva = más intenso hacia la derecha (Dim 1) o hacia arriba (Dim 2). En la bibliografía se usan umbrales de 0,5 a 0,8.')}</p>
      </section>
      <section className="grid md:grid-cols-2 gap-6">
        <div>
          <h4 className="font-semibold text-gray-800 mb-1">{tx('Panelistas')}</h4>
          <table className="text-sm w-full" data-panelistas-gpa>
            <thead className="text-gray-500 text-xs"><tr><th className="text-left">{tx('Panelista')}</th><th className="text-right">{tx('Descriptores')}</th><th className="text-right">{tx('Factor de escala')}</th><th className="text-right">{tx('% del residuo')}</th></tr></thead>
            <tbody>{g.panelistas.map(p => (
              <tr key={p.nombre} className={`border-t ${malAjuste.includes(p) ? 'bg-amber-50' : ''}`}><td className="py-1">{p.nombre}</td><td className="text-right">{p.n}</td>
                <td className="text-right font-mono">{fmt(p.escala, 2)}</td><td className="text-right font-mono">{fmt(p.residuoPct, 1)}</td></tr>))}</tbody>
          </table>
          <p className="text-xs text-gray-500 mt-1">{tx('Factor de escala > 1: usó un rango más chico de la escala y su mapa se estiró; < 1: usó un rango más amplio.')}
            {' '}{tx('% del residuo alto (resaltado): su mapa se parece menos al del resto del panel.')}</p>
        </div>
        <div>
          <h4 className="font-semibold text-gray-800 mb-1">{tx('Productos')}</h4>
          <table className="text-sm w-full">
            <thead className="text-gray-500 text-xs"><tr><th className="text-left">{tx('Producto')}</th><th className="text-right">{tx('% del residuo')}</th></tr></thead>
            <tbody>{g.productos.map(p => <tr key={p.v} className="border-t"><td className="py-1">{p.v}</td><td className="text-right font-mono">{fmt(p.residuoPct, 1)}</td></tr>)}</tbody>
          </table>
          <p className="text-xs text-gray-500 mt-1">{tx('Un producto con mucho residuo es uno en el que los panelistas coinciden menos sobre dónde ubicarlo.')}</p>
        </div>
      </section>
      <p className="text-xs text-gray-500">{tx('Método: traslación, escalado isotrópico y rotación de la configuración de cada panelista (medias por producto) hasta el consenso (Gower, 1975; Ten Berge, 1977), como FactoMineR::GPA. Prueba de permutaciones según Wakeling, Raats y MacFie (1992), con 199 mezclas.')}</p>
    </div>
  );
}

export function ResultadosLibre({ eid, est, priv }) {
  const [base, setBase] = useState(null);
  const [prog, setProg] = useState({});
  const [msg, setMsg] = useState(null);
  useEffect(() => {
    Promise.all([datos.respuestasEstudio(eid), leerProgreso(eid)])
      .then(([r, p]) => { setProg(p); setBase(datosLibre(est, priv, r, p)); }).catch(e => setMsg({ t: 'error', m: String(e.message || e) }));
  }, [eid]);
  if (msg) return <Mensaje msg={msg} />;
  if (!base) return <p className="text-gray-500">{tx('Cargando…')}</p>;
  const nom = (est.nombre || 'estudio').replace(/[^\wáéíóúñÁÉÍÓÚÑ-]+/g, '_');
  const listas = Object.entries(prog).filter(([, p]) => p && p._atributos).sort((a, b) => a[0].localeCompare(b[0], 'es', { numeric: true }));
  const filasListas = listas.flatMap(([v, p]) => p._atributos.map((a, i) => ({ Panelista: v, N: i + 1, Descriptor: a, Aclaracion: (p._defLibre || {})[a] || '' })));
  // matriz ancha para GPA en R: una fila por producto, columnas "V1: descriptor"
  const cols = base.bloques.flatMap(b => b.cols);
  const ancha = base.productos.map((p, i) => ({ Producto: p, ...Object.fromEntries(cols.map(c => [c.a, Math.round(c.x[i] * 1000) / 1000])) }));
  const codigoR = `library(FactoMineR)
d <- read.csv("${nom}_matriz_GPA.csv", row.names = 1, check.names = FALSE)
grupos <- c(${base.bloques.map(b => b.cols.length).join(', ')})
nombres <- c(${base.bloques.map(b => `"${b.nombre}"`).join(', ')})
gpa <- GPA(d, group = grupos, name.group = nombres)
gpa$PANOVA       # consenso y residuos por panelista y producto
gpa$scaling      # factores de escala`;
  return (
    <div className="space-y-6" data-resultados-libre>
      <section>
        <h3 className="font-bold text-gray-800 mb-2">{tx('Descargas')}</h3>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => descargar(`${nom}_respuestas.csv`, aCSV(base.largo, ['Panelista', 'Sesion', 'Repeticion', 'Producto', 'Codigo', 'Descriptor', 'Valor']))} className={btn + ' bg-purple-600 hover:bg-purple-700 text-white'} data-descargar-libre>{tx('Respuestas (CSV, una fila por puntaje)')}</button>
          <button onClick={() => descargar(`${nom}_matriz_GPA.csv`, aCSV(ancha, ['Producto', ...cols.map(c => c.a)]))} disabled={!cols.length} className={btn + ' bg-emerald-600 hover:bg-emerald-700 text-white'}>{tx('Matriz para GPA / MFA (R)')}</button>
          <button onClick={() => descargar(`${nom}_descriptores.csv`, aCSV(filasListas, ['Panelista', 'N', 'Descriptor', 'Aclaracion']))} disabled={!filasListas.length} className={btn + ' bg-gray-100 hover:bg-gray-200'}>{tx('Listas de descriptores (CSV)')}</button>
        </div>
        <p className="text-xs text-gray-500 mt-2">{tx('La matriz tiene una fila por producto y una columna por descriptor de cada panelista (medias de las repeticiones). Es la entrada de GPA o MFA en R:')}</p>
        <pre className="text-xs bg-gray-50 border rounded p-2 mt-1 overflow-x-auto">{codigoR}</pre>
      </section>
      <section>
        <h3 className="font-bold text-gray-800 mb-2">{tx('Descriptores de cada panelista')}</h3>
        {!listas.length ? <p className="text-sm text-gray-500">{tx('Ningún panelista armó su lista todavía.')}</p> :
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3" data-listas-libre>{listas.map(([v, p]) => (
            <div key={v} className="border rounded-lg p-3">
              <p className="font-bold text-gray-800 mb-1">{v} <span className="text-xs font-normal text-gray-500">· {p._atributos.length} {tx('descriptores')}</span></p>
              <ul className="text-sm text-gray-700 space-y-0.5">{p._atributos.map(a => <li key={a}>{a}{(p._defLibre || {})[a] && <span className="text-gray-500 text-xs"> — {(p._defLibre || {})[a]}</span>}</li>)}</ul>
            </div>))}</div>}
      </section>
    </div>
  );
}
