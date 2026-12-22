const { chromium } = require('playwright');
const fs = require('fs');
const { DIR } = require('./comun');
const { ids, estado } = JSON.parse(fs.readFileSync(require('./comun').ESTADO_EN, 'utf8'));
const ES = /\b(de|del|la|las|los|que|con|una|para|por|muestras?|sesi[oó]n(es)?|tocá|eleg[ií]|probá|marcá|enviar|siguiente|volver|panelistas?|cuánto|falta|términos|descriptores|hoja|grupos?|ficha|jurados?|ordenar|anotá|palabras|nombre|código|pregunta|obligatoria|empezar|listo|estudios?|cargá|borrar|guardar|cambiar|también|cada|está|hay|sin|productos?|repeticiones|orden|podés|así|cuando|todos|todas|si|más|menos|como|vista|previa|crear|planilla|servicio|configuración|resultados|análisis|activo|cerrado|creado|técnica|lista|ayuda|escala|semilla|duplicados|descripción|opcional|nueva?o?)\b/i;
const OK = /prueba|Producto [A-D]|Testigo|Nuevo|Frutal|Tostado|Dulce|Ácido|Amargo|Aroma|Boca|¿Te gustó|Puntaje|Elegí\b|Global|LibreSense|admin@prueba|Ana Test|NombreProducto|Distinta|BORRAR|Rate-All|Paneles?|paneles/;
(async () => {
  const b = await chromium.launch(); const err = [];
  const ctx = await b.newContext({ locale: 'en-US', viewport: { width: 1280, height: 900 } });
  await ctx.route('http://app/**', r => { const f = r.request().url().slice('http://app/'.length).split('?')[0].split('#')[0] || 'index.html';
    return r.fulfill({ path: DIR + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  const p = await ctx.newPage(); let paso = 'inicio'; p.on('pageerror', e => err.push(paso + ': ' + e.message));
  await p.goto('http://app/index.html'); await p.evaluate(s => { const st = JSON.parse(s); st.proximoUsuario = { email: 'admin@prueba.test' }; st.usuario = { email: 'admin@prueba.test' }; localStorage.setItem('__falso', JSON.stringify(st)); }, JSON.stringify(estado));
  await p.goto('http://app/index.html#admin'); await p.reload(); await p.waitForTimeout(900);
  const informe = {};
  const mirar = async (nombre) => {
    paso = nombre; await p.waitForTimeout(500);
    const t = (await p.evaluate(() => document.body.innerText)).split('\n').map(x => x.trim()).filter(Boolean);
    const attrs = await p.$$eval('[placeholder],[title],[aria-label]', es => es.flatMap(e => ['placeholder', 'title', 'aria-label'].map(a => e.getAttribute(a)).filter(Boolean)));
    const malos = [...t, ...attrs].filter(x => (ES.test(x) || /[áéíóúñ¿¡]/i.test(x.replace(/Ácido|Dúo-trío|Tétrada|Aníbal|Pérez|Gómez|Díaz|García|Lucía|Ana Pérez|Juan Gómez|¿Te gustó\?|Didáctico prueba|Sí|Español|rosés|Muestra [0-9]/g, ''))) && !OK.test(x));
    informe[nombre] = [...new Set(malos)];
  };
  const clic = async s => { const e = await p.$(s); if (e) { await e.click().catch(() => {}); await p.waitForTimeout(400); return true; } console.log('  (no encontré ' + s + ')'); return false; };
  await p.goto('http://app/index.html#admin'); await mirar('lista');
  await clic('[title="More options"], [aria-label="More options"], button:has-text("⋮")'); await mirar('menú ⋮'); await p.keyboard.press('Escape');
  for (const k of ['descriptiva', 'rata', 'cata', 'flash', 'sorting', 'napping', 'concurso', 'triangular', 'duotrio', 'tetrada', 'igualdif', 'jar', 'tds', 'tcata', 'formulario']) {
    if (k === 'descriptiva') { await p.goto('http://app/index.html#admin/nuevo'); await p.reload(); await mirar('elegir técnica'); }
    await p.goto('http://app/index.html#admin/nuevo/' + k); await p.reload(); await mirar('form ' + k);
    if (await clic('button:has-text("Generate preview")')) await mirar('form ' + k + ' (avisos)');
  }
  for (const [k, eid] of Object.entries(ids)) {
    for (const tab of ['Progress', 'Serving sheet', 'Settings', 'Answers', 'Questions']) {
      await p.goto(`http://app/index.html#admin/e/${eid}`); await p.reload(); await p.waitForTimeout(700);
      const b2 = await p.$(`button:text-is("${tab}")`); if (!b2) { if (tab === 'Progress') { await p.screenshot({ path: 'dbg_estudio.png' }); console.log('sin pestañas', k, (await p.evaluate(() => document.body.innerText)).slice(0, 200).replace(/\n/g, ' | ')); } continue; }
      await b2.click(); await mirar(`${k} · ${tab}`);
    }
    await p.goto(`http://app/index.html#admin/editar/${eid}`); await p.reload(); await p.waitForTimeout(500); await mirar(`${k} · editar`);
  }
  await p.goto('http://app/index.html#admin/fichero'); await p.reload(); await mirar('fichero');
  await clic('[data-nueva-persona]'); await mirar('fichero nueva');
  await clic('button:has-text("Paste a list")'); await mirar('fichero pegar');
  await p.goto('http://app/index.html#admin/admins'); await p.reload(); await mirar('administradores'); await p.getByText('Administrators', { exact: true }).first().click().catch(() => console.log('no admins')); await mirar('administradores');
  await p.goto('http://app/index.html#admin'); await p.getByText('Usage', { exact: true }).first().click().catch(() => console.log('no uso')); await mirar('uso');
  console.log('pasos:', Object.keys(informe).length, Object.keys(informe).slice(30, 45).join(' / '));
  for (const [k, v] of Object.entries(informe)) if (v.length) console.log(`\n== ${k}:\n   ` + v.map(x => x.slice(0, 160)).join('\n   '));
  console.log('\nerrores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
