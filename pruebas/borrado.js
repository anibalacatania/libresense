// Borrar los datos de una persona a pedido (lo promete el consentimiento informado): desde su ficha del fichero,
// se borran sus respuestas y su progreso en todos los estudios vinculados (también cerrados), queda la anotación
// en la ficha y se descarga una constancia; los demás panelistas no se tocan.
const { chromium } = require('playwright');
const { DIR, afirmar } = require('./comun');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'es-AR', viewport: { width: 1250, height: 950 }, acceptDownloads: true }); ctx.setDefaultTimeout(15000);
  await ctx.route('http://app/**', r => { const f = r.request().url().slice('http://app/'.length).split('?')[0].split('#')[0] || 'index.html';
    return r.fulfill({ path: DIR + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  const err = []; const p = await ctx.newPage(); p.on('pageerror', e => err.push(e.message));
  await p.goto('http://app/index.html#admin'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('text=Entrar con Google'); await p.waitForTimeout(300);
  const reg = await p.$('text=Registrarme como administrador'); if (reg) { await reg.click(); await p.waitForTimeout(300); }
  await p.click('[data-nav-fichero]'); await p.waitForSelector('[data-fichero]');
  await p.click('text=Pegar una lista'); await p.fill('textarea', 'Ana Pérez ; ana@x.test\nJuan Gómez\nPedro Ruiz');
  await p.click('button:has-text("Agregar 3 personas")'); await p.waitForSelector('[data-persona="Pedro Ruiz"]');

  // dos estudios: un QDA y un CATA, con tres panelistas cada uno
  const crear = async (tec, nombre, atributos) => {
    await p.goto('http://app/index.html#admin'); await p.reload(); await p.click('text=+ Nuevo estudio'); await p.click(`[data-tecnica="${tec}"]`);
    await p.fill('input[placeholder="Ej: Yogures bebibles 2026"]', nombre); await p.fill('textarea.h-40', 'A\nB\nC');
    const n = p.locator('input[type=number]'); await n.nth(0).fill('1'); await n.nth(1).fill('3'); await n.nth(2).fill('3');
    await p.fill('textarea.h-56', atributos.join('\n'));
    await p.click('button:has-text("Generar vista previa")'); await p.click('text=Crear y publicar este estudio'); await p.waitForSelector('text=sesiones completadas');
    return (await p.evaluate(() => location.hash)).split('/')[2];
  };
  const q = await crear('descriptiva', 'QDA para borrar', ['Dulce', 'Ácido']);
  const c = await crear('cata', 'CATA para borrar', ['Dulce', 'Ácido']);
  await p.evaluate(({ q, c }) => {
    const st = JSON.parse(localStorage.getItem('__falso'));
    for (const eid of [q, c]) {
      st.docs[`estudios/${eid}/privado/diseno`].filas.map(l => l.split('|')).forEach(([S, V, O, C]) => {
        st.docs[`estudios/${eid}/respuestas/${V}_${S}_${O}`] = { Sesion: S, Valuador: V, Orden: Number(O), CodigoProducto: C, valores: { Dulce: 5, 'Ácido': 3, Aceptabilidad: 6 }, ts: new Date().toISOString() }; });
      ['V1', 'V2', 'V3'].forEach(V => { st.docs[`estudios/${eid}/progreso/${V}`] = { S1: 3, _consentimiento: new Date().toISOString(), _consVersion: 'x' }; });
    }
    st.docs[`estudios/${q}`].activo = false;   // uno cerrado: igual se tiene que poder borrar
    const quien = { 'Ana Pérez': 'V1', 'Juan Gómez': 'V2', 'Pedro Ruiz': 'V3' };
    Object.keys(st.docs).filter(k => k.startsWith('fichero/')).forEach(k => { const V = quien[st.docs[k].nombre]; st.docs[k].estudios = { [q]: V, [c]: V }; });
    localStorage.setItem('__falso', JSON.stringify(st));
  }, { q, c });
  const cuenta = () => p.evaluate(({ q, c }) => { const st = JSON.parse(localStorage.getItem('__falso')); const n = (eid, V) => Object.keys(st.docs).filter(k => k.startsWith(`estudios/${eid}/respuestas/`) && st.docs[k].Valuador === V).length;
    return { q1: n(q, 'V1'), c1: n(c, 'V1'), q2: n(q, 'V2'), c3: n(c, 'V3'), prog1: !!st.docs[`estudios/${q}/progreso/V1`], prog2: !!st.docs[`estudios/${q}/progreso/V2`],
      personas: Object.keys(st.docs).filter(k => k.startsWith('fichero/')).map(k => st.docs[k].nombre) }; }, { q, c });
  const antes = await cuenta(); console.log('• antes:', JSON.stringify(antes));

  // Ana pide que se borren sus datos (la ficha queda)
  await p.goto('http://app/index.html#admin/fichero'); await p.reload(); await p.click('[data-persona="Ana Pérez"]'); await p.waitForSelector('[data-historial]');
  await p.click('[data-abrir-borrar-datos]'); await p.waitForSelector('[data-borrar-datos]');
  afirmar((await p.textContent('[data-borrar-datos]')).includes('QDA para borrar') && (await p.textContent('[data-borrar-datos]')).includes('CATA para borrar'), 'lista los estudios donde está vinculada');
  afirmar(await p.isDisabled('[data-borrar-datos-si]'), 'no se puede borrar sin escribir la palabra de confirmación');
  await p.screenshot({ path: 'borrado_confirmar.png', fullPage: true });
  await p.fill('[data-confirmar-borrado]', 'borrar');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-borrar-datos-si]')]);
  await p.waitForSelector('[data-borrado-hecho]');
  const constancia = require('fs').readFileSync(await dl.path(), 'utf8');
  console.log('• constancia:\n   ' + constancia.split('\n').join('\n   '));
  afirmar(/Ana Pérez/.test(constancia) && /QDA para borrar \(V1\): 3 respuestas/.test(constancia), 'se descarga la constancia con cada estudio y la cantidad de respuestas');
  const d1 = await cuenta(); console.log('• después de Ana:', JSON.stringify(d1));
  afirmar(d1.q1 === 0 && d1.c1 === 0 && !d1.prog1, 'se borraron sus respuestas y su progreso en los dos estudios (uno cerrado)');
  afirmar(d1.q2 === antes.q2 && d1.c3 === antes.c3 && d1.prog2, 'las respuestas de los demás quedan intactas');
  await p.click('text=Listo'); await p.waitForSelector('[data-bajas]');
  afirmar(/Datos borrados a pedido/.test(await p.textContent('[data-bajas]')), 'la ficha queda con la anotación del borrado');
  afirmar(/Todavía no está vinculada/.test(await p.textContent('[data-ficha-persona]')), 'y ya no está vinculada a los estudios');
  await p.screenshot({ path: 'borrado_ficha.png', fullPage: true });

  // Pedro: también se borra su ficha
  await p.goto('http://app/index.html#admin/fichero'); await p.reload(); await p.click('[data-persona="Pedro Ruiz"]'); await p.waitForSelector('[data-historial]');
  await p.click('[data-abrir-borrar-datos]'); await p.check('[data-quitar-ficha]'); await p.fill('[data-confirmar-borrado]', 'BORRAR');
  await Promise.all([p.waitForEvent('download'), p.click('[data-borrar-datos-si]')]); await p.waitForSelector('[data-borrado-hecho]');
  await p.click('text=Listo'); await p.waitForSelector('[data-fichero]');
  const d2 = await cuenta(); console.log('• después de Pedro:', JSON.stringify(d2));
  afirmar(d2.c3 === 0 && !d2.personas.includes('Pedro Ruiz') && d2.personas.includes('Juan Gómez'), 'con "borrar también su ficha", desaparece del fichero');

  // el análisis del estudio se recalcula sin ellos
  await p.goto(`http://app/index.html#admin/e/${c}/progreso`); await p.reload(); await p.waitForTimeout(800);
  afirmar(await p.locator('[data-panelista="V1"] [data-consintio]').count() === 0, 'en Progreso, V1 ya no figura con consentimiento ni avance');

  console.log('errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
