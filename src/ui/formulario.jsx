// Cuestionarios (técnica "formulario"), al estilo de los formularios de Google.
import React, { useState, useEffect, useRef } from 'react';
import * as datos from 'datos';
import { TIPOS_PREGUNTA, nuevaPregunta, cambiarTipo, duplicarPregunta, esPregunta, paginasFormulario, OTRA, respondida } from '../tecnicas.js';
import { tx, txSiHay, loc } from '../i18n.js';
import { LS, Mensaje, btn, inp, textoError } from './comun.jsx';
import { ConsentimientoRechazado, ContenidoConsentimiento, EditorConsentimiento, errorConsentimiento, limpiarConsentimiento, versionConsentimiento } from './consentimiento.jsx';
import { DescargarTabla } from './estudio.jsx';
import { nombreArchivo } from './respaldo.jsx';

// =====================================================================
// Cuestionario (técnica "formulario"): al estilo de los formularios de Google.
// Preguntas en est.formulario.preguntas; cada envío es una respuesta R…_F_1 (ver datos.guardarFormulario).
// =====================================================================
export const idRespondente = () => 'R' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
// borrador (lo que se ve en pantalla) → valores que se guardan
export function valoresFormulario(preguntas, B) {
  const v = {};
  preguntas.filter(esPregunta).forEach(q => {
    const x = B[q.id], otra = String(B[q.id + OTRA] || '').replace(/\s+/g, ' ').trim().slice(0, 300);
    if (q.tipo === 'casillas') { if (Array.isArray(x) && x.length) v[q.id] = x.map(o => (o === OTRA ? otra || tx('Otra') : o)); }
    else if (q.tipo === 'cuadricula') { if (x) q.filas.forEach((_, i) => { if (x[i] != null && x[i] !== '') v[`${q.id}__${i}`] = x[i]; }); }
    else if (q.tipo === 'multiple' && x === OTRA) v[q.id] = otra || tx('Otra');
    else if (x != null && String(x).trim() !== '') v[q.id] = ['escala', 'numero'].includes(q.tipo) ? Number(x) : String(x).trim().slice(0, q.tipo === 'parrafo' ? 5000 : 500);
  });
  return v;
}

// una pregunta, para responder (o para la vista previa)
export function PreguntaFormulario({ q, v, otra, set, setOtra, mal }) {
  const fila = (sel, cuadrado, txt, onClick, extra = null) => (
    <label className="flex items-center gap-3 py-1.5 cursor-pointer">
      <input type={cuadrado ? 'checkbox' : 'radio'} checked={sel} onChange={onClick} onClick={!cuadrado && sel && !q.obligatoria ? () => set(undefined) : undefined}
        className="w-5 h-5 accent-purple-600 shrink-0" name={q.id} />
      <span className="text-gray-800">{txt}</span>{extra}
    </label>);
  const campoOtra = activo => <input value={otra || ''} maxLength={300} onChange={e => setOtra(e.target.value, activo ? undefined : q.tipo === 'casillas' ? [...(v || []), OTRA] : OTRA)}
    className="flex-1 border-b-2 border-gray-200 focus:border-purple-500 outline-none px-1 py-0.5 min-w-0" aria-label={tx('Otra')} />;
  const lista = Array.isArray(v) ? v : [];
  let cuerpo;
  if (q.tipo === 'corta') cuerpo = <input value={v || ''} maxLength={500} onChange={e => set(e.target.value)} placeholder={tx('Tu respuesta')} className="w-full sm:w-2/3 border-b-2 border-gray-200 focus:border-purple-500 outline-none py-1.5" />;
  else if (q.tipo === 'parrafo') cuerpo = <textarea value={v || ''} maxLength={5000} onChange={e => set(e.target.value)} placeholder={tx('Tu respuesta')} rows={3} className="w-full border-b-2 border-gray-200 focus:border-purple-500 outline-none py-1.5 resize-y" />;
  else if (q.tipo === 'numero') cuerpo = <input type="number" inputMode="decimal" step="any" value={v ?? ''} onChange={e => set(e.target.value)} placeholder={tx('Tu respuesta')} className="w-48 border-b-2 border-gray-200 focus:border-purple-500 outline-none py-1.5" />;
  else if (q.tipo === 'fecha') cuerpo = <input type="date" value={v || ''} onChange={e => set(e.target.value)} className="border-b-2 border-gray-200 focus:border-purple-500 outline-none py-1.5" />;
  else if (q.tipo === 'desplegable') cuerpo = (
    <select value={v || ''} onChange={e => set(e.target.value || undefined)} className="border-2 border-gray-200 focus:border-purple-500 rounded-lg px-3 py-2 bg-white max-w-full">
      <option value="">{tx('Elegir')}</option>{q.opciones.map(o => <option key={o} value={o}>{o}</option>)}</select>);
  else if (q.tipo === 'multiple') cuerpo = <div>{q.opciones.map(o => <React.Fragment key={o}>{fila(v === o, false, o, () => set(o))}</React.Fragment>)}
    {q.otra && fila(v === OTRA, false, tx('Otra:'), () => set(OTRA), campoOtra(v === OTRA))}
    {!q.obligatoria && v != null && v !== '' && <button type="button" onClick={() => set(undefined)} className="text-xs text-gray-500 hover:underline mt-1">{tx('Borrar selección')}</button>}</div>;
  else if (q.tipo === 'casillas') {
    const alternar = o => set(lista.includes(o) ? lista.filter(x => x !== o) : [...lista, o]);
    cuerpo = <div>{q.opciones.map(o => <React.Fragment key={o}>{fila(lista.includes(o), true, o, () => alternar(o))}</React.Fragment>)}
      {q.otra && fila(lista.includes(OTRA), true, tx('Otra:'), () => alternar(OTRA), campoOtra(lista.includes(OTRA)))}</div>;
  } else if (q.tipo === 'escala') {
    const nums = []; for (let i = Number(q.min); i <= Number(q.max); i++) nums.push(i);
    cuerpo = (
      <div className="flex items-end gap-2 overflow-x-auto pb-1">
        {q.etqMin && <span className="text-sm text-gray-600 pb-2 shrink-0 max-w-[7rem] text-right">{q.etqMin}</span>}
        {nums.map(n => (
          <button key={n} type="button" onClick={() => set(Number(v) === n && v !== undefined && !q.obligatoria ? undefined : n)} aria-pressed={Number(v) === n && v != null}
            className={`shrink-0 w-10 h-10 sm:w-11 sm:h-11 rounded-full border-2 font-bold ${v != null && Number(v) === n ? 'bg-purple-600 border-purple-600 text-white' : 'border-gray-300 text-gray-700 hover:border-purple-400'}`}>{n}</button>))}
        {q.etqMax && <span className="text-sm text-gray-600 pb-2 shrink-0 max-w-[7rem]">{q.etqMax}</span>}
      </div>);
  } else if (q.tipo === 'cuadricula') {
    const m = v || {};
    cuerpo = (
      <div className="overflow-x-auto"><table className="text-sm">
        <thead><tr><th />{q.columnas.map(c => <th key={c} className="px-2 pb-1 font-normal text-gray-600 text-center">{c}</th>)}</tr></thead>
        <tbody>{q.filas.map((f, i) => (
          <tr key={i} className={`${i % 2 ? '' : 'bg-gray-50'} ${mal && (m[i] == null || m[i] === '') ? 'bg-red-50' : ''}`}>
            <td className="px-2 py-2 text-gray-800 pr-4">{f}</td>
            {q.columnas.map(c => <td key={c} className="text-center px-2"><input type="radio" name={`${q.id}_${i}`} checked={m[i] === c} onChange={() => set({ ...m, [i]: c })} className="w-5 h-5 accent-purple-600" aria-label={`${f}: ${c}`} /></td>)}
          </tr>))}</tbody>
      </table></div>);
  }
  return (
    <div id={'fq-' + q.id} data-pregunta={q.titulo} className={`bg-white rounded-xl border p-5 ${mal ? 'border-red-400 ring-1 ring-red-300' : 'border-gray-200'}`}>
      <p className="text-gray-900 font-medium mb-1 whitespace-pre-line">{q.titulo}{q.obligatoria && <span className="text-red-600"> *</span>}</p>
      {q.ayuda && <p className="text-sm text-gray-500 mb-2 whitespace-pre-line">{q.ayuda}</p>}
      <div className="mt-2">{cuerpo}</div>
      {mal && <p className="text-sm text-red-600 mt-2">{tx('⚠ Esta pregunta es obligatoria')}</p>}
    </div>);
}

// el cuestionario para responder, con páginas (secciones). Lo usan los que responden y la vista previa del editor.
export function FormularioVista({ nombre, descripcion, preguntas, borrador, setBorrador, alEnviar, prueba = false, pie = null }) {
  const pags = paginasFormulario(preguntas);
  const [pag, setPag] = useState(0);
  const [mal, setMal] = useState([]);
  const B = borrador;
  const p = pags[Math.min(pag, pags.length - 1)];
  const set = (id, x) => { const n = { ...B }; if (x === undefined) delete n[id]; else n[id] = x; setBorrador(n); setMal(m => m.filter(y => y !== id)); };
  const falta = q => q.obligatoria && (!respondida(q, B[q.id]) || ((B[q.id] === OTRA || (Array.isArray(B[q.id]) && B[q.id].includes(OTRA))) && !String(B[q.id + OTRA] || '').trim()));
  const validar = () => {
    const f = p.preguntas.filter(falta).map(q => q.id);
    setMal(f);
    if (f.length) { const el = document.getElementById('fq-' + f[0]); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    return !f.length;
  };
  const ir = i => { setPag(i); setMal([]); window.scrollTo(0, 0); };
  const ultima = pag >= pags.length - 1;
  const hayObligatorias = preguntas.some(q => q.obligatoria);
  return (
    <div className="space-y-3" data-formulario>
      <div className="bg-white rounded-xl border border-gray-200 border-t-8 border-t-purple-600 p-5">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">{nombre}</h1>
        {descripcion && <p className="text-gray-700 mt-2 whitespace-pre-line">{descripcion}</p>}
        {hayObligatorias && <p className="text-sm text-red-600 mt-3">{tx('* Indica que la pregunta es obligatoria')}</p>}
      </div>
      {p.seccion && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <p className="bg-purple-600 text-white text-sm font-semibold px-5 py-1.5">{tx('Sección {0} de {1}', pag + 1, pags.length)}</p>
          <div className="p-5"><p className="text-xl font-bold text-gray-900">{p.seccion.titulo || tx('Sin título')}</p>
            {p.seccion.ayuda && <p className="text-gray-600 mt-1 whitespace-pre-line">{p.seccion.ayuda}</p>}</div>
        </div>)}
      {p.preguntas.map(q => <PreguntaFormulario key={q.id} q={q} v={B[q.id]} otra={B[q.id + OTRA]} mal={mal.includes(q.id)}
        set={x => set(q.id, x)} setOtra={(t, nv) => { const n = { ...B, [q.id + OTRA]: t }; if (nv !== undefined) n[q.id] = nv; setBorrador(n); setMal(m => m.filter(y => y !== q.id)); }} />)}
      {mal.length > 0 && <p className="text-sm text-red-600">{tx('Faltan responder preguntas obligatorias.')}</p>}
      <div className="flex items-center gap-3 pt-1">
        {pag > 0 && <button type="button" onClick={() => ir(pag - 1)} className="px-5 py-2 rounded-lg font-semibold border-2 border-purple-200 text-purple-700 hover:bg-purple-50">{tx('Atrás')}</button>}
        {!ultima
          ? <button type="button" onClick={() => validar() && ir(pag + 1)} className="px-5 py-2 rounded-lg font-semibold bg-purple-600 hover:bg-purple-700 text-white">{tx('Siguiente')}</button>
          : <button type="button" onClick={() => validar() && alEnviar(valoresFormulario(preguntas, B))} className="px-6 py-2 rounded-lg font-semibold bg-purple-600 hover:bg-purple-700 text-white" data-enviar-formulario>{prueba ? tx('Enviar (prueba)') : tx('Enviar')}</button>}
        {pags.length > 1 && <div className="flex-1 flex items-center gap-2 justify-end"><div className="w-24 sm:w-40 h-2 rounded-full bg-gray-200 overflow-hidden"><div className="h-full bg-purple-600" style={{ width: `${((pag + 1) / pags.length) * 100}%` }} /></div>
          <span className="text-xs text-gray-500">{tx('Página {0} de {1}', pag + 1, pags.length)}</span></div>}
      </div>
      {pie}
    </div>);
}

// pantalla de quien responde (link o QR del cuestionario)
export function ResponderFormulario({ estudio, eid, volver }) {
  const F = estudio.formulario || { preguntas: [] };
  const clave = `pf_form_${eid}_${estudio.reinicio || 0}`;
  const [borrador, setB] = useState(() => LS.get(clave + '_b', {}));
  const setBorrador = b => { setB(b); LS.set(clave + '_b', b); };
  const [enviado, setEnviado] = useState(false);
  const [vuelta, setVuelta] = useState(0);
  const [error, setError] = useState('');
  const yaRespondio = LS.get(clave, 0) > 0;
  const [rid, setRid] = useState(null);              // quien aceptó el consentimiento (mismo número que su respuesta)
  const [rechazo, setRechazo] = useState(false);
  const enviar = valores => {
    setError('');
    datos.guardarFormulario(eid, { Valuador: rid || idRespondente(), valores })
      .catch(e => setError(e && e.code === 'permission-denied' ? tx('El cuestionario está cerrado: tu respuesta no se pudo guardar.') : tx('No se pudo guardar la respuesta. Revisá la conexión.')));
    LS.set(clave, LS.get(clave, 0) + 1); setBorrador({}); setEnviado(true); window.scrollTo(0, 0);
  };
  const marco = c => <div className="min-h-[calc(100vh-2.5rem)] bg-[#f0ebf8] py-6 px-3"><div className="max-w-2xl mx-auto">{c}
    {volver && <p className="text-center mt-4"><button onClick={volver} className="text-sm text-purple-700 hover:underline">{tx('← Otros estudios')}</button></p>}</div></div>;
  if (enviado || (yaRespondio && !F.otraRespuesta)) return marco(
    <div className="bg-white rounded-xl border border-gray-200 border-t-8 border-t-purple-600 p-6" data-formulario-enviado>
      <h1 className="text-2xl font-bold text-gray-900">{estudio.nombre}</h1>
      {error ? <p className="text-red-600 mt-3">{error}</p>
        : <p className="text-gray-700 mt-3 whitespace-pre-line">{enviado ? (F.confirmacion || tx('Se registró tu respuesta. ¡Gracias!')) : tx('Ya respondiste este cuestionario desde este dispositivo. ¡Gracias!')}</p>}
      {F.otraRespuesta && <button onClick={() => { setEnviado(false); setRid(null); setVuelta(v => v + 1); }} className="mt-4 text-purple-700 font-semibold hover:underline" data-otra-respuesta>{tx('Enviar otra respuesta')}</button>}
    </div>);
  if (estudio.consentimiento && !rid) return marco(<div className="bg-white rounded-xl border border-gray-200 border-t-8 border-t-purple-600 p-6">
    {rechazo ? <ConsentimientoRechazado releer={() => setRechazo(false)} />
      : <ContenidoConsentimiento estudio={estudio} rechazar={() => setRechazo(true)}
        aceptar={() => { const id = idRespondente(); setRid(id); datos.registrarConsentimiento(eid, id, versionConsentimiento(estudio.consentimiento)).catch(() => {}); window.scrollTo(0, 0); }} />}
  </div>);
  return marco(<FormularioVista key={vuelta} nombre={estudio.nombre} descripcion={estudio.descripcion} preguntas={F.preguntas} borrador={borrador} setBorrador={setBorrador} alEnviar={enviar} />);
}

// ---- editor de una pregunta
export function ListaEditable({ items, cambiar, marca, nombre = tx('Opción'), minimo = 1 }) {
  const refs = useRef([]);
  const [foco, setFoco] = useState(null);
  useEffect(() => { if (foco != null && refs.current[foco]) { refs.current[foco].focus(); refs.current[foco].select(); setFoco(null); } }, [foco, items.length]);
  const poner = (i, t) => {
    const partes = t.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
    if (partes.length > 1) { const n = [...items]; n.splice(i, 1, ...partes); return cambiar(n.slice(0, 60)); }
    cambiar(items.map((x, j) => (j === i ? t : x)));
  };
  return (
    <div className="space-y-1">
      {items.map((o, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="w-5 text-center text-gray-400 shrink-0">{marca === 'n' ? `${i + 1}.` : marca}</span>
          <input value={o} maxLength={200} onChange={e => poner(i, e.target.value)} onPaste={e => { const t = e.clipboardData.getData('text'); if (/\n/.test(t.trim())) { e.preventDefault(); poner(i, t); } }}
            ref={el => { refs.current[i] = el; }}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (items.length >= 60) return; const n = [...items]; n.splice(i + 1, 0, ''); cambiar(n); setFoco(i + 1); } }}
            className="flex-1 min-w-0 border-b border-transparent hover:border-gray-200 focus:border-purple-500 outline-none py-1" aria-label={`${nombre} ${i + 1}`} />
          {items.length > minimo && <button type="button" onClick={() => cambiar(items.filter((_, j) => j !== i))} className="text-gray-400 hover:text-red-600 px-1" title={tx('Quitar')}>✕</button>}
        </div>))}
      <div className="flex items-center gap-2"><span className="w-5 text-center text-gray-300">{marca === 'n' ? `${items.length + 1}.` : marca}</span>
        <button type="button" onClick={() => { cambiar([...items, `${nombre} ${items.length + 1}`]); setFoco(items.length); }} className="text-sm text-gray-500 hover:text-purple-700 py-1" data-agregar-opcion>{tx('Agregar')} {nombre.toLowerCase()}</button></div>
    </div>);
}

export function EditorPregunta({ q, set, quitar, mover, duplicar, agregarDebajo, i, n }) {
  const esSec = q.tipo === 'seccion';
  const marca = q.tipo === 'casillas' ? '☐' : q.tipo === 'desplegable' ? 'n' : '○';
  return (
    <div className={`bg-white rounded-xl border-2 ${esSec ? 'border-purple-300' : 'border-gray-200'} focus-within:border-purple-500 p-4`} data-editor-pregunta={i}>
      {esSec && <p className="text-xs font-bold text-purple-700 uppercase tracking-wide mb-1">{tx('Sección nueva · empieza otra página')}</p>}
      <div className="flex flex-col sm:flex-row gap-2">
        <textarea value={q.titulo} rows={1} maxLength={500} onChange={e => set({ ...q, titulo: e.target.value })} placeholder={esSec ? tx('Título de la sección') : tx('Pregunta')}
          className="flex-1 bg-gray-50 border-b-2 border-gray-300 focus:border-purple-500 outline-none px-3 py-2 text-base font-medium resize-y" aria-label={tx('Pregunta')} />
        <select value={q.tipo} onChange={e => set(cambiarTipo(q, e.target.value))} className="border-2 border-gray-200 rounded-lg px-2 py-2 bg-white text-sm sm:w-60" aria-label={tx('Tipo de pregunta')}>
          {TIPOS_PREGUNTA.map(([k, t]) => <option key={k} value={k}>{txSiHay(t)}</option>)}</select>
      </div>
      <input value={q.ayuda || ''} maxLength={1000} onChange={e => set({ ...q, ayuda: e.target.value })} placeholder={tx('Descripción (opcional)')}
        className="w-full mt-2 text-sm border-b border-gray-200 focus:border-purple-500 outline-none py-1" aria-label={tx('Descripción')} />
      <div className="mt-3">
        {['multiple', 'casillas', 'desplegable'].includes(q.tipo) && <>
          <ListaEditable items={q.opciones} cambiar={o => set({ ...q, opciones: o })} marca={marca} />
          {q.tipo !== 'desplegable' && (q.otra
            ? <div className="flex items-center gap-2 mt-1"><span className="w-5 text-center text-gray-400">{marca}</span><span className="flex-1 text-gray-500 border-b border-dotted py-1">{tx('Otra…')}</span>
                <button type="button" onClick={() => set({ ...q, otra: false })} className="text-gray-400 hover:text-red-600 px-1" title={tx('Quitar')}>✕</button></div>
            : <button type="button" onClick={() => set({ ...q, otra: true })} className="text-sm text-purple-700 hover:underline ml-7">{tx('o agregar “Otra”')}</button>)}
        </>}
        {q.tipo === 'escala' && (
          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2">
              <select value={q.min} onChange={e => set({ ...q, min: Number(e.target.value) })} className="border rounded px-2 py-1 bg-white" aria-label={tx('Desde')}>{[0, 1].map(x => <option key={x}>{x}</option>)}</select>
              <span>a</span>
              <select value={q.max} onChange={e => set({ ...q, max: Number(e.target.value) })} className="border rounded px-2 py-1 bg-white" aria-label={tx('Hasta')}>{[2, 3, 4, 5, 6, 7, 8, 9, 10].map(x => <option key={x}>{x}</option>)}</select>
            </div>
            <div className="flex items-center gap-2"><span className="w-6 text-gray-500">{q.min}</span><input value={q.etqMin} maxLength={60} onChange={e => set({ ...q, etqMin: e.target.value })} placeholder={tx('Etiqueta (opcional)')} className="flex-1 border-b focus:border-purple-500 outline-none py-1" /></div>
            <div className="flex items-center gap-2"><span className="w-6 text-gray-500">{q.max}</span><input value={q.etqMax} maxLength={60} onChange={e => set({ ...q, etqMax: e.target.value })} placeholder={tx('Etiqueta (opcional)')} className="flex-1 border-b focus:border-purple-500 outline-none py-1" /></div>
          </div>)}
        {q.tipo === 'cuadricula' && (
          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <div><p className="font-semibold text-gray-700 mb-1">{tx('Filas')}</p><ListaEditable items={q.filas} cambiar={f => set({ ...q, filas: f })} marca="n" nombre={tx('Fila')} /></div>
            <div><p className="font-semibold text-gray-700 mb-1">{tx('Columnas')}</p><ListaEditable items={q.columnas} cambiar={c => set({ ...q, columnas: c })} marca="○" nombre={tx('Columna')} /></div>
          </div>)}
        {['corta', 'parrafo', 'numero', 'fecha'].includes(q.tipo) && <p className="text-sm text-gray-400 border-b border-dotted w-2/3 py-1">{{ corta: tx('Texto de respuesta corta'), parrafo: tx('Texto de respuesta larga'), numero: tx('Un número'), fecha: tx('Día, mes y año') }[q.tipo]}</p>}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-1 mt-3 pt-3 border-t text-gray-500">
        <button type="button" onClick={() => mover(-1)} disabled={i === 0} className="px-2 py-1 rounded hover:bg-gray-100 disabled:opacity-30" title={tx('Subir')}>↑</button>
        <button type="button" onClick={() => mover(1)} disabled={i === n - 1} className="px-2 py-1 rounded hover:bg-gray-100 disabled:opacity-30" title={tx('Bajar')}>↓</button>
        <button type="button" onClick={duplicar} className="px-2 py-1 rounded hover:bg-gray-100" title={tx('Duplicar')}>⧉</button>
        <button type="button" onClick={quitar} className="px-2 py-1 rounded hover:bg-gray-100 hover:text-red-600" title={tx('Eliminar')} data-eliminar-pregunta>🗑</button>
        <button type="button" onClick={agregarDebajo} className="px-2 py-1 rounded hover:bg-gray-100 text-sm" title={tx('Agregar una pregunta debajo')}>{tx('＋ debajo')}</button>
        {!esSec && <label className="flex items-center gap-2 ml-3 pl-3 border-l text-sm text-gray-700 cursor-pointer">{tx('Obligatoria')}
          <input type="checkbox" checked={!!q.obligatoria} onChange={e => set({ ...q, obligatoria: e.target.checked })} className="w-4 h-4 accent-purple-600" data-obligatoria /></label>}
      </div>
    </div>);
}

// limpia y controla las preguntas antes de guardar; devuelve { preguntas } o { error }
export function prepararPreguntas(lista) {
  const limpio = t => String(t || '').replace(/[ \t]+/g, ' ').trim();
  const out = [];
  for (const [i, q0] of lista.entries()) {
    const q = { ...q0, titulo: limpio(q0.titulo).slice(0, 500), ayuda: limpio(q0.ayuda).slice(0, 1000) };
    const cual = tx('la {0} {1}{2}', q.tipo === 'seccion' ? tx('sección') : tx('pregunta'), i + 1, q.titulo ? ` (“${q.titulo.slice(0, 40)}”)` : '');
    if (!q.titulo && q.tipo !== 'seccion') return { error: tx('Falta el texto de {0}.', cual) };
    for (const k of ['opciones', 'filas', 'columnas']) if (q[k]) {
      q[k] = q[k].map(x => limpio(x).slice(0, 200)).filter(Boolean);
      if (!q[k].length) return { error: tx('Falta al menos una {0} en {1}.', k === 'opciones' ? tx('opción') : k === 'filas' ? tx('fila') : tx('columna'), cual) };
      if (new Set(q[k]).size !== q[k].length) return { error: tx('Hay {0} repetidas en {1}.', k === 'filas' ? 'filas' : k === 'columnas' ? 'columnas' : 'opciones', cual) };
      if (k === 'opciones' && q.otra && q[k].includes('Otra')) return { error: tx('En {0} hay una opción “Otra” y además la casilla “Otra…”: dejá una sola.', cual) };
    }
    if (q.tipo === 'escala' && !(q.min < q.max)) return { error: tx('La escala de {0} está al revés.', cual) };
    out.push(q);
  }
  if (!out.some(esPregunta)) return { error: tx('Agregá al menos una pregunta.') };
  if (out.length > 150) return { error: tx('Como máximo 150 preguntas y secciones.') };
  if (out.filter(q => q.tipo === 'cuadricula').reduce((a, q) => a + q.filas.length, 0) + out.length > 290) return { error: tx('Demasiadas preguntas y filas de cuadrícula (máximo 290 en total).') };
  return { preguntas: out };
}

export function FormFormulario({ creado, cancelar, editar = null, base = null, cambiarTecnica = null, selectorTecnica = null, embebido = false }) {
  const desde = editar || base;
  const [ini, setIni] = useState(() => {
    const e = desde && desde.est, f = (e && e.formulario) || {};
    return { nombre: base ? base.nombre : e ? e.nombre : '', descripcion: e ? e.descripcion || '' : '',
      preguntas: f.preguntas && f.preguntas.length ? JSON.parse(JSON.stringify(f.preguntas)) : [{ ...nuevaPregunta('multiple'), titulo: '' }],
      confirmacion: f.confirmacion || '', otraRespuesta: !!f.otraRespuesta, cons: (e && e.consentimiento) || null };
  });
  const [nombre, setNombre] = useState(ini.nombre);
  const [descripcion, setDescripcion] = useState(ini.descripcion);
  const [preguntas, setPreguntas] = useState(ini.preguntas);
  const [confirmacion, setConfirmacion] = useState(ini.confirmacion);
  const [otraRespuesta, setOtraRespuesta] = useState(ini.otraRespuesta);
  const [consentimiento, setConsentimiento] = useState(ini.cons);
  const [previa, setPrevia] = useState(false);
  const [borrador, setBorrador] = useState({});
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [nResp, setNResp] = useState(0);
  useEffect(() => { if (editar) datos.contarRespuestas(editar.eid).then(setNResp).catch(() => {}); }, []);
  const cambiado = JSON.stringify([nombre, descripcion, preguntas, confirmacion, otraRespuesta, consentimiento]) !== JSON.stringify([ini.nombre, ini.descripcion, ini.preguntas, ini.confirmacion, ini.otraRespuesta, ini.cons]);
  const poner = (i, q) => setPreguntas(p => p.map((x, j) => (j === i ? q : x)));
  const insertar = (i, q) => setPreguntas(p => { const n = [...p]; n.splice(i, 0, q); return n; });
  const mover = (i, d) => setPreguntas(p => { const n = [...p]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n; });
  const guardar = async () => {
    setMsg(null);
    if (!nombre.trim()) return setMsg({ t: 'error', m: tx('Poné un título al cuestionario.') });
    const r = prepararPreguntas(preguntas);
    if (r.error) return setMsg({ t: 'error', m: r.error });
    if (errorConsentimiento(consentimiento)) return setMsg({ t: 'error', m: errorConsentimiento(consentimiento) });
    const formulario = { preguntas: r.preguntas, confirmacion: confirmacion.trim().slice(0, 1000), otraRespuesta };
    setOcupado(true);
    try {
      if (editar) {
        await datos.actualizarEstudio(editar.eid, { nombre: nombre.trim(), descripcion: descripcion.trim().slice(0, 2000), formulario, consentimiento: limpiarConsentimiento(consentimiento) });
        if (embebido) { setPreguntas(r.preguntas); setIni({ nombre, descripcion, preguntas: r.preguntas, confirmacion, otraRespuesta, cons: consentimiento }); setMsg({ t: 'ok', m: tx('Cambios guardados. Quien abra el link ya ve la versión nueva.') }); }
        creado(editar.eid);
      } else {
        creado(await datos.crearEstudio({
          nombre: nombre.trim(), descripcion: descripcion.trim().slice(0, 2000), tecnica: 'formulario', formulario, consentimiento: limpiarConsentimiento(consentimiento),
          atributos: [], estructura: null, escala: 3, ordenAzar: false, sugerencias: [], napping: null, sorting: null, cata: null, concurso: null, triangular: null, cuestionario: null, ordenFijo: false, codigoAcceso: '',
          sesiones: [{ Sesion: 'F', NMuestras: 1, Vinos: [] }], panelistas: [], diseno: [], parametros: {},
        }));
      }
    } catch (e) { setMsg({ t: 'error', m: textoError(e) }); }
    finally { setOcupado(false); }
  };
  const nPreg = preguntas.filter(esPregunta).length;
  return (
    <div className="max-w-3xl mx-auto" data-form-formulario>
      {!embebido && <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-gray-800">{editar ? tx('Editar cuestionario: {0}', editar.est.nombre) : base ? tx('Duplicar cuestionario: {0}', base.est.nombre) : tx('Nuevo cuestionario')}</h2>
        <button onClick={cancelar} className="text-sm text-gray-500 hover:underline">{tx('Cancelar')}</button>
      </div>}
      {!embebido && <div className="rounded-xl border-2 border-purple-200 bg-purple-50 p-3 flex items-center justify-between gap-2 mb-4" data-tecnica-elegida="formulario">
        <span className="text-sm text-gray-600">{tx('Técnica:')} <b className="text-gray-800">{tx('Cuestionario')}</b> {tx('(como los formularios de Google)')}</span>
        {cambiarTecnica ? <button type="button" onClick={cambiarTecnica} className="text-sm text-purple-700 hover:underline shrink-0">{tx('Cambiar')}</button> : selectorTecnica}
      </div>}
      {editar && nResp > 0 && <p className="mb-3 rounded-lg bg-sky-50 text-sky-900 text-sm p-3">{tx('Ya tiene')} <b>{nResp}</b> {tx('respuesta')}{nResp === 1 ? '' : 's'}{tx('. Podés cambiar las preguntas igual, sin borrarlas.')}
        {' '}{tx('Si eliminás una pregunta, sus respuestas dejan de aparecer en el resumen y en las descargas; si cambiás el texto de una opción, las respuestas viejas quedan con el texto anterior.')}</p>}
      <div className="flex items-center gap-2 mb-3">
        <div className="inline-flex rounded-lg bg-gray-100 p-1 text-sm">
          <button type="button" onClick={() => setPrevia(false)} className={`px-3 py-1 rounded-md font-semibold ${!previa ? 'bg-white shadow text-purple-700' : 'text-gray-600'}`}>{tx('✏️ Preguntas')}</button>
          <button type="button" onClick={() => { setPrevia(true); setBorrador({}); }} className={`px-3 py-1 rounded-md font-semibold ${previa ? 'bg-white shadow text-purple-700' : 'text-gray-600'}`} data-vista-previa-formulario>{tx('👁 Vista previa')}</button>
        </div>
        <span className="text-sm text-gray-500">{tx(nPreg === 1 ? tx('1 pregunta') : '{0} preguntas', nPreg)}</span>
      </div>
      {previa ? (
        <div className="bg-[#f0ebf8] rounded-2xl p-3 sm:p-5">
          <FormularioVista key={JSON.stringify(preguntas).length} nombre={nombre || tx('Sin título')} descripcion={descripcion} preguntas={prepararPreguntas(preguntas).preguntas || preguntas.filter(q => q.titulo || q.tipo === 'seccion')}
            borrador={borrador} setBorrador={setBorrador} prueba alEnviar={v => setMsg({ t: 'ok', m: tx('Vista previa: estas respuestas no se guardan ({0} respondidas).', Object.keys(v).length) })} />
          <Mensaje msg={msg}/>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="bg-white rounded-xl border-2 border-gray-200 border-t-8 border-t-purple-600 p-4">
            <input value={nombre} maxLength={200} onChange={e => setNombre(e.target.value)} placeholder={tx('Título del cuestionario')} aria-label={tx('Título del cuestionario')}
              className="w-full text-2xl font-bold border-b-2 border-gray-200 focus:border-purple-500 outline-none py-1" />
            <textarea value={descripcion} maxLength={2000} rows={2} onChange={e => setDescripcion(e.target.value)} placeholder={tx('Descripción (la ven quienes responden)')} aria-label={tx('Descripción')}
              className="w-full mt-2 text-sm border-b border-gray-200 focus:border-purple-500 outline-none py-1 resize-y" />
          </div>
          {preguntas.map((q, i) => <EditorPregunta key={q.id} q={q} i={i} n={preguntas.length} set={x => poner(i, x)} mover={d => mover(i, d)}
            quitar={() => setPreguntas(p => p.filter((_, j) => j !== i))} duplicar={() => insertar(i + 1, duplicarPregunta(q))}
            agregarDebajo={() => insertar(i + 1, nuevaPregunta(q.tipo === 'seccion' ? 'multiple' : q.tipo))} />)}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setPreguntas(p => [...p, nuevaPregunta('multiple')])} className={btn + ' bg-white border-2 border-purple-300 text-purple-700 hover:bg-purple-50'} data-agregar-pregunta>{tx('＋ Agregar pregunta')}</button>
            <button type="button" onClick={() => setPreguntas(p => [...p, nuevaPregunta('seccion')])} className={btn + ' bg-white border-2 border-gray-200 text-gray-700 hover:bg-gray-50'} data-agregar-seccion>{tx('＋ Agregar sección (página nueva)')}</button>
          </div>
          <div className="bg-white rounded-xl border-2 border-gray-200 p-4 space-y-3 text-sm">
            <p className="font-bold text-gray-800">{tx('Opciones')}</p>
            <label className="flex items-start gap-2"><input type="checkbox" checked={otraRespuesta} onChange={e => setOtraRespuesta(e.target.checked)} className="w-4 h-4 mt-0.5" data-otra-respuesta-op />
              <span>{tx('Permitir')} <b>{tx('enviar otra respuesta')}</b> {tx('desde el mismo dispositivo (por ejemplo, una tablet en un stand o en una degustación). Si no, cada dispositivo responde una vez.')}</span></label>
            <EditorConsentimiento valor={consentimiento} cambiar={setConsentimiento} />
            <label className="block"><span className="font-semibold text-gray-700">{tx('Mensaje al terminar')}</span>
              <input value={confirmacion} maxLength={1000} onChange={e => setConfirmacion(e.target.value)} placeholder={tx('Se registró tu respuesta. ¡Gracias!')} className={inp + ' text-sm'} /></label>
            <p className="text-xs text-gray-500">{tx('Las respuestas son anónimas. Para saber quién respondió, agregá una pregunta “Nombre”. El código de acceso, el link y el QR están en Configuración.')}</p>
          </div>
        </div>)}
      {!previa && <Mensaje msg={msg}/>}
      <div className={`flex gap-2 mt-4 ${embebido ? 'sticky bottom-2' : ''}`}>
        <button onClick={guardar} disabled={ocupado || (editar && !cambiado)} className={btn + ' flex-1 bg-emerald-600 hover:bg-emerald-700 text-white py-3 shadow'} data-guardar-formulario>
          {ocupado ? tx('Guardando…') : editar ? (cambiado ? tx('Guardar los cambios') : tx('Sin cambios')) : tx('Crear y publicar el cuestionario')}</button>
      </div>
    </div>);
}

// ---- respuestas: columnas (una por pregunta; la cuadrícula, una por fila), resumen e individuales
export function columnasFormulario(est) {
  const usados = new Set(['Respuesta', 'Marca temporal', 'Id']);
  const nom = t => { const b = t || tx('Pregunta'); let n = b, k = 2; while (usados.has(n)) n = `${b} (${k++})`; usados.add(n); return n; };
  const out = [];
  ((est.formulario && est.formulario.preguntas) || []).filter(esPregunta).forEach(q => {
    if (q.tipo === 'cuadricula') q.filas.forEach((f, i) => out.push({ col: nom(`${q.titulo} [${f}]`), clave: `${q.id}__${i}`, q }));
    else out.push({ col: nom(q.titulo), clave: q.id, q });
  });
  return out;
}
export const textoRespuesta = v => (v == null ? '' : Array.isArray(v) ? v.join('; ') : String(v));
export const fechaHora = ts => { if (!ts) return ''; const d = new Date(ts); const z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`; };
export function filasFormulario(est, resp) {
  const mapa = columnasFormulario(est);
  const filas = [...resp].filter(r => r.CodigoProducto === 'FORM').sort((a, b) => String(a.ts).localeCompare(String(b.ts)))
    .map((r, i) => ({ Respuesta: i + 1, 'Marca temporal': fechaHora(r.ts), Id: r.Valuador, ...Object.fromEntries(mapa.map(m => [m.col, textoRespuesta((r.valores || {})[m.clave])])) }));
  return { filas, cols: ['Respuesta', 'Marca temporal', ...mapa.map(m => m.col), 'Id'] };
}

export function Barras({ datos: d, total, color = 'bg-purple-500' }) {
  const max = Math.max(1, ...d.map(x => x[1]));
  return (
    <div className="space-y-1.5">
      {d.map(([t, n]) => (
        <div key={t} className="grid grid-cols-[minmax(0,12rem)_1fr_auto] items-center gap-2 text-sm">
          <span className="truncate text-gray-700" title={t}>{t}</span>
          <div className="h-5 bg-gray-100 rounded"><div className={`h-full rounded ${color}`} style={{ width: `${(n / max) * 100}%` }} /></div>
          <span className="text-gray-600 tabular-nums w-20 text-right">{n} <span className="text-gray-400">({total ? Math.round((n / total) * 100) : 0} %)</span></span>
        </div>))}
    </div>);
}
export function ResumenPregunta({ q, resp }) {
  const vals = resp.map(r => (r.valores || {})[q.id]).filter(v => v != null && v !== '' && !(Array.isArray(v) && !v.length));
  let cuerpo;
  if (['multiple', 'desplegable', 'casillas'].includes(q.tipo)) {
    const cuenta = Object.fromEntries(q.opciones.map(o => [o, 0])); const otras = [];
    vals.forEach(v => (Array.isArray(v) ? v : [v]).forEach(x => { if (x in cuenta) cuenta[x]++; else otras.push(x); }));
    const d = Object.entries(cuenta); if (otras.length) d.push(['Otra', otras.length]);
    cuerpo = <><Barras datos={d} total={vals.length} />
      {q.tipo === 'casillas' && <p className="text-xs text-gray-400 mt-1">{tx('Se podía marcar más de una: el porcentaje es sobre quienes respondieron.')}</p>}
      {otras.length > 0 && <p className="text-xs text-gray-600 mt-2"><b>{tx('Otra:')}</b> {otras.join(' · ')}</p>}</>;
  } else if (q.tipo === 'escala') {
    const nums = []; for (let i = q.min; i <= q.max; i++) nums.push(i);
    const cuenta = Object.fromEntries(nums.map(n => [n, 0])); vals.forEach(v => { if (v in cuenta) cuenta[v]++; });
    const max = Math.max(1, ...Object.values(cuenta));
    const media = vals.length ? vals.reduce((a, b) => a + Number(b), 0) / vals.length : null;
    cuerpo = (
      <div>
        <div className="flex items-end gap-2 h-32">
          {nums.map(n => (
            <div key={n} className="flex-1 max-w-[3rem] flex flex-col items-center justify-end h-full">
              <span className="text-xs text-gray-600">{cuenta[n]}</span>
              <div className="w-full bg-purple-500 rounded-t" style={{ height: `${(cuenta[n] / max) * 80}%`, minHeight: cuenta[n] ? 2 : 0 }} />
              <span className="text-xs font-semibold text-gray-700 mt-1">{n}</span>
            </div>))}
        </div>
        <p className="text-sm text-gray-600 mt-2">{q.etqMin && <>{q.min} = {q.etqMin} · </>}{q.etqMax && <>{q.max} = {q.etqMax} · </>}{media != null && <b>{tx('Media:')} {media.toLocaleString(loc(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b>}</p>
      </div>);
  } else if (q.tipo === 'cuadricula') {
    const n = resp.filter(r => q.filas.some((_, i) => (r.valores || {})[`${q.id}__${i}`])).length;
    const celdas = q.filas.map((_, i) => q.columnas.map(c => resp.filter(r => (r.valores || {})[`${q.id}__${i}`] === c).length));
    const max = Math.max(1, ...celdas.flat());
    cuerpo = (
      <div className="overflow-x-auto"><table className="text-sm">
        <thead><tr><th />{q.columnas.map(c => <th key={c} className="px-2 pb-1 font-semibold text-gray-600 text-center">{c}</th>)}</tr></thead>
        <tbody>{q.filas.map((f, i) => <tr key={i}><td className="pr-3 py-1 text-gray-800">{f}</td>
          {celdas[i].map((k, j) => <td key={j} className="text-center px-1"><span className="inline-block w-12 rounded py-1 font-semibold" style={{ background: `rgba(147, 51, 234, ${k ? 0.12 + 0.75 * k / max : 0.04})`, color: k / max > 0.55 ? 'white' : '#374151' }}>{k}</span></td>)}</tr>)}</tbody>
      </table><p className="text-xs text-gray-400 mt-1">{tx(n === 1 ? tx('1 respuesta') : '{0} respuestas', n)}</p></div>);
  } else {
    const grupos = {}; vals.forEach(v => { const t = String(v).trim(); grupos[t] = (grupos[t] || 0) + 1; });
    const lista = Object.entries(grupos).sort((a, b) => b[1] - a[1]);
    const nums = q.tipo === 'numero' ? vals.map(Number).filter(x => !isNaN(x)) : [];
    const f = x => (Math.round(x * 100) / 100).toLocaleString(loc());
    cuerpo = <>
      {nums.length > 0 && <p className="text-sm text-gray-700 mb-2"><b>{tx('Media')} {f(nums.reduce((a, b) => a + b, 0) / nums.length)}</b> {tx('· mínimo')} {f(Math.min(...nums))} {tx('· máximo')} {f(Math.max(...nums))}</p>}
      <div className="max-h-56 overflow-auto space-y-1">{lista.map(([t, k]) => <p key={t} className="text-sm bg-gray-50 rounded px-3 py-1.5 whitespace-pre-line">{t}{k > 1 && <span className="text-gray-400"> ×{k}</span>}</p>)}</div>
    </>;
  }
  const n = q.tipo === 'cuadricula' ? null : vals.length;
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5" data-resumen-pregunta={q.titulo}>
      <p className="font-semibold text-gray-900">{q.titulo}</p>
      {n != null && <p className="text-xs text-gray-500 mb-3">{tx(n === 1 ? tx('1 respuesta') : '{0} respuestas', n)}</p>}
      {n === 0 ? <p className="text-sm text-gray-400">{tx('Todavía no hay respuestas para esta pregunta.')}</p> : cuerpo}
    </div>);
}

export function RespuestasFormulario({ eid, est, editable, recargar }) {
  const [resp, setResp] = useState(null);
  const [vista, setVista] = useState('resumen');
  const [idx, setIdx] = useState(0);
  const [borrar, setBorrar] = useState(false);
  const [msg, setMsg] = useState(null);
  useEffect(() => datos.observarRespuestas(eid, r => setResp(r.filter(x => x.CodigoProducto === 'FORM').sort((a, b) => String(a.ts).localeCompare(String(b.ts)))),
    e => setMsg({ t: 'error', m: textoError(e) })), [eid]);
  if (!resp) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando…')}</p></div>;
  const preguntas = ((est.formulario && est.formulario.preguntas) || []);
  const { filas, cols } = filasFormulario(est, resp);
  const i = Math.min(idx, Math.max(0, resp.length - 1)), r = resp[i];
  const activo = async () => { setMsg(null); try { await datos.actualizarEstudio(eid, { activo: !est.activo }); recargar(); } catch (e) { setMsg({ t: 'error', m: textoError(e) }); } };
  return (
    <div className="max-w-3xl space-y-4" data-respuestas-formulario>
      <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-wrap items-center gap-3">
        <p className="text-2xl font-bold text-gray-800" data-total-respuestas>{resp.length} <span className="text-base font-semibold text-gray-600">{resp.length === 1 ? tx('respuesta') : tx('respuestas')}</span></p>
        <span className="text-xs text-emerald-600">{tx('● en vivo')}</span>
        <span className="flex-1" />
        {editable && <label className="flex items-center gap-2 text-sm cursor-pointer" title={est.activo ? tx('Tocá para dejar de aceptar respuestas') : tx('Tocá para volver a aceptar respuestas')}>
          <span className={est.activo ? 'text-emerald-700 font-semibold' : 'text-gray-500'}>{est.activo ? tx('Acepta respuestas') : tx('No acepta respuestas')}</span>
          <input type="checkbox" checked={est.activo} onChange={activo} className="w-5 h-5 accent-emerald-600" data-acepta-respuestas /></label>}
        <DescargarTabla archivo={nombreArchivo(est.nombre) + '_respuestas'} filas={filas} cols={cols} />
      </div>
      <Mensaje msg={msg}/>
      <div className="inline-flex rounded-lg bg-gray-100 p-1 text-sm">
        {[['resumen', tx('Resumen')], ['individual', tx('Individual')], ['tabla', tx('Planilla')]].map(([k, t]) => (
          <button key={k} onClick={() => setVista(k)} className={`px-3 py-1 rounded-md font-semibold ${vista === k ? 'bg-white shadow text-purple-700' : 'text-gray-600'}`}>{t}</button>))}
      </div>
      {!resp.length ? <p className="text-gray-500 bg-white rounded-xl border p-5">{tx('Todavía no hay respuestas. Compartí el link o el QR (en Configuración).')}</p>
        : vista === 'resumen' ? <div className="space-y-3">{preguntas.map(q => q.tipo === 'seccion'
            ? <p key={q.id} className="text-sm font-bold text-purple-700 uppercase tracking-wide pt-2">{q.titulo || tx('Sección')}</p>
            : <ResumenPregunta key={q.id} q={q} resp={resp} />)}</div>
        : vista === 'individual' ? (
          <div className="space-y-3" data-individual>
            <div className="bg-white rounded-xl border p-3 flex items-center gap-3">
              <button onClick={() => { setIdx(i - 1); setBorrar(false); }} disabled={i === 0} className="px-3 py-1 rounded hover:bg-gray-100 disabled:opacity-30 text-lg">‹</button>
              <span className="text-sm"><b>{i + 1}</b> {tx('de')} {resp.length}</span>
              <button onClick={() => { setIdx(i + 1); setBorrar(false); }} disabled={i >= resp.length - 1} className="px-3 py-1 rounded hover:bg-gray-100 disabled:opacity-30 text-lg">›</button>
              <span className="text-xs text-gray-500">{fechaHora(r.ts)}</span>
              <span className="flex-1" />
              {editable && (borrar
                ? <span className="flex items-center gap-2 text-sm"><span className="text-red-700">{tx('¿Borrar esta respuesta? No se puede deshacer.')}</span>
                    <button onClick={async () => { try { await datos.borrarRespuestaSuelta(eid, r.Valuador, r.Sesion, r.Orden); setBorrar(false); } catch (e) { setMsg({ t: 'error', m: textoError(e) }); } }} className="px-2 py-1 rounded bg-red-600 text-white font-semibold">{tx('Sí, borrar')}</button>
                    <button onClick={() => setBorrar(false)} className="px-2 py-1 rounded bg-gray-100">{tx('No')}</button></span>
                : <button onClick={() => setBorrar(true)} className="text-sm text-red-700 hover:underline" data-borrar-respuesta>{tx('🗑 Borrar')}</button>)}
            </div>
            {preguntas.map(q => q.tipo === 'seccion'
              ? <p key={q.id} className="text-sm font-bold text-purple-700 uppercase tracking-wide pt-2">{q.titulo || tx('Sección')}</p>
              : <div key={q.id} className="bg-white rounded-xl border p-4">
                  <p className="font-semibold text-gray-900 mb-1">{q.titulo}</p>
                  {q.tipo === 'cuadricula'
                    ? <table className="text-sm">{q.filas.map((f, k) => <tr key={k}><td className="pr-4 text-gray-600">{f}</td><td className="font-medium">{(r.valores || {})[`${q.id}__${k}`] || '—'}</td></tr>)}</table>
                    : <p className="text-gray-800 whitespace-pre-line">{textoRespuesta((r.valores || {})[q.id]) || <span className="text-gray-400">{tx('Sin respuesta')}</span>}</p>}
                </div>)}
          </div>)
        : <div className="overflow-auto max-h-[70vh] border rounded-xl bg-white" style={{ maxWidth: 'calc(100vw - 3rem)' }}>
            <table className="text-sm whitespace-nowrap" data-planilla-formulario>
              <thead className="bg-gray-100 sticky top-0"><tr>{cols.filter(c => c !== 'Id').map(c => <th key={c} className="p-2 text-left max-w-[16rem] truncate" title={c}>{c}</th>)}</tr></thead>
              <tbody>{filas.map(f => <tr key={f.Id} className="border-t">{cols.filter(c => c !== 'Id').map(c => <td key={c} className="p-2 max-w-[16rem] truncate" title={f[c]}>{f[c]}</td>)}</tr>)}</tbody>
            </table></div>}
    </div>);
}
