// Historial de desempeño entre estudios: ficha de una persona (evolución, tabla con la mediana del panel y el puesto)
// y la vista "Desempeño del panel" del fichero (una fila por persona, ordenable).
const { chromium } = require('playwright');
const { DIR, afirmar } = require('./comun');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'es-AR', viewport: { width: 1250, height: 950 } }); ctx.setDefaultTimeout(15000);
  await ctx.route('http://app/**', r => { const f = r.request().url().slice('http://app/'.length).split('?')[0].split('#')[0] || 'index.html';
    return r.fulfill({ path: DIR + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  const err = []; const p = await ctx.newPage(); p.on('pageerror', e => err.push(e.message));
  await p.goto('http://app/index.html#admin'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('text=Entrar con Google'); await p.waitForTimeout(300);
  const reg = await p.$('text=Registrarme como administrador'); if (reg) { await reg.click(); await p.waitForTimeout(300); }
  // fichero: cuatro personas
  await p.click('[data-nav-fichero]'); await p.waitForSelector('[data-fichero]');
  await p.click('text=Pegar una lista'); await p.fill('textarea', 'Ana Pérez ; ; ; Entrenado\nJuan Gómez ; ; ; Entrenado\nLucía Díaz\nPedro Ruiz');
  await p.click('button:has-text("Agregar 4 personas")'); await p.waitForSelector('[data-persona="Pedro Ruiz"]');

  // tres estudios: dos QDA con repeticiones y un CATA
  const crear = async (tec, nombre, reps, nPan, atributos) => {
    await p.goto('http://app/index.html#admin'); await p.reload(); await p.click('text=+ Nuevo estudio'); await p.click(`[data-tecnica="${tec}"]`);
    await p.fill('input[placeholder="Ej: Yogures bebibles 2026"]', nombre); await p.fill('textarea.h-40', 'Malbec A\nMalbec B\nMalbec C\nMalbec D');
    const n = p.locator('input[type=number]'); await n.nth(0).fill(String(reps)); await n.nth(1).fill('4'); await n.nth(2).fill(String(nPan));
    await p.fill('textarea.h-56', atributos.join('\n'));
    await p.click('button:has-text("Generar vista previa")'); await p.click('text=Crear y publicar este estudio'); await p.waitForSelector('text=sesiones completadas');
    return (await p.evaluate(() => location.hash)).split('/')[2];
  };
  const q1 = await crear('descriptiva', 'QDA marzo', 2, 4, ['Frutado', 'Madera', 'Acidez']);
  const q2 = await crear('descriptiva', 'QDA junio', 2, 4, ['Frutado', 'Madera', 'Acidez']);
  const c1 = await crear('cata', 'CATA consumidores', 1, 4, ['Frutado', 'Dulce', 'Ácido', 'Amargo']);
  // respuestas: V1–V3 siguen el perfil verdadero; V4 (Pedro) responde al azar. En QDA junio, V4 mejora.
  await p.evaluate(({ q1, q2, c1 }) => {
    const st = JSON.parse(localStorage.getItem('__falso'));
    let sem = 11; const rnd = () => { sem = (sem * 16807) % 2147483647; return sem / 2147483647; };
    const verdad = { 'Malbec A': [8, 2, 5], 'Malbec B': [5, 6, 4], 'Malbec C': [2, 8, 7], 'Malbec D': [6, 4, 2] };
    const cata = { 'Malbec A': [1, 1, 0, 0], 'Malbec B': [1, 0, 1, 0], 'Malbec C': [0, 0, 1, 1], 'Malbec D': [0, 1, 0, 1] };
    const cargar = (eid, valoresDe) => st.docs[`estudios/${eid}/privado/diseno`].filas.map(l => l.split('|')).forEach(([S, V, O, C, vino]) => {
      st.docs[`estudios/${eid}/respuestas/${V}_${S}_${O}`] = { Sesion: S, Valuador: V, Orden: Number(O), CodigoProducto: C, valores: valoresDe(V, vino), ts: new Date().toISOString() }; });
    const qda = azar => (V, vino) => Object.fromEntries(['Frutado', 'Madera', 'Acidez'].map((a, i) => [a, azar(V) ? Math.round(rnd() * 100) / 10 : Math.max(0, Math.min(10, verdad[vino][i] + (rnd() - 0.5) * 1.2))]));
    cargar(q1, qda(V => V === 'V4'));
    cargar(q2, qda(() => false));
    cargar(c1, (V, vino) => Object.fromEntries(['Frutado', 'Dulce', 'Ácido', 'Amargo'].map((a, i) => [a, V === 'V4' ? (rnd() < 0.5 ? 1 : 0) : cata[vino][i]]).concat([['Aceptabilidad', 5]])));
    // creados en fechas distintas (marzo, junio, agosto) y vinculados en el fichero
    st.docs[`estudios/${q1}`].creado = '2026-03-10T12:00:00.000Z'; st.docs[`estudios/${q2}`].creado = '2026-06-10T12:00:00.000Z'; st.docs[`estudios/${c1}`].creado = '2026-08-10T12:00:00.000Z';
    const pers = Object.keys(st.docs).filter(k => k.startsWith('fichero/'));
    const quien = { 'Ana Pérez': 'V1', 'Juan Gómez': 'V2', 'Lucía Díaz': 'V3', 'Pedro Ruiz': 'V4' };
    pers.forEach(k => { const V = quien[st.docs[k].nombre]; if (V) st.docs[k].estudios = { [q1]: V, [q2]: V, [c1]: V }; });
    localStorage.setItem('__falso', JSON.stringify(st));
  }, { q1, q2, c1 });

  // ficha de Pedro: evolución, tabla con panel y puesto, alertas
  await p.goto('http://app/index.html#admin/fichero'); await p.reload(); await p.click('[data-persona="Pedro Ruiz"]'); await p.waitForSelector('[data-historial]');
  await p.waitForFunction(() => !document.querySelector('[data-ficha-persona]').textContent.includes('calculando'));
  const filas = await p.$$eval('[data-historial] tbody tr', trs => trs.map(t => t.textContent.replace(/\s+/g, ' ').trim()));
  console.log('• historial de Pedro:\n   ' + filas.join('\n   '));
  afirmar(filas.filter(f => /QDA|CATA/.test(f)).length === 3, 'el historial tiene los tres estudios');
  afirmar(await p.locator('[data-grafico-evolucion="acuerdo"]').count() === 1, 'hay gráfico de evolución del acuerdo');
  afirmar(await p.locator('[data-grafico-evolucion="acuerdo"] circle').count() >= 6, 'el gráfico marca a la persona y a la mediana del panel en cada estudio');
  afirmar(/panel .* · \dº de 4/.test(filas.join(' ')), 'cada medida muestra la mediana del panel y el puesto');
  afirmar(/poco acuerdo con el panel/.test(filas.join(' ')), 'aparece la alerta de poco acuerdo en el estudio donde respondió al azar');
  const cartel = (await p.textContent('[data-resumen-persona]')).replace(/\s+/g, ' ');
  console.log('• resumen:', cartel);
  await p.screenshot({ path: 'historial_persona.png', fullPage: true });

  // ficha de Ana: buen acuerdo en todo
  await p.goto('http://app/index.html#admin/fichero'); await p.reload(); await p.click('[data-persona="Ana Pérez"]'); await p.waitForSelector('[data-historial]');
  await p.waitForFunction(() => !document.querySelector('[data-ficha-persona]').textContent.includes('calculando'));
  afirmar(!/poco acuerdo/.test(await p.textContent('[data-historial]')), 'Ana no tiene alertas de acuerdo');

  // desempeño de todo el panel
  await p.goto('http://app/index.html#admin/fichero'); await p.reload(); await p.click('[data-ver-fichero="desempeno"]'); await p.waitForSelector('[data-tabla-panel]');
  await p.waitForFunction(() => /estudios analizados/.test(document.querySelector('[data-progreso-desempeno]').textContent));
  const orden = async () => p.$$eval('[data-fila-panel]', trs => trs.map(t => t.dataset.filaPanel));
  const porAcuerdo = await orden();
  console.log('• panel por acuerdo:', porAcuerdo.join(', '));
  afirmar(porAcuerdo.length === 4 && porAcuerdo[3] === 'Pedro Ruiz', 'ordenado por acuerdo, Pedro queda último');
  await p.click('[data-ordenar="nombre"]'); await p.waitForTimeout(200);
  afirmar((await orden())[0] === 'Ana Pérez', 'se puede ordenar por nombre');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-csv-panel]')]);
  const csv = require('fs').readFileSync(await dl.path(), 'utf8');
  afirmar(csv.split('\n').length === 1 + 12 && csv.includes('AcuerdoPanel'), 'el CSV tiene una fila por persona y estudio');
  await p.screenshot({ path: 'historial_panel.png', fullPage: true });
  await p.click('[data-fila-panel="Juan Gómez"] button'); await p.waitForSelector('[data-ficha-persona]');
  afirmar((await p.textContent('h2')).includes('Juan Gómez'), 'desde la tabla del panel se abre la ficha de cada persona');

  console.log('errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
