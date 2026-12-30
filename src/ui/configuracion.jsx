// Configuración de un estudio: orden de sesiones, código de acceso, compartir, QR y cuestionario.
import React, { useState, useEffect } from 'react';
import * as datos from 'datos';
import { normalizarCodigo, generarCodigo } from '../acceso.js';
import { tx, getIdioma } from '../i18n.js';
import { Mensaje, btn, inp, textoError, urlBase } from './comun.jsx';
import { EditorCuestionario } from './armado.jsx';
import { BarraGithub } from './respaldo.jsx';
import { QuienEsQuien } from './fichero.jsx';
import { EditorDescanso, admiteDescanso, errorDescanso, limpiarDescanso } from './descanso.jsx';

// Código de acceso del estudio (opcional; por defecto no se pide)
export function SesionesEnOrdenConfig({ eid, est, recargar }) {
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState(null);
  const cambiar = async v => {
    setOcupado(true); setMsg(null);
    try { await datos.actualizarEstudio(eid, { sesionesEnOrden: v }); await recargar();
      setMsg({ t: 'ok', m: v ? tx('Listo: cada panelista va a poder abrir una sesión solo cuando haya terminado las anteriores.') : tx('Listo: los panelistas pueden hacer las sesiones en cualquier orden.') }); }
    catch (e) { setMsg({ t: 'error', m: textoError(e) }); }
    finally { setOcupado(false); }
  };
  const palabra = est.tecnica === 'concurso' ? 'serie' : tx('sesión');
  return (
    <section data-sesiones-en-orden>
      <h3 className="font-bold text-gray-800 mb-2">{tx('Orden de las')} {palabra === 'serie' ? tx('series') : tx('sesiones')}</h3>
      <label className="flex items-start gap-2 text-sm text-gray-700">
        <input type="checkbox" checked={!!est.sesionesEnOrden} disabled={ocupado} onChange={e => cambiar(e.target.checked)} className="w-4 h-4 mt-0.5" />
        <span><b>{tx('Hacer las')} {palabra === 'serie' ? tx('series') : tx('sesiones')} {tx('en orden')}</b>{tx(': un panelista no puede empezar la')} {palabra} {tx('2 sin haber terminado la 1, ni la 3 sin la 2, y así.')}
          <span className="block text-xs text-gray-500 mt-1">{tx('Se puede activar o desactivar en cualquier momento, sin borrar respuestas. Si alguien ya había empezado una')} {palabra} {tx('más adelante, la puede terminar.')}</span></span>
      </label>
      <Mensaje msg={msg}/>
    </section>
  );
}

export function AccesoConfig({ eid, est, recargar }) {
  const activo = !!est.accesoHash;
  const [codigo, setCodigo] = useState('');
  const [editando, setEditando] = useState(false);
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (activo) datos.leerCodigoAcceso(eid).then(setCodigo).catch(() => {}); else setCodigo(''); }, [eid, activo]);
  const guardar = async (nuevo, texto) => {
    setOcupado(true); setMsg(null);
    try { await datos.cambiarCodigoAcceso(eid, nuevo); await recargar(); setEditando(false); setMsg({ t: 'ok', m: texto }); }
    catch (e) { setMsg({ t: 'error', m: textoError(e) }); }
    finally { setOcupado(false); }
  };
  return (
    <section>
      <h3 className="font-bold text-gray-800 mb-1">{tx('Código de acceso')}</h3>
      <p className="text-sm text-gray-600 mb-2">{tx('Como la contraseña de una reunión de Zoom: los panelistas lo escriben antes de elegir su número, y Firebase rechaza las respuestas que no lo traen.')}
        {' '}{tx('Cada dispositivo lo pide una sola vez.')}</p>
      {activo && !editando ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono font-black text-3xl tracking-[0.25em] bg-purple-50 border-2 border-purple-200 rounded-xl px-4 py-2 text-purple-800" data-codigo>{codigo || '…'}</span>
          <button onClick={() => { setEditando(true); setCodigo(codigo || generarCodigo()); }} className={btn + ' bg-gray-100 hover:bg-gray-200'}>{tx('Cambiar')}</button>
          <button disabled={ocupado} onClick={() => guardar(null, tx('Listo: el estudio ya no pide código.'))} className={btn + ' bg-gray-100 hover:bg-gray-200'}>{tx('Dejar de pedir código')}</button>
        </div>
      ) : !activo && !editando ? (
        <button onClick={() => { setEditando(true); setCodigo(generarCodigo()); }} className={btn + ' bg-purple-600 hover:bg-purple-700 text-white'}>{tx('Pedir un código para entrar')}</button>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <input value={codigo} onChange={e => setCodigo(normalizarCodigo(e.target.value))} maxLength={12} className="border-2 border-gray-200 rounded-lg px-3 py-2 w-40 font-mono font-bold tracking-widest uppercase" />
          <button type="button" onClick={() => setCodigo(generarCodigo())} className="text-xs text-purple-700 underline">{tx('Otro código')}</button>
          <button disabled={ocupado || normalizarCodigo(codigo).length < 4} onClick={() => guardar(codigo, tx('Listo: el estudio pide el código ') + normalizarCodigo(codigo) + '.')}
            className={btn + ' bg-purple-600 hover:bg-purple-700 text-white'}>{ocupado ? tx('Guardando…') : tx('Guardar')}</button>
          <button onClick={() => { setEditando(false); if (activo) datos.leerCodigoAcceso(eid).then(setCodigo); }} className="text-sm text-gray-500 hover:underline">{tx('Cancelar')}</button>
          {activo && <span className="text-xs text-amber-700 w-full">{tx('Al cambiarlo, los panelistas que ya habían entrado van a tener que escribir el código nuevo.')}</span>}
        </div>
      )}
      <div className="mt-2"><Mensaje msg={msg}/></div>
    </section>
  );
}

// Compartir un estudio con administradores puntuales (solo el administrador total): lo ven, no lo modifican
export function Compartir({ eid, est, recargar }) {
  const [admins, setAdmins] = useState(null);
  const [sel, setSel] = useState(est.compartido || []);
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { datos.listarAdmins().then(l => setAdmins(l.filter(a => a.rol === 'admin' && a.email !== est.dueno))).catch(e => setMsg({ t: 'error', m: textoError(e) })); }, []);
  const cambio = JSON.stringify([...sel].sort()) !== JSON.stringify([...(est.compartido || [])].sort());
  const guardar = async () => {
    setOcupado(true); setMsg(null);
    try { await datos.actualizarEstudio(eid, { compartido: [...sel].sort() }); await recargar(); setMsg({ t: 'ok', m: sel.length ? tx('Listo: lo pueden ver ') + sel.join(', ') + '.' : tx('El estudio ya no está compartido.') }); }
    catch (e) { setMsg({ t: 'error', m: textoError(e) }); }
    finally { setOcupado(false); }
  };
  return (
    <section>
      <h3 className="font-bold text-gray-800 mb-1">{tx('Compartir con administradores')}</h3>
      <p className="text-sm text-gray-600 mb-2">{tx('Los administradores elegidos ven este estudio en su lista: progreso, planilla, análisis en vivo, resultados y análisis en R.')}
        <b> {tx('No lo pueden modificar, cerrar ni borrar.')}</b>{est.dueno && est.dueno !== datos.emailActual() ? <> {tx('Lo creó')} {est.dueno}{tx(', que ya lo ve.')}</> : ''}</p>
      {!admins ? <p className="text-sm text-gray-500">{tx('Cargando administradores…')}</p>
        : !admins.length ? <p className="text-sm text-gray-500">{tx('No hay otros administradores con rol “solo sus estudios”. Se agregan en Administradores.')}</p>
        : <div className="space-y-1 mb-3">{admins.map(a => (
            <label key={a.email} className="flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" className="w-4 h-4" checked={sel.includes(a.email)}
                onChange={e => setSel(x => e.target.checked ? [...new Set([...x, a.email])] : x.filter(y => y !== a.email))} />{a.email}</label>))}
          </div>}
      {admins && admins.length > 0 && <button disabled={!cambio || ocupado} onClick={guardar} className={btn + ' bg-sky-600 hover:bg-sky-700 text-white'}>{ocupado ? tx('Guardando…') : tx('Guardar')}</button>}
      <div className="mt-2"><Mensaje msg={msg}/></div>
    </section>
  );
}

// Código QR del link directo: se ve en pantalla, se descarga como imagen o se imprime en una hoja para la sala
// (la librería se carga solo cuando hace falta)
export const libQR = async () => { const m = await import('qrcode'); return m.default || m; };
export const svgQR = async (texto) => (await libQR()).toString(texto, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
export function QR({ link, className = 'w-40 h-40' }) {
  const [svg, setSvg] = useState('');
  useEffect(() => { let vivo = true; svgQR(link).then(x => { if (vivo) setSvg(x); }).catch(e => console.error('QR', e)); return () => { vivo = false; }; }, [link]);
  return <div className={`bg-white ${className}`} data-qr={link} dangerouslySetInnerHTML={{ __html: svg }} />;
}
export function CodigoQR({ link, nombre, eid, conCodigo }) {
  const archivo = nombre.replace(/[^\w\-]+/g, '_') + '_QR.png';
  const bajar = async () => {
    const url = await (await libQR()).toDataURL(link, { width: 1024, margin: 2, errorCorrectionLevel: 'M' });
    const a = document.createElement('a'); a.href = url; a.download = archivo; document.body.appendChild(a); a.click(); a.remove();
  };
  const imprimir = async () => {
    const w = window.open('', '_blank'); if (!w) return;
    const svg = await svgQR(link);
    const codigo = conCodigo ? await datos.leerCodigoAcceso(eid).catch(() => '') : '';
    const e = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    w.document.write(`<!DOCTYPE html><html lang="${getIdioma()}"><head><meta charset="utf-8"><title>QR · ${e(nombre)}</title>
      <style>body{font-family:system-ui,sans-serif;text-align:center;padding:12mm;color:#1e1b4b}h1{font-size:30pt;margin:0 0 4mm}
      p{font-size:15pt;color:#4b5563;margin:2mm 0}.qr{width:120mm;height:120mm;margin:8mm auto}.l{font-size:10pt;color:#6b7280;word-break:break-all}
      .pie{margin-top:12mm;font-size:9pt;color:#9ca3af}</style></head><body>
      <h1>${e(nombre)}</h1><p>${e(tx('Escaneá el código con la cámara del celular para entrar a la evaluación'))}</p>
      <div class="qr">${svg}</div>${codigo ? `<p style="font-size:18pt;color:#1e1b4b">${e(tx('Código de acceso:'))} <b style="font-family:monospace;letter-spacing:4px;font-size:26pt">${e(codigo)}</b></p>` : ''}<p class="l">${e(link)}</p><p class="pie">LibreSense</p>
      <script>window.onload=()=>setTimeout(()=>window.print(),300)<\/script></body></html>`);
    w.document.close();
  };
  return (
    <div className="flex flex-wrap items-center gap-4 mt-3">
      <QR link={link} className="w-40 h-40 border rounded-lg p-1" />
      <div className="space-y-2">
        <p className="text-sm text-gray-600 max-w-xs">{tx('Código QR del mismo link: los panelistas lo escanean con la cámara del celular y entran directo a este estudio.')}</p>
        <div className="flex flex-wrap gap-2">
          <button onClick={bajar} className={btn + ' bg-purple-600 hover:bg-purple-700 text-white'}>{tx('Descargar QR (imagen)')}</button>
          <button onClick={imprimir} className={btn + ' bg-gray-100 hover:bg-gray-200'}>{tx('Imprimir hoja con el QR')}</button>
        </div>
      </div>
    </div>
  );
}

// Descanso obligatorio entre muestras: se puede cambiar en cualquier momento, sin borrar respuestas
export function DescansoConfig({ eid, est, recargar }) {
  const [d, setD] = useState(est.descanso || null);
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const cambiado = JSON.stringify(limpiarDescanso(d)) !== JSON.stringify(est.descanso || null);
  const guardar = async () => {
    if (errorDescanso(d)) return setMsg({ t: 'error', m: errorDescanso(d) });
    setOcupado(true); setMsg(null);
    try { await datos.actualizarEstudio(eid, { descanso: limpiarDescanso(d) }); await recargar();
      setMsg({ t: 'ok', m: d ? tx('Descanso guardado. Rige desde la próxima muestra que envíe cada panelista.') : tx('Listo: ya no hay descanso obligatorio entre muestras.') }); }
    catch (e) { setMsg({ t: 'error', m: textoError(e) }); }
    finally { setOcupado(false); }
  };
  return (
    <section data-descanso-config>
      <h3 className="font-bold text-gray-800 mb-2">{tx('Descanso entre muestras')}</h3>
      <p className="text-sm text-gray-600 mb-2">{tx('Se puede agregar, cambiar o sacar en cualquier momento, sin borrar respuestas.')}</p>
      <EditorDescanso valor={d} cambiar={setD} />
      <button onClick={guardar} disabled={!cambiado || ocupado} className={btn + ' bg-purple-600 hover:bg-purple-700 text-white mt-2'} data-guardar-descanso>{ocupado ? tx('Guardando…') : tx('Guardar el descanso')}</button>
      <Mensaje msg={msg}/>
    </section>
  );
}

export function CuestionarioConfig({ eid, est, recargar }) {
  const [c, setC] = useState(est.cuestionario || null);
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const cambiado = JSON.stringify(c) !== JSON.stringify(est.cuestionario || null);
  const guardar = async () => {
    setOcupado(true); setMsg(null);
    try { await datos.actualizarEstudio(eid, { cuestionario: c && c.preguntas.length ? c : null }); setMsg({ t: 'ok', m: tx('Cuestionario guardado. Los panelistas lo ven la próxima vez que abran una sesión; las respuestas ya cargadas no cambian.') }); recargar(); }
    catch (e) { setMsg({ t: 'error', m: textoError(e) }); }
    finally { setOcupado(false); }
  };
  return (
    <section>
      <h3 className="font-bold text-gray-800 mb-2">{tx('Cuestionario del consumidor')}</h3>
      <p className="text-sm text-gray-600 mb-2">{tx('Se puede agregar, cambiar o sacar en cualquier momento, sin borrar respuestas.')}</p>
      <EditorCuestionario valor={c} cambiar={setC} />
      <button onClick={guardar} disabled={!cambiado || ocupado || (c && !c.preguntas.length)} className={btn + ' bg-purple-600 hover:bg-purple-700 text-white mt-2'}>{ocupado ? tx('Guardando…') : tx('Guardar el cuestionario')}</button>
      <Mensaje msg={msg}/>
    </section>
  );
}

export function Configuracion({ eid, est, rol, recargar, borrado, editar }) {
  const [nombre, setNombre] = useState(est.nombre);
  const [descripcion, setDescripcion] = useState(est.descripcion || '');
  const [confirmaTxt, setConfirmaTxt] = useState('');
  const [msg, setMsg] = useState(null);
  const [copiado, setCopiado] = useState(false);
  const [nResp, setNResp] = useState(null);
  const [borrarPaso, setBorrarPaso] = useState(0);   // 0 = botón; 1 = pidiendo confirmación
  const [confirmaBorrar, setConfirmaBorrar] = useState('');
  const [borrando, setBorrando] = useState(false);
  useEffect(() => { datos.contarRespuestas(eid).then(setNResp).catch(() => {}); }, [eid, borrarPaso]);
  const link = `${urlBase()}?e=${eid}`;
  const hacer = async (fn, ok) => { setMsg(null); try { await fn(); setMsg({ t: 'ok', m: ok }); await recargar(); } catch (e) { setMsg({ t: 'error', m: textoError(e) }); } };
  return (
    <div className="space-y-6 max-w-2xl">
      <Mensaje msg={msg}/>
      <section>
        <h3 className="font-bold text-gray-800 mb-2">{est.tecnica === 'formulario' ? tx('Link para responder el cuestionario') : tx('Link directo para los panelistas')}</h3>
        <p className="text-sm text-gray-600 mb-2">{tx('Abre este estudio sin pasar por la lista: para mandar por WhatsApp o mostrar el código QR en la sala.')}</p>
        <div className="flex gap-2">
          <input readOnly value={link} className={inp + ' mt-0 text-sm'} onFocus={e => e.target.select()} />
          <button onClick={() => { navigator.clipboard && navigator.clipboard.writeText(link); setCopiado(true); setTimeout(() => setCopiado(false), 1500); }}
            className={btn + ' bg-gray-100 hover:bg-gray-200 whitespace-nowrap'}>{copiado ? tx('¡Copiado!') : tx('Copiar')}</button>
        </div>
        <CodigoQR link={link} nombre={est.nombre} eid={eid} conCodigo={!!est.accesoHash} />
      </section>
      {editar && est.tecnica !== 'formulario' && <section>
        <h3 className="font-bold text-gray-800 mb-2">{tx('Editar el estudio')}</h3>
        <p className="text-sm text-gray-600 mb-2">{tx('Cambiar productos, descriptores o términos, repeticiones, panelistas y demás opciones. Se mantienen el link, el QR y el código de acceso.')}
          {nResp > 0 && <> {tx('Como ya tiene respuestas, para guardar los cambios hay que borrarlas.')}</>}</p>
        <button onClick={editar} className={btn + ' bg-purple-600 hover:bg-purple-700 text-white'}>{tx('✏️ Editar el estudio')}</button>
      </section>}
      {rol === 'super' && <section>
        <h3 className="font-bold text-gray-800 mb-2">{tx('Respaldo en GitHub')}</h3>
        <p className="text-sm text-gray-600 mb-2">{tx('Guarda este estudio en tu repositorio privado de respaldos (una carpeta con su README, las respuestas, el diseño y una copia completa).')}</p>
        <BarraGithub est={est} recargar={recargar} simple />
      </section>}
      {est.sesiones.length > 1 && <SesionesEnOrdenConfig eid={eid} est={est} recargar={recargar} />}
      {admiteDescanso(est.tecnica) && <DescansoConfig eid={eid} est={est} recargar={recargar} />}
      {!['concurso', 'formulario'].includes(est.tecnica) && <CuestionarioConfig eid={eid} est={est} recargar={recargar} />}
      {est.tecnica !== 'formulario' && <QuienEsQuien eid={eid} est={est} rol={rol} />}
      <AccesoConfig eid={eid} est={est} recargar={recargar} />
      <section>
        <h3 className="font-bold text-gray-800 mb-2">{tx('Estado')}</h3>
        <p className="text-sm text-gray-600 mb-2">{est.activo ? tx('Activo: aparece para los panelistas y acepta respuestas.') : tx('Cerrado: no aparece para los panelistas y no acepta respuestas nuevas.')}</p>
        <button onClick={() => hacer(() => datos.actualizarEstudio(eid, { activo: !est.activo }), est.activo ? tx('Estudio cerrado.') : tx('Estudio reabierto.'))}
          className={btn + (est.activo ? ' bg-amber-500 hover:bg-amber-600 text-white' : ' bg-emerald-600 hover:bg-emerald-700 text-white')}>
          {est.activo ? tx('Cerrar estudio') : tx('Reabrir estudio')}</button>
      </section>
      <section>
        <h3 className="font-bold text-gray-800 mb-2">{tx('Nombre y descripción')}</h3>
        <p className="text-sm text-gray-600 mb-2">{tx('Se cambian sin tocar las respuestas.')}</p>
        <input className={inp + ' mt-0'} value={nombre} onChange={e => setNombre(e.target.value)} aria-label={tx('Nombre')} />
        <textarea className={inp + ' h-24 text-sm'} value={descripcion} maxLength={2000} onChange={e => setDescripcion(e.target.value)} aria-label={tx('Descripción')}
          placeholder={tx('De qué se trata el estudio: objetivo, tratamientos, quién evalúa…')} />
        <button disabled={!nombre.trim() || (nombre === est.nombre && descripcion === (est.descripcion || ''))}
          onClick={() => hacer(() => datos.actualizarEstudio(eid, { nombre: nombre.trim(), descripcion: descripcion.trim().slice(0, 2000) }), tx('Nombre y descripción guardados.'))}
          className={btn + ' bg-purple-600 hover:bg-purple-700 text-white mt-2'}>{tx('Guardar')}</button>
      </section>
      {rol === 'super' && <Compartir eid={eid} est={est} recargar={recargar} />}
      <section className="border-2 border-amber-300 rounded-xl p-4">
        <h3 className="font-bold text-amber-800 mb-2">{tx('Borrar los datos (empezar de cero)')}</h3>
        <p className="text-sm text-gray-700 mb-2">
          {tx('Borra')} <b>{tx('todas las respuestas y el progreso')}</b> {tx('de los panelistas, pero')} <b>{tx('deja el estudio')}</b> {tx('con el mismo diseño, códigos y link.')}
          {' '}{tx('Sirve para probar el panel y después usarlo de verdad.')} {nResp != null && <>{tx('Ahora hay')} <b>{nResp}</b> {nResp === 1 ? tx('respuesta guardada') : tx('respuestas guardadas')}.</>}
        </p>
        {borrarPaso === 0 ? (
          <button disabled={!nResp} onClick={() => { setConfirmaBorrar(''); setBorrarPaso(1); }}
            className={btn + ' bg-amber-500 hover:bg-amber-600 text-white'}>{tx('Borrar datos…')}</button>
        ) : (
          <div className="bg-amber-50 rounded-lg p-3 space-y-2">
            <p className="text-sm text-amber-900">{tx('⚠️ Se van a borrar')} <b>{nResp}</b> {tx('respuestas.')} <b>{tx('No se puede deshacer')}</b>{tx(': si las necesitás, descargalas antes en Resultados.')}
              {tx('Para confirmar, escribí')} <b>{tx('BORRAR')}</b>:</p>
            <div className="flex gap-2">
              <input className={inp + ' mt-0'} value={confirmaBorrar} onChange={e => setConfirmaBorrar(e.target.value)} placeholder="BORRAR" />
              <button disabled={confirmaBorrar.trim().toUpperCase() !== 'BORRAR' || borrando}
                onClick={async () => {
                  setBorrando(true); setMsg(null);
                  try { const n = await datos.borrarRespuestas(eid); setMsg({ t: 'ok', m: tx('Listo: se borraron {0} respuestas. El estudio quedó vacío y listo para usar.', n) }); setBorrarPaso(0); await recargar(); }
                  catch (e) { setMsg({ t: 'error', m: textoError(e) }); }
                  finally { setBorrando(false); }
                }}
                className={btn + ' bg-red-600 hover:bg-red-700 text-white whitespace-nowrap'}>{borrando ? tx('Borrando…') : tx('Sí, borrar los datos')}</button>
              <button onClick={() => setBorrarPaso(0)} className={btn + ' bg-gray-100 hover:bg-gray-200'}>{tx('Cancelar')}</button>
            </div>
          </div>
        )}
      </section>
      <section className="border-2 border-red-200 rounded-xl p-4">
        <h3 className="font-bold text-red-700 mb-2">{tx('Borrar estudio')}</h3>
        <p className="text-sm text-gray-700 mb-2">{tx('Borra el estudio')} <b>{tx('y todas sus respuestas')}</b>{tx('. No se puede deshacer: descargá antes los resultados.')}
          {' '}{tx('Para confirmar, escribí el nombre del estudio:')}</p>
        <div className="flex gap-2">
          <input className={inp + ' mt-0'} value={confirmaTxt} onChange={e => setConfirmaTxt(e.target.value)} placeholder={est.nombre} />
          <button disabled={confirmaTxt !== est.nombre} onClick={async () => { try { await datos.borrarEstudio(eid); borrado(); } catch (e) { setMsg({ t: 'error', m: textoError(e) }); } }}
            className={btn + ' bg-red-600 hover:bg-red-700 text-white whitespace-nowrap'}>{tx('Borrar definitivamente')}</button>
        </div>
      </section>
    </div>
  );
}
