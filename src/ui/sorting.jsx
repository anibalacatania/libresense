// Sorting (agrupamiento libre) e imágenes como estímulos: sesión del panelista y análisis.
import React, { useState, useEffect, useMemo, useRef } from 'react';
import * as datos from 'datos';
import { ordenNatural } from '../diseno.js';
import { hojasSorting, coocurrencias, mdsSorting, palabrasSorting, palabrasEnMapa, grupos as gruposSorting } from '../sorting.js';
import { parsearDescriptores } from '../tecnicas.js';
import { tx, loc } from '../i18n.js';
import { EstadoNube, LS, Mensaje, aCSV, btn, descargar, fmt, textoError } from './comun.jsx';
import { MapaCA } from './cata.jsx';
import { BotonShiny } from './flash.jsx';

// =====================================================================
// Imágenes como estímulos (por ahora en Sorting): se achican en el navegador a JPEG de hasta 1000 px y ~350 kB
// y se guardan en Firestore (estudios/{id}/publico/img_{x}); no hace falta Firebase Storage (plan Spark).
// =====================================================================
export const MAX_IMAGENES = 60;
export const idImagen = () => Math.random().toString(36).slice(2, 10);
export const nombreDeArchivo = n => String(n).replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
export async function prepararImagen(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => mal(new Error(tx('No se pudo leer la imagen “{0}”.', file.name))); i.src = url; });
    let lado = 1000, q = 0.82, data = '';
    for (let k = 0; k < 10; k++) {
      const e = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.naturalWidth * e)); c.height = Math.max(1, Math.round(img.naturalHeight * e));
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      data = c.toDataURL('image/jpeg', q);
      if (data.length <= 480000) break;
      if (q > 0.62) q -= 0.1; else lado = Math.round(lado * 0.8);
    }
    return data;
  } finally { URL.revokeObjectURL(url); }
}

// lista de imágenes del formulario: miniatura, nombre (= nombre del producto en los resultados) y quitar
export function EditorImagenes({ imgs, setImgs, cargando, setMsg }) {
  const [subiendo, setSubiendo] = useState(0);
  const [sobre, setSobre] = useState(false);
  const entrada = useRef(null);
  const agregar = async files => {
    const lista = [...files].filter(f => /^image\//.test(f.type));
    if (!lista.length) return;
    const lugar = MAX_IMAGENES - imgs.length;
    if (lista.length > lugar) setMsg({ t: 'error', m: tx('Máximo {0} imágenes por estudio.', MAX_IMAGENES) });
    setSubiendo(Math.min(lista.length, lugar));
    const nuevas = [];
    for (const f of lista.slice(0, Math.max(0, lugar))) {
      try { nuevas.push({ id: idImagen(), nombre: nombreDeArchivo(f.name), data: await prepararImagen(f), nueva: true }); }
      catch (e) { setMsg({ t: 'error', m: textoError(e) }); }
      setSubiendo(n => n - 1);
    }
    setImgs(prev => [...prev, ...nuevas]);
  };
  const nombres = imgs.map(i => i.nombre.trim());
  const repetido = n => n && nombres.filter(x => x === n).length > 1;
  const kb = Math.round(imgs.reduce((s, i) => s + i.data.length * 0.75, 0) / 1024);
  return (
    <div data-editor-imagenes>
      <div onDragOver={e => { e.preventDefault(); setSobre(true); }} onDragLeave={() => setSobre(false)}
        onDrop={e => { e.preventDefault(); setSobre(false); agregar(e.dataTransfer.files); }}
        className={`rounded-xl border-2 border-dashed p-3 ${sobre ? 'border-purple-500 bg-purple-50' : 'border-gray-300'}`}>
        {cargando ? <p className="text-sm text-gray-500 p-4 text-center">{tx('Cargando imágenes…')}</p> : <>
          {imgs.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3">
              {imgs.map((im, i) => (
                <div key={im.id} className="rounded-lg border bg-white p-1.5" data-imagen={i + 1}>
                  <div className="relative">
                    <img src={im.data} alt="" className="w-full h-24 object-cover rounded" />
                    <button type="button" onClick={() => setImgs(prev => prev.filter(x => x.id !== im.id))} title={tx('Quitar')}
                      className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/60 text-white text-xs hover:bg-red-600">✕</button>
                  </div>
                  <input value={im.nombre} maxLength={60} onChange={e => { const v = e.target.value; setImgs(prev => prev.map(x => x.id === im.id ? { ...x, nombre: v } : x)); }}
                    className={`mt-1 w-full text-xs border rounded px-1.5 py-1 ${!im.nombre.trim() || repetido(im.nombre.trim()) ? 'border-red-400 bg-red-50' : ''}`} aria-label={tx('Nombre de la imagen')} />
                </div>))}
            </div>)}
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => entrada.current.click()} disabled={subiendo > 0 || imgs.length >= MAX_IMAGENES}
              className="bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-sm font-semibold px-4 py-2 rounded-lg">{subiendo > 0 ? tx('Preparando {0}…', subiendo) : tx('+ Agregar imágenes')}</button>
            <input ref={entrada} type="file" accept="image/*" multiple className="hidden" data-subir-imagenes onChange={e => { agregar(e.target.files); e.target.value = ''; }} />
            <span className="text-xs text-gray-500">{imgs.length ? tx('{0} imágenes · {1} kB en total', imgs.length, kb.toLocaleString(loc())) : tx('o arrastralas acá (JPG, PNG…)')}</span>
          </div>
        </>}
      </div>
      <p className="text-xs text-gray-500 mt-1">{tx('El nombre de cada imagen es el nombre del producto en los resultados; los panelistas no lo ven. Se achican a 1000 px para que carguen rápido en el celular.')}</p>
    </div>);
}

// imágenes de un estudio para los panelistas: { código de muestra: dataURL }
export function useImagenesSorting(eid, activo, codigos) {
  const [imgs, setImgs] = useState(activo ? null : {});
  const [error, setError] = useState(null);
  useEffect(() => {
    if (!activo) return;
    let vivo = true;
    (async () => {
      try {
        const mapa = await datos.imagenesPublicas(eid);
        const ids = [...new Set(codigos.map(c => mapa[c]).filter(Boolean))];
        const data = Object.fromEntries(await Promise.all(ids.map(async id => [id, await datos.leerImagen(eid, id)])));
        if (vivo) setImgs(Object.fromEntries(codigos.map(c => [c, data[mapa[c]] || null])));
      } catch (e) { if (vivo) setError(e); }
    })();
    return () => { vivo = false; };
  }, [eid, activo]);
  return { imgs, error };
}

// imágenes de un estudio para el administrador: { nombre del producto: dataURL } (null si no usa imágenes)
export function useFotosEstudio(eid, est, priv) {
  const [fotos, setFotos] = useState(null);
  const ids = (((est.sorting && est.sorting.imagenes) || (est.napping && est.napping.imagenes)) && priv.parametros && priv.parametros.imagenes) || null;
  useEffect(() => {
    if (!ids) return;
    let vivo = true;
    Promise.all(Object.entries(ids).map(async ([v, id]) => [v, await datos.leerImagen(eid, id)])).then(l => { if (vivo) setFotos(Object.fromEntries(l.filter(x => x[1]))); }).catch(() => {});
    return () => { vivo = false; };
  }, [eid]);
  return fotos;
}

// ver una imagen en grande (tocar afuera, ✕ o Esc para cerrar)
export function VisorImagen({ src, cerrar }) {
  useEffect(() => { const f = e => { if (e.key === 'Escape') cerrar(); }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);
  return (
    <div className="fixed inset-0 z-[70] bg-black/85 flex items-center justify-center p-3" onClick={cerrar} data-visor-imagen>
      <img src={src} alt="" className="max-w-full max-h-full rounded-lg shadow-2xl" />
      <button type="button" onClick={cerrar} className="absolute top-3 right-3 w-11 h-11 rounded-full bg-white/90 text-gray-900 text-xl font-bold">✕</button>
    </div>);
}

// ---- Sorting (agrupamiento libre; Chollet, Valentin y Abdi): todas las copas juntas; el panelista arma grupos
// de muestras parecidas (con el criterio que quiera) y, opcionalmente, describe cada grupo con palabras.
export function SesionSorting({ eid, estudio, valuador, rein = 0, quien = tx('Panelista {0}', valuador), sesion, muestras, pendientes, cerrado, setCerrado, alTerminar, salir }) {
  const cfg = estudio.sorting || { palabras: 'opcional' };
  const conPalabras = cfg.palabras !== 'no';
  const conImg = !!cfg.imagenes;
  const { imgs: fotos, error: errorFotos } = useImagenesSorting(eid, conImg, muestras.map(m => m.CodigoProducto));
  const [ver, setVer] = useState(null);
  const clave = `pf_sort_${eid}_${estudio.reinicio || 0}.${rein}_${valuador}_${sesion.Sesion}`;
  const [st, setSt] = useState(() => LS.get(clave, null) || { paso: 'agrupar', grupos: [], sig: 1, pal: {} });
  const [aviso, setAviso] = useState('');
  const [sel, setSel] = useState(null);
  const [drag, setDrag] = useState(null);
  const [nueva, setNueva] = useState({});
  const ini = React.useRef(null);
  useEffect(() => { LS.set(clave, st); }, [st]);
  const upd = c => setSt(prev => ({ ...prev, ...(typeof c === 'function' ? c(prev) : c) }));
  const porOrden = useMemo(() => Object.fromEntries(muestras.map(m => [m.Orden, m])), [muestras]);
  const ubicadas = new Set(st.grupos.flatMap(g => g.m));
  const sueltas = muestras.filter(m => !ubicadas.has(m.Orden));
  const grupoDe = o => (st.grupos.find(g => g.m.includes(o)) || {}).id;
  const ideas = useMemo(() => {
    const p = parsearDescriptores((estudio.sugerencias || []).join('\n'));
    return p.claves.length ? [...new Set(p.estructura ? p.estructura.filter(i => i.t === 'a').map(i => i.n) : p.claves)].sort((a, b) => a.localeCompare(b, 'es')) : [];
  }, [estudio]);
  const propias = [...new Set(Object.values(st.pal).flat())].sort((a, b) => a.localeCompare(b, 'es'));

  const mover = (orden, destino) => {
    setAviso('');
    upd(prev => {
      let g = prev.grupos.map(x => ({ ...x, m: x.m.filter(o => o !== orden) })), sig = prev.sig;
      if (destino === 'nuevo') g.push({ id: sig++, m: [orden] });
      else if (destino !== 'bandeja') { const x = g.find(y => String(y.id) === String(destino)); if (x) x.m.push(orden); }
      g = g.filter(x => x.m.length);
      const vivos = new Set(g.map(x => x.id)); const pal = Object.fromEntries(Object.entries(prev.pal).filter(([k]) => vivos.has(Number(k))));
      return { grupos: g, sig, pal };
    });
  };
  const destinoEn = (x, y) => { const el = document.elementFromPoint(x, y); const z = el && el.closest('[data-destino]'); return z ? z.getAttribute('data-destino') : null; };
  const abajo = (e, orden) => { e.preventDefault(); e.stopPropagation(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch {} ini.current = { orden, x: e.clientX, y: e.clientY, mov: false }; };
  const mueve = e => { const s = ini.current; if (!s) return; if (!s.mov && Math.hypot(e.clientX - s.x, e.clientY - s.y) < 5) return; s.mov = true; setSel(null); setDrag({ orden: s.orden, x: e.clientX, y: e.clientY, sobre: destinoEn(e.clientX, e.clientY) }); };
  const arriba = e => {
    e.stopPropagation();
    const s = ini.current; ini.current = null; if (!s) return;
    if (s.mov) { const d = destinoEn(e.clientX, e.clientY); setDrag(null); if (d) mover(s.orden, d); return; }
    // modo tocar: con otra copa elegida, tocar una copa ya agrupada = poner la elegida en ese grupo
    if (sel != null && sel !== s.orden && grupoDe(s.orden) != null) { mover(sel, grupoDe(s.orden)); setSel(null); return; }
    setSel(x => (x === s.orden ? null : s.orden));
  };
  const tocarZona = d => { if (sel == null) return; mover(sel, d); setSel(null); };

  const copa = m => conImg ? (
    <div key={m.Orden} data-muestra={m.CodigoProducto}
      onPointerDown={e => abajo(e, m.Orden)} onPointerMove={mueve} onPointerUp={arriba} onPointerCancel={() => { ini.current = null; setDrag(null); }}
      onClick={e => e.stopPropagation()} style={{ touchAction: 'none' }}
      className={`relative select-none cursor-grab w-[5.5rem] h-[5.5rem] sm:w-28 sm:h-28 rounded-xl overflow-hidden shadow-lg border-2 bg-white
        ${drag && drag.orden === m.Orden ? 'opacity-30' : ''} ${sel === m.Orden ? 'ring-4 ring-pink-400 border-white' : 'border-white/40'}`}>
      {fotos && fotos[m.CodigoProducto] ? <img src={fotos[m.CodigoProducto]} alt="" draggable={false} className="w-full h-full object-cover pointer-events-none" /> : <div className="w-full h-full bg-slate-200 animate-pulse" />}
      <button type="button" aria-label={tx('Ver en grande')} data-ver-imagen
        onPointerDown={e => e.stopPropagation()} onPointerUp={e => e.stopPropagation()} onClick={e => { e.stopPropagation(); if (fotos && fotos[m.CodigoProducto]) setVer(fotos[m.CodigoProducto]); }}
        className="absolute bottom-1 right-1 w-8 h-8 rounded-full bg-black/55 text-white text-sm flex items-center justify-center">🔍</button>
    </div>
  ) : (
    <div key={m.Orden} data-muestra={m.CodigoProducto}
      onPointerDown={e => abajo(e, m.Orden)} onPointerMove={mueve} onPointerUp={arriba} onPointerCancel={() => { ini.current = null; setDrag(null); }}
      onClick={e => e.stopPropagation()} style={{ touchAction: 'none' }}
      className={`select-none cursor-grab w-14 h-14 rounded-full flex items-center justify-center font-black text-sm shadow-lg border-2 bg-gradient-to-br from-yellow-300 to-orange-500 text-gray-900
        ${drag && drag.orden === m.Orden ? 'opacity-30' : ''} ${sel === m.Orden ? 'ring-4 ring-pink-400 border-white' : 'border-orange-600/40'}`}>{m.CodigoProducto}</div>
  );
  const resaltar = d => (drag && drag.sobre === String(d)) || (sel != null && !drag);

  const agregarPalabra = (gid, txt) => {
    const ws = String(txt || '').split(/[,;\n]/).map(w => w.replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 40)).filter(Boolean);
    if (!ws.length) return; setAviso('');
    upd(prev => ({ pal: { ...prev.pal, [gid]: [...new Set([...(prev.pal[gid] || []), ...ws])].slice(0, 12) } }));
    setNueva(n => ({ ...n, [gid]: '' }));
  };
  const quitarPalabra = (gid, w) => upd(prev => ({ pal: { ...prev.pal, [gid]: (prev.pal[gid] || []).filter(x => x !== w) } }));

  const enviar = () => {
    const payload = [];
    st.grupos.forEach((g, i) => g.m.forEach(o => {
      const w = st.pal[g.id] || [];
      payload.push({ Orden: o, CodigoProducto: porOrden[o].CodigoProducto, valores: { Grupo: i + 1 }, def: w.length ? { Palabras: w.join('; ') } : null });
    }));
    datos.guardarFlash(eid, { Sesion: sesion.Sesion, Valuador: valuador, atributos: [], muestras: payload, def: null })
      .catch(e => { if (e && e.code === 'permission-denied') setCerrado(true); });
    try { localStorage.removeItem(clave); } catch {}
    alTerminar(muestras.map(m => m.Orden));
  };

  const caja = 'bg-white/10 backdrop-blur-lg rounded-2xl p-5 mb-5 border border-white/20';
  const btnP = 'w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-bold py-4 rounded-xl shadow-2xl text-lg disabled:opacity-40';
  const btnS = 'w-full bg-white/10 hover:bg-white/20 border-2 border-white/30 text-white font-semibold py-3 rounded-xl';
  const etiquetaCopa = o => conImg
    ? <button type="button" key={o} onClick={() => fotos && fotos[porOrden[o].CodigoProducto] && setVer(fotos[porOrden[o].CodigoProducto])} className="w-12 h-12 rounded-lg overflow-hidden border border-white/40 bg-white">
        {fotos && fotos[porOrden[o].CodigoProducto] && <img src={fotos[porOrden[o].CodigoProducto]} alt="" className="w-full h-full object-cover" />}</button>
    : <span key={o} className="bg-gradient-to-br from-yellow-300 to-orange-500 text-gray-900 font-black text-sm px-2 py-1 rounded-lg">{porOrden[o].CodigoProducto}</span>;
  const visor = ver && <VisorImagen src={ver} cerrar={() => setVer(null)} />;
  const cabecera = (
    <div className={caja}>
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="text-xl font-bold text-white">{quien} · {tx('Sesión')} {sesion.Sesion.replace(/^S/, '')}</h2>
          <p className="text-purple-200">{tx('Sorting ·')} {muestras.length} {conImg ? tx('imágenes') : tx('muestras')}</p>
          <div className="mt-1"><EstadoNube pendientes={pendientes} oscuro /></div>
        </div>
        <button onClick={salir} className="text-sm text-purple-200 hover:text-white underline">{tx('Pausa / salir (queda guardado)')}</button>
      </div>
      {cerrado && <p className="text-sm bg-red-50 text-red-700 p-3 rounded-lg mb-3">{tx('Este estudio fue cerrado por el administrador: las respuestas nuevas no se pueden guardar.')}</p>}
      {conImg
        ? <p className="text-purple-100 text-sm">{errorFotos ? <span className="text-red-200">{tx('No se pudieron cargar las imágenes: revisá la conexión y volvé a entrar.')}</span>
            : !fotos ? tx('Cargando imágenes…') : tx('Mirá todas las imágenes con atención; tocá 🔍 para verlas en grande.')}</p>
        : <>
      <p className="text-purple-100 text-sm mb-1">{tx('Probá primero las muestras')} <b>{tx('en este orden')}</b>{tx('; después podés volver a probar las que quieras:')}</p>
      <div className="flex flex-wrap items-center gap-1">
        {muestras.map((m, i) => <React.Fragment key={m.Orden}>{i > 0 && <span className="text-purple-300">→</span>}{etiquetaCopa(m.Orden)}</React.Fragment>)}
      </div></>}
    </div>
  );

  if (st.paso === 'revisar') {
    return (
      <div className="min-h-screen py-6 px-4"><div className="max-w-4xl mx-auto">
        {cabecera}{visor}
        <div className={caja}>
          <h3 className="text-xl font-bold text-white mb-3">{tx('Revisá y enviá')}</h3>
          <div className="grid sm:grid-cols-2 gap-3">{st.grupos.map((g, i) => (
            <div key={g.id} className="rounded-xl p-3 bg-slate-800/70 border border-slate-600/60">
              <p className="text-white font-bold mb-2">{tx('Grupo')} {i + 1}</p>
              <div className="flex flex-wrap gap-1 mb-2">{g.m.map(etiquetaCopa)}</div>
              {conPalabras && <p className="text-sm text-purple-100">{(st.pal[g.id] || []).join(', ') || <span className="text-purple-300">{tx('sin palabras')}</span>}</p>}
            </div>))}</div>
        </div>
        <div className="space-y-3">
          <button onClick={enviar} className={btnP}>{tx('Enviar sesión ✓')}</button>
          <button onClick={() => upd({ paso: conPalabras ? 'palabras' : 'agrupar' })} className={btnS}>{tx('← Volver')}</button>
        </div>
      </div></div>
    );
  }

  if (st.paso === 'palabras') {
    const faltan = cfg.palabras === 'obligatorio' ? st.grupos.filter(g => !(st.pal[g.id] || []).length) : [];
    return (
      <div className="min-h-screen py-6 px-4"><div className="max-w-4xl mx-auto">
        {cabecera}{visor}
        <div className={caja}>
          <h3 className="text-xl font-bold text-white mb-1">{tx('Describí cada grupo')}</h3>
          <p className="text-purple-100 text-sm mb-3">{conImg ? tx('Escribí algunas palabras que describan lo que tienen en común las imágenes de cada grupo.') : tx('Escribí algunas palabras que describan lo que tienen en común las muestras de cada grupo.')}
            {' '}{cfg.palabras === 'obligatorio' ? tx('Al menos una por grupo.') : tx('Son opcionales.')} {tx('Separalas con coma o apretá Enter.')}</p>
          <div className="grid sm:grid-cols-2 gap-3">
            {st.grupos.map((g, i) => (
              <div key={g.id} data-palabras-grupo={i + 1} className={`rounded-xl p-3 bg-slate-800/70 border ${aviso && faltan.includes(g) ? 'border-red-400' : 'border-slate-600/60'}`}>
                <div className="flex items-center gap-2 mb-2 flex-wrap">
                  <span className="text-white font-bold mr-1">{tx('Grupo')} {i + 1}</span>{g.m.map(etiquetaCopa)}
                </div>
                <div className="flex flex-wrap gap-1 mb-2">{(st.pal[g.id] || []).map(w => (
                  <button key={w} onClick={() => quitarPalabra(g.id, w)} className="text-xs bg-pink-500 text-white rounded-full px-2 py-0.5" title={tx('Quitar')}>{w} ✕</button>))}</div>
                <input value={nueva[g.id] || ''} onChange={e => setNueva(n => ({ ...n, [g.id]: e.target.value }))}
                  onKeyDown={e => { if (e.key === 'Enter') agregarPalabra(g.id, nueva[g.id]); }} onBlur={() => agregarPalabra(g.id, nueva[g.id])}
                  placeholder={tx('ej: frutado, suave')} className="w-full rounded-lg px-3 py-2 text-sm text-gray-900" list={`palg-${g.id}`} />
                <datalist id={`palg-${g.id}`}>{[...new Set([...propias, ...ideas])].map(w => <option key={w} value={w} />)}</datalist>
              </div>))}
          </div>
          {ideas.length > 0 && (
            <details className="mt-3"><summary className="text-xs text-purple-200 cursor-pointer">{tx('Lista de ayuda')}</summary>
              <p className="text-xs text-purple-100 mt-1">{ideas.join(' · ')}</p></details>)}
        </div>
        {aviso && <p className="mb-3 bg-red-500/90 text-white font-semibold p-3 rounded-xl text-center">{aviso}</p>}
        <div className="space-y-3">
          <button onClick={() => { if (faltan.length) { setAviso(tx('Falta al menos una palabra para: ') + faltan.map(g => tx('grupo ') + (st.grupos.indexOf(g) + 1)).join(', ')); return; } setAviso(''); upd({ paso: 'revisar' }); window.scrollTo(0, 0); }} className={btnP}>{tx('Revisar y enviar →')}</button>
          <button onClick={() => upd({ paso: 'agrupar' })} className={btnS}>{tx('← Volver a los grupos')}</button>
        </div>
      </div></div>
    );
  }

  // agrupar
  const listo = () => {
    if (sueltas.length) return setAviso(conImg ? tx('Faltan {0} imágenes por poner en un grupo.', sueltas.length) : tx('Falta poner en un grupo: ') + sueltas.map(m => m.CodigoProducto).join(', '));
    if (st.grupos.length < 2) return setAviso(tx('Hacé al menos 2 grupos: no pueden quedar todas las muestras juntas.'));
    if (st.grupos.length >= muestras.length) return setAviso(tx('No puede quedar cada muestra sola: juntá al menos dos que te parezcan parecidas.'));
    setAviso(''); upd({ paso: conPalabras ? 'palabras' : 'revisar' }); window.scrollTo(0, 0);
  };
  return (
    <div className="min-h-screen py-6 px-4"><div className="max-w-5xl mx-auto">
      {cabecera}{visor}
      <div className={caja}>
        <h3 className="text-2xl font-bold text-white mb-1">{conImg ? tx('Armá grupos de imágenes parecidas') : tx('Armá grupos de muestras parecidas')}</h3>
        {conImg ? <p className="text-purple-100 text-sm mb-3">
          {tx('Juntá en un mismo grupo las imágenes que te parecen')} <b>{tx('parecidas')}</b>{tx('. El criterio lo decidís vos y podés hacer')}
          {' '}<b>{tx('tantos grupos como quieras')}</b>{tx(', con la cantidad de imágenes que quieras (un grupo puede tener una sola).')}
          {' '}{tx('Solo dos reglas: no todas en un mismo grupo y no cada una sola. Arrastrá las imágenes, o tocá una y después el grupo.')}
        </p> : <p className="text-purple-100 text-sm mb-3">
          {tx('Juntá en un mismo grupo las muestras que te parecen')} <b>{tx('parecidas')}</b>{tx('. El criterio lo decidís vos y podés hacer')}
          {' '}<b>{tx('tantos grupos como quieras')}</b>{tx(', con la cantidad de muestras que quieras (un grupo puede tener una sola).')}
          {' '}{tx('Solo dos reglas: no todas en un mismo grupo y no cada una sola. Arrastrá las muestras, o tocá una muestra y después el grupo.')}
        </p>}
        <div data-destino="bandeja" onClick={() => tocarZona('bandeja')}
          className={`rounded-2xl border-2 border-dashed p-3 mb-4 min-h-[5rem] ${drag && drag.sobre === 'bandeja' ? 'border-pink-400 bg-pink-500/10' : 'border-white/30'}`}>
          <p className="text-xs text-purple-200 mb-2">{conImg ? (sueltas.length ? tx('Imágenes sin agrupar — arrastralas a un grupo o a “Nuevo grupo”') : tx('Todas las imágenes están en un grupo ✓ (podés seguir moviéndolas)'))
            : sueltas.length ? tx('Muestras sin agrupar — arrastralas a un grupo o a “Nuevo grupo”') : tx('Todas las muestras están en un grupo ✓ (podés seguir moviéndolas)')}</p>
          <div className="flex flex-wrap gap-2">{sueltas.map(copa)}</div>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          {st.grupos.map((g, i) => (
            <div key={g.id} data-destino={g.id} data-grupo={i + 1} onClick={() => tocarZona(g.id)}
              className={`rounded-2xl p-3 min-h-[7rem] border-2 transition-colors ${drag && drag.sobre === String(g.id) ? 'border-pink-400 bg-pink-500/20' : sel != null ? 'border-violet-300 bg-violet-500/20' : 'border-violet-400/50 bg-violet-500/10'}`}>
              <p className="text-white font-bold text-sm mb-2">{tx('Grupo')} {i + 1} <span className="font-normal text-purple-200">· {g.m.length}</span></p>
              <div className="flex flex-wrap gap-2">{g.m.map(o => copa(porOrden[o]))}</div>
            </div>))}
          <div data-destino="nuevo" onClick={() => tocarZona('nuevo')}
            className={`rounded-2xl p-3 min-h-[7rem] border-2 border-dashed flex items-center justify-center text-center ${drag && drag.sobre === 'nuevo' ? 'border-pink-400 bg-pink-500/20 text-white' : sel != null ? 'border-pink-300 text-pink-100' : 'border-white/30 text-purple-200'}`}>
            <span className="font-semibold">{tx('+ Nuevo grupo')}<br/><span className="text-xs font-normal">{conImg ? (sel != null ? tx('tocá acá para empezar un grupo con la imagen elegida') : tx('soltá una imagen acá')) : sel != null ? tx('tocá acá para empezar un grupo con la muestra elegida') : tx('soltá una muestra acá')}</span></span>
          </div>
        </div>
        {sel != null && <p className="text-xs text-pink-200 mt-2">{tx('Muestra')} {porOrden[sel].CodigoProducto} {tx('elegida: tocá un grupo, “Nuevo grupo”, o la zona de arriba para sacarla.')}</p>}
      </div>
      {aviso && <p className="mb-3 bg-red-500/90 text-white font-semibold p-3 rounded-xl text-center">{aviso}</p>}
      <button onClick={listo} className={btnP}>{conPalabras ? tx('Listo, describir los grupos →') : tx('Revisar y enviar →')}</button>
      {drag && (
        <div className="fixed z-50 pointer-events-none rounded-full flex items-center justify-center font-black text-sm shadow-2xl bg-gradient-to-br from-yellow-300 to-orange-500 text-gray-900 border-2 border-white"
          style={{ width: 60, height: 60, left: drag.x - 30, top: drag.y - 30 }}>{porOrden[drag.orden].CodigoProducto}</div>
      )}
    </div></div>
  );
}

// ---- Sorting: co-ocurrencias, mapa (MDS), palabras y grupos de cada panelista
export function datosSorting(est, priv, respuestas, sesion = '') {
  const info = {}; priv.filas.forEach(d => { info[`${d.Valuador}_${d.Sesion}_${d.Orden}`] = d; });
  const nombre = r => (info[`${r.Valuador}_${r.Sesion}_${r.Orden}`] || {}).NombreProducto || r.CodigoProducto;
  const rs = respuestas.filter(r => !sesion || r.Sesion === sesion);
  const hojas = hojasSorting(rs, nombre).sort((a, b) => ordenNatural(a.Sesion, b.Sesion) || ordenNatural(a.Valuador, b.Valuador));
  const productos = [...new Set(rs.map(nombre))].sort(ordenNatural);
  const largo = rs.map(r => { const d = info[`${r.Valuador}_${r.Sesion}_${r.Orden}`] || {};
    return { Estudio: est.nombre, Sesion: r.Sesion, Valuador: r.Valuador, Orden: r.Orden, NombreProducto: nombre(r), Rep: d.Rep || '', CodigoProducto: r.CodigoProducto,
      Grupo: (r.valores || {}).Grupo, Palabras: ((r.def || {}).Palabras || '').replace(/;\s*/g, ', '), timestamp: r.ts || '' }; })
    .sort((a, b) => ordenNatural(a.Sesion, b.Sesion) || ordenNatural(a.Valuador, b.Valuador) || a.Grupo - b.Grupo || a.Orden - b.Orden);
  return { hojas, productos, largo };
}

export function AnalisisSorting({ eid, est, priv }) {
  const [resp, setResp] = useState(null);
  const [msg, setMsg] = useState(null);
  const [sesion, setSesion] = useState('');
  const [minPal, setMinPal] = useState(2);
  const [k, setK] = useState(3);
  const [inv1, setInv1] = useState(false), [inv2, setInv2] = useState(false);
  const svgRef = React.useRef(null);
  useEffect(() => datos.observarRespuestas(eid, setResp, e => setMsg({ t: 'error', m: textoError(e) })), [eid]);
  const fotos = useFotosEstudio(eid, est, priv);
  const [conFotos, setConFotos] = useState(true);
  const res = useMemo(() => {
    if (!resp) return null;
    const d = datosSorting(est, priv, resp, sesion);
    const co = coocurrencias(d.productos, d.hojas);
    const mapa = mdsSorting(d.productos, co);
    const pal = palabrasSorting(d.productos, d.hojas);
    return { ...d, co, mapa, pal };
  }, [resp, sesion]);
  if (!res) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando respuestas…')}</p></div>;
  const P = res.productos, n = P.length;
  const ordenMapa = res.mapa ? [...res.mapa.filas].sort((a, b) => a.x - b.x).map(f => P.indexOf(f.v)) : P.map((_, i) => i);
  const prop = (i, j) => (res.co.N[i][j] ? res.co.C[i][j] / res.co.N[i][j] : 0);
  const kk = Math.min(Math.max(2, k), Math.max(2, n - 1));
  const cl = n >= 3 ? gruposSorting(P, res.co, kk) : [];
  const palMapa = res.mapa ? palabrasEnMapa(res.mapa, res.pal, minPal) : [];
  const nGr = res.hojas.map(h => new Set(Object.values(h.grupos)).size);
  const palabrasOrden = Object.entries(res.pal).map(([w, por]) => ({ w, tot: Object.values(por).reduce((s, x) => s + x, 0), por })).sort((a, b) => b.tot - a.tot);
  // duplicados: % de panelistas que pusieron el duplicado junto a su original
  const dups = P.filter(p => /\(dup\)$/.test(p)).map(p => { const o = p.replace(/\s*\(dup\)$/, ''); const i = P.indexOf(p), j = P.indexOf(o);
    return j < 0 ? null : { p: o, n: res.co.N[i][j], juntos: res.co.C[i][j] }; }).filter(Boolean);
  const bajarSVG = () => {
    const t = new XMLSerializer().serializeToString(svgRef.current);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'image/svg+xml' }));
    a.download = est.nombre.replace(/[^\w\-]+/g, '_') + '_sorting.svg'; a.click();
  };
  return (
    <div className="space-y-8">
      <Mensaje msg={msg}/>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="text-gray-700"><b>{res.hojas.length}</b> {tx('panelistas ·')} <b>{n}</b> {tx('muestras')}{nGr.length ? <> · <b>{fmt(nGr.reduce((s, x) => s + x, 0) / nGr.length, 1)}</b> {tx('grupos por panelista en promedio (')}{Math.min(...nGr)}–{Math.max(...nGr)})</> : ''}</span>
        <span className="text-xs text-emerald-600">{tx('● en vivo')}</span>
        {est.sesiones.length > 1 && <select value={sesion} onChange={e => setSesion(e.target.value)} className="border-2 border-gray-200 rounded-lg px-2 py-1">
          <option value="">{tx('Todas las sesiones')}</option>{est.sesiones.map(s => <option key={s.Sesion} value={s.Sesion}>{tx('Sesión')} {s.Sesion}</option>)}</select>}
        <span className="ml-auto"><BotonShiny eid={eid} tecnica="sorting" setMsg={setMsg}/></span>
      </div>
      {res.hojas.length > 0 && res.hojas.length < 15 && <p className="text-sm bg-amber-50 text-amber-800 p-3 rounded-lg">{tx('Todavía hay pocos panelistas (')}{res.hojas.length}{tx('): el mapa se estabiliza a partir de 15–20.')}</p>}

      <section className="grid xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2">
          <h3 className="font-bold text-gray-800 mb-2">{tx('Mapa de las muestras')}</h3>
          {res.mapa
            ? <>
                <MapaCA ca={{ filas: res.mapa.filas, cols: palMapa, sup: [], pct: res.mapa.pct }} inv1={inv1} inv2={inv2} svgRef={svgRef} fotos={conFotos ? fotos : null}/>
                <div className="flex flex-wrap gap-4 items-center text-xs text-gray-600 mt-2">
                  <label className="flex items-center gap-1"><input type="checkbox" checked={inv1} onChange={e => setInv1(e.target.checked)}/> Invertir Dim 1</label>
                  <label className="flex items-center gap-1"><input type="checkbox" checked={inv2} onChange={e => setInv2(e.target.checked)}/> Invertir Dim 2</label>
                  {fotos && <label className="flex items-center gap-1"><input type="checkbox" checked={conFotos} onChange={e => setConFotos(e.target.checked)} data-con-fotos/> {tx('Mostrar las imágenes')}</label>}
                  {palabrasOrden.length > 0 && <label className="flex items-center gap-1">{tx('Palabras usadas al menos')}
                    <select value={minPal} onChange={e => setMinPal(Number(e.target.value))} className="border rounded px-1">{[1, 2, 3, 5, 10, 1000].map(x => <option key={x} value={x}>{x === 1000 ? tx('ocultar') : x + tx(' veces')}</option>)}</select></label>}
                  <button onClick={bajarSVG} className="underline text-purple-700">{tx('Descargar gráfico (SVG)')}</button>
                </div>
                <p className="text-xs text-gray-500 mt-2">{tx('Muestras cerca = muchos panelistas las pusieron en el mismo grupo. MDS clásico (como')} <code>cmdscale</code>{tx(') sobre la disimilitud')}
                  {tx('1 − proporción de panelistas que las agruparon juntas. Las palabras se ubican en el promedio de las muestras donde se usaron.')}</p>
              </>
            : <p className="text-gray-500 border-2 border-dashed rounded-xl p-8 text-center">{tx('Se necesitan al menos 3 muestras y respuestas de más de un panelista.')}</p>}
        </div>
        <div>
          <h3 className="font-bold text-gray-800 mb-2">{tx('Grupos de muestras')}</h3>
          <label className="text-sm text-gray-600 flex items-center gap-2 mb-2">{tx('Cantidad de grupos')}
            <input type="number" min="2" max={Math.max(2, n - 1)} value={kk} onChange={e => setK(Number(e.target.value))} className="border-2 rounded px-2 py-1 w-16"/></label>
          <ol className="space-y-2">{cl.map((g, i) => (
            <li key={i} className="border rounded-lg p-2 text-sm"><b className="text-violet-700">{tx('Grupo')} {i + 1}:</b> {g.join(', ')}
              {fotos && <div className="flex flex-wrap gap-1 mt-1">{g.map(v => (fotos[v] || fotos[v.replace(/ \(dup\)$/, '')]) && <img key={v} src={fotos[v] || fotos[v.replace(/ \(dup\)$/, '')]} alt={v} title={v} className="w-10 h-10 object-cover rounded border" />)}</div>}</li>))}</ol>
          <p className="text-xs text-gray-500 mt-2">{tx('Clasificación jerárquica (enlace promedio) sobre las co-ocurrencias: muestras que el panel tendió a juntar.')}</p>
          {dups.length > 0 && (
            <div className="mt-4"><h4 className="font-semibold text-gray-800 text-sm mb-1">{tx('Duplicados')}</h4>
              <ul className="text-sm">{dups.map(d => <li key={d.p}>{d.p}: <b>{d.n ? Math.round(100 * d.juntos / d.n) : 0}%</b> {tx('de los panelistas lo puso junto a su duplicado (')}{d.juntos}/{d.n})</li>)}</ul></div>)}
        </div>
      </section>

      <section>
        <h3 className="font-bold text-gray-800 mb-2">{tx('Co-ocurrencias: % de panelistas que puso cada par en el mismo grupo')}</h3>
        <div className="overflow-auto border rounded-lg max-h-[560px]">
          <table className="text-xs">
            <thead className="bg-gray-100 sticky top-0"><tr><th className="p-2 sticky left-0 bg-gray-100"></th>{ordenMapa.map(j => <th key={j} className="p-2 whitespace-nowrap">{P[j]}</th>)}</tr></thead>
            <tbody>{ordenMapa.map(i => (
              <tr key={i} className="border-t"><td className="p-2 font-semibold whitespace-nowrap sticky left-0 bg-white">{P[i]}</td>
                {ordenMapa.map(j => { const x = i === j ? null : prop(i, j); return (
                  <td key={j} className="p-2 text-center" style={{ background: x == null ? '#f1f5f9' : `rgba(124,58,237,${x * 0.85})`, color: x != null && x > 0.55 ? 'white' : undefined }}>{x == null ? '' : Math.round(100 * x)}</td>); })}
              </tr>))}</tbody>
          </table>
        </div>
        <p className="text-xs text-gray-500 mt-2">{tx('Ordenadas según la primera dimensión del mapa. 100 = todos los panelistas las juntaron.')}</p>
      </section>

      {palabrasOrden.length > 0 && (
        <section>
          <h3 className="font-bold text-gray-800 mb-2">{tx('Palabras más usadas')}</h3>
          <div className="overflow-auto border rounded-lg max-h-[480px]">
            <table className="text-xs">
              <thead className="bg-gray-100 sticky top-0"><tr><th className="p-2 text-left sticky left-0 bg-gray-100">{tx('Palabra')}</th><th className="p-2">{tx('Total')}</th>{P.map(p => <th key={p} className="p-2 whitespace-nowrap">{p}</th>)}</tr></thead>
              <tbody>{palabrasOrden.slice(0, 60).map(({ w, tot, por }) => (
                <tr key={w} className="border-t"><td className="p-2 font-semibold sticky left-0 bg-white">{w}</td><td className="p-2 text-center font-bold">{tot}</td>
                  {P.map(p => <td key={p} className="p-2 text-center" style={{ background: por[p] ? `rgba(219,39,119,${Math.min(1, por[p] / Math.max(1, res.hojas.length * 0.5)) * 0.7})` : undefined }}>{por[p] || ''}</td>)}</tr>))}</tbody>
            </table>
          </div>
          <p className="text-xs text-gray-500 mt-2">{tx('Cuántos panelistas usaron cada palabra para describir el grupo donde puso cada muestra.')}</p>
        </section>
      )}

      <section>
        <h3 className="font-bold text-gray-800 mb-2">{tx('Grupos de cada panelista')}</h3>
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">{res.hojas.map(h => {
          const gs = {}; Object.entries(h.grupos).forEach(([p, g]) => { (gs[g] = gs[g] || []).push(p); });
          return (
            <div key={h.id} className="border rounded-lg p-3 text-sm">
              <p className="font-bold text-gray-800 mb-1">{h.Valuador}{est.sesiones.length > 1 ? ` · ${h.Sesion}` : ''} <span className="font-normal text-gray-500">· {Object.keys(gs).length} {tx('grupos')}</span></p>
              {Object.keys(gs).sort((a, b) => a - b).map(g => (
                <p key={g} className="text-xs mb-0.5"><span className="text-violet-700 font-semibold">{gs[g].sort(ordenNatural).join(', ')}</span>
                  {(h.pal[gs[g][0]] || []).length > 0 && <span className="text-gray-500"> — {h.pal[gs[g][0]].join(', ')}</span>}</p>))}
            </div>); })}</div>
      </section>
    </div>
  );
}

export function ResultadosSorting({ eid, est, priv }) {
  const [resp, setResp] = useState(null);
  const [msg, setMsg] = useState(null);
  const cargar = async () => { setMsg(null); try { setResp(await datos.respuestasEstudio(eid)); } catch (e) { setMsg({ t: 'error', m: textoError(e) }); } };
  useEffect(() => { cargar(); }, [eid]);
  if (!resp) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando…')}</p></div>;
  const d = datosSorting(est, priv, resp);
  const base = est.nombre.replace(/[^\w\-]+/g, '_');
  const ids = d.hojas.map(h => est.sesiones.length > 1 ? h.id : h.Valuador);
  // matriz para R: una fila por muestra, una columna por panelista con el número de grupo
  const colsM = ['Producto', ...ids];
  const matriz = d.productos.map(p => Object.fromEntries([['Producto', p], ...d.hojas.map((h, i) => [ids[i], h.grupos[p] == null ? '' : 'G' + h.grupos[p]])]));
  // matriz FAST: en cada celda, las palabras del grupo (o G1, G2… si no hay)
  const fast = d.productos.map(p => Object.fromEntries([['Producto', p], ...d.hojas.map((h, i) => [ids[i], h.grupos[p] == null ? '' : ((h.pal[p] || []).join(' ') || 'G' + h.grupos[p])])]));
  const co = coocurrencias(d.productos, d.hojas);
  const coo = d.productos.map((p, i) => Object.fromEntries([['Producto', p], ...d.productos.map((q, j) => [q, co.C[i][j]])]));
  const colsL = ['Estudio', 'Sesion', 'Valuador', 'Orden', 'NombreProducto', 'Rep', 'CodigoProducto', 'Grupo', 'Palabras', 'timestamp'];
  const hayPal = d.largo.some(r => r.Palabras);
  const codigoR = `library(FactoMineR)
d <- read.csv("${base}_sorting_matriz.csv", row.names = 1, check.names = FALSE, colClasses = "character")
d[] <- lapply(d, factor)
acm <- MCA(d)                                  # mapa de las muestras (Cadoret, Lê y Pagès)
plot(acm, invisible = c("var", "quali.sup"))   # solo las muestras
HCPC(acm, nb.clust = -1)                       # clasificación de las muestras
co <- as.matrix(read.csv("${base}_coocurrencias.csv", row.names = 1, check.names = FALSE))
mds <- cmdscale(1 - co / ${d.hojas.length})${' '.repeat(Math.max(1, 21 - String(d.hojas.length).length))}# mapa por MDS clásico${hayPal ? `
library(SensoMineR)
f <- read.csv("${base}_sorting_fast.csv", row.names = 1, check.names = FALSE, colClasses = "character")
res <- fast(f, sep.words = " ")                # FAST: MCA + análisis de las palabras` : ''}`;
  const boton = (txt, f, filas, cols, principal) => (
    <button onClick={() => descargar(f, aCSV(filas, cols, ',', false))} disabled={!filas.length}
      className={btn + (principal ? ' bg-emerald-600 hover:bg-emerald-700 text-white' : ' bg-emerald-100 hover:bg-emerald-200 text-emerald-800')}>{txt}</button>);
  return (
    <div>
      <Mensaje msg={msg}/>
      <p className="text-gray-700 mb-4"><b>{d.hojas.length}</b> {tx('sesiones de panelista enviadas de')} <b>{est.panelistas.length * est.sesiones.length}</b>.</p>
      <div className="flex flex-wrap gap-3 mb-3">
        {boton(tx('Matriz de grupos (R)'), `${base}_sorting_matriz.csv`, matriz, colsM, true)}
        {hayPal && boton(tx('Matriz con palabras (FAST)'), `${base}_sorting_fast.csv`, fast, colsM, false)}
        {boton('Co-ocurrencias', `${base}_coocurrencias.csv`, coo, ['Producto', ...d.productos], false)}
        {boton(tx('Formato largo (R)'), `${base}_sorting_largo.csv`, d.largo, colsL, true)}
        <button onClick={() => descargar(`${base}_sorting_largo_excel.csv`, aCSV(d.largo, colsL, ';', true))} disabled={!d.largo.length}
          className={btn + ' bg-emerald-100 hover:bg-emerald-200 text-emerald-800'}>{tx('Formato largo (Excel)')}</button>
        <button onClick={cargar} className={btn + ' bg-gray-100 hover:bg-gray-200'}>{tx('Actualizar')}</button>
        <BotonShiny eid={eid} tecnica="sorting" setMsg={setMsg}/>
      </div>
      <p className="text-xs text-gray-500 mb-4">
        <b>{tx('Matriz de grupos:')}</b> {tx('una fila por muestra y una columna por panelista con su grupo (G1, G2…), el formato de')} <code>FactoMineR::MCA</code> {tx('y')} <code>SensoMineR::fast</code>.
        {hayPal && <> <b>{tx('Matriz con palabras:')}</b> {tx('igual, pero en cada celda las palabras con que el panelista describió el grupo.')}</>}
        {' '}<b>{tx('Co-ocurrencias:')}</b> {tx('cuántos panelistas pusieron cada par de muestras en el mismo grupo.')} <b>{tx('Formato largo:')}</b> {tx('una fila por panelista × muestra.')}
      </p>
      {d.hojas.length > 0 && (
        <>
          <p className="text-sm font-semibold text-gray-700 mb-1">{tx('Código R')}</p>
          <pre className="bg-gray-900 text-gray-100 text-xs rounded-lg p-3 overflow-auto mb-4">{codigoR}</pre>
          <div className="overflow-auto max-h-[50vh] border rounded-lg">
            <table className="text-xs">
              <thead className="bg-gray-100 sticky top-0"><tr>{colsM.map(c => <th key={c} className="p-2 text-left whitespace-nowrap">{c}</th>)}</tr></thead>
              <tbody>{matriz.map((f, i) => <tr key={i} className="border-t">{colsM.map(c => <td key={c} className="p-2 whitespace-nowrap">{f[c]}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
