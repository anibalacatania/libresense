// Consentimiento informado: editor del organizador, pantalla del panelista y registro.
import React, { useState, useEffect } from 'react';
import * as datos from 'datos';
import { tx } from '../i18n.js';
import { Campo, LS, aCSV, descargar, inp } from './comun.jsx';
import { normNombre } from './fichero.jsx';

// =====================================================================
// APP DEL PANELISTA
// =====================================================================
// =====================================================================
// Consentimiento informado: el texto lo escribe el organizador (con un modelo para completar); cada panelista
// lo lee y acepta antes de empezar. Se registra en progreso/{V}: _consentimiento (fecha) y _consVersion (qué texto).
// =====================================================================
export const modeloConsentimiento = () => tx('Te invitamos a participar en una evaluación sensorial organizada por [institución o grupo].\n\n• Vas a probar muestras de [producto]. Si tenés alguna alergia, intolerancia o restricción alimentaria, avisá antes de empezar.\n• Tu participación es voluntaria: podés dejar de participar en cualquier momento, sin dar explicaciones y sin ninguna consecuencia.\n• Tus respuestas se registran con un número, sin tu nombre, y se usan solo con fines de [investigación / docencia / control de calidad]. Los resultados se informan en conjunto, sin identificar a nadie.\n• Si querés que borremos tus respuestas, podés pedirlo.\n\nResponsable: [nombre], [email o teléfono].');
export const versionConsentimiento = c => { const t = `${(c && c.texto) || ''}|${(c && c.alergenos) || ''}`; let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
export const errorConsentimiento = c => (!c ? null : !String(c.texto || '').trim() ? tx('Escribí el texto del consentimiento informado o desactivalo.')
  : /\[[^\]]{2,}\]/.test(c.texto) ? tx('Completá los datos entre corchetes del consentimiento informado (por ejemplo, {0}).', c.texto.match(/\[[^\]]{2,}\]/)[0]) : null);
export const limpiarConsentimiento = c => (c ? { texto: String(c.texto || '').trim().slice(0, 5000), alergenos: String(c.alergenos || '').trim().slice(0, 300) } : null);

export function EditorConsentimiento({ valor, cambiar }) {
  const poner = v => { cambiar(v); if (v) LS.set('pf_consentimiento', v); };   // el último texto queda como modelo para el próximo estudio
  return (
    <div className={`rounded-lg ${valor ? 'p-3 bg-emerald-50 border border-emerald-200' : ''}`} data-editor-consentimiento>
      <label className="flex items-start gap-2 text-sm text-gray-700">
        <input type="checkbox" className="mt-1" checked={!!valor} onChange={e => poner(e.target.checked ? (LS.get('pf_consentimiento', null) || { texto: modeloConsentimiento(), alergenos: '' }) : null)} />
        <span><b>{tx('Pedir consentimiento informado')}</b> — {tx('antes de empezar, cada panelista lee el texto y acepta participar. Queda registrado quién aceptó y cuándo.')}</span>
      </label>
      {valor && <div className="mt-3 space-y-3">
        <Campo label={tx('Texto que lee el panelista')} ayuda={tx('Completá lo que está entre corchetes. El texto queda como modelo para tus próximos estudios.')}>
          <textarea className={inp + ' h-60 text-sm leading-relaxed'} value={valor.texto} onChange={e => poner({ ...valor, texto: e.target.value })} maxLength={5000} data-texto-consentimiento />
        </Campo>
        <Campo label={tx('Alérgenos o ingredientes a declarar (opcional)')} ayuda={tx('Se muestra destacado arriba del texto. Por ejemplo: contiene sulfitos; puede contener frutos secos.')}>
          <input className={inp} value={valor.alergenos || ''} onChange={e => poner({ ...valor, alergenos: e.target.value })} maxLength={300} data-alergenos />
        </Campo>
        <button type="button" onClick={() => poner({ ...valor, texto: modeloConsentimiento() })} className="text-xs text-purple-700 hover:underline">{tx('Volver al texto modelo')}</button>
      </div>}
    </div>);
}

// lo que ve el panelista (en la app de panelistas o en un cuestionario)
export function ContenidoConsentimiento({ estudio, aceptar, rechazar }) {
  const [ok, setOk] = useState(false);
  const c = estudio.consentimiento;
  return (
    <div data-consentimiento>
      <h1 className="text-2xl font-bold text-gray-800">{tx('Consentimiento informado')}</h1>
      <p className="text-sm text-gray-500 mb-4">{estudio.nombre}</p>
      {c.alergenos && <p className="rounded-lg border-2 border-amber-300 bg-amber-50 p-3 mb-4 text-amber-900" data-aviso-alergenos><b>⚠ {tx('Alérgenos:')}</b> {c.alergenos}</p>}
      <div className="text-gray-800 whitespace-pre-line leading-relaxed max-h-[55vh] overflow-y-auto border rounded-lg p-4 bg-gray-50" data-texto-consentimiento-panelista>{c.texto}</div>
      <label className="flex items-start gap-3 mt-4 text-gray-800 cursor-pointer">
        <input type="checkbox" className="w-6 h-6 mt-0.5 shrink-0" checked={ok} onChange={e => setOk(e.target.checked)} data-acepto-casilla />
        <span>{tx('Leí la información y acepto participar.')}</span>
      </label>
      <button disabled={!ok} onClick={aceptar} className="w-full mt-4 bg-purple-600 hover:bg-purple-700 disabled:opacity-40 text-white font-bold py-4 rounded-xl text-lg" data-aceptar-consentimiento>{tx('Acepto, empezar')}</button>
      <button onClick={rechazar} className="w-full mt-2 text-gray-600 py-2 hover:underline" data-rechazar-consentimiento>{tx('No acepto')}</button>
    </div>);
}
export function ConsentimientoRechazado({ releer, salir }) {
  return (
    <div className="text-center" data-consentimiento-rechazado>
      <p className="text-4xl mb-3">🙏</p>
      <h1 className="text-xl font-bold text-gray-800 mb-2">{tx('Gracias igual')}</h1>
      <p className="text-gray-600 mb-5">{tx('Sin tu consentimiento no participás de este estudio y no se registra ninguna respuesta.')}</p>
      <button onClick={releer} className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 rounded-xl mb-2">{tx('Volver a leer')}</button>
      {salir && <button onClick={salir} className="w-full text-gray-600 py-2 hover:underline">{tx('Salir')}</button>}
    </div>);
}

// registro en el estudio (pestaña Progreso o Respuestas): cuántos aceptaron y CSV
export function RegistroConsentimientos({ eid, est }) {
  const [prog, setProg] = useState(null);
  useEffect(() => datos.observarProgresoEstudio(eid, setProg), [eid]);
  if (!prog) return null;
  const ver = versionConsentimiento(est.consentimiento);
  const filas = Object.entries(prog).filter(([, p]) => p && p._consentimiento)
    .map(([v, p]) => ({ Panelista: v, Nombre: p._nombre || '', Fecha: p._consentimiento, Version: p._consVersion || '', TextoActual: p._consVersion === ver ? 'si' : 'no' }))
    .sort((a, b) => a.Fecha.localeCompare(b.Fecha));
  const viejos = filas.filter(f => f.TextoActual === 'no').length;
  const archivo = `consentimientos_${normNombre(est.nombre).replace(/[^a-z0-9]+/g, '_').slice(0, 40) || eid}.csv`;
  return (
    <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2 mb-4 text-sm no-print" data-registro-consentimientos>
      <div className="flex flex-wrap items-center gap-3">
        <span>🖊 <b>{tx('Consentimiento informado:')}</b> {filas.length === 1 ? tx('1 persona aceptó') : tx('{0} personas aceptaron', filas.length)}
          {viejos > 0 && <span className="text-amber-700"> {tx('({0} con una versión anterior del texto)', viejos)}</span>}</span>
        {filas.length > 0 && <button onClick={() => descargar(archivo, aCSV(filas, ['Panelista', 'Nombre', 'Fecha', 'Version', 'TextoActual'], ';', true))} className="text-purple-700 font-semibold hover:underline" data-csv-consentimientos>{tx('Descargar el registro (CSV)')}</button>}
        <details className="w-full"><summary className="cursor-pointer text-xs text-gray-600">{tx('Ver el texto')}</summary>
          {est.consentimiento.alergenos && <p className="mt-2 text-xs"><b>{tx('Alérgenos:')}</b> {est.consentimiento.alergenos}</p>}
          <p className="mt-2 text-xs text-gray-700 whitespace-pre-line">{est.consentimiento.texto}</p></details>
      </div>
    </div>);
}
