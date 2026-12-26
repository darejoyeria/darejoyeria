/* Pruebas de punta a punta: Daré Dueño y el portal en Chromium, contra el servidor real en workerd con D1. Nada sale a internet.
   Uso: NODE_MODULES=<carpeta con miniflare y esbuild> PLAYWRIGHT=<carpeta con playwright> node pruebas/t-navegador.mjs */
import { createRequire } from 'node:module'; import { monta, navegador, SITIO } from './local.mjs';
const { chromium, devices } = createRequire((process.env.PLAYWRIGHT || process.env.NODE_MODULES) + '/')('playwright');
let ok = 0; const fallas = [], errores = [], T = (n, c, x) => { c ? ok++ : fallas.push(n); console.log((c ? '✓ ' : '✗ ') + n + (c || x === undefined ? '' : '  → ' + JSON.stringify(x).slice(0, 300))); };
const L = await monta(8443), b = await chromium.launch(navegador(8443)), espera = ms => new Promise(r => setTimeout(r, ms));
async function aparato(d) { const c = await b.newContext({ ...d, ignoreHTTPSErrors: true, locale: 'es-MX', timezoneId: 'America/Chihuahua', serviceWorkers: 'block' }), p = await c.newPage(); p.on('pageerror', e => errores.push(e.message)); p.on('console', m => { if (/Content Security/i.test(m.text())) errores.push(m.text()); }); p.on('dialog', x => x.accept()); return p; }
const cabe = async (p, n) => { const x = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); T(n + ' cabe a lo ancho', x <= 0, x); };
const uno = async (sql, ...a) => L.db.prepare(sql).bind(...a).first();

const D = await aparato({ viewport: { width: 1280, height: 900 } }), I = await aparato(devices['iPhone 13']), A = await aparato(devices['Pixel 7']);
/* Pedidos del dueño que ya existían: no deben cambiar */
await D.goto(SITIO + 'd-os6lxs6i3dabo0/'); await D.waitForSelector('#vista h1');
T('Sin entrar a Partners, la app no le pide nada al servidor', !L.log.some(x => /partners-api/.test(x)), L.log);
await D.evaluate(() => { S.pedidos.push({ id: 'viejo1', u: 5, cliente: 'Ana Vieja', tel: '6140000001', origen: 'WhatsApp', items: [{ codigo: '', nombre: 'Anillo', material: 'Plata', tipo: 'Anillo', precio: 1600, costo: 500 }], pagos: [], descuento: 0, entrega: { fecha: '', hora: '', tipo: 'domicilio', lugar: '' }, notas: '', estado: '', creado: hoy() }); save(); });
const antes = await D.evaluate(() => JSON.stringify(S.pedidos[0]));
await D.goto('about:blank'); await D.goto(L.enlace); await D.fill('#pa-c', 'dueno-prueba-1'); await D.fill('#pa-c2', 'dueno-prueba-1'); await D.click('#form-pa .btn'); await D.waitForSelector('text=Aún no tienes colaboradores');
T('El enlace del dueño no se queda en la dirección', !(await D.url()).includes('activar'));
async function alta(nombre, usuario) { await D.evaluate(() => cerrar()); await D.waitForTimeout(350); await D.click('[data-a=pa-nuevo] >> nth=0'); await D.fill('#dialogo [name=nombre]', nombre); await D.fill('#dialogo [name=usuario]', usuario); await D.fill('#dialogo [name=tel]', '6140000011'); await D.click('#dialogo [type=submit]'); await D.waitForSelector('#pa-enl'); const t = await D.textContent('#pa-enl'); await D.evaluate(() => cerrar()); await D.waitForTimeout(350); return t; }
const eA = await alta('Andrea Prueba', 'andrea'), eB = await alta('Beto Prueba', 'beto');
for (const [p, e, c] of [[I, eA, 'andrea-1234'], [A, eB, 'beto-12345']]) { await p.goto(e); await p.fill('[name=pass]', c); await p.fill('[name=pass2]', c); await p.click('.btn.pri'); await p.waitForSelector('.cadena'); }
T('Cada partner ve su nombre y su código', /DARE001/.test(await I.textContent('#vista')) && /DARE002/.test(await A.textContent('#vista')));
await cabe(I, 'Inicio en iPhone 13'); await cabe(A, 'Inicio en Android (Pixel 7)');
await I.goto('about:blank'); await I.goto(eA); await I.waitForSelector('text=Este enlace ya no sirve'); T('El enlace usado ya no abre', true); await I.goto('about:blank'); await I.goto(SITIO + 'partners/'); await I.waitForSelector('.cadena'); T('La sesión sigue al volver a abrir', true);

/* Descargar el portal como app */
const pasos = p => p.textContent('#hoja'), otro = async o => { const c = await b.newContext({ ...devices['iPhone 13'], ...o, ignoreHTTPSErrors: true, locale: 'es-MX', serviceWorkers: 'block', storageState: await I.context().storageState() }), p = await c.newPage(); p.on('pageerror', e => errores.push(e.message)); await p.goto(SITIO + 'partners/'); await p.waitForSelector('.cadena'); return p; };
await I.click('[data-a=descargar]'); await I.waitForTimeout(400); T('iPhone: explica Compartir y Agregar a inicio, y dice su usuario', /Compartir[^]*Agregar a inicio[^]*andrea/.test(await pasos(I)) && !/tres puntos arriba/.test(await pasos(I)), await pasos(I)); await cabe(I, 'Pasos de iPhone'); if (process.env.FOTOS) await I.screenshot({ path: process.env.FOTOS + '/pasos-iphone.png' }); await I.click('#hoja [data-a=cierra]'); await I.waitForTimeout(300);
if (process.env.FOTOS) await I.screenshot({ path: process.env.FOTOS + '/inicio-iphone.png' });
const ig = await otro({ userAgent: devices['iPhone 13'].userAgent.replace(/Version.*/, 'Mobile/15E148 Instagram 350.0') }); await ig.click('[data-a=descargar]'); T('Dentro de Instagram: primero lo manda a Safari', /Copiar dirección[^]*Safari/.test(await pasos(ig)), await pasos(ig)); await ig.context().close();
const pc = await otro({ ...devices['Desktop Chrome'] }); await pc.click('[data-a=descargar]'); T('En computadora: da la dirección para el celular', /darejoyeria\.com\/partners[^]*iPhone[^]*Android/.test(await pasos(pc))); await pc.context().close();
const ya = await otro({}); await ya.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true })); await ya.reload(); await ya.waitForSelector('.cadena'); T('Abierta como app ya no ofrece descargarla', !(await ya.$('.instalar'))); await ya.click('#abajo [data-id=perfil]'); T('Tampoco en Perfil', !(await ya.$('.instalar'))); await ya.context().close();
await I.click('[data-a=descargar-luego]'); await I.waitForTimeout(200); T('"Ahora no" la quita de Inicio', !(await I.$('.instalar'))); await I.reload(); await I.waitForSelector('.cadena'); T('Y no regresa al volver a abrir', !(await I.$('.instalar'))); await I.click('#abajo [data-id=perfil]'); T('Sigue disponible en Perfil', !!(await I.$('.instalar'))); await I.click('#abajo [data-id=inicio]');
await A.click('[data-a=descargar]'); await A.waitForTimeout(300); T('Android sin aviso del navegador: da los pasos de Chrome', /tres puntos[^]*Instalar app/.test(await pasos(A))); await A.click('#hoja [data-a=cierra]'); await A.waitForTimeout(300);
await A.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { window.pidio = (window.pidio || 0) + 1; }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); dispatchEvent(e); });
await A.click('[data-a=descargar]'); T('Android: un toque abre el instalador del teléfono', (await A.evaluate(() => window.pidio)) === 1 && await A.evaluate(() => document.querySelector('#hoja').hidden)); await A.evaluate(() => dispatchEvent(new Event('appinstalled'))); await A.waitForTimeout(200); T('Ya instalada, la opción desaparece', !(await A.$('.instalar')));
const mf = await A.evaluate(async () => { const m = await (await fetch('manifest.json')).json(), t = []; for (const i of m.icons) { const x = new Image(); x.src = i.src; await x.decode(); t.push(x.naturalWidth + 'x' + x.naturalHeight === i.sizes); } return { m, t }; }); T('El manifiesto cumple lo que pide Chrome y sus íconos miden lo que dicen', mf.t.every(Boolean) && ['192x192', '512x512'].every(z => mf.m.icons.some(i => i.sizes === z)) && mf.m.display === 'standalone' && mf.m.start_url === './', mf);

/* El partner intenta abrir lo del dueño */
const robo = await I.evaluate(async () => { const r = []; for (const [m, a] of [['GET', 'tablero'], ['GET', 'respaldo'], ['POST', 'config'], ['POST', 'corte-aprobar'], ['POST', 'sincronizar']]) r.push((await fetch('/partners-api/dueno/' + a, { method: m, headers: m === 'POST' ? { 'Content-Type': 'application/json' } : {}, body: m === 'POST' ? '{}' : undefined })).status); return r; });
T('Con la sesión del partner, el servidor niega todo lo del dueño', robo.every(x => x === 401), robo);
T('El código de la página no puede leer la sesión', !(await I.evaluate(() => document.cookie)).includes('dare_') && !(await D.evaluate(() => document.cookie)).includes('dare_'));
await I.goto(SITIO + 'd-os6lxs6i3dabo0/'); await I.waitForSelector('#vista h1'); await I.evaluate(() => { localStorage.setItem('dare_dueno_partners', '1'); ir('partners'); }); await I.waitForSelector('#form-pa'); T('En la app del dueño, el teléfono del partner solo ve la puerta', !/Beto|Andrea/.test(await I.textContent('#vista')));
await I.goto(SITIO + 'partners/'); await I.waitForSelector('.cadena');

/* Venta desde el catálogo */
await I.click('#abajo [data-id=catalogo]'); await I.fill('#cat-q', 'esclava'); await I.waitForTimeout(400); await I.click('.piezas button >> nth=0'); await I.waitForTimeout(300); await cabe(I, 'Pieza en iPhone 13');
await I.click('#panel [data-a=vender] >> nth=0'); await I.fill('[name=cliente]', 'Cliente Uno'); await I.fill('[name=tel]', '614 000 0099'); await I.click('#panel [data-n="1"]'); await I.click('#f-venta .btn.pri'); await I.waitForSelector('.e-pendiente');
let v = await uno("SELECT * FROM ventas"); T('La venta llega Pendiente con el precio de catálogo por 2 piezas', v.estado === 'pendiente' && v.autorizado > 0 && v.elegible === 0, v);
await A.click('#abajo [data-id=ventas]'); T('Beto no ve la venta de Andrea', !/Cliente Uno/.test(await A.textContent('#vista')));
const abreV = async () => { await D.evaluate(async () => { cerrar(); await paSinc(); }); await D.waitForTimeout(350); await D.evaluate(id => ACC['pa-venta'](null, id), v.id); await D.waitForTimeout(200); };
await abreV(); await D.click('[data-a=pa-aprobar]'); await D.waitForTimeout(1500);
T('Al aprobar nace UN pedido en Pedidos, ligado a la venta', (await D.evaluate(id => S.pedidos.filter(p => p.id === 'dp-' + id && p.socio && p.socio.codigo === 'DARE001').length, v.id)) === 1);
await D.evaluate(async () => { for (let i = 0; i < 3; i++) await paSinc(); }); T('Sincronizar varias veces no duplica pedidos', (await D.evaluate(() => S.pedidos.length)) === 2);
const paga = m => D.evaluate(async ([id, m]) => { cambia('dp-' + id, p => { p.pagos.push({ id: uid(), monto: m, fecha: hoy(), metodo: 'Efectivo', nota: '' }); }); await paSinc(); }, [v.id, m]);
const tot = v.autorizado / 100, mio = async () => { await I.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await I.click('#abajo [data-id=inicio]'); await I.waitForTimeout(700); return I.textContent('.total'); };
await paga(tot - 100); T('Con pago parcial no suma nada', (await mio()).trim() === '0'); await paga(100);
const T1 = tot.toLocaleString('es-MX'); T('Al completar el pago suma el total', (await mio()).trim() === T1, [await mio(), T1]);
await D.evaluate(async id => { cambia('dp-' + id, p => { p.estado = 'entregado'; p.fechaEntregado = hoy(); }); await paSinc(); }, v.id); v = await uno('SELECT * FROM ventas'); T('Entregada: sigue contando una sola vez', v.estado === 'entregada' && v.elegible === v.autorizado && (await mio()).trim() === T1, v);
await D.evaluate(async id => { cambia('dp-' + id, p => { p.descuento = 100; }); await paSinc(); }, v.id); v = await uno('SELECT * FROM ventas'); T('Un descuento sin autorizar detiene la comisión', v.retenida === 'descuento' && v.elegible === 0, v);
await abreV(); await D.click('[data-a=pa-desc]'); await D.fill('#dialogo [name=motivo]', 'Cliente frecuente'); await D.click('#dialogo [type=submit]'); await D.waitForTimeout(1200); v = await uno('SELECT * FROM ventas'); T('Al autorizarlo cuenta lo cobrado, no el precio original', v.elegible === v.autorizado - 10000, v);
T('Al servidor no viajaron costos ni utilidad', !/costo|ganancia|utilidad/i.test(JSON.stringify((await L.db.prepare('SELECT * FROM ventas').all()).results) + JSON.stringify((await L.db.prepare('SELECT * FROM venta_items').all()).results)));

/* Asignar un pedido que ya existía */
await D.evaluate(() => { cerrar(); verPedido('viejo1'); }); await D.click('[data-a=pa-asignar]'); await D.selectOption('#dialogo [name=partner]', { label: 'Beto Prueba (DARE002)' }); await D.click('#dialogo [type=submit]'); await D.waitForTimeout(1200); T('Un pedido que ya existía se asigna sin crear otro', (await D.evaluate(() => S.pedidos.length)) === 2 && (await uno("SELECT pedido_id p FROM ventas WHERE pedido_id = 'viejo1'")).p === 'viejo1');
T('El pedido viejo conserva todos sus datos', await D.evaluate(a => { const x = JSON.parse(a), y = S.pedidos.find(p => p.id === 'viejo1'); return ['cliente', 'tel', 'origen', 'items', 'pagos', 'descuento', 'entrega', 'notas', 'creado'].every(k => JSON.stringify(x[k]) === JSON.stringify(y[k])); }, antes));

/* Corte: se mueve la venta al mes anterior directamente en la base de prueba, porque el reloj de workerd no se puede adelantar */
const ab = await D.evaluate(() => PA.d.periodo), ant = await D.evaluate(p => addM(p + '-01', -1).slice(0, 7), ab); await L.db.prepare('UPDATE ventas SET periodo = ? WHERE id = ?').bind(ant, v.id).run();
await D.evaluate(async () => { cerrar(); await paSinc(); ACC['pa-v'](null, 'comisiones'); }); await D.waitForTimeout(350); await D.click('text=Revisar corte'); await D.waitForTimeout(900); await D.click('[data-a=pa-aprueba], [data-a=pa-aprobar-corte], #panel .btn.pri >> nth=0'); await D.waitForSelector('#dialogo.on'); await D.click('#dialogo [type=submit]'); await D.waitForTimeout(1500);
const c = await uno('SELECT * FROM corte_lineas WHERE pagar > 0'); T('El corte queda aprobado con 8% de lo vendido', c && c.pagar === Math.round(v.elegible * .08) && c.periodo === ant, c);
T('Un corte aprobado no se puede cambiar ni en la base', await L.db.prepare('UPDATE corte_lineas SET pagar = 1').run().then(() => false, () => true) && await L.db.prepare('DELETE FROM cortes').run().then(() => false, () => true));
T('El mes nuevo empieza en cero', (await mio()).trim() === '0');
await D.evaluate(k => { cerrar(); ACC['pa-transf'](null, k); }, ant + '|' + v.partner_id); await D.waitForSelector('#dialogo.on'); await D.fill('#dialogo [name=banco]', 'BBVA'); await D.fill('#dialogo [name=referencia]', 'SPEI 123'); await D.setInputFiles('#dialogo [name=comp]', new URL('../../partners/icono-192.png', import.meta.url).pathname); await D.click('#dialogo [type=submit]'); await D.waitForTimeout(1800);
const tr = await uno('SELECT * FROM transferencias'); T('La transferencia queda con banco, referencia, quién y comprobante', tr && tr.monto === c.pagar && tr.banco === 'BBVA' && tr.registro === 'Dueño' && tr.comprobante.startsWith('data:image/'), tr && { ...tr, comprobante: 0 });
T('También quedó en Gastos', await D.evaluate(m => S.gastos.some(g => g.cat === 'comisiones' && Math.round(g.monto * 100) === m), c.pagar));
await I.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await I.click('#abajo [data-id=comisiones]'); await I.waitForTimeout(800); const tx = await I.textContent('#vista'); T('Andrea ve el mes anterior pagado y la referencia', /Pagado/.test(tx) && /SPEI 123/.test(tx), tx); await cabe(I, 'Comisiones en iPhone 13');
await I.click('[data-a=comprobante]'); await I.waitForSelector('img.comp'); T('Andrea puede ver su comprobante', await I.evaluate(() => document.querySelector('img.comp').decode().then(() => true, () => false))); await I.click('[data-a=cierra]');
T('Beto no puede abrir ese comprobante', (await A.evaluate(id => fetch('/partners-api/partner/comprobante?id=' + id).then(r => r.status), tr.id)) === 404);

/* Perfil, contraseña y suspensión */
await I.click('#abajo [data-id=perfil]'); await I.fill('[name=clabe]', '032180000118359719'); await I.fill('[name=banco]', 'Banorte'); await I.click('#f-perfil .btn'); await I.waitForTimeout(900); const pf = await I.content(); T('La CLABE se guarda y el portal solo muestra el final', /9719/.test(pf) && !/032180000118359719/.test(pf));
await cabe(I, 'Perfil en iPhone 13'); for (const s of ['ventas', 'catalogo', 'comisiones', 'perfil']) { await A.click('#abajo [data-id=' + s + ']'); await A.waitForTimeout(300); await cabe(A, s + ' en Android'); }
await A.click('[data-a=salir]'); await A.waitForSelector('#f-entrar'); await A.fill('[name=usuario]', 'BETO'); await A.fill('[name=pass]', 'mala-mala'); await A.click('.btn.pri'); await A.waitForFunction(() => document.querySelector('.err').textContent); T('Contraseña mala: avisa y no entra', /incorrectos/.test(await A.textContent('.err'))); await A.fill('[name=pass]', 'beto-12345'); await A.click('.btn.pri'); await A.waitForSelector('.cadena'); T('Con la buena entra', true);
await D.evaluate(async id => { await paManda('partner-estado', { id, activo: false }); }, (await uno("SELECT id FROM partners WHERE codigo = 'DARE002'")).id); await A.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await A.waitForSelector('#f-entrar'); T('Al suspenderlo, su portal se cierra solo', true);
/* La app del dueño en teléfono */
await D.setViewportSize({ width: 360, height: 780 }); for (const s of ['resumen', 'ventas', 'gente', 'prospectos', 'comisiones', 'ranking', 'rentabilidad', 'ajustes']) { await D.evaluate(s => { cerrar(); ir('partners'); ACC['pa-v'](null, s); }, s); await D.waitForTimeout(150); await cabe(D, 'Dueño, ' + s + ' a 360 px'); }
T('Sin errores de JavaScript ni de seguridad de contenido', !errores.length, errores);
T('Nada salió hacia Google ni WhatsApp salvo las letras', !L.log.some(x => /script\.google|wa\.me/.test(x)), L.log.filter(x => /google|wa\.me/.test(x)));
console.log('\n' + ok + ' bien, ' + fallas.length + ' con falla' + (fallas.length ? ': ' + fallas.join(' | ') : '')); await b.close(); await L.cierra(); process.exit(fallas.length ? 1 : 0);
