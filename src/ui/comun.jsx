// Piezas comunes de la interfaz: almacenamiento local, íconos, tarjetas, campos, mensajes, formatos y descargas.
import React, { useState, useEffect } from 'react';
import * as datos from 'datos';
import { ordenNatural } from '../diseno.js';
import { GUSTO } from '../cata.js';
import { tx, getIdioma } from '../i18n.js';

export const decSep = () => (getIdioma() === 'en' ? '.' : ',');

// ---- almacenamiento local seguro (copias para mostrar la app al instante)
// manual de uso (PDF), publicado junto con la app
// manual en PDF en el idioma de la interfaz
export const manualUrl = () => (getIdioma() === 'en' ? 'manual/LibreSense-manual-en.pdf' : 'manual/LibreSense-manual.pdf');

export const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
export const urlBase = () => location.origin + location.pathname;

// =====================================================================
// UI común
// =====================================================================
export const Icon = ({ path, className = 'w-full h-full' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={path} />
  </svg>
);
export const Wine = () => <Icon path="M8 2h8l-1 7a3 3 0 01-6 0L8 2zm4 10v8m-4 0h8" />;
export const Check = () => <Icon path="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />;
export const Lock = () => <Icon path="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />;

export const Tarjeta = ({ children, ancho = 'max-w-md' }) => (
  <div className="min-h-[calc(100vh-2.5rem)] flex items-center justify-center p-4">
    <div className={`bg-white rounded-2xl shadow-2xl p-6 sm:p-8 ${ancho} w-full`}>{children}</div>
  </div>
);
export const Cargando = ({ texto = tx('Cargando…') }) => (
  <Tarjeta><div className="text-center">
    <div className="w-14 h-14 mx-auto text-purple-600 mb-4 animate-pulse"><Wine/></div>
    <h2 className="text-xl font-bold text-gray-800">{texto}</h2>
  </div></Tarjeta>
);

export function usePendientes() {
  const [n, setN] = useState(0);
  useEffect(() => datos.suscribirPendientes(setN), []);
  return n;
}
export const EstadoNube = ({ pendientes, oscuro }) => (
  pendientes === 0
    ? <p className={`text-sm font-semibold ${oscuro ? 'text-emerald-300' : 'text-emerald-600'}`}>{tx('☁️ Todo guardado en la nube')}</p>
    : <p className={`text-sm font-semibold ${oscuro ? 'text-amber-300' : 'text-amber-600'}`}>⏳ {tx('{0} respuesta(s) subiéndose… (se guardan en el dispositivo y se suben solas)', pendientes)}</p>
);

// =====================================================================
// APP DEL ADMINISTRADOR  (index.html#admin)
// =====================================================================
// bloque con título del armado de un estudio
export const Bloque = ({ titulo, children }) => (
  <section className="rounded-xl border border-gray-200 p-4">
    <h3 className="font-bold text-gray-800 mb-3">{titulo}</h3>
    {children}
  </section>
);
export const Campo = ({ label, children, ayuda }) => (
  <label className="block"><span className="text-sm font-semibold text-gray-700">{label}</span>{children}
    {ayuda && <span className="block text-xs text-gray-500 mt-1">{ayuda}</span>}</label>
);
export const inp = 'mt-1 w-full border-2 border-gray-200 rounded-lg px-3 py-2 focus:border-purple-500 outline-none';
export const btn = 'px-4 py-2 rounded-lg font-semibold disabled:opacity-50';
export const Mensaje = ({ msg }) => msg ? <p className={`p-3 rounded-lg ${msg.t === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{msg.m}</p> : null;
export const textoError = e => (e && e.code === 'permission-denied') ? tx('No tenés permiso para esta acción.') : ((e && e.message) || tx('Error inesperado'));

// arma las filas de resultados con el vino y la repetición (que el panelista nunca ve)
export function filasResultados(est, priv, respuestas, nombres = {}) {
  const info = {}; priv.filas.forEach(d => { info[`${d.Valuador}_${d.Sesion}_${d.Orden}`] = d; });
  return respuestas.map(r => {
    const d = info[`${r.Valuador}_${r.Sesion}_${r.Orden}`] || {};
    const ideal = r.CodigoProducto === 'IDEAL';
    const o = { Estudio: est.nombre, Sesion: r.Sesion, Valuador: r.Valuador, Nombre: nombres[r.Valuador] || '', Orden: r.Orden,
      NombreProducto: ideal ? 'IDEAL' : d.NombreProducto || '', Rep: d.Rep || '', CodigoProducto: r.CodigoProducto, timestamp: r.ts || '' };
    if (est.tecnica === 'cata' || est.tecnica === 'jar') o[GUSTO] = ideal || !r.valores || r.valores[GUSTO] == null ? '' : r.valores[GUSTO];
    est.atributos.forEach(a => { o[a] = r.valores ? r.valores[a] : ''; });
    if (est.tecnica === 'concurso') {
      const v = r.valores || {}, elim = Number(v._elim) === 1;
      if (elim) est.atributos.forEach(a => { if (!(o[a] >= 0)) o[a] = ''; });
      o.Categoria = ((est.concurso && est.concurso.categorias) || {})[r.CodigoProducto] || '';
      o.Total = elim ? 0 : est.atributos.reduce((t, a) => t + (Number(v[a]) >= 0 ? Number(v[a]) : 0), 0);
      o.Eliminado = elim ? 1 : 0; o.Observaciones = v._obs || '';
    }
    return o;
  }).sort((a, b) => ordenNatural(a.Sesion, b.Sesion) || ordenNatural(a.Valuador, b.Valuador) || a.Orden - b.Orden);
}
export function aCSV(filas, cols, sep, coma) {
  const esc = v => {
    let t = (typeof v === 'number' && coma) ? String(v).replace('.', ',') : String(v ?? '');
    return /["\n\r]/.test(t) || t.includes(sep) ? '"' + t.replace(/"/g, '""') + '"' : t;
  };
  return '﻿' + [cols.map(esc).join(sep)].concat(filas.map(f => cols.map(c => esc(f[c])).join(sep))).join('\r\n');
}
export function descargar(nombre, texto) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }));
  a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---- Análisis en vivo: medias, frecuencias (RATA), ANOVA orientativa y PCA
export const estrellas = p => p == null ? '' : p < 0.001 ? '***' : p < 0.01 ? '**' : p < 0.05 ? '*' : p < 0.1 ? '·' : 'ns';
export const fmtP = p => p == null ? '—' : p < 0.001 ? `<0${decSep()}001` : p.toFixed(3).replace('.', decSep());
export const fmt = (x, d = 2) => Number(x).toFixed(d).replace('.', decSep());
