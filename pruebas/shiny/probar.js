// Prueba de punta a punta de la app de R integrada (shiny/app.R), sin Firebase real:
//  - un Firestore simulado (API REST) con un estudio de cada técnica y respuestas generadas;
//  - una página que hace de LibreSense: abre la app de R y le pasa la "sesión" por postMessage, como la administración;
//  - Chromium recorre las pestañas de cada técnica, busca errores de R y baja el informe en HTML.
// Requiere R con los paquetes de las apps (ver shiny/LEEME.md) y Playwright.
// Uso, desde la carpeta del repositorio:  node pruebas/shiny/probar.js [cata rata ...]   (APP=shiny/cata para probar una app suelta;
//   SOLO_SIMULADO=1 deja corriendo solo el Firestore simulado, para probar a mano desde R)
const http = require('http');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');
const { chromium } = require('playwright');

const RAIZ = path.join(__dirname, '..', '..');
const P_MOCK = 8790, P_SHINY = 8791, PROYECTO = 'demo-libresense';
// tokens con la forma de un token de Firebase (la app de R lee el correo para ver el permiso de análisis en R)
const jwt = email => 'x.' + Buffer.from(JSON.stringify({ email })).toString('base64url') + '.firma';
const TOKEN = jwt('prueba@libresense.test'), TOKEN_SIN_R = jwt('sin-r@libresense.test');
const SALIDA = path.join(RAIZ, 'pruebas', 'salida'); fs.mkdirSync(SALIDA, { recursive: true });

// ---------- datos simulados ----------
let sem = 7; const rnd = () => { sem = (sem * 16807) % 2147483647; return sem / 2147483647; };
const PROD = ['Malbec Uco', 'Malbec Luján', 'Malbec Este', 'Bonarda', 'Cabernet'];
const PAN = ['V1', 'V2', 'V3', 'V4', 'V5', 'V6', 'V7', 'V8'];
function diseno(cod) {   // una sesión, cada panelista prueba todos los productos en orden rotado
  const filas = [];
  PAN.forEach((v, i) => PROD.forEach((_, j) => { const k = (i + j) % PROD.length; filas.push(['S1', v, j + 1, cod(k), PROD[k], 1].join('|')); }));
  return filas;
}
const docs = {
  // administradores: uno con análisis en R (sin el campo: permitido) y otro al que se le quitó
  'admins/prueba@libresense.test': { email: 'prueba@libresense.test', rol: 'admin' },
  'admins/sin-r@libresense.test': { email: 'sin-r@libresense.test', rol: 'admin', shiny: false },
};
function estudio(id, est, filas, valores) {
  docs[`estudios/${id}`] = { nombre: est.nombre, tecnica: est.tecnica, activo: true, atributos: est.atributos || [], escala: est.escala || 3,
    estructura: est.estructura || null, napping: est.napping || null, sorting: est.sorting || null, cata: est.cata || null,
    sesiones: [{ Sesion: 'S1', NMuestras: PROD.length }], panelistas: PAN, dueno: 'prueba@ejemplo.org' };
  docs[`estudios/${id}/privado/diseno`] = { filas };
  filas.map(l => l.split('|')).forEach(([S, V, O, C, nombre]) => {
    const r = valores(V, PROD.indexOf(nombre), C);
    docs[`estudios/${id}/respuestas/${V}_${S}_${O}`] = { Sesion: S, Valuador: V, Orden: Number(O), CodigoProducto: C, ts: '2026-12-23T12:00:00Z', ...r };
  });
}
const codigo = k => String(300 + k * 117);
// RATA: 0 = no marcado; intensidad 1–3
const perfilRata = [[3, 1, 2, 0, 1], [2, 2, 1, 1, 0], [1, 3, 2, 2, 1], [0, 1, 3, 3, 2], [1, 0, 1, 2, 3]];
estudio('rata1', { nombre: 'Malbec RATA (prueba)', tecnica: 'rata', escala: 3, atributos: ['Frutal', 'Floral', 'Tostado', 'Dulce', 'Ácido'],
  estructura: [{ t: 'g1', n: 'Aroma' }, { t: 'a', n: 'Frutal', k: 'Frutal' }, { t: 'a', n: 'Floral', k: 'Floral' }, { t: 'a', n: 'Tostado', k: 'Tostado' },
    { t: 'g1', n: 'Boca' }, { t: 'a', n: 'Dulce', k: 'Dulce' }, { t: 'a', n: 'Ácido', k: 'Ácido' }] },
  diseno(codigo), (V, k) => ({ valores: Object.fromEntries(['Frutal', 'Floral', 'Tostado', 'Dulce', 'Ácido'].map((a, i) =>
    [a, Math.max(0, Math.min(3, Math.round(perfilRata[k][i] + (rnd() - 0.5) * 1.6)))])) }));
// CATA con aceptabilidad e ideal
const terminos = ['Frutado', 'Amaderado', 'Astringente', 'Dulce', 'Ácido', 'Equilibrado'];
const pCata = [[.8, .2, .3, .5, .3, .7], [.5, .6, .5, .3, .4, .5], [.3, .7, .8, .2, .5, .3], [.7, .1, .2, .7, .2, .6], [.4, .5, .6, .3, .6, .4]];
estudio('cata1', { nombre: 'Vinos CATA (prueba)', tecnica: 'cata', atributos: terminos, cata: { gusto: true, ideal: true } },
  diseno(codigo), (V, k) => ({ valores: { Aceptabilidad: Math.max(1, Math.min(9, Math.round(7 - k * 0.8 + (rnd() - 0.5) * 3))),
    ...Object.fromEntries(terminos.map((t, i) => [t, rnd() < pCata[k][i] ? 1 : 0])) } }));
PAN.forEach(V => { docs[`estudios/cata1/respuestas/${V}_S1_99`] = { Sesion: 'S1', Valuador: V, Orden: 99, CodigoProducto: 'IDEAL', ts: '2026-12-23T12:00:00Z',
  valores: Object.fromEntries(terminos.map(t => [t, ['Frutado', 'Equilibrado', 'Dulce'].includes(t) ? 1 : 0])) }; });
// Napping: X e Y en la hoja (0–60 × 0–40) y palabras
const centro = [[10, 10], [14, 12], [45, 30], [30, 8], [50, 34]];
const palabras = ['fresco frutado', 'frutado', 'maduro madera', 'liviano', 'madera taninos'];
estudio('nap1', { nombre: 'Vinos Napping (prueba)', tecnica: 'napping', napping: { hoja: 'rect', tareas: ['Global'], palabras: 'opcional' } },
  diseno(k => 'ABCDE'[k]), (V, k) => ({ valores: { Global_X: +(centro[k][0] + (rnd() - 0.5) * 12).toFixed(1), Global_Y: +(centro[k][1] + (rnd() - 0.5) * 10).toFixed(1) },
    def: { Global: palabras[k] } }));
// Sorting: grupos (1–3) y palabras de cada grupo
const grupoBase = [1, 1, 2, 3, 2];
estudio('sor1', { nombre: 'Vinos Sorting (prueba)', tecnica: 'sorting', sorting: { palabras: 'opcional' } },
  diseno(k => 'ABCDE'[k]), (V, k) => { const g = rnd() < 0.15 ? 1 + Math.floor(rnd() * 3) : grupoBase[k];
    return { valores: { Grupo: g }, def: { Palabras: ['', 'frescos; frutados', 'maduros', 'livianos'][g] } }; });
// Perfil flash: cada panelista con sus propios atributos; rangos 1–5 de cada producto
const vocab = { V1: ['Frutado', 'Madera', 'Cuerpo'], V2: ['Fruta roja', 'Vainilla', 'Taninos'], V3: ['Fresco', 'Tostado', 'Persistencia'],
  V4: ['Ciruela', 'Roble', 'Acidez'], V5: ['Frutal', 'Especiado', 'Volumen'], V6: ['Guinda', 'Humo', 'Astringencia'], V7: ['Cereza', 'Café', 'Estructura'], V8: ['Frambuesa', 'Cacao', 'Final'] };
const rangos = {};   // por panelista y atributo: orden de los productos, siguiendo un eje común con ruido
PAN.forEach(V => vocab[V].forEach((a, i) => { const base = i === 0 ? [5, 4, 1, 3, 2] : i === 1 ? [1, 2, 5, 3, 4] : [2, 3, 5, 1, 4];
  const ruido = base.map(b => b + (rnd() - 0.5) * 1.5); const ord = [...ruido.keys()].sort((x, y) => ruido[x] - ruido[y]);
  rangos[V + a] = Object.fromEntries(ord.map((k, r) => [k, r + 1])); }));
estudio('flash1', { nombre: 'Vinos Perfil flash (prueba)', tecnica: 'flash' },
  diseno(k => 'ABCDE'[k]), (V, k) => ({ valores: Object.fromEntries(vocab[V].map(a => [a, rangos[V + a][k]])),
    def: Object.fromEntries(vocab[V].map(a => [a, a.toLowerCase() + ' (def.)'])) }));

// TDS y TCATA: cada evaluación es { dur, t: [toques], a: [atributos], on: [marca/desmarca] } (src/temporal.js)
const atrT = ['Frutado', 'Dulce', 'Ácido', 'Madera', 'Astringente', 'Persistente'];
const secuencia = [[0, 1, 4, 5], [1, 0, 2, 5], [3, 4, 2, 4], [0, 2, 2, 1], [1, 2, 3, 5]];   // por producto: atributos en orden
const tds = (V, k) => { const dur = +(40 + rnd() * 20).toFixed(2); let t = 1 + rnd() * 3; const ts = [], as = [];
  secuencia[k].forEach(i => { if (t < dur) { ts.push(+t.toFixed(2)); as.push(atrT[rnd() < 0.15 ? Math.floor(rnd() * 6) : i]); t += 6 + rnd() * 8; } });
  return { valores: { dur, t: ts, a: as } }; };
const tcata = (V, k) => { const dur = 60; const ev = [];
  secuencia[k].forEach((i, j) => { const ini = 1 + j * 9 + rnd() * 4, fin = Math.min(dur, ini + 8 + rnd() * 15);
    ev.push([ini, atrT[i], true]); if (fin < dur) ev.push([fin, atrT[i], false]); });
  if (rnd() < 0.5) ev.push([10 + rnd() * 20, atrT[Math.floor(rnd() * 6)], true]);
  ev.sort((x, y) => x[0] - y[0]);
  return { valores: { dur, t: ev.map(e => +e[0].toFixed(2)), a: ev.map(e => e[1]), on: ev.map(e => e[2]) } }; };
estudio('tds1', { nombre: 'Vinos TDS (prueba)', tecnica: 'tds', atributos: atrT }, diseno(codigo), (V, k) => tds(V, k));
estudio('tcata1', { nombre: 'Vinos TCATA (prueba)', tecnica: 'tcata', atributos: atrT }, diseno(codigo), (V, k) => tcata(V, k));
docs['estudios/tds1'].temporal = { duracion: 60, fin: 'libre' }; docs['estudios/tcata1'].temporal = { duracion: 60, fin: 'fijo' };

// Casos límite: estudios recién empezados, con un solo panelista (la app tiene que avisar, no mostrar errores de R)
const uno = docs => Object.fromEntries(Object.entries(docs).filter(([k]) => !/\/respuestas\/V[2-8]_/.test(k)));
for (const [de, a] of [['rata1', 'rata1p'], ['cata1', 'cata1p'], ['sor1', 'sor1p'], ['nap1', 'nap1p'], ['flash1', 'flash1p'], ['tds1', 'tds1p'], ['tcata1', 'tcata1p']])
  Object.entries(uno(docs)).filter(([k]) => k === `estudios/${de}` || k.startsWith(`estudios/${de}/`)).forEach(([k, v]) => {
    docs[k.replace(`estudios/${de}`, `estudios/${a}`)] = k === `estudios/${de}` ? { ...v, nombre: v.nombre.replace('(prueba)', '(un panelista)') } : v; });

// Detector de castellano para la prueba en inglés: palabras típicas, sin contar los datos (productos, atributos, estudios, palabras)
const DATOS = new Set(Object.entries(docs).flatMap(([k, d]) => [d.nombre, ...(d.atributos || []), ...(k.includes('/respuestas/') ? [JSON.stringify(d.valores), JSON.stringify(d.def || {})] : []), ...(d.filas || []).map(x => x.split('|')[4])])
  .filter(Boolean).flatMap(x => String(x).match(/[\p{L}]+/gu) || []).map(x => x.toLowerCase()));
const CASTELLANO = /\b(de|del|los|las|el|la|que|con|para|por|una|según|cada|sin|más|menos|todavía|también|está|son|hay|entre|desde|hasta|todos|todas|juntos|sesión|sesiones|aceptabilidad|elegí|evaluaci\w+|productos?|panelistas?|términos?|atributos?|consumidores?|estudio|datos|análisis|gráfico|muestras?|tiempo|elegí|abrí|subí)\b/giu;
function castellano(texto) {
  const out = [];
  for (const m of texto.matchAll(CASTELLANO)) { if (DATOS.has(m[0].toLowerCase())) continue;
    out.push(texto.slice(Math.max(0, m.index - 40), m.index + 40).replace(/\s+/g, ' ')); }
  return [...new Set(out)];
}

const CASOS = { perfilflash: ['flash1'], napping: ['nap1'], cata: ['cata1'], sorting: ['sor1'], rata: ['rata1'], temporal: ['tds1', 'tcata1'] };
const UN_PANELISTA = { perfilflash: ['flash1p'], napping: ['nap1p'], cata: ['cata1p'], sorting: ['sor1p'], rata: ['rata1p'], temporal: ['tds1p', 'tcata1p'] };

// ---------- Firestore simulado (formato de la API REST) + página "LibreSense" ----------
const tipado = v => v === null || v === undefined ? { nullValue: null }
  : typeof v === 'boolean' ? { booleanValue: v }
  : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
  : typeof v === 'string' ? { stringValue: v }
  : Array.isArray(v) ? { arrayValue: { values: v.map(tipado) } }
  : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, tipado(x)])) } };
const doc = (ruta, d) => ({ name: `projects/${PROYECTO}/databases/(default)/documents/${ruta}`, fields: tipado(d).mapValue.fields });
const pedidos = [];
const servidor = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/abridor.html') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    return res.end(`<!doctype html><meta charset="utf-8"><body>LibreSense (simulada)<script>
      const q = new URLSearchParams(location.search), url = q.get('url'), eid = q.get('eid');
      const w = window.open(url + (url.includes('?') ? '&' : '?') + 'e=' + encodeURIComponent(eid), 'pf_shiny');
      addEventListener('message', ev => { if (ev.data && ev.data.tipo === 'pf-shiny-listo')
        ev.source.postMessage({ tipo: 'pf-token', token: q.get('tok') || '${TOKEN}', proyecto: '${PROYECTO}', eid }, new URL(url).origin); });
    </script>`);
  }
  const pref = `/v1/projects/${PROYECTO}/databases/(default)/documents/`;
  if (!u.pathname.startsWith(pref)) { res.writeHead(404); return res.end(); }
  if (![TOKEN, TOKEN_SIN_R].map(t => 'Bearer ' + t).includes(req.headers.authorization)) { res.writeHead(403); return res.end('{}'); }
  const ruta = decodeURIComponent(u.pathname.slice(pref.length)); pedidos.push(ruta);
  res.writeHead(200, { 'content-type': 'application/json' });
  if (docs[ruta]) return res.end(JSON.stringify(doc(ruta, docs[ruta])));
  const hijos = Object.keys(docs).filter(k => k.startsWith(ruta + '/') && !k.slice(ruta.length + 1).includes('/'));
  if (!hijos.length) { res.writeHead(404); return res.end('{}'); }
  // paginado de a pageSize, como Firestore
  const n = Number(u.searchParams.get('pageSize') || 300), desde = Number(u.searchParams.get('pageToken') || 0);
  const pag = hijos.slice(desde, desde + n), resto = desde + n < hijos.length;
  res.end(JSON.stringify({ documents: pag.map(k => doc(k, docs[k])), ...(resto ? { nextPageToken: String(desde + n) } : {}) }));
});

// ---------- prueba ----------
(async () => {
  const pedidas = process.argv.slice(2);
  const tecnicas = pedidas.length ? pedidas : Object.keys(CASOS);
  const APP = process.env.APP || 'shiny';   // shiny = app integrada; shiny/cata = app suelta
  const IDIOMA = process.env.IDIOMA === 'en' ? 'en' : 'es';   // IDIOMA=en: todo en inglés
  const L = IDIOMA === 'en' ? 'lang=en' : '';
  await new Promise(r => servidor.listen(P_MOCK, r));
  if (process.env.SOLO_SIMULADO) { console.log(`Firestore simulado en http://localhost:${P_MOCK}/v1 (proyecto ${PROYECTO}, token ${TOKEN}); estudios: ${Object.values(CASOS).flat().join(', ')}`); return; }
  const r = spawn('Rscript', ['-e', `shiny::runApp(${JSON.stringify(path.join(RAIZ, APP))}, port = ${P_SHINY}, launch.browser = FALSE)`],
    { env: { ...process.env, LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8', PF_FIRESTORE_BASE: `http://localhost:${P_MOCK}/v1`, PF_ORIGENES_EXTRA: `http://localhost:${P_MOCK}` } });
  let logR = ''; r.stdout.on('data', d => logR += d); r.stderr.on('data', d => logR += d);
  const fin = (codigo) => { try { r.kill(); } catch {} servidor.close(); fs.writeFileSync(path.join(SALIDA, 'shiny_R.log'), logR); process.exit(codigo); };
  for (let i = 0; i < 120 && !/Listening on/.test(logR); i++) await new Promise(s => setTimeout(s, 500));
  if (!/Listening on/.test(logR)) { console.log(logR); return fin(1); }

  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'es-AR', viewport: { width: 1300, height: 900 }, acceptDownloads: true });
  ctx.setDefaultTimeout(90000);
  const fallas = [];
  // portada de la app integrada
  if (APP === 'shiny' && !pedidas.length) {
    const p = await ctx.newPage(); await p.goto(`http://localhost:${P_SHINY}/${L ? '?' + L : ''}`);
    const n = await p.locator(`a.btn:has-text("${IDIOMA === 'en' ? 'Open' : 'Abrir'}")`).count(); console.log(`portada: ${n} técnicas`); if (n !== Object.keys(CASOS).length) fallas.push('portada');
    await p.close();
  }
  const casos = [...tecnicas.flatMap(t => CASOS[t].map(e => [t, e, true])), ...tecnicas.flatMap(t => UN_PANELISTA[t].map(e => [t, e, false]))];
  for (const [t, eid, conInforme] of casos) {
    const nombre = docs[`estudios/${eid}`].nombre, etiqueta = (CASOS[t].length > 1 ? docs[`estudios/${eid}`].tecnica : t) + (conInforme ? '' : ' (1 pan.)');
    const url = APP === 'shiny' ? `http://localhost:${P_SHINY}/?t=${t}${L ? '&' + L : ''}` : `http://localhost:${P_SHINY}/${L ? '?' + L : ''}`;
    const err = []; const abridor = await ctx.newPage();
    const [app] = await Promise.all([ctx.waitForEvent('page'), abridor.goto(`http://localhost:${P_MOCK}/abridor.html?url=${encodeURIComponent(url)}&eid=${eid}`)]);
    app.on('pageerror', e => err.push('JS: ' + e.message));
    try {
      await app.waitForSelector(`text=${nombre}`, { timeout: 90000 });
      await app.waitForTimeout(3000);
      const pestanas = await app.locator('.navbar .nav-link').allTextContents();
      for (let i = 0; i < pestanas.length; i++) {
        await app.locator('.navbar .nav-link').nth(i).click(); await app.waitForTimeout(2500);
        await app.waitForFunction(() => !document.querySelector('html.shiny-busy'), null, { timeout: 120000 }).catch(() => {});
        const e = await app.$$eval('.shiny-output-error:not(.shiny-output-error-validation)', xs => xs.map(x => x.textContent.trim()).filter(Boolean));
        e.forEach(x => err.push(`[${pestanas[i].trim()}] ${x.slice(0, 160)}`));
        // (el código R equivalente queda en castellano: es código, como en LibreSense)
        if (IDIOMA === 'en') castellano(await app.evaluate(() => [document.querySelector('.navbar'), document.querySelector('.sidebar, aside'), document.querySelector('.tab-pane.active')]
          .filter(Boolean).map(x => { const c = x.cloneNode(true); c.querySelectorAll('pre').forEach(p => p.remove()); return c.innerText; }).join('\n'))).forEach(x => err.push(`[${pestanas[i].trim()}] castellano: …${x}…`));
        await app.screenshot({ path: path.join(SALIDA, `shiny_${eid}${IDIOMA === 'en' ? '_en' : ''}_${i}.png`), fullPage: true });
      }
      // informe, en Word y en HTML (pestaña de descargas)
      const informe = [];
      if (conInforme) {
      for (let i = 0; i < pestanas.length && !(await app.locator('#d_informe').isVisible()); i++) { await app.locator('.navbar .nav-link').nth(i).click(); await app.waitForTimeout(600); }
      for (const [fmt, ext] of [['word', 'docx'], ['html', 'html']]) {
        await app.check(`input[name=formato][value=${fmt}]`);
        const [dl] = await Promise.all([app.waitForEvent('download', { timeout: 240000 }), app.click('#d_informe')]);
        const f = path.join(SALIDA, `shiny_${eid}${IDIOMA === 'en' ? '_en' : ''}_informe.${ext}`); await dl.saveAs(f); const kb = fs.statSync(f).size / 1024;
        if (IDIOMA === 'en' && ext === 'html') castellano(fs.readFileSync(f, 'utf8').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>|data:[^"')\s]+/g, ' ')).slice(0, 15).forEach(x => err.push(`[informe] castellano: …${x}…`));
        informe.push(`${ext} ${kb.toFixed(0)} KB`); if (kb < 15) err.push(`informe ${ext} demasiado chico (¿falló el render?)`);
      }
      }
      console.log(`${err.length ? '✘' : '✔'} ${etiqueta.padEnd(20)} ${pestanas.length} pestañas${conInforme ? ' · informe ' + informe.join(', ') : ''}`);
    } catch (e) { err.push(e.message.split('\n')[0]); console.log(`✘ ${etiqueta}`); }
    err.forEach(x => console.log('    ' + x)); if (err.length) fallas.push(etiqueta);
    await app.close(); await abridor.close();
  }
  // un administrador sin permiso de análisis en R (shiny: false) ve el aviso y no los datos
  if (!pedidas.length || pedidas.includes('cata')) {
    const url = APP === 'shiny' ? `http://localhost:${P_SHINY}/?t=cata${L ? '&' + L : ''}` : `http://localhost:${P_SHINY}/${L ? '?' + L : ''}`;
    const abridor = await ctx.newPage();
    const [app] = await Promise.all([ctx.waitForEvent('page'), abridor.goto(`http://localhost:${P_MOCK}/abridor.html?url=${encodeURIComponent(url)}&eid=cata1&tok=${encodeURIComponent(TOKEN_SIN_R)}`)]);
    const aviso = IDIOMA === 'en' ? 'does not have permission for the R analysis' : 'no tiene permiso para el análisis en R';
    const ok = await app.waitForSelector(`text=${aviso}`, { timeout: 60000 }).then(() => true, () => false);
    const vioDatos = await app.locator(`text=${docs['estudios/cata1'].nombre}`).count();
    console.log(`${ok && !vioDatos ? '✔' : '✘'} sin permiso de análisis en R`); if (!ok || vioDatos) fallas.push('permiso de R');
    await app.close(); await abridor.close();
  }
  const leidos = new Set(pedidos.map(x => x.split('/')[1]));
  console.log(`estudios leídos del Firestore simulado: ${[...leidos].join(', ')}`);
  await b.close();
  console.log(fallas.length ? `Fallaron: ${fallas.join(', ')} (registro de R en pruebas/salida/shiny_R.log)` : 'Todo bien.');
  fin(fallas.length ? 1 : 0);
})();
