// Armado de estudios: elegir técnica, formulario general (QDA, RATA, CATA…) y cuestionario del consumidor.
import React, { useState, useEffect, useMemo } from 'react';
import * as datos from 'datos';
import { tamaniosSesiones, generarDiseno, generarDisenoFlash, generarDisenoFijo, generarDisenoNapFijo } from '../diseno.js';
import { GUSTO } from '../cata.js';
import { normalizarCodigo, generarCodigo } from '../acceso.js';
import { PREGUNTAS_PERFIL, PERFIL_POR_DEFECTO, parsearPreguntasPropias, TECNICAS, nombreTecnica, palabraLista, parsearDescriptores, HOJAS } from '../tecnicas.js';
import { tx, txSiHay } from '../i18n.js';
import { Bloque, Campo, LS, Mensaje, inp, textoError } from './comun.jsx';
import { EditorConsentimiento, errorConsentimiento, limpiarConsentimiento } from './consentimiento.jsx';
import { EditorDescanso, admiteDescanso, errorDescanso, limpiarDescanso } from './descanso.jsx';
import { LETRAS_POLOS, nombreCiego } from './psp.jsx';
import { N_PALABRAS } from './abiertas.jsx';
import { EditorImagenes } from './sorting.jsx';
import { formDesde } from './admin.jsx';
import { FormConcurso } from './concurso.jsx';
import { FormTriangular } from './triangular.jsx';
import { FormFormulario } from './formulario.jsx';
import { esTemporal } from './temporal.jsx';
import { FormDiferencia, esDiferencia } from './diferencia.jsx';

// ---- editor del cuestionario del consumidor (formulario del estudio y Configuración). valor = null (sin cuestionario)
// o { momento: 'inicio' | 'fin', preguntas: [{ id, texto, opciones }] }
export function EditorCuestionario({ valor, cambiar }) {
  const ids = new Set((valor ? valor.preguntas : []).map(p => p.id));
  const propiasTxt = useMemo(() => (valor ? valor.preguntas.filter(p => /^p\d+$/.test(p.id)).map(p => [p.texto, ...p.opciones].join(' ; ')).join('\n') : ''), []);
  const [txt, setTxt] = useState(propiasTxt);
  const armar = (sel, t, momento) => ({ momento, preguntas: [...PREGUNTAS_PERFIL.filter(p => sel.has(p.id)), ...parsearPreguntasPropias(t)] });
  const activo = !!valor;
  const momento = (valor && valor.momento) || 'fin';
  const sel = new Set(PREGUNTAS_PERFIL.filter(p => ids.has(p.id)).map(p => p.id));
  return (
    <div className={`rounded-lg ${activo ? 'p-3 bg-sky-50 border border-sky-200' : ''}`} data-editor-cuestionario>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={activo} onChange={e => cambiar(e.target.checked ? armar(new Set(PERFIL_POR_DEFECTO), txt, 'fin') : null)} className="w-4 h-4 mt-0.5" />
        <span><b>{tx('Cuestionario del consumidor')}</b> {tx('(opcional): edad, género, consumo… Una sola vez por panelista; sirve para describir la muestra de consumidores y para segmentar los resultados.')}</span>
      </label>
      {activo && (
        <div className="mt-3 ml-6 space-y-3 text-sm">
          <div className="space-y-1">
            {PREGUNTAS_PERFIL.map(p => (
              <label key={p.id} className="flex items-start gap-2">
                <input type="checkbox" checked={sel.has(p.id)} className="mt-0.5"
                  onChange={e => { const n = new Set(sel); e.target.checked ? n.add(p.id) : n.delete(p.id); cambiar(armar(n, txt, momento)); }} />
                <span>{txSiHay(p.texto)} <span className="text-gray-400 text-xs">{p.opciones.length ? p.opciones.map(txSiHay).join(' · ') : tx('respuesta libre')}</span></span>
              </label>))}
          </div>
          <div>
            <p className="font-semibold text-gray-700">{tx('Preguntas propias (opcional)')}</p>
            <p className="text-xs text-gray-500 mb-1">{tx('Una por línea. Para dar opciones, separalas con punto y coma; sin opciones, la respuesta es libre.')}</p>
            <textarea className={inp + ' h-20 font-mono text-xs'} value={txt} placeholder={tx('¿Comprás yogur en el supermercado? ; Sí ; No\n¿Qué sabor preferís?')}
              onChange={e => { setTxt(e.target.value); cambiar(armar(sel, e.target.value, momento)); }} />
          </div>
          <div className="flex flex-wrap gap-4">
            <span className="font-semibold text-gray-700">{tx('¿Cuándo?')}</span>
            <label className="flex items-center gap-1"><input type="radio" checked={momento === 'inicio'} onChange={() => cambiar(armar(sel, txt, 'inicio'))} /> {tx('Antes de la primera muestra')}</label>
            <label className="flex items-center gap-1"><input type="radio" checked={momento === 'fin'} onChange={() => cambiar(armar(sel, txt, 'fin'))} /> {tx('Al terminar la sesión (recomendado)')}</label>
          </div>
          {valor.preguntas.length === 0 && <p className="text-xs text-amber-700">{tx('Elegí al menos una pregunta.')}</p>}
        </div>)}
    </div>
  );
}

// técnicas que el administrador puede usar al crear estudios (el administrador total, todas; ver Administradores)
export const tecnicaPermitida = k => { const p = datos.misPermisos ? datos.misPermisos() : null; return !p || !p.tecnicas || p.tecnicas.includes(k); };
// catálogo para elegir la técnica (primer paso de "Nuevo estudio"): solo las permitidas, más la actual si se está editando
export const catalogoTecnicas = (actual) => todasLasTecnicas().filter(x => tecnicaPermitida(x.k) || x.k === actual);
export const todasLasTecnicas = () => [
  { k: 'descriptiva', t: tx('QDA (Quantitative Descriptive Analysis)'), d: tx('Cada panelista puntúa la intensidad de cada atributo en una escala continua de 0 a 10.'),
    panel: tx('Entrenado, 8 a 12'), muestras: tx('De a una, orden de Williams'), sale: tx('Medias, ANOVA, ACP') },
  { k: 'rata', t: tx('RATA (Rate-All-That-Apply)'), d: tx('Marca los descriptores presentes en cada muestra y su intensidad (bajo, medio, alto).'),
    panel: tx('Entrenado o semientrenado; también consumidores'), muestras: tx('De a una, orden de Williams'), sale: tx('Frecuencias e intensidades, ACP') },
  { k: 'cata', t: tx('CATA con aceptabilidad'), d: tx('Para consumidores: cuánto les gusta cada muestra y qué términos la describen. Con producto ideal opcional.'),
    panel: tx('Consumidores, 50 a 100 o más'), muestras: tx('De a una, orden de Williams'), sale: tx('Aceptabilidad, Q de Cochran, mapa, penalidades') },
  { k: 'flash', t: tx('Perfil Flash'), d: tx('Cada panelista crea sus propios descriptores y ordena todas las muestras juntas, de menos a más.'),
    panel: tx('Semientrenado o expertos, 5 a 10'), muestras: tx('Todas juntas, con letras'), sale: tx('Mapa de consenso (AFM)') },
  { k: 'libre', t: tx('Perfil de libre elección'), d: tx('Cada panelista crea sus propios descriptores y después puntúa cada muestra, de a una, en una escala de 0 a 10 con su lista.'),
    panel: tx('Semientrenados (8 a 24) o consumidores (25 a 35)'), muestras: tx('De a una, orden de Williams'), sale: tx('Mapa de consenso (GPA)') },
  { k: 'psp', t: tx('Posicionamiento sensorial polarizado (PSP)'), d: tx('Cada muestra se compara con unas referencias fijas (“polos” A, B, C…): qué tan distinta es de cada una, o a cuál se parece más y a cuál menos.'),
    panel: tx('Cualquiera; 40 o más consumidores'), muestras: tx('De a una, orden de Williams, con los polos a mano'), sale: tx('Mapa (AFM o correspondencias), distancia a cada polo') },
  { k: 'ideal', t: tx('Perfil ideal (IPM)'), d: tx('Consumidores: cuánto les gusta cada muestra y, para cada atributo, cuánto tiene y cuánto querrían que tuviera su producto ideal.'),
    panel: tx('Consumidores, 60 a 100 o más'), muestras: tx('De a una, orden de Williams'), sale: tx('Desvío del ideal por atributo, mapa con los ideales, consistencia, penalidades') },
  { k: 'abierta', t: tx('Preguntas abiertas (comentarios libres)'), d: tx('Cada panelista describe cada muestra con sus palabras, o dice qué le gustó y qué no. La app agrupa los términos y muestra cuáles caracterizan a cada producto.'),
    panel: tx('Consumidores, 50 o más'), muestras: tx('De a una, orden de Williams'), sale: tx('Términos por producto (χ² por celda), mapa de correspondencias') },
  { k: 'sorting', t: tx('Sorting (agrupamiento libre)'), d: tx('Cada panelista arma grupos con las muestras que le parecen parecidas. Con palabras por grupo opcionales.'),
    panel: tx('Cualquiera, 15 a 30 o más'), muestras: tx('Todas juntas'), sale: tx('Mapa (MDS, DISTATIS), co-ocurrencias') },
  { k: 'napping', t: tx('Napping (mapeo proyectivo)'), d: tx('Cada panelista ubica las muestras en una hoja: parecidas cerca, distintas lejos. Con palabras opcionales.'),
    panel: tx('Cualquiera, 10 a 30'), muestras: tx('De a una y después todas en la hoja'), sale: tx('Mapa de consenso (AFM)') },
  { k: 'concurso', t: tx('Concurso de vinos (ficha OIV-UIOE)'), d: tx('Cada jurado puntúa cada muestra con la ficha de la OIV (sobre 100): vinos tranquilos, espumosos y de aguja, o bebidas espirituosas.'),
    panel: tx('Jurados de 5 a 7 miembros'), muestras: tx('De a una, mismo orden, número de servicio'), sale: tx('Nota final, medallas y límite del 30 %') },
  { k: 'triangular', t: tx('Prueba triangular (ISO 4120)'), d: tx('¿Se nota la diferencia? Cada panelista recibe tres muestras, dos iguales y una distinta, y tiene que encontrar la distinta.'),
    panel: tx('De 24 a 30 o más (múltiplo de 6)'), muestras: tx('Tríadas: 3 muestras con códigos'), sale: tx('Binomial, mínimo de aciertos, similitud') },
  { k: 'duotrio', t: tx('Prueba dúo-trío (ISO 10399)'), d: tx('Una muestra de referencia y dos con códigos: el panelista marca cuál es igual a la referencia. Simple y rápida, buena con productos que el panel conoce.'),
    panel: tx('32 a 40 o más'), muestras: tx('Referencia + 2 muestras con códigos'), sale: tx('Binomial (p₀ = 1/2), mínimo de aciertos, similitud') },
  { k: 'tetrada', t: tx('Prueba de tétrada'), d: tx('Cuatro muestras, dos de cada muestra: el panelista forma los dos pares iguales. Detecta la misma diferencia que la triangular con menos panelistas.'),
    panel: tx('De 18 a 30 (múltiplo de 6)'), muestras: tx('4 muestras con códigos'), sale: tx('Binomial (p₀ = 1/3), mínimo de aciertos, similitud') },
  { k: 'igualdif', t: tx('Prueba igual-diferente'), d: tx('Dos muestras: ¿son iguales o distintas? Cada panelista recibe un par igual y uno distinto. Útil con muestras intensas o que cansan.'),
    panel: tx('30 o más (múltiplo de 4)'), muestras: tx('Pares de muestras con códigos'), sale: tx('Prueba exacta de Fisher (distintas vs iguales)') },
  { k: 'jar', t: tx('Aceptabilidad con JAR'), d: tx('Consumidores: cuánto les gusta cada muestra (escala de 9 puntos) y, para cada característica, si le falta, está justa o le sobra. Con análisis de penalidades.'),
    panel: tx('Consumidores, 60 a 100 o más'), muestras: tx('De a una, orden de Williams'), sale: tx('Medias de agrado, distribución JAR, penalidades') },
  { k: 'tds', t: tx('TDS (dominancia temporal de las sensaciones)'), d: tx('Mientras prueba la muestra, el panelista toca en cada momento la sensación dominante, con un cronómetro. Muestra cómo evoluciona la sensación en la boca.'),
    panel: tx('Entrenado o semientrenado, 10 a 20 (también consumidores)'), muestras: tx('De a una, orden de Williams; hasta 10 atributos'), sale: tx('Curvas de dominancia con niveles de azar y significación, comparación entre productos') },
  { k: 'tcata', t: tx('TCATA (CATA temporal)'), d: tx('Mientras prueba la muestra, el panelista marca todo lo que percibe y lo desmarca cuando deja de percibirlo, con un cronómetro.'),
    panel: tx('Consumidores o panel, 30 o más'), muestras: tx('De a una, orden de Williams'), sale: tx('Curvas de citación, comparación entre productos (Fisher), tabla resumen') },
  { k: 'ranking', t: tx('Ranking (ordenamiento)'), d: tx('Cada panelista ordena todas las muestras: por preferencia (de la que más le gusta a la que menos) o por la intensidad de un atributo. Test de Friedman (ISO 8587).'),
    panel: tx('Consumidores (preferencia) o panel (intensidad)'), muestras: tx('Todas juntas, de 3 a 6'), sale: tx('Suma y media de rangos, Friedman, qué muestras difieren, distribución de posiciones') },
  { k: 'ti', t: tx('Tiempo-intensidad (TI)'), d: tx('Mientras prueba la muestra, el panelista mueve una barra según la intensidad de un atributo (por ejemplo, el amargor), con un cronómetro. Muestra cómo sube, llega al máximo y se apaga.'),
    panel: tx('Entrenado, 8 a 15'), muestras: tx('De a una, orden de Williams; 1 a 3 atributos'), sale: tx('Curvas medias, intensidad máxima, tiempo al máximo, duración y área con ANOVA') },
  { k: 'formulario', t: tx('Cuestionario (como Google Forms)'), d: tx('Preguntas de opción múltiple, casillas, escalas, cuadrículas, texto, número o fecha, en una o varias páginas. Se responde con un link o un QR.'),
    panel: tx('Cualquiera, sin límite de respuestas'), muestras: tx('No hace falta'), sale: tx('Resumen con gráficos, respuestas individuales y planilla') },
];

// logo de cada técnica (SVG propio, en el color de la técnica: usa currentColor)
export const TRAZOS_TECNICA = {
  descriptiva: <><path d="M12 3l8 5.8-3 9.4H7L4 8.8z" opacity=".35"/><path d="M12 7l4.5 3.3-1.6 5.2H9.3l-2-5.6z" fill="currentColor" fillOpacity=".25"/><path d="M12 3v9M20 8.8L12 12M17 18.2L12 12M7 18.2L12 12M4 8.8L12 12" opacity=".35"/></>,
  rata: <><rect x="3" y="3.5" width="7" height="7" rx="1.5"/><path d="M4.8 7l1.6 1.6L9 5.6"/><path d="M13 20v-4M17 20v-8M21 20V8" strokeWidth="2.6"/><path d="M3 14.5h7M3 18.5h5"/></>,
  cata: <><rect x="3" y="4" width="5" height="5" rx="1"/><path d="M4.2 6.6l1 1 1.8-2"/><rect x="3" y="13" width="5" height="5" rx="1"/><path d="M11 6.5h3M11 15.5h2"/><path d="M18 20.5s-4.5-2.8-4.5-5.7a2.3 2.3 0 014.5-.7 2.3 2.3 0 014.5.7c0 2.9-4.5 5.7-4.5 5.7z" fill="currentColor" fillOpacity=".25"/></>,
  flash: <path d="M13.5 2.5L5 13.5h6l-1.5 8 8.5-11h-6z" fill="currentColor" fillOpacity=".25"/>,
  ideal: <><path d="M3 20.5h18M3 20.5V3.5" opacity=".45"/><path d="M6 17l4-6 3 3 5-8" opacity=".5"/><path d="M16.5 4.2l.9 1.9 2.1.3-1.5 1.4.4 2.1-1.9-1-1.9 1 .4-2.1-1.5-1.4 2.1-.3z" fill="currentColor" fillOpacity=".35"/></>,
  abierta: <><path d="M4 5.5h16v10H10l-4.5 3.5v-3.5H4z" fill="currentColor" fillOpacity=".2"/><path d="M7.5 9h9M7.5 12h6"/></>,
  psp: <><circle cx="5" cy="5" r="2.2" fill="currentColor" fillOpacity=".3"/><circle cx="19" cy="5" r="2.2" fill="currentColor" fillOpacity=".3"/><circle cx="12" cy="19.5" r="2.2" fill="currentColor" fillOpacity=".3"/><path d="M12 11.5L6.6 6.4M12 11.5l5.4-5.1M12 11.5v6" opacity=".5"/><circle cx="12" cy="11.5" r="2.4"/></>,
  libre: <><path d="M4 20l1-4L15.5 5.5a2.1 2.1 0 013 3L8 19z" fill="currentColor" fillOpacity=".25"/><path d="M13.5 7.5l3 3"/><path d="M14 20h6" strokeWidth="2.4"/></>,
  sorting: <><ellipse cx="7" cy="8" rx="4.5" ry="4"/><ellipse cx="17" cy="7" rx="4" ry="3.5"/><ellipse cx="12" cy="17.5" rx="5" ry="3.8"/><g fill="currentColor" stroke="none"><circle cx="5.6" cy="7.2" r="1.2"/><circle cx="8.4" cy="9" r="1.2"/><circle cx="16" cy="6.4" r="1.2"/><circle cx="18.2" cy="7.8" r="1.2"/><circle cx="9.8" cy="17.2" r="1.2"/><circle cx="12.6" cy="18.6" r="1.2"/><circle cx="14.6" cy="16.6" r="1.2"/></g></>,
  napping: <><rect x="2.5" y="4" width="19" height="16" rx="2"/><g fill="currentColor" stroke="none"><circle cx="7" cy="8.5" r="1.4"/><circle cx="9.5" cy="10.5" r="1.4"/><circle cx="16.5" cy="9" r="1.4"/><circle cx="14" cy="16" r="1.4"/><circle cx="6.5" cy="15.5" r="1.4"/></g></>,
  concurso: <><path d="M8 2.5l2.5 6M16 2.5l-2.5 6" /><circle cx="12" cy="14.5" r="6" fill="currentColor" fillOpacity=".2"/><path d="M12 11.3l1 2.1 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3-1.7-1.6 2.3-.3z" fill="currentColor" stroke="none"/></>,
  triangular: <><path d="M12 6.5L5.5 17.5h13z" opacity=".35" strokeDasharray="2 2"/><path d="M9.5 2.5h5l-.7 6h-3.6z"/><path d="M3 13.5h5l-.7 6h-3.6z"/><path d="M16 13.5h5l-.7 6h-3.6z" fill="currentColor" fillOpacity=".35"/></>,
  duotrio: <><path d="M9.5 2.5h5l-.7 6h-3.6z" fill="currentColor" fillOpacity=".35"/><path d="M3 13.5h5l-.7 6h-3.6z" fill="currentColor" fillOpacity=".35"/><path d="M16 13.5h5l-.7 6h-3.6z"/><path d="M10 9.5L6.5 12" strokeDasharray="1.5 1.5"/></>,
  tetrada: <><path d="M3 4h5l-.7 6h-3.6z" fill="currentColor" fillOpacity=".35"/><path d="M16 4h5l-.7 6h-3.6z"/><path d="M3 14h5l-.7 6h-3.6z"/><path d="M16 14h5l-.7 6h-3.6z" fill="currentColor" fillOpacity=".35"/><path d="M8 6.5c4 0 4 10 8 10" strokeDasharray="1.5 1.5" opacity=".6"/></>,
  igualdif: <><path d="M3.5 4h6l-.9 8h-4.2z" fill="currentColor" fillOpacity=".3"/><path d="M14.5 4h6l-.9 8h-4.2z"/><path d="M9.5 19.5h5M9.5 21.5h5" /><path d="M13 18.5l-2 4" /></>,
  jar: <><path d="M3 12h18" opacity=".4"/><path d="M12 7v10" strokeWidth="2.4"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/><path d="M4 9.5l-1.5 2.5L4 14.5M20 9.5l1.5 2.5-1.5 2.5"/><path d="M7 4.5c1.5-1.2 3.2-1.8 5-1.8s3.5.6 5 1.8" opacity=".6"/></>,
  tds: <><path d="M3 20.5h18M3 20.5V3.5" opacity=".45"/><path d="M5 17c2-1 3-9 5.5-9S13 15 15 15s3-6 5-6.5" strokeWidth="2"/><circle cx="10.5" cy="8" r="1.6" fill="currentColor"/><path d="M10.5 3v2" /></>,
  tcata: <><path d="M3 20.5h18M3 20.5V3.5" opacity=".45"/><rect x="6" y="5.5" width="8" height="3" rx="1" fill="currentColor" fillOpacity=".3"/><rect x="9" y="10.5" width="10" height="3" rx="1" fill="currentColor" fillOpacity=".3"/><rect x="5.5" y="15.5" width="6" height="3" rx="1" fill="currentColor" fillOpacity=".3"/></>,
  ranking: <><rect x="3.5" y="4" width="4" height="4" rx="1" fill="currentColor" fillOpacity=".25"/><rect x="3.5" y="10" width="4" height="4" rx="1"/><rect x="3.5" y="16" width="4" height="4" rx="1"/><path d="M10 6h10.5M10 12h7.5M10 18h4.5" strokeWidth="2"/></>,
  ti: <><path d="M3 20.5h18M3 20.5V3.5" opacity=".45"/><path d="M4.5 19c2.5 0 3-12.5 6-12.5S14 15 21 18" strokeWidth="2" fill="currentColor" fillOpacity=".2"/><path d="M10.5 6.5V3" strokeDasharray="1.5 1.5" opacity=".6"/></>,
  formulario: <><rect x="4.5" y="3.5" width="15" height="18" rx="2"/><path d="M9 3.5V2.5h6v1"/><circle cx="8.5" cy="9" r="1.2"/><path d="M11.5 9h5"/><rect x="7.3" y="12.8" width="2.4" height="2.4" rx=".4"/><path d="M11.5 14h5M8 18.5h8.5"/></>,
};
export function IconoTecnica({ k, className = 'w-6 h-6' }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">{TRAZOS_TECNICA[k] || TRAZOS_TECNICA.descriptiva}</svg>;
}

export function ElegirTecnica({ elegir, cancelar }) {
  const [info, setInfo] = useState(null);   // en pantallas táctiles, la ⓘ muestra la explicación
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <h2 className="text-xl font-bold text-gray-800">{tx('Nuevo estudio')}</h2>
        <button onClick={cancelar} className="text-sm text-gray-500 hover:underline">{tx('Cancelar')}</button>
      </div>
      <p className="text-gray-600 mb-4">{tx('¿Qué técnica vas a usar? Pasá el mouse sobre cada una (o tocá la ⓘ) para ver de qué se trata.')}</p>
      {!catalogoTecnicas().length && <p className="text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3 mb-4" data-sin-tecnicas>{tx('Tu cuenta no tiene ninguna técnica habilitada para crear estudios. Pedíselo al administrador total.')}</p>}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 pb-40" data-elegir-tecnica>
        {catalogoTecnicas().map((x, n) => (
          <div key={x.k} className="relative group" onMouseLeave={() => info === x.k && setInfo(null)}>
            <button type="button" onClick={() => elegir(x.k)} data-tecnica={x.k} title=""
              className="w-full h-full rounded-2xl border-2 border-gray-200 hover:border-purple-500 hover:shadow-md focus:border-purple-500 outline-none p-4 flex flex-col items-center text-center gap-2 transition bg-white">
              <span className={`w-16 h-16 rounded-2xl grid place-items-center ${TECNICAS[x.k].color}`}><IconoTecnica k={x.k} className="w-10 h-10" /></span>
              <span className="font-bold text-gray-800 text-sm leading-tight">{txSiHay(TECNICAS[x.k].corto)}</span>
            </button>
            <button type="button" onClick={() => setInfo(info === x.k ? null : x.k)} aria-label={tx('Qué es {0}', txSiHay(TECNICAS[x.k].corto))}
              className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full text-gray-400 hover:text-purple-700 text-sm leading-none" data-info-tecnica={x.k}>ⓘ</button>
            <div role="tooltip" data-detalle-tecnica={x.k}
              className={`${info === x.k ? 'block' : 'hidden'} group-hover:block group-focus-within:block absolute z-30 top-full mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-gray-200 bg-white shadow-xl p-4 text-left pointer-events-none
                ${n % 2 ? 'right-0' : 'left-0'} sm:left-1/2 sm:right-auto sm:-translate-x-1/2`}>
              <p className="font-bold text-gray-800">{x.t}</p>
              <p className="text-sm text-gray-600 mt-1">{x.d}</p>
              <dl className="mt-2 text-xs text-gray-500 space-y-0.5">
                <div><dt className="inline font-semibold text-gray-600">{tx('Panel:')} </dt><dd className="inline">{x.panel}</dd></div>
                <div><dt className="inline font-semibold text-gray-600">{tx('Muestras:')} </dt><dd className="inline">{x.muestras}</dd></div>
                <div><dt className="inline font-semibold text-gray-600">{tx('Resultado:')} </dt><dd className="inline">{x.sale}</dd></div>
              </dl>
            </div>
          </div>))}
      </div>
    </div>
  );
}

export function NuevoEstudio({ creado, cancelar, editar = null, base = null, tecnicaElegida = '', elegirTecnica = null }) {
  const F = editar ? formDesde(editar.est, editar.priv) : base ? { ...formDesde(base.est, base.priv), nombre: base.nombre } : LS.get('pf_form', {});
  const [nombre, setNombre] = useState(F.nombre ?? '');
  const [descripcion, setDescripcion] = useState(F.descripcion ?? '');
  const [cuestionario, setCuestionario] = useState(F.cuestionario ?? null);
  const [consentimiento, setConsentimiento] = useState(F.consentimiento ?? null);
  const [descanso, setDescanso] = useState(F.descanso ?? null);
  const [polosTxt, setPolosTxt] = useState(F.polosTxt ?? '');
  const [abModo, setAbModo] = useState((F.abierta && F.abierta.modo) || 'libre');
  const [abAgrado, setAbAgrado] = useState(!!(F.abierta && F.abierta.agrado));
  const [abOblig, setAbOblig] = useState(F.abierta ? F.abierta.obligatorio !== false : true);
  const [pspModo, setPspModo] = useState(F.pspModo ?? 'escala');
  const [pspCiegos, setPspCiegos] = useState(F.pspCiegos ?? false);
  const [vinosTxt, setVinosTxt] = useState(F.vinosTxt ?? '');
  const [porSesion, setPorSesion] = useState(F.porSesion ?? 8);
  const [reps, setReps] = useState(F.reps ?? 3);
  const [nPan, setNPan] = useState(F.nPan ?? 16);
  const [parejo, setParejo] = useState(F.parejo ?? false);
  const [repetirCodigos, setRepetirCodigos] = useState(F.repetirCodigos ?? false);
  const [pideNombre, setPideNombre] = useState(F.conNombre ?? false);
  const [enOrden, setEnOrden] = useState(F.sesionesEnOrden ?? false);   // no se puede empezar una sesión sin terminar las anteriores   // RATA: el panelista escribe su nombre (con diseño de Williams)   // RATA: mismo juego de códigos (mismas copas) en todas las sesiones
  const [semilla, setSemilla] = useState(() => F.semilla ?? (Math.floor(Math.random() * 99999) + 1));
  const [atrTxt, setAtrTxt] = useState(F.atrTxt ?? '');
  const [tecnica, setTecnica] = useState((!editar && !base && tecnicaElegida) || (F.tecnica ?? 'descriptiva'));
  // nuevo estudio: la técnica se elige en el primer paso (viene de la ruta #admin/nuevo/<técnica>)
  useEffect(() => { if (elegirTecnica && tecnicaElegida && tecnicaElegida !== tecnica) { setTecnica(tecnicaElegida); if (tecnicaElegida === 'cata') setOrdenAzar(true); } }, [tecnicaElegida]);
  const [escala, setEscala] = useState(F.escala ?? 3);
  useEffect(() => { if (tecnica === 'jar' && !editar && !base && escala !== 3 && escala !== 5) setEscala(5); if (tecnica === 'jar' && !editar && !base && F.tecnica !== 'jar') setEscala(5); }, [tecnica]);
  const [ordenAzar, setOrdenAzar] = useState(F.ordenAzar ?? false);
  const [sugTxt, setSugTxt] = useState(F.sugTxt ?? '');
  const [dupTxt, setDupTxt] = useState(F.dupTxt ?? '');
  const [hoja, setHoja] = useState(F.hoja ?? 'rect');
  const [parcial, setParcial] = useState(F.parcial ?? false);
  const [focosTxt, setFocosTxt] = useState(F.focosTxt ?? 'Aspecto\nAroma\nBoca');
  const [palabras, setPalabras] = useState(F.palabras ?? 'opcional');
  const [gusto, setGusto] = useState(F.gusto ?? true);
  const [conIdeal, setConIdeal] = useState(F.conIdeal ?? false);
  const [fijo, setFijo] = useState(F.fijo ?? false);
  const [prefijo, setPrefijo] = useState(F.prefijo ?? tx('Muestra'));
  const [durTemp, setDurTemp] = useState(F.durTemp ?? 60);
  const [finTemp, setFinTemp] = useState(F.finTemp ?? null);   // null = lo habitual de la técnica (TDS: lo termina el panelista; TCATA: duración fija)
  const [pideCodigo, setPideCodigo] = useState(false);          // por defecto no se pide código
  // Sorting con imágenes: [{ id, nombre, data, nueva }]; al editar o duplicar se cargan las del estudio de origen
  const [conImagenes, setConImagenes] = useState(F.conImagenes ?? false);
  const [rkTipo, setRkTipo] = useState(F.rkTipo ?? 'preferencia');
  const [rkAtributo, setRkAtributo] = useState(F.rkAtributo ?? '');
  const [imgs, setImgs] = useState([]);
  const origenImgs = editar ? editar.eid : base ? base.origen : null;
  const [cargandoImgs, setCargandoImgs] = useState(!!(origenImgs && F.imagenes));
  useEffect(() => {
    if (!origenImgs || !F.imagenes) return;
    const orden = (F.vinosTxt || '').split('\n');
    Promise.all(Object.entries(F.imagenes).sort((a, b) => orden.indexOf(a[0]) - orden.indexOf(b[0]))
      .map(async ([nombre, id]) => ({ id, nombre, data: await datos.leerImagen(origenImgs, id), nueva: !editar })))
      .then(l => setImgs(l.filter(x => x.data))).catch(e => setMsg({ t: 'error', m: textoError(e) })).finally(() => setCargandoImgs(false));
  }, []);
  const [codigoNuevo, setCodigoNuevo] = useState(() => generarCodigo());
  const [nResp, setNResp] = useState(editar ? null : 0);
  const [aceptaBorrar, setAceptaBorrar] = useState(false);
  useEffect(() => { if (editar) datos.contarRespuestas(editar.eid).then(setNResp).catch(() => setNResp(0)); }, []);
  useEffect(() => { if (editar || base) return; LS.set('pf_form', { nombre, vinosTxt, porSesion, reps, nPan, parejo, semilla, atrTxt, tecnica, escala, ordenAzar, sugTxt, hoja, parcial, focosTxt, palabras, gusto, conIdeal, fijo, prefijo }); },
    [nombre, vinosTxt, porSesion, reps, nPan, parejo, semilla, atrTxt, tecnica, escala, ordenAzar, sugTxt, hoja, parcial, focosTxt, palabras, gusto, conIdeal, fijo, prefijo]);
  const [prev, setPrev] = useState(null);
  useEffect(() => { setPrev(null); }, [repetirCodigos]);
  useEffect(() => { if (prev) window.scrollTo(0, 0); }, [prev]);   // la revisión arranca arriba
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  const lineas = t => t.split(/\r?\n|\t|;/).map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const usaImagenes = (tecnica === 'sorting' || tecnica === 'napping') && conImagenes;
  const esPsp = tecnica === 'psp', esAb = tecnica === 'abierta', esIdeal = tecnica === 'ideal';
  const polos = esPsp ? lineas(polosTxt).slice(0, 9) : [];
  const vinosBase = usaImagenes ? imgs.map(i => i.nombre.replace(/\s+/g, ' ').trim()).filter(Boolean) : lineas(vinosTxt);
  // PSP: los polos también pueden ir como muestras ciegas (para ver si cada uno cae cerca de su polo)
  const vinos = esPsp && pspCiegos ? [...vinosBase, ...polos.slice(0, LETRAS_POLOS.length).map((n, i) => nombreCiego(n, LETRAS_POLOS[i]))] : vinosBase;
  const claveImgs = usaImagenes ? imgs.map(i => i.id + ':' + i.nombre).join('|') : '';
  useEffect(() => { setPrev(null); }, [claveImgs, usaImagenes]);
  const desc = useMemo(() => parsearDescriptores(atrTxt), [atrTxt]);
  const atributos = desc.claves;
  const esLibre = tecnica === 'libre';
  const esRata = tecnica === 'rata', esFlash = tecnica === 'flash', esNap = tecnica === 'napping', esCata = tecnica === 'cata', esSort = tecnica === 'sorting', esRank = tecnica === 'ranking';
  const esTemp = esTemporal(tecnica), finT = finTemp || (tecnica === 'tcata' ? 'fijo' : 'libre');
  const juntas = esFlash || esNap || esSort || esRank;   // todas las muestras en la misma sesión, sin lista fija de atributos
  const focos = [...new Set(lineas(focosTxt).map(f => f.replace(/[_|]/g, ' ').slice(0, 30)))].slice(0, 6);
  const tareas = esNap ? (parcial ? focos : ['Global']) : [];
  // ideas para Perfil Flash: una por línea; se aceptan títulos "# Modalidad" (como la lista común del cap. 7)
  const sugerencias = sugTxt.split(/\r?\n/).map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 300);
  const nIdeas = sugerencias.filter(x => !x.startsWith('#')).length;
  const duplicados = esRank ? [] : [...new Set(lineas(dupTxt))];
  const dupMalos = duplicados.filter(d => !vinos.includes(d));
  const porSesionEf = esFlash ? Math.max(1, vinos.length) : esNap || esSort || esRank ? Math.max(1, vinos.length + duplicados.length) : Number(porSesion);
  const dup = vinos.filter((v, i) => vinos.indexOf(v) !== i);
  const conFijo = fijo && (!juntas || esNap);   // orden fijo: "Muestra 1, Muestra 2…" (QDA, RATA, CATA) o letras A, B, C… (Napping)
  const nSesionesPrev = !juntas && vinos.length && Number(porSesion) > 0 ? tamaniosSesiones(vinos.length * Number(reps || 1), Number(porSesion), parejo).length : 0;
  const puedeRepetir = esRata && !conFijo && nSesionesPrev > 1;
  const conRepetir = puedeRepetir && repetirCodigos;
  const pref = prefijo.replace(/[|]/g, '').replace(/\s+/g, ' ').trim() || tx('Muestra');

  const generar = () => {
    setMsg(null);
    if (!nombre.trim()) return setMsg({ t: 'error', m: tx('Poné un nombre al estudio.') });
    if (errorConsentimiento(consentimiento)) return setMsg({ t: 'error', m: errorConsentimiento(consentimiento) });
    if (admiteDescanso(tecnica) && errorDescanso(descanso)) return setMsg({ t: 'error', m: errorDescanso(descanso) });
    if (vinos.length < 1) return setMsg({ t: 'error', m: tx('Pegá al menos un producto.') });
    if (dup.length) return setMsg({ t: 'error', m: tx('Hay productos repetidos: ') + [...new Set(dup)].join(', ') });
    if (vinos.some(v => v.includes('|'))) return setMsg({ t: 'error', m: tx('Los nombres de productos no pueden tener el carácter |') });
    if (esAb && vinos.length < 2) return setMsg({ t: 'error', m: tx('Pegá al menos 2 productos para comparar sus descripciones.') });
    if (!juntas && !esLibre && !esPsp && !esAb && !atributos.length) return setMsg({ t: 'error', m: tx('Agregá al menos un descriptor.') });
    if (esPsp && (polos.length < 3 || polos.length > LETRAS_POLOS.length)) return setMsg({ t: 'error', m: tx('El PSP necesita de 3 a {0} polos (referencias), uno por línea.', LETRAS_POLOS.length) });
    if (esPsp && new Set(polos).size !== polos.length) return setMsg({ t: 'error', m: tx('Hay polos repetidos.') });
    if (esPsp && polos.some(x => x.includes('|'))) return setMsg({ t: 'error', m: tx('Los nombres de productos no pueden tener el carácter |') });
    if (esPsp && vinosBase.length < 2) return setMsg({ t: 'error', m: tx('Pegá al menos 2 muestras para comparar con los polos.') });
    if (esLibre && vinos.length < 3) return setMsg({ t: 'error', m: tx('El Perfil de libre elección necesita al menos 3 productos para el mapa de consenso.') });
    if (esNap && vinos.length + duplicados.length < 4) return setMsg({ t: 'error', m: tx('El Napping necesita al menos 4 muestras para ocupar las dos dimensiones de la hoja.') });
    if (usaImagenes && cargandoImgs) return setMsg({ t: 'error', m: tx('Esperá a que terminen de cargar las imágenes.') });
    if (usaImagenes && imgs.some(i => !i.nombre.trim())) return setMsg({ t: 'error', m: tx('Hay imágenes sin nombre: el nombre es el del producto en los resultados.') });
    if (usaImagenes && new Set(vinos).size !== vinos.length) return setMsg({ t: 'error', m: tx('Hay imágenes con el mismo nombre: {0}', [...new Set(vinos.filter((v, i) => vinos.indexOf(v) !== i))].join(', ')) });
    if (esRank && vinos.length < 3) return setMsg({ t: 'error', m: tx('El ranking necesita al menos 3 muestras.') });
    if (esRank && vinos.length > 12) return setMsg({ t: 'error', m: tx('En un ranking el máximo es de 12 muestras (lo habitual: de 3 a 6): con más, ordenar se vuelve poco confiable.') });
    if (esRank && rkTipo === 'intensidad' && !rkAtributo.trim()) return setMsg({ t: 'error', m: tx('Escribí el atributo por el que se ordenan las muestras (por ejemplo, dulzor).') });
    if (esSort && vinos.length + duplicados.length < 4) return setMsg({ t: 'error', m: tx('El Sorting necesita al menos 4 muestras (lo habitual: de 6 a 20).') });
    if ((esNap || esSort) && dupMalos.length) return setMsg({ t: 'error', m: tx('Estos duplicados no están en la lista de productos: ') + dupMalos.join(', ') });
    if (esNap && parcial && !focos.length) return setMsg({ t: 'error', m: tx('Escribí al menos un foco para el Napping parcial (ej. Aroma).') });
    if (esFlash && vinos.length < 3) return setMsg({ t: 'error', m: tx('El Perfil Flash necesita al menos 3 muestras para ordenar.') });
    if (esFlash && vinos.length + duplicados.length > 26) return setMsg({ t: 'error', m: tx('En Perfil Flash las muestras se codifican con letras: máximo 26 (A–Z), duplicados incluidos.') });
    if (esFlash && dupMalos.length) return setMsg({ t: 'error', m: tx('Estos duplicados no están en la lista de productos: ') + dupMalos.join(', ') });
    if (!juntas && !esLibre && !esPsp && !esAb && desc.dup.length) return setMsg({ t: 'error', m: tx('Hay descriptores repetidos en el mismo grupo: ') + desc.dup.join(', ') });
    if (!juntas && !esLibre && !esPsp && !esAb && desc.malos.length) return setMsg({ t: 'error', m: tx('Descriptores con el carácter | o demasiado largos: ') + desc.malos.join(', ') });
    if ((esCata || esIdeal) && atributos.some(a => a.toLowerCase() === GUSTO.toLowerCase())) return setMsg({ t: 'error', m: tx('“{0}” está reservado para la escala de agrado: usá otro nombre de término.', GUSTO) });
    if (pideCodigo && normalizarCodigo(codigoNuevo).length < 4) return setMsg({ t: 'error', m: tx('El código de acceso tiene que tener al menos 4 letras o números.') });
    if (tecnica === 'ti' && atributos.length > 6) return setMsg({ t: 'error', m: tx('En tiempo-intensidad el máximo es de 6 atributos: cada uno es otra prueba de la muestra.') });
    if (esTemp && atributos.length > 20) return setMsg({ t: 'error', m: tx('En {0} los atributos tienen que entrar en una pantalla: máximo 20 (lo habitual es de 6 a 10).', txSiHay(TECNICAS[tecnica].corto)) });
    if (esTemp && !(Number(durTemp) >= 10 && Number(durTemp) <= 600)) return setMsg({ t: 'error', m: tx('La duración tiene que estar entre 10 y 600 segundos.') });
    if (esIdeal && atributos.length > 30) return setMsg({ t: 'error', m: tx('En el perfil ideal el máximo es de 30 atributos: cada uno lleva dos escalas por muestra (lo habitual es de 10 a 20).') });
    if (atributos.length > 300) return setMsg({ t: 'error', m: tx('Máximo 300 descriptores por estudio.') });
    if (!juntas && Number(porSesion) > vinos.length) return setMsg({ t: 'error', m: tx('No puede haber más productos por sesión ({0}) que productos distintos ({1}): un producto no se repite dentro de una sesión.', porSesion, vinos.length) });
    if (conFijo && esNap && vinos.length + duplicados.length > 26) return setMsg({ t: 'error', m: tx('Con letras hay un máximo de 26 muestras (A–Z), duplicados incluidos.') });
    if (conFijo && !esNap && `${pref} ${vinos.length}`.length > 10) return setMsg({ t: 'error', m: tx('El nombre de las muestras es demasiado largo: “{0} {1}” (máximo 10 caracteres). Usá un prefijo más corto.', pref, vinos.length) });
    if (vinos.length * reps > 900) return setMsg({ t: 'error', m: tx('Demasiadas muestras para códigos de 3 dígitos (máx. 900 productos × repeticiones).') });
    setPrev(esFlash
      ? generarDisenoFlash({ vinos, reps: Number(reps), duplicados, nPanelistas: Number(nPan), semilla: Number(semilla) })
      : esNap && conFijo
      // Napping didáctico: mismo orden para todos y letras A, B, C… (como el Perfil Flash)
      ? generarDisenoNapFijo({ vinos, duplicados, reps: Number(reps), nPanelistas: Number(nPan) })
      : esNap || esSort || esRank
      // Napping, Sorting y Ranking: todas las muestras en la sesión, orden de cata balanceado (Williams), códigos de 3 cifras; duplicados como muestras aparte
      ? generarDiseno({ vinos: [...vinos, ...duplicados.map(d => `${d} (dup)`)], porSesion: porSesionEf, reps: Number(reps), nPanelistas: Number(nPan), parejo: false, semilla: Number(semilla) })
      : conFijo
      ? generarDisenoFijo({ vinos, porSesion: porSesionEf, reps: Number(reps), nPanelistas: Number(nPan), parejo, prefijo: pref })
      : generarDiseno({ vinos, porSesion: porSesionEf, reps: Number(reps), nPanelistas: Number(nPan), parejo, semilla: Number(semilla), repetirCodigos: conRepetir }));
  };

  const guardar = async () => {
    setOcupado(true); setMsg(null);
    try {
      if (editar && nResp > 0) { if (!aceptaBorrar) throw new Error(tx('Para guardar los cambios hay que borrar las respuestas.')); await datos.borrarRespuestas(editar.eid); }
      const campos = {
        nombre: nombre.trim(), descripcion: descripcion.trim().slice(0, 2000), tecnica,
        cuestionario: cuestionario && cuestionario.preguntas.length ? cuestionario : null, consentimiento: limpiarConsentimiento(consentimiento),
        descanso: admiteDescanso(tecnica) ? limpiarDescanso(descanso) : null,
        conNombre: esRata && !conFijo && pideNombre,
        sesionesEnOrden: (juntas ? Number(reps) : nSesionesPrev) > 1 && enOrden,
        atributos: juntas || esLibre || esPsp || esAb ? [] : atributos, estructura: juntas || esLibre || esPsp || esAb ? null : desc.estructura,
        escala: esRata || tecnica === 'jar' ? Number(escala) : 3, ordenAzar: juntas || esLibre || esPsp || esAb ? false : ordenAzar,
        sugerencias: esFlash || esLibre || ((esNap || esSort) && palabras !== 'no') ? sugerencias : [],
        napping: esNap ? { hoja, tareas, palabras, ...(usaImagenes ? { imagenes: true } : {}) } : null,
        sorting: esSort ? { palabras, ...(usaImagenes ? { imagenes: true } : {}) } : null,
        ranking: esRank ? { tipo: rkTipo, ...(rkTipo === 'intensidad' ? { atributo: rkAtributo.trim().slice(0, 40) } : {}) } : null,
        ordenFijo: conFijo,
        codigoAcceso: pideCodigo ? normalizarCodigo(codigoNuevo) : '',
        cata: esCata ? { gusto, ideal: conIdeal } : null,
        abierta: esAb ? { ...((F.abierta) || {}), modo: abModo, agrado: abAgrado, obligatorio: abOblig } : null,
        psp: esPsp ? { polos: polos.map((_, i) => LETRAS_POLOS[i]), modo: pspModo, ciegos: !!pspCiegos } : null,
        temporal: esTemp ? { duracion: Number(durTemp), fin: finT } : null,
        sesiones: prev.sesiones.map(s => ({ Sesion: s.Sesion, NMuestras: s.NMuestras, Vinos: s.Vinos })),
        panelistas: Array.from({ length: Number(nPan) }, (_, i) => 'V' + (i + 1)),
        diseno: prev.diseno,
        parametros: { vinos, ...(esPsp ? { polos } : {}), duplicados: juntas ? duplicados : [], reps: Number(reps), porSesion: porSesionEf, nPanelistas: Number(nPan), parejo, semilla: Number(semilla), ...(conFijo && !esNap ? { prefijo: pref } : {}), ...(conRepetir ? { repetirCodigos: true } : {}), ...(usaImagenes ? { imagenes: Object.fromEntries(imgs.map(i => [i.nombre.replace(/\s+/g, ' ').trim(), i.id])) } : {}) },
      };
      const viejas = Object.values((editar && F.imagenes) || {});
      if (editar) {
        await datos.editarEstudio(editar.eid, campos);
        const quedan = usaImagenes ? imgs.map(i => i.id) : [];
        await datos.guardarImagenes(editar.eid, usaImagenes ? imgs.filter(i => i.nueva) : [], viejas.filter(id => !quedan.includes(id)));
        creado(editar.eid); return;
      }
      const id = await datos.crearEstudio(campos);
      if (usaImagenes) {
        try { await datos.guardarImagenes(id, imgs); }
        catch (e) { throw new Error(tx('El estudio se creó, pero no se pudieron subir las imágenes ({0}). Abrilo con ✎ Editar y volvé a guardarlo.', textoError(e))); }
      }
      if (!base) LS.set('pf_form', { atrTxt, porSesion, reps, nPan, parejo, tecnica, escala, ordenAzar, sugTxt, hoja, parcial, focosTxt, palabras, gusto, conIdeal, fijo, prefijo });
      creado(id);
    } catch (e) { setMsg({ t: 'error', m: textoError(e) }); }
    finally { setOcupado(false); }
  };

  const balanceado = prev ? prev.sesiones.every(s => Number(nPan) % s.filasWilliams === 0) : true;
  // armado: título del bloque de lo que se evalúa, opciones avanzadas (abiertas si ya hay alguna en uso) y resumen vivo
  const tituloEvalua = esRank ? tx('Qué se ordena') : esAb ? tx('Qué se pregunta') : esPsp ? tx('Polos (referencias)') : esFlash || esLibre ? tx('Descriptores') : (esNap || esSort) ? tx('Palabras') : esRata ? tx('Descriptores') : esCata ? tx('Términos') : tecnica === 'jar' ? tx('Características JAR') : tx('Atributos');
  const [avanzadasAbiertas] = useState(() => !!(F.repetirCodigos || F.conNombre || F.fijo || F.cuestionario || F.consentimiento || F.descanso));
  const resumenAvanzadas = [
    !conFijo && tx('semilla {0}', semilla),
    conFijo && tx('mismo orden para todos'),
    esRata && pideNombre && !conFijo && tx('con nombre'),
    puedeRepetir && repetirCodigos && tx('códigos repetidos'),
    cuestionario && tx('con cuestionario'),
    consentimiento && tx('con consentimiento'),
    admiteDescanso(tecnica) && descanso && tx('descanso de {0} s', descanso.seg),
    !editar && pideCodigo && tx('con código de acceso'),
  ].filter(Boolean).join(' · ');
  const resumenVivo = (() => {
    const nP = Number(nPan) || 0, nR = Number(reps) || 0, nV = usaImagenes ? imgs.length : vinos.length;
    if (!nV || !nR || !nP) return tx('Completá los productos, las repeticiones y los panelistas.');
    const tam = juntas ? Array(nR).fill(nV + (esRank ? 0 : duplicados.length)) : (Number(porSesion) > 0 ? tamaniosSesiones(nV * nR, Number(porSesion), parejo) : []);
    if (!tam.length) return tx('Completá cuántos productos van por sesión.');
    if (!juntas && Number(porSesion) > nV) return tx('Hay más productos por sesión ({0}) que productos distintos ({1}): bajá los productos por sesión.', porSesion, nV);
    const total = tam.reduce((a, b) => a + b, 0);
    const filas = [...new Set(tam.filter(k => k > 1).map(k => (k % 2 ? 2 * k : k)))];
    const aviso = !esFlash && !conFijo && filas.some(k => nP % k !== 0) ? tx(' Para que el orden de Williams quede balanceado, los panelistas deberían ser múltiplo de {0}.', filas.join(tx(' y de '))) : '';
    return (tam.length === 1 ? tx('{0} productos · 1 sesión · {1} panelistas → cada panelista evalúa {2} muestras.', nV, nP, total)
      : tx('{0} productos · {1} sesiones ({2}) · {3} panelistas → cada panelista evalúa {4} muestras.', nV, tam.length, tam.join(' + '), nP, total)) + aviso;
  })();
  if (elegirTecnica && !tecnicaElegida) return <ElegirTecnica elegir={elegirTecnica} cancelar={cancelar} />;
  if (tecnica === 'formulario') return <FormFormulario creado={creado} cancelar={cancelar} editar={editar} base={base}
    cambiarTecnica={elegirTecnica ? () => elegirTecnica('') : null}
    selectorTecnica={<select aria-label={tx('Técnica')} value={tecnica} onChange={e => setTecnica(e.target.value)} className="text-sm border border-purple-200 rounded-lg px-2 py-1 bg-white">
      {catalogoTecnicas(tecnica).map(x => <option key={x.k} value={x.k}>{txSiHay(TECNICAS[x.k].corto)}</option>)}</select>} />;
  if (esDiferencia(tecnica)) return <FormDiferencia tipo={tecnica} creado={creado} cancelar={cancelar} editar={editar} base={base}
    cambiarTecnica={elegirTecnica ? () => elegirTecnica('') : null}
    selectorTecnica={<select aria-label={tx('Técnica')} value={tecnica} onChange={e => setTecnica(e.target.value)} className="text-sm border border-purple-200 rounded-lg px-2 py-1 bg-white">
      {catalogoTecnicas(tecnica).map(x => <option key={x.k} value={x.k}>{txSiHay(TECNICAS[x.k].corto)}</option>)}</select>} />;
  if (tecnica === 'triangular') return <FormTriangular creado={creado} cancelar={cancelar} editar={editar} base={base}
    cambiarTecnica={elegirTecnica ? () => elegirTecnica('') : null}
    selectorTecnica={<select aria-label={tx('Técnica')} value={tecnica} onChange={e => setTecnica(e.target.value)} className="text-sm border border-purple-200 rounded-lg px-2 py-1 bg-white">
      {catalogoTecnicas(tecnica).map(x => <option key={x.k} value={x.k}>{txSiHay(TECNICAS[x.k].corto)}</option>)}</select>} />;
  if (tecnica === 'concurso') return <FormConcurso creado={creado} cancelar={cancelar} editar={editar} base={base}
    cambiarTecnica={elegirTecnica ? () => elegirTecnica('') : null}
    selectorTecnica={<select aria-label={tx('Técnica')} value={tecnica} onChange={e => setTecnica(e.target.value)} className="text-sm border border-purple-200 rounded-lg px-2 py-1 bg-white">
      {catalogoTecnicas(tecnica).map(x => <option key={x.k} value={x.k}>{txSiHay(TECNICAS[x.k].corto)}</option>)}</select>} />;
  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-gray-800">{editar ? tx('Editar estudio: {0}', editar.est.nombre) : base ? tx('Duplicar estudio: {0}', base.est.nombre) : tx('Nuevo estudio')}</h2>
        <button onClick={cancelar} className="text-sm text-gray-500 hover:underline">{tx('Cancelar')}</button>
      </div>
      {base && <p className="mb-4 rounded-lg bg-sky-50 text-sky-900 text-sm p-3">{tx('Es una copia de')} <b>{base.est.nombre}</b> {tx('con los mismos productos, descriptores y opciones,')} <b>{tx('sin respuestas')}</b>.
        {tx('Cambiá el nombre y lo que haga falta, tocá “Generar vista previa” y después “Crear y publicar”. Queda como un estudio aparte, con su propio link y QR; el original no se toca.')}</p>}
      {editar && (nResp > 0
        ? <div className="mb-4 rounded-xl border-2 border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 space-y-2">
            <p>{tx('⚠️ Este estudio ya tiene')} <b>{nResp}</b> {tx('respuesta')}{nResp === 1 ? '' : 's'}{tx('. Si cambiás productos, descriptores o el diseño, esas respuestas dejan de coincidir,')}
              {' '}{tx('así que')} <b>{tx('para guardar los cambios hay que borrarlas')}</b> {tx('(no se puede deshacer: si las necesitás, descargalas antes en Resultados).')}
              {' '}{tx('Para cambiar solo el nombre o la descripción, usá Configuración: no borra nada.')}</p>
            <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={aceptaBorrar} onChange={e => setAceptaBorrar(e.target.checked)} className="w-4 h-4" />
              {tx('Borrar las')} {nResp} {tx('respuestas al guardar los cambios')}</label>
          </div>
        : <p className="mb-4 rounded-lg bg-sky-50 text-sky-900 text-sm p-3">{tx('Cambiá lo que necesites, tocá “Generar vista previa” y después “Guardar los cambios”.')}
            {' '}{tx('Se mantienen el link, el código QR, el código de acceso, la carpeta y con quién está compartido. Si cambiás el diseño, la planilla de servicio y los códigos cambian: reimprimila.')}</p>)}
      {prev ? (
        <div data-revisar>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <button type="button" onClick={() => { setPrev(null); window.scrollTo(0, 0); }} className="text-sm text-purple-700 hover:underline" data-volver-editar>{tx('← Volver a editar')}</button>
            <span className="text-sm text-gray-500">{tx('Revisá el diseño. Nada se publica hasta que lo guardes.')}</span>
          </div>
                <h2 className="text-lg font-bold text-gray-800 mb-1">{tx('Vista previa:')} {prev.sesiones.length} {prev.sesiones.length === 1 ? tx('sesión') : tx('sesiones')}</h2>
                <p className="text-sm text-gray-600 mb-3">
                  <b>{nombreTecnica(tecnica)}</b> · {esRank ? (rkTipo === 'intensidad' ? tx('ordenar por {0}', rkAtributo || '…') : tx('ordenar por preferencia')) : esSort ? (palabras === 'no' ? tx('sin palabras') : palabras === 'obligatorio' ? tx('palabras obligatorias por grupo') : tx('palabras opcionales por grupo')) : esNap ? `${txSiHay(HOJAS[hoja].nombre)} · ${parcial ? tx('parcial: ') + focos.join(', ') : tx('global')} · ${palabras === 'no' ? tx('sin palabras') : palabras === 'obligatorio' ? tx('palabras obligatorias') : tx('palabras opcionales')}` : esFlash ? tx('descriptores propios de cada panelista') : `${atributos.length} ${palabraLista(tecnica)}${esCata ? (gusto ? tx(' · con agrado') : tx(' · sin agrado')) + (conIdeal ? tx(' · con ideal') : '') : ''}`}{!juntas && desc.hayGrupos ? tx(' en {0} grupos', desc.estructura.filter(i => i.t === 'g1').length || desc.estructura.filter(i => i.t === 'g2').length) : ''} ·{' '}
                  {tx('{0} muestras ({1}{2} productos × {3} rep.) · {4} panelistas · {5} evaluaciones en total', prev.totalMuestras, vinos.length, juntas && duplicados.length ? (duplicados.length > 1 ? tx(' + {0} duplicados', duplicados.length) : tx(' + 1 duplicado')) : '', reps, nPan, prev.diseno.length)}
                </p>
                {!esFlash && !balanceado && (
                  <p className="text-sm bg-amber-50 text-amber-800 p-3 rounded-lg mb-3">
                    {tx('Para que el diseño de Williams quede completamente balanceado, el número de panelistas debería ser múltiplo de')} {
                      [...new Set(prev.sesiones.map(s => s.filasWilliams))].join(' y ')}. Igual se puede usar.
                  </p>
                )}
                <div className="overflow-auto max-h-[420px] border rounded-lg">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-100 sticky top-0"><tr>
                      <th className="p-2 text-left">{tx('Sesión')}</th><th className="p-2 text-left">N</th><th className="p-2 text-left">{esFlash ? tx('Muestras (letra: producto)') : conFijo ? tx('Orden de servicio (igual para todos)') : tx('Productos (repetición, código)')}</th>
                    </tr></thead>
                    <tbody>{prev.sesiones.map(s => (
                      <tr key={s.Sesion} className="border-t align-top">
                        <td className="p-2 font-bold">{s.Sesion}</td><td className="p-2">{s.NMuestras}</td>
                        <td className="p-2">{s.muestras.map(m => esFlash || conFijo
                          ? <span key={m.vino} className="inline-block bg-amber-50 border border-amber-200 rounded px-2 py-0.5 mr-1 mb-1"><b className="text-amber-700">{m.codigo}</b>: {m.vino}{conFijo && Number(reps) > 1 ? <span className="text-gray-500"> r{m.rep}</span> : ''}</span>
                          : <span key={m.vino} className="inline-block bg-gray-100 rounded px-2 py-0.5 mr-1 mb-1">{m.vino} <span className="text-gray-500">r{m.rep}</span> <b>{m.codigo}</b></span>)}</td>
                      </tr>))}
                    </tbody>
                  </table>
                </div>
                <button onClick={guardar} disabled={ocupado || (editar && (nResp == null || (nResp > 0 && !aceptaBorrar)))}
                  className="mt-4 w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-lg disabled:opacity-50">
                  {ocupado ? tx('Guardando…') : editar ? tx('Guardar los cambios') : tx('Crear y publicar este estudio')}
                </button>
          <Mensaje msg={msg}/>
        </div>
      ) : (
      <div className="space-y-5" data-armado>
          <div className="rounded-xl border-2 border-purple-200 bg-purple-50 p-3" data-tecnica-elegida={tecnica}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-gray-600">{tx('Técnica:')} <b className="text-gray-800">{(todasLasTecnicas().find(x => x.k === tecnica) || todasLasTecnicas()[0]).t}</b></span>
              {elegirTecnica
                ? <button type="button" onClick={() => elegirTecnica('')} className="text-sm text-purple-700 hover:underline shrink-0">{tx('Cambiar')}</button>
                : <select aria-label={tx('Técnica')} value={tecnica} onChange={e => { setTecnica(e.target.value); if (e.target.value === 'cata') setOrdenAzar(true); }}
                    className="text-sm border border-purple-200 rounded-lg px-2 py-1 bg-white">
                    {catalogoTecnicas(tecnica).map(x => <option key={x.k} value={x.k}>{txSiHay(TECNICAS[x.k].corto)}</option>)}
                  </select>}
            </div>
            <p className="text-xs text-gray-500 mt-1">{(todasLasTecnicas().find(x => x.k === tecnica) || todasLasTecnicas()[0]).d}</p>
          </div>
        <Bloque titulo={tx('Datos del estudio')}>
          <div className="grid md:grid-cols-2 gap-4">
          <Campo label={tx('Nombre del estudio')}>
            <input className={inp} value={nombre} onChange={e => setNombre(e.target.value)} placeholder={tx('Ej: Yogures bebibles 2026')} />
          </Campo>
          <Campo label={tx('Descripción (opcional)')} ayuda={tx('De qué se trata: objetivo, tratamientos, quién evalúa… La ven solo los administradores, no los panelistas.')}>
            <textarea className={inp + ' h-20 text-sm'} value={descripcion} maxLength={2000} onChange={e => setDescripcion(e.target.value)}
              placeholder={tx('Ej: Efecto de reducir el azúcar (0, 15 y 30 %) en un yogur bebible. Panel entrenado de la facultad.')} />
          </Campo>
          </div>
        </Bloque>
        <Bloque titulo={usaImagenes ? tx('Imágenes y sesiones') : tx('Productos y sesiones')}>
          <div className="grid md:grid-cols-2 gap-x-6 gap-y-4">
            <div className="space-y-3">
          {(esSort || esNap) && (
            <div className="flex rounded-xl bg-gray-100 p-1 text-sm" role="radiogroup" aria-label={esNap ? tx('Qué ubican los panelistas') : tx('Qué agrupan los panelistas')} data-estimulos>
              {[[false, tx('Muestras (productos)')], [true, tx('🖼 Imágenes')]].map(([v, t]) => (
                <button key={String(v)} type="button" role="radio" aria-checked={conImagenes === v} onClick={() => setConImagenes(v)} data-con-imagenes={String(v)}
                  className={`flex-1 py-2 rounded-lg font-semibold ${conImagenes === v ? 'bg-white shadow text-purple-700' : 'text-gray-600'}`}>{t}</button>))}
            </div>)}
          {usaImagenes
            ? <Campo label={tx('Imágenes ({0})', imgs.length)}><EditorImagenes imgs={imgs} setImgs={setImgs} cargando={cargandoImgs} setMsg={setMsg} /></Campo>
            : <Campo label={tx('Productos ({0})', vinos.length)} ayuda={tx('Uno por línea. Podés pegar una columna desde Excel.')}>
            <textarea className={inp + ' h-40 font-mono text-sm'} value={vinosTxt} onChange={e => setVinosTxt(e.target.value)} placeholder={tx('T1R1\nT1R2\nT2R1\n…')} />
          </Campo>}
            </div>
            <div className="space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <Campo label={juntas ? tx('Repeticiones (= sesiones)') : tx('Repeticiones')}><input type="number" min="1" className={inp} value={reps} onChange={e => setReps(e.target.value)} /></Campo>
            {juntas
              ? <Campo label={tx('Muestras por sesión')}><input disabled className={inp + ' bg-gray-100'} value={(vinos.length + duplicados.length) || '—'} /></Campo>
              : <Campo label={tx('Productos por sesión')}><input type="number" min="1" className={inp} value={porSesion} onChange={e => setPorSesion(e.target.value)} /></Campo>}
            <Campo label={tx('Panelistas')}><input type="number" min="1" className={inp} value={nPan} onChange={e => setNPan(e.target.value)} /></Campo>
          </div>
          {!juntas && <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={parejo} onChange={e => setParejo(e.target.checked)} className="w-4 h-4" />
            {tx('Repartir parejo entre sesiones (ej. 24 muestras de a 7 → 6+6+6+6 en vez de 7+7+7+3)')}
          </label>}
          {(juntas ? Number(reps) : nSesionesPrev) > 1 && (
            <label className="flex items-start gap-2 text-sm text-gray-700" data-en-orden-form>
              <input type="checkbox" checked={enOrden} onChange={e => setEnOrden(e.target.checked)} className="w-4 h-4 mt-0.5" />
              <span><b>{tx('Hacer las sesiones en orden')}</b>{tx(': un panelista no puede empezar la sesión 2 sin haber terminado la 1, y así. Se puede cambiar después en Configuración.')}</span>
            </label>)}
          {juntas && !esRank && (
            <Campo label={tx('Duplicados (opcional) · {0}', duplicados.length)}
              ayuda={tx('Productos que se sirven dos veces en la misma sesión, con otra letra, para mirar la repetibilidad en el mapa. Pocos, y el panelista no debe saberlo. Uno por línea, con el mismo nombre que en la lista de productos.')}>
              <textarea className={inp + ' h-16 text-sm'} value={dupTxt} onChange={e => setDupTxt(e.target.value)} />
              {dupMalos.length > 0 && <span className="block text-xs text-red-600 mt-1">{tx('No están en la lista de productos:')} {dupMalos.join(', ')}</span>}
            </Campo>
          )}
            </div>
          </div>
        </Bloque>
        <Bloque titulo={tituloEvalua}>
          <div className="grid md:grid-cols-2 gap-x-6 gap-y-4">
            <div className="space-y-3">
          {esNap || esSort
            ? (palabras !== 'no' && <Campo label={tx('Lista de ayuda para las palabras (opcional) · {0} términos', nIdeas)}
                ayuda={<>{tx('El panelista la puede desplegar y tocar los términos que le sirvan. Uno por línea; se pueden agrupar con')} <code>{tx('# Aroma')}</code>…
                  {tx('Con consumidores, una lista puede sesgar las respuestas.')}</>}>
                <textarea className={inp + ' h-24 text-sm font-mono'} value={sugTxt} onChange={e => setSugTxt(e.target.value)} placeholder={tx('# Aroma\nFrutado\nAmaderado\n# Boca\nÁcido\nSuave')} />
              </Campo>)
            : esRank
            ? <div className="space-y-3" data-opciones-ranking>
                <div className="text-sm bg-amber-50 text-amber-900 rounded-lg p-3 space-y-1">
                  <p>{tx('Cada panelista recibe')} <b>{tx('todas las muestras juntas')}</b> {tx('(códigos de 3 cifras; orden de cata sugerido, balanceado con Williams) y las')} <b>{tx('ordena')}</b>{tx(', sin empates. Se analiza con el test de Friedman y la comparación de sumas de rangos de la ISO 8587.')}</p>
                  <p>{tx('Lo habitual: de 3 a 6 muestras. Para preferencia, consumidores (60 o más); para intensidad, panel entrenado o semientrenado.')}</p>
                </div>
                <Campo label={tx('Qué ordenan')}>
                  <select className={inp} value={rkTipo} onChange={e => setRkTipo(e.target.value)} data-rk-tipo>
                    <option value="preferencia">{tx('Preferencia: de la que más gusta a la que menos (ranking hedónico)')}</option>
                    <option value="intensidad">{tx('Intensidad de un atributo: de menos a más')}</option>
                  </select>
                </Campo>
                {rkTipo === 'intensidad' && <Campo label={tx('Atributo')} ayuda={tx('Por ejemplo: dulzor, amargor, acidez. El panelista lee “Ordená las muestras según su dulzor”.')}>
                  <input className={inp} value={rkAtributo} maxLength={40} onChange={e => setRkAtributo(e.target.value)} placeholder={tx('dulzor')} data-rk-atributo /></Campo>}
              </div>
            : esAb
            ? <div className="space-y-2" data-opciones-abiertas>
                {[['libre', tx('Descripción libre'), tx('“Describí esta muestra con tus palabras.” Un texto, sin límite de palabras (ten Kleij y Musters, 2003).')],
                  ['palabras', tx('Hasta {0} palabras', N_PALABRAS), tx('Una palabra o frase corta por casillero: respuestas más fáciles de analizar (Ares et al., 2010).')],
                  ['gusta', tx('Qué le gustó y qué no'), tx('Dos preguntas separadas: lo que le gustó y lo que no le gustó (Symoneaux et al., 2012).')]].map(([v, t, d]) => (
                  <button key={v} type="button" onClick={() => setAbModo(v)} data-ab-modo={v}
                    className={`w-full text-left rounded-xl border-2 p-2 ${abModo === v ? 'border-teal-600 bg-teal-50' : 'border-gray-200'}`}>
                    <p className="font-bold text-sm">{t}</p><p className="text-xs text-gray-500">{d}</p>
                  </button>))}
              </div>
            : esPsp
            ? <Campo label={tx('Polos ({0})', polos.length)} ayuda={tx('De 3 a 8 productos de referencia, uno por línea, conocidos y estables en el tiempo, que representen los tipos principales de la categoría. Se identifican ante los panelistas con letras: el primero es A, el segundo B…')}>
                <textarea className={inp + ' h-32 text-sm font-mono'} value={polosTxt} onChange={e => setPolosTxt(e.target.value)} placeholder={tx('Malbec joven sin madera\nMalbec con crianza\nCabernet Sauvignon')} data-polos-txt />
                {polos.length > 0 && <p className="text-xs text-gray-600 mt-1" data-letras-polos>{polos.slice(0, LETRAS_POLOS.length).map((n, i) => `${LETRAS_POLOS[i]} = ${n}`).join(' · ')}</p>}
              </Campo>
            : esFlash || esLibre
            ? <Campo label={tx('Lista de ayuda (opcional) · {0} términos', nIdeas)}
                ayuda={<>{tx('Los descriptores los crea cada panelista. Si querés, cargá una lista de ayuda (de la bibliografía, una rueda de aromas o una sesión previa):')}
                  {' '}{tx('el panelista la puede desplegar y tocar los términos que le sirvan. Uno por línea; podés agruparlos por modalidad con')} <code>{tx('# Aroma')}</code>, <code>{tx('# Boca')}</code>…
                  (se muestran en orden alfabético). Con consumidores, tené en cuenta que una lista puede sesgar las respuestas.</>}>
                <textarea className={inp + ' h-32 text-sm font-mono'} value={sugTxt} onChange={e => setSugTxt(e.target.value)} placeholder={tx('# Aroma\nFrutos rojos\nVainilla\n# Boca\nAstringencia')} />
              </Campo>
            : <>
          <Campo label={tx(esRata ? 'Descriptores ({0})' : esCata ? 'Términos ({0})' : tecnica === 'jar' ? 'Características JAR ({0})' : 'Atributos ({0})', atributos.length)}
            ayuda={<>{tx('Uno por línea. Opcional: agrupá con títulos —')} <code>{tx('# Aroma')}</code> {tx('para la modalidad y')} <code>{tx('## Cítricos')}</code> {tx('para una categoría.')}
              {' '}{tx('Si un descriptor se repite en distintos grupos (ej. Limón en Aroma y en Sabor) la columna se llama “Aroma: Limón”.')}</>}>
            <textarea className={inp + ' h-56 text-sm font-mono'} value={atrTxt} onChange={e => setAtrTxt(e.target.value)}
              placeholder={tx('# Aroma\n## Frutal\nFrutos rojos\nCiruela\n## Especiado\nPimienta\n# Boca\nAcidez\nAmargor\nAstringencia')} />
          </Campo>
            </>}
            </div>
            <div className="space-y-3">
          {esCata && (
            <div className="space-y-3">
              <div className="text-sm bg-sky-50 text-sky-900 rounded-lg p-3 space-y-1">
                <p>{tx('Cada consumidor prueba las muestras')} <b>{tx('de a una')}</b>{tx(', en orden balanceado (Williams). Para cada una indica primero')}
                  <b> {tx('cuánto le gusta')}</b> {tx('(escala hedónica de 9 puntos) y después marca')} <b>{tx('todos los términos')}</b> {tx('que la describen.')}</p>
                <p>{tx('Lo habitual: una sola sesión con todas las muestras, 1 repetición, 10–40 términos simples (de un estudio previo o de la bibliografía)')}
                  {' '}{tx('y al menos 50–100 consumidores. Conviene sortear el orden de los términos para cada consumidor.')}</p>
              </div>
              <label className="flex items-start gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={gusto} onChange={e => setGusto(e.target.checked)} className="w-4 h-4 mt-0.5" />
                <span>{tx('Preguntar cuánto le gusta cada muestra (escala hedónica de 9 puntos). Necesario para el análisis de penalidades.')}</span>
              </label>
              <label className="flex items-start gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={conIdeal} onChange={e => setConIdeal(e.target.checked)} className="w-4 h-4 mt-0.5" />
                <span>{tx('Al final, preguntar por el')} <b>{tx('producto ideal')}</b> {tx('(mismos términos, una sola vez). Permite ver qué le falta o le sobra a cada muestra (penalidades con ideal).')}</span>
              </label>
            </div>
          )}
          {esFlash && (
            <div className="text-sm bg-amber-50 text-amber-900 rounded-lg p-3 space-y-1">
              <p>{tx('Cada panelista recibe')} <b>{tx('todas las muestras juntas')}</b>{tx(', marcadas con')} <b>{tx('letras')}</b> {tx('(A, B, C…): son más fáciles de reportar')}
                {' '}{tx('que los números de 3 cifras. Las letras se sortean entre los productos y son')} <b>{tx('las mismas para todos')}</b>{tx('. No se usa Williams.')}</p>
              <p>{tx('Cada repetición es una sesión con otro sorteo de letras (lo habitual es 1). Se recomiendan al menos 4–5 panelistas.')}</p>
              {Number(nPan) < 4 && <p className="font-semibold text-red-700">{tx('Con menos de 4 panelistas el mapa de consenso es poco estable.')}</p>}
            </div>
          )}
          {esIdeal && (
            <div className="text-sm bg-emerald-50 text-emerald-900 rounded-lg p-3 space-y-1" data-info-ideal>
              <p>{tx('Cada consumidor prueba las muestras')} <b>{tx('de a una')}</b> {tx('(códigos de 3 cifras, orden de Williams) y para cada una dice cuánto le gusta (escala de 9 puntos) y, en cada atributo, marca')} <b>{tx('cuánto tiene la muestra')}</b> {tx('y')} <b>{tx('cuánto querría que tuviera su producto ideal')}</b> {tx('(0 a 10).')}</p>
              <p>{tx('Los atributos tienen que ser simples, que un consumidor entienda (dulzor, acidez, frutado…). El capítulo recomienda de 10 a 30 atributos y al menos 60 a 100 consumidores.')}</p>
              {atributos.length > 20 && <p className="font-semibold text-amber-800">{tx('Con {0} atributos son {1} escalas por muestra: puede cansar a los consumidores.', atributos.length, atributos.length * 2)}</p>}
            </div>
          )}
          {esAb && (
            <div className="space-y-3">
              <div className="text-sm bg-teal-50 text-teal-900 rounded-lg p-3 space-y-1" data-info-abiertas>
                <p>{tx('Cada panelista prueba las muestras')} <b>{tx('de a una')}</b> {tx('(códigos de 3 cifras, orden de Williams) y las describe con sus palabras, sin lista de términos.')}</p>
                <p>{tx('Después, en el Análisis, la app separa las frases y propone grupos de palabras parecidas; vos los revisás y sale la tabla de términos por producto con el χ² por celda y el mapa de correspondencias. Conviene tener al menos 50 consumidores.')}</p>
              </div>
              <label className="flex items-start gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={abAgrado} onChange={e => setAbAgrado(e.target.checked)} className="w-4 h-4 mt-0.5" data-ab-agrado />
                <span>{tx('Preguntar también cuánto le gusta cada muestra (escala hedónica de 9 puntos), antes del comentario.')}</span>
              </label>
              <label className="flex items-start gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={abOblig} onChange={e => setAbOblig(e.target.checked)} className="w-4 h-4 mt-0.5" data-ab-oblig />
                <span>{tx('Respuesta obligatoria: no puede seguir sin escribir algo. Si la sacás, el comentario es voluntario.')}</span>
              </label>
            </div>
          )}
          {esPsp && (
            <div className="space-y-3">
              <div className="text-sm bg-fuchsia-50 text-fuchsia-900 rounded-lg p-3 space-y-1" data-info-psp>
                <p>{tx('Cada panelista tiene los polos a mano, marcados con su letra, y prueba las muestras')} <b>{tx('de a una')}</b> {tx('(códigos de 3 cifras, orden de Williams), comparando cada una con todos los polos en el conjunto, sin atributos.')}</p>
                <p>{tx('Sirve para seguir productos en el tiempo o juntar estudios distintos: mientras los polos sean los mismos, las posiciones se pueden comparar. En el libro se recomiendan al menos 3 polos y 40 consumidores.')}</p>
              </div>
              <Campo label={tx('Modalidad')}>
                <div className="grid grid-cols-2 gap-2">
                  {[['escala', tx('Con escala'), tx('Para cada polo, de “igual” a “totalmente distinta” (0 a 10). Se analiza con AFM.')], ['triadica', tx('Triádica'), tx('A qué polo se parece más y a cuál menos. Más fácil para consumidores. Se analiza con correspondencias.')]].map(([v, t, d]) => (
                    <button key={v} type="button" onClick={() => setPspModo(v)} data-psp-modo={v}
                      className={`text-left rounded-xl border-2 p-2 ${pspModo === v ? 'border-fuchsia-600 bg-fuchsia-50' : 'border-gray-200'}`}>
                      <p className="font-bold text-sm">{t}</p><p className="text-xs text-gray-500">{d}</p>
                    </button>))}
                </div>
              </Campo>
              <label className="flex items-start gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={pspCiegos} onChange={e => setPspCiegos(e.target.checked)} className="w-4 h-4 mt-0.5" data-psp-ciegos />
                <span>{tx('Servir también los polos como muestras ciegas, con código. Es un control: cada uno debería quedar cerca de su propio polo.')}</span>
              </label>
            </div>
          )}
          {esLibre && (
            <div className="text-sm bg-orange-50 text-orange-900 rounded-lg p-3 space-y-1" data-info-libre>
              <p>{tx('Antes de su primera muestra, cada panelista')} <b>{tx('arma su propia lista de descriptores')}</b> {tx('(entre 2 y 30) probando las muestras: las palabras que le sirven para diferenciarlas.')}
                {' '}{tx('Después prueba las muestras')} <b>{tx('de a una')}</b>{tx(', en orden balanceado (Williams), y puntúa cada descriptor de su lista en una escala de 0 a 10.')}</p>
              <p>{tx('Se analiza con el Análisis Procrustes Generalizado (GPA): un mapa de consenso aunque cada uno use palabras distintas. En la bibliografía: de 8 a 24 panelistas (25 a 35 si son consumidores), de 4 a 6 muestras por sesión.')}</p>
              {Number(nPan) < 8 && <p className="font-semibold text-red-700">{tx('Con menos de 8 panelistas el mapa de consenso es poco estable.')}</p>}
            </div>
          )}
          {esSort && (
            <div className="space-y-3">
              <div className="text-sm bg-violet-50 text-violet-900 rounded-lg p-3 space-y-1">
                <p>{tx('Cada panelista recibe')} <b>{tx('todas las muestras juntas')}</b> {tx('(códigos de 3 cifras; un orden de cata sugerido, balanceado con Williams) y arma')}
                  <b> {tx('grupos de muestras parecidas')}</b> {tx('con el criterio que quiera: no todas juntas ni cada una sola. Después puede describir cada grupo con palabras.')}</p>
                <p>{tx('Sirve con panelistas entrenados o con consumidores, y con muchas muestras (lo habitual: 6–20). Se recomiendan al menos 15–20 panelistas; una sola sesión.')}</p>
              </div>
              <Campo label={tx('Palabras para cada grupo')} ayuda={tx('Después de agrupar, el panelista describe cada grupo (sorting descriptivo). Ayuda mucho a interpretar el mapa.')}>
                <select className={inp} value={palabras} onChange={e => setPalabras(e.target.value)}>
                  <option value="opcional">{tx('Opcionales')}</option>
                  <option value="obligatorio">{tx('Obligatorias (al menos una por grupo)')}</option>
                  <option value="no">{tx('Sin palabras (solo agrupar)')}</option>
                </select>
              </Campo>
            </div>
          )}
          {esNap && (
            <div className="space-y-3">
              <div className="text-sm bg-emerald-50 text-emerald-900 rounded-lg p-3 space-y-1">
                <p>{tx('Cada panelista prueba las muestras')} <b>{tx('de a una')}</b>{tx(', en un orden balanceado (Williams), y las ubica en una hoja:')}
                  {' '}{tx('las que le parecen parecidas,')} <b>{tx('cerca')}</b>{tx('; las distintas,')} <b>{tx('lejos')}</b>{tx('. El criterio lo decide él. Se registran las coordenadas (cm).')}</p>
                <p>{tx('Lo habitual es una sola sesión (evaluación espontánea). Mínimo 4 muestras; en la bibliografía, de 8 a 80 panelistas.')}</p>
              </div>
              <Campo label={tx('Hoja')} ayuda={tx('La forma influye en cómo se ubican las muestras: en la rectangular se tiende a dar más importancia a la dirección horizontal. Sin ejes ni escalas, para una evaluación más holística.')}>
                <select className={inp} value={hoja} onChange={e => setHoja(e.target.value)}>
                  {Object.entries(HOJAS).map(([k, h]) => <option key={k} value={k}>{txSiHay(h.nombre)}</option>)}
                </select>
              </Campo>
              <div>
                <span className="text-sm font-semibold text-gray-700">{tx('Tipo de Napping')}</span>
                <div className="grid grid-cols-2 gap-2 mt-1">
                  {[[false, tx('Global'), tx('El panelista decide su propio criterio.')], [true, tx('Parcial'), tx('Una hoja por foco (ej. aspecto, aroma, boca), una después de la otra.')]].map(([v, t, d]) => (
                    <button key={t} type="button" onClick={() => setParcial(v)}
                      className={`text-left rounded-xl border-2 p-2 ${parcial === v ? 'border-emerald-600 bg-emerald-50' : 'border-gray-200'}`}>
                      <p className="font-bold text-sm">{t}</p><p className="text-xs text-gray-500">{d}</p>
                    </button>))}
                </div>
              </div>
              {parcial && (
                <Campo label={tx('Focos ({0})', focos.length)} ayuda={tx('Uno por línea (máximo 6). Cada foco es una hoja aparte en la misma sesión.')}>
                  <textarea className={inp + ' h-20 text-sm'} value={focosTxt} onChange={e => setFocosTxt(e.target.value)} />
                </Campo>
              )}
              <Campo label={tx('Palabras para cada muestra (Ultra Flash Profile)')} ayuda={tx('Después de ubicar las muestras, el panelista escribe algunas palabras que describan cada una.')}>
                <select className={inp} value={palabras} onChange={e => setPalabras(e.target.value)}>
                  <option value="opcional">{tx('Opcionales')}</option>
                  <option value="obligatorio">{tx('Obligatorias (al menos una por muestra)')}</option>
                  <option value="no">{tx('Sin palabras (solo ubicar)')}</option>
                </select>
              </Campo>
            </div>
          )}
          {!(esNap || esSort || esRank || esFlash || esLibre || esPsp || esAb) && <>
          {esTemp && (
            <div className="rounded-lg border border-gray-200 p-3 space-y-2 text-sm" data-opciones-temporal>
              <p className="font-semibold text-gray-700">{tx('Tiempo de cada muestra')}</p>
              {tecnica === 'tds' && atributos.length > 10 && <p className="text-amber-700 text-xs">{tx('En TDS se recomiendan hasta 10 atributos: con más, cuesta elegir el dominante a tiempo.')}</p>}
              {tecnica === 'ti' && <p className={atributos.length > 3 ? 'text-amber-700 text-xs' : 'text-gray-500 text-xs'}>{tx('En tiempo-intensidad cada atributo se registra en una prueba aparte de la muestra (otro sorbo o bocado): lo habitual es de 1 a 3 atributos, como máximo 6.')}</p>}
              <label className="flex items-center gap-2">{tx('Duración')} {finT === 'fijo' ? '' : tx('máxima')}
                <input type="number" min={10} max={600} value={durTemp} onChange={e => setDurTemp(e.target.value)} className="border-2 border-gray-200 rounded-lg px-2 py-1 w-24" /> {tx('segundos')}</label>
              <label className="flex items-start gap-2"><input type="radio" name="finT" checked={finT === 'libre'} onChange={() => setFinTemp('libre')} className="mt-1" />
                <span>{tx('El panelista toca')} <b>{tx('Terminar')}</b> {tx('cuando ya no siente nada (o se corta sola en la duración máxima).')}{(tecnica === 'tds' || tecnica === 'ti') && <span className="text-gray-500"> {tecnica === 'ti' ? tx('Lo habitual en TI.') : tx('Lo habitual en TDS.')}</span>}</span></label>
              <label className="flex items-start gap-2"><input type="radio" name="finT" checked={finT === 'fijo'} onChange={() => setFinTemp('fijo')} className="mt-1" />
                <span>{tx('Duración')} <b>{tx('fija')}</b>{tx(': el cronómetro corre y termina solo.')}{tecnica === 'tcata' && <span className="text-gray-500"> {tx('Lo habitual en TCATA.')}</span>}</span></label>
            </div>)}
          {tecnica === 'jar' && (
            <Campo label={tx('Escala JAR')} ayuda={tx('El centro es “justo como me gusta”. La de 5 puntos es la más usada.')}>
              <select className={inp} value={escala} onChange={e => setEscala(Number(e.target.value))} data-escala-jar>
                <option value={5}>{tx('5 puntos: mucho menos · algo menos · justo · algo más · mucho más')}</option>
                <option value={3}>{tx('3 puntos: menos · justo · más')}</option>
              </select>
            </Campo>
          )}
          {esRata && (
            <Campo label={tx('Escala de intensidad')} ayuda={tx('Resultados: 0 = no marcado; 1, 2, 3… = intensidad elegida.')}>
              <select className={inp} value={escala} onChange={e => setEscala(Number(e.target.value))}>
                <option value={3}>{tx('3 puntos: bajo · medio · alto (0–3)')}</option>
                <option value={5}>{tx('5 puntos (0–5)')}</option>
              </select>
            </Campo>
          )}
          <label className="flex items-start gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={ordenAzar} onChange={e => setOrdenAzar(e.target.checked)} className="w-4 h-4 mt-0.5" />
            <span>{tx('Orden de los {0} al azar para cada panelista (dentro de cada grupo; los títulos quedan en su lugar).', palabraLista(tecnica))}
              {' '}{tx('Reduce el sesgo por posición en la lista.')}</span>
          </label>
          </>}
            </div>
          </div>
        </Bloque>
        <details className="rounded-xl border border-gray-200" open={avanzadasAbiertas} data-avanzadas>
          <summary className="cursor-pointer select-none p-4 font-bold text-gray-800">
            {tx('Opciones avanzadas')} <span className="text-xs font-normal text-gray-500 ml-1">{resumenAvanzadas}</span>
          </summary>
          <div className="px-4 pb-4 grid md:grid-cols-2 gap-x-6 gap-y-3 items-start">
          {esRata && !conFijo && (
            <label className="flex items-start gap-2 text-sm text-gray-700" data-pide-nombre>
              <input type="checkbox" checked={pideNombre} onChange={e => setPideNombre(e.target.checked)} className="w-4 h-4 mt-0.5" />
              <span><b>{tx('Los panelistas escriben su nombre')}</b> {tx('en vez de elegir un número. El diseño sigue siendo de Williams: cada nombre ocupa un lugar libre (V1, V2…) con su propio orden.')}
                {pideNombre && <span className="block text-xs text-gray-500 mt-1">{tx('Para que quede balanceado, poné en “Panelistas” la cantidad de personas que van a participar.')}</span>}</span>
            </label>)}
          {puedeRepetir && (
            <div className={`rounded-lg ${repetirCodigos ? 'p-3 bg-amber-50 border border-amber-200' : ''}`} data-repetir-codigos>
              <label className="flex items-start gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={repetirCodigos} onChange={e => setRepetirCodigos(e.target.checked)} className="w-4 h-4 mt-0.5" />
                <span><b>{tx('Repetir los códigos en todas las sesiones')}</b> {tx('(se usan las mismas muestras): todas las sesiones usan el mismo juego de códigos de 3 cifras.')}
                  {' '}{tx('Un producto que se repite conserva su código; los productos nuevos toman los códigos libres.')}</span>
              </label>
              {repetirCodigos && <div className="mt-2 ml-6 text-xs text-amber-800 space-y-1">
                {Number(reps) > 1 && <p>{tx('Con repeticiones, el panelista sabe que la misma muestra es el mismo producto que en la sesión anterior y puede tender a repetir el puntaje:')}
                  {' '}{tx('sirve para fines prácticos o didácticos, pero la repetibilidad del panel va a quedar sobrestimada.')}</p>}
                {vinos.length > Math.max(1, Number(porSesion)) && <p>{tx('Como no todos los productos entran en una sesión, un mismo código puede corresponder a productos distintos en distintas sesiones:')}
                  {' '}{tx('en los resultados, el producto se identifica por la sesión y el código (o por la columna NombreProducto).')}</p>}
              </div>}
            </div>)}
          {(!juntas || esNap) && (
            <div className={`rounded-lg ${fijo ? 'p-3 bg-amber-50 border border-amber-200' : ''}`}>
              <label className="flex items-start gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={fijo} onChange={e => setFijo(e.target.checked)} className="w-4 h-4 mt-0.5" />
                {esNap
                  ? <span><b>{tx('Mismo orden para todos, con letras')}</b> {tx('(uso didáctico): sin diseño de Williams; todos prueban las muestras en el orden de la lista,')}
                      {' '}{tx('identificadas con letras como en el Perfil Flash: A = el primer producto de la lista, B = el segundo… (los duplicados, al final).')}
                      {tx('Cada panelista')} <b>{tx('escribe su nombre')}</b> {tx('al entrar, en vez de elegir un número.')}</span>
                  : <span><b>{tx('Mismo orden para todos, sin códigos')}</b> {tx('(uso didáctico): sin diseño de Williams; todos prueban los productos en el orden de la lista')}
                      {' '}{tx('y los ven como “{0} 1”, “{0} 2”… La app pasa de uno al siguiente al enviar. Cada panelista', pref)} <b>{tx('escribe su nombre')}</b> {tx('al entrar, en vez de elegir un número.')}</span>}
              </label>
              {fijo && <p className="mt-2 ml-6 text-xs text-amber-800">{tx('En “Panelistas” poné la cantidad máxima de personas que pueden anotarse (por ejemplo, los alumnos del curso): cada nombre ocupa un lugar.')}</p>}
              {fijo && esNap && <p className="mt-2 ml-6 text-xs text-amber-800">{tx('Sin orden balanceado ni códigos al azar, el mapa puede tener efectos de orden y de expectativa:')}
                {' '}{tx('sirve para enseñar la técnica o para practicar, no para conclusiones sobre los productos.')}</p>}
              {fijo && !esNap && (
                <div className="mt-2 ml-6 space-y-2">
                  <label className="flex items-center gap-2 text-sm text-gray-700">{tx('Nombre de las muestras')}
                    <input className="border-2 border-gray-200 rounded-lg px-2 py-1 w-28" value={prefijo} maxLength={7} onChange={e => setPrefijo(e.target.value)} />
                    <span className="text-gray-500">→ {pref} 1, {pref} 2…</span></label>
                  <p className="text-xs text-amber-800">{tx('Sin orden balanceado ni códigos ciegos, los resultados pueden tener efectos de orden y de expectativa:')}
                    {' '}{tx('sirve para enseñar la técnica o para practicar, no para conclusiones sobre los productos.')}</p>
                </div>)}
            </div>
          )}
          {!conFijo && <Campo label={tx('Semilla')} ayuda={esFlash ? tx('Con la misma semilla y los mismos datos se obtiene el mismo sorteo de letras.') : tx('Con la misma semilla y los mismos datos se obtiene exactamente el mismo diseño.')}>
            <input type="number" className={inp} value={semilla} onChange={e => setSemilla(e.target.value)} />
          </Campo>}
            <div className="md:col-span-2">
          <EditorCuestionario valor={cuestionario} cambiar={setCuestionario} />
          <EditorConsentimiento valor={consentimiento} cambiar={setConsentimiento} />
          {admiteDescanso(tecnica) && <div className="mt-3"><EditorDescanso valor={descanso} cambiar={setDescanso} /></div>}
            </div>
          {!editar && <div className={`rounded-lg ${pideCodigo ? 'p-3 bg-purple-50 border border-purple-200' : ''}`}>
            <label className="flex items-start gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={pideCodigo} onChange={e => setPideCodigo(e.target.checked)} className="w-4 h-4 mt-0.5" />
              <span><b>{tx('Pedir un código para entrar')}</b> {tx('(como en Zoom): los panelistas tienen que escribirlo antes de elegir su número. Útil cuando hay varios estudios abiertos.')}</span>
            </label>
            {pideCodigo && (
              <div className="mt-2 ml-6 flex flex-wrap items-center gap-2">
                <input value={codigoNuevo} onChange={e => setCodigoNuevo(normalizarCodigo(e.target.value))} maxLength={12}
                  className="border-2 border-gray-200 rounded-lg px-3 py-1 w-36 font-mono font-bold tracking-widest uppercase" />
                <button type="button" onClick={() => setCodigoNuevo(generarCodigo())} className="text-xs text-purple-700 underline">{tx('Otro código')}</button>
                <span className="text-xs text-gray-500">{tx('Se puede cambiar o sacar después, en Configuración.')}</span>
              </div>)}
          </div>}
          </div>
        </details>
        <div className="sticky bottom-0 z-10 bg-white/95 backdrop-blur border-t border-gray-200 pt-3 pb-2" data-resumen-armado>
          <div className="flex flex-wrap items-center gap-3">
            <p className="flex-1 min-w-[16rem] text-sm text-gray-700" data-resumen-vivo>{resumenVivo}</p>
            <button onClick={generar} className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-6 rounded-lg">{tx('Generar vista previa')}</button>
          </div>
          <Mensaje msg={msg}/>
        </div>
      </div>
      )}

    </div>
  );
}
