// Perfil Flash: sesión del panelista (descriptores propios y orden) y análisis (AFM).
import React, { useState, useEffect, useMemo } from 'react';
import * as datos from 'datos';
import { ordenNatural } from '../diseno.js';
import { parsearDescriptores, bloquesDe, rangosDesdePosiciones } from '../tecnicas.js';
import { afm } from '../analisis.js';
import { tx, getIdioma } from '../i18n.js';
import { EstadoNube, LS, Mensaje, aCSV, btn, descargar, fmt, textoError } from './comun.jsx';
import { Biplot } from './analisis.jsx';

// ---- Perfil Flash (Delarue, cap. 7): cada panelista crea sus descriptores y, para cada uno, ordena todas las
// copas (letras) de menos a más, con empates. Las copas se arrastran con el dedo; apilarlas = empate.

// mueve una copa: tipo 'unir' (apilar en el grupo i = empate), 'insertar' (nuevo lugar k) o 'bandeja' (sacar)
export function moverCopa(grupos, orden, destino) {
  const g = grupos.map(x => x.filter(o => o !== orden));
  if (destino.tipo === 'unir') g[destino.i].push(orden);
  else if (destino.tipo === 'insertar') g.splice(destino.k, 0, [orden]);
  return g.filter(x => x.length);
}

export function TableroOrden({ muestras, grupos, setGrupos, izq, der }) {
  const porOrden = useMemo(() => Object.fromEntries(muestras.map(m => [m.Orden, m])), [muestras]);
  const ubicadas = new Set(grupos.flat());
  const sueltas = muestras.filter(m => !ubicadas.has(m.Orden));
  const [drag, setDrag] = useState(null);        // { orden, x, y, destino, barra }
  const [sel, setSel] = useState(null);          // modo tocar: copa elegida
  const ini = React.useRef(null);
  const tablero = React.useRef(null), bandeja = React.useRef(null), cols = React.useRef([]);
  const n = muestras.length;
  const lado = `min(3.5rem, calc((100vw - 3rem) / ${Math.max(5, n)} - 0.5rem))`;

  const destinoEn = (x, y) => {
    const dentro = (r, m = 0) => r && x >= r.left - m && x <= r.right + m && y >= r.top - m && y <= r.bottom + m;
    const rb = bandeja.current && bandeja.current.getBoundingClientRect();
    if (dentro(rb, 8)) return { tipo: 'bandeja' };
    const rt = tablero.current && tablero.current.getBoundingClientRect();
    if (!rt || y < rt.top - 40 || y > rt.bottom + 60) return null;
    const rs = grupos.map((_, i) => cols.current[i] && cols.current[i].getBoundingClientRect()).filter(Boolean);
    for (let i = 0; i < rs.length; i++) {
      const r = rs[i], m = r.width * 0.22;
      if (x >= r.left + m && x <= r.right - m) return { tipo: 'unir', i };
    }
    let k = rs.filter(r => (r.left + r.right) / 2 < x).length;
    const xb = !rs.length ? rt.left + rt.width / 2 : k === 0 ? rs[0].left - 6 : k === rs.length ? rs[rs.length - 1].right + 6 : (rs[k - 1].right + rs[k].left) / 2;
    return { tipo: 'insertar', k, barra: xb - rt.left };
  };

  const abajo = (e, orden) => {
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    ini.current = { orden, x: e.clientX, y: e.clientY, mov: false };
  };
  const mueve = (e) => {
    const s = ini.current; if (!s) return;
    if (!s.mov && Math.hypot(e.clientX - s.x, e.clientY - s.y) < 6) return;
    s.mov = true; setSel(null);
    setDrag({ orden: s.orden, x: e.clientX, y: e.clientY, destino: destinoEn(e.clientX, e.clientY) });
  };
  const arriba = (e) => {
    const s = ini.current; ini.current = null;
    if (!s) return;
    if (s.mov) {
      const d = destinoEn(e.clientX, e.clientY);
      if (d) setGrupos(moverCopa(grupos, s.orden, d));
      setDrag(null);
    } else {
      // tocar: con otra copa elegida, tocar una copa ya ubicada = apilar ahí; si no, elegir/soltar esta
      const i = grupos.findIndex(g => g.includes(s.orden));
      if (sel != null && sel !== s.orden && i >= 0) { setGrupos(moverCopa(grupos, sel, { tipo: 'unir', i })); setSel(null); }
      else setSel(x => (x === s.orden ? null : s.orden));
    }
  };
  const cancelar = () => { ini.current = null; setDrag(null); };
  const tocar = (destino) => { if (sel != null) { setGrupos(moverCopa(grupos, sel, destino)); setSel(null); } };

  // (función, no componente: así el elemento no se re-crea durante el arrastre y no se pierde el dedo)
  const copa = (orden) => {
    const m = porOrden[orden];
    const arrastrando = drag && drag.orden === orden;
    return (
      <div key={orden} onClick={e => e.stopPropagation()} onPointerDown={e => abajo(e, orden)} onPointerMove={mueve} onPointerUp={arriba} onPointerCancel={cancelar}
        data-copa={m.CodigoProducto}
        style={{ width: lado, height: lado, touchAction: 'none' }}
        className={`select-none cursor-grab active:cursor-grabbing rounded-xl flex items-center justify-center font-black text-2xl shadow-lg border-2 transition-transform
          bg-gradient-to-br from-yellow-300 to-orange-500 text-gray-900
          ${arrastrando ? 'opacity-30' : ''} ${sel === orden ? 'ring-4 ring-pink-400 border-white scale-110' : 'border-orange-600/40'}`}>
        {m.CodigoProducto}
      </div>
    );
  };

  const d = drag && drag.destino;
  return (
    <div>
      {/* bandeja: copas sin ubicar */}
      <div ref={bandeja} onClick={() => tocar({ tipo: 'bandeja' })} data-zona="bandeja"
        className={`rounded-2xl border-2 border-dashed p-3 mb-4 min-h-[4.5rem] ${d && d.tipo === 'bandeja' ? 'border-pink-400 bg-pink-500/10' : 'border-white/30'}`}>
        <p className="text-xs text-purple-200 mb-2">{sueltas.length ? tx('Muestras sin ubicar — arrastralas a la línea') : tx('Todas las muestras están ubicadas ✓')}</p>
        <div className="flex flex-wrap gap-2">{sueltas.map(m => copa(m.Orden))}</div>
      </div>

      {/* línea de menos a más */}
      <div className="relative">
        <div ref={tablero} data-zona="linea" className="relative flex items-end gap-2 min-h-[9rem] px-2 pb-2 pt-3 rounded-2xl bg-slate-900/40 overflow-x-auto">
          {sel != null && <button onClick={() => tocar({ tipo: 'insertar', k: 0 })} className="self-stretch px-2 rounded-lg border-2 border-dashed border-pink-400 text-pink-300 font-bold" data-insertar="0">＋</button>}
          {grupos.map((g, i) => (
            <React.Fragment key={g.join('-')}>
              <div ref={el => { cols.current[i] = el; }} onClick={() => tocar({ tipo: 'unir', i })} data-grupo={i}
                className={`flex flex-col-reverse items-center gap-1 p-1 rounded-xl ${d && d.tipo === 'unir' && d.i === i ? 'bg-pink-500/30 ring-2 ring-pink-400' : sel != null ? 'bg-white/5 ring-1 ring-white/20' : ''}`}>
                {g.map(o => copa(o))}
                {g.length > 1 && <span className="text-[10px] font-bold text-amber-300 uppercase tracking-wide">{tx('empate')}</span>}
              </div>
              {sel != null && <button onClick={() => tocar({ tipo: 'insertar', k: i + 1 })} className="self-stretch px-2 rounded-lg border-2 border-dashed border-pink-400 text-pink-300 font-bold" data-insertar={i + 1}>＋</button>}
            </React.Fragment>
          ))}
          {!grupos.length && <p className="m-auto text-purple-200/70 text-sm text-center px-4">{tx('Arrastrá acá las muestras: a la izquierda la que menos tiene, a la derecha la que más.')}<br/>{tx('Si dos son iguales, poné una encima de la otra.')}</p>}
          {d && d.tipo === 'insertar' && <div className="absolute top-2 bottom-2 w-1 rounded bg-pink-400 shadow-[0_0_12px_rgba(244,114,182,0.9)]" style={{ left: d.barra - 2 }} />}
        </div>
        <div className="flex items-center gap-2 mt-2 text-sm font-bold">
          <span className="text-sky-300 whitespace-nowrap">− {izq || tx('menos')}</span>
          <div className="flex-1 h-1 rounded bg-gradient-to-r from-sky-400 to-pink-500 relative"><span className="absolute -right-1 -top-2 text-pink-500">▶</span></div>
          <span className="text-pink-300 whitespace-nowrap">{der || tx('más')} +</span>
        </div>
      </div>

      {sel != null && <p className="text-xs text-pink-200 mt-2">{tx('Muestra')} {porOrden[sel].CodigoProducto} {tx('elegida: tocá una columna para apilarla (empate), un ＋ para ponerla en un lugar nuevo, o la bandeja para sacarla.')}</p>}

      {drag && (
        <div className="fixed z-50 pointer-events-none rounded-xl flex items-center justify-center font-black text-2xl shadow-2xl bg-gradient-to-br from-yellow-300 to-orange-500 text-gray-900 border-2 border-white"
          style={{ width: 56, height: 56, left: drag.x - 28, top: drag.y - 28, transform: 'rotate(-6deg) scale(1.1)' }}>
          {porOrden[drag.orden].CodigoProducto}
        </div>
      )}
    </div>
  );
}

export const textoLinea = (muestras, grupos) => {
  const c = Object.fromEntries(muestras.map(m => [m.Orden, m.CodigoProducto]));
  return grupos.map(g => g.map(o => c[o]).sort().join(' = '));
};

export function SesionFlash({ eid, estudio, valuador, rein = 0, quien = tx('Panelista {0}', valuador), sesion, muestras: muestras0, previos, pendientes, cerrado, setCerrado, alTerminar, salir }) {
  const muestras = useMemo(() => [...muestras0].sort((a, b) => String(a.CodigoProducto).localeCompare(String(b.CodigoProducto))), [muestras0]);
  const clave = `pf_flash2_${eid}_${estudio.reinicio || 0}.${rein}_${valuador}_${sesion.Sesion}`;
  const [st, setSt] = useState(() => LS.get(clave, null) || {
    paso: 'desc', i: 0, orden: {},
    atributos: (previos || []).map(n => ({ n, def: '', izq: '', der: '' })),
  });
  const [nuevo, setNuevo] = useState('');
  const [nuevo2, setNuevo2] = useState('');
  const [aviso, setAviso] = useState('');
  useEffect(() => { LS.set(clave, st); }, [st]);
  const upd = c => setSt(prev => ({ ...prev, ...(typeof c === 'function' ? c(prev) : c) }));
  const nombres = st.atributos.map(a => a.n);
  const ideas = useMemo(() => {
    const p = parsearDescriptores((estudio.sugerencias || []).join('\n'));
    return bloquesDe({ estructura: p.estructura, atributos: p.claves }, '').map(b => ({ ...b, attrs: [...b.attrs].sort((x, y) => x.n.localeCompare(y.n, 'es')) }));
  }, [estudio]);

  const agregar = (txt, alFinal) => {
    const t = String(txt || '').replace(/\s+/g, ' ').trim().replace(/\|/g, '/').slice(0, 60);
    if (!t) return false;
    if (nombres.some(x => x.toLowerCase() === t.toLowerCase())) { setAviso(tx('“{0}” ya está en tu lista.', t)); return false; }
    setAviso(''); upd(prev => ({ atributos: [...prev.atributos, { n: t, def: '', izq: '', der: '' }] }));
    return true;
  };
  const cambiarAttr = (n, c) => upd(prev => ({ atributos: prev.atributos.map(x => (x.n === n ? { ...x, ...c } : x)) }));
  const quitar = (n) => upd(prev => ({ atributos: prev.atributos.filter(a => a.n !== n) }));
  const gruposDe = a => st.orden[a] || [];
  const completo = a => gruposDe(a).flat().length === muestras.length;

  const enviar = () => {
    const def = {};
    st.atributos.forEach(a => {
      const esc = (a.izq.trim() || a.der.trim()) ? tx('Escala: {0} → {1}. ', a.izq.trim() || tx('menos'), a.der.trim() || tx('más')) : '';
      const t = (esc + a.def.trim()).trim(); if (t) def[a.n] = t.slice(0, 300);
    });
    const rangos = {};
    nombres.forEach(a => { const pos = {}; gruposDe(a).forEach((g, i) => g.forEach(o => { pos[o] = i + 1; })); rangos[a] = rangosDesdePosiciones(pos); });
    const payload = muestras.map(m => {
      const valores = {}; nombres.forEach(a => { valores[a] = rangos[a][m.Orden]; });
      return { Orden: m.Orden, CodigoProducto: m.CodigoProducto, valores };
    });
    datos.guardarFlash(eid, { Sesion: sesion.Sesion, Valuador: valuador, muestras: payload, atributos: nombres, def })
      .catch(e => { if (e && e.code === 'permission-denied') setCerrado(true); });
    try { localStorage.removeItem(clave); } catch {}
    alTerminar(muestras.map(m => m.Orden));
  };

  const caja = 'bg-white/10 backdrop-blur-lg rounded-2xl p-5 mb-5 border border-white/20';
  const btnP = 'w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-bold py-4 rounded-xl shadow-2xl text-lg disabled:opacity-40';
  const btnS = 'w-full bg-white/10 hover:bg-white/20 border-2 border-white/30 text-white font-semibold py-3 rounded-xl';
  const cabecera = (
    <div className={caja}>
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="text-xl font-bold text-white">{quien} · {tx('Sesión')} {sesion.Sesion.replace(/^S/, '')}</h2>
          <p className="text-purple-200">{tx('Perfil Flash ·')} {muestras.length} {tx('muestras')}</p>
          <div className="mt-1"><EstadoNube pendientes={pendientes} oscuro /></div>
        </div>
        <button onClick={salir} className="text-sm text-purple-200 hover:text-white underline">{tx('Pausa / salir (queda guardado)')}</button>
      </div>
      {cerrado && <p className="text-sm bg-red-50 text-red-700 p-3 rounded-lg mb-3">{tx('Este estudio fue cerrado por el administrador: las respuestas nuevas no se pueden guardar.')}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-purple-100 text-sm mr-1">{tx('Tus muestras:')}</span>
        {muestras.map(m => <span key={m.Orden} className="bg-gradient-to-br from-yellow-300 to-orange-500 text-gray-900 font-black text-lg w-9 h-9 flex items-center justify-center rounded-lg shadow">{m.CodigoProducto}</span>)}
      </div>
    </div>
  );

  // 1) descriptores
  if (st.paso === 'desc') {
    return (
      <div className="min-h-screen py-6 px-4"><div className="max-w-4xl mx-auto">
        {cabecera}
        <div className={caja}>
          <h3 className="text-xl font-bold text-white mb-2">{tx('1. Tus descriptores')}</h3>
          <div className="text-purple-100 text-sm space-y-2 mb-4">
            <p>{tx('Mirá, oledé y probá')} <b>{tx('todas las muestras')}</b>{tx(', comparándolas entre sí (podés volver a probar cuantas veces quieras).')}
              {' '}{tx('Anotá los descriptores que te sirven para')} <b>{tx('diferenciarlas')}</b>{tx(': color, aroma, sabor, textura…')}</p>
            <p>{tx('Usá tus propias palabras.')} <b>{tx('Nada de gustos')}</b> {tx('(“rico”, “feo”): solo características. Concentrate en las diferencias')}
              {' '}{tx('que percibís; no hace falta una lista larga. Podés agregar más descriptores después, mientras ordenás.')}</p>
          </div>
          <details className="mb-4 bg-white/5 rounded-xl p-3 border border-white/10">
            <summary className="text-sm text-pink-200 cursor-pointer font-semibold">{tx('Ver un ejemplo')}</summary>
            <p className="text-sm text-purple-100 mt-2">{tx('Con 4 galletitas (A, B, C, D), alguien podría usar “Crocante”, “Dulce” y “Color tostado”.')}
              {' '}{tx('Para “Crocante” las ordena de menos a más:')} <b>B · A = D · C</b> {tx('(A y D le parecen iguales, así que van apiladas).')}</p>
          </details>
          <div className="flex gap-2 mb-2">
            <input value={nuevo} onChange={e => setNuevo(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && agregar(nuevo)) setNuevo(''); }}
              placeholder={tx('Escribí un descriptor, ej: Frutos rojos')} className="flex-1 min-w-0 rounded-lg px-4 py-3 text-lg text-gray-900" />
            <button onClick={() => { if (agregar(nuevo)) setNuevo(''); }} className="bg-pink-500 hover:bg-pink-600 text-white font-bold px-5 rounded-lg">{tx('Agregar')}</button>
          </div>
          {aviso && <p className="text-amber-300 text-sm mb-2">{aviso}</p>}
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
            {st.atributos.map((a, i) => (
              <div key={a.n} className="bg-slate-800/70 border border-slate-600/60 rounded-xl p-3">
                <div className="flex items-center gap-3">
                  <span className="text-purple-300 font-bold w-6 text-right">{i + 1}.</span>
                  <span className="text-white font-semibold text-lg flex-1">{a.n}</span>
                  <button onClick={() => quitar(a.n)} className="text-slate-300 hover:text-red-400 text-xl px-2" title={tx('Quitar')}>✕</button>
                </div>
                <details className="mt-1 ml-9">
                  <summary className="text-xs text-purple-200 cursor-pointer">{tx('Opcional: cómo lo evaluás y extremos de la escala')}</summary>
                  <input value={a.def} onChange={e => cambiarAttr(a.n, { def: e.target.value })}
                    placeholder={tx('Cómo lo evaluás (ej: en boca, después de 5 segundos)')} className="mt-2 w-full rounded-lg px-3 py-2 text-sm bg-white/90 text-gray-800" />
                  <div className="flex items-center gap-2 mt-2 text-xs text-purple-200">
                    <span>{tx('De')}</span>
                    <input value={a.izq} onChange={e => cambiarAttr(a.n, { izq: e.target.value.slice(0, 30) })} placeholder={tx('menos')} className="w-28 rounded px-2 py-1 bg-white/90 text-gray-800" />
                    <span>a</span>
                    <input value={a.der} onChange={e => cambiarAttr(a.n, { der: e.target.value.slice(0, 30) })} placeholder={tx('más')} className="w-28 rounded px-2 py-1 bg-white/90 text-gray-800" />
                    <span className="hidden sm:inline">{tx('(ej: de amarillo a marrón)')}</span>
                  </div>
                </details>
              </div>
            ))}
            {!st.atributos.length && <p className="text-purple-200 text-sm italic">{tx('Todavía no agregaste descriptores.')}</p>}
          </div>
        </div>
        <button disabled={!st.atributos.length} onClick={() => { setAviso(''); upd({ paso: 'rank', i: 0 }); window.scrollTo(0, 0); }} className={btnP}>
          {tx('Ordenar las muestras ({0} {1}) →', st.atributos.length, st.atributos.length === 1 ? tx('descriptor') : tx('descriptores'))}
        </button>
      </div></div>
    );
  }

  // 3) revisión y envío
  if (st.paso === 'revisar') {
    return (
      <div className="min-h-screen py-6 px-4"><div className="max-w-4xl mx-auto">
        {cabecera}
        <div className={caja}>
          <h3 className="text-xl font-bold text-white mb-4">{tx('3. Revisá y enviá')}</h3>
          <div className="space-y-3">
            {st.atributos.map((at, i) => (
              <button key={at.n} onClick={() => upd({ paso: 'rank', i })} className="w-full text-left bg-slate-800/70 hover:bg-slate-700/70 border border-slate-600/60 rounded-xl p-3">
                <p className="text-white font-semibold mb-1">{at.n} <span className="text-xs text-purple-300 font-normal">{tx('(tocá para cambiar)')}</span></p>
                <div className="flex items-center gap-2 flex-wrap text-sm">
                  <span className="text-sky-300">{at.izq || tx('menos')}</span>
                  {textoLinea(muestras, gruposDe(at.n)).map((g, j) => (
                    <span key={j} className={`px-2 py-0.5 rounded font-bold ${g.includes('=') ? 'bg-amber-300 text-amber-900' : 'bg-white text-gray-900'}`}>{g}</span>))}
                  <span className="text-pink-300">{at.der || tx('más')}</span>
                </div>
              </button>))}
          </div>
        </div>
        <div className="space-y-3">
          <button onClick={enviar} className={btnP}>{tx('Enviar sesión ✓')}</button>
          <button onClick={() => upd({ paso: 'desc' })} className={btnS}>{tx('← Cambiar mis descriptores')}</button>
        </div>
      </div></div>
    );
  }

  // 2) ordenar, un descriptor a la vez
  const i = Math.min(st.i, nombres.length - 1);
  const at = st.atributos[i];
  const grupos = gruposDe(at.n);
  const todosIguales = completo(at.n) && grupos.length === 1;
  const siguiente = () => {
    if (!completo(at.n)) { setAviso(tx('Falta ubicar alguna muestra en la línea.')); return; }
    setAviso('');
    if (i + 1 < nombres.length) upd({ i: i + 1 }); else upd({ paso: 'revisar' });
    window.scrollTo(0, 0);
  };
  return (
    <div className="min-h-screen py-6 px-4"><div className="max-w-4xl mx-auto">
      {cabecera}
      <div className={caja}>
        <p className="text-purple-200 text-sm">{tx('2. Ordenar · descriptor {0} de {1}', i + 1, nombres.length)}</p>
        <h3 className="text-3xl font-bold text-white mb-1">{at.n}</h3>
        {at.def && <p className="text-purple-100 text-sm mb-1 italic">{at.def}</p>}
        <p className="text-purple-100 text-sm mb-4">
          {tx('Ordená las muestras en tu mesa y después pasalo acá: arrastrá cada letra a la línea, de')} <b>{at.izq || tx('menos')}</b> {tx('(izquierda)')}
          {' '}{tx('a')} <b>{at.der || tx('más')}</b> {tx('(derecha). Si dos te parecen iguales,')} <b>{tx('apilalas una encima de la otra')}</b>.
          {' '}<span className="text-purple-300">{tx('También podés tocar una letra y después tocar dónde va.')}</span>
        </p>
        <TableroOrden muestras={muestras} grupos={grupos} izq={at.izq} der={at.der}
          setGrupos={g => { setAviso(''); upd(prev => ({ orden: { ...prev.orden, [at.n]: g } })); }} />
        {todosIguales && <p className="text-xs text-amber-300 mt-3">{tx('Pusiste todas las muestras iguales: este descriptor no las diferencia. Si es así, podés quitarlo de tu lista.')}</p>}
        <p className="text-xs text-purple-300 mt-3">{tx('Si te cansás, hacé una pausa entre descriptores: tu avance queda guardado en este dispositivo.')}</p>
      </div>
      {aviso && <p className="mb-3 bg-red-500/90 text-white font-semibold p-3 rounded-xl text-center">{aviso}</p>}
      <div className="space-y-3">
        <button onClick={siguiente} className={btnP}>{i + 1 < nombres.length ? tx('Siguiente descriptor →') : tx('Revisar y enviar →')}</button>
        <div className="grid grid-cols-2 gap-3">
          <button onClick={() => { setAviso(''); i > 0 ? upd({ i: i - 1 }) : upd({ paso: 'desc' }); window.scrollTo(0, 0); }} className={btnS}>{tx('← Anterior')}</button>
          <button onClick={() => upd({ paso: 'desc' })} className={btnS}>{tx('Ver / editar descriptores')}</button>
        </div>
        <div className="flex gap-2">
          <input value={nuevo2} onChange={e => setNuevo2(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && agregar(nuevo2)) setNuevo2(''); }}
            placeholder={tx('¿Encontraste otra diferencia? Agregá un descriptor')} className="flex-1 min-w-0 rounded-lg px-3 py-2 text-gray-900" />
          <button onClick={() => { if (agregar(nuevo2)) setNuevo2(''); }} className="bg-white/15 hover:bg-white/25 text-white font-semibold px-4 rounded-lg border border-white/30">{tx('+ Agregar')}</button>
        </div>
      </div>
    </div></div>
  );
}

// ---- Perfil Flash: armado de datos, análisis (AFM) y resultados
export function datosFlash(est, priv, respuestas, sesion) {
  const info = {}; priv.filas.forEach(d => { info[`${d.Valuador}_${d.Sesion}_${d.Orden}`] = d; });
  const largo = [], pans = {}, prods = new Set();
  for (const r of respuestas) {
    if (sesion && r.Sesion !== sesion) continue;
    const d = info[`${r.Valuador}_${r.Sesion}_${r.Orden}`] || {};
    const prod = d.NombreProducto || r.CodigoProducto; prods.add(prod);
    const P = (pans[r.Valuador] = pans[r.Valuador] || { attrs: new Set(), def: {}, x: {} });
    Object.entries(r.valores || {}).forEach(([a, v]) => {
      P.attrs.add(a);
      ((P.x[a] = P.x[a] || {})[prod] = P.x[a][prod] || []).push(Number(v));
      largo.push({ Estudio: est.nombre, Sesion: r.Sesion, Valuador: r.Valuador, Orden: r.Orden, NombreProducto: prod, Rep: d.Rep || '',
        CodigoProducto: r.CodigoProducto, Atributo: a, Rango: Number(v), Definicion: (r.def && r.def[a]) || '', timestamp: r.ts || '' });
    });
    Object.assign(P.def, r.def || {});
  }
  const productos = [...prods].sort(ordenNatural);
  const vs = Object.keys(pans).sort(ordenNatural);
  const media = arr => arr && arr.length ? arr.reduce((s, y) => s + y, 0) / arr.length : null;
  const grupos = vs.map(v => {
    const attrs = [...pans[v].attrs].sort((a, b) => a.localeCompare(b, 'es'));
    return { v, def: pans[v].def, cols: attrs.map(a => ({ a, col: `${v}_${a}`, x: productos.map(p => media(pans[v].x[a][p])) })) };
  });
  largo.sort((a, b) => ordenNatural(a.Sesion, b.Sesion) || ordenNatural(a.Valuador, b.Valuador) || a.Atributo.localeCompare(b.Atributo, 'es') || a.Orden - b.Orden);
  return { largo, productos, grupos };
}

// Abre el análisis completo en Shiny (R) y le pasa la sesión del administrador por postMessage,
// solo al sitio configurado y solo a la ventana que se abrió desde acá. El token se renueva cada 45 min.
export let temporizadorShiny = null;
export function abrirShiny(eid, tecnica, setMsg) {
  const url = datos.configShiny(tecnica); if (!url) return;
  const origen = new URL(url).origin;
  // la app de R se abre en el idioma de LibreSense
  const w = window.open(url + (url.includes('?') ? '&' : '?') + 'e=' + encodeURIComponent(eid) + (getIdioma() === 'en' ? '&lang=en' : ''), 'pf_shiny_' + eid);
  if (!w) { setMsg && setMsg({ t: 'error', m: tx('El navegador bloqueó la ventana nueva: permití ventanas emergentes para este sitio.') }); return; }
  const enviar = async (destino, forzar) => {
    const token = await datos.tokenAdmin(forzar);
    if (token) destino.postMessage({ tipo: 'pf-token', token, proyecto: datos.proyectoId(), eid }, origen);
  };
  const oyente = ev => {
    if (ev.origin !== origen || !ev.data || ev.data.tipo !== 'pf-shiny-listo') return;
    let mia = ev.source === w; try { mia = mia || ev.source.top === w; } catch {}
    if (!mia) return;
    const fuente = ev.source;
    enviar(fuente, false);
    clearInterval(temporizadorShiny);
    temporizadorShiny = setInterval(() => {
      if (w.closed) { clearInterval(temporizadorShiny); window.removeEventListener('message', oyente); return; }
      enviar(fuente, true);
    }, 45 * 60 * 1000);
  };
  window.addEventListener('message', oyente);
}
export const BotonShiny = ({ eid, tecnica = 'flash', setMsg }) => datos.configShiny(tecnica) && (!datos.misPermisos || datos.misPermisos().shiny)
  ? <button onClick={() => abrirShiny(eid, tecnica, setMsg)} className={btn + ' bg-indigo-600 hover:bg-indigo-700 text-white'}>{tx('Análisis completo en R (Shiny) ↗')}</button>
  : null;

export function AnalisisFlash({ eid, est, priv }) {
  const [resp, setResp] = useState(null);
  const [msg, setMsg] = useState(null);
  const [sesion, setSesion] = useState('');
  const [mostrar, setMostrar] = useState('buenos');
  const [inv1, setInv1] = useState(false), [inv2, setInv2] = useState(false);
  const svgRef = React.useRef(null);
  useEffect(() => datos.observarRespuestas(eid, setResp, e => setMsg({ t: 'error', m: textoError(e) })), [eid]);
  const res = useMemo(() => {
    if (!resp) return null;
    const d = datosFlash(est, priv, resp, sesion);
    const bloques = d.grupos.map(g => ({ nombre: g.v, cols: g.cols.filter(c => c.x.every(v => v != null)).map(c => ({ a: `${g.v}: ${c.a}`, x: c.x })) }));
    const r = afm(d.productos, bloques);
    const terminos = {};
    d.grupos.forEach(g => g.cols.forEach(c => { const k = c.a.toLowerCase(); (terminos[k] = terminos[k] || new Set()).add(g.v); }));
    return { ...d, afm: r, terminos: Object.entries(terminos).map(([t, set]) => [t, set.size]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es')) };
  }, [resp, sesion]);
  if (!res) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando respuestas…')}</p></div>;
  const vis = res.afm ? { ...res.afm, vars: mostrar === 'ninguno' ? [] : mostrar === 'todos' ? res.afm.vars : res.afm.vars.filter(v => v.x * v.x + v.y * v.y >= 0.5) } : null;
  const bajarSVG = () => {
    const t = new XMLSerializer().serializeToString(svgRef.current);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'image/svg+xml' }));
    a.download = est.nombre.replace(/[^\w\-]+/g, '_') + '_AFM.svg'; a.click();
  };
  return (
    <div>
      <Mensaje msg={msg}/>
      <div className="flex flex-wrap items-center gap-3 mb-4 text-sm">
        <span className="text-gray-700"><b>{res.grupos.length}</b> {tx('panelistas con datos ·')} <b>{res.productos.length}</b> {tx('productos ·')} <b>{res.grupos.reduce((s, g) => s + g.cols.length, 0)}</b> {tx('descriptores en total')}</span>
        <span className="text-xs text-emerald-600">{tx('● en vivo')}</span>
        <span className="ml-auto"><BotonShiny eid={eid} setMsg={setMsg}/></span>
        {est.sesiones.length > 1 && (
          <select value={sesion} onChange={e => setSesion(e.target.value)} className="border-2 border-gray-200 rounded-lg px-2 py-1">
            <option value="">{tx('Todas las sesiones (rango medio)')}</option>
            {est.sesiones.map(s => <option key={s.Sesion} value={s.Sesion}>{tx('Sesión')} {s.Sesion}</option>)}
          </select>)}
        <select value={mostrar} onChange={e => setMostrar(e.target.value)} className="border-2 border-gray-200 rounded-lg px-2 py-1">
          <option value="buenos">{tx('Descriptores bien representados (r² ≥ 0,5)')}</option>
          <option value="todos">{tx('Todos los descriptores')}</option>
          <option value="ninguno">{tx('Solo los productos')}</option>
        </select>
      </div>
      <div className="grid xl:grid-cols-2 gap-6">
        <div>
          <h3 className="font-bold text-gray-800 mb-2">{tx('Mapa de consenso (Análisis Factorial Múltiple)')}</h3>
          {vis
            ? <>
                <Biplot pca={vis} inv1={inv1} inv2={inv2} svgRef={svgRef}/>
                <div className="flex flex-wrap gap-4 items-center text-xs text-gray-600 mt-2">
                  <label className="flex items-center gap-1"><input type="checkbox" checked={inv1} onChange={e => setInv1(e.target.checked)}/> Invertir Dim 1</label>
                  <label className="flex items-center gap-1"><input type="checkbox" checked={inv2} onChange={e => setInv2(e.target.checked)}/> Invertir Dim 2</label>
                  <button onClick={bajarSVG} className="underline text-purple-700">{tx('Descargar gráfico (SVG)')}</button>
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  {tx('Cada panelista es un grupo con sus propios descriptores (rangos, empates promediados). Igual que')} <code>FactoMineR::MFA(..., type = rep("s", {res.afm.grupos.length}))</code>;
                  {tx('según Delarue, GPA y MFA dan resultados muy parecidos (para GPA, descargá la matriz en Resultados).')}
                </p>
                <p className="text-xs text-amber-700 bg-amber-50 rounded p-2 mt-2">
                  {tx('El resultado principal es la')} <b>{tx('posición de los productos')}</b>{tx('. Interpretá las flechas con cuidado: dos panelistas pueden usar la misma palabra')}
                  {tx('para cosas distintas, o palabras distintas para lo mismo.')}
                </p>
                {res.productos.some(p => / \(dup\)$/.test(p)) && (
                  <p className="text-xs text-indigo-800 bg-indigo-50 rounded p-2 mt-2">
                    <b>{tx('Duplicados:')}</b> {tx('si cada “(dup)” queda cerca de su producto, el panel fue repetible. Si queda lejos, puede ser falta de repetibilidad')}
                    {tx('o que los vinos del set son muy parecidos entre sí (el perfil flash es comparativo).')}
                  </p>)}
              </>
            : <p className="text-gray-500 border-2 border-dashed rounded-xl p-8 text-center">{tx('Se necesitan al menos 3 productos y algún panelista que haya terminado la sesión.')}</p>}
        </div>
        <div className="space-y-6">
          <div>
            <h3 className="font-bold text-gray-800 mb-2">{tx('Términos más usados')}</h3>
            {!res.terminos.length ? <p className="text-gray-500 text-sm">{tx('Todavía no hay datos.')}</p>
              : <div className="flex flex-wrap gap-1">{res.terminos.slice(0, 60).map(([t, k]) => (
                  <span key={t} className="text-sm rounded-full px-3 py-1 bg-amber-100 text-amber-900" style={{ fontSize: `${Math.min(1.25, 0.8 + 0.1 * k)}rem` }}>{t} <b>{k}</b></span>))}</div>}
            <p className="text-xs text-gray-500 mt-1">{tx('El número es cuántos panelistas usaron ese término.')}</p>
          </div>
          <div>
            <h3 className="font-bold text-gray-800 mb-2">{tx('Descriptores de cada panelista y acuerdo con el consenso')}</h3>
            <div className="overflow-auto max-h-[420px] border rounded-lg">
              <table className="text-sm w-full">
                <thead className="bg-gray-100 sticky top-0 text-xs"><tr><th className="p-2 text-left">{tx('Panelista')}</th><th className="p-2 text-left">{tx('RV')}</th><th className="p-2 text-left">{tx('Descriptores')}</th></tr></thead>
                <tbody>{res.grupos.map(g => {
                  const rv = res.afm && (res.afm.grupos.find(x => x.nombre === g.v) || {}).rv;
                  return (
                  <tr key={g.v} className="border-t align-top">
                    <td className="p-2 font-bold whitespace-nowrap">{g.v}</td>
                    <td className="p-2 whitespace-nowrap">{rv == null ? '—' : (
                      <div className="flex items-center gap-1" title={tx('Coeficiente RV con la configuración de consenso (0 a 1)')}>
                        <div className="w-14 h-2 bg-gray-200 rounded"><div className={`h-2 rounded ${rv >= 0.7 ? 'bg-emerald-500' : rv >= 0.5 ? 'bg-amber-400' : 'bg-red-400'}`} style={{ width: `${Math.max(0, rv) * 100}%` }}/></div>
                        <span className="text-xs">{fmt(rv)}</span>
                      </div>)}</td>
                    <td className="p-2">{g.cols.map(c => (
                      <span key={c.a} title={g.def[c.a] || ''} className={`inline-block rounded px-2 py-0.5 mr-1 mb-1 ${g.def[c.a] ? 'bg-indigo-100 text-indigo-900 underline decoration-dotted' : 'bg-gray-100'}`}>{c.a}</span>))}</td>
                  </tr>); })}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-gray-500 mt-1">{tx('RV: parecido entre el mapa de cada panelista y el de consenso (1 = igual). Un valor bajo marca a alguien')}
              {tx('que vio las diferencias de otra manera (no necesariamente “mal”: en perfil flash las percepciones pueden diferir).')}
              {tx('Pasá el mouse sobre los subrayados para ver cómo evalúa cada descriptor.')}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ResultadosFlash({ eid, est, priv }) {
  const [resp, setResp] = useState(null);
  const [msg, setMsg] = useState(null);
  const cargar = async () => { setMsg(null); try { setResp(await datos.respuestasEstudio(eid)); } catch (e) { setMsg({ t: 'error', m: textoError(e) }); } };
  useEffect(() => { cargar(); }, [eid]);
  if (!resp) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando…')}</p></div>;
  const d = datosFlash(est, priv, resp, '');
  const base = est.nombre.replace(/[^\w\-]+/g, '_');
  const colsL = ['Estudio', 'Sesion', 'Valuador', 'Orden', 'NombreProducto', 'Rep', 'CodigoProducto', 'Atributo', 'Rango', 'Definicion', 'timestamp'];
  const grupos = d.grupos.filter(g => g.cols.length);
  const colsM = ['Producto', ...grupos.flatMap(g => g.cols.map(c => c.col))];
  const matriz = d.productos.map((p, i) => { const o = { Producto: p }; grupos.forEach(g => g.cols.forEach(c => { o[c.col] = c.x[i] ?? ''; })); return o; });
  const tam = grupos.map(g => g.cols.length);
  // control del cap. 7: la suma de rangos de cada descriptor debe ser p(p+1)/2 por sesión
  const porSes = {}; resp.forEach(r => { Object.entries(r.valores || {}).forEach(([a, v]) => { const k = `${r.Valuador}|${r.Sesion}|${a}`; (porSes[k] = porSes[k] || []).push(Number(v)); }); });
  const malSuma = Object.entries(porSes).filter(([, vs]) => Math.abs(vs.reduce((s, x) => s + x, 0) - vs.length * (vs.length + 1) / 2) > 1e-6).map(([k]) => k.replace(/\|/g, ' · '));
  const codigoR = `library(FactoMineR)
d <- read.csv("${base}_matriz.csv", row.names = 1, check.names = FALSE)
grupos <- c(${tam.join(', ')})
nombres <- c(${grupos.map(g => `"${g.v}"`).join(', ')})
afm <- MFA(d, group = grupos, type = rep("s", length(grupos)), name.group = nombres)
gpa <- GPA(d, group = grupos, name.group = nombres)
afm$group$RV     # acuerdo de cada panelista con el consenso
gpa$consensus    # configuración de consenso (GPA)`;
  return (
    <div>
      <Mensaje msg={msg}/>
      <p className="text-gray-700 mb-4"><b>{new Set(resp.map(r => `${r.Valuador}_${r.Sesion}`)).size}</b> {tx('sesiones de panelista enviadas de')} <b>{est.panelistas.length * est.sesiones.length}</b> · {d.largo.length} {tx('rangos.')}</p>
      {d.largo.length > 0 && (malSuma.length
        ? <p className="text-sm bg-red-50 text-red-700 p-3 rounded-lg mb-3">{tx('Revisar: la suma de rangos no da p(p+1)/2 en')} {malSuma.join(', ')}.</p>
        : <p className="text-sm text-emerald-700 mb-3">{tx('✓ Control: en todos los descriptores la suma de rangos es p(p+1)/2.')}</p>)}
      <div className="flex flex-wrap gap-3 mb-3">
        <button onClick={() => descargar(`${base}_matriz.csv`, aCSV(matriz, colsM, ',', false))} disabled={!grupos.length}
          className={btn + ' bg-emerald-600 hover:bg-emerald-700 text-white'}>{tx('Matriz para MFA / GPA (R)')}</button>
        <button onClick={() => descargar(`${base}_matriz_excel.csv`, aCSV(matriz, colsM, ';', true))} disabled={!grupos.length}
          className={btn + ' bg-emerald-100 hover:bg-emerald-200 text-emerald-800'}>{tx('Matriz (Excel)')}</button>
        <button onClick={() => descargar(`${base}_rangos_largo.csv`, aCSV(d.largo, colsL, ',', false))} disabled={!d.largo.length}
          className={btn + ' bg-emerald-600 hover:bg-emerald-700 text-white'}>{tx('Formato largo (R)')}</button>
        <button onClick={() => descargar(`${base}_rangos_largo_excel.csv`, aCSV(d.largo, colsL, ';', true))} disabled={!d.largo.length}
          className={btn + ' bg-emerald-100 hover:bg-emerald-200 text-emerald-800'}>{tx('Formato largo (Excel)')}</button>
        <button onClick={cargar} className={btn + ' bg-gray-100 hover:bg-gray-200'}>{tx('Actualizar')}</button>
        <BotonShiny eid={eid} setMsg={setMsg}/>
      </div>
      <p className="text-xs text-gray-500 mb-4">
        <b>{tx('Matriz:')}</b> {tx('una fila por producto y una columna por descriptor de cada panelista (')}<code>V1_Frutado</code>{tx('…), con el rango')}
        {tx('(1 = menos intenso; empates promediados; si hubo repeticiones, rango medio). Es la entrada de MFA / GPA.')}
        <b> {tx('Formato largo:')}</b> {tx('una fila por panelista × muestra × descriptor, con la sesión, la repetición y cómo evalúa cada descriptor.')}
      </p>
      {grupos.length > 0 && (
        <>
          <p className="text-sm font-semibold text-gray-700 mb-1">{tx('Código R para esta matriz')}</p>
          <pre className="bg-gray-900 text-gray-100 text-xs rounded-lg p-3 overflow-auto mb-4">{codigoR}</pre>
          <div className="overflow-auto max-h-[50vh] border rounded-lg">
            <table className="text-xs">
              <thead className="bg-gray-100 sticky top-0"><tr>{colsM.map(c => <th key={c} className="p-2 text-left whitespace-nowrap">{c}</th>)}</tr></thead>
              <tbody>{matriz.map((f, i) => <tr key={i} className="border-t">{colsM.map(c => <td key={c} className="p-2 whitespace-nowrap">{typeof f[c] === 'number' ? fmt(f[c], f[c] % 1 ? 2 : 0) : f[c]}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
