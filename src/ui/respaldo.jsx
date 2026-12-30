// Respaldo en GitHub, descarga de todos los estudios y pestaña Resultados.
import React, { useState, useEffect } from 'react';
import * as datos from 'datos';
import { ordenNatural } from '../diseno.js';
import { GUSTO } from '../cata.js';
import { tipoPregunta, nombreTecnica } from '../tecnicas.js';
import { intervalos } from '../temporal.js';
import { parametros } from '../ti.js';
import { configGithub, guardarConfigGithub, probarGithub, subirAGithub } from '../github.js';
import { tx, loc } from '../i18n.js';
import { Mensaje, aCSV, btn, descargar, filasResultados, inp, textoError } from './comun.jsx';
import { COLS_TRIANGULAR, filasTriangular } from './triangular.jsx';
import { columnasResultados } from './analisis.jsx';
import { BotonShiny } from './flash.jsx';
import { columnasFormulario, filasFormulario } from './formulario.jsx';
import { COLS_TEMPORAL, esTemporal, filasTemporal, r2 } from './temporal.jsx';
import { COLS_RANKING, filasRanking } from './ranking.jsx';
import { COLS_TI, filasTI } from './ti.jsx';
import { COLS_DIF, esDiferencia, filasDiferencia } from './diferencia.jsx';

// ---- respaldo de un estudio en GitHub: una carpeta con README.md (qué es el estudio), los datos y una copia completa
export const slugCarpeta = e => `${nombreArchivo(e.nombre).toLowerCase()}-${e.id.slice(0, 6)}`;
export async function armarRespaldo(e) {
  const [priv, resp, nombres] = await Promise.all([datos.disenoPrivado(e.id), datos.respuestasEstudio(e.id), datos.nombresPanelistas(e.id).catch(() => ({}))]);
  const perf = e.cuestionario ? await datos.perfilesEstudio(e.id).catch(() => []) : [];
  let filas, cols;
  if (e.tecnica === 'formulario') ({ filas, cols } = filasFormulario(e, resp));
  else if (e.tecnica === 'ranking') { filas = filasRanking(e, priv, resp, nombres); cols = COLS_RANKING(e); } else if (e.tecnica === 'ti') { filas = filasTI(e, priv, resp, nombres); cols = COLS_TI(e); } else if (esTemporal(e.tecnica)) { filas = filasTemporal(e, priv, resp, nombres); cols = COLS_TEMPORAL(e); } else if (esDiferencia(e.tecnica)) { filas = filasDiferencia(e, priv, resp, nombres); cols = COLS_DIF; }
  else if (e.tecnica === 'triangular') { filas = filasTriangular(e, priv, resp, nombres); cols = COLS_TRIANGULAR; }
  else if (['descriptiva', 'rata', 'cata', 'concurso'].includes(e.tecnica)) { filas = filasResultados(e, priv, resp, nombres); cols = columnasResultados(e); }
  else {
    const prod = {}; priv.filas.forEach(f => { prod[`${f.Sesion}|${f.Valuador}|${f.Orden}`] = f; });
    const claves = [...new Set(resp.flatMap(r => Object.keys(r.valores || {})))].sort();
    filas = resp.map(r => { const f = prod[`${r.Sesion}|${r.Valuador}|${r.Orden}`] || {};
      return { Estudio: e.nombre, Sesion: r.Sesion, Valuador: r.Valuador, Nombre: nombres[r.Valuador] || '', Orden: r.Orden, CodigoProducto: r.CodigoProducto,
        NombreProducto: f.NombreProducto || '', Rep: f.Rep || '', timestamp: r.ts, ...Object.fromEntries(claves.map(k => [k, textoValor((r.valores || {})[k])])) }; });
    cols = ['Estudio', 'Sesion', 'Valuador', 'Nombre', 'Orden', 'CodigoProducto', 'NombreProducto', 'Rep', 'timestamp', ...claves];
  }
  const diseno = [...priv.filas].sort((a, b) => ordenNatural(a.Sesion, b.Sesion) || ordenNatural(a.Valuador, b.Valuador) || a.Orden - b.Orden)
    .map(f => ({ Sesion: f.Sesion, Valuador: f.Valuador, Nombre: nombres[f.Valuador] || '', Orden: f.Orden, CodigoProducto: f.CodigoProducto, NombreProducto: f.NombreProducto, Rep: f.Rep }));
  const P = priv.parametros || {};
  const vinos = P.vinos || [...new Set(priv.filas.map(f => f.NombreProducto))];
  const hoy = new Date();
  const fecha = d => (d ? new Date(d).toLocaleDateString(loc()) : '—');
  const bloque = (...l) => l.filter(x => x != null && x !== false && x !== '').join('\n');
  const md = [
    `# ${e.nombre}`,
    e.descripcion || '',
    bloque('| | |', '|---|---|',
      `| Técnica | ${nombreTecnica(e.tecnica)} |`,
      `| Estado | ${e.activo ? 'Activo' : 'Cerrado'}${e.carpeta ? ` · archivado en “${e.carpeta}”` : ''} |`,
      `| Creado | ${fecha(e.creado)}${e.dueno ? ` por ${e.dueno}` : ''} |`,
      e.tecnica !== 'formulario' && `| Sesiones | ${e.sesiones.length} |`, e.tecnica !== 'formulario' && `| Panelistas | ${e.panelistas.length}${Object.keys(nombres).length ? ` (${Object.keys(nombres).length} con nombre)` : ''} |`,
      e.tecnica !== 'formulario' && `| Muestras | ${vinos.length}${P.reps > 1 ? ` × ${P.reps} repeticiones` : ''} |`,
      `| Respuestas | ${resp.length} |`, e.cuestionario && `| Cuestionario del consumidor | ${perf.length} ${perf.length === 1 ? 'persona respondió' : 'personas respondieron'} |`,
      `| Respaldo | ${hoy.toLocaleString(loc())} |`),
    vinos.length ? `## Muestras\n\n${vinos.map(v => `- ${v}`).join('\n')}` : '',
    e.formulario ? `## Preguntas\n\n${e.formulario.preguntas.map(q => q.tipo === 'seccion' ? `**${q.titulo || 'Sección'}**` : `- ${q.titulo}${q.obligatoria ? ' *' : ''} (${tipoPregunta(q.tipo).toLowerCase()}${q.opciones ? ': ' + q.opciones.join(' / ') : q.filas ? ': ' + q.filas.join(' / ') : ''})`).join('\n')}` : '',
    e.atributos && e.atributos.length ? `## ${e.tecnica === 'concurso' ? 'Criterios de la ficha' : 'Atributos'}\n\n${e.atributos.map(a => `- ${a}`).join('\n')}` : '',
    P.pares ? `## Pares\n\n${P.pares.map((p, i) => `${i + 1}. ${p.a} vs ${p.b}`).join('\n')}` : '',
    e.cuestionario ? `## Cuestionario del consumidor\n\n${e.cuestionario.preguntas.map(q => `- ${q.texto}${q.opciones.length ? ` (${q.opciones.join(' / ')})` : ''}`).join('\n')}` : '',
    '## Archivos',
    bloque('- `respuestas.csv`: las respuestas (el mismo archivo de la pestaña Resultados; separador coma, para R).',
      '- `diseno.csv`: el orden de servicio (sesión, panelista, orden, código y producto).',
      perf.length && '- `cuestionario.csv`: respuestas al cuestionario del consumidor.',
      '- `respaldo.json`: copia completa del estudio (para restaurar o para otro análisis).',
      e.sorting && e.sorting.imagenes && '- `imagenes/`: las imágenes que agruparon los panelistas, con el nombre de cada producto.'),
    '_Generado por LibreSense · desarrollada por Aníbal Catania._',
  ].filter(Boolean).join('\n\n') + '\n';
  const carpeta = `estudios/${slugCarpeta(e)}`;
  const archivos = {
    [`${carpeta}/README.md`]: md,
    [`${carpeta}/respuestas.csv`]: aCSV(filas, cols, ',', false),
    [`${carpeta}/diseno.csv`]: aCSV(diseno, ['Sesion', 'Valuador', 'Nombre', 'Orden', 'CodigoProducto', 'NombreProducto', 'Rep'], ',', false),
    [`${carpeta}/respaldo.json`]: JSON.stringify({ app: 'LibreSense', fecha: hoy.toISOString(), estudio: e, diseno: priv, respuestas: resp, cuestionario: perf, nombres }, null, 1),
  };
  if (perf.length) archivos[`${carpeta}/cuestionario.csv`] = aCSV(perf.map(p => ({ Valuador: p.Valuador, Nombre: nombres[p.Valuador] || '', ...Object.fromEntries(e.cuestionario.preguntas.map(q => [q.texto, p.valores[q.id] || ''])) })),
    ['Valuador', 'Nombre', ...e.cuestionario.preguntas.map(q => q.texto)], ',', false);
  const resumen = { id: e.id, nombre: e.nombre, carpeta, tecnica: nombreTecnica(e.tecnica), descripcion: e.descripcion || '', creado: e.creado || '', dueno: e.dueno || '', respuestas: resp.length, respaldo: hoy.toISOString() };
  // Sorting con imágenes: se guardan como archivos (GitHub los recibe en base64)
  const ids = e.sorting && e.sorting.imagenes && priv.parametros && priv.parametros.imagenes;
  if (ids) for (const [v, id] of Object.entries(ids)) {
    const data = await datos.leerImagen(e.id, id).catch(() => null); const m = data && data.match(/^data:image\/(\w+)[^,]*;base64,(.*)$/);
    if (m) archivos[`${carpeta}/imagenes/${v.replace(/[\\/:*?"<>|#%]+/g, '_').slice(0, 60)}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`] = { base64: m[2] };
  }
  return { carpeta, archivos, resumen };
}
export const readmeGeneral = indice => ['# Respaldos de LibreSense', '', 'Una carpeta por estudio, con su README, las respuestas, el diseño y una copia completa. Este archivo se actualiza solo en cada respaldo.', '',
  '| Estudio | Técnica | Creado | Respuestas | Último respaldo |', '|---|---|---|---|---|',
  ...[...indice].sort((a, b) => String(b.respaldo).localeCompare(String(a.respaldo))).map(x =>
    `| [${x.nombre.replace(/\|/g, '/')}](${encodeURI(x.carpeta)}/) | ${x.tecnica} | ${x.creado ? new Date(x.creado).toLocaleDateString(loc()) : ''} | ${x.respuestas} | ${new Date(x.respaldo).toLocaleString(loc())} |`), ''].join('\n');

export function GuardarGithubDialogo({ estudio, cerrar, listo, irAConfig }) {
  const cfg = configGithub();
  const [estado, setEstado] = useState(cfg ? 'listo' : 'sinConfig');
  const [res, setRes] = useState(null);
  const [error, setError] = useState('');
  const subir = async () => {
    setEstado('subiendo'); setError('');
    try {
      const { carpeta, archivos, resumen } = await armarRespaldo(estudio);
      const r = await subirAGithub(cfg, archivos, tx('Respaldo: {0} ({1} respuestas)', estudio.nombre, resumen.respuestas),
        indice => { const nuevo = [...indice.filter(x => x.id !== estudio.id), resumen]; return { archivosExtra: { 'estudios.json': JSON.stringify(nuevo, null, 1), 'README.md': readmeGeneral(nuevo) } }; });
      const enlace = `${r.url}/tree/${r.rama}/${carpeta}`;
      await datos.actualizarEstudio(estudio.id, { github: { url: enlace, fecha: Date.now() } }).catch(() => {});
      setRes({ ...r, enlace, n: resumen.respuestas }); setEstado('hecho'); listo && listo();
    } catch (e) { setError(e.message || String(e)); setEstado('listo'); }
  };
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={cerrar}>
      <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md" onClick={e => e.stopPropagation()} role="dialog" aria-label={tx('Guardar en GitHub')}>
        <h3 className="text-lg font-bold text-gray-800 mb-2">{tx('📦 Guardar en GitHub:')} {estudio.nombre}</h3>
        {estado === 'sinConfig' && <>
          <p className="text-sm text-gray-700">{tx('Primero hay que conectar LibreSense con tu repositorio de respaldos (se hace una sola vez en cada computadora).')}</p>
          <div className="flex justify-end gap-2 mt-4"><button onClick={cerrar} className={btn + ' bg-gray-100'}>{tx('Cancelar')}</button>
            <button onClick={irAConfig} className={btn + ' bg-purple-600 text-white'}>{tx('Configurar GitHub')}</button></div>
        </>}
        {(estado === 'listo' || estado === 'subiendo') && <>
          <p className="text-sm text-gray-700">{tx('Se guarda en')} <b>{cfg.repo}</b>{tx(', en la carpeta')} <code className="text-xs bg-gray-100 px-1 rounded">estudios/{slugCarpeta(estudio)}</code>{tx(': un README con la descripción,')}
            {tx('la técnica y los datos del estudio, las respuestas y el diseño en CSV, y una copia completa. Si ya estaba guardado, se actualiza (GitHub conserva las versiones anteriores).')}</p>
          {estudio.github && <p className="text-xs text-gray-500 mt-2">{tx('Último respaldo:')} {new Date(estudio.github.fecha).toLocaleString(loc())}.</p>}
          {error && <p className="text-sm text-red-600 mt-3">{error}</p>}
          <div className="flex justify-end gap-2 mt-4"><button onClick={cerrar} className={btn + ' bg-gray-100'}>{tx('Cancelar')}</button>
            <button onClick={subir} disabled={estado === 'subiendo'} className={btn + ' bg-gray-900 hover:bg-black text-white'}>{estado === 'subiendo' ? tx('Guardando…') : tx('Guardar en GitHub')}</button></div>
        </>}
        {estado === 'hecho' && res && <>
          <p className="text-sm text-gray-700">{tx('Listo: se guardaron el estudio y sus {0} respuestas', res.n)}{res.privado ? tx(' en el repositorio privado') : ''}.</p>
          {!res.privado && <p className="text-sm text-amber-700 mt-2">{tx('⚠️ El repositorio es')} <b>{tx('público')}</b>{tx(': cualquiera puede ver estos datos. Conviene hacerlo privado en GitHub (Settings → Change visibility).')}</p>}
          <a href={res.enlace} target="_blank" rel="noopener" className="inline-block mt-3 text-purple-700 hover:underline text-sm" data-enlace-github>{tx('Ver la carpeta en GitHub ↗')}</a>
          <div className="flex justify-end mt-4"><button onClick={cerrar} className={btn + ' bg-gray-100'}>{tx('Cerrar')}</button></div>
        </>}
      </div>
    </div>
  );
}

// botón de respaldo dentro del estudio (pestaña Resultados y Configuración), con la fecha del último respaldo
export function BarraGithub({ est, recargar, simple = false }) {
  if (__DEMO__) return null;   // la demo no usa el token de GitHub (está en el mismo sitio que la LibreSense real)
  const [abierto, setAbierto] = useState(false);
  const g = est.github;
  return (
    <div className={simple ? '' : 'mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2 no-print'} data-barra-github>
      <span className={simple ? 'flex flex-wrap items-center gap-3' : 'contents'}>
        <button onClick={() => setAbierto(true)} className={btn + ' bg-gray-900 hover:bg-black text-white py-1.5 text-sm'}>{tx('📦 Guardar en GitHub')}</button>
        <span className="text-sm text-gray-600">{g ? <>{tx('Último respaldo:')} {new Date(g.fecha).toLocaleString(loc(), { dateStyle: 'short', timeStyle: 'short' })} ·{' '}
          <a href={g.url} target="_blank" rel="noopener" className="text-purple-700 hover:underline">{tx('ver en GitHub ↗')}</a></> : tx('Todavía no se guardó en GitHub.')}</span>
      </span>
      {abierto && <GuardarGithubDialogo estudio={est} cerrar={() => setAbierto(false)} listo={() => recargar && recargar()} irAConfig={() => { setAbierto(false); location.hash = '#admin/uso'; }} />}
    </div>
  );
}

export function ConfigGithub() {
  const cfg0 = configGithub();
  const [repo, setRepo] = useState((cfg0 && cfg0.repo) || 'libresense-respaldos');
  const [token, setToken] = useState('');
  const [info, setInfo] = useState(cfg0 && cfg0.usuario ? cfg0 : null);
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const probar = async () => {
    setOcupado(true); setMsg(null);
    const tk = token.trim() || (cfg0 && cfg0.token);
    try { const r = await probarGithub({ token: tk, repo: repo.trim() }); const c = { token: tk, repo: r.repo, usuario: r.usuario, url: r.url, privado: r.privado };
      guardarConfigGithub(c); setInfo(c); setToken('');
      setMsg({ t: r.privado ? 'ok' : 'error', m: r.privado ? tx('Conectado con {0}/{1} (privado). Ya podés usar “Guardar en GitHub” en el menú ⋮ de cada estudio.', r.usuario, r.repo) : tx('Conectado, pero {0}/{1} es PÚBLICO: hacelo privado en GitHub antes de guardar datos.', r.usuario, r.repo) }); }
    catch (e) { setMsg({ t: 'error', m: e.message }); }
    finally { setOcupado(false); }
  };
  return (
    <section className="mt-10 pt-6 border-t max-w-4xl" data-config-github>
      <h2 className="text-xl font-bold text-gray-800 mb-1">{tx('Respaldo en GitHub')}</h2>
      <p className="text-sm text-gray-600 mb-3">{tx('Guarda los estudios importantes en un repositorio privado tuyo, con una carpeta por estudio. Se usa desde el menú ⋮ de cada estudio →')} <b>{tx('Guardar en GitHub')}</b>.</p>
      {info && <p className="text-sm mb-3">{tx('Conectado con')} <a href={info.url} target="_blank" rel="noopener" className="text-purple-700 hover:underline font-semibold">{info.usuario}/{info.repo}</a>
        {info.privado ? tx(' · privado') : <b className="text-amber-700"> {tx('· público')}</b>}{tx(' · el token está guardado solo en este navegador.')}</p>}
      <ol className="text-sm text-gray-700 list-decimal ml-5 space-y-1 mb-3">
        <li>{tx('Creá un repositorio')} <b>{tx('privado')}</b> {tx('llamado')} <code>libresense-respaldos</code> {tx('en')} <a href="https://github.com/new" target="_blank" rel="noopener" className="text-purple-700 hover:underline">{tx('github.com/new')}</a>.</li>
        <li>{tx('Creá un token en')} <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener" className="text-purple-700 hover:underline">{tx('GitHub → tokens fine-grained')}</a>{tx(': en')} <i>{tx('Repository access')}</i> {tx('elegí')} <i>{tx('Only select repositories')}</i> {tx('→ ese repositorio, y en')} <i>{tx('Permissions → Contents')}</i> {tx('elegí')} <i>{tx('Read and write')}</i>.</li>
        <li>{tx('Pegá el token acá y tocá')} <b>{tx('Probar y guardar')}</b>.</li>
      </ol>
      <div className="grid sm:grid-cols-[1fr_2fr_auto] gap-2 items-end">
        <label className="text-sm">{tx('Repositorio')}<input className={inp} value={repo} onChange={e => setRepo(e.target.value)} /></label>
        <label className="text-sm">{tx('Token')} {info && <span className="text-gray-400">{tx('(dejalo vacío para usar el guardado)')}</span>}
          <input className={inp + ' font-mono'} type="password" autoComplete="off" value={token} onChange={e => setToken(e.target.value)} placeholder={tx('github_pat_…')} /></label>
        <button onClick={probar} disabled={ocupado || !repo.trim() || (!token.trim() && !info)} className={btn + ' bg-gray-900 hover:bg-black text-white'}>{ocupado ? tx('Probando…') : tx('Probar y guardar')}</button>
      </div>
      {info && <button onClick={() => { guardarConfigGithub(null); setInfo(null); setMsg({ t: 'ok', m: tx('Se borró el token de este navegador.') }); }} className="text-sm text-red-600 hover:underline mt-2">{tx('Olvidar el token en este navegador')}</button>}
      <Mensaje msg={msg}/>
    </section>
  );
}

// ---- descargar los datos de todos los estudios (los que este administrador puede ver) en un ZIP
export const textoValor = v => (v == null ? '' : Array.isArray(v) ? v.map(textoValor).join(' | ') : typeof v === 'object' ? JSON.stringify(v) : v);
export const nombreArchivo = t => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w\-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'estudio';
export function DescargarTodo({ lista }) {
  const [estado, setEstado] = useState('');
  const [error, setError] = useState('');
  const bajar = async () => {
    setError('');
    try {
      const { zipSync, strToU8 } = await import('fflate');
      const archivos = {}, indice = [], todas = [], respaldo = [], cuestionarios = [];
      const colsTodas = ['EstudioId', 'Estudio', 'Tecnica', 'Sesion', 'Valuador', 'Nombre', 'Orden', 'CodigoProducto', 'NombreProducto', 'Rep', 'Variable', 'Valor', 'timestamp'];
      const usados = new Set();
      for (let i = 0; i < lista.length; i++) {
        const e = lista[i];
        setEstado(tx('Leyendo {0} de {1}: {2}…', i + 1, lista.length, e.nombre));
        const [priv, resp, nombres] = await Promise.all([datos.disenoPrivado(e.id), datos.respuestasEstudio(e.id), datos.nombresPanelistas(e.id).catch(() => ({}))]);
        // archivo por estudio: el mismo CSV que la pestaña Resultados (QDA, RATA, CATA, concurso);
        // para Flash, Napping y Sorting, una fila por respuesta con una columna por dato
        let filas, cols;
        if (e.tecnica === 'formulario') ({ filas, cols } = filasFormulario(e, resp));
        else if (e.tecnica === 'ranking') { filas = filasRanking(e, priv, resp, nombres); cols = COLS_RANKING(e); } else if (e.tecnica === 'ti') { filas = filasTI(e, priv, resp, nombres); cols = COLS_TI(e); } else if (esTemporal(e.tecnica)) { filas = filasTemporal(e, priv, resp, nombres); cols = COLS_TEMPORAL(e); } else if (esDiferencia(e.tecnica)) { filas = filasDiferencia(e, priv, resp, nombres); cols = COLS_DIF; }
        else if (e.tecnica === 'triangular') { filas = filasTriangular(e, priv, resp, nombres); cols = COLS_TRIANGULAR; }
        else if (['descriptiva', 'rata', 'cata', 'concurso'].includes(e.tecnica)) { filas = filasResultados(e, priv, resp, nombres); cols = columnasResultados(e); }
        else {
          const prod = {}; priv.filas.forEach(f => { prod[`${f.Sesion}|${f.Valuador}|${f.Orden}`] = f; });
          const claves = [...new Set(resp.flatMap(r => Object.keys(r.valores || {})))].sort();
          filas = resp.map(r => { const f = prod[`${r.Sesion}|${r.Valuador}|${r.Orden}`] || {};
            return { Estudio: e.nombre, Sesion: r.Sesion, Valuador: r.Valuador, Nombre: nombres[r.Valuador] || '', Orden: r.Orden, CodigoProducto: r.CodigoProducto,
              NombreProducto: f.NombreProducto || '', Rep: f.Rep || '', timestamp: r.ts, ...Object.fromEntries(claves.map(k => [k, textoValor((r.valores || {})[k])])) }; });
          cols = ['Estudio', 'Sesion', 'Valuador', 'Nombre', 'Orden', 'CodigoProducto', 'NombreProducto', 'Rep', 'timestamp', ...claves];
        }
        let nom = nombreArchivo(e.nombre); while (usados.has(nom)) nom += '_' + e.id.slice(0, 4); usados.add(nom);
        archivos[`por_estudio/${nom}.csv`] = strToU8(aCSV(filas, cols, ',', false));
        // todas las respuestas juntas, en formato largo (una fila por dato)
        const prod = {}; priv.filas.forEach(f => { prod[`${f.Sesion}|${f.Valuador}|${f.Orden}`] = f; });
        const porCodigo = {}; priv.filas.forEach(f => { porCodigo[f.CodigoProducto] = f; });
        const nomVar = e.tecnica === 'formulario' ? Object.fromEntries(columnasFormulario(e).map(m => [m.clave, m.col])) : {};
        resp.forEach(r => { const f = (e.tecnica === 'triangular' ? porCodigo[r.CodigoProducto] : prod[`${r.Sesion}|${r.Valuador}|${r.Orden}`]) || {};
          (e.tecnica === 'ti' && r.valores && r.valores.ti ? Object.entries(r.valores.ti).flatMap(([a, g]) => { const p = parametros(g); return ['Imax', 'Timax', 'Ttot', 'Area'].map(k => [`${a}: ${k}`, p[k] == null ? '' : r2(p[k])]); })
           : esTemporal(e.tecnica) && r.valores && Array.isArray(r.valores.t) ? intervalos(r.valores, e.tecnica).map(iv => [iv.a, `${r2(iv.ini)}-${r2(iv.fin)} s`]) : Object.entries(r.valores || {})).forEach(([k, v]) => todas.push({ EstudioId: e.id, Estudio: e.nombre, Tecnica: e.tecnica, Sesion: r.Sesion, Valuador: r.Valuador,
            Nombre: nombres[r.Valuador] || '', Orden: r.Orden, CodigoProducto: r.CodigoProducto, NombreProducto: f.NombreProducto || (r.CodigoProducto === 'IDEAL' ? 'IDEAL' : ''),
            Rep: f.Rep || '', Variable: nomVar[k] || k, Valor: textoValor(v), timestamp: r.ts })); });
        indice.push({ Id: e.id, Estudio: e.nombre, Archivo: `por_estudio/${nom}.csv`, Tecnica: nombreTecnica(e.tecnica), Descripcion: e.descripcion || '', Activo: e.activo ? 'sí' : 'no',
          Carpeta: e.carpeta || '', Creador: e.dueno || '', Creado: e.creado || '', Sesiones: e.sesiones.length, Panelistas: e.panelistas.length,
          Muestras: priv.filas.length, Respuestas: resp.length });
        let perf = [];
        if (e.cuestionario) {
          perf = await datos.perfilesEstudio(e.id).catch(() => []);
          perf.forEach(p => e.cuestionario.preguntas.forEach(q => cuestionarios.push({ EstudioId: e.id, Estudio: e.nombre, Valuador: p.Valuador, Nombre: nombres[p.Valuador] || '',
            Pregunta: q.texto, Respuesta: p.valores[q.id] || '', timestamp: p.ts })));
        }
        respaldo.push({ id: e.id, estudio: e, diseno: priv, respuestas: resp, cuestionario: perf, nombres });
      }
      setEstado(tx('Armando el archivo…'));
      const hoy = new Date().toISOString().slice(0, 10);
      archivos['estudios.csv'] = strToU8(aCSV(indice, ['Id', 'Estudio', 'Archivo', 'Tecnica', 'Descripcion', 'Activo', 'Carpeta', 'Creador', 'Creado', 'Sesiones', 'Panelistas', 'Muestras', 'Respuestas'], ',', false));
      archivos['todas_las_respuestas.csv'] = strToU8(aCSV(todas, colsTodas, ',', false));
      if (cuestionarios.length) archivos['cuestionarios_consumidor.csv'] = strToU8(aCSV(cuestionarios, ['EstudioId', 'Estudio', 'Valuador', 'Nombre', 'Pregunta', 'Respuesta', 'timestamp'], ',', false));
      archivos['respaldo_completo.json'] = strToU8(JSON.stringify({ app: 'LibreSense', fecha: new Date().toISOString(), estudios: respaldo }, null, 1));
      archivos['LEEME.txt'] = strToU8([
        tx('LibreSense · datos de {0} estudios · descargado el {1}', lista.length, hoy), '',
        tx('estudios.csv               Lista de estudios: técnica, creador, fechas, cantidad de respuestas y nombre de su archivo.'),
        tx('por_estudio/*.csv          Un archivo por estudio. Para QDA, RATA, CATA y concursos es el mismo CSV de la pestaña Resultados;'),
        tx('                           para Perfil Flash, Napping y Sorting, una fila por respuesta con una columna por dato'),
        tx('                           (los formatos específicos de esas técnicas siguen en la pestaña Resultados de cada estudio).'),
        tx('todas_las_respuestas.csv   Todas las respuestas de todos los estudios juntas, en formato largo: una fila por dato (Variable, Valor).'),
        tx('cuestionarios_consumidor.csv  Respuestas al cuestionario del consumidor (edad, género…), si algún estudio lo tenía: una fila por pregunta.'),
        tx('respaldo_completo.json     Copia completa (estudio, diseño con los productos, respuestas), para guardar como respaldo.'), '',
        tx('Los CSV usan coma como separador y punto decimal (para R). En R:  read.csv("todas_las_respuestas.csv", fileEncoding = "UTF-8-BOM")'),
        tx('Para Excel en español: Datos > Desde texto/CSV, origen UTF-8, delimitador coma.'),
      ].join('\r\n'));
      const zip = zipSync(archivos, { level: 6 });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([zip], { type: 'application/zip' }));
      a.download = `LibreSense_datos_${hoy}.zip`; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      setEstado(tx('Listo: {0} estudios en LibreSense_datos_{1}.zip', lista.length, hoy));
      setTimeout(() => setEstado(''), 8000);
    } catch (e) { setError(textoError(e)); setEstado(''); }
  };
  const trabajando = estado && !estado.startsWith('Listo');
  return (
    <span className="flex flex-col items-end">
      <button onClick={bajar} disabled={trabajando || !lista.length} data-descargar-todo title={tx('Un ZIP con un CSV por estudio, todas las respuestas juntas y un respaldo completo')}
        className={btn + ' bg-white border-2 border-emerald-600 text-emerald-700 hover:bg-emerald-50'}>{trabajando ? tx('Preparando…') : tx('⬇ Descargar todos los datos')}</button>
      {(estado || error) && <span className={`text-xs mt-1 ${error ? 'text-red-600' : 'text-gray-500'}`} data-estado-descarga>{error ? tx('No se pudo: ') + error : estado}</span>}
    </span>
  );
}

export function Resultados({ eid, est, priv }) {
  const [filas, setFilas] = useState(null);
  const [msg, setMsg] = useState(null);
  const cargar = async () => {
    setMsg(null);
    try { const [resp, nombres] = await Promise.all([datos.respuestasEstudio(eid), est.ordenFijo || est.conNombre || est.tecnica === 'concurso' ? datos.nombresPanelistas(eid) : {}]); setFilas(filasResultados(est, priv, resp, nombres)); }
    catch (e) { setMsg({ t: 'error', m: textoError(e) }); }
  };
  useEffect(() => { cargar(); }, [eid]);
  const cols = columnasResultados(est);
  const base = est.nombre.replace(/[^\w\-]+/g, '_');
  const esperadas = priv.filas.length;
  const conGusto = est.tecnica === 'cata' && !(est.cata && est.cata.gusto === false);
  const nIdeal = filas ? filas.filter(f => f.CodigoProducto === 'IDEAL').length : 0;
  return (
    <div>
      <Mensaje msg={msg}/>
      {!filas ? <p className="text-gray-500">{tx('Cargando…')}</p> : (
        <div>
          <p className="text-gray-700 mb-4"><b>{filas.length - nIdeal}</b> {tx('respuestas de')} <b>{esperadas}</b> {tx('esperadas')}{nIdeal ? <> · <b>{nIdeal}</b> {tx('productos ideales')}</> : ''}.</p>
          <div className="flex flex-wrap gap-3 mb-5">
            <button onClick={() => descargar(`${base}_respuestas.csv`, aCSV(filas, cols, ',', false))} disabled={!filas.length}
              className={btn + ' bg-emerald-600 hover:bg-emerald-700 text-white'}>{tx('Descargar CSV (para R)')}</button>
            <button onClick={() => descargar(`${base}_respuestas_excel.csv`, aCSV(filas, cols, ';', true))} disabled={!filas.length}
              className={btn + ' bg-emerald-100 hover:bg-emerald-200 text-emerald-800'}>{tx('Descargar CSV (para Excel en español)')}</button>
            <button onClick={cargar} className={btn + ' bg-gray-100 hover:bg-gray-200'}>{tx('Actualizar')}</button>
            {est.tecnica === 'rata' && <BotonShiny eid={eid} tecnica="rata" setMsg={setMsg}/>}
          </div>
          <p className="text-xs text-gray-500 mb-2">{tx('“Para R”: separador coma y punto decimal (read.csv). “Para Excel”: separador punto y coma y coma decimal.')}
            {est.tecnica === 'rata' && <> {tx('En RATA cada descriptor vale 0 si no fue marcado y 1–')}{est.escala || 3} {tx('según la intensidad elegida.')}</>}
            {est.tecnica === 'cata' && <> {tx('En CATA cada término vale 1 si fue marcado y 0 si no')}{conGusto ? <>; {GUSTO} {tx('va de 1 (me disgusta muchísimo) a 9 (me gusta muchísimo)')}</> : ''}.
              {est.cata && est.cata.ideal && <> {tx('Las filas con NombreProducto = IDEAL son el producto ideal de cada consumidor (Orden 100).')}</>}</>}</p>
          {filas.length > 0 && (
            <div className="overflow-auto max-h-[50vh] border rounded-lg">
              <table className="text-xs">
                <thead className="bg-gray-100 sticky top-0"><tr>{cols.map(c => <th key={c} className="p-2 text-left whitespace-nowrap">{c}</th>)}</tr></thead>
                <tbody>{filas.slice(0, 200).map((f, i) => <tr key={i} className="border-t">{cols.map(c => <td key={c} className="p-2 whitespace-nowrap">{String(f[c])}</td>)}</tr>)}</tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
