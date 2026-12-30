// Formularios de evaluación por atributo (QDA y RATA).
import { tx } from '../i18n.js';
import React from 'react';

// ---- formularios de evaluación por técnica
export const TituloGrupo = ({ b }) => (
  <>
    {b.mostrarG1 && <h3 className="text-2xl font-bold text-white mt-6 first:mt-0 mb-2 border-b border-white/20 pb-1">{b.g1}</h3>}
    {b.g2 && <h4 className="text-sm font-bold uppercase tracking-wide text-purple-200 mt-4 mb-2">{b.g2}</h4>}
  </>
);

export function EvaluacionDescriptiva({ bloques, valores, cambiar }) {
  return (
    <div>
      <h3 className="text-xl font-bold text-white mb-5">{tx('Evaluación de Atributos')}</h3>
      {bloques.map((b, i) => (
        <div key={i}>
          <TituloGrupo b={b}/>
          <div className="space-y-5 mb-5">
            {b.attrs.map(({ k, n }) => (
              <div key={k} className="bg-gradient-to-r from-slate-800/80 to-slate-700/80 rounded-lg p-5 border-2 border-slate-600/50 shadow-lg">
                <div className="flex justify-between items-center mb-3">
                  <label className="text-white font-semibold text-lg">{n}</label>
                  <span className="bg-gradient-to-r from-pink-500 to-rose-500 text-white px-5 py-2 rounded-full font-bold text-xl min-w-[70px] text-center shadow-lg">
                    {Number(valores[k] ?? 0).toFixed(1)}
                  </span>
                </div>
                <input type="range" min="0" max="10" step="0.1" value={valores[k] ?? 0}
                  onChange={e => cambiar(k, Number(e.target.value))}
                  className="w-full h-4 rounded-lg appearance-none cursor-pointer"
                  style={{ background: `linear-gradient(to right,#f59e0b 0%,#f59e0b ${(valores[k] || 0) * 10}%,#cbd5e1 ${(valores[k] || 0) * 10}%,#cbd5e1 100%)` }} />
                <div className="flex justify-between text-gray-200 font-semibold text-sm mt-2"><span>0</span><span>5</span><span>10</span></div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// RATA: tocar el descriptor si está presente → aparece la escala de intensidad.
// Valores: 0 = no marcado, -1 = marcado sin intensidad (no se puede enviar), 1..N = intensidad
export function EvaluacionRata({ bloques, valores, cambiar, etiquetas, faltan }) {
  const marcados = Object.values(valores).filter(v => v !== 0 && v != null).length;
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
        <h3 className="text-xl font-bold text-white">{tx('¿Qué descriptores percibís?')}</h3>
        <span className="text-purple-200 text-sm">{tx(marcados === 1 ? '{0} marcado' : '{0} marcados', marcados)}</span>
      </div>
      <p className="text-purple-100 text-sm mb-4">{tx('Tocá cada descriptor que esté')} <b>{tx('presente')}</b> {tx('y después indicá su intensidad. Si no está presente, dejalo sin marcar.')}</p>
      {bloques.map((b, i) => (
        <div key={i}>
          <TituloGrupo b={b}/>
          <div className="grid sm:grid-cols-2 gap-2 mb-4">
            {b.attrs.map(({ k, n }) => {
              const v = valores[k] ?? 0, on = v !== 0, falta = faltan.includes(k);
              return (
                <div key={k} id={'attr-' + k}
                  className={`rounded-xl border-2 transition-all ${on ? 'bg-white border-pink-400 shadow-lg' : 'bg-slate-800/70 border-slate-600/60'} ${falta ? 'ring-4 ring-red-500' : ''}`}>
                  <button type="button" onClick={() => cambiar(k, on ? 0 : -1)}
                    className="w-full flex items-center gap-3 px-4 py-3 text-left">
                    <span className={`w-6 h-6 shrink-0 rounded-md border-2 flex items-center justify-center font-bold ${on ? 'bg-pink-500 border-pink-500 text-white' : 'border-slate-400'}`}>{on ? '✓' : ''}</span>
                    <span className={`font-semibold text-lg ${on ? 'text-gray-900' : 'text-white'}`}>{n}</span>
                  </button>
                  {on && (
                    <div className="px-3 pb-3">
                      <div className={`grid gap-1`} style={{ gridTemplateColumns: `repeat(${etiquetas.length}, minmax(0, 1fr))` }}>
                        {etiquetas.map((et, j) => (
                          <button key={j} type="button" onClick={() => cambiar(k, j + 1)}
                            className={`py-2 rounded-lg font-bold text-sm border-2 ${v === j + 1 ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white border-transparent' : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-purple-400'}`}>
                            {et}
                          </button>
                        ))}
                      </div>
                      {etiquetas.length > 3 && <div className="flex justify-between text-xs text-gray-500 mt-1 px-1"><span>{tx('poco intenso')}</span><span>{tx('muy intenso')}</span></div>}
                      {v === -1 && <p className={`text-xs mt-1 ${falta ? 'text-red-600 font-bold' : 'text-gray-500'}`}>{tx('Elegí la intensidad')}</p>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
