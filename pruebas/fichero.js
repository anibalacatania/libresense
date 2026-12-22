const { chromium } = require('playwright');
const { DIR } = require('./comun');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'es-AR', viewport: { width: 1250, height: 950 } }); ctx.setDefaultTimeout(10000);
  await ctx.route('http://app/**', r => { const f = r.request().url().slice('http://app/'.length).split('?')[0].split('#')[0] || 'index.html';
    return r.fulfill({ path: DIR + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  const err = []; const p = await ctx.newPage(); p.on('pageerror', e => err.push(e.message));
  await p.goto('http://app/index.html#admin'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('text=Entrar con Google'); await p.waitForTimeout(300);
  const reg = await p.$('text=Registrarme como administrador'); if (reg) { await reg.click(); await p.waitForTimeout(300); }
  // ---- fichero: alta e importación
  await p.click('[data-nav-fichero]'); await p.waitForSelector('[data-fichero]');
  await p.click('[data-nueva-persona]'); await p.fill('[data-form-persona] input >> nth=0', 'Ana Pérez'); await p.selectOption('[data-form-persona] select', 'Entrenado');
  await p.click('[data-guardar-persona]'); await p.waitForSelector('[data-persona="Ana Pérez"]');
  await p.click('text=Pegar una lista'); await p.fill('textarea', 'Juan Gómez ; juan@mail.com ; ; entrenado\nLucía Díaz\nPedro Ruiz ; ; 261 555');
  await p.click('button:has-text("Agregar 3 personas")'); await p.waitForSelector('[data-persona="Pedro Ruiz"]');
  console.log('• fichero:', (await p.locator('[data-persona]').allTextContents()).map(t => t.replace(/\s+/g, ' ')).join(' | '));
  await p.screenshot({ path: 'fichero_lista.png' });
  // ---- QDA con 2 repeticiones, 4 panelistas
  await p.goto('http://app/index.html#admin'); await p.click('text=+ Nuevo estudio'); await p.click('[data-tecnica="descriptiva"]');
  await p.fill('input[placeholder="Ej: Yogures bebibles 2026"]', 'QDA panel'); await p.fill('textarea.h-40', 'Malbec A\nMalbec B\nMalbec C\nMalbec D');
  const n = p.locator('input[type=number]'); await n.nth(0).fill('2'); await n.nth(1).fill('4'); await n.nth(2).fill('4');
  await p.fill('textarea.h-56', 'Frutado\nMadera\nAcidez');
  await p.click('button:has-text("Generar vista previa")'); await p.click('text=Crear y publicar este estudio'); await p.waitForSelector('text=sesiones completadas');
  const eid = (await p.evaluate(() => location.hash)).split('/')[2];
  // respuestas directas en la base de prueba: V1–V3 siguen el perfil verdadero con poco ruido, V4 responde al azar
  await p.evaluate(eid => {
    const st = JSON.parse(localStorage.getItem('__falso'));
    const filas = st.docs[`estudios/${eid}/privado/diseno`].filas.map(l => l.split('|'));
    const verdad = { 'Malbec A': [8, 2, 5], 'Malbec B': [5, 6, 4], 'Malbec C': [2, 8, 7], 'Malbec D': [6, 4, 2] };
    let sem = 7; const rnd = () => { sem = (sem * 16807) % 2147483647; return sem / 2147483647; };
    filas.forEach(([S, V, O, C, vino]) => {
      const valores = {}; ['Frutado', 'Madera', 'Acidez'].forEach((a, i) => { valores[a] = V === 'V4' ? Math.round(rnd() * 10 * 10) / 10 : Math.max(0, Math.min(10, verdad[vino][i] + (rnd() - 0.5) * 1.2)); });
      st.docs[`estudios/${eid}/respuestas/${V}_${S}_${O}`] = { Sesion: S, Valuador: V, Orden: Number(O), CodigoProducto: C, valores, ts: new Date().toISOString() };
    });
    localStorage.setItem('__falso', JSON.stringify(st));
  }, eid);
  await p.reload(); await p.waitForSelector('text=sesiones completadas');
  // quién es quién
  await p.click('button:text-is("Configuración")'); await p.waitForSelector('[data-quien-es-quien] select');
  const ids = await p.$$eval('[data-asignar="V1"] option', os => os.map(o => [o.value, o.textContent]));
  const id = nom => ids.find(x => x[1].startsWith(nom))[0];
  await p.selectOption('[data-asignar="V1"] select', id('Ana Pérez')); await p.waitForTimeout(300);
  await p.selectOption('[data-asignar="V2"] select', id('Juan Gómez')); await p.waitForTimeout(300);
  await p.selectOption('[data-asignar="V4"] select', id('Pedro Ruiz')); await p.waitForTimeout(300);
  console.log('• Juan ya asignado, deshabilitado en V3:', await p.$eval(`[data-asignar="V3"] option[value="${id('Juan Gómez')}"]`, o => o.disabled));
  await p.screenshot({ path: 'fichero_quien.png' });
  // desempeño
  await p.click('button:text-is("Análisis en vivo")'); await p.click('[data-ver="desempeno"]'); await p.waitForSelector('[data-tabla-desempeno]');
  console.log('• desempeño:', (await p.textContent('[data-tabla-desempeno] tbody')).replace(/\s+/g, ' '));
  await p.screenshot({ path: 'fichero_desempeno.png', fullPage: true });
  // ficha de la persona
  await p.click('[data-nav-fichero]'); await p.click('[data-persona="Pedro Ruiz"]'); await p.waitForSelector('[data-historial]');
  await p.waitForFunction(() => !document.querySelector('[data-historial]').textContent.includes('calculando'));
  console.log('• ficha Pedro:', (await p.textContent('[data-ficha-persona]')).replace(/\s+/g, ' ').slice(0, 330));
  await p.screenshot({ path: 'fichero_persona.png', fullPage: true });
  await p.evaluate(eid => { const st = JSON.parse(localStorage.getItem('__falso'));
    st.docs[`estudios/${eid}/progreso/V3`] = { ...(st.docs[`estudios/${eid}/progreso/V3`] || {}), _nombre: 'lucia diaz' };
    localStorage.setItem('__falso', JSON.stringify(st)); }, eid);
  await p.goto(`http://app/index.html#admin/e/${eid}/config`); await p.reload(); await p.click("[data-vincular-nombres]"); await p.waitForSelector('text=Se vincul');
  console.log('• vincular por nombre:', await p.textContent('[data-quien-es-quien] .rounded-lg, [data-quien-es-quien] p >> nth=1'), '| V3 =', await p.$eval('[data-asignar="V3"] select', s => s.selectedOptions[0].textContent));
  console.log('• errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
