// Marco común de todas las pantallas: selector de idioma, pie con la autoría y aviso del modo demostración.
import React, { useState } from 'react';
import { tx, getIdioma, setIdioma } from '../i18n.js';

// =====================================================================
// autoría: una línea discreta al pie de todas las pantallas (panelistas y administración)
export const AUTOR = 'Aníbal Catania', CORREO = 'anibalacatania@gmail.com';

// selector de idioma ES / EN (queda guardado en el dispositivo)
export function SelectorIdioma({ claro = false, className = '' }) {
  const l = getIdioma();
  const b = k => `px-2 py-0.5 rounded-full text-xs font-bold transition ${l === k
    ? (claro ? 'bg-gray-800 text-white' : 'bg-white text-purple-800') : (claro ? 'text-gray-600 hover:bg-gray-200' : 'text-white/80 hover:bg-white/20')}`;
  return (
    <div className={`inline-flex items-center gap-0.5 rounded-full p-0.5 ${claro ? 'bg-gray-100' : 'bg-black/30 backdrop-blur'} ${className}`} role="group" aria-label="Idioma / Language" data-idioma={l}>
      <button type="button" onClick={() => setIdioma('es')} className={b('es')} aria-pressed={l === 'es'} lang="es" title="Español">ES</button>
      <button type="button" onClick={() => setIdioma('en')} className={b('en')} aria-pressed={l === 'en'} lang="en" title="English">EN</button>
    </div>);
}
export const Firma = () => (
  <footer className="no-print text-center text-xs text-white/50 px-4 pb-4 leading-relaxed">
    {tx('LibreSense · desarrollada por')} {AUTOR} ·{' '}
    <a href={`mailto:${CORREO}`} className="underline decoration-white/30 hover:text-white/80">{CORREO}</a> ·{' '}
    <a href={(__DEMO__ ? '../web/' : 'web/') + (getIdioma() === 'en' ? 'en/' : '')} className="underline decoration-white/30 hover:text-white/80">{tx('Qué es LibreSense')}</a>
    {/* solo en la administración: a los panelistas no se los distrae mientras evalúan */}
    {location.hash.startsWith('#admin') && <> ·{' '}<a href="https://cafecito.app/acatania77" target="_blank" rel="noopener" className="underline decoration-white/30 hover:text-white/80" data-cafecito>{tx('☕ Invitame un café')}</a></>}
  </footer>
);

// modo demostración: aviso fijo arriba, con el botón para volver a empezar
export function AvisoDemo() {
  const [seguro, setSeguro] = useState(false);
  return (
    <div className="no-print sticky top-0 z-50 bg-amber-300 text-amber-950 text-sm px-4 py-2 flex flex-wrap items-center gap-x-4 gap-y-1 shadow" data-aviso-demo>
      <span><b>{tx('🧪 Modo demostración.')}</b> {tx('Probá LibreSense con estudios de ejemplo: lo que hagas queda solo en este navegador y no se guarda en la nube.')}
        <span className="hidden md:inline"> {tx('Para hacer de panelista, abrí el link de un estudio (en Configuración) en otra pestaña y elegí uno de los últimos 3 números: todavía no respondieron.')}</span></span>
      <span className="ml-auto flex items-center gap-3">
        {seguro ? <><span>{tx('¿Borrar todo y volver a los ejemplos?')}</span><button onClick={() => import('../demo.js').then(m => m.reiniciarDemo())} className="font-bold underline" data-reiniciar-demo>{tx('Sí, empezar de nuevo')}</button>
            <button onClick={() => setSeguro(false)} className="underline">{tx('No')}</button></>
          : <button onClick={() => setSeguro(true)} className="font-semibold underline">{tx('Volver a empezar')}</button>}
        <a href={getIdioma() === 'en' ? '../web/en/#empezar' : '../web/#empezar'} className="font-semibold underline">{tx('Usar LibreSense de verdad')}</a>
        <SelectorIdioma claro />
      </span>
    </div>);
}
