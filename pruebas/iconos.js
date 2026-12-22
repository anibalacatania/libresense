const { chromium } = require('playwright');
const { DIR } = require('./comun');
(async () => {
  const b = await chromium.launch(); const err = [];
  for (const [w, h, nom] of [[1250, 800, 'pc'], [390, 800, 'cel']]) {
    const ctx = await b.newContext({ locale: 'es-AR', viewport: { width: w, height: h }, hasTouch: nom === 'cel' }); ctx.setDefaultTimeout(8000);
    await ctx.route('http://app/**', r => { const f = r.request().url().slice('http://app/'.length).split('?')[0].split('#')[0] || 'index.html';
      return r.fulfill({ path: DIR + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
    const p = await ctx.newPage(); p.on('pageerror', e => err.push(e.message));
    await p.goto('http://app/index.html#admin'); await p.evaluate(() => localStorage.clear()); await p.reload();
    await p.click('text=Entrar con Google'); await p.waitForTimeout(300);
    const reg = await p.$('text=Registrarme como administrador'); if (reg) { await reg.click(); await p.waitForTimeout(300); }
    await p.click('text=+ Nuevo estudio'); await p.waitForSelector('[data-elegir-tecnica]');
    await p.screenshot({ path: `iconos_${nom}.png` });
    if (nom === 'pc') { await p.hover('[data-tecnica="rata"]'); console.log('• hover RATA, se ve la explicación:', await p.isVisible('[data-detalle-tecnica="rata"]'), '| la de QDA no:', !(await p.isVisible('[data-detalle-tecnica="descriptiva"]')));
      await p.screenshot({ path: 'iconos_hover.png' }); await p.hover('[data-tecnica="formulario"]'); await p.screenshot({ path: 'iconos_hover2.png' }); }
    else { await p.tap('[data-info-tecnica="cata"]'); console.log('• celular, ⓘ de CATA muestra:', await p.isVisible('[data-detalle-tecnica="cata"]')); await p.screenshot({ path: 'iconos_cel_info.png' }); }
    await p.click('[data-tecnica="triangular"]'); console.log('•', nom, 'elegir sigue andando:', await p.isVisible('[data-tecnica-elegida="triangular"]'));
    await ctx.close();
  }
  console.log('• errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
