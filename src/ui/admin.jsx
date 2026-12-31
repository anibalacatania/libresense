// App del administrador: rutas, lista de estudios, archivo en carpetas, uso de Firebase, editar y duplicar.
import React, { useState, useEffect } from 'react';
import * as datos from 'datos';
import { fichaDe, esPregunta, TECNICAS, nombreTecnica, palabraLista } from '../tecnicas.js';
import { LIMITE_GRATIS, LIMITE_ESCRITURAS } from '../tamanio.js';
import { tx, txSiHay, loc } from '../i18n.js';
import { Cargando, LS, Lock, manualUrl, Mensaje, Tarjeta, btn, decSep, inp, textoError } from './comun.jsx';
import { IconoTecnica, NuevoEstudio, tecnicaPermitida } from './armado.jsx';
import { EstudioAdmin } from './estudio.jsx';
import { ConfigGithub, DescargarTodo, GuardarGithubDialogo } from './respaldo.jsx';
import { esDiferencia } from './diferencia.jsx';
import { Fichero, PersonaFichero } from './fichero.jsx';
import { Administradores, InformeEstudio } from './informe.jsx';
import { SelectorIdioma } from './marco.jsx';

// ---- rutas de la administración en el hash, para que funcionen "atrás" y "adelante" del navegador
//   #admin · #admin/archivados · #admin/carpeta/<nombre> · #admin/nuevo · #admin/admins
//   #admin/e/<id>[/<pestaña>] · #admin/editar/<id>[/estudio]
export let navegoEnApp = false;   // si hubo navegación dentro de la administración, "Cancelar" puede volver con history.back()
export const esRutaAdmin = h => h === '#admin' || h.startsWith('#admin/');
export function leerRuta(h) {
  const [, tipo = '', a = '', b = ''] = h.replace(/^#admin\/?/, '#/').split('/').map(x => { try { return decodeURIComponent(x); } catch { return x; } });
  if (tipo === 'archivados') return { tipo: 'lista', donde: '*' };
  if (tipo === 'carpeta' && a) return { tipo: 'lista', donde: a };
  if (tipo === 'nuevo') return { tipo: 'nuevo', tecnica: TECNICAS[a] && tecnicaPermitida(a) ? a : '' };
  if (tipo === 'admins') return { tipo: 'admins' };
  if (tipo === 'uso') return { tipo: 'uso' };
  if (tipo === 'informe' && a) return { tipo: 'informe', id: a };
  if (tipo === 'fichero') return a ? { tipo: 'persona', id: a } : { tipo: 'fichero' };
  if (tipo === 'e' && a) return { tipo: 'estudio', id: a, tab: b || 'progreso' };
  if (tipo === 'duplicar' && a) return { tipo: 'duplicar', id: a };
  if (tipo === 'editar' && a) return { tipo: 'editar', id: a, desde: b === 'estudio' ? 'estudio' : 'lista' };
  return { tipo: 'lista', donde: '' };
}
export function armarRuta(v) {
  const c = encodeURIComponent;
  if (v.tipo === 'lista') return v.donde === '*' ? '#admin/archivados' : v.donde ? '#admin/carpeta/' + c(v.donde) : '#admin';
  if (v.tipo === 'estudio') return `#admin/e/${c(v.id)}${v.tab && v.tab !== 'progreso' ? '/' + v.tab : ''}`;
  if (v.tipo === 'duplicar') return `#admin/duplicar/${c(v.id)}`;
  if (v.tipo === 'editar') return `#admin/editar/${c(v.id)}${v.desde === 'estudio' ? '/estudio' : ''}`;
  if (v.tipo === 'nuevo' && v.tecnica) return '#admin/nuevo/' + v.tecnica;
  if (v.tipo === 'informe') return '#admin/informe/' + c(v.id);
  if (v.tipo === 'persona') return '#admin/fichero/' + c(v.id);
  return '#admin/' + v.tipo;
}

export function AdminApp() {
  const [usuario, setUsuario] = useState(undefined);
  const [rol, setRol] = useState(null);
  const [msg, setMsg] = useState(null);
  const [hash, setHash] = useState(location.hash);
  useEffect(() => { const f = () => setHash(location.hash); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  const ruta = leerRuta(hash);
  const vista = (ruta.tipo === 'admins' || ruta.tipo === 'uso') && rol !== 'super' ? { tipo: 'lista', donde: '' } : ruta;   // la sección Administradores es solo del administrador total
  // ir a otra pantalla: queda en el historial del navegador ("atrás" vuelve acá);
  // con reemplazar, no (por ejemplo al guardar un formulario, para que "atrás" no vuelva al formulario)
  const setVista = (v, reemplazar = false) => {
    const h = armarRuta(v); if (h === location.hash) return;
    if (reemplazar) { history.replaceState(history.state, '', location.pathname + location.search + h); setHash(h); }
    else { navegoEnApp = true; location.hash = h; }
    window.scrollTo(0, 0);
  };

  useEffect(() => {
    let off = () => {};
    datos.iniciar().then(() => {
      off = datos.observarUsuario(async u => {
        setUsuario(u || null); setRol(null);
        if (u) { try { setRol(await datos.rolAdmin()); } catch (e) { setRol('no'); } }
      });
    }).catch(() => setMsg({ t: 'error', m: tx('No se pudo conectar con Firebase.') }));
    return () => off();
  }, []);

  const entrar = async () => {
    setMsg(null);
    try { await datos.entrarConGoogle(); }
    catch (e) { if (!e || e.code !== 'auth/popup-closed-by-user') setMsg({ t: 'error', m: tx('No se pudo entrar: ') + textoError(e) }); }
  };

  if (usuario === undefined || (usuario && !rol)) return <Cargando/>;

  if (!usuario) {
    return (
      <Tarjeta>
        <div className="text-center mb-6">
          <div className="w-12 h-12 mx-auto text-purple-600 mb-3"><Lock/></div>
          <h1 className="text-2xl font-bold text-gray-800">{tx('LibreSense')} <span className="text-base font-normal text-gray-500">{tx('· Administración')}</span></h1>
          <p className="text-gray-600 text-sm">{tx('Entrá con tu cuenta de Google')}</p>
        </div>
        <button onClick={entrar} className="w-full bg-white border-2 border-gray-300 hover:border-purple-500 text-gray-800 font-bold py-3 rounded-lg flex items-center justify-center gap-2">
          <span className="text-xl">G</span> {tx('Entrar con Google')}
        </button>
        <div className="mt-3"><Mensaje msg={msg}/></div>
        <p className="text-center mt-6"><a href="#" className="text-sm text-purple-700 hover:underline">{tx('← Ir a la app de panelistas')}</a></p>
      </Tarjeta>
    );
  }

  if (rol === 'registrable') {
    return (
      <Tarjeta>
        <h1 className="text-2xl font-bold text-gray-800 mb-2">{tx('Primer ingreso')}</h1>
        <p className="text-gray-600 mb-4">{tx('Todavía no hay ningún administrador. Podés registrarte como el primero con')} <b>{usuario.email}</b>.
          {tx('Después vas a poder agregar a otras personas desde la pestaña Administradores.')}</p>
        <button onClick={async () => { try { await datos.registrarPrimerAdmin(); setRol(await datos.rolAdmin()); } catch (e) { setMsg({ t: 'error', m: textoError(e) }); } }}
          className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 rounded-lg">{tx('Registrarme como administrador')}</button>
        <div className="mt-3"><Mensaje msg={msg}/></div>
        <button onClick={datos.salir} className="w-full mt-3 text-sm text-gray-500 hover:underline">{tx('Salir')}</button>
      </Tarjeta>
    );
  }

  if (rol !== 'admin' && rol !== 'super') {
    return (
      <Tarjeta>
        <h1 className="text-2xl font-bold text-gray-800 mb-2">{tx('Sin permiso')}</h1>
        <p className="text-gray-600 mb-4">{tx('La cuenta')} <b>{usuario.email}</b> {tx('no es administradora. Pedile a un administrador que la agregue.')}</p>
        <button onClick={datos.salir} className="w-full bg-gray-200 hover:bg-gray-300 font-semibold py-3 rounded-lg">{tx('Salir')}</button>
      </Tarjeta>
    );
  }

  return (
    <div className="min-h-screen py-6 px-4">
      <div className="max-w-6xl mx-auto bg-white rounded-2xl shadow-2xl p-5 sm:p-7 print-area">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5 no-print">
          <h1 className="text-2xl font-bold text-gray-800 cursor-pointer" onClick={() => setVista({ tipo: 'lista' })}>{tx('LibreSense')} <span className="text-base font-normal text-gray-500">{tx('· Administración')}</span></h1>
          <div className="flex gap-3 items-center text-sm">
            <button onClick={() => setVista({ tipo: 'lista' })} className={vista.tipo === 'lista' ? 'font-bold text-purple-700' : 'text-purple-700 hover:underline'}>{tx('Estudios')}</button>
            <button onClick={() => setVista({ tipo: 'fichero' })} className={vista.tipo === 'fichero' || vista.tipo === 'persona' ? 'font-bold text-purple-700' : 'text-purple-700 hover:underline'} data-nav-fichero>{tx('Panelistas')}</button>
            {rol === 'super' && <button onClick={() => setVista({ tipo: 'admins' })} className={vista.tipo === 'admins' ? 'font-bold text-purple-700' : 'text-purple-700 hover:underline'}>{tx('Administradores')}</button>}
            <a href="#" className="text-purple-700 hover:underline">{tx('App de panelistas')}</a>
            <a href={manualUrl()} target="_blank" rel="noopener" className="text-purple-700 hover:underline">{tx('Manual (PDF)')}</a>
            {rol === 'super' && <button onClick={() => setVista({ tipo: 'uso' })} className={vista.tipo === 'uso' ? 'font-bold text-purple-700' : 'text-purple-700 hover:underline'}>{tx('Uso')}</button>}
            <span className="text-gray-400">{usuario.email}{rol === 'admin' && <span className="ml-1 text-[11px] bg-gray-100 text-gray-600 rounded px-1.5 py-0.5">{tx('ve solo sus estudios')}</span>}</span>
            <button onClick={datos.salir} className="text-gray-500 hover:underline">{tx('Salir')}</button>
            <SelectorIdioma claro />
          </div>
        </div>
        {vista.tipo === 'lista' && <ListaEstudios rol={rol} yo={usuario.email} donde={vista.donde} setDonde={(d, rep) => setVista({ tipo: 'lista', donde: d }, rep)}
          abrir={id => setVista({ tipo: 'estudio', id })} nuevo={() => setVista({ tipo: 'nuevo' })} editar={id => setVista({ tipo: 'editar', id, desde: 'lista' })} duplicar={id => setVista({ tipo: 'duplicar', id })} irAUso={() => setVista({ tipo: 'uso' })} />}
        {vista.tipo === 'duplicar' && <DuplicarEstudio key={vista.id} eid={vista.id} creado={id => setVista({ tipo: 'estudio', id }, true)}
          cancelar={() => navegoEnApp ? history.back() : setVista({ tipo: 'lista' }, true)} />}
        {vista.tipo === 'editar' && <EditarEstudio key={vista.id} eid={vista.id} listo={id => setVista({ tipo: 'estudio', id }, true)}
          cancelar={() => navegoEnApp ? history.back() : setVista(vista.desde === 'estudio' ? { tipo: 'estudio', id: vista.id } : { tipo: 'lista' }, true)} />}
        {vista.tipo === 'nuevo' && <NuevoEstudio tecnicaElegida={vista.tecnica} elegirTecnica={t => setVista({ tipo: 'nuevo', tecnica: t }, true)}
          creado={id => setVista({ tipo: 'estudio', id }, true)} cancelar={() => setVista({ tipo: 'lista' })} />}
        {vista.tipo === 'estudio' && <EstudioAdmin key={vista.id} eid={vista.id} rol={rol} yo={usuario.email} tab={vista.tab} setTab={t => setVista({ ...vista, tab: t })}
          volver={(carpeta, rep) => setVista({ tipo: 'lista', donde: carpeta || '' }, rep)} editar={() => setVista({ tipo: 'editar', id: vista.id, desde: 'estudio' })} />}
        {vista.tipo === 'admins' && rol === 'super' && <Administradores yo={usuario.email} />}
        {vista.tipo === 'informe' && <InformeEstudio key={vista.id} eid={vista.id} rol={rol} volver={() => (navegoEnApp ? history.back() : setVista({ tipo: 'estudio', id: vista.id }, true))} />}
        {vista.tipo === 'fichero' && <Fichero rol={rol} abrir={id => setVista({ tipo: 'persona', id })} />}
        {vista.tipo === 'persona' && <PersonaFichero key={vista.id} id={vista.id} rol={rol} volver={() => setVista({ tipo: 'fichero' })} abrirEstudio={id => setVista({ tipo: 'estudio', id })} />}
        {vista.tipo === 'uso' && rol === 'super' && <div><h2 className="text-xl font-bold text-gray-800 mb-4">{tx('Uso de Firebase')}</h2><Almacenamiento grande />{!__DEMO__ && <ConfigGithub />}</div>}
      </div>
    </div>
  );
}

// ---- lista de estudios, con archivo en carpetas (como los chats archivados de WhatsApp)
export const puedeEditar = (e, rol, yo) => rol === 'super' || e.dueno === yo;
export const carpetasDe = lista => [...new Set(lista.map(e => e.carpeta).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));

// menú ⋮ de cada tarjeta (como en Google Drive)
export function MenuEstudio({ e, acciones }) {
  const [abierto, setAbierto] = useState(false);
  const item = (txt, fn, cls = 'text-gray-700') => (
    <button role="menuitem" onClick={() => { setAbierto(false); fn(e); }} className={`block w-full text-left px-4 py-2 text-sm hover:bg-purple-50 ${cls}`}>{txt}</button>);
  return (
    <div className="relative" onClick={ev => ev.stopPropagation()} onKeyDown={ev => ev.stopPropagation()}>
      <button aria-label={tx('Más opciones')} title={tx('Más opciones')} onClick={() => setAbierto(!abierto)}
        className={`w-8 h-8 rounded-full flex items-center justify-center text-xl leading-none text-gray-500 hover:bg-gray-100 hover:text-gray-800 ${abierto ? 'bg-gray-100' : ''}`}>⋮</button>
      {abierto && <>
        <div className="fixed inset-0 z-30" onClick={() => setAbierto(false)} />
        <div role="menu" className="absolute right-0 bottom-9 z-40 w-56 bg-white rounded-xl shadow-xl border border-gray-200 py-1">
          {item(tx('✏️ Editar'), acciones.editar)}
          {item(tx('⧉ Duplicar'), acciones.duplicar)}
          {acciones.github && item(tx('📦 Guardar en GitHub'), acciones.github)}
          {e.carpeta
            ? <>{item(tx('📁 Mover a otra carpeta'), acciones.archivar)}{item(tx('↩ Desarchivar'), acciones.desarchivar)}</>
            : item(tx('🗄 Archivar'), acciones.archivar)}
          {item(e.activo ? tx('⏸ Cerrar el estudio') : tx('▶ Reabrir el estudio'), acciones.activar)}
          <div className="border-t my-1" />
          {item(tx('🧹 Borrar datos…'), acciones.borrarDatos, 'text-red-700')}
        </div>
      </>}
    </div>
  );
}

// confirma y borra las respuestas (deja el estudio y su diseño)
export function BorrarDatosDialogo({ estudio, cerrar, listo }) {
  const [n, setN] = useState(null);
  const [txt, setTxt] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState(null);
  useEffect(() => { datos.contarRespuestas(estudio.id).then(setN).catch(e => setMsg({ t: 'error', m: textoError(e) })); }, []);
  const ok = async () => { setOcupado(true); setMsg(null);
    try { const k = await datos.borrarRespuestas(estudio.id); listo(k); } catch (e) { setMsg({ t: 'error', m: textoError(e) }); setOcupado(false); } };
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={cerrar}>
      <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md" onClick={e => e.stopPropagation()} role="dialog" aria-label={tx('Borrar datos')}>
        <h3 className="text-lg font-bold text-gray-800 mb-2">{tx('Borrar datos:')} {estudio.nombre}</h3>
        {n == null ? <p className="text-gray-500 text-sm">{tx('Contando respuestas…')}</p>
          : n === 0 ? <p className="text-sm text-gray-700">{tx('Este estudio no tiene respuestas guardadas: no hay nada para borrar.')}</p>
          : <>
            <p className="text-sm text-gray-700 mb-2">{tx('Se van a borrar')} <b>{n}</b> {tx('respuesta')}{n === 1 ? '' : 's'} {tx('y el progreso de los panelistas. El estudio queda con el mismo diseño, códigos y link,')}
              {' '}{tx('listo para usar de nuevo.')} <b>{tx('No se puede deshacer')}</b>{tx(': si las necesitás, descargalas antes en Resultados.')}</p>
            <p className="text-sm text-gray-700">{tx('Para confirmar, escribí')} <b>{tx('BORRAR')}</b>:</p>
            <input autoFocus className={inp} value={txt} onChange={e => setTxt(e.target.value)} placeholder="BORRAR" />
          </>}
        <Mensaje msg={msg}/>
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={cerrar} className={btn + ' bg-gray-100 hover:bg-gray-200'}>{n === 0 ? tx('Cerrar') : tx('Cancelar')}</button>
          {n > 0 && <button onClick={ok} disabled={txt.trim().toUpperCase() !== 'BORRAR' || ocupado} className={btn + ' bg-red-600 hover:bg-red-700 text-white'}>{ocupado ? tx('Borrando…') : tx('Sí, borrar los datos')}</button>}
        </div>
      </div>
    </div>
  );
}

export function TarjetaEstudio({ e, rol, yo, abrir, acciones }) {
  const editable = puedeEditar(e, rol, yo);
  return (
    <div role="button" tabIndex={0} onClick={() => abrir(e.id)} onKeyDown={ev => { if (ev.key === 'Enter') abrir(e.id); }} data-estudio={e.nombre}
      className="text-left border-2 border-gray-200 hover:border-purple-500 rounded-xl p-4 cursor-pointer flex flex-col">
      <div className="flex items-center justify-between gap-2">
        <p className="font-bold text-lg text-gray-800">{e.nombre}</p>
        <span className="flex gap-1 items-center shrink-0">{e.accesoHash && <span className="text-xs font-bold px-2 py-1 rounded-full bg-purple-100 text-purple-700" title={tx('Pide código de acceso')}>{tx('🔒 Código')}</span>}
          <span className={`text-xs font-bold px-2 py-1 rounded-full ${e.activo ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-200 text-gray-600'}`}>{e.activo ? tx('Activo') : tx('Cerrado')}</span></span>
      </div>
      <p className="text-sm text-gray-600"><span className={`inline-flex items-center gap-1 align-middle text-xs font-bold px-2 py-0.5 rounded-full mr-1 ${(TECNICAS[e.tecnica] || TECNICAS.descriptiva).color}`}><IconoTecnica k={e.tecnica} className="w-3.5 h-3.5" />{txSiHay((TECNICAS[e.tecnica] || TECNICAS.descriptiva).corto)}</span>
        {e.tecnica === 'formulario' ? <>{((e.formulario && e.formulario.preguntas) || []).filter(esPregunta).length} {tx('preguntas')}</> : e.tecnica === 'concurso' ? <>{e.sesiones.length} {e.sesiones.length === 1 ? tx('serie') : tx('series')} · {e.panelistas.length} {tx('jurados ·')}</> : <>{e.sesiones.length} {e.sesiones.length === 1 ? tx('sesión') : tx('sesiones')} · {e.panelistas.length} {tx('panelistas ·')}</>} {e.tecnica === 'formulario' ? '' : esDiferencia(e.tecnica) ? tx((e.diferencia && e.diferencia.pares) > 1 ? '{0} pares de muestras' : '{0} par de muestras', (e.diferencia && e.diferencia.pares) || 1) : e.tecnica === 'triangular' ? tx((e.triangular && e.triangular.pares) > 1 ? '{0} pares de muestras' : '{0} par de muestras', (e.triangular && e.triangular.pares) || 1) : e.tecnica === 'concurso' ? tx('ficha {0}', txSiHay(fichaDe(e).nombre).toLowerCase()) : e.tecnica === 'flash' || e.tecnica === 'libre' ? tx('descriptores propios') : e.tecnica === 'psp' ? tx('{0} polos', ((e.psp && e.psp.polos) || []).length) : e.tecnica === 'abierta' ? tx('comentarios libres') : e.tecnica === 'napping' ? tx('mapeo') : e.tecnica === 'sorting' ? tx('agrupamiento') : `${e.atributos.length} ${palabraLista(e.tecnica)}`}</p>
      {e.descripcion && <p className="text-sm text-gray-500 mt-1 line-clamp-2 whitespace-pre-line" title={e.descripcion}>{e.descripcion}</p>}
      <div className="flex items-end justify-between gap-2 mt-1">
        <p className="text-xs text-gray-400">{e.creado && <>{tx('Creado')} {new Date(e.creado).toLocaleDateString(loc())}</>}
          {rol === 'super' && (e.dueno ? <> {tx('· por')} <b className="text-gray-500">{e.dueno === yo ? tx('vos') : e.dueno}</b></> : <span title={tx('Creado antes de que existieran los roles')}> {tx('· creador sin registrar')}</span>)}</p>
        <span className="flex items-center gap-1">
          {e.github && rol === 'super' && <a href={e.github.url} target="_blank" rel="noopener" onClick={ev => ev.stopPropagation()} title={tx('Respaldado en GitHub el {0}', new Date(e.github.fecha).toLocaleString(loc()))}
            className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-gray-900 text-white hover:bg-black" data-github>📦 {new Date(e.github.fecha).toLocaleDateString(loc(), { day: '2-digit', month: '2-digit' })}</a>}
          {editable && <MenuEstudio e={e} acciones={acciones} />}
        </span>
      </div>
      {rol === 'super' && (e.compartido || []).length > 0 && <p className="text-xs text-sky-700 mt-1">{tx('Compartido con')} {e.compartido.join(', ')}</p>}
      {rol !== 'super' && e.dueno !== yo && <p className="text-xs mt-1"><span className="bg-sky-100 text-sky-800 font-semibold rounded-full px-2 py-0.5">{tx('Compartido con vos · solo lectura')}</span></p>}
    </div>
  );
}

// ventana para archivar (o mover) un estudio: elegir carpeta existente o crear una
export function ArchivarDialogo({ estudio, carpetas, cerrar, listo }) {
  const [carpeta, setCarpeta] = useState(estudio.carpeta || carpetas[0] || String(new Date().getFullYear()));
  const [nueva, setNueva] = useState(!carpetas.length);
  const [cerrarEst, setCerrarEst] = useState(!!estudio.activo);
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState(null);
  const nombre = carpeta.replace(/\s+/g, ' ').trim().slice(0, 60);
  const ok = async () => {
    setOcupado(true); setMsg(null);
    try { await datos.actualizarEstudio(estudio.id, { carpeta: nombre, ...(cerrarEst && estudio.activo ? { activo: false } : {}) }); listo(nombre); }
    catch (e) { setMsg({ t: 'error', m: textoError(e) }); setOcupado(false); }
  };
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={cerrar}>
      <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md" onClick={e => e.stopPropagation()} role="dialog" aria-label={tx('Archivar estudio')}>
        <h3 className="text-lg font-bold text-gray-800 mb-1">{estudio.carpeta ? tx('Mover a otra carpeta') : tx('Archivar')}: {estudio.nombre}</h3>
        <p className="text-sm text-gray-600 mb-3">{tx('Deja de aparecer en la lista principal y queda guardado en la carpeta, con todos sus datos.')}</p>
        {carpetas.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-2">
            {carpetas.map(c => (
              <button key={c} type="button" onClick={() => { setCarpeta(c); setNueva(false); }}
                className={`px-3 py-1.5 rounded-lg border-2 text-sm ${!nueva && carpeta === c ? 'border-purple-600 bg-purple-50 font-semibold' : 'border-gray-200 hover:border-purple-300'}`}>📁 {c}</button>))}
            <button type="button" onClick={() => { setNueva(true); setCarpeta(''); }}
              className={`px-3 py-1.5 rounded-lg border-2 border-dashed text-sm ${nueva ? 'border-purple-600 bg-purple-50 font-semibold' : 'border-gray-300'}`}>{tx('+ Carpeta nueva')}</button>
          </div>)}
        {nueva && <input autoFocus value={carpeta} onChange={e => setCarpeta(e.target.value)} placeholder={tx('Nombre de la carpeta (ej: Clases 2026)')} className={inp + ' mb-2'} />}
        {estudio.activo && (
          <label className="flex items-start gap-2 text-sm text-gray-700 mt-2">
            <input type="checkbox" checked={cerrarEst} onChange={e => setCerrarEst(e.target.checked)} className="w-4 h-4 mt-0.5" />
            <span>{tx('Cerrarlo también para los panelistas (recomendado: si no, sigue apareciendo en la app de panelistas)')}</span>
          </label>)}
        <Mensaje msg={msg}/>
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={cerrar} className={btn + ' bg-gray-100 hover:bg-gray-200'}>{tx('Cancelar')}</button>
          <button onClick={ok} disabled={!nombre || ocupado} className={btn + ' bg-purple-600 hover:bg-purple-700 text-white'}>{ocupado ? tx('Guardando…') : estudio.carpeta ? tx('Mover') : tx('Archivar')}</button>
        </div>
      </div>
    </div>
  );
}

// barra con el espacio aproximado que ocupan los datos en Firebase (solo el administrador total, que puede leer todo)
export const fmtBytes = b => b < 1024 ** 2 ? tx('{0} KB', (b / 1024).toLocaleString(loc(), { maximumFractionDigits: 0 }))
  : b < 1024 ** 3 ? tx('{0} MB', (b / 1024 ** 2).toLocaleString(loc(), { maximumFractionDigits: 1 })) : tx('{0} GB', (b / 1024 ** 3).toLocaleString(loc(), { maximumFractionDigits: 2 }));
export function Barra({ pct }) {
  const color = pct < 60 ? 'bg-emerald-500' : pct < 85 ? 'bg-amber-500' : 'bg-red-600';
  return (
    <div className="h-2 rounded-full bg-gray-100 overflow-hidden" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full ${color} rounded-full`} style={{ width: `${Math.max(Math.min(pct, 100), pct > 0 ? 0.8 : 0)}%` }} />
    </div>);
}
export const fmtPct = p => (p > 0 && p < 0.1 ? `< 0${decSep()}1` : p.toLocaleString(loc(), { maximumFractionDigits: 1 }));
export const hora = d => new Date(d).toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' });
export function Almacenamiento({ grande = false }) {
  const [d, setD] = useState(() => LS.get('pf_almac2', null));
  const [w, setW] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const escrituras = async () => { try { setW(await datos.estimarEscrituras()); } catch (e) { setError(textoError(e)); } };
  const calcular = async () => {
    setOcupado(true); setError('');
    try { const [x] = await Promise.all([datos.estimarAlmacenamiento(), escrituras()]); setD(x); LS.set('pf_almac2', x); }
    catch (e) { setError(textoError(e)); }
    finally { setOcupado(false); }
  };
  // el almacenamiento se recalcula solo una vez por día (unas 20 lecturas por estudio);
  // las escrituras de hoy, cada vez que se abre la lista (una consulta de conteo por estudio: muy barata)
  useEffect(() => { if (!d || Date.now() - new Date(d.cuando) > 864e5) calcular(); else escrituras(); }, []);
  const pa = d ? d.bytes / LIMITE_GRATIS * 100 : 0, pe = w ? w.escrituras / LIMITE_ESCRITURAS * 100 : 0;
  const reinicio = w ? new Date(new Date(w.desde).getTime() + 864e5) : null;
  const libres = w ? Math.max(0, Math.floor((LIMITE_ESCRITURAS - w.escrituras) / 2)) : 0;
  const consola = datos.proyectoId ? `https://console.firebase.google.com/project/${datos.proyectoId()}/usage` : null;
  return (
    <div className={grande ? 'text-sm text-gray-500 max-w-4xl' : 'mt-8 pt-4 border-t border-gray-100 text-xs text-gray-500'} data-almacenamiento>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <span className="font-semibold text-gray-600">{grande ? tx('Plan gratuito (Spark) · LibreSense y paneles comparten el mismo Firebase') : <>{tx('Uso de Firebase')} <span className="font-normal">{tx('(plan gratuito · LibreSense y paneles)')}</span></>}</span>
        <span className="flex gap-3">
          <button onClick={calcular} disabled={ocupado} className="text-purple-700 hover:underline disabled:opacity-50">{ocupado ? tx('Calculando…') : tx('Recalcular')}</button>
          {consola && <a href={consola} target="_blank" rel="noopener" className="text-purple-700 hover:underline">{tx('Uso real en Firebase')}</a>}
        </span>
      </div>
      <div className="grid sm:grid-cols-2 gap-x-6 gap-y-3">
        <div data-barra="almacenamiento">
          <div className="flex justify-between gap-2 mb-1"><span>{tx('Almacenamiento (estimado)')}</span>
            <span>{d ? <>≈ <b className="text-gray-700">{fmtBytes(d.bytes)}</b> {tx('de 1 GB (')}{fmtPct(pa)} %)</> : ocupado ? tx('Calculando…') : '—'}</span></div>
          <Barra pct={pa} />
          {d && <p className="mt-1">{tx('{0} documentos · estimado el {1}', d.docs.toLocaleString(loc()), new Date(d.cuando).toLocaleString(loc(), { dateStyle: 'short', timeStyle: 'short' }))}{d.parcial ? tx(' · parcial: hubo datos que no se pudieron leer') : ''}</p>}
        </div>
        <div data-barra="escrituras">
          <div className="flex justify-between gap-2 mb-1"><span>{tx('Escrituras de hoy (aprox.)')}</span>
            <span>{w ? <><b className="text-gray-700">{w.escrituras.toLocaleString(loc())}</b> {tx('de 20.000 (')}{fmtPct(pe)} %)</> : '—'}</span></div>
          <Barra pct={pe} />
          {w && <p className="mt-1">{tx('Alcanza para unas {0} respuestas más hoy · el cupo se reinicia a las {1}', libres.toLocaleString(loc()), hora(reinicio))}{w.parcial ? tx(' · parcial') : ''}</p>}
        </div>
      </div>
      {error && <p className="text-red-600 mt-1">{tx('No se pudo calcular:')} {error}</p>}
      <p className="mt-2 text-gray-400">{tx('Son estimaciones: Firebase no le informa a la página el uso exacto. El plan gratuito también limita las lecturas (50.000 por día); las cifras oficiales del día están en “Uso real en Firebase”.')}</p>
    </div>
  );
}

export function ListaEstudios({ abrir, nuevo, editar, duplicar, irAUso, rol, yo, donde = '', setDonde }) {
  const [lista, setLista] = useState(null);
  const [msg, setMsg] = useState(null);
  // donde (viene de la ruta): '' = principal · '*' = archivados · nombre de carpeta
  const [dialogo, setDialogo] = useState(null);
  const [renombrando, setRenombrando] = useState(null);
  const [borrarDe, setBorrarDe] = useState(null);
  const [githubDe, setGithubDe] = useState(null);
  // el administrador total ve todos; los demás, solo los que crearon (además lo controlan las reglas de Firebase)
  // y los que el administrador total compartió con ellos (solo lectura)
  const cargar = () => datos.listarEstudios().then(l => setLista(rol === 'super' ? l : l.filter(e => e.dueno === yo || (e.compartido || []).includes(yo)))).catch(e => setMsg({ t: 'error', m: textoError(e) }));
  useEffect(() => { cargar(); }, []);
  const desarchivar = async e => { try { await datos.actualizarEstudio(e.id, { carpeta: '' }); setMsg({ t: 'ok', m: tx('“{0}” volvió a la lista principal.', e.nombre) }); cargar(); } catch (er) { setMsg({ t: 'error', m: textoError(er) }); } };
  const renombrar = async (vieja, nueva) => {
    const n = nueva.replace(/\s+/g, ' ').trim().slice(0, 60); if (!n || n === vieja) { setRenombrando(null); return; }
    try { await Promise.all(lista.filter(e => e.carpeta === vieja && puedeEditar(e, rol, yo)).map(e => datos.actualizarEstudio(e.id, { carpeta: n })));
      setRenombrando(null); setDonde(n, true); cargar(); } catch (er) { setMsg({ t: 'error', m: textoError(er) }); }
  };
  const activar = async e => { try { await datos.actualizarEstudio(e.id, { activo: !e.activo }); setMsg({ t: 'ok', m: `“${e.nombre}” ${e.activo ? 'quedó cerrado: ya no aparece para los panelistas.' : 'está abierto de nuevo para los panelistas.'}` }); cargar(); } catch (er) { setMsg({ t: 'error', m: textoError(er) }); } };
  const acciones = { ...(rol === 'super' && !__DEMO__ ? { github: setGithubDe } : {}), editar: e => editar(e.id), duplicar: e => duplicar(e.id), archivar: setDialogo, desarchivar, activar, borrarDatos: setBorrarDe };
  const tarjetas = l => <div className="grid sm:grid-cols-2 gap-3">{l.map(e => <TarjetaEstudio key={e.id} e={e} rol={rol} yo={yo} abrir={abrir} acciones={acciones} />)}</div>;
  if (!lista) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando…')}</p></div>;
  const carpetas = carpetasDe(lista);
  const principal = lista.filter(e => !e.carpeta), archivados = lista.filter(e => e.carpeta);
  const enCarpeta = donde && donde !== '*' ? lista.filter(e => e.carpeta === donde) : [];
  const vista = donde === '*' || (donde && enCarpeta.length) ? donde : '';
  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        {vista === ''
          ? <h2 className="text-xl font-bold text-gray-800">{tx('Estudios')}</h2>
          : <div className="flex items-center gap-2 text-xl font-bold text-gray-800">
              <button onClick={() => setDonde('')} className="text-sm font-normal text-purple-700 hover:underline">{tx('← Estudios')}</button>
              {vista === '*' ? <span>{tx('🗄 Archivados')}</span>
                : <><button onClick={() => setDonde('*')} className="text-sm font-normal text-purple-700 hover:underline">{tx('Archivados')}</button><span>/ 📁 {vista}</span></>}
            </div>}
        <span className="flex items-start gap-2">
          {vista === '' && <DescargarTodo lista={lista} />}
          <button onClick={nuevo} className={btn + ' bg-purple-600 hover:bg-purple-700 text-white'}>{tx('+ Nuevo estudio')}</button>
        </span>
      </div>
      <Mensaje msg={msg}/>
      {vista === '' && (<>
        {archivados.length > 0 && (
          <button onClick={() => setDonde('*')} className="w-full flex items-center justify-between border-2 border-dashed border-gray-300 hover:border-purple-400 rounded-xl px-4 py-3 mb-3 text-left">
            <span className="font-semibold text-gray-700">{tx('🗄 Archivados')}</span>
            <span className="text-sm text-gray-500">{tx(archivados.length === 1 ? '1 estudio' : '{0} estudios', archivados.length)} {tx('en')} {tx(carpetas.length === 1 ? '1 carpeta' : '{0} carpetas', carpetas.length)} →</span>
          </button>)}
        {!lista.length ? <p className="text-gray-500 border-2 border-dashed rounded-xl p-8 text-center">{tx('Todavía no hay estudios. Creá el primero con “Nuevo estudio”.')}</p>
          : !principal.length ? <p className="text-gray-500 border-2 border-dashed rounded-xl p-8 text-center">{tx('Todos los estudios están archivados.')}</p>
          : tarjetas(principal)}
      </>)}
      {vista === '*' && (
        !carpetas.length ? <p className="text-gray-500 border-2 border-dashed rounded-xl p-8 text-center">{tx('No hay estudios archivados. Para archivar uno, tocá “🗄 Archivar” en su tarjeta.')}</p>
        : <div className="grid sm:grid-cols-3 gap-3">{carpetas.map(c => { const n = archivados.filter(e => e.carpeta === c).length; return (
            <button key={c} onClick={() => setDonde(c)} data-carpeta={c} className="text-left border-2 border-gray-200 hover:border-purple-500 rounded-xl p-4">
              <p className="font-bold text-gray-800 text-lg">📁 {c}</p><p className="text-sm text-gray-500">{tx(n === 1 ? '1 estudio' : '{0} estudios', n)}</p>
            </button>); })}</div>)}
      {vista !== '' && vista !== '*' && (<>
        <div className="flex items-center gap-3 mb-3 text-sm">
          {renombrando !== null
            ? <form className="flex gap-2 items-center" onSubmit={e => { e.preventDefault(); renombrar(vista, renombrando); }}>
                <input autoFocus value={renombrando} onChange={e => setRenombrando(e.target.value)} className="border-2 border-gray-200 rounded-lg px-2 py-1" />
                <button className={btn + ' bg-purple-600 text-white py-1'}>{tx('Guardar')}</button>
                <button type="button" onClick={() => setRenombrando(null)} className="text-gray-500 hover:underline">{tx('Cancelar')}</button></form>
            : <button onClick={() => setRenombrando(vista)} className="text-purple-700 hover:underline">{tx('Cambiar el nombre de la carpeta')}</button>}
        </div>
        {tarjetas(enCarpeta)}
      </>)}
      {githubDe && <GuardarGithubDialogo estudio={githubDe} cerrar={() => setGithubDe(null)} listo={() => cargar()} irAConfig={() => { setGithubDe(null); irAUso && irAUso(); }} />}
      {borrarDe && <BorrarDatosDialogo estudio={borrarDe} cerrar={() => setBorrarDe(null)}
        listo={n => { setMsg({ t: 'ok', m: tx('Se borraron {0} respuestas de “{1}”. El estudio quedó vacío y listo para usar.', n, borrarDe.nombre) }); setBorrarDe(null); cargar(); }} />}
      {dialogo && <ArchivarDialogo estudio={dialogo} carpetas={carpetas.filter(c => c !== dialogo.carpeta)} cerrar={() => setDialogo(null)}
        listo={c => { setMsg({ t: 'ok', m: tx('“{0}” quedó en la carpeta {1}.', dialogo.nombre, c) }); setDialogo(null); cargar(); }} />}
    </div>
  );
}

// formulario a partir de un estudio ya creado (para editarlo)
export function formDesde(est, priv) {
  const P = priv.parametros || {};
  const vinos = (P.vinos || [...new Set(priv.filas.map(f => f.NombreProducto).filter(v => !/ \(dup\)$/.test(v)))]).filter(v => est.tecnica !== 'psp' || !/ \(polo [A-H]\)$/.test(v));
  const atrTxt = est.estructura ? est.estructura.map(i => i.t === 'g1' ? '# ' + i.n : i.t === 'g2' ? '## ' + i.n : i.n).join('\n') : (est.atributos || []).join('\n');
  const tareas = (est.napping && est.napping.tareas) || [];
  const parcial = tareas.length > 0 && !(tareas.length === 1 && tareas[0] === 'Global');
  const fila1 = priv.filas[0];
  const prefijo = P.prefijo || (est.ordenFijo && est.tecnica !== 'napping' && fila1 ? String(fila1.CodigoProducto).replace(/\s*\d+$/, '') : tx('Muestra'));
  return {
    nombre: est.nombre, descripcion: est.descripcion || '', cuestionario: est.cuestionario || null, consentimiento: est.consentimiento || null, descanso: est.descanso || null, polosTxt: (P.polos || []).join('\n'), pspModo: (est.psp && est.psp.modo) || 'escala', pspCiegos: !!(est.psp && est.psp.ciegos), abierta: est.abierta || null, vinosTxt: vinos.join('\n'), porSesion: P.porSesion ?? 8, reps: P.reps ?? (est.sesiones || []).length ?? 1,
    nPan: P.nPanelistas ?? (est.panelistas || []).length, parejo: !!P.parejo, repetirCodigos: !!P.repetirCodigos, conNombre: !!est.conNombre, sesionesEnOrden: !!est.sesionesEnOrden, semilla: P.semilla ?? 1, atrTxt, tecnica: est.tecnica || 'descriptiva',
    escala: est.escala || 3, ordenAzar: !!est.ordenAzar, sugTxt: (est.sugerencias || []).join('\n'), dupTxt: (P.duplicados || []).join('\n'),
    hoja: (est.napping && est.napping.hoja) || 'rect', parcial, focosTxt: parcial ? tareas.join('\n') : 'Aspecto\nAroma\nBoca',
    palabras: (est.napping && est.napping.palabras) || (est.sorting && est.sorting.palabras) || 'opcional',
    gusto: est.cata ? est.cata.gusto !== false : true, conIdeal: !!(est.cata && est.cata.ideal), fijo: !!est.ordenFijo, prefijo: prefijo || tx('Muestra'),
    durTemp: (est.temporal && est.temporal.duracion) || 60, finTemp: (est.temporal && est.temporal.fin) || (est.tecnica === 'tcata' ? 'fijo' : 'libre'),
    conImagenes: !!((est.sorting && est.sorting.imagenes) || (est.napping && est.napping.imagenes)), imagenes: P.imagenes || null,
    rkTipo: (est.ranking && est.ranking.tipo) || 'preferencia', rkAtributo: (est.ranking && est.ranking.atributo) || '',
  };
}

// carga el estudio y abre el mismo formulario de "Nuevo estudio", en modo edición
export function EditarEstudio({ eid, listo, cancelar }) {
  const [x, setX] = useState(null);
  const [msg, setMsg] = useState(null);
  useEffect(() => { Promise.all([datos.leerEstudio(eid), datos.disenoPrivado(eid)]).then(([est, priv]) => setX({ est, priv })).catch(e => setMsg({ t: 'error', m: textoError(e) })); }, [eid]);
  if (!x) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando…')}</p></div>;
  if (!x.est) return <p className="text-gray-500">{tx('No se encontró el estudio.')}</p>;
  return <NuevoEstudio editar={{ eid, ...x }} creado={listo} cancelar={cancelar} />;
}

// carga un estudio y abre "Nuevo estudio" con todo copiado y otro nombre: se crea como estudio aparte (sin respuestas)
export function DuplicarEstudio({ eid, creado, cancelar }) {
  const [x, setX] = useState(null);
  const [msg, setMsg] = useState(null);
  useEffect(() => { Promise.all([datos.leerEstudio(eid), datos.disenoPrivado(eid), datos.listarEstudios().catch(() => [])]).then(([est, priv, todos]) => {
    const usados = new Set(todos.map(e => e.nombre));
    let nombre = tx('{0} (copia)', est.nombre); for (let i = 2; usados.has(nombre); i++) nombre = tx('{0} (copia {1})', est.nombre, i);
    setX({ est, priv, nombre, origen: eid });
  }).catch(e => setMsg({ t: 'error', m: textoError(e) })); }, [eid]);
  if (!x) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Cargando…')}</p></div>;
  if (!tecnicaPermitida(x.est.tecnica || 'descriptiva')) return <div data-sin-permiso-tecnica>
    <Mensaje msg={{ t: 'error', m: tx('Tu cuenta no tiene permiso para crear estudios de {0}. Pedíselo al administrador total.', nombreTecnica(x.est.tecnica)) }}/>
    <button onClick={cancelar} className="text-sm text-purple-700 hover:underline">{tx('Volver')}</button></div>;
  return <NuevoEstudio base={x} creado={creado} cancelar={cancelar} />;
}
