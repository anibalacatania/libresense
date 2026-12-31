// Un estudio: pestañas, progreso de los panelistas y planilla de servicio.
import React, { useState, useEffect } from 'react';
import * as datos from 'datos';
import { ordenNatural } from '../diseno.js';
import { modoAgregar, cicloBalance, filasNuevosPanelistas } from '../agregar.js';
import { TECNICAS, nombreTecnica } from '../tecnicas.js';
import { tx, loc } from '../i18n.js';
import { Mensaje, aCSV, btn, descargar, textoError, urlBase } from './comun.jsx';
import { RegistroConsentimientos } from './consentimiento.jsx';
import { IconoTecnica } from './armado.jsx';
import { AnalisisTriangular, ResultadosTriangular, ServicioTriangular } from './triangular.jsx';
import { AnalisisConcurso, ServicioConcurso } from './concurso.jsx';
import { AnalisisCata } from './cata.jsx';
import { PerfilConsumidores } from './analisis.jsx';
import { BarraGithub, Resultados } from './respaldo.jsx';
import { AnalisisFlash, ResultadosFlash } from './flash.jsx';
import { AnalisisLibre, ResultadosLibre } from './libre.jsx';
import { AnalisisPSP, ResultadosPSP, polosDe } from './psp.jsx';
import { AnalisisAbiertas, ResultadosAbiertas } from './abiertas.jsx';
import { AnalisisIdeal, ResultadosIdeal } from './ideal.jsx';
import { AnalisisNapping, ResultadosNapping } from './napping.jsx';
import { AnalisisSorting, ResultadosSorting } from './sorting.jsx';
import { Configuracion, QR } from './configuracion.jsx';
import { FormFormulario, RespuestasFormulario } from './formulario.jsx';
import { AnalisisTemporal, ResultadosTemporal, esTemporal } from './temporal.jsx';
import { AnalisisRanking, ResultadosRanking } from './ranking.jsx';
import { AnalisisTI, ResultadosTI } from './ti.jsx';
import { AnalisisDiferencia, ResultadosDiferencia, ServicioDiferencia, esDiferencia } from './diferencia.jsx';
import { AnalisisJar } from './jar.jsx';
import { AnalisisConDesempeno } from './fichero.jsx';

export function EstudioAdmin({ eid, volver, rol, yo, editar, tab = 'progreso', setTab }) {
  const [est, setEst] = useState(null);
  const [priv, setPriv] = useState(null);
  const [msg, setMsg] = useState(null);
  const recargar = async () => {
    try { setEst(await datos.leerEstudio(eid)); setPriv(await datos.disenoPrivado(eid)); }
    catch (e) { setMsg({ t: 'error', m: textoError(e) }); }
  };
  useEffect(() => { recargar(); }, [eid]);
  if (!est || !priv) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando…')}</p></div>;
  // un estudio compartido por el administrador total se ve, pero no se configura
  const soloLectura = rol !== 'super' && est.dueno !== yo;
  const esForm = est.tecnica === 'formulario';
  const tabs = esForm ? [['respuestas', tx('Respuestas')], ...(soloLectura ? [] : [['preguntas', tx('Preguntas')], ['config', tx('Configuración')]])]
    : [['progreso', tx('Progreso')], ['servicio', tx('Planilla de servicio')], ['analisis', tx('Análisis en vivo')], ['resultados', tx('Resultados')], ...(soloLectura ? [] : [['config', tx('Configuración')]])];
  if (!tabs.some(x => x[0] === tab)) tab = tabs[0][0];
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 mb-3 no-print">
        <button onClick={() => volver(est.carpeta)} className="text-sm text-purple-700 hover:underline">← {est.carpeta ? '📁 ' + est.carpeta : tx('Estudios')}</button>
        <h2 className="text-xl font-bold text-gray-800">{est.nombre}</h2>
        <span className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-full ${(TECNICAS[est.tecnica] || TECNICAS.descriptiva).color}`}><IconoTecnica k={est.tecnica} className="w-4 h-4" />{nombreTecnica(est.tecnica)}</span>
        {est.ordenFijo && <span className="text-xs font-bold px-2 py-1 rounded-full bg-amber-100 text-amber-800" title={tx('Sin Williams ni códigos: todos prueban en el mismo orden')}>{tx('Orden fijo (didáctico)')}</span>}
        <span className={`text-xs font-bold px-2 py-1 rounded-full ${est.activo ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-200 text-gray-600'}`}>{est.activo ? tx('Activo') : tx('Cerrado')}</span>
        {est.carpeta && <span className="text-xs font-bold px-2 py-1 rounded-full bg-amber-100 text-amber-800" title={tx('Para desarchivarlo, usá el botón en su tarjeta de la lista de estudios')}>{tx('🗄 Archivado en')} {est.carpeta}</span>}
        <a href={`#admin/informe/${encodeURIComponent(eid)}`} className="ml-auto text-sm font-semibold px-3 py-1.5 rounded-lg bg-blue-50 text-blue-800 hover:bg-blue-100" data-abrir-informe>{tx('📄 Informe')}</a>
        {soloLectura && <span className="text-xs font-bold px-2 py-1 rounded-full bg-sky-100 text-sky-800" title={tx('Compartido por el administrador total{0}', est.dueno ? tx('; creado por {0}', est.dueno) : '')}>{tx('Compartido con vos · solo lectura')}</span>}
      </div>
      <p className="text-xs text-gray-500 mb-2 no-print" data-creador>
        {est.creado ? <>{tx('Creado el')} {new Date(est.creado).toLocaleDateString(loc())} </> : <>{tx('Creado')} </>}
        {tx('por')} {est.dueno === yo ? <b>{tx('vos')}</b> : est.dueno ? <b>{est.dueno}</b> : <span title={tx('Creado antes de que existieran los roles')}>{tx('un administrador sin registrar')}</span>}
        {rol === 'super' && (est.compartido || []).length > 0 && <> {tx('· compartido con')} {est.compartido.join(', ')}</>}</p>
      {est.descripcion && <p className="text-sm text-gray-600 mb-3 max-w-3xl whitespace-pre-line" data-descripcion>{est.descripcion}</p>}
      <div className="flex gap-2 border-b mb-5 no-print overflow-x-auto">
        {tabs.map(([k, t]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`px-4 py-2 font-semibold rounded-t-lg whitespace-nowrap ${tab === k ? 'bg-purple-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>{t}</button>
        ))}
      </div>
      {est.consentimiento && (tab === 'progreso' || tab === 'respuestas') && <RegistroConsentimientos eid={eid} est={est} />}
      {esForm && tab === 'respuestas' && rol === 'super' && <BarraGithub est={est} recargar={recargar} />}
      {esForm && tab === 'respuestas' && <RespuestasFormulario eid={eid} est={est} editable={!soloLectura} recargar={recargar} />}
      {esForm && tab === 'preguntas' && <FormFormulario key={eid} editar={{ eid, est }} embebido creado={() => recargar()} cancelar={() => {}} />}
      {tab === 'progreso' && <Progreso eid={eid} est={est} priv={priv} editable={!soloLectura} recargar={recargar} />}
      {tab === 'servicio' && (esDiferencia(est.tecnica) ? <ServicioDiferencia est={est} priv={priv} /> : est.tecnica === 'triangular' ? <ServicioTriangular est={est} priv={priv} /> : est.tecnica === 'concurso' ? <ServicioConcurso est={est} priv={priv} /> : <Servicio est={est} priv={priv} />)}
      {tab === 'analisis' && (est.tecnica === 'ranking' ? <AnalisisRanking eid={eid} est={est} priv={priv} /> : est.tecnica === 'jar' ? <AnalisisJar eid={eid} est={est} priv={priv} /> : esDiferencia(est.tecnica) ? <AnalisisDiferencia eid={eid} est={est} priv={priv} /> : est.tecnica === 'ti' ? <AnalisisTI eid={eid} est={est} priv={priv} /> : esTemporal(est.tecnica) ? <AnalisisTemporal eid={eid} est={est} priv={priv} /> : est.tecnica === 'triangular' ? <AnalisisTriangular eid={eid} est={est} priv={priv} /> : est.tecnica === 'concurso' ? <AnalisisConcurso eid={eid} est={est} priv={priv} /> : est.tecnica === 'sorting' ? <AnalisisSorting eid={eid} est={est} priv={priv} /> : est.tecnica === 'cata' ? <AnalisisCata eid={eid} est={est} priv={priv} /> : est.tecnica === 'flash' ? <AnalisisFlash eid={eid} est={est} priv={priv} /> : est.tecnica === 'libre' ? <AnalisisLibre eid={eid} est={est} priv={priv} /> : est.tecnica === 'psp' ? <AnalisisPSP eid={eid} est={est} priv={priv} /> : est.tecnica === 'abierta' ? <AnalisisAbiertas eid={eid} est={est} priv={priv} /> : est.tecnica === 'ideal' ? <AnalisisIdeal eid={eid} est={est} priv={priv} /> : est.tecnica === 'napping' ? <AnalisisNapping eid={eid} est={est} priv={priv} /> : <AnalisisConDesempeno eid={eid} est={est} priv={priv} rol={rol} />)}
      {tab === 'resultados' && rol === 'super' && <BarraGithub est={est} recargar={recargar} />}
      {tab === 'resultados' && est.cuestionario && <PerfilConsumidores eid={eid} est={est} />}
      {tab === 'resultados' && (est.tecnica === 'ranking' ? <ResultadosRanking eid={eid} est={est} priv={priv} /> : esDiferencia(est.tecnica) ? <ResultadosDiferencia eid={eid} est={est} priv={priv} /> : est.tecnica === 'ti' ? <ResultadosTI eid={eid} est={est} priv={priv} /> : esTemporal(est.tecnica) ? <ResultadosTemporal eid={eid} est={est} priv={priv} /> : est.tecnica === 'triangular' ? <ResultadosTriangular eid={eid} est={est} priv={priv} /> : est.tecnica === 'sorting' ? <ResultadosSorting eid={eid} est={est} priv={priv} /> : est.tecnica === 'flash' ? <ResultadosFlash eid={eid} est={est} priv={priv} /> : est.tecnica === 'libre' ? <ResultadosLibre eid={eid} est={est} priv={priv} /> : est.tecnica === 'psp' ? <ResultadosPSP eid={eid} est={est} priv={priv} /> : est.tecnica === 'abierta' ? <ResultadosAbiertas eid={eid} est={est} priv={priv} /> : est.tecnica === 'ideal' ? <ResultadosIdeal eid={eid} est={est} priv={priv} /> : est.tecnica === 'napping' ? <ResultadosNapping eid={eid} est={est} priv={priv} /> : <Resultados eid={eid} est={est} priv={priv} />)}
      {tab === 'config' && !soloLectura && <Configuracion eid={eid} est={est} rol={rol} recargar={recargar} borrado={() => volver(est.carpeta, true)} editar={editar} />}
    </div>
  );
}

// sumar panelistas con el estudio en marcha: cada uno con su orden de muestras, sin tocar respuestas
export function AgregarPanelistasDialogo({ eid, est, priv, cerrar, listo }) {
  const [k, setK] = useState(1);
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState(null);
  const [hechos, setHechos] = useState(null);
  const n = est.panelistas.length, ciclo = cicloBalance(est, priv), total = n + Number(k || 0);
  const desde = Math.max(0, ...est.panelistas.map(v => Number(String(v).replace(/^\D+/, '')) || 0));
  const nombres = Array.from({ length: Math.max(0, Math.min(50, Number(k) || 0)) }, (_, i) => 'V' + (desde + i + 1));
  const ok = async () => {
    const kk = Number(k);
    if (!(kk >= 1 && kk <= 50)) return setMsg({ t: 'error', m: tx('Entre 1 y 50 panelistas por vez.') });
    setOcupado(true); setMsg(null);
    try {
      const { nuevos, filas } = filasNuevosPanelistas(est, priv, kk);
      await datos.agregarPanelistas(eid, nuevos, filas);
      setHechos(nuevos); await listo();
    } catch (e) { setMsg({ t: 'error', m: textoError(e) }); }
    finally { setOcupado(false); }
  };
  const explica = { williams: tx('Cada uno recibe el orden de presentación que le toca por su número en el diseño de Williams, como si el estudio se hubiera creado con más panelistas.'),
    copia: tx('Todos prueban las muestras en el mismo orden: los nuevos reciben ese mismo orden.'),
    triangular: tx('Para cada par, cada uno recibe el orden de presentación menos usado hasta ahora, con códigos nuevos.'),
    diferencia: tx('Para cada par, cada uno recibe el orden de presentación menos usado hasta ahora, con códigos nuevos.') }[modoAgregar(est)];
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={cerrar}>
      <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md" onClick={e => e.stopPropagation()} role="dialog" aria-label={tx('Agregar panelistas')} data-dialogo-agregar>
        <h3 className="text-lg font-bold text-gray-800 mb-1">➕ {tx('Agregar panelistas')}</h3>
        {hechos ? <>
          <p className="text-sm text-gray-700 mt-2">{tx('Listo: se agregaron {0}. Entran con el mismo link o QR de siempre y eligen su número.', hechos.join(', '))}</p>
          <p className="text-sm text-gray-600 mt-2">{tx('Para anotar quién es cada uno, usá “¿Quién es quién?” en Configuración. Su orden de servicio ya está en la Planilla de servicio.')}</p>
        </> : <>
          <p className="text-sm text-gray-600 mb-3">{tx('Las respuestas que ya hay no se tocan y los demás panelistas siguen igual.')} {explica}</p>
          <label className="flex items-center gap-2 text-sm font-semibold text-gray-700">{tx('¿Cuántos?')}
            <input type="number" min="1" max="50" value={k} onChange={e => setK(e.target.value)} className="border-2 rounded-lg px-2 py-1 w-20" data-cuantos /></label>
          {nombres.length > 0 && <p className="text-sm text-gray-600 mt-2">{tx('Se crean: {0}', nombres.length > 6 ? `${nombres[0]} … ${nombres[nombres.length - 1]}` : nombres.join(', '))}</p>}
          {ciclo > 1 && <p className={`text-xs mt-2 ${total % ciclo ? 'text-amber-800' : 'text-emerald-700'}`}>
            {total % ciclo ? tx('Con {0} panelistas el diseño no queda perfectamente balanceado (los órdenes se completan de a {1}; lo ideal: {2}).', total, ciclo, Math.ceil(total / ciclo) * ciclo)
              : tx('Con {0} panelistas el diseño queda balanceado.', total)}</p>}
        </>}
        <Mensaje msg={msg}/>
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={cerrar} className={btn + ' bg-gray-100 hover:bg-gray-200'}>{hechos ? tx('Cerrar') : tx('Cancelar')}</button>
          {!hechos && <button onClick={ok} disabled={ocupado} className={btn + ' bg-purple-600 hover:bg-purple-700 text-white'} data-confirmar-agregar>{ocupado ? tx('Agregando…') : tx('Agregar')}</button>}
        </div>
      </div>
    </div>
  );
}

// borrar los datos de UN panelista (todas sus sesiones o una), con el estudio en marcha
export function BorrarPanelistaDialogo({ eid, est, v, prog, cerrar }) {
  const nom = prog && prog._nombre;
  const cuenta = s => ((prog && prog[s]) || []).length;
  const conDatos = est.sesiones.filter(s => cuenta(s.Sesion) > 0);
  const [cual, setCual] = useState('');          // '' = todas las sesiones
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState(null);
  const n = cual ? cuenta(cual) : conDatos.reduce((a, s) => a + cuenta(s.Sesion), 0);
  const quien = `${v}${nom ? ` (${nom})` : ''}`;
  const ok = async () => {
    setOcupado(true); setMsg(null);
    try { const k = await datos.borrarPanelista(eid, v, cual || null); setMsg({ t: 'ok', m: tx('Listo: {0} de {1}. Si tiene la app abierta, vuelve sola al inicio{2}.', k === 1 ? tx('se borró 1 respuesta') : tx('se borraron {0} respuestas', k), quien, cual ? tx(' de la sesión {0}', cual) : '') }); }
    catch (e) { setMsg({ t: 'error', m: e && e.code === 'permission-denied' && !est.activo ? tx('Con el estudio cerrado no se pueden borrar los datos de un panelista: reabrilo, borrá y volvé a cerrarlo.') : textoError(e) }); }
    finally { setOcupado(false); }
  };
  const hecho = msg && msg.t === 'ok';
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={cerrar}>
      <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md" onClick={e => e.stopPropagation()} role="dialog" aria-label={tx('Borrar datos del panelista')}>
        <h3 className="text-lg font-bold text-gray-800 mb-1">{tx('Borrar datos de')} {quien}</h3>
        {!hecho && (!conDatos.length
          ? <p className="text-sm text-gray-600">{tx('Este panelista todavía no tiene respuestas.')}</p>
          : <>
            <p className="text-sm text-gray-600 mb-3">{tx('Para que empiece de nuevo (por ejemplo, porque se equivocó). Los demás panelistas no se ven afectados y el estudio sigue funcionando.')}</p>
            {est.sesiones.length > 1 && (
              <div className="space-y-1 mb-3 text-sm">
                <label className="flex items-center gap-2"><input type="radio" name="cual" checked={cual === ''} onChange={() => setCual('')} /> {tx('Todas sus sesiones')}</label>
                {conDatos.map(s => <label key={s.Sesion} className="flex items-center gap-2"><input type="radio" name="cual" checked={cual === s.Sesion} onChange={() => setCual(s.Sesion)} />
                  {tx('Solo la sesión')} {s.Sesion} <span className="text-gray-400">{tx('({0} de {1} muestras)', cuenta(s.Sesion), s.NMuestras)}</span></label>)}
              </div>)}
            <p className="text-sm text-gray-700">{tx('Se van a borrar')} <b>{n}</b> {tx('respuesta')}{n === 1 ? '' : 's'}{nom ? tx('; el nombre se mantiene') : ''}. <b>{tx('No se puede deshacer.')}</b></p>
            {!est.activo && <p className="text-sm text-amber-800 mt-2">{tx('El estudio está cerrado: para borrar hay que reabrirlo.')}</p>}
          </>)}
        <Mensaje msg={msg}/>
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={cerrar} className={btn + ' bg-gray-100 hover:bg-gray-200'}>{hecho || !conDatos.length ? tx('Cerrar') : tx('Cancelar')}</button>
          {!hecho && conDatos.length > 0 && <button onClick={ok} disabled={ocupado || !est.activo} className={btn + ' bg-red-600 hover:bg-red-700 text-white'}>{ocupado ? tx('Borrando…') : (n === 1 ? tx('Borrar 1 respuesta') : tx('Borrar {0} respuestas', n))}</button>}
        </div>
      </div>
    </div>
  );
}

export function Progreso({ eid, est, priv = null, editable = false, recargar = null }) {
  const [elegido, setElegido] = useState(null);
  const [agregando, setAgregando] = useState(false);
  const [prog, setProg] = useState(null);
  useEffect(() => datos.observarProgresoEstudio(eid, setProg), [eid]);
  if (!prog) return <p className="text-gray-500">{tx('Cargando…')}</p>;
  const sesiones = est.sesiones, pans = est.panelistas;
  const cuenta = (v, s) => ((prog[v] && prog[v][s]) || []).length;
  const completas = pans.reduce((acc, v) => acc + sesiones.filter(s => cuenta(v, s.Sesion) >= s.NMuestras).length, 0);
  const total = pans.length * sesiones.length;
  const conNombres = pans.some(v => prog[v] && prog[v]._nombre);
  // tarjetas de panelista que se acomodan en filas (de izquierda a derecha y después abajo): todo a la vista, sin desplazarse
  const ancho = Math.max(conNombres ? 150 : 96, 26 + sesiones.length * 46);
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mb-3">
        <p className="text-gray-700"><b>{completas}</b> {tx('de')} <b>{total}</b> {tx('sesiones completadas')} <span className="text-xs text-emerald-600 ml-2">{tx('● en vivo')}</span></p>
        <div className="flex-1 min-w-[120px] max-w-xs h-2 rounded-full bg-gray-100 overflow-hidden"><div className="h-full bg-emerald-500" style={{ width: `${total ? completas / total * 100 : 0}%` }} /></div>
        <span className="flex gap-3 text-xs text-gray-500">
          <span><span className="inline-block w-3 h-3 rounded-sm bg-emerald-500 align-middle mr-1" />{tx('completa')}</span>
          <span><span className="inline-block w-3 h-3 rounded-sm bg-amber-300 align-middle mr-1" />{tx('en curso')}</span>
          <span><span className="inline-block w-3 h-3 rounded-sm bg-gray-200 align-middle mr-1" />{tx('sin empezar')}</span>
        </span>
        {editable && priv && recargar && modoAgregar(est) && est.tecnica !== 'concurso' && (
          <button onClick={() => setAgregando(true)} data-agregar-panelistas className="ml-auto text-sm font-semibold text-purple-700 border-2 border-purple-200 hover:bg-purple-50 rounded-lg px-3 py-1">➕ {tx('Agregar panelistas')}</button>)}
      </div>
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${ancho}px, 1fr))` }} data-progreso>
        {pans.map(v => {
          const nom = prog[v] && prog[v]._nombre;
          const listo = sesiones.every(s => cuenta(v, s.Sesion) >= s.NMuestras);
          return (
            <div key={v} data-panelista={v} onClick={editable ? () => setElegido(v) : undefined} title={editable ? tx('Tocá para borrar los datos de este panelista') : undefined}
              className={`rounded-lg border px-2 py-1.5 ${listo ? 'border-emerald-300 bg-emerald-50' : 'border-gray-200'} ${editable ? 'cursor-pointer hover:border-purple-400 hover:shadow-sm' : ''}`}>
              <p className="text-xs leading-tight truncate" title={nom ? `${v} · ${nom}` : v}><b className="text-gray-800">{v}</b>{nom && <span className="text-gray-600"> {nom}</span>}{prog[v] && prog[v]._consentimiento && <span className="ml-1" title={tx('Aceptó el consentimiento el {0}', new Date(prog[v]._consentimiento).toLocaleString(loc()))} data-consintio>🖊</span>}</p>
              <div className="flex gap-1 mt-1">
                {sesiones.map(s => {
                  const c = cuenta(v, s.Sesion);
                  const cls = c >= s.NMuestras ? 'bg-emerald-500 text-white' : c > 0 ? 'bg-amber-300 text-amber-900' : 'bg-gray-100 text-gray-400';
                  return <span key={s.Sesion} title={tx('{0}: {1} de {2} muestras', s.Sesion, c, s.NMuestras)}
                    className={`flex-1 min-w-0 text-center rounded text-[11px] font-semibold py-0.5 ${cls}`}>{c >= s.NMuestras ? '\u2713' : `${c}/${s.NMuestras}`}</span>;
                })}
              </div>
            </div>);
        })}
      </div>
      <p className="text-xs text-gray-400 mt-2">{sesiones.length > 1 && <>{tx('Cada casilla es una sesión, en orden (')}{sesiones.map(s => s.Sesion).join(', ')}{tx('). Pasá el mouse por encima para ver el detalle.')} </>}
        {editable && <>{tx('Para que un panelista empiece de nuevo, o para que otra persona use ese número (por ejemplo, si alguien abandonó), tocá su tarjeta.')}</>}</p>
      {elegido && <BorrarPanelistaDialogo eid={eid} est={est} v={elegido} prog={prog[elegido]} cerrar={() => setElegido(null)} />}
      {agregando && <AgregarPanelistasDialogo eid={eid} est={est} priv={priv} cerrar={() => setAgregando(false)} listo={recargar} />}
    </div>
  );
}

// ---- botones para descargar una tabla de la planilla de servicio (tal como se ve), para Excel o para R
export function DescargarTabla({ archivo, filas, cols }) {
  const bajar = excel => descargar(`${archivo}${excel ? '_excel' : ''}.csv`, aCSV(filas, cols, excel ? ';' : ',', excel));
  return (
    <span className="inline-flex gap-1 no-print text-sm" data-descargar-tabla={archivo}>
      <button onClick={() => bajar(true)} disabled={!filas.length} className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-50" title={tx('CSV con punto y coma, para Excel en español')}>{tx('⬇ Excel')}</button>
      <button onClick={() => bajar(false)} disabled={!filas.length} className="px-2.5 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-semibold disabled:opacity-50" title={tx('CSV con coma, para R')}>⬇ R</button>
    </span>
  );
}
export const nombreBase = est => est.nombre.replace(/[^\w\-]+/g, '_');

export function Servicio({ est, priv }) {
  const [s, setS] = useState('');
  const [codigoServ, setCodigoServ] = useState('');
  const [nombres, setNombres] = useState({});
  useEffect(() => { if (est.accesoHash) datos.leerCodigoAcceso(est.id).then(setCodigoServ).catch(() => {}); }, [est.id, est.accesoHash]);
  useEffect(() => { if (est.ordenFijo || est.conNombre) datos.nombresPanelistas(est.id).then(setNombres).catch(() => {}); }, [est.id]);
  if (!est.sesiones.length) return <p className="text-gray-500">{tx('El estudio no tiene sesiones.')}</p>;
  const sel = s || est.sesiones[0].Sesion;
  const ses = est.sesiones.find(x => x.Sesion === sel);
  const filas = priv.filas.filter(d => d.Sesion === sel);
  const pans = [...new Set(filas.map(d => d.Valuador))].sort(ordenNatural);
  // una entrada por vino y repetición (si un vino se repite dentro de la sesión, cada copia tiene su código)
  const clave = {}; filas.forEach(d => { clave[`${d.NombreProducto}|${d.Rep}`] = { vino: d.NombreProducto, codigo: d.CodigoProducto, rep: d.Rep }; });
  const conNom = Object.keys(nombres).length > 0;
  const ordenClave = (a, b) => est.ordenFijo ? ordenNatural(clave[a].codigo, clave[b].codigo) : ordenNatural(clave[a].vino, clave[b].vino) || Number(clave[a].rep) - Number(clave[b].rep);
  const filasOrden = Object.keys(clave).sort(ordenClave).map(k => ({ Estudio: est.nombre, Sesion: sel, Producto: clave[k].vino, Repeticion: clave[k].rep, Codigo: clave[k].codigo }));
  const filasBandeja = pans.map(v => { const o = { Estudio: est.nombre, Sesion: sel, Panelista: v, ...(conNom ? { Nombre: nombres[v] || '' } : {}) };
    filas.filter(d => d.Valuador === v).sort((a, b) => a.Orden - b.Orden).forEach(d => { o[`${d.Orden}º`] = `${d.CodigoProducto} - ${d.NombreProducto}`; }); return o; });
  const colsBandeja = ['Estudio', 'Sesion', 'Panelista', ...(conNom ? ['Nombre'] : []), ...Array.from({ length: ses ? ses.NMuestras : 0 }, (_, i) => `${i + 1}º`)];
  return (
    <div>
      <div className="flex flex-wrap gap-3 items-center mb-4 no-print">
        <label className="font-semibold text-gray-700">{tx('Sesión')}</label>
        <select value={sel} onChange={e => setS(e.target.value)} className="border-2 border-gray-200 rounded-lg px-3 py-2">
          {est.sesiones.map(x => <option key={x.Sesion} value={x.Sesion}>{x.Sesion} — {x.NMuestras} {tx('muestras')}</option>)}
        </select>
        <button onClick={() => window.print()} className="bg-gray-800 text-white px-4 py-2 rounded-lg font-semibold">{tx('Imprimir')}</button>
      </div>
      <div className="flex items-start justify-between gap-4">
        <h2 className="text-xl font-bold mb-1">{est.nombre} — {tx('Sesión {0} ({1} muestras)', sel, ses.NMuestras)}</h2>
        {est.id && <div className="text-center shrink-0"><QR link={`${urlBase()}?e=${est.id}`} className="w-24 h-24" /><p className="text-[10px] text-gray-500">{tx('Panelistas: escaneen para entrar')}</p>
          {codigoServ && <p className="text-xs">{tx('Código:')} <b className="font-mono tracking-widest">{codigoServ}</b></p>}</div>}
      </div>
      {est.tecnica === 'flash' ? (
        <div>
          <p className="text-sm text-gray-600 mb-3">{tx('Perfil Flash: todos los panelistas reciben')} <b>{tx('las mismas muestras, juntas')}</b>{tx(', cada una marcada con su letra.')}
            {' '}{tx('Servir la misma cantidad, a la misma temperatura, en recipientes individuales que el panelista pueda mover; dejar agua y, si hace falta, más producto para volver a probar.')}</p>
          <table className="text-sm border mb-6">
            <thead className="bg-gray-100"><tr><th className="p-2 border">{tx('Letra')}</th><th className="p-2 border">{tx('Producto')}</th></tr></thead>
            <tbody>{Object.keys(clave).map(v => [clave[v].codigo, v]).sort((a, b) => a[0].localeCompare(b[0])).map(([c, v]) => (
              <tr key={c}><td className="p-2 border text-center font-black text-2xl">{c}</td><td className="p-2 border">{v}</td></tr>))}
            </tbody>
          </table>
          <h3 className="font-semibold mb-2">{tx('Etiquetas para las muestras ({0} juegos)', pans.length)}</h3>
          <div className="flex flex-wrap gap-2">{pans.flatMap(v => Object.values(clave).map(x => x.codigo).sort().map(c => (
            <div key={v + c} className="w-16 h-16 border-2 border-gray-800 rounded-lg flex flex-col items-center justify-center">
              <span className="font-black text-3xl leading-none">{c}</span><span className="text-[9px] text-gray-500">{v}</span>
            </div>)))}</div>
        </div>
      ) : (<>
      {est.tecnica === 'psp' && (
        <div className="mb-4 rounded-lg border border-fuchsia-200 bg-fuchsia-50 p-3" data-servicio-polos>
          <h3 className="font-semibold mb-1">{tx('Polos (referencias): un juego para cada panelista, marcado con la letra')}</h3>
          <table className="text-sm border bg-white"><tbody>{polosDe(est, priv).map(p => (
            <tr key={p.l}><td className="p-2 border text-center font-black text-2xl w-12">{p.l}</td><td className="p-2 border">{p.n}</td></tr>))}</tbody></table>
          <p className="text-xs text-gray-600 mt-1">{tx('Los polos quedan en la mesa durante toda la sesión, para volver a probarlos. Si se sirven también como muestras ciegas, aparecen abajo con su código como “… (polo A)”.')}</p>
        </div>)}
      {priv.parametros && priv.parametros.repetirCodigos && est.sesiones.length > 1 &&
        <p className="mt-3 text-sm rounded-lg bg-amber-50 border border-amber-200 text-amber-900 p-2">{tx('Los códigos se repiten en todas las sesiones: cada producto que se repite conserva su código y,')}
          {' '}{tx('si en otra sesión hay productos distintos, reutilizan los mismos códigos. Revisá esta planilla para cada sesión antes de servir.')}</p>}
      <div className="flex flex-wrap items-center gap-3 mt-4 mb-2">
        <h3 className="font-semibold">{est.ordenFijo ? tx('Orden de servicio (igual para todos los panelistas)') : tx('Orden de servicio (producto → código)')}</h3>
        <DescargarTabla archivo={`${nombreBase(est)}_${sel}_orden_de_servicio`} filas={filasOrden} cols={['Estudio', 'Sesion', 'Producto', 'Repeticion', 'Codigo']} />
      </div>
      <table className="text-sm border mb-6">
        <thead className="bg-gray-100"><tr><th className="p-2 border">{tx('Producto')}</th><th className="p-2 border">{tx('Repetición')}</th><th className="p-2 border">{tx('Código')}</th></tr></thead>
        <tbody>{Object.keys(clave).sort(ordenClave).map(k => (
          <tr key={k}><td className="p-2 border">{clave[k].vino}</td><td className="p-2 border text-center">{clave[k].rep}</td><td className="p-2 border text-center font-bold text-lg">{clave[k].codigo}</td></tr>))}
        </tbody>
      </table>
      <div className="flex flex-wrap items-center gap-3 mb-2">
        <h3 className="font-semibold">{tx('Bandeja por panelista (orden de presentación)')}</h3>
        <DescargarTabla archivo={`${nombreBase(est)}_${sel}_bandejas`} filas={filasBandeja} cols={colsBandeja} />
      </div>
      <table className="text-sm border">
        <thead className="bg-gray-100"><tr><th className="p-2 border">{tx('Panelista')}</th>{Array.from({ length: ses.NMuestras }, (_, i) => <th key={i} className="p-2 border">{i + 1}º</th>)}</tr></thead>
        <tbody>{pans.map(v => (
          <tr key={v}><td className="p-2 border font-bold">{v}{nombres[v] && <div className="text-xs font-normal text-gray-600">{nombres[v]}</div>}</td>
            {filas.filter(d => d.Valuador === v).sort((a, b) => a.Orden - b.Orden).map(d =>
              <td key={d.Orden} className="p-2 border text-center"><div className="font-bold text-base">{d.CodigoProducto}</div><div className="text-xs text-gray-500">{d.NombreProducto}</div></td>)}
          </tr>))}
        </tbody>
      </table>
      </>)}
    </div>
  );
}
