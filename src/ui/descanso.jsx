// Descanso obligatorio entre muestras: el organizador fija los segundos (y, si quiere, un descanso más largo
// cada N muestras); al enviar una muestra el panelista ve una cuenta regresiva y no puede seguir hasta que termine.
// No hay descanso después de la última muestra de la sesión. Se guarda en el estudio como
// descanso: { seg, cada, largo } (cada y largo en 0 si no hay descanso largo).
// Los tiempos reales quedan en las respuestas (tsCliente de cada envío).
import React, { useState, useEffect } from 'react';
import { tx, getIdioma } from '../i18n.js';
import { LS } from './comun.jsx';

// técnicas con muestras de a una (en Napping, Sorting, Ranking y Perfil Flash se ven todas juntas;
// en el concurso el jurado salta entre muestras)
export const admiteDescanso = t => !['napping', 'sorting', 'ranking', 'flash', 'formulario', 'concurso'].includes(t);

export const SEG_MIN = 5, SEG_MAX = 900, LARGO_MAX = 1800;

export const errorDescanso = d => {
  if (!d) return null;
  const s = Number(d.seg);
  if (!(s >= SEG_MIN && s <= SEG_MAX)) return tx('El descanso entre muestras tiene que ser de {0} a {1} segundos.', SEG_MIN, SEG_MAX);
  if (Number(d.cada) > 0) {
    if (!(Number(d.cada) >= 2)) return tx('El descanso largo tiene que ser cada 2 muestras o más.');
    if (!(Number(d.largo) > s && Number(d.largo) <= LARGO_MAX)) return tx('El descanso largo tiene que ser más largo que el común y de {0} segundos como máximo.', LARGO_MAX);
  }
  return null;
};

export const limpiarDescanso = d => (!d ? null : {
  seg: Math.round(Number(d.seg)),
  cada: Number(d.cada) > 0 ? Math.round(Number(d.cada)) : 0,
  largo: Number(d.cada) > 0 ? Math.round(Number(d.largo)) : 0,
});

// segundos de descanso después de haber terminado nHechas muestras de la sesión (0 si no corresponde)
export const segundosDescanso = (d, nHechas) => {
  if (!d || !(d.seg > 0)) return 0;
  return d.cada > 0 && d.largo > 0 && nHechas > 0 && nHechas % d.cada === 0 ? d.largo : d.seg;
};

const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
export const textoDuracion = s => (s < 60 ? tx('{0} s', s) : s % 60 ? mmss(s) + ' min' : tx('{0} min', s / 60));

export function EditorDescanso({ valor, cambiar }) {
  const poner = v => { cambiar(v); if (v) LS.set('pf_descanso', v); };   // el último valor queda como modelo
  const num = (k, v) => poner({ ...valor, [k]: v === '' ? '' : Number(v) });
  const conLargo = !!(valor && Number(valor.cada) > 0);
  return (
    <div className={`rounded-lg ${valor ? 'p-3 bg-sky-50 border border-sky-200' : ''}`} data-editor-descanso>
      <label className="flex items-start gap-2 text-sm text-gray-700">
        <input type="checkbox" className="w-4 h-4 mt-0.5" checked={!!valor} data-activar-descanso
          onChange={e => poner(e.target.checked ? (LS.get('pf_descanso', null) || { seg: 120, cada: 0, largo: 0 }) : null)} />
        <span><b>{tx('Descanso obligatorio entre muestras')}</b> — {tx('después de enviar cada muestra (menos la última), el panelista ve una cuenta regresiva y no puede seguir hasta que termine. Sirve para que descansen los sentidos.')}</span>
      </label>
      {valor && (
        <div className="mt-2 ml-6 space-y-2 text-sm text-gray-700">
          <label className="flex flex-wrap items-center gap-2">{tx('Descanso de')}
            <input type="number" min={SEG_MIN} max={SEG_MAX} step="5" className="border-2 border-gray-200 rounded-lg px-2 py-1 w-24" value={valor.seg} onChange={e => num('seg', e.target.value)} data-seg-descanso />
            {tx('segundos')} {Number(valor.seg) >= 60 && <span className="text-gray-500">({textoDuracion(Number(valor.seg))})</span>}</label>
          <label className="flex items-start gap-2">
            <input type="checkbox" className="w-4 h-4 mt-0.5" checked={conLargo} data-activar-largo
              onChange={e => poner({ ...valor, cada: e.target.checked ? 4 : 0, largo: e.target.checked ? Math.max(300, Number(valor.seg) * 2) : 0 })} />
            <span>{tx('Además, un descanso más largo cada tantas muestras (por ejemplo, 5 minutos cada 4 copas).')}</span>
          </label>
          {conLargo && (
            <div className="ml-6 flex flex-wrap items-center gap-2">
              {tx('Cada')}
              <input type="number" min="2" max="50" className="border-2 border-gray-200 rounded-lg px-2 py-1 w-20" value={valor.cada} onChange={e => num('cada', e.target.value)} data-cada-descanso />
              {tx('muestras, descanso de')}
              <input type="number" min={SEG_MIN} max={LARGO_MAX} step="30" className="border-2 border-gray-200 rounded-lg px-2 py-1 w-24" value={valor.largo} onChange={e => num('largo', e.target.value)} data-largo-descanso />
              {tx('segundos')} {Number(valor.largo) >= 60 && <span className="text-gray-500">({textoDuracion(Number(valor.largo))})</span>}
            </div>)}
          <p className="text-xs text-gray-500">{tx('Si el panelista cierra la app o recarga la página, la cuenta sigue desde donde estaba.')}</p>
        </div>)}
    </div>
  );
}

// pantalla del panelista: cuenta regresiva grande; el botón se habilita al llegar a cero
export function PantallaDescanso({ hasta, largo, proxima, quien, salir }) {
  const resta = () => Math.max(0, Math.ceil((hasta - Date.now()) / 1000));
  const [s, setS] = useState(resta);
  useEffect(() => {
    const t = setInterval(() => {
      const r = resta(); setS(r);
      if (r === 0) { clearInterval(t); try { navigator.vibrate && navigator.vibrate(200); } catch {} }
    }, 250);
    return () => clearInterval(t);
  }, [hasta]);
  const listo = s === 0;
  return (
    <div className="min-h-screen py-6 px-4 flex items-center">
      <div className="max-w-md w-full mx-auto bg-white rounded-2xl shadow-2xl p-6 text-center" data-descanso>
        <p className="text-sm text-gray-500 mb-1">{quien}</p>
        <h1 className="text-2xl font-bold text-gray-800 mb-1">{largo ? tx('Descanso largo') : tx('Descanso')}</h1>
        <p className="text-gray-600 mb-5">{tx('Enjuagate la boca con agua y comé un poco de galleta o pan. Dejá descansar la nariz.')}</p>
        <p className={`text-7xl font-black tabular-nums mb-5 ${listo ? 'text-emerald-600' : 'text-sky-700'}`} data-cuenta-descanso aria-live="polite">{mmss(s)}</p>
        {proxima && <p className="text-gray-700 mb-4">{tx('Próxima muestra:')} <b className="text-xl">{getIdioma() === 'en' ? String(proxima).replace(/^Muestra (\d+)$/, 'Sample $1') : proxima}</b></p>}
        <button disabled={!listo} onClick={() => listo && salir(true)} data-seguir-descanso
          className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 disabled:from-gray-300 disabled:to-gray-300 disabled:text-gray-500 text-white font-bold py-4 rounded-xl text-lg">
          {listo ? tx('Seguir con la próxima muestra') : tx('Esperá a que termine el descanso')}</button>
        <button onClick={() => salir(false)} className="mt-4 text-sm text-gray-500 underline">{tx('Salir de la sesión')}</button>
      </div>
    </div>
  );
}
