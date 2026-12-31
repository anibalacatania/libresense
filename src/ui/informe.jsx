// Informe automático de un estudio (en pantalla, PDF y Word).
import React, { useState, useEffect, useRef } from 'react';
import * as datos from 'datos';
import { TAM_DIF } from '../diseno.js';
import { analizarTriangular } from '../triangular.js';
import { analizarDiferencia, P0_DIF, minimoCorrectasP, discriminadoresP } from '../diferencia.js';
import { analizarCata } from '../cata.js';
import { analizarJar } from '../jar.js';
import { desempenoPanel } from '../desempeno.js';
import { resultadosConcurso } from '../concurso.js';
import { curvas, suavizar, nivelesTDS, resumen } from '../temporal.js';
import { analizarRanking, bloquesRanking } from '../ranking.js';
import { ESCALA_TI, curvaMedia, registrosTI } from '../ti.js';
import { TECNICAS, palabraLista } from '../tecnicas.js';
import { analizar } from '../analisis.js';
import { tx, txSiHay, loc } from '../i18n.js';
import { Mensaje, btn, decSep, estrellas, filasResultados, fmt, inp, textoError } from './comun.jsx';
import { todasLasTecnicas } from './armado.jsx';
import { fP, pct } from './triangular.jsx';
import { nombreArchivo } from './respaldo.jsx';
import { esTemporal, registrosTemporales } from './temporal.jsx';
import { lecturaRanking, pIgual, productosRanking } from './ranking.jsx';
import { NOMBRES_PARAM_TI, fmtTI, productosTI, tMaxTI, tablaParametrosTI } from './ti.jsx';
import { esDiferencia } from './diferencia.jsx';
import { datosLibre } from './libre.jsx';
import { datosPSP, analisisEscala, analisisTriadico } from './psp.jsx';
import { datosAbiertas, analisisAbiertas } from './abiertas.jsx';
import { datosIdeal, analisisIdeal } from './ideal.jsx';
import { estrellasP } from '../abiertas.js';
import { gpa } from '../gpa.js';

// =====================================================================
// Informe automático de un estudio: un mismo contenido (bloques) se muestra en pantalla (imprimible como PDF) y se exporta a Word.
//   bloque: { t: 'h2' | 'h3' | 'p' | 'lista' | 'tabla' | 'fig', ... }
// =====================================================================
export const fx = (x, d = 2) => (x == null || !isFinite(x) ? '—' : x.toFixed(d).replace('.', decSep()));
export const PALETA_INF = ['#7c3aed', '#db2777', '#0891b2', '#ea580c', '#16a34a', '#ca8a04', '#2563eb', '#dc2626', '#0d9488', '#9333ea', '#65a30d', '#475569'];

// figuras en SVG puro (con su leyenda adentro), para poder pasarlas a imagen en el Word
export function svgBarrasInf(items, max, titulo = '') {
  const W = 640, fila = 26, H = 20 + items.length * fila, l = 170;
  return <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} xmlns="http://www.w3.org/2000/svg" fontFamily="Arial, sans-serif">
    {items.map((it, i) => <g key={i} transform={`translate(0 ${10 + i * fila})`}>
      <text x={l - 8} y={15} textAnchor="end" fontSize="12" fill="#111827">{String(it.label).slice(0, 26)}</text>
      <rect x={l} y={3} width={W - l - 70} height={16} fill="#f3f4f6" rx="3" />
      <rect x={l} y={3} width={Math.max(0, (W - l - 70) * (it.valor || 0) / max)} height={16} fill="#7c3aed" rx="3" />
      <text x={W - 62} y={15} fontSize="12" fill="#111827">{fx(it.valor)}</text></g>)}
  </svg>;
}
export function svgCurvasInf(x, series, { estd, lineas = [], yMax = 1, yMin = 0, fy = null, xTit = null }) {
  const W = 680, m = { l: 44, r: 12, t: 10, b: 34 }, Hp = 240, leyFilas = Math.ceil(series.length / 4), H = Hp + 8 + leyFilas * 18;
  const X = i => m.l + (i / (x.length - 1)) * (W - m.l - m.r), Y = v => m.t + (1 - (v - yMin) / (yMax - yMin)) * (Hp - m.t - m.b);
  const camino = v => v.map((y, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(y).toFixed(1)}`).join('');
  const ticks = []; for (let v = Math.ceil(yMin * 10) / 10; v <= yMax + 1e-9; v += yMax - yMin > 0.6 ? 0.2 : 0.1) ticks.push(Math.round(v * 100) / 100);
  return <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} xmlns="http://www.w3.org/2000/svg" fontFamily="Arial, sans-serif">
    <rect width={W} height={H} fill="white" />
    {ticks.map(v => <g key={v}><line x1={m.l} x2={W - m.r} y1={Y(v)} y2={Y(v)} stroke={v === 0 ? '#9ca3af' : '#e5e7eb'} /><text x={m.l - 5} y={Y(v) + 4} textAnchor="end" fontSize="10" fill="#6b7280">{fy ? fy(v) : `${Math.round(v * 100)}%`}</text></g>)}
    {[0, 0.25, 0.5, 0.75, 1].map(f => { const i = Math.round(f * (x.length - 1)); return <text key={f} x={X(i)} y={Hp - m.b + 14} textAnchor="middle" fontSize="10" fill="#6b7280">{estd ? `${Math.round(x[i] * 100)}%` : `${Math.round(x[i])} s`}</text>; })}
    <text x={(W + m.l) / 2} y={Hp - 6} textAnchor="middle" fontSize="10" fill="#374151">{xTit || (estd ? tx('Tiempo estandarizado') : tx('Segundos'))}</text>
    {lineas.map((l, k) => <g key={k}><line x1={m.l} x2={W - m.r} y1={Y(l.y)} y2={Y(l.y)} stroke={l.color} strokeDasharray="5 4" /><text x={W - m.r - 3} y={Y(l.y) - 3} textAnchor="end" fontSize="9.5" fill={l.color}>{l.etiqueta}</text></g>)}
    {series.map(s => <path key={s.nombre} d={camino(s.valores)} fill="none" stroke={s.color} strokeWidth="2" />)}
    {series.map((s, i) => <g key={'l' + i} transform={`translate(${m.l + (i % 4) * 155} ${Hp + 8 + Math.floor(i / 4) * 18})`}><rect width="14" height="4" y="5" fill={s.color} /><text x="19" y="11" fontSize="11" fill="#111827">{s.nombre.slice(0, 20)}</text></g>)}
  </svg>;
}

export function bloquesInforme(est, priv, resp, nombres = {}) {
  const B = [], tec = TECNICAS[est.tecnica] || TECNICAS.descriptiva, P = priv.parametros || {};
  const vinos = P.vinos || [...new Set(priv.filas.map(f => f.NombreProducto))];
  const reales = resp.filter(r => r.CodigoProducto !== 'PERFIL');
  // ---- 1. el estudio
  B.push({ t: 'h2', x: tx('1. El estudio') });
  B.push({ t: 'tabla', cols: ['', ''], sinEncabezado: true, filas: [
    [tx('Técnica'), txSiHay(tec.nombre)], [tx('Fecha de creación'), est.creado ? new Date(est.creado).toLocaleDateString(loc()) : '—'], [tx('Estado'), est.activo ? tx('Activo') : tx('Cerrado')],
    ...(est.tecnica === 'formulario' ? [] : [[tx('Muestras'), vinos.join(', ') || '—'], [tx('Panelistas'), String(est.panelistas.length)], [tx('Sesiones'), String(est.sesiones.length)],
      ...(P.reps > 1 ? [[tx('Repeticiones'), String(P.reps)]] : [])]),
    ...(est.atributos && est.atributos.length ? [[`${palabraLista(est.tecnica)[0].toUpperCase()}${palabraLista(est.tecnica).slice(1)}`, est.atributos.join(', ')]] : []),
    ...(est.temporal ? [[tx('Duración de cada muestra'), `${est.temporal.duracion} s (${est.temporal.fin === 'fijo' ? tx('fija') : tx('la termina el panelista')})`]] : []),
  ] });
  if (est.descripcion) B.push({ t: 'p', x: est.descripcion });
  if (!['formulario', 'triangular', 'concurso'].includes(est.tecnica) && !esDiferencia(est.tecnica))
    B.push({ t: 'p', chico: true, x: tx('Las muestras se presentaron con códigos de tres cifras al azar, en un orden de presentación balanceado (diseño de Williams) para controlar los efectos de orden y de arrastre.') });
  // ---- 2. participación
  B.push({ t: 'h2', x: tx('2. Participación') });
  if (est.tecnica === 'formulario') B.push({ t: 'p', x: tx('Se recibieron {0} respuestas.', resp.filter(r => r.CodigoProducto === 'FORM').length) });
  else {
    const porV = {}; reales.forEach(r => { porV[r.Valuador] = (porV[r.Valuador] || 0) + 1; });
    const esperadas = esDiferencia(est.tecnica) ? priv.filas.length / TAM_DIF[est.tecnica] : est.tecnica === 'triangular' ? priv.filas.length / 3 : priv.filas.length;
    B.push({ t: 'p', x: tx('Se recibieron {0} de {1} evaluaciones previstas ({2}), de {3} de {4} panelistas.', reales.length, Math.round(esperadas), esperadas ? pct(reales.length / esperadas) : '—', Object.keys(porV).length, est.panelistas.length) });
  }
  // ---- 3. resultados
  B.push({ t: 'h2', x: tx('3. Resultados') });
  const t = est.tecnica;
  if (t === 'descriptiva' || t === 'rata') {
    const filas = filasResultados(est, priv, resp), R = analizar(filas, est.atributos, { rata: t === 'rata' });
    B.push({ t: 'p', x: tx('Medias por muestra ({0}) y ANOVA de dos factores (muestra + panelista) por atributo.', t === 'rata' ? tx('escala 0–{0}, 0 = no marcado', est.escala || 3) : tx('escala 0–10')) });
    B.push({ t: 'tabla', cols: [tx('Atributo'), ...R.vinos, 'F', 'p'], filas: est.atributos.map(a => [a, ...R.vinos.map(v => fx(R.medias[v][a], 1)), fx(R.anova[a].F), `${fP(R.anova[a].p)} ${estrellas(R.anova[a].p)}`]) });
    const sig = est.atributos.filter(a => R.anova[a].p != null && R.anova[a].p <= 0.05);
    B.push({ t: 'p', x: sig.length ? tx('Las muestras difieren significativamente (p ≤ 0,05) en: {0}.', sig.join(', ')) : tx('No se encontraron diferencias significativas entre las muestras (p ≤ 0,05).') });
    const D = desempenoPanel(filas, est.atributos);
    B.push({ t: 'h3', x: tx('Desempeño de los panelistas') });
    B.push({ t: 'tabla', cols: [tx('Panelista'), tx('Acuerdo (r)'), ...(D.conReps ? [tx('Discrimina'), tx('Repetibilidad')] : []), tx('Atención')],
      filas: D.panelistas.map(V => { const x = D.res[V]; return [nombres[V] ? `${V} (${nombres[V]})` : V, fx(x.acuerdo), ...(D.conReps ? [x.discrimina == null ? '—' : pct(x.discrimina), fx(x.repetibilidad)] : []), x.alertas.map(txSiHay).join(', ')]; }) });
    B.push({ t: 'p', chico: true, x: tx('Acuerdo: correlación de las medias del panelista con las del resto del panel. Discrimina: porcentaje de atributos en que separa las muestras (ANOVA con sus repeticiones). Repetibilidad: su error relativo a la mediana del panel (1 = igual).') });
  } else if (t === 'cata') {
    const conG = !(est.cata && est.cata.gusto === false), filas = filasResultados(est, priv, resp).filter(f => f.CodigoProducto !== 'IDEAL');
    const R = analizarCata(filas, est.atributos, { gusto: conG });
    if (conG && R.agrado) {
      B.push({ t: 'h3', x: tx('Aceptabilidad (1 a 9)') });
      B.push({ t: 'fig', titulo: tx('Aceptabilidad media por muestra'), svg: svgBarrasInf(R.agrado.vinos.map(x => ({ label: x.v, valor: x.media })), 9) });
      B.push({ t: 'p', chico: true, x: tx('ANOVA (muestra + consumidor): F = {0}, {1}.', fx(R.agrado.F), pIgual(R.agrado.p)) });
    }
    B.push({ t: 'h3', x: tx('Frecuencia de citación de los términos') });
    B.push({ t: 'tabla', cols: [tx('Término'), ...R.vinos, tx('p (Q de Cochran)')], filas: est.atributos.map(a => [a, ...R.vinos.map(v => (R.n[v] ? pct(R.tabla[v][a] / R.n[v]) : '—')), fP(R.q && R.q.porTermino && R.q.porTermino[a] ? R.q.porTermino[a].p : null)]) });
  } else if (t === 'jar') {
    const escala = est.escala === 3 ? 3 : 5, R = analizarJar(filasResultados(est, priv, resp), est.atributos, escala);
    B.push({ t: 'h3', x: tx('Aceptabilidad (1 a 9)') });
    B.push({ t: 'fig', titulo: tx('Aceptabilidad media por muestra'), svg: svgBarrasInf(R.agrado.vinos.map(x => ({ label: x.v, valor: x.media })), 9) });
    B.push({ t: 'tabla', cols: [tx('Muestra'), 'n', tx('Media'), tx('Desvío'), tx('Les gusta (6–9)')], filas: R.agrado.vinos.map(x => [x.v, String(x.n), fx(x.media), fx(x.sd), x.n ? pct(x.gustan / x.n) : '—']) });
    B.push({ t: 'p', chico: true, x: tx('ANOVA (muestra + consumidor): F = {0}, {1}.', fx(R.agrado.F), pIgual(R.agrado.p)) });
    B.push({ t: 'h3', x: tx('Distribución JAR (le falta / justo / le sobra)') });
    B.push({ t: 'tabla', cols: [tx('Característica'), ...R.vinos], filas: est.atributos.map(a => [a, ...R.vinos.map(v => { const d = R.porVino[v][a]; return d.n ? `${pct(d.poco.pct)} / ${pct(d.pJusto)} / ${pct(d.mucho.pct)}` : '—'; })]) });
    B.push({ t: 'h3', x: tx('Penalidades (todas las muestras juntas)') });
    const pen = est.atributos.flatMap(a => ['poco', 'mucho'].map(gr => ({ a, gr, ...R.todos[a][gr] }))).filter(x => x.n && x.caida != null).sort((a, b) => (b.ponderada || 0) - (a.ponderada || 0));
    B.push({ t: 'tabla', cols: [tx('Característica'), tx('Grupo'), tx('% consumidores'), tx('Caída'), tx('Ponderada'), 'p'], filas: pen.map(x => [x.a, x.gr === 'poco' ? tx('le falta') : tx('le sobra'), pct(x.pct), fx(x.caida), fx(x.ponderada), fP(x.p)]) });
    const graves = pen.filter(x => x.pct >= 0.2 && x.caida >= 1);
    B.push({ t: 'p', x: graves.length ? tx('Conviene revisar: {0}.', graves.map(x => tx('{0} ({1} para el {2}, con una caída de {3} puntos)', x.a, x.gr === 'poco' ? tx('le falta') : tx('le sobra'), pct(x.pct), fx(x.caida))).join('; ')) : tx('Ninguna característica supera a la vez el 20 % de consumidores y una caída de 1 punto.') });
  } else if (t === 'triangular' || esDiferencia(t)) {
    const esTri = t === 'triangular', p0 = esTri ? 1 / 3 : P0_DIF[t];
    const pares = esTri ? analizarTriangular(priv, resp).porPar : analizarDiferencia(t, priv, resp).porPar;
    if (t === 'igualdif') B.push({ t: 'tabla', cols: [tx('Par'), tx('Distintos dichos “distintos”'), tx('Iguales dichos “distintos”'), tx('p (Fisher)'), tx('Conclusión')],
      filas: pares.map(p => [`${p.a} vs ${p.b}`, tx('{0} de {1}', p.hD, p.nD), tx('{0} de {1}', p.fS, p.nS), fP(p.p), p.p != null && p.p <= 0.05 ? tx('Hay diferencia') : tx('No se demostró diferencia')]) });
    else B.push({ t: 'tabla', cols: [tx('Par'), tx('Aciertos'), tx('Mínimo (α = 0,05)'), 'p', tx('pd (lím. sup. 95 %)'), tx('Conclusión')],
      filas: pares.map(p => { const min = p.n ? minimoCorrectasP(p.n, 0.05, p0) : null, d = discriminadoresP(p.x, p.n, p0, 0.05);
        return [`${p.a} vs ${p.b}`, tx('{0} de {1}', p.x, p.n), min == null ? '—' : String(min), fP(p.p), `${pct(d.pd)} (${pct(d.limSup)})`, p.p != null && p.p <= 0.05 ? tx('Hay diferencia') : tx('No se demostró diferencia')]; }) });
    B.push({ t: 'p', chico: true, x: t === 'igualdif' ? tx('Prueba exacta de Fisher unilateral sobre la tabla tipo de par × respuesta.') : tx('Binomial exacta con p₀ = {0}. pd: proporción estimada de personas que perciben la diferencia.', p0 === 0.5 ? '1/2' : '1/3') });
  } else if (t === 'ranking') {
    const prods = productosRanking(priv), A = analizarRanking(bloquesRanking(priv, resp), prods);
    const sig = A.p != null && A.p <= 0.05;
    if (A.b >= 2) {
      B.push({ t: 'p', x: tx('{0} (test de Friedman: χ² = {1}, {2} gl, {3}; {4} rankings completos).', sig ? tx('Hay diferencias entre las muestras') : tx('No se encontraron diferencias entre las muestras'), fx(A.chi2), A.gl, pIgual(A.p), A.b) });
      B.push({ t: 'tabla', cols: [tx('Muestra'), tx('Suma de rangos'), tx('Rango medio'), ...(sig ? [tx('Grupo')] : []), ...Array.from({ length: A.k }, (_, i) => tx('{0}.º', i + 1))],
        filas: [...prods].sort((a, b) => A.suma[a] - A.suma[b]).map(p => [p, String(A.suma[p]), fmt(A.media[p], 2), ...(sig ? [A.letras[p]] : []), ...A.dist[p].map(String)]) });
      B.push({ t: 'p', chico: true, x: `${lecturaRanking(est)} ${tx('Las columnas 1.º, 2.º… dicen cuántas veces quedó cada muestra en cada lugar.')}${sig ? ' ' + tx('Muestras con distinta letra difieren: comparación de sumas de rangos de la ISO 8587 (diferencia mínima {0}, α = 0,05).', fx(A.dms)) : ''}` });
    }
  } else if (t === 'ti') {
    const todos = registrosTI(priv, resp), prods = productosTI(priv, todos), tMax = tMaxTI(est, todos), NP = NOMBRES_PARAM_TI();
    est.atributos.forEach(a => {
      const regs = todos.filter(r => r.atributo === a); if (!regs.length) return;
      const cs = prods.map(v => ({ v, c: curvaMedia(regs.filter(r => r.vino === v), tMax) })).filter(o => o.c.n);
      const yMax = Math.min(1, Math.max(0.4, Math.ceil(Math.max(...cs.map(o => Math.max(...o.c.media))) / ESCALA_TI * 5 + 0.2) / 5));
      if (est.atributos.length > 1) B.push({ t: 'h3', x: a });
      B.push({ t: 'fig', titulo: tx('{0}: curva media de intensidad por producto', a), svg: svgCurvasInf(cs[0].c.x, cs.map((o, i) => ({ nombre: o.v, color: PALETA_INF[i % PALETA_INF.length], valores: o.c.media.map(m => m / ESCALA_TI) })), { yMax, fy: v => fmtTI(v * ESCALA_TI), xTit: tx('Segundos (intensidad de 0 a 10)') }) });
      const T = tablaParametrosTI(regs, cs.map(o => o.v));
      B.push({ t: 'tabla', cols: [tx('Parámetro'), ...cs.map(o => o.v), tx('p (ANOVA)')], filas: Object.keys(T).map(k => [NP[k], ...cs.map(o => `${fmtTI(T[k].media[o.v])}${T[k].p != null && T[k].p <= 0.05 && T[k].letras[o.v] ? ' ' + T[k].letras[o.v] : ''}`), fP(T[k].p)]) });
    });
    B.push({ t: 'p', chico: true, x: tx('Medias de los parámetros de las curvas individuales; ANOVA con producto y panelista. Si p ≤ 0,05, los productos con distinta letra difieren (LSD de Fisher, α = 0,05). Plateau: tiempo con al menos el 90 % de la intensidad máxima. Área en intensidad × segundo.') });
  } else if (esTemporal(t)) {
    const regs = registrosTemporales(priv, resp), esT = t === 'tds', tMax = Math.max(1, (est.temporal && est.temporal.duracion) || 0, ...regs.map(r => r.dur));
    const usados = new Set(regs.map(r => r.vino)), vs = [...vinos.filter(v => usados.has(v)), ...[...usados].filter(v => !vinos.includes(v))];
    vs.forEach(v => {
      const c = curvas(regs.filter(r => r.vino === v), est.atributos, t, { estandarizar: esT, puntos: 101, tMax }), niv = nivelesTDS(est.atributos.length, c.n);
      const yMax = Math.max(0.4, Math.min(1, Math.ceil(Math.max(...est.atributos.map(a => Math.max(...c.prop[a])), niv.ps || 0) * 10 + 0.5) / 10));
      B.push({ t: 'fig', titulo: tx('{0}: {1} ({2} evaluaciones)', v, esT ? tx('tasa de dominancia') : tx('proporción de citación'), c.n),
        svg: svgCurvasInf(c.x, est.atributos.map((a, i) => ({ nombre: a, color: PALETA_INF[i % PALETA_INF.length], valores: suavizar(c.prop[a], 7) })), { estd: esT, yMax,
          lineas: esT && c.n ? [{ y: niv.p0, etiqueta: tx('azar'), color: '#9ca3af' }, { y: niv.ps, etiqueta: tx('significación'), color: '#111827' }] : [] }) });
    });
    const porV = Object.fromEntries(vs.map(v => [v, resumen(regs.filter(r => r.vino === v), est.atributos, t)]));
    B.push({ t: 'tabla', cols: [tx('Atributo'), ...vs], filas: est.atributos.map(a => [a, ...vs.map(v => pct(porV[v].porAtributo[a].fracMedia))]) });
    B.push({ t: 'p', chico: true, x: tx('Porcentaje medio del tiempo en que cada atributo fue {0}.', esT ? tx('dominante (tiempo estandarizado; Pineau et al., 2009)') : tx('marcado (Castura et al., 2016)')) });
  } else if (t === 'concurso') {
    const R = resultadosConcurso(est, priv, resp);
    B.push({ t: 'tabla', cols: [tx('Muestra'), tx('Producto'), tx('Categoría'), tx('Nota'), tx('Medalla')], filas: R.muestras.map(m => [m.codigo, m.vino, m.categoria || '', fx(m.nota, 1), m.medalla || m.motivo || '']) });
    B.push({ t: 'p', chico: true, x: tx('Nota: promedio de los jurados después de descartar las notas que se apartan 7 puntos o más; medallas según la norma OIV, con el límite del 30 % de las muestras.') });
  } else if (t === 'libre') {
    const D = datosLibre(est, priv, resp, {}), G = gpa(D.productos, D.bloques);
    if (!G) B.push({ t: 'p', x: tx('Todavía no hay datos suficientes para el mapa de consenso: hacen falta al menos 2 panelistas que hayan evaluado todos los productos (mínimo 3).') });
    else {
      B.push({ t: 'p', x: tx('Análisis Procrustes Generalizado (GPA) de {0} panelistas, cada uno con sus propios descriptores ({1} en total). El consenso explica el {2} % de la variación; la dimensión 1, el {3} % del consenso y la dimensión 2, el {4} %.', G.panelistas.length, G.vars.length, fx(G.consensoPct, 1), fx(G.pct[0], 1), fx(G.pct[1], 1)) });
      B.push({ t: 'tabla', cols: [tx('Muestra'), 'Dim 1', 'Dim 2', tx('% del residuo')], filas: G.ind.map((p, i) => [p.v, fx(p.x), fx(p.y), fx(G.productos[i].residuoPct, 1)]) });
      [1, 2].forEach(d => {
        const vs = G.vars.filter(v => Math.abs(d === 1 ? v.x : v.y) >= 0.7).sort((a, b) => Math.abs(d === 1 ? b.x : b.y) - Math.abs(d === 1 ? a.x : a.y));
        B.push({ t: 'p', x: vs.length ? tx('Dimensión {0}: {1}.', d, vs.map(v => `${v.a} (${fx(d === 1 ? v.x : v.y)})`).join(', ')) : tx('Dimensión {0}: ningún descriptor con |r| ≥ 0,7.', d) });
      });
      B.push({ t: 'tabla', cols: [tx('Panelista'), tx('Descriptores'), tx('Factor de escala'), tx('% del residuo')], filas: G.panelistas.map(p => [nombres[p.nombre] ? `${p.nombre} (${nombres[p.nombre]})` : p.nombre, String(p.n), fx(p.escala), fx(p.residuoPct, 1)]) });
      B.push({ t: 'p', chico: true, x: tx('Correlación de cada descriptor (medias por producto) con las dimensiones del consenso. Factor de escala > 1: el panelista usó un rango más chico de la escala. Residuo alto: su mapa se parece menos al del resto. Método de Gower (1975) con el escalado de Ten Berge (1977), como FactoMineR::GPA.') });
      if (D.incompletos.length) B.push({ t: 'p', chico: true, x: tx('Con evaluaciones incompletas (todavía no entran): {0}', D.incompletos.join(', ')) });
    }
  } else if (t === 'psp') {
    const D = datosPSP(est, priv, resp), et = p => (p.n ? `${p.l} (${p.n})` : p.l);
    B.push({ t: 'p', x: tx('Polos: {0}.', D.polos.map(et).join(', ')) });
    if (!D.filas.length) B.push({ t: 'p', x: tx('Todavía no hay respuestas.') });
    else if (D.modo === 'triadica') {
      const T = analisisTriadico(D);
      B.push({ t: 'tabla', cols: [tx('Muestra'), 'n', ...T.cols], filas: D.productos.map(p => [p, String(T.n[p]), ...T.cols.map(c => String(T.tabla[p][c]))]) });
      B.push({ t: 'p', x: T.ca ? tx('Análisis de correspondencias: χ² = {0}, {1} gl, {2}. La dimensión 1 explica el {3} % y la 2, el {4} %.', fx(T.ca.chi2, 1), T.ca.gl, pIgual(T.ca.p), fx(T.ca.pct[0], 1), fx(T.ca.pct[1], 1)) : tx('Para el mapa hacen falta al menos 3 muestras con respuestas.') });
      B.push({ t: 'p', chico: true, x: tx('PSP triádico: A+ = cuántos panelistas dijeron que la muestra se parece más al polo A; A− = cuántos, que se parece menos (Teillet, 2014).') });
    } else {
      const E = analisisEscala(D), R = E.R;
      B.push({ t: 'tabla', cols: [tx('Muestra'), ...D.polos.map(et)], filas: [...R.vinos.map(v => [v, ...D.L.map(l => fx(R.medias[v][l], 1))]), [tx('p (ANOVA)'), ...D.L.map(l => fP(R.anova[l].p))]] });
      if (E.afm) B.push({ t: 'p', x: tx('Mapa de consenso por AFM ({0} panelistas): la dimensión 1 explica el {1} % y la 2, el {2} %.', E.afm.grupos.length, fx(E.afm.pct[0], 1), fx(E.afm.pct[1], 1)) });
      B.push({ t: 'p', chico: true, x: tx('Distancia media a cada polo: 0 = igual, 10 = totalmente distinta. ANOVA con muestra y panelista (Teillet, 2014).') });
    }
  } else if (t === 'ideal') {
    const D = datosIdeal(est, priv, resp);
    if (!D.C.length) B.push({ t: 'p', x: tx('Todavía no hay respuestas.') });
    else {
      const R = analisisIdeal(D), orden = [...R.prodsCon].sort((a, b) => (R.agr.medias[b].media ?? 0) - (R.agr.medias[a].media ?? 0));
      B.push({ t: 'h3', x: tx('Aceptabilidad (1 a 9)') });
      B.push({ t: 'tabla', cols: [tx('Muestra'), 'n', tx('Media')], filas: orden.map(p => [p, String(R.agr.medias[p].n), fx(R.agr.medias[p].media)]) });
      B.push({ t: 'p', chico: true, x: tx('ANOVA (muestra + consumidor): F = {0}, {1}.', fx(R.agr.F), pIgual(R.agr.p)) });
      B.push({ t: 'h3', x: tx('Desviación del ideal (percibido − ideal)') });
      const st = p => (p == null ? '' : p <= 0.001 ? '***' : p <= 0.01 ? '**' : p <= 0.05 ? '*' : '');
      B.push({ t: 'tabla', cols: [tx('Atributo'), ...orden], filas: D.A.map(a => [a, ...orden.map(p => { const x = R.dev[p][a]; return x.d == null ? '—' : fx(x.d, 1) + st(x.p); })]) });
      orden.forEach(p => { const f = D.A.filter(a => R.dev[p][a].p != null && R.dev[p][a].p <= 0.05 && R.dev[p][a].d < 0), s = D.A.filter(a => R.dev[p][a].p != null && R.dev[p][a].p <= 0.05 && R.dev[p][a].d > 0);
        if (f.length || s.length) B.push({ t: 'p', x: [p + ':', f.length ? tx('le falta {0}', f.join(', ')) : '', s.length ? tx('le sobra {0}', s.join(', ')) : ''].filter(Boolean).join(' ') + '.' }); });
      B.push({ t: 'p', chico: true, x: tx('Diferencia media entre la intensidad percibida y la ideal de cada consumidor; prueba t pareada (* p ≤ 0,05, ** p ≤ 0,01, *** p ≤ 0,001). Perfil ideal según Worch y Punter (2014).') });
      if (R.cons.length) { const neg = R.cons.filter(c => c.r < 0).length; B.push({ t: 'p', x: tx('Consistencia: en {0} de {1} consumidores el agrado baja cuando el producto se aleja de su ideal.', neg, R.cons.length) }); }
    }
  } else if (t === 'abierta') {
    const D = datosAbiertas(est, priv, resp), c = D.cfg;
    const A = analisisAbiertas(D, { dicc: c.dicc, excluir: c.excluir, minimo: c.minimo, vista: c.modo === 'gusta' ? 'ambas' : 'descripcion' });
    B.push({ t: 'p', x: tx('Se recibieron {0} comentarios ({1} menciones), agrupados en términos; se analizan los citados al menos {2} veces.', D.comentarios.length, D.menciones.length, c.minimo) + (c.modo === 'gusta' ? ' ' + tx('+ = lo que gustó; − = lo que no gustó.') : '') });
    if (A.chi) {
      B.push({ t: 'tabla', cols: [tx('Término'), ...D.productos], filas: A.terminos.map(tm => [tm, ...D.productos.map(p => { const x = A.chi.celdas[tm][p], st = estrellasP(x.p); return `${x.n}${st ? ' (' + x.signo + st + ')' : ''}`; })]) });
      B.push({ t: 'p', x: tx('χ² global = {0}, {1} gl, {2}.', fx(A.chi.chi2, 1), A.chi.gl, pIgual(A.chi.p)) });
      D.productos.forEach(p => { const car = A.terminos.filter(tm => A.chi.celdas[tm][p].signo === '+' && A.chi.celdas[tm][p].p <= 0.05);
        if (car.length) B.push({ t: 'p', x: tx('{0}: se describió más que los demás como {1}.', p, car.join(', ')) }); });
      B.push({ t: 'p', chico: true, x: tx('Entre paréntesis, χ² por celda (Symoneaux et al., 2012): + más citado de lo esperado, − menos; * p ≤ 0,05, ** p ≤ 0,01, *** p ≤ 0,001.') });
    } else B.push({ t: 'p', x: tx('Hacen falta al menos 2 términos que lleguen a ese mínimo.') });
  } else if (t === 'formulario') {
    const fr = resp.filter(r => r.CodigoProducto === 'FORM');
    ((est.formulario && est.formulario.preguntas) || []).filter(q => ['multiple', 'casillas', 'desplegable'].includes(q.tipo)).forEach(q => {
      const vals = fr.map(r => (r.valores || {})[q.id]).filter(v => v != null && v !== '');
      const cuenta = Object.fromEntries(q.opciones.map(o => [o, 0])); let otras = 0;
      vals.forEach(v => (Array.isArray(v) ? v : [v]).forEach(x => { if (x in cuenta) cuenta[x]++; else otras++; }));
      B.push({ t: 'h3', x: q.titulo });
      B.push({ t: 'tabla', cols: [tx('Opción'), tx('Respuestas'), '%'], filas: [...Object.entries(cuenta), ...(otras ? [[tx('Otra'), otras]] : [])].map(([o, k]) => [o, String(k), vals.length ? pct(k / vals.length) : '—']) });
    });
    ((est.formulario && est.formulario.preguntas) || []).filter(q => ['escala', 'numero'].includes(q.tipo)).forEach(q => {
      const vals = fr.map(r => Number((r.valores || {})[q.id])).filter(x => isFinite(x));
      B.push({ t: 'p', x: tx('{0}: media {1} ({2} respuestas).', q.titulo, fx(vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null), vals.length) });
    });
  } else {
    B.push({ t: 'p', x: tx('Los resultados de {0} (mapas y grupos) se ven en el Análisis en vivo de LibreSense y en la app de análisis en R; este informe resume el diseño y la participación.', txSiHay(tec.nombre)) });
  }
  // ---- 4. método y datos
  B.push({ t: 'h2', x: tx('4. Datos') });
  B.push({ t: 'p', chico: true, x: tx('Datos recogidos y analizados con LibreSense (https://anibalacatania.github.io/libresense/). Informe generado el {0}. Los datos completos se descargan desde la pestaña Resultados del estudio.', new Date().toLocaleDateString(loc())) });
  return B;
}

export function BloqueInforme({ b, i }) {
  if (b.t === 'h2') return <h2 className="text-xl font-bold text-gray-900 mt-6 mb-2 border-b pb-1">{b.x}</h2>;
  if (b.t === 'h3') return <h3 className="text-base font-bold text-gray-800 mt-4 mb-1">{b.x}</h3>;
  if (b.t === 'p') return <p className={`${b.chico ? 'text-xs text-gray-500' : 'text-sm text-gray-800'} my-2 whitespace-pre-line`}>{b.x}</p>;
  if (b.t === 'lista') return <ul className="list-disc pl-5 text-sm my-2">{b.items.map((x, k) => <li key={k}>{x}</li>)}</ul>;
  if (b.t === 'tabla') return (
    <div className="overflow-x-auto my-2"><table className="text-xs border border-gray-300 border-collapse">
      {!b.sinEncabezado && <thead><tr className="bg-gray-100">{b.cols.map((c, k) => <th key={k} className="border border-gray-300 px-2 py-1 text-left">{c}</th>)}</tr></thead>}
      <tbody>{b.filas.map((f, r) => <tr key={r}>{f.map((c, k) => <td key={k} className={`border border-gray-300 px-2 py-1 ${b.sinEncabezado && k === 0 ? 'font-semibold bg-gray-50' : ''}`}>{c}</td>)}</tr>)}</tbody>
    </table></div>);
  if (b.t === 'fig') return <figure className="my-3 break-inside-avoid" data-fig={i}><div className="max-w-full overflow-x-auto">{b.svg}</div><figcaption className="text-xs text-gray-500 mt-1">{b.titulo}</figcaption></figure>;
  return null;
}

// SVG del informe → PNG (para el Word)
export function svgAPng(svg) {
  return new Promise((res, rej) => {
    const w = Number(svg.getAttribute('width')) || 600, h = Number(svg.getAttribute('height')) || 300, esc = 2;
    const xml = new XMLSerializer().serializeToString(svg);
    const img = new Image();
    img.onload = () => { const c = document.createElement('canvas'); c.width = w * esc; c.height = h * esc; const x = c.getContext('2d'); x.fillStyle = 'white'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(b => b.arrayBuffer().then(buf => res({ datos: new Uint8Array(buf), w, h })), 'image/png'); };
    img.onerror = rej;
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
  });
}
export async function informeWord(est, bloques, raiz) {
  const D = await import('docx');
  const { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, ImageRun, ShadingType, AlignmentType } = D;
  const hijos = [
    new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun(est.nombre)] }),
    new Paragraph({ children: [new TextRun({ text: `${tx('Informe de LibreSense ·')} ${txSiHay((TECNICAS[est.tecnica] || TECNICAS.descriptiva).nombre)}`, color: '6B7280' })] }),
  ];
  for (const [i, b] of bloques.entries()) {
    if (b.t === 'h2') hijos.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(b.x)] }));
    else if (b.t === 'h3') hijos.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(b.x)] }));
    else if (b.t === 'p') hijos.push(new Paragraph({ children: [new TextRun({ text: b.x, size: b.chico ? 18 : 22, color: b.chico ? '6B7280' : '111827' })] }));
    else if (b.t === 'lista') b.items.forEach(x => hijos.push(new Paragraph({ bullet: { level: 0 }, children: [new TextRun(x)] })));
    else if (b.t === 'tabla') {
      const celda = (x, enc) => new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: String(x ?? ''), bold: enc, size: 18 })] })],
        ...(enc ? { shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F3F4F6' } } : {}) });
      const filas = [...(b.sinEncabezado ? [] : [new TableRow({ tableHeader: true, children: b.cols.map(c => celda(c, true)) })]),
        ...b.filas.map(f => new TableRow({ children: f.map((c, k) => celda(c, b.sinEncabezado && k === 0)) }))];
      hijos.push(new Table({ rows: filas, width: { size: 100, type: WidthType.PERCENTAGE } }));
      hijos.push(new Paragraph(''));
    } else if (b.t === 'fig') {
      const svg = raiz.querySelector(`[data-fig="${i}"] svg`);
      if (svg) {
        const img = await svgAPng(svg), ancho = Math.min(600, img.w);
        hijos.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ type: 'png', data: img.datos, transformation: { width: ancho, height: Math.round(img.h * ancho / img.w) } })] }));
      }
      hijos.push(new Paragraph({ children: [new TextRun({ text: b.titulo, italics: true, size: 18, color: '6B7280' })] }));
    }
  }
  const doc = new Document({ creator: 'LibreSense', title: est.nombre, styles: { default: { document: { run: { font: 'Calibri' } } } }, sections: [{ children: hijos }] });
  const blob = await Packer.toBlob(doc);
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${nombreArchivo(est.nombre)}_informe.docx`; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function InformeEstudio({ eid, rol, volver }) {
  const [x, setX] = useState(null);
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const raiz = useRef(null);
  useEffect(() => { (async () => {
    try {
      const [est, priv, resp] = await Promise.all([datos.leerEstudio(eid), datos.disenoPrivado(eid), datos.respuestasEstudio(eid)]);
      const nombres = { ...(await datos.nombresPanelistas(eid).catch(() => ({}))) };
      (await datos.fichero(rol === 'super').catch(() => [])).forEach(p => { if (p.estudios && p.estudios[eid]) nombres[p.estudios[eid]] = p.nombre; });
      setX({ est: { ...est, id: eid }, bloques: bloquesInforme({ ...est, id: eid }, priv, resp, nombres) });
    } catch (e) { setMsg({ t: 'error', m: textoError(e) }); }
  })(); }, [eid]);
  if (!x) return <div><Mensaje msg={msg}/><p className="text-gray-500">{tx('Armando el informe…')}</p></div>;
  const word = async () => { setOcupado(true); setMsg(null); try { await informeWord(x.est, x.bloques, raiz.current); } catch (e) { setMsg({ t: 'error', m: tx('No se pudo armar el Word: ') + textoError(e) }); } setOcupado(false); };
  return (
    <div data-informe>
      <div className="flex flex-wrap items-center gap-2 mb-4 no-print">
        <button onClick={volver} className="text-sm text-purple-700 hover:underline mr-2">{tx('← Volver al estudio')}</button>
        <button onClick={word} disabled={ocupado} className={btn + ' bg-blue-700 hover:bg-blue-800 text-white'} data-informe-word>{ocupado ? tx('Armando…') : tx('⬇ Descargar Word (.docx)')}</button>
        <button onClick={() => window.print()} className={btn + ' bg-gray-800 hover:bg-gray-900 text-white'} data-informe-pdf>{tx('🖨 Imprimir o guardar PDF')}</button>
        <span className="text-xs text-gray-500">{tx('Para el PDF, elegí “Guardar como PDF” en la ventana de impresión.')}</span>
      </div>
      <Mensaje msg={msg}/>
      <article ref={raiz} className="max-w-3xl mx-auto bg-white">
        <h1 className="text-3xl font-bold text-gray-900">{x.est.nombre}</h1>
        <p className="text-sm text-gray-500 mb-2">{tx('Informe de LibreSense ·')} {txSiHay((TECNICAS[x.est.tecnica] || TECNICAS.descriptiva).nombre)}</p>
        {x.bloques.map((b, i) => <BloqueInforme key={i} b={b} i={i} />)}
      </article>
    </div>);
}

// panel de permisos de un administrador "solo sus estudios": técnicas para crear estudios y análisis en R
export function PermisosAdmin({ a, guardar, cerrar }) {
  const todas = todasLasTecnicas().map(x => x.k);
  const [sel, setSel] = useState(new Set(a.tecnicas || todas));
  const [shiny, setShiny] = useState(a.shiny);
  const cambiar = (k, v) => { const n = new Set(sel); v ? n.add(k) : n.delete(k); setSel(n); };
  const lista = todas.filter(k => sel.has(k));
  return (
    <div className="w-full rounded-lg border border-purple-200 bg-purple-50 p-3 mt-1" data-panel-permisos={a.email}>
      <div className="flex items-center justify-between gap-2 mb-2">
        <b className="text-sm text-gray-800">{tx('Puede crear estudios de:')}</b>
        <span className="text-xs space-x-3">
          <button type="button" onClick={() => setSel(new Set(todas))} className="text-purple-700 hover:underline">{tx('Todas')}</button>
          <button type="button" onClick={() => setSel(new Set())} className="text-purple-700 hover:underline">{tx('Ninguna')}</button>
        </span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1 mb-3">
        {todasLasTecnicas().map(x => (
          <label key={x.k} className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={sel.has(x.k)} onChange={e => cambiar(x.k, e.target.checked)} className="w-4 h-4" data-permiso-tecnica={x.k} />
            {txSiHay(TECNICAS[x.k].corto)}
          </label>))}
      </div>
      <label className="flex items-center gap-2 text-sm mb-3">
        <input type="checkbox" checked={shiny} onChange={e => setShiny(e.target.checked)} className="w-4 h-4" data-permiso-shiny />
        <span><b>{tx('Análisis completo en R (Shiny)')}</b> {tx('desde sus estudios')}</span>
      </label>
      <div className="flex gap-2">
        <button onClick={() => guardar({ tecnicas: lista.length === todas.length ? null : lista, shiny })} className={btn + ' bg-purple-600 hover:bg-purple-700 text-white'}>{tx('Guardar')}</button>
        <button onClick={cerrar} className="text-sm text-gray-500 hover:underline">{tx('Cancelar')}</button>
      </div>
    </div>);
}

export function Administradores({ yo }) {
  const [lista, setLista] = useState(null);
  const [nuevo, setNuevo] = useState('');
  const [rolNuevo, setRolNuevo] = useState('admin');
  const [msg, setMsg] = useState(null);
  const [abierto, setAbierto] = useState(null);   // administrador con el panel de permisos abierto
  const resumenPermisos = a => [
    a.tecnicas ? tx('Técnicas: {0}', a.tecnicas.length ? a.tecnicas.map(k => txSiHay((TECNICAS[k] || {}).corto || k)).join(', ') : tx('ninguna')) : tx('Todas las técnicas'),
    a.shiny ? tx('con análisis en R') : tx('sin análisis en R')].join(' · ');
  const cargar = () => datos.listarAdmins().then(setLista).catch(e => setMsg({ t: 'error', m: textoError(e) }));
  useEffect(() => { cargar(); }, []);
  const valido = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(nuevo.trim());
  const hacer = async (fn) => { setMsg(null); try { await fn(); cargar(); } catch (x) { setMsg({ t: 'error', m: textoError(x) }); } };
  const ROLES = { admin: tx('Administrador (solo sus estudios)'), super: tx('Administrador total') };
  return (
    <div className="max-w-2xl">
      <h2 className="text-xl font-bold text-gray-800 mb-1">{tx('Administradores')}</h2>
      <p className="text-sm text-gray-600 mb-1">{tx('Cuentas de Google que pueden entrar a la administración.')}</p>
      <ul className="text-sm text-gray-600 mb-4 list-disc ml-5">
        <li><b>{tx('Administrador:')}</b> {tx('crea estudios y solo ve y maneja los suyos (resultados, análisis, configuración). No ve los de los demás ni esta lista.')}</li>
        <li><b>{tx('Administrador total:')}</b> {tx('ve y maneja todos los estudios y agrega o quita administradores.')}</li>
      </ul>
      <p className="text-sm text-gray-600 mb-4">{tx('Con “Permisos” elegís, para cada administrador, con qué técnicas puede crear estudios nuevos y si puede abrir el análisis completo en R. Sus estudios ya creados no cambian.')}</p>
      <Mensaje msg={msg}/>
      {!lista ? <p className="text-gray-500">{tx('Cargando…')}</p> : (
        <ul className="divide-y border rounded-lg mb-4">{lista.map(a => (
          <li key={a.email} className="flex flex-wrap items-center justify-between gap-2 p-3">
            <span>{a.email}{a.email === yo && <span className="text-xs text-gray-400 ml-2">{tx('(vos)')}</span>}</span>
            {a.email === yo
              ? <span className="text-xs font-bold px-2 py-1 rounded-full bg-purple-100 text-purple-700">{ROLES[a.rol]}</span>
              : <span className="flex items-center gap-3">
                  <select value={a.rol} onChange={e => hacer(() => datos.cambiarRolAdmin(a.email, e.target.value))} className="border rounded px-2 py-1 text-sm">
                    {Object.entries(ROLES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
                  </select>
                  {a.rol === 'admin' && <button onClick={() => setAbierto(abierto === a.email ? null : a.email)} aria-expanded={abierto === a.email}
                    className="text-sm text-purple-700 hover:underline" data-permisos-de={a.email}>{tx('Permisos')}</button>}
                  <button onClick={() => hacer(() => datos.quitarAdmin(a.email))} className="text-sm text-red-600 hover:underline">{tx('Quitar')}</button>
                </span>}
            {a.email !== yo && a.rol === 'admin' && <p className="w-full text-xs text-gray-500 -mt-1">{resumenPermisos(a)}</p>}
            {abierto === a.email && a.rol === 'admin' && <PermisosAdmin a={a} cerrar={() => setAbierto(null)}
              guardar={p => hacer(async () => { await datos.cambiarPermisosAdmin(a.email, p); setAbierto(null); })} />}
          </li>))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <input className={inp + ' mt-0 flex-1 min-w-[14rem]'} value={nuevo} onChange={e => setNuevo(e.target.value)} placeholder="correo@gmail.com" />
        <select value={rolNuevo} onChange={e => setRolNuevo(e.target.value)} className="border-2 border-gray-200 rounded-lg px-2 text-sm">
          {Object.entries(ROLES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
        </select>
        <button disabled={!valido} onClick={() => hacer(async () => { await datos.agregarAdmin(nuevo, rolNuevo); setNuevo(''); setRolNuevo('admin'); })}
          className={btn + ' bg-purple-600 hover:bg-purple-700 text-white whitespace-nowrap'}>{tx('Agregar')}</button>
      </div>
    </div>
  );
}
