// LibreSense: punto de entrada. Elige entre la app del panelista y la de administración (index.html#admin).
// El código está dividido por tema en src/ui/ (ver CONTRIBUTING.md).
import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import * as datos from 'datos';
import { tx, getIdioma, alCambiarIdioma } from './i18n.js';
import { PanelApp } from './ui/panelista.jsx';
import { AdminApp, esRutaAdmin } from './ui/admin.jsx';
import { AvisoDemo, Firma, SelectorIdioma } from './ui/marco.jsx';

function Raiz() {
  const [hash, setHash] = useState(location.hash);
  const [listo, setListo] = useState(!__DEMO__);
  const [, setIdiomaVisto] = useState(getIdioma());
  useEffect(() => alCambiarIdioma(setIdiomaVisto), []);   // al cambiar de idioma se vuelve a dibujar todo
  useEffect(() => { const f = () => setHash(location.hash); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  useEffect(() => {
    if (!__DEMO__) return;
    if (!location.hash && !location.search) location.hash = '#admin';   // la demo arranca en la administración
    import('./demo.js').then(m => m.sembrarDemo(datos)).catch(e => console.error(e)).finally(() => setListo(true));
  }, []);
  if (!listo) return <div className="min-h-screen grid place-items-center text-white text-lg">{tx('Preparando la demostración…')}</div>;
  const admin = esRutaAdmin(hash);
  return <>{__DEMO__ && <AvisoDemo/>}
    {!__DEMO__ && !admin && <SelectorIdioma className="no-print fixed top-2 right-2 z-40" />}
    {admin ? <AdminApp/> : <PanelApp/>}<Firma/>
    {!__DEMO__ && admin && <div className="no-print text-center pb-4"><SelectorIdioma /></div>}</>;
}
createRoot(document.getElementById('root')).render(<Raiz/>);
