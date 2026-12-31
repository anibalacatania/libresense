// Napping (mapeo proyectivo): hoja del panelista y análisis (AFM).
import React, { useState, useEffect, useMemo } from 'react';
import * as datos from 'datos';
import { ordenNatural } from '../diseno.js';
import { parsearDescriptores, HOJAS, claveX, claveY } from '../tecnicas.js';
import { afm } from '../analisis.js';
import { tx } from '../i18n.js';
import { EstadoNube, LS, Mensaje, aCSV, btn, descargar, fmt, textoError } from './comun.jsx';
import { Biplot } from './analisis.jsx';
import { BotonShiny } from './flash.jsx';
import { useImagenesSorting, useFotosEstudio, VisorImagen } from './sorting.jsx';

// ---- Napping / mapeo proyectivo (Dehlholm, cap. 9): ubicar las muestras en una hoja; cerca = parecidas.
// Posiciones normalizadas 0..1 (x hacia la derecha, y hacia arriba); al guardar se pasan a cm desde la esquina inferior izquierda.
export function HojaNapping({ muestras, pos, setPos, hoja, soloVer = false, chica = false, etiquetas, fotos = null }) {
  const H = HOJAS[hoja] || HOJAS.rect;
  const hojaRef = React.useRef(null), bandeja = React.useRef(null);
  const [drag, setDrag] = useState(null);
  const [sel, setSel] = useState(null);
  const ini = React.useRef(null);
  const sueltas = muestras.filter(m => !pos[m.Orden]);
  // tamaño de las fichas según el ancho de la hoja (en el celular la hoja es chica)
  const [anchoHoja, setAnchoHoja] = useState(800);
  useEffect(() => {
    const medir = () => { if (hojaRef.current) setAnchoHoja(hojaRef.current.getBoundingClientRect().width); };
    medir(); window.addEventListener('resize', medir); return () => window.removeEventListener('resize', medir);
  }, []);
  const tam = Math.round((chica ? 26 : Math.max(30, Math.min(46, anchoHoja / 11))) * (fotos ? 1.45 : 1));   // con imágenes, fichas más grandes
  const foto = m => (fotos && fotos[m.CodigoProducto]) || null;

  // punto de pantalla -> posición normalizada dentro de la hoja (o null si cae afuera)
  const aHoja = (x, y) => {
    const r = hojaRef.current && hojaRef.current.getBoundingClientRect(); if (!r) return null;
    let u = (x - r.left) / r.width, v = 1 - (y - r.top) / r.height;
    const mx = (tam / 2) / r.width, my = (tam / 2) / r.height;
    if (u < -0.05 || u > 1.05 || v < -0.05 || v > 1.05) return null;
    if (H.redonda) {   // dentro del círculo (con margen)
      const cx = u - 0.5, cy = v - 0.5, rmax = 0.5 - Math.max(mx, my), d = Math.hypot(cx, cy);
      if (d > rmax) { u = 0.5 + cx / d * rmax; v = 0.5 + cy / d * rmax; }
    } else { u = Math.min(1 - mx, Math.max(mx, u)); v = Math.min(1 - my, Math.max(my, v)); }
    return { x: u, y: v };
  };
  const enBandeja = (x, y) => { const r = bandeja.current && bandeja.current.getBoundingClientRect(); return r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
  const soltar = (orden, x, y) => {
    if (enBandeja(x, y)) { const p = { ...pos }; delete p[orden]; setPos(p); return; }
    const q = aHoja(x, y); if (q) setPos({ ...pos, [orden]: q });
  };
  const abajo = (e, orden) => { if (soloVer) return; e.preventDefault(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch {} ini.current = { orden, x: e.clientX, y: e.clientY, mov: false }; };
  const mueve = e => { const s = ini.current; if (!s) return; if (!s.mov && Math.hypot(e.clientX - s.x, e.clientY - s.y) < 5) return; s.mov = true; setSel(null); setDrag({ orden: s.orden, x: e.clientX, y: e.clientY }); };
  const arriba = e => {
    const s = ini.current; ini.current = null; if (!s) return;
    if (s.mov) { soltar(s.orden, e.clientX, e.clientY); setDrag(null); return; }
    // modo tocar: con otra muestra elegida, tocar una que ya está en la hoja = poner la elegida ahí, al lado
    if (sel != null && sel !== s.orden && pos[s.orden]) { const q = aHoja(e.clientX + tam * 0.6, e.clientY); if (q) setPos({ ...pos, [sel]: q }); setSel(null); return; }
    setSel(x => (x === s.orden ? null : s.orden));
  };
  const tocarHoja = e => { if (sel == null || soloVer) return; const q = aHoja(e.clientX, e.clientY); if (q) { setPos({ ...pos, [sel]: q }); setSel(null); } };

  const ficha = (m, estilo) => (
    <div key={m.Orden} data-muestra={m.CodigoProducto} onClick={e => e.stopPropagation()}
      onPointerDown={e => abajo(e, m.Orden)} onPointerMove={mueve} onPointerUp={arriba} onPointerCancel={() => { ini.current = null; setDrag(null); }}
      style={{ width: tam, height: tam, touchAction: 'none', ...estilo }}
      className={`select-none ${soloVer ? '' : 'cursor-grab'} ${foto(m) ? 'rounded-lg overflow-hidden bg-white' : 'rounded-full bg-gradient-to-br from-yellow-300 to-orange-500'} flex items-center justify-center font-black shadow-lg border-2
        text-gray-900 ${chica || tam < 40 ? 'text-[10px]' : 'text-sm'}
        ${drag && drag.orden === m.Orden ? 'opacity-30' : ''} ${sel === m.Orden ? 'ring-4 ring-pink-400 border-white' : foto(m) ? 'border-white' : 'border-orange-600/40'}`}>
      {foto(m) ? <img src={foto(m)} alt="" draggable={false} className="w-full h-full object-cover pointer-events-none" data-foto-hoja /> : m.CodigoProducto}
    </div>
  );
  return (
    <div>
      {!soloVer && (
        <div ref={bandeja} onClick={() => { if (sel != null) { const p = { ...pos }; delete p[sel]; setPos(p); setSel(null); } }} data-zona="bandeja"
          className="rounded-2xl border-2 border-dashed border-white/30 p-3 mb-3 min-h-[4.2rem]">
          <p className="text-xs text-purple-200 mb-2">{sueltas.length ? tx('Muestras sin ubicar (en el orden en que las probás) — arrastralas a la hoja') : tx('Todas las muestras están en la hoja ✓ (podés seguir moviéndolas)')}</p>
          <div className="flex flex-wrap gap-2">{sueltas.map(m => ficha(m))}</div>
        </div>
      )}
      <div className="mx-auto" style={{ maxWidth: H.redonda ? 520 : H.alto === H.ancho ? 560 : 900 }}>
        <div ref={hojaRef} onClick={tocarHoja} data-zona="hoja"
          className={`relative w-full bg-white shadow-inner border-2 ${H.redonda ? 'rounded-full' : 'rounded-md'} ${sel != null ? 'border-pink-400 cursor-crosshair' : 'border-gray-300'}`}
          style={{ aspectRatio: `${H.ancho} / ${H.alto}` }}>
          {muestras.filter(m => pos[m.Orden]).map(m => ficha(m, {
            position: 'absolute', left: `${pos[m.Orden].x * 100}%`, top: `${(1 - pos[m.Orden].y) * 100}%`, transform: 'translate(-50%, -50%)' }))}
          {etiquetas && muestras.filter(m => pos[m.Orden] && etiquetas[m.Orden]).map(m => (
            <div key={'e' + m.Orden} className="absolute text-[10px] leading-tight text-gray-600 pointer-events-none max-w-[7rem]"
              style={{ left: `${pos[m.Orden].x * 100}%`, top: `${(1 - pos[m.Orden].y) * 100}%`, transform: `translate(-50%, ${tam / 2 + 2}px)` }}>{etiquetas[m.Orden]}</div>))}
        </div>
      </div>
      {sel != null && <p className="text-xs text-pink-200 mt-2">{tx('Muestra elegida: tocá el lugar de la hoja donde va, o la bandeja para sacarla.')}</p>}
      {drag && (
        (() => { const md = muestras.find(m => m.Orden === drag.orden) || {}, f = foto(md), t = f ? 70 : 52; return (
        <div className={`fixed z-50 pointer-events-none ${f ? 'rounded-lg overflow-hidden bg-white' : 'rounded-full bg-gradient-to-br from-yellow-300 to-orange-500'} flex items-center justify-center font-black text-sm shadow-2xl text-gray-900 border-2 border-white`}
          style={{ width: t, height: t, left: drag.x - t / 2, top: drag.y - t / 2 }}>{f ? <img src={f} alt="" className="w-full h-full object-cover" /> : md.CodigoProducto}</div>); })()
      )}
    </div>
  );
}

export function SesionNapping({ eid, estudio, valuador, rein = 0, quien = tx('Panelista {0}', valuador), sesion, muestras, pendientes, cerrado, setCerrado, alTerminar, salir }) {
  const cfg = estudio.napping || { hoja: 'rect', tareas: ['Global'], palabras: 'opcional' };
  const H = HOJAS[cfg.hoja] || HOJAS.rect;
  const tareas = cfg.tareas && cfg.tareas.length ? cfg.tareas : ['Global'];
  const conPalabras = cfg.palabras !== 'no';
  const conImg = !!cfg.imagenes;
  const { imgs: fotos, error: errorFotos } = useImagenesSorting(eid, conImg, muestras.map(m => m.CodigoProducto));
  const [ver, setVer] = useState(null);
  const clave = `pf_nap_${eid}_${estudio.reinicio || 0}.${rein}_${valuador}_${sesion.Sesion}`;
  const [st, setSt] = useState(() => LS.get(clave, null) || { t: 0, paso: 'mapa', pos: {}, pal: {} });
  const [aviso, setAviso] = useState('');
  const [nueva, setNueva] = useState({});
  useEffect(() => { LS.set(clave, st); }, [st]);
  const upd = c => setSt(prev => ({ ...prev, ...(typeof c === 'function' ? c(prev) : c) }));
  const tarea = tareas[Math.min(st.t, tareas.length - 1)];
  const pos = st.pos[tarea] || {};
  const pal = st.pal[tarea] || {};
  const ideas = useMemo(() => {
    const p = parsearDescriptores((estudio.sugerencias || []).join('\n'));
    return p.claves.length ? [...new Set(p.estructura ? p.estructura.filter(i => i.t === 'a').map(i => i.n) : p.claves)].sort((a, b) => a.localeCompare(b, 'es')) : [];
  }, [estudio]);
  const propias = [...new Set(Object.values(st.pal).flatMap(t => Object.values(t).flat()))].sort((a, b) => a.localeCompare(b, 'es'));

  const setPos = p => { setAviso(''); upd(prev => ({ pos: { ...prev.pos, [tarea]: p } })); };
  const agregarPalabra = (orden, txt) => {
    const ws = String(txt || '').split(/[,;\n]/).map(w => w.replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 40)).filter(Boolean);
    if (!ws.length) return;
    setAviso('');
    upd(prev => { const t = { ...(prev.pal[tarea] || {}) }; t[orden] = [...new Set([...(t[orden] || []), ...ws])].slice(0, 12); return { pal: { ...prev.pal, [tarea]: t } }; });
    setNueva(n => ({ ...n, [orden]: '' }));
  };
  const quitarPalabra = (orden, w) => upd(prev => { const t = { ...(prev.pal[tarea] || {}) }; t[orden] = (t[orden] || []).filter(x => x !== w); return { pal: { ...prev.pal, [tarea]: t } }; });

  const r1 = x => Math.round(x * 10) / 10;
  const enviar = () => {
    const def = {};
    const payload = muestras.map(m => {
      const valores = {};
      tareas.forEach(t => { const p = (st.pos[t] || {})[m.Orden]; valores[claveX(t)] = r1(p.x * H.ancho); valores[claveY(t)] = r1(p.y * H.alto); });
      return { Orden: m.Orden, CodigoProducto: m.CodigoProducto, valores };
    });
    // palabras: por muestra, guardadas en def (una entrada por tarea: "pal1; pal2")
    const porMuestra = {};
    muestras.forEach(m => { const d = {}; tareas.forEach(t => { const w = ((st.pal[t] || {})[m.Orden] || []); if (w.length) d[t] = w.join('; '); }); porMuestra[m.Orden] = d; });
    datos.guardarFlash(eid, { Sesion: sesion.Sesion, Valuador: valuador, atributos: [],
      muestras: payload.map(p => ({ ...p, def: porMuestra[p.Orden] })), def: null })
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
          <p className="text-purple-200">{tx('Napping ·')} {muestras.length} {tx('muestras')}{tareas.length > 1 ? tx(' · hoja {0} de {1}', st.t + 1, tareas.length) : ''}</p>
          <div className="mt-1"><EstadoNube pendientes={pendientes} oscuro /></div>
        </div>
        <button onClick={salir} className="text-sm text-purple-200 hover:text-white underline">{tx('Pausa / salir (queda guardado)')}</button>
      </div>
      {cerrado && <p className="text-sm bg-red-50 text-red-700 p-3 rounded-lg mb-3">{tx('Este estudio fue cerrado por el administrador: las respuestas nuevas no se pueden guardar.')}</p>}
      <p className="text-purple-100 text-sm mb-1">{conImg ? tx('Mirá las imágenes') : tx('Probá las muestras')} <b>{tx('en este orden')}</b>{conImg ? tx(' (tocá una para verla en grande)') : ''}:</p>
      <div className="flex flex-wrap items-center gap-1">
        {muestras.map((m, i) => <React.Fragment key={m.Orden}>{i > 0 && <span className="text-purple-300">→</span>}
          {conImg
            ? <button type="button" onClick={() => fotos && fotos[m.CodigoProducto] && setVer(fotos[m.CodigoProducto])} className="w-12 h-12 rounded-lg overflow-hidden bg-white/20 border-2 border-white/40" data-ver-imagen>
                {fotos && fotos[m.CodigoProducto] && <img src={fotos[m.CodigoProducto]} alt="" className="w-full h-full object-cover" />}</button>
            : <span className="bg-gradient-to-br from-yellow-300 to-orange-500 text-gray-900 font-black text-sm px-2 py-1 rounded-lg">{m.CodigoProducto}</span>}</React.Fragment>)}
      </div>
      {conImg && errorFotos && <p className="text-sm text-red-200 mt-2">{tx('No se pudieron cargar las imágenes. Revisá la conexión y volvé a entrar.')}</p>}
      {ver && <VisorImagen src={ver} cerrar={() => setVer(null)} />}
    </div>
  );

  if (st.paso === 'revisar') {
    return (
      <div className="min-h-screen py-6 px-4"><div className="max-w-4xl mx-auto">
        {cabecera}
        <div className={caja}>
          <h3 className="text-xl font-bold text-white mb-3">{tx('Revisá y enviá')}</h3>
          {tareas.map((t, i) => (
            <div key={t} className="mb-4">
              {tareas.length > 1 && <p className="text-white font-semibold mb-1">{t} <button onClick={() => upd({ t: i, paso: 'mapa' })} className="text-xs text-purple-300 underline ml-2">cambiar</button></p>}
              <HojaNapping muestras={muestras} pos={st.pos[t] || {}} setPos={() => {}} hoja={cfg.hoja} fotos={fotos} soloVer
                etiquetas={Object.fromEntries(muestras.map(m => [m.Orden, ((st.pal[t] || {})[m.Orden] || []).join(', ')]))} />
            </div>))}
        </div>
        <div className="space-y-3">
          <button onClick={enviar} className={btnP}>{tx('Enviar sesión ✓')}</button>
          <button onClick={() => upd({ paso: conPalabras ? 'palabras' : 'mapa', t: tareas.length - 1 })} className={btnS}>{tx('← Volver')}</button>
        </div>
      </div></div>
    );
  }

  const completo = muestras.every(m => pos[m.Orden]);
  const siguienteTarea = () => { if (st.t + 1 < tareas.length) upd({ t: st.t + 1, paso: 'mapa' }); else upd({ paso: 'revisar' }); window.scrollTo(0, 0); };

  if (st.paso === 'palabras') {
    const faltan = cfg.palabras === 'obligatorio' ? muestras.filter(m => !(pal[m.Orden] || []).length) : [];
    return (
      <div className="min-h-screen py-6 px-4"><div className="max-w-4xl mx-auto">
        {cabecera}
        <div className={caja}>
          <h3 className="text-xl font-bold text-white mb-1">{tareas.length > 1 ? `${tarea}: ` : ''}{tx('palabras para cada muestra')}</h3>
          <p className="text-purple-100 text-sm mb-3">
            {tx('Escribí algunas palabras que describan cada muestra (lo que te llevó a ubicarla ahí).')} {cfg.palabras === 'obligatorio' ? tx('Al menos una por muestra.') : tx('Son opcionales.')}
            {' '}Separalas con coma o apretá Enter.
          </p>
          <HojaNapping muestras={muestras} pos={pos} setPos={() => {}} hoja={cfg.hoja} fotos={fotos} soloVer chica
            etiquetas={Object.fromEntries(muestras.map(m => [m.Orden, (pal[m.Orden] || []).join(', ')]))} />
          <div className="grid sm:grid-cols-2 gap-3 mt-4">
            {muestras.map(m => (
              <div key={m.Orden} data-palabras={m.CodigoProducto} className={`rounded-xl p-3 bg-slate-800/70 border ${aviso && faltan.includes(m) ? 'border-red-400' : 'border-slate-600/60'}`}>
                <div className="flex items-center gap-2 mb-2">
                  {conImg && fotos && fotos[m.CodigoProducto]
                    ? <img src={fotos[m.CodigoProducto]} alt="" className="w-12 h-12 rounded-lg object-cover border-2 border-white/40 shrink-0" />
                    : <span className="bg-gradient-to-br from-yellow-300 to-orange-500 text-gray-900 font-black text-sm px-2 py-1 rounded-lg">{m.CodigoProducto}</span>}
                  <div className="flex flex-wrap gap-1">{(pal[m.Orden] || []).map(w => (
                    <button key={w} onClick={() => quitarPalabra(m.Orden, w)} className="text-xs bg-pink-500 text-white rounded-full px-2 py-0.5" title={tx('Quitar')}>{w} ✕</button>))}</div>
                </div>
                <input value={nueva[m.Orden] || ''} onChange={e => setNueva(n => ({ ...n, [m.Orden]: e.target.value }))}
                  onKeyDown={e => { if (e.key === 'Enter') agregarPalabra(m.Orden, nueva[m.Orden]); }} onBlur={() => agregarPalabra(m.Orden, nueva[m.Orden])}
                  placeholder={tx('ej: frutado, suave')} className="w-full rounded-lg px-3 py-2 text-sm text-gray-900" list={`pal-${m.Orden}`} />
                <datalist id={`pal-${m.Orden}`}>{[...new Set([...propias, ...ideas])].map(w => <option key={w} value={w} />)}</datalist>
              </div>))}
          </div>
          {ideas.length > 0 && (
            <details className="mt-3"><summary className="text-xs text-purple-200 cursor-pointer">{tx('Lista de ayuda')}</summary>
              <p className="text-xs text-purple-100 mt-1">{ideas.join(' · ')}</p></details>)}
        </div>
        {aviso && <p className="mb-3 bg-red-500/90 text-white font-semibold p-3 rounded-xl text-center">{aviso}</p>}
        <div className="space-y-3">
          <button onClick={() => { if (faltan.length) { setAviso(tx('Falta al menos una palabra para: ') + faltan.map(m => m.CodigoProducto).join(', ')); return; } setAviso(''); siguienteTarea(); }} className={btnP}>
            {st.t + 1 < tareas.length ? tx('Seguir con: {0} →', tareas[st.t + 1]) : tx('Revisar y enviar →')}</button>
          <button onClick={() => upd({ paso: 'mapa' })} className={btnS}>{tx('← Volver a la hoja')}</button>
        </div>
      </div></div>
    );
  }

  // hoja
  return (
    <div className="min-h-screen py-6 px-4"><div className="max-w-5xl mx-auto">
      {cabecera}
      <div className={caja}>
        <h3 className="text-2xl font-bold text-white mb-1">{tarea === 'Global' ? tx('Ubicá las muestras en la hoja') : tx('Napping parcial: {0}', tarea)}</h3>
        <p className="text-purple-100 text-sm mb-3">
          {conImg ? tx('Mirá las imágenes de a una, en el orden indicado, y ubicalas en la hoja: dos imágenes que te parecen') : tx('Probá las muestras de a una, en el orden indicado, y ubicalas en la hoja: dos muestras que te parecen')} <b>{tx('parecidas, cerca')}</b>;
          {' '}<b>{tx('distintas, lejos')}</b>. {tarea === 'Global' ? tx('El criterio lo decidís vos: no hay respuestas incorrectas.') : <>{tx('Fijate')} <b>{tx('solo en:')} {tarea.toLowerCase()}</b>.</>}
          {' '}{conImg ? tx('Podés mover las imágenes todas las veces que quieras hasta terminar. Usá toda la hoja.') : tx('Podés mover las muestras y volver a probarlas todas las veces que quieras hasta terminar. Usá toda la hoja.')}
          {' '}<span className="text-purple-300">{tx('También podés tocar una muestra y después tocar el lugar.')}</span>
        </p>
        {conImg && !fotos ? <p className="text-purple-200 text-center py-8 animate-pulse">{tx('Cargando imágenes…')}</p>
          : <HojaNapping muestras={muestras} pos={pos} setPos={setPos} hoja={cfg.hoja} fotos={fotos} />}
      </div>
      {aviso && <p className="mb-3 bg-red-500/90 text-white font-semibold p-3 rounded-xl text-center">{aviso}</p>}
      <div className="space-y-3">
        <button onClick={() => { if (!completo) { setAviso(tx('Falta ubicar alguna muestra en la hoja.')); return; } setAviso(''); if (conPalabras) { upd({ paso: 'palabras' }); window.scrollTo(0, 0); } else siguienteTarea(); }} className={btnP}>
          {conPalabras ? tx('Listo, agregar palabras →') : st.t + 1 < tareas.length ? tx('Seguir con: {0} →', tareas[st.t + 1]) : tx('Revisar y enviar →')}</button>
        {st.t > 0 && <button onClick={() => upd({ t: st.t - 1, paso: conPalabras ? 'palabras' : 'mapa' })} className={btnS}>{tx('← Hoja anterior')}</button>}
      </div>
    </div></div>
  );
}

// ---- Napping: armado de datos, análisis (AFM con coordenadas sin estandarizar) y resultados
export function datosNapping(est, priv, respuestas, { sesion = '', tarea = '' } = {}) {
  const cfg = est.napping || { hoja: 'rect', tareas: ['Global'] };
  const tareas = cfg.tareas && cfg.tareas.length ? cfg.tareas : ['Global'];
  const usar = tarea ? [tarea] : tareas;
  const info = {}; priv.filas.forEach(d => { info[`${d.Valuador}_${d.Sesion}_${d.Orden}`] = d; });
  const largo = [], prods = new Set(), grupos = {}, palabras = {};
  const variasSes = est.sesiones.length > 1;
  for (const r of respuestas) {
    if (sesion && r.Sesion !== sesion) continue;
    const d = info[`${r.Valuador}_${r.Sesion}_${r.Orden}`] || {};
    const prod = d.NombreProducto || r.CodigoProducto; prods.add(prod);
    for (const t of tareas) {
      const x = r.valores && r.valores[claveX(t)], y = r.valores && r.valores[claveY(t)];
      if (x == null || y == null) continue;
      const ws = ((r.def && r.def[t]) || '').split(';').map(w => w.trim()).filter(Boolean);
      largo.push({ Estudio: est.nombre, Sesion: r.Sesion, Valuador: r.Valuador, Tarea: t, Orden: r.Orden, NombreProducto: prod, Rep: d.Rep || '',
        CodigoProducto: r.CodigoProducto, X: x, Y: y, Palabras: ws.join(', '), timestamp: r.ts || '' });
      if (!usar.includes(t)) continue;
      const g = r.Valuador + (variasSes ? '_' + r.Sesion : '') + (usar.length > 1 ? '_' + t : '');
      (grupos[g] = grupos[g] || { v: r.Valuador, s: r.Sesion, t, pos: {} }).pos[prod] = [x, y];
      ws.forEach(w => { const k = usar.length > 1 && tareas.length > 1 ? `${t}: ${w}` : w; ((palabras[k] = palabras[k] || {})[prod] = (palabras[k][prod] || 0) + 1); });
    }
  }
  const productos = [...prods].sort(ordenNatural);
  const nombresG = Object.keys(grupos).sort(ordenNatural).filter(g => productos.every(p => grupos[g].pos[p]));
  largo.sort((a, b) => ordenNatural(a.Sesion, b.Sesion) || ordenNatural(a.Valuador, b.Valuador) || a.Tarea.localeCompare(b.Tarea) || a.Orden - b.Orden);
  return { cfg, tareas, largo, productos, grupos, nombresG, palabras };
}

// índice de desempeño de Hopfer y Heymann (2013): distancia duplicado–original / distancia máxima entre muestras de ese panelista
export function indiceDesempeno(d) {
  const dups = d.productos.filter(p => / \(dup\)$/.test(p) && d.productos.includes(p.replace(/ \(dup\)$/, '')));
  if (!dups.length) return null;
  return d.nombresG.map(g => {
    const P = d.grupos[g].pos, dist = (a, b) => Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]);
    let mx = 0; d.productos.forEach((a, i) => d.productos.slice(i + 1).forEach(b => { mx = Math.max(mx, dist(a, b)); }));
    const vals = dups.map(p => (mx > 0 ? dist(p, p.replace(/ \(dup\)$/, '')) / mx : null));
    return { g, vals, media: vals.reduce((s, v) => s + v, 0) / vals.length };
  });
}

export function MiniHoja({ grupo, productos, hoja, rv }) {
  const H = HOJAS[hoja] || HOJAS.rect, W = 220, h = W * H.alto / H.ancho, pad = 4;
  const X = x => pad + (x / H.ancho) * (W - 2 * pad), Y = y => h - pad - (y / H.alto) * (h - 2 * pad);
  return (
    <div className="border rounded-lg p-2 bg-white">
      <p className="text-xs font-bold text-gray-700 mb-1">{grupo.v}{grupo.s && ` · ${grupo.s}`}{rv != null && <span className="font-normal text-gray-500"> {tx('· RV')} {fmt(rv)}</span>}</p>
      <svg viewBox={`0 0 ${W} ${h}`} className="w-full">
        {H.redonda ? <circle cx={W / 2} cy={h / 2} r={W / 2 - 1} fill="#f8fafc" stroke="#cbd5e1"/> : <rect x="1" y="1" width={W - 2} height={h - 2} fill="#f8fafc" stroke="#cbd5e1" rx="3"/>}
        {productos.map(p => grupo.pos[p] && (
          <g key={p}><circle cx={X(grupo.pos[p][0])} cy={Y(grupo.pos[p][1])} r="3.5" fill={/ \(dup\)$/.test(p) ? 'none' : '#4f46e5'} stroke="#4f46e5"/>
            <text x={X(grupo.pos[p][0]) + 5} y={Y(grupo.pos[p][1]) + 3} fontSize="8" fill="#1e1b4b">{p}</text></g>))}
      </svg>
    </div>
  );
}

export function AnalisisNapping({ eid, est, priv }) {
  const [resp, setResp] = useState(null);
  const [msg, setMsg] = useState(null);
  const [sesion, setSesion] = useState('');
  const [tarea, setTarea] = useState('');
  const [verPal, setVerPal] = useState(true);
  const [inv1, setInv1] = useState(false), [inv2, setInv2] = useState(false);
  const fotos = useFotosEstudio(eid, est, priv);
  const [conFotos, setConFotos] = useState(true);
  const svgRef = React.useRef(null);
  useEffect(() => datos.observarRespuestas(eid, setResp, e => setMsg({ t: 'error', m: textoError(e) })), [eid]);
  const tareas = (est.napping && est.napping.tareas) || ['Global'];
  const res = useMemo(() => {
    if (!resp) return null;
    const d = datosNapping(est, priv, resp, { sesion, tarea: tarea || (tareas.length === 1 ? tareas[0] : '') });
    const bloques = d.nombresG.map(g => ({ nombre: g, cols: [{ a: 'X', x: d.productos.map(p => d.grupos[g].pos[p][0]) }, { a: 'Y', x: d.productos.map(p => d.grupos[g].pos[p][1]) }] }));
    const r = afm(d.productos, bloques, { escalar: false });
    // palabras: correlación de su frecuencia con las dimensiones (como variables suplementarias), las usadas al menos 2 veces
    let vars = [];
    if (r) {
      const F1 = r.ind.map(p => p.x), F2 = r.ind.map(p => p.y);
      const cor = (a, b) => { const n = a.length, ma = a.reduce((s, x) => s + x, 0) / n, mb = b.reduce((s, x) => s + x, 0) / n;
        let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; }
        return saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : 0; };
      vars = Object.entries(d.palabras).map(([w, f]) => { const x = d.productos.map(p => f[p] || 0); return { a: w, tot: x.reduce((s, v) => s + v, 0), x: cor(x, F1), y: cor(x, F2) }; })
        .filter(v => v.tot >= 2 && v.x * v.x + v.y * v.y >= 0.3);
    }
    const top = d.productos.map(p => ({ p, ws: Object.entries(d.palabras).map(([w, f]) => [w, f[p] || 0]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 6) }));
    return { ...d, afm: r, vars, top, ppi: indiceDesempeno(d) };
  }, [resp, sesion, tarea]);
  if (!res) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando respuestas…')}</p></div>;
  const rvDe = g => res.afm && (res.afm.grupos.find(x => x.nombre === g) || {}).rv;
  const vis = res.afm ? { ...res.afm, vars: verPal ? res.vars : [] } : null;
  const bajarSVG = () => {
    const t = new XMLSerializer().serializeToString(svgRef.current);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'image/svg+xml' }));
    a.download = est.nombre.replace(/[^\w\-]+/g, '_') + '_napping_AFM.svg'; a.click();
  };
  return (
    <div>
      <Mensaje msg={msg}/>
      <div className="flex flex-wrap items-center gap-3 mb-4 text-sm">
        <span className="text-gray-700"><b>{new Set(res.nombresG.map(g => res.grupos[g].v)).size}</b> {tx('panelistas con datos ·')} <b>{res.productos.length}</b> {tx('muestras')}</span>
        <span className="text-xs text-emerald-600">{tx('● en vivo')}</span>
        {tareas.length > 1 && (
          <select value={tarea} onChange={e => setTarea(e.target.value)} className="border-2 border-gray-200 rounded-lg px-2 py-1">
            <option value="">{tx('Todos los focos juntos')}</option>
            {tareas.map(t => <option key={t} value={t}>{tx('Napping parcial:')} {t}</option>)}
          </select>)}
        {est.sesiones.length > 1 && (
          <select value={sesion} onChange={e => setSesion(e.target.value)} className="border-2 border-gray-200 rounded-lg px-2 py-1">
            <option value="">{tx('Todas las sesiones')}</option>
            {est.sesiones.map(s => <option key={s.Sesion} value={s.Sesion}>{tx('Sesión')} {s.Sesion}</option>)}
          </select>)}
        <label className="flex items-center gap-1"><input type="checkbox" checked={verPal} onChange={e => setVerPal(e.target.checked)}/> {tx('Palabras en el mapa')}</label>
        <span className="ml-auto"><BotonShiny eid={eid} tecnica="napping" setMsg={setMsg}/></span>
      </div>
      <div className="grid xl:grid-cols-2 gap-6">
        <div>
          <h3 className="font-bold text-gray-800 mb-2">{tx('Mapa de consenso (Análisis Factorial Múltiple)')}</h3>
          {vis
            ? <>
                <Biplot pca={vis} inv1={inv1} inv2={inv2} svgRef={svgRef} fotos={fotos && conFotos ? fotos : null}/>
                <div className="flex flex-wrap gap-4 items-center text-xs text-gray-600 mt-2">
                  <label className="flex items-center gap-1"><input type="checkbox" checked={inv1} onChange={e => setInv1(e.target.checked)}/> Invertir Dim 1</label>
                  <label className="flex items-center gap-1"><input type="checkbox" checked={inv2} onChange={e => setInv2(e.target.checked)}/> Invertir Dim 2</label>
                  {fotos && <label className="flex items-center gap-1"><input type="checkbox" checked={conFotos} onChange={e => setConFotos(e.target.checked)} data-fotos-mapa/> {tx('Imágenes en el mapa')}</label>}
                  <button onClick={bajarSVG} className="underline text-purple-700">{tx('Descargar gráfico (SVG)')}</button>
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  {tx('Cada panelista aporta sus coordenadas X e Y (en cm, sin estandarizar), igual que')} <code>FactoMineR::MFA(..., type = rep("c", {res.afm.grupos.length}))</code>.
                  {tx('Las palabras (usadas al menos 2 veces) se muestran por su correlación con las dimensiones y no influyen en el mapa.')}
                </p>
                <p className="text-xs text-amber-700 bg-amber-50 rounded p-2 mt-2">{tx('El Napping es rápido pero poco preciso: interpretá sobre todo las dos primeras dimensiones y los grupos de muestras, no diferencias finas.')}</p>
              </>
            : <p className="text-gray-500 border-2 border-dashed rounded-xl p-8 text-center">{tx('Se necesitan al menos 3 muestras y algún panelista que haya terminado la sesión.')}</p>}
        </div>
        <div className="space-y-6">
          <div>
            <h3 className="font-bold text-gray-800 mb-2">{tx('Palabras más usadas por muestra')}</h3>
            {!Object.keys(res.palabras).length ? <p className="text-gray-500 text-sm">{tx('Todavía no hay palabras.')}</p>
              : <table className="text-sm w-full border rounded-lg"><tbody>{res.top.map(t => (
                  <tr key={t.p} className="border-t align-top"><td className="p-2 font-bold whitespace-nowrap">{t.p}</td>
                    <td className="p-2">{t.ws.map(([w, k]) => <span key={w} className="inline-block bg-emerald-50 text-emerald-900 rounded px-2 py-0.5 mr-1 mb-1">{w} <b>{k}</b></span>)}</td></tr>))}
                </tbody></table>}
          </div>
          <div>
            <h3 className="font-bold text-gray-800 mb-2">{tx('Panelistas')}</h3>
            <table className="text-sm w-full border rounded-lg">
              <thead className="bg-gray-100 text-xs"><tr><th className="p-2 text-left">{tx('Panelista')}</th><th className="p-2 text-left">{tx('RV con el consenso')}</th>{res.ppi && <th className="p-2 text-left">{tx('Índice de desempeño (duplicados)')}</th>}</tr></thead>
              <tbody>{res.nombresG.map(g => { const rv = rvDe(g), pp = res.ppi && res.ppi.find(x => x.g === g); return (
                <tr key={g} className="border-t"><td className="p-2 font-bold">{g}</td>
                  <td className="p-2">{rv == null ? '—' : <div className="flex items-center gap-1"><div className="w-16 h-2 bg-gray-200 rounded"><div className={`h-2 rounded ${rv >= 0.7 ? 'bg-emerald-500' : rv >= 0.5 ? 'bg-amber-400' : 'bg-red-400'}`} style={{ width: `${Math.max(0, rv) * 100}%` }}/></div><span className="text-xs">{fmt(rv)}</span></div>}</td>
                  {res.ppi && <td className="p-2 text-xs">{pp ? fmt(pp.media) : '—'}</td>}
                </tr>); })}</tbody>
            </table>
            <p className="text-xs text-gray-500 mt-1">{tx('RV: parecido del mapa de cada panelista con el consenso (1 = igual).')}
              {res.ppi && tx(' Índice de desempeño (Hopfer y Heymann, 2013): distancia entre el duplicado y su muestra dividida por la distancia máxima entre muestras de ese panelista; más bajo = mejor.')}</p>
          </div>
        </div>
      </div>
      <h3 className="font-bold text-gray-800 mt-6 mb-2">{tx('Mapas individuales')}</h3>
      <p className="text-xs text-gray-500 mb-2">{tx('Cómo ubicó cada panelista las muestras en su hoja. Sirve para ver estrategias distintas (en línea, en grupos, todas juntas…) que describe Dehlholm.')}</p>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
        {res.nombresG.map(g => <MiniHoja key={g} grupo={{ ...res.grupos[g], s: res.grupos[g].s && est.sesiones.length > 1 ? res.grupos[g].s : '' , v: g }} productos={res.productos} hoja={res.cfg.hoja} rv={rvDe(g)} />)}
      </div>
    </div>
  );
}

export function ResultadosNapping({ eid, est, priv }) {
  const [resp, setResp] = useState(null);
  const [msg, setMsg] = useState(null);
  const [nombres, setNombres] = useState({});
  const cargar = async () => { setMsg(null); try { setResp(await datos.respuestasEstudio(eid)); if (est.ordenFijo) setNombres(await datos.nombresPanelistas(eid)); } catch (e) { setMsg({ t: 'error', m: textoError(e) }); } };
  useEffect(() => { cargar(); }, [eid]);
  if (!resp) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando…')}</p></div>;
  const d = datosNapping(est, priv, resp);
  if (est.ordenFijo) d.largo.forEach(x => { x.Nombre = nombres[x.Valuador] || ''; });
  const base = est.nombre.replace(/[^\w\-]+/g, '_');
  const colsL = ['Estudio', 'Sesion', 'Valuador', ...(est.ordenFijo ? ['Nombre'] : []), 'Tarea', 'Orden', 'NombreProducto', 'Rep', 'CodigoProducto', 'X', 'Y', 'Palabras', 'timestamp'];
  const palabras = Object.keys(d.palabras).sort((a, b) => a.localeCompare(b, 'es'));
  const colsC = d.nombresG.flatMap(g => [`${g}_X`, `${g}_Y`]);
  const colsM = ['Producto', ...colsC, ...palabras];
  const matriz = d.productos.map(p => { const o = { Producto: p };
    d.nombresG.forEach(g => { o[`${g}_X`] = d.grupos[g].pos[p][0]; o[`${g}_Y`] = d.grupos[g].pos[p][1]; });
    palabras.forEach(w => { o[w] = d.palabras[w][p] || 0; }); return o; });
  const textual = d.largo.filter(r => r.Palabras).map(r => ({ Valuador: r.Valuador, Tarea: r.Tarea, Producto: r.NombreProducto, Palabras: r.Palabras }));
  const k = d.nombresG.length;
  const codigoR = `library(FactoMineR); library(SensoMineR)
d <- read.csv("${base}_matriz.csv", row.names = 1, check.names = FALSE)
k <- ${k}   # grupos de coordenadas (X, Y de cada panelista${d.tareas.length > 1 ? ' y foco' : ''})${palabras.length ? `
afm <- MFA(d, group = c(rep(2, k), ${palabras.length}), type = c(rep("c", k), "f"),
           num.group.sup = k + 1, name.group = c(${d.nombresG.map(g => `"${g}"`).join(', ')}, tx('Palabras')))` : `
afm <- MFA(d, group = rep(2, k), type = rep("c", k), name.group = c(${d.nombresG.map(g => `"${g}"`).join(', ')}))`}
afm$group$RV                             # acuerdo de cada panelista con el consenso
coord <- d[, 1:(2 * k)]
pmfa(coord)                              # MFA con cada panelista superpuesto (SensoMineR)
boot(coord, method = "napping")          # elipses de confianza${palabras.length ? `
descfreq(d[, (2 * k + 1):ncol(d)])       # palabras que caracterizan a cada muestra` : ''}`;
  return (
    <div>
      <Mensaje msg={msg}/>
      <p className="text-gray-700 mb-4"><b>{new Set(resp.map(r => `${r.Valuador}_${r.Sesion}`)).size}</b> {tx('sesiones de panelista enviadas de')} <b>{est.panelistas.length * est.sesiones.length}</b>.
        Hoja: {(HOJAS[d.cfg.hoja] || HOJAS.rect).nombre}{tx('; coordenadas en cm desde la esquina inferior izquierda.')}</p>
      <div className="flex flex-wrap gap-3 mb-3">
        <button onClick={() => descargar(`${base}_matriz.csv`, aCSV(matriz, colsM, ',', false))} disabled={!k}
          className={btn + ' bg-emerald-600 hover:bg-emerald-700 text-white'}>{tx('Matriz para MFA (R)')}</button>
        <button onClick={() => descargar(`${base}_matriz_excel.csv`, aCSV(matriz, colsM, ';', true))} disabled={!k}
          className={btn + ' bg-emerald-100 hover:bg-emerald-200 text-emerald-800'}>{tx('Matriz (Excel)')}</button>
        <button onClick={() => descargar(`${base}_napping_largo.csv`, aCSV(d.largo, colsL, ',', false))} disabled={!d.largo.length}
          className={btn + ' bg-emerald-600 hover:bg-emerald-700 text-white'}>{tx('Formato largo (R)')}</button>
        <button onClick={() => descargar(`${base}_napping_largo_excel.csv`, aCSV(d.largo, colsL, ';', true))} disabled={!d.largo.length}
          className={btn + ' bg-emerald-100 hover:bg-emerald-200 text-emerald-800'}>{tx('Formato largo (Excel)')}</button>
        <button onClick={() => descargar(`${base}_palabras_textual.csv`, aCSV(textual, ['Valuador', 'Tarea', 'Producto', 'Palabras'], ',', false))} disabled={!textual.length}
          className={btn + ' bg-gray-100 hover:bg-gray-200'}>{tx('Palabras (para textual)')}</button>
        <button onClick={cargar} className={btn + ' bg-gray-100 hover:bg-gray-200'}>{tx('Actualizar')}</button>
        <BotonShiny eid={eid} tecnica="napping" setMsg={setMsg}/>
      </div>
      <p className="text-xs text-gray-500 mb-4">
        <b>{tx('Matriz:')}</b> {tx('una fila por muestra; dos columnas (X, Y) por panelista')}{d.tareas.length > 1 ? tx(' y foco') : ''}{tx(', y después la tabla de frecuencia de palabras')}
        {tx('(como la fig. 9.3 del capítulo).')} <b>{tx('Formato largo:')}</b> {tx('una fila por panelista × muestra × hoja.')} <b>{tx('Palabras:')}</b> {tx('panelista, muestra y palabras, para')} <code>FactoMineR::textual</code>.
      </p>
      {k > 0 && (
        <>
          <p className="text-sm font-semibold text-gray-700 mb-1">{tx('Código R para esta matriz')}</p>
          <pre className="bg-gray-900 text-gray-100 text-xs rounded-lg p-3 overflow-auto mb-4">{codigoR}</pre>
          <div className="overflow-auto max-h-[50vh] border rounded-lg">
            <table className="text-xs">
              <thead className="bg-gray-100 sticky top-0"><tr>{colsM.map(c => <th key={c} className="p-2 text-left whitespace-nowrap">{c}</th>)}</tr></thead>
              <tbody>{matriz.map((f, i) => <tr key={i} className="border-t">{colsM.map(c => <td key={c} className="p-2 whitespace-nowrap">{typeof f[c] === 'number' ? fmt(f[c], f[c] % 1 ? 1 : 0) : f[c]}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
