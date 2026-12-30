// Fichero de panelistas e historial de desempeño entre estudios.
import React, { useState, useEffect, useMemo } from 'react';
import * as datos from 'datos';
import { TAM_DIF } from '../diseno.js';
import { desempenoPanel } from '../desempeno.js';
import { desempenoEstudio, resumenPersona, TECNICAS_HISTORIAL } from '../historial.js';
import { TECNICAS } from '../tecnicas.js';
import { tx, txSiHay, loc } from '../i18n.js';
import { Campo, Mensaje, aCSV, btn, decSep, descargar, filasResultados, fmt, inp, textoError } from './comun.jsx';
import { IconoTecnica } from './armado.jsx';
import { fP, pct } from './triangular.jsx';
import { Analisis } from './analisis.jsx';
import { registrosTemporales } from './temporal.jsx';

// =====================================================================
// Fichero de panelistas: personas, su participación en los estudios y su desempeño (ver desempeno.js)
// =====================================================================
export const GRUPOS_FICHERO = ['Entrenado', 'Semientrenado', 'Consumidor', 'Experto', 'Estudiante'];
export const normNombre = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
export const errorFichero = e => (e && e.code === 'permission-denied'
  ? tx('Firebase no deja leer el fichero: hay que publicar las reglas nuevas (firestore.rules) en la consola de Firebase. Está explicado en el manual, en “Configuración, fichero de panelistas y buenas prácticas”.')
  : textoError(e));

export function FormPersona({ inicial = {}, guardar, cancelar, boton = tx('Guardar') }) {
  const [p, setP] = useState({ nombre: '', email: '', telefono: '', grupo: '', notas: '', activo: true, ...inicial });
  const c = (k, v) => setP(x => ({ ...x, [k]: v }));
  return (
    <div className="grid sm:grid-cols-2 gap-3" data-form-persona>
      <Campo label={tx('Nombre y apellido')}><input className={inp} value={p.nombre} onChange={e => c('nombre', e.target.value)} maxLength={120} /></Campo>
      <Campo label={tx('Grupo')}><select className={inp} value={p.grupo} onChange={e => c('grupo', e.target.value)}><option value="">—</option>{GRUPOS_FICHERO.map(g => <option key={g} value={g}>{txSiHay(g)}</option>)}</select></Campo>
      <Campo label={tx('Email (opcional)')}><input className={inp} value={p.email} onChange={e => c('email', e.target.value)} maxLength={120} /></Campo>
      <Campo label={tx('Teléfono (opcional)')}><input className={inp} value={p.telefono} onChange={e => c('telefono', e.target.value)} maxLength={40} /></Campo>
      <div className="sm:col-span-2"><Campo label={tx('Notas (opcional)')} ayuda={tx('Entrenamiento, alergias, disponibilidad…')}><textarea className={inp + ' h-16 text-sm'} value={p.notas} onChange={e => c('notas', e.target.value)} maxLength={2000} /></Campo></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.activo} onChange={e => c('activo', e.target.checked)} /> {tx('Activo (sigue en el panel)')}</label>
      <div className="flex gap-2 justify-end sm:col-span-1">
        {cancelar && <button type="button" onClick={cancelar} className={btn + ' bg-gray-100'}>{tx('Cancelar')}</button>}
        <button type="button" disabled={!p.nombre.trim()} onClick={() => guardar(p)} className={btn + ' bg-purple-600 hover:bg-purple-700 text-white'} data-guardar-persona>{boton}</button>
      </div>
    </div>);
}

export function Fichero({ rol, abrir }) {
  const [lista, setLista] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busca, setBusca] = useState('');
  const [grupo, setGrupo] = useState('');
  const [modo, setModo] = useState('');      // '' | 'nueva' | 'importar'
  const [txt, setTxt] = useState('');
  const [ver, setVer] = useState('personas');   // 'personas' | 'desempeno'
  const cargar = () => datos.fichero(rol === 'super').then(setLista).catch(e => { setLista([]); setMsg({ t: 'error', m: errorFichero(e) }); });
  useEffect(() => { cargar(); }, []);
  const importar = async () => {
    const filas = txt.split(/\r?\n/).map(l => l.split(/;|\t/).map(x => x.trim())).filter(x => x[0]);
    if (!filas.length) return;
    try { await datos.guardarPersonas(filas.map(([nombre, email = '', telefono = '', g = '']) => ({ nombre, email, telefono, grupo: GRUPOS_FICHERO.find(x => normNombre(x) === normNombre(g)) || '' })));
      setMsg({ t: 'ok', m: tx('Se agregaron {0} personas.', filas.length) }); setTxt(''); setModo(''); cargar(); }
    catch (e) { setMsg({ t: 'error', m: errorFichero(e) }); }
  };
  if (!lista) return <p className="text-gray-500">{tx('Cargando…')}</p>;
  const vistos = lista.filter(p => (!grupo || p.grupo === grupo) && (!busca || normNombre(`${p.nombre} ${p.email}`).includes(normNombre(busca))))
    .sort((a, b) => (b.activo !== false) - (a.activo !== false) || a.nombre.localeCompare(b.nombre, 'es'));
  return (
    <div data-fichero>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
        <h2 className="text-xl font-bold text-gray-800">{tx('Fichero de panelistas')} <span className="text-base font-normal text-gray-500">({lista.length})</span></h2>
        <div className="flex gap-2">
          <button onClick={() => setModo(modo === 'nueva' ? '' : 'nueva')} className={btn + ' bg-purple-600 hover:bg-purple-700 text-white'} data-nueva-persona>{tx('+ Persona')}</button>
          <button onClick={() => setModo(modo === 'importar' ? '' : 'importar')} className={btn + ' bg-purple-100 hover:bg-purple-200 text-purple-800'}>{tx('Pegar una lista')}</button>
        </div>
      </div>
      <p className="text-sm text-gray-600 mb-4 max-w-3xl">{tx('Las personas de tu panel, con su historial. En cada estudio, en')} <b>{tx('Configuración → ¿Quién es quién?')}</b>{tx(', se indica qué número (V1, V2…) fue cada una;')}{' '}
        {tx('así se arma su historial y su desempeño.')} {rol === 'super' ? tx('Ves las personas de todos los administradores.') : tx('Solo vos ves las personas que cargás.')}</p>
      <Mensaje msg={msg}/>
      {lista.length > 0 && <div className="inline-flex rounded-lg bg-gray-100 p-1 text-sm mb-4" role="tablist">
        {[['personas', tx('Personas')], ['desempeno', tx('📈 Desempeño del panel')]].map(([k, t]) => <button key={k} role="tab" aria-selected={ver === k} onClick={() => setVer(k)} data-ver-fichero={k}
          className={`px-3 py-1.5 rounded-md ${ver === k ? 'bg-white shadow font-semibold text-purple-700' : 'text-gray-600'}`}>{t}</button>)}
      </div>}
      {ver === 'desempeno' && lista.length > 0 ? <DesempenoFichero lista={lista} abrir={abrir} /> : <>
      {modo === 'nueva' && <div className="border rounded-2xl p-4 mb-4 bg-purple-50/40"><FormPersona boton={tx('Agregar')} cancelar={() => setModo('')}
        guardar={async p => { try { await datos.guardarPersona(p); setModo(''); cargar(); } catch (e) { setMsg({ t: 'error', m: errorFichero(e) }); } }} /></div>}
      {modo === 'importar' && (
        <div className="border rounded-2xl p-4 mb-4 bg-purple-50/40 space-y-2">
          <p className="text-sm text-gray-700">{tx('Una persona por línea:')} <code>{tx('Nombre ; email ; teléfono ; grupo')}</code> {tx('(solo el nombre es obligatorio). Se puede pegar desde Excel.')}</p>
          <textarea className={inp + ' h-32 font-mono text-sm'} value={txt} onChange={e => setTxt(e.target.value)} placeholder={tx('Ana Pérez ; ana@mail.com ; 261 555 1234 ; Entrenado\nJuan Gómez')} />
          <div className="flex gap-2 justify-end"><button onClick={() => setModo('')} className={btn + ' bg-gray-100'}>{tx('Cancelar')}</button>
            <button onClick={importar} className={btn + ' bg-purple-600 text-white'}>{tx('Agregar')} {txt.split(/\r?\n/).filter(l => l.trim()).length || ''} {tx('personas')}</button></div>
        </div>)}
      <div className="flex flex-wrap gap-2 mb-3">
        <input value={busca} onChange={e => setBusca(e.target.value)} placeholder={tx('Buscar por nombre o email')} className="border-2 border-gray-200 rounded-lg px-3 py-1.5 text-sm w-64" />
        <select value={grupo} onChange={e => setGrupo(e.target.value)} className="border-2 border-gray-200 rounded-lg px-2 py-1.5 text-sm"><option value="">{tx('Todos los grupos')}</option>{GRUPOS_FICHERO.map(g => <option key={g} value={g}>{txSiHay(g)}</option>)}</select>
      </div>
      {!lista.length ? <p className="text-gray-500 border-2 border-dashed rounded-xl p-8 text-center">{tx('Todavía no hay personas en el fichero.')}</p> : (
        <table className="text-sm w-full">
          <thead className="bg-gray-50 text-gray-600"><tr><th className="p-2 text-left">{tx('Nombre')}</th><th className="p-2 text-left">{tx('Grupo')}</th><th className="p-2 text-left">{tx('Email')}</th><th className="p-2 text-center">{tx('Estudios')}</th><th className="p-2" /></tr></thead>
          <tbody>{vistos.map(p => (
            <tr key={p.id} onClick={() => abrir(p.id)} className={`border-t cursor-pointer hover:bg-purple-50 ${p.activo === false ? 'text-gray-400' : ''}`} data-persona={p.nombre}>
              <td className="p-2 font-medium">{p.nombre}</td><td className="p-2">{p.grupo ? txSiHay(p.grupo) : '—'}</td><td className="p-2">{p.email}</td>
              <td className="p-2 text-center">{Object.keys(p.estudios || {}).length}</td><td className="p-2 text-xs">{p.activo === false ? tx('inactivo') : ''}</td></tr>))}</tbody>
        </table>)}
      </>}
    </div>);
}

// desempeño de un estudio para el historial (se guarda unos minutos: la ficha de una persona y la del panel lo comparten)
export const cacheDesemp = new Map();   // eid → { t, prom }
export function desempenoDe(est) {
  const c = cacheDesemp.get(est.id);
  if (c && Date.now() - c.t < 5 * 60 * 1000) return c.prom;
  const prom = Promise.all([datos.disenoPrivado(est.id), datos.respuestasEstudio(est.id)]).then(([priv, resp]) => {
    const d = desempenoEstudio(est, priv, resp, { filas: filasResultados(est, priv, resp), regs: (est.tecnica === 'tds' || est.tecnica === 'tcata') ? registrosTemporales(priv, resp) : [] });
    const div = est.tecnica === 'triangular' ? 3 : (TAM_DIF[est.tecnica] || 1);
    d.esperadas = V => priv.filas.filter(f => f.Valuador === V).length / div;
    return d;
  });
  prom.catch(() => cacheDesemp.delete(est.id));
  cacheDesemp.set(est.id, { t: Date.now(), prom });
  return prom;
}
// medidas del historial: cómo se leen, cómo se muestran y cuándo avisan
export const medidasHist = () => [
  { k: 'acuerdo', t: tx('Acuerdo con el panel'), f: m => m.acuerdo, txt: x => fmt(x), mal: x => x < 0.5, min: -0.2, max: 1 },
  { k: 'discrimina', t: tx('Discriminación'), f: m => m.discrimina, txt: x => pct(x), mal: x => x < 0.25, min: 0, max: 1 },
  { k: 'repetibilidad', t: tx('Repetibilidad'), f: m => m.repetibilidad, txt: x => tx('{0} × la mediana', fmt(x)), mal: x => x > 1.75, min: 0, max: 3, alReves: true, tope: true },
  { k: 'aciertos', t: tx('Aciertos'), f: m => (m.aciertos && m.aciertos.n ? m.aciertos.x / m.aciertos.n : null), txt: x => pct(x), mal: () => false, min: 0, max: 1 },
];
export const tecnicaCorta = t => txSiHay((TECNICAS[t] || TECNICAS.descriptiva).corto);
export const fechaCorta = e => (e.creado ? new Date(e.creado).toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: '2-digit' }) : '');

// evolución de una medida a lo largo de los estudios (la persona y la mediana del panel en cada uno)
export function GraficoEvolucion({ med, puntos }) {
  const W = 640, H = 190, iz = 48, de = 40, ar = 14, ab = 40;
  const ys = med.tope ? [] : puntos.flatMap(p => [p.y, p.panel]).filter(v => v != null);
  const min = Math.min(med.min, ...ys), max = Math.max(med.max, ...ys);
  const lim = v => (v == null ? v : Math.max(min, Math.min(max, v)));   // con tope (repetibilidad): lo que se pasa queda en el borde
  const X = i => iz + (puntos.length === 1 ? (W - iz - de) / 2 : (i * (W - iz - de)) / (puntos.length - 1));
  const Y = v => ar + ((max - lim(v)) * (H - ar - ab)) / (max - min || 1);
  const linea = k => puntos.map((p, i) => (p[k] == null ? null : `${X(i)},${Y(p[k])}`)).filter(Boolean).join(' ');
  const marcas = [min, (min + max) / 2, max];
  return (
    <figure className="rounded-xl border border-gray-200 p-3" data-grafico-evolucion={med.k}>
      <figcaption className="text-sm font-semibold text-gray-700 mb-1">{med.t} <span className="font-normal text-gray-500">{med.alReves ? tx('(más bajo es mejor)') : ''}</span></figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={med.t}>
        {marcas.map(v => <g key={v}><line x1={iz} x2={W - de} y1={Y(v)} y2={Y(v)} stroke="#e5e7eb" /><text x={iz - 6} y={Y(v) + 4} textAnchor="end" fontSize="11" fill="#6b7280">{med.k === 'acuerdo' || med.k === 'repetibilidad' ? fmt(v, 1) : pct(v)}</text></g>)}
        <polyline points={linea('panel')} fill="none" stroke="#9ca3af" strokeWidth="2" strokeDasharray="5 4" />
        <polyline points={linea('y')} fill="none" stroke="#7c3aed" strokeWidth="2.5" />
        {puntos.map((p, i) => <g key={i}>
          {p.panel != null && <circle cx={X(i)} cy={Y(p.panel)} r="3" fill="#9ca3af" />}
          {p.y != null && <circle cx={X(i)} cy={Y(p.y)} r="5" fill={med.mal(p.y) ? '#d97706' : '#7c3aed'}><title>{`${p.nombre}: ${med.txt(p.y)}${p.panel != null ? ' · ' + tx('panel') + ' ' + med.txt(p.panel) : ''}`}</title></circle>}
          <text x={X(i)} y={H - ab + 16} textAnchor="middle" fontSize="11" fill="#374151">{p.fecha || i + 1}</text>
          <text x={X(i)} y={H - ab + 30} textAnchor="middle" fontSize="10" fill="#9ca3af">{p.tecnica}</text>
        </g>)}
      </svg>
      <p className="text-xs text-gray-500 flex gap-4"><span><span className="inline-block w-4 border-t-2 border-violet-600 align-middle mr-1" />{tx('esta persona')}</span>
        <span><span className="inline-block w-4 border-t-2 border-dashed border-gray-400 align-middle mr-1" />{tx('mediana del panel en ese estudio')}</span></p>
    </figure>);
}

// una medida en la tabla del historial: valor, mediana del panel y puesto
export function CeldaMedida({ med, m, d }) {
  const x = m ? med.f(m) : null;
  if (x == null || !isFinite(x)) return <td className="p-2 text-center text-gray-300">—</td>;
  const pu = m.puesto && m.puesto[med.k], md = d.panel.medianas[med.k];
  return (
    <td className="p-2 text-center" data-medida={med.k}>
      <b className={med.mal(x) ? 'text-amber-700' : 'text-gray-800'}>{med.k === 'aciertos' ? tx('{0} de {1}', m.aciertos.x, m.aciertos.n) : med.txt(x)}</b>
      <div className="text-[11px] text-gray-500 leading-tight">{md != null && pu && pu.de > 1 ? tx('panel {0} · {1}º de {2}', med.txt(md), pu.n, pu.de) : ''}</div>
    </td>);
}

// filas del historial de una persona, en orden cronológico
export const historialPersona = (p, estudios, desemp) => [...(estudios || [])].sort((a, b) => String(a.creado || '').localeCompare(String(b.creado || '')))
  .map(est => ({ est, V: p.estudios[est.id], d: desemp[est.id] && !desemp[est.id].error ? desemp[est.id] : null }));

export function csvHistorial(nombre, hist) {
  const filas = hist.map(({ est, V, d }) => { const m = d && d.porV[V];
    return { Persona: nombre, Estudio: est.nombre, Fecha: est.creado ? String(est.creado).slice(0, 10) : '', Tecnica: est.tecnica, Numero: V,
      Evaluaciones: m ? m.evaluaciones : 0, Esperadas: d ? d.esperadas(V) : '',
      Acuerdo: m && m.acuerdo != null ? +m.acuerdo.toFixed(3) : '', AcuerdoPanel: d && d.panel.medianas.acuerdo != null ? +d.panel.medianas.acuerdo.toFixed(3) : '',
      Discrimina: m && m.discrimina != null ? +m.discrimina.toFixed(3) : '', Repetibilidad: m && m.repetibilidad != null ? +m.repetibilidad.toFixed(3) : '',
      Aciertos: m && m.aciertos ? m.aciertos.x : '', Respondidas: m && m.aciertos ? m.aciertos.n : '', Alertas: m ? m.alertas.join('; ') : '' }; });
  return filas;
}
export const COLS_HIST = ['Persona', 'Estudio', 'Fecha', 'Tecnica', 'Numero', 'Evaluaciones', 'Esperadas', 'Acuerdo', 'AcuerdoPanel', 'Discrimina', 'Repetibilidad', 'Aciertos', 'Respondidas', 'Alertas'];

// desempeño de todo el panel: una fila por persona con el resumen de su historial (para entrenar y seleccionar)
export function DesempenoFichero({ lista, abrir }) {
  const [ests, setEsts] = useState(null);
  const [desemp, setDesemp] = useState({});
  const [orden, setOrden] = useState({ k: 'acuerdo', dir: -1 });
  const [soloActivos, setSoloActivos] = useState(true);
  useEffect(() => {
    const ids = [...new Set(lista.flatMap(p => Object.keys(p.estudios || {})))];
    Promise.all(ids.map(e => datos.leerEstudio(e).then(est => ({ ...est, id: e })).catch(() => null))).then(xs => {
      const ok = xs.filter(Boolean); setEsts(ok);
      ok.filter(e => TECNICAS_HISTORIAL.includes(e.tecnica)).forEach(est => desempenoDe(est).then(d => setDesemp(m => ({ ...m, [est.id]: d }))).catch(() => setDesemp(m => ({ ...m, [est.id]: { error: true } }))));
    });
  }, []);
  if (!ests) return <p className="text-gray-500">{tx('Cargando los estudios…')}</p>;
  const conHist = ests.filter(e => TECNICAS_HISTORIAL.includes(e.tecnica));
  const listos = conHist.filter(e => desemp[e.id]).length;
  const filas = lista.filter(p => Object.keys(p.estudios || {}).length && (!soloActivos || p.activo !== false)).map(p => {
    const hist = historialPersona(p, ests.filter(e => p.estudios[e.id]), desemp);
    return { p, hist, R: resumenPersona(hist.filter(h => h.d)) };
  });
  const val = (f, k) => (k === 'nombre' ? f.p.nombre : k === 'aciertos' ? (f.R.aciertos && f.R.aciertos.n ? f.R.aciertos.x / f.R.aciertos.n : null) : f.R[k]);
  const ordenadas = [...filas].sort((a, b) => { const x = val(a, orden.k), y = val(b, orden.k);
    if (x == null && y == null) return a.p.nombre.localeCompare(b.p.nombre, 'es'); if (x == null) return 1; if (y == null) return -1;
    return (typeof x === 'string' ? x.localeCompare(y, 'es') : x - y) * orden.dir; });
  const Th = ({ k, children, izq }) => <th className={`p-2 ${izq ? 'text-left' : 'text-center'} cursor-pointer select-none hover:text-purple-700`} onClick={() => setOrden(o => ({ k, dir: o.k === k ? -o.dir : (k === 'nombre' || k === 'repetibilidad' ? 1 : -1) }))} data-ordenar={k}>
    {children}{orden.k === k ? (orden.dir > 0 ? ' ▲' : ' ▼') : ''}</th>;
  const M = Object.fromEntries(medidasHist().map(m => [m.k, m]));
  const celda = (k, x, extra) => (x == null || !isFinite(x) ? <td className="p-2 text-center text-gray-300">—</td>
    : <td className="p-2 text-center"><b className={M[k].mal(x) ? 'text-amber-700' : ''}>{extra || M[k].txt(x)}</b></td>);
  return (
    <div data-desempeno-fichero>
      <p className="text-sm text-gray-600 mb-3 max-w-3xl">{tx('Resumen del historial de cada persona en los estudios donde está vinculada (QDA, RATA, JAR, CATA, Ranking, TDS, TCATA y pruebas de diferencia). Tocá un encabezado para ordenar y un nombre para ver su ficha.')}</p>
      <div className="flex flex-wrap items-center gap-3 mb-3">
        <span className="text-sm text-gray-500" data-progreso-desempeno>{listos < conHist.length ? tx('Calculando {0} de {1} estudios…', listos, conHist.length) : tx('{0} estudios analizados', conHist.length)}</span>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={soloActivos} onChange={e => setSoloActivos(e.target.checked)} />{tx('Solo activos')}</label>
        <button onClick={() => descargar('desempeno_panel.csv', aCSV(filas.flatMap(f => csvHistorial(f.p.nombre, f.hist)), COLS_HIST, ';', true))} className={btn + ' bg-gray-100 text-sm ml-auto'} data-csv-panel>{tx('Descargar CSV')}</button>
      </div>
      {!filas.length ? <p className="text-gray-500 border-2 border-dashed rounded-xl p-8 text-center">{tx('Nadie está vinculado a un estudio todavía. Se hace en cada estudio, en Configuración → ¿Quién es quién?')}</p> : (
        <div className="overflow-x-auto"><table className="text-sm w-full" data-tabla-panel>
          <thead className="bg-gray-50 text-gray-600"><tr><Th k="nombre" izq>{tx('Nombre')}</Th><th className="p-2 text-left">{tx('Grupo')}</th><Th k="estudios">{tx('Estudios')}</Th>
            <Th k="acuerdo">{tx('Acuerdo')}</Th><Th k="tendencia">{tx('Tendencia')}</Th><Th k="discrimina">{tx('Discriminación')}</Th><Th k="repetibilidad">{tx('Repetibilidad')}</Th><Th k="aciertos">{tx('Aciertos')}</Th><th className="p-2 text-left">{tx('Último estudio')}</th></tr></thead>
          <tbody>{ordenadas.map(({ p, R }) => (
            <tr key={p.id} className={`border-t ${p.activo === false ? 'text-gray-400' : ''}`} data-fila-panel={p.nombre}>
              <td className="p-2"><button onClick={() => abrir(p.id)} className="text-purple-700 hover:underline font-medium text-left">{p.nombre}</button></td>
              <td className="p-2">{p.grupo ? txSiHay(p.grupo) : '—'}</td>
              <td className="p-2 text-center">{R.estudios}</td>
              {celda('acuerdo', R.acuerdo)}
              <td className="p-2 text-center">{R.tendencia == null ? <span className="text-gray-300">—</span> : R.tendencia > 0.05 ? <span className="text-emerald-700 font-semibold">{tx('↑ mejora')}</span> : R.tendencia < -0.05 ? <span className="text-amber-700 font-semibold">{tx('↓ baja')}</span> : <span className="text-gray-500">{tx('= estable')}</span>}</td>
              {celda('discrimina', R.discrimina)}
              {celda('repetibilidad', R.repetibilidad)}
              {celda('aciertos', R.aciertos && R.aciertos.n ? R.aciertos.x / R.aciertos.n : null, R.aciertos ? tx('{0} de {1}', R.aciertos.x, R.aciertos.n) : '')}
              <td className="p-2 text-xs">{R.alertasUltimo.length ? <span className="text-amber-700 font-semibold">⚠ {R.alertasUltimo.map(txSiHay).join(', ')}</span> : R.estudios ? <span className="text-gray-400">{tx('sin alertas')}</span> : ''}</td>
            </tr>))}</tbody>
        </table></div>)}
      <AyudaMedidas />
    </div>);
}

export const AyudaMedidas = () => (
  <details className="mt-4 text-xs text-gray-600 max-w-3xl">
    <summary className="cursor-pointer font-semibold text-gray-700">{tx('Cómo se calcula cada medida')}</summary>
    <ul className="list-disc ml-5 mt-2 space-y-1">
      <li><b>{tx('Acuerdo con el panel:')}</b> {tx('correlación con el resto del panel, sin la persona (1 = igual que el resto; menos de 0,5 avisa). En QDA, RATA y JAR, con sus medias por producto y atributo; en CATA, con la proporción de citación de cada término; en Ranking, con el rango medio de cada producto (Spearman); en TDS y TCATA, con las curvas de cada producto (tiempo estandarizado).')}</li>
      <li><b>{tx('Discriminación (QDA, RATA y JAR con repeticiones):')}</b> {tx('en qué parte de los atributos sus puntajes separan los productos (ANOVA con sus repeticiones, p ≤ 0,05). Menos del 25 % avisa.')}</li>
      <li><b>{tx('Repetibilidad (con repeticiones):')}</b> {tx('su error entre repeticiones comparado con la mediana del panel en ese estudio: 1 = igual, más bajo es mejor, más de 1,75 avisa.')}</li>
      <li><b>{tx('Aciertos:')}</b> {tx('respuestas correctas en triangulares, dúo-trío, tétradas e igual-diferente.')}</li>
      <li><b>{tx('Tendencia:')}</b> {tx('con 4 estudios o más, compara su acuerdo medio en la segunda mitad de sus estudios con el de la primera.')}</li>
    </ul>
  </details>);


// Pedido de borrado de datos (lo promete el consentimiento informado): borra las respuestas y el progreso de la
// persona en todos los estudios donde está vinculada, deja constancia en su ficha y descarga una constancia en texto.
function BorrarDatosPersona({ p, estudios, cerrar, listo }) {
  const [quitarFicha, setQuitarFicha] = useState(false);
  const [txt, setTxt] = useState('');
  const [estado, setEstado] = useState(null);   // null | 'borrando' | { filas, errores }
  const vinc = Object.entries(p.estudios || {}).map(([eid, V]) => ({ eid, V, est: (estudios || []).find(e => e.id === eid) }));
  const palabra = tx('BORRAR');
  const constancia = (filas, fecha) => [
    tx('Constancia de borrado de datos personales'), '',
    `${tx('Persona')}: ${p.nombre}`, `${tx('Fecha')}: ${new Date(fecha).toLocaleString(loc())}`, `${tx('Hecho por')}: ${datos.emailActual() || ''}`, '',
    tx('Se borraron sus respuestas y su progreso (incluido el registro de consentimiento) en:'),
    ...filas.map(f => `- ${f.nombre} (${f.V}): ${f.error ? tx('NO SE PUDO BORRAR ({0})', f.error) : tx('{0} respuestas', f.n)}`), '',
    quitarFicha ? tx('También se borró su ficha del fichero de panelistas.') : tx('Su ficha queda en el fichero, sin vínculos con estos estudios.'),
    tx('Las copias descargadas antes (CSV, informes, respaldos en GitHub) no se modifican: si existen, hay que borrarlas a mano.'),
  ].join('\n');
  const borrar = async () => {
    setEstado('borrando'); const fecha = new Date().toISOString(), filas = [];
    for (const { eid, V, est } of vinc) {
      try { filas.push({ eid, V, nombre: est ? est.nombre : eid, n: await datos.borrarDatosPanelista(eid, V) }); cacheDesemp.delete(eid); }
      catch (e) { filas.push({ eid, V, nombre: est ? est.nombre : eid, error: textoError(e) }); }
    }
    const errores = filas.filter(f => f.error);
    try {
      if (quitarFicha && !errores.length) await datos.borrarPersona(p.id);
      else await datos.anotarBaja(p.id, { fecha, por: datos.emailActual() || '', estudios: filas.filter(f => !f.error).map(f => ({ eid: f.eid, nombre: f.nombre, V: f.V, respuestas: f.n })) });
    } catch (e) { errores.push({ error: textoError(e) }); }
    descargar(`constancia_borrado_${normNombre(p.nombre).replace(/[^a-z0-9]+/g, '_') || 'persona'}_${fecha.slice(0, 10)}.txt`, constancia(filas, fecha));
    setEstado({ filas, errores });
  };
  if (estado && estado !== 'borrando') return (
    <div className={`rounded-xl border p-4 mb-5 ${estado.errores.length ? 'border-amber-300 bg-amber-50' : 'border-emerald-300 bg-emerald-50'}`} data-borrado-hecho>
      <p className="font-bold text-gray-800 mb-1">{estado.errores.length ? tx('El borrado quedó incompleto') : tx('Datos borrados')}</p>
      <ul className="text-sm text-gray-700 list-disc ml-5">{estado.filas.map(f => <li key={f.eid}>{f.nombre} ({f.V}): {f.error ? <span className="text-red-700">{tx('no se pudo borrar: {0}', f.error)}</span> : tx('{0} respuestas', f.n)}</li>)}</ul>
      <p className="text-xs text-gray-500 mt-2">{tx('Se descargó una constancia en texto. Las copias descargadas antes (CSV, informes, respaldos en GitHub) no se modifican.')}</p>
      <button onClick={() => listo(quitarFicha && !estado.errores.length)} className={btn + ' bg-white border mt-3 text-sm'}>{tx('Listo')}</button>
    </div>);
  return (
    <div className="rounded-xl border-2 border-red-200 bg-red-50/60 p-4 mb-5" data-borrar-datos>
      <h3 className="font-bold text-red-800 mb-1">{tx('Borrar los datos de esta persona')}</h3>
      <p className="text-sm text-gray-700 mb-3">{tx('Para cuando la persona pide que se borren sus respuestas. Se borran sus respuestas y su progreso (con su nombre y el registro del consentimiento) en todos los estudios donde está vinculada, aunque estén cerrados. Los resultados de esos estudios se recalculan sin ella. No se puede deshacer.')}</p>
      {vinc.length ? <ul className="text-sm text-gray-800 mb-3 list-disc ml-5">{vinc.map(({ eid, V, est }) => <li key={eid}><b>{est ? est.nombre : eid}</b> <span className="font-mono text-gray-500">({V})</span></li>)}</ul>
        : <p className="text-sm text-amber-800 mb-3">{tx('No está vinculada a ningún estudio: no hay respuestas que borrar. Si participó, vinculala primero en cada estudio (Configuración → ¿Quién es quién?).')}</p>}
      <label className="flex items-start gap-2 text-sm text-gray-700 mb-3"><input type="checkbox" className="mt-1" checked={quitarFicha} onChange={e => setQuitarFicha(e.target.checked)} data-quitar-ficha />
        <span>{tx('Borrar también su ficha (nombre, contacto y notas). Si no, la ficha queda con la anotación del borrado.')}</span></label>
      <p className="text-sm text-gray-700">{tx('Para confirmar, escribí')} <b>{palabra}</b>:</p>
      <div className="flex flex-wrap gap-2 mt-1">
        <input className={inp + ' max-w-[12rem]'} value={txt} onChange={e => setTxt(e.target.value)} placeholder={palabra} data-confirmar-borrado />
        <button onClick={borrar} disabled={estado === 'borrando' || !vinc.length && !quitarFicha || ![palabra, 'BORRAR'].includes(txt.trim().toUpperCase())} className={btn + ' bg-red-600 hover:bg-red-700 text-white disabled:opacity-40'} data-borrar-datos-si>
          {estado === 'borrando' ? tx('Borrando…') : tx('Borrar sus datos')}</button>
        <button onClick={cerrar} className={btn + ' bg-gray-100'}>{tx('Cancelar')}</button>
      </div>
    </div>);
}

export function PersonaFichero({ id, rol, volver, abrirEstudio }) {
  const [p, setP] = useState(null);
  const [estudios, setEstudios] = useState(null);
  const [desemp, setDesemp] = useState({});
  const [editando, setEditando] = useState(false);
  const [borrar, setBorrar] = useState(false);
  const [borrarDatos, setBorrarDatos] = useState(false);
  const [msg, setMsg] = useState(null);
  const cargar = async () => {
    try {
      const lista = await datos.fichero(rol === 'super'); const x = lista.find(q => q.id === id) || null; setP(x);
      if (!x) return;
      const ids = Object.keys(x.estudios || {});
      const ests = (await Promise.all(ids.map(e => datos.leerEstudio(e).then(est => ({ ...est, id: e })).catch(() => null)))).filter(Boolean);
      setEstudios(ests.sort((a, b) => String(b.creado || '').localeCompare(String(a.creado || ''))));
      ests.filter(est => TECNICAS_HISTORIAL.includes(est.tecnica)).forEach(est => desempenoDe(est).then(d => setDesemp(m => ({ ...m, [est.id]: d }))).catch(() => setDesemp(m => ({ ...m, [est.id]: { error: true } }))));
    } catch (e) { setMsg({ t: 'error', m: errorFichero(e) }); setP(false); }
  };
  useEffect(() => { cargar(); }, [id]);
  if (p === null) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando…')}</p></div>;
  if (p === false || !p) return <div><Mensaje msg={msg}/><button onClick={volver} className="text-purple-700 hover:underline">{tx('← Fichero')}</button><p className="text-gray-500 mt-3">{tx('No se encontró la persona.')}</p></div>;
  const hist = historialPersona(p, estudios, desemp), R = resumenPersona(hist.filter(h => h.d)), MED = medidasHist();
  const serie = med => hist.filter(h => h.d && h.d.porV[h.V] && med.f(h.d.porV[h.V]) != null)
    .map(h => ({ y: med.f(h.d.porV[h.V]), panel: h.d.panel.medianas[med.k], fecha: fechaCorta(h.est), tecnica: tecnicaCorta(h.est.tecnica), nombre: h.est.nombre }));
  const graficos = MED.filter(m => m.k !== 'aciertos').map(m => [m, serie(m)]).filter(([, pts]) => pts.length >= 2);
  const calculando = (estudios || []).some(e => TECNICAS_HISTORIAL.includes(e.tecnica) && !desemp[e.id]);
  return (
    <div data-ficha-persona>
      <button onClick={volver} className="text-sm text-purple-700 hover:underline mb-2">{tx('← Fichero')}</button>
      <Mensaje msg={msg}/>
      {editando ? <div className="border rounded-2xl p-4 mb-4"><FormPersona inicial={p} cancelar={() => setEditando(false)}
          guardar={async x => { try { await datos.guardarPersona({ ...x, id }); setEditando(false); cargar(); } catch (e) { setMsg({ t: 'error', m: errorFichero(e) }); } }} /></div>
        : <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="text-2xl font-bold text-gray-800">{p.nombre} {p.activo === false && <span className="text-sm font-normal text-gray-400">{tx('(inactivo)')}</span>}</h2>
              <p className="text-sm text-gray-600">{[p.grupo && txSiHay(p.grupo), p.email, p.telefono].filter(Boolean).join(' · ') || tx('Sin datos de contacto')}</p>
              {p.notas && <p className="text-sm text-gray-500 mt-1 whitespace-pre-line">{p.notas}</p>}
              {rol === 'super' && p.dueno && <p className="text-xs text-gray-400 mt-1">{tx('Cargada por')} {p.dueno}</p>}
            </div>
            <div className="flex gap-2 text-sm">
              <button onClick={() => setEditando(true)} className={btn + ' bg-gray-100'}>{tx('Editar')}</button>
              {borrar ? <span className="flex items-center gap-2"><span className="text-red-700">{tx('¿Borrar del fichero? (sus respuestas en los estudios quedan)')}</span>
                  <button onClick={async () => { try { await datos.borrarPersona(id); volver(); } catch (e) { setMsg({ t: 'error', m: errorFichero(e) }); } }} className={btn + ' bg-red-600 text-white'}>{tx('Sí, borrar')}</button>
                  <button onClick={() => setBorrar(false)} className={btn + ' bg-gray-100'}>{tx('No')}</button></span>
                : <button onClick={() => setBorrar(true)} className={btn + ' bg-red-50 text-red-700'}>{tx('Quitar del fichero')}</button>}
              {!borrar && <button onClick={() => setBorrarDatos(true)} className={btn + ' bg-red-50 text-red-700'} data-abrir-borrar-datos>{tx('Borrar sus datos…')}</button>}
            </div>
          </div>}
      {borrarDatos && <BorrarDatosPersona p={p} estudios={estudios} cerrar={() => setBorrarDatos(false)}
        listo={sinFicha => { setBorrarDatos(false); if (sinFicha) volver(); else { setDesemp({}); cargar(); } }} />}
      {(p.bajas || []).length > 0 && <div className="rounded-lg bg-gray-50 border px-3 py-2 mb-4 text-xs text-gray-600" data-bajas>
        {p.bajas.map((b, i) => <p key={i}>🗑 {tx('Datos borrados a pedido el {0}', new Date(b.fecha).toLocaleString(loc()))}: {(b.estudios || []).map(e => `${e.nombre} (${e.V}, ${tx('{0} respuestas', e.respuestas)})`).join('; ') || tx('sin estudios')}</p>)}
      </div>}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-5" data-resumen-persona>
        <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">{tx('Estudios')}</p><p className="text-2xl font-black">{(estudios || []).length}</p></div>
        <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">{tx('Acuerdo medio con el panel')}</p><p className="text-2xl font-black">{R.acuerdo != null ? fmt(R.acuerdo) : '—'}</p>
          <p className="text-xs text-gray-400">{R.tendencia == null ? tx('correlación: 1 = igual que el resto') : R.tendencia > 0.05 ? tx('↑ mejora en sus últimos estudios') : R.tendencia < -0.05 ? tx('↓ baja en sus últimos estudios') : tx('= estable')}</p></div>
        <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">{tx('Discriminación media')}</p><p className="text-2xl font-black">{R.discrimina != null ? pct(R.discrimina) : '—'}</p><p className="text-xs text-gray-400">{tx('de los atributos (con repeticiones)')}</p></div>
        <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">{tx('Repetibilidad media')}</p><p className="text-2xl font-black">{R.repetibilidad != null ? '× ' + fmt(R.repetibilidad) : '—'}</p><p className="text-xs text-gray-400">{tx('la mediana del panel = 1')}</p></div>
        <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">{tx('Aciertos en pruebas de diferencia')}</p><p className="text-2xl font-black">{R.aciertos ? tx('{0} de {1}', R.aciertos.x, R.aciertos.n) : '—'}</p></div>
      </div>
      {graficos.length > 0 && <div className={`grid gap-3 mb-5 ${graficos.length > 1 ? 'lg:grid-cols-2' : ''}`} data-evolucion>
        {graficos.map(([m, pts]) => <GraficoEvolucion key={m.k} med={m} puntos={pts} />)}
      </div>}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <h3 className="font-bold text-gray-800">{tx('Historial')} {calculando && <span className="font-normal text-sm text-gray-400">{tx('calculando…')}</span>}</h3>
        {hist.length > 0 && <button onClick={() => descargar(`historial_${normNombre(p.nombre).replace(/\s+/g, '_') || 'panelista'}.csv`, aCSV(csvHistorial(p.nombre, hist), COLS_HIST, ';', true))} className={btn + ' bg-gray-100 text-sm'} data-csv-historial>{tx('Descargar CSV')}</button>}
      </div>
      {!estudios ? <p className="text-gray-500">{tx('Cargando estudios…')}</p> : !estudios.length ? <p className="text-gray-500 text-sm">{tx('Todavía no está vinculada a ningún estudio. Se hace en cada estudio, en Configuración → ¿Quién es quién?')}</p> : (
        <div className="overflow-x-auto"><table className="text-sm w-full" data-historial>
          <thead className="bg-gray-50 text-gray-600"><tr><th className="p-2 text-left">{tx('Estudio')}</th><th className="p-2 text-left">{tx('Técnica')}</th><th className="p-2">{tx('Número')}</th><th className="p-2">{tx('Evaluó')}</th>
            {MED.map(m => <th key={m.k} className="p-2">{m.t}</th>)}</tr></thead>
          <tbody>{[...hist].reverse().map(({ est: e, V, d: d0 }) => { const d = desemp[e.id], m = d0 && d0.porV[V], soporta = TECNICAS_HISTORIAL.includes(e.tecnica); return (<React.Fragment key={e.id}>
            <tr className="border-t align-top">
              <td className="p-2"><button onClick={() => abrirEstudio(e.id)} className="text-purple-700 hover:underline text-left font-medium">{e.nombre}</button><div className="text-xs text-gray-400">{e.creado ? new Date(e.creado).toLocaleDateString(loc()) : ''}</div></td>
              <td className="p-2"><span className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full ${(TECNICAS[e.tecnica] || TECNICAS.descriptiva).color}`}><IconoTecnica k={e.tecnica} className="w-3.5 h-3.5" />{tecnicaCorta(e.tecnica)}</span></td>
              <td className="p-2 text-center font-mono">{V}</td>
              <td className="p-2 text-center">{!soporta ? '—' : d ? (d.error ? '—' : tx('{0} de {1}', m ? m.evaluaciones : 0, d.esperadas(V))) : '…'}</td>
              {!soporta ? <td colSpan={MED.length} className="p-2 text-xs text-gray-400">{tx('Sin medidas de desempeño para esta técnica.')}</td>
                : !d ? <td colSpan={MED.length} className="p-2 text-xs text-gray-400">{tx('calculando…')}</td>
                : d.error ? <td colSpan={MED.length} className="p-2 text-xs text-gray-400">{tx('no se pudo leer')}</td>
                : MED.map(med => <CeldaMedida key={med.k} med={med} m={m} d={d} />)}
            </tr>
            {m && m.alertas.length > 0 && <tr><td colSpan={4 + MED.length} className="px-2 pb-2 text-xs text-amber-700 font-semibold">⚠ {m.alertas.map(txSiHay).join(', ')}</td></tr>}
          </React.Fragment>); })}</tbody>
        </table></div>)}
      <AyudaMedidas />
    </div>);
}

// en cada estudio: qué persona del fichero fue cada número
export function QuienEsQuien({ eid, est, rol }) {
  const [lista, setLista] = useState(null);
  const [nombres, setNombres] = useState({});
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const cargar = () => Promise.all([datos.fichero(rol === 'super'), datos.nombresPanelistas(eid).catch(() => ({}))])
    .then(([l, n]) => { setLista(l); setNombres(n); }).catch(e => { setLista([]); setMsg({ t: 'error', m: errorFichero(e) }); });
  useEffect(() => { cargar(); }, [eid]);
  if (!lista) return <section><h3 className="font-bold text-gray-800 mb-2">{tx('¿Quién es quién?')}</h3><p className="text-gray-500 text-sm">{tx('Cargando el fichero…')}</p></section>;
  const deV = Object.fromEntries(lista.filter(p => p.estudios && p.estudios[eid]).map(p => [p.estudios[eid], p]));
  const asignar = async (V, pid) => { setMsg(null); try { await datos.asignarPersona(eid, V, pid || null, deV[V] ? deV[V].id : null); await cargar(); } catch (e) { setMsg({ t: 'error', m: errorFichero(e) }); } };
  const conNombre = est.panelistas.filter(V => nombres[V] && !deV[V]);
  const vincular = async () => {
    setOcupado(true); setMsg(null);
    try {
      let n = 0, nuevos = 0;
      const usados = new Set(Object.values(deV).map(p => p.id));
      for (const V of conNombre) {
        let p = lista.find(q => normNombre(q.nombre) === normNombre(nombres[V]) && !usados.has(q.id) && !(q.estudios && q.estudios[eid]));
        let pid = p && p.id;
        if (!pid) { pid = await datos.guardarPersona({ nombre: nombres[V] }); nuevos++; }
        usados.add(pid); await datos.asignarPersona(eid, V, pid, null); n++;
      }
      setMsg({ t: 'ok', m: (n === 1 ? tx('Se vinculó 1 panelista') : tx('Se vincularon {0} panelistas', n)) + (nuevos ? (nuevos === 1 ? tx(' (1 se agregó al fichero)') : tx(' ({0} se agregaron al fichero)', nuevos)) : '') + '.' }); await cargar();
    } catch (e) { setMsg({ t: 'error', m: errorFichero(e) }); }
    setOcupado(false);
  };
  const ordenados = [...lista].filter(p => p.activo !== false || Object.values(deV).includes(p)).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  return (
    <section data-quien-es-quien>
      <h3 className="font-bold text-gray-800 mb-1">{tx('¿Quién es quién?')} <span className="font-normal text-gray-500 text-sm">{tx('(fichero de panelistas)')}</span></h3>
      <p className="text-sm text-gray-600 mb-3">{tx('Indicá qué persona del fichero fue cada número. Sirve para su historial y su desempeño; los panelistas no lo ven.')}</p>
      <Mensaje msg={msg}/>
      {conNombre.length > 0 && <button onClick={vincular} disabled={ocupado} className={btn + ' bg-purple-100 hover:bg-purple-200 text-purple-800 mb-3'} data-vincular-nombres>
        {ocupado ? tx('Vinculando…') : tx('Vincular por el nombre que escribieron ({0})', conNombre.length)}</button>}
      {!lista.length && !conNombre.length ? <p className="text-sm text-gray-500">{tx('El fichero está vacío: cargá personas en')} <b>{tx('Panelistas')}</b> {tx('(arriba).')}</p> : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {est.panelistas.map(V => (
            <label key={V} className="flex items-center gap-2 text-sm border rounded-lg px-2 py-1.5" data-asignar={V}>
              <b className="w-10 font-mono">{V}</b>
              <select value={deV[V] ? deV[V].id : ''} onChange={e => asignar(V, e.target.value)} className="flex-1 min-w-0 border rounded px-1 py-1 bg-white">
                <option value="">{nombres[V] ? tx('— (escribió “{0}”)', nombres[V]) : tx('— sin asignar —')}</option>
                {ordenados.map(p => <option key={p.id} value={p.id} disabled={!!(p.estudios && p.estudios[eid] && p.estudios[eid] !== V)}>{p.nombre}{p.estudios && p.estudios[eid] && p.estudios[eid] !== V ? tx(' (es {0})', p.estudios[eid]) : ''}</option>)}
              </select>
            </label>))}
        </div>)}
    </section>);
}

// desempeño del panel en QDA y RATA (dentro de Análisis en vivo)
export function AnalisisConDesempeno({ eid, est, priv, rol }) {
  const [ver, setVer] = useState('panel');
  return (<div>
    <div className="inline-flex rounded-lg bg-gray-100 p-1 text-sm mb-4">
      {[['panel', tx('Resultados del panel')], ['desempeno', tx('Desempeño de los panelistas')]].map(([k, t]) => <button key={k} onClick={() => setVer(k)} data-ver={k}
        className={`px-3 py-1 rounded-md font-semibold ${ver === k ? 'bg-white shadow text-purple-700' : 'text-gray-600'}`}>{t}</button>)}
    </div>
    {ver === 'panel' ? <Analisis eid={eid} est={est} priv={priv} /> : <DesempenoPanel eid={eid} est={est} priv={priv} rol={rol} />}
  </div>);
}
export function DesempenoPanel({ eid, est, priv, rol }) {
  const [resp, setResp] = useState(null);
  const [personas, setPersonas] = useState({});
  const [msg, setMsg] = useState(null);
  const [atr, setAtr] = useState('');
  useEffect(() => datos.observarRespuestas(eid, setResp, e => setMsg({ t: 'error', m: textoError(e) })), [eid]);
  useEffect(() => { Promise.all([datos.fichero(rol === 'super').catch(() => []), datos.nombresPanelistas(eid).catch(() => ({}))]).then(([l, n]) => {
    const m = { ...n }; l.forEach(p => { if (p.estudios && p.estudios[eid]) m[p.estudios[eid]] = p.nombre; }); setPersonas(m); }); }, [eid]);
  const D = useMemo(() => (resp ? desempenoPanel(filasResultados(est, priv, resp), est.atributos) : null), [resp]);
  if (!D) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando…')}</p></div>;
  if (!D.panelistas.length) return <p className="text-gray-500 border-2 border-dashed rounded-xl p-8 text-center">{tx('Todavía no hay evaluaciones.')}</p>;
  const f2 = x => (x == null ? '—' : x.toFixed(2).replace('.', decSep()));
  const colorR = r => (r == null ? '' : r >= 0.7 ? 'bg-emerald-100 text-emerald-900' : r >= 0.5 ? 'bg-amber-50 text-amber-900' : 'bg-red-100 text-red-900');
  const colorP = p => (p == null ? '' : p <= 0.05 ? 'bg-emerald-100 text-emerald-900' : p <= 0.2 ? 'bg-amber-50 text-amber-900' : 'bg-gray-50 text-gray-500');
  return (
    <div className="space-y-5" data-desempeno>
      <Mensaje msg={msg}/>
      {!D.conReps && <p className="text-sm bg-sky-50 text-sky-900 rounded-lg p-3">{tx('Este estudio no tiene repeticiones: se puede medir el')} <b>{tx('acuerdo')}</b> {tx('de cada panelista con el panel, pero no su discriminación ni su repetibilidad (para eso, cada panelista tiene que probar cada producto al menos dos veces).')}</p>}
      <table className="text-sm" data-tabla-desempeno>
        <thead className="bg-gray-50 text-gray-600"><tr><th className="p-2 text-left">{tx('Panelista')}</th><th className="p-2">{tx('Evaluaciones')}</th><th className="p-2">{tx('Acuerdo (r)')}</th>{D.conReps && <><th className="p-2">{tx('Discrimina')}</th><th className="p-2">{tx('Repetibilidad')}</th></>}<th className="p-2 text-left">{tx('Atención')}</th></tr></thead>
        <tbody>{D.panelistas.map(V => { const R = D.res[V]; return (
          <tr key={V} className="border-t">
            <td className="p-2"><b className="font-mono">{V}</b> {personas[V] && <span className="text-gray-600">· {personas[V]}</span>}</td>
            <td className="p-2 text-center">{R.evaluaciones}</td>
            <td className={`p-2 text-center font-semibold ${colorR(R.acuerdo)}`}>{f2(R.acuerdo)}</td>
            {D.conReps && <><td className="p-2 text-center">{R.discrimina == null ? '—' : pct(R.discrimina)}</td>
              <td className={`p-2 text-center ${R.repetibilidad > 1.75 ? 'bg-red-100 text-red-900' : ''}`}>{f2(R.repetibilidad)}</td></>}
            <td className="p-2 text-xs text-amber-800 font-semibold">{R.alertas.map(txSiHay).join(', ')}</td>
          </tr>); })}</tbody>
      </table>
      <div>
        <div className="flex items-center gap-2 mb-2"><h3 className="font-bold text-gray-800">{tx('Por atributo')}</h3>
          <select value={atr} onChange={e => setAtr(e.target.value)} className="border rounded px-2 py-1 text-sm"><option value="">{tx('Acuerdo en todos los atributos')}</option>{est.atributos.map(a => <option key={a}>{a}</option>)}</select></div>
        {!atr ? (
          <div className="overflow-x-auto"><table className="text-xs">
            <thead><tr><th className="p-1 text-left">{tx('Atributo')}</th>{D.panelistas.map(V => <th key={V} className="p-1 font-mono">{V}</th>)}</tr></thead>
            <tbody>{est.atributos.map(a => <tr key={a}><td className="p-1 pr-3 whitespace-nowrap">{a}</td>{D.panelistas.map(V => { const r = D.res[V].porAtr[a].r; return <td key={V} className={`p-1 text-center rounded ${colorR(r)}`}>{f2(r)}</td>; })}</tr>)}</tbody>
          </table></div>
        ) : (
          <table className="text-sm"><thead className="bg-gray-50 text-gray-600"><tr><th className="p-2 text-left">{tx('Panelista')}</th><th className="p-2">{tx('Acuerdo (r)')}</th>{D.conReps && <><th className="p-2">F</th><th className="p-2">p</th><th className="p-2">{tx('MSE')}</th></>}</tr></thead>
            <tbody>{D.panelistas.map(V => { const x = D.res[V].porAtr[atr]; return <tr key={V} className="border-t"><td className="p-2 font-mono">{V}</td><td className={`p-2 text-center ${colorR(x.r)}`}>{f2(x.r)}</td>
              {D.conReps && <><td className="p-2 text-center">{f2(x.F)}</td><td className={`p-2 text-center ${colorP(x.p)}`}>{fP(x.p)}</td><td className="p-2 text-center">{f2(x.mse)}</td></>}</tr>; })}</tbody></table>)}
      </div>
      <p className="text-xs text-gray-500">{tx('Acuerdo: correlación entre las medias por producto del panelista y las del resto del panel (verde ≥ 0,7; rojo < 0,5). Discrimina: porcentaje de atributos en que sus puntajes separan los productos')}
        {tx('(ANOVA de un factor con sus repeticiones, p ≤ 0,05). Repetibilidad: su cuadrado medio del error dividido por la mediana del panel (1 = como el panel; más de 1,75 = poco repetible). Mismo enfoque que PanelCheck y SensoMineR::panelperf.')}</p>
    </div>);
}
