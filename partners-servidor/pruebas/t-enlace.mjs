/* El enlace propio de cada partner, de punta a punta: portal → página → hoja → Daré Dueño. Nada sale a internet.
   Uso: NODE_MODULES=… PLAYWRIGHT=… [HOJA=<carpeta dare-dueno-v2>] node pruebas/t-enlace.mjs
   Compara la página sin enlace contra la versión publicada (git show ANTES:index.html). */
import { createRequire } from 'node:module'; import { execSync } from 'node:child_process'; import { readFileSync } from 'node:fs'; import { monta, navegador, SITIO, REPO } from './local.mjs';
const { chromium, devices } = createRequire((process.env.PLAYWRIGHT || process.env.NODE_MODULES) + '/')('playwright');
let ok = 0; const fallas = [], errores = [], T = (n, c, x) => { c ? ok++ : fallas.push(n); console.log((c ? '✓ ' : '✗ ') + n + (c || x === undefined ? '' : '  → ' + JSON.stringify(x).slice(0, 400))); };
const L = await monta(8444), b = await chromium.launch(navegador(8444)), CAP = process.env.CAPTURAS;
const HOJA = process.env.HOJA && createRequire(import.meta.url)(process.env.HOJA + '/pruebas/hoja-simulada.cjs').crea(process.env.HOJA + '/apps-script/pedidos-apps-script-v3.gs', readFileSync(REPO + '/productos.json', 'utf8'));
async function aparato(d, html) {
  const c = await b.newContext({ ...d, ignoreHTTPSErrors: true, locale: 'es-MX', timezoneId: 'America/Chihuahua', serviceWorkers: 'block' });
  await c.addInitScript(() => { window.__env = []; window.__wa = []; navigator.sendBeacon = (u, x) => { x.text().then(t => window.__env.push({ u, d: JSON.parse(t) })); return true; }; window.open = u => { window.__wa.push(u); return {}; }; });
  if (html) await c.route(u => u.origin + '/' === SITIO && u.pathname === '/', r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
  const p = await c.newPage(); p.on('pageerror', e => errores.push(e.stack)); p.on('console', m => { if (/Content Security/i.test(m.text())) errores.push(m.text()); }); return p;
}
const CAT = JSON.parse(readFileSync(REPO + '/productos.json', 'utf8')), PZ = CAT.find(p => !p.agotado && !p.tallas && p.precio > 300 && p.material === 'Plata'), PIEZA = '#pieza-' + PZ.codigo.toLowerCase();
const carga = async (p, u) => { await p.goto('about:blank'); await p.goto(SITIO + u); await p.waitForSelector('#view > *'); await p.waitForTimeout(700); };
const letreros = p => p.evaluate(() => Array.from(document.querySelectorAll('a[href*="wa.me"]'), a => a.href));
/* Pide una pieza como cliente y regresa lo que se registró y el WhatsApp que se abrió */
async function pide(p, u, nombre, tel) {
  await carga(p, u + '#carrito'); await p.evaluate(x => localStorage.setItem('dare_cart', JSON.stringify([x])), { c: PZ.codigo, b: PZ.codigo, n: PZ.nombre, t: '', pr: PZ.precio, q: 1 });
  await carga(p, u + '#carrito'); await p.click('a[data-pedido] >> nth=0'); await p.fill('.rp-bx [name=n]', nombre); await p.fill('.rp-bx [name=t]', tel); const legal = await p.textContent('.rp-legal'); await p.waitForTimeout(1600); if (CAP && legal.includes('colabora')) await p.screenshot({ path: CAP + '/form.png' }); await p.click('.rp-bx .go'); await p.waitForTimeout(300);
  return { reg: (await p.evaluate(() => window.__env)).filter(x => x.d.items).map(x => x.d)[0], wa: await p.evaluate(() => window.__wa[0] || location.href), legal };
}
const DARE = '526143543608', sinMs = o => { const { ms, ...r } = o; return JSON.stringify(r); };

console.log('— Página sin enlace: igual que la publicada —');
const vieja = execSync('git show ' + (process.env.ANTES || 'd94501f') + ':index.html', { cwd: REPO, maxBuffer: 1e8 }).toString(), V = await aparato(devices['iPhone 13'], vieja), N = await aparato(devices['iPhone 13']);
for (const u of ['', '#colecciones', '#plata', PIEZA, '#carrito', '#privacidad']) { const r = []; for (const p of [V, N]) { await carga(p, u); r.push(JSON.stringify([await letreros(p), (await p.innerText('body')).replace(/Si haces tu pedido desde el enlace[^.]*\. /, '')])); } T('Mismos textos y mismos enlaces de WhatsApp en ' + (u || 'inicio'), r[0] === r[1]); }
{ const x = await pide(V, '', 'Ana López', '6140000500'), y = await pide(N, '', 'Ana López', '6140000500'); T('El pedido se registra y se manda exactamente igual, a DARÉ', sinMs(x.reg) === sinMs(y.reg) && x.wa === y.wa && y.wa.includes('wa.me/' + DARE) && !('ref' in y.reg), [x, y]); }
T('Sin enlace no se le pregunta nada al servidor de Partners', !L.log.some(x => /publico/.test(x)));

console.log('\n— Portal: aparece su enlace al entrar —');
const D = await aparato({ viewport: { width: 1280, height: 900 } }), I = await aparato(devices['iPhone 13']), uno = async (s, ...a) => L.db.prepare(s).bind(...a).first();
await D.goto(L.enlace); await D.fill('#pa-c', 'dueno-prueba-1'); await D.fill('#pa-c2', 'dueno-prueba-1'); await D.click('#form-pa .btn'); await D.waitForSelector('text=Aún no tienes colaboradores');
const alta = o => D.evaluate(async o => { const x = await paManda('partner-crear', o); await paSinc(); return x; }, o), xA = await alta({ nombre: 'Andrea Prueba', usuario: 'andrea', tel: '' });
await I.goto(xA.enlace); await I.fill('[name=pass]', 'andrea-1234'); await I.fill('[name=pass2]', 'andrea-1234'); await I.click('.btn.pri'); await I.waitForSelector('.enlace');
T('Sin WhatsApp registrado, primero lo pide', await I.isVisible('#f-tel') && !await I.isVisible('.enlace .url'));
await I.fill('#f-tel [name=tel]', '614 000'); await I.click('#f-tel .btn'); await I.waitForTimeout(500); T('Un número incompleto no pasa', /10 dígitos/.test(await I.textContent('#f-tel .err')));
await I.fill('#f-tel [name=tel]', '614 000 0081'); await I.click('#f-tel .btn'); await I.waitForSelector('.enlace .url'); const url = await I.getAttribute('.enlace .url', 'href');
T('Al registrarlo aparece su enlace con su número', url === SITIO + 'andrea' && (await I.textContent('.enlace .url')).trim() === 'darejoyeria.com/andrea' && /614 000 0081/.test(await I.textContent('.enlace')), url); if (CAP) await I.screenshot({ path: CAP + '/portal.png' });
T('El botón Compartir lleva su enlace', decodeURIComponent(await I.getAttribute('.enlace a.btn', 'href')).includes(url));
T('La tarjeta cabe a lo ancho', await I.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
await I.click('#abajo [data-id=catalogo]'); await I.fill('#cat-q', PZ.codigo); await I.waitForTimeout(400); await I.click('.piezas button >> nth=0'); T('Al compartir una pieza también va su enlace', (await I.getAttribute('#panel [data-a=copia]', 'data-id')).includes(url + PIEZA));

console.log('\n— La página con su enlace —');
const C = await aparato(devices['Pixel 7']), q = url.slice(SITIO.length); await carga(C, q);
T('Dice quién atiende', (await C.textContent('#socio')).trim() === 'Te atiende Andrea, de DARÉ Joyería' && await C.isVisible('#socio')); if (CAP) await C.screenshot({ path: CAP + '/pagina.png' });
const todosA = async (p, n) => (await letreros(p)).filter(h => h.includes('?text=')).every(h => h.includes('wa.me/' + n + '?'));
for (const u of ['', '#plata', PIEZA, '#carrito']) { await carga(C, q + u); T('Todos los botones de WhatsApp van a Andrea en ' + (u || 'inicio'), await todosA(C, '526140000081') && await C.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); }
if (CAP) { await carga(C, q + PIEZA); await C.screenshot({ path: CAP + '/pieza.png' }); }
await carga(C, q + '#privacidad'); T('El contacto legal sigue siendo el de DARÉ', (await letreros(C)).some(h => h === 'https://wa.me/' + DARE));
const o = await pide(C, q, 'Clara Cliente', '614 000 0600'); T('El pedido abre el WhatsApp de Andrea', o.wa.startsWith('https://wa.me/526140000081?text=') && decodeURIComponent(o.wa).includes(PZ.codigo), o.wa);
T('Y se registra con DARÉ marcado con su código', o.reg.ref === 'DARE001' && o.reg.nombre === 'Clara Cliente'); T('El formulario avisa a quién le llega', /Tu mensaje le llega a Andrea/.test(o.legal));
await carga(C, ''); T('Si el cliente regresa después sin el enlace, lo sigue atendiendo Andrea', await todosA(C, '526140000081'));
await carga(C, 'nadie?tel=6149999999&wa=6149999999'); T('Un enlace alterado cae en DARÉ: nadie puede poner otro número', await todosA(C, DARE) && !await C.isVisible('#socio'));
await carga(C, q); await C.evaluate(() => { const s = JSON.parse(localStorage.getItem('dare_socio')); s.f -= 31 * 864e5; localStorage.setItem('dare_socio', JSON.stringify(s)); }); await carga(C, ''); T('A los 30 días se olvida y vuelve a DARÉ', await todosA(C, DARE));
{ const F = await aparato(devices['Pixel 7']); await F.route('**/partners-api/**', r => r.abort()); const f = await pide(F, q, 'Fer Falla', '6140000700'); T('Si el servidor no responde, el pedido no se pierde: va a DARÉ con el código', f.wa.includes('wa.me/' + DARE) && f.reg.ref === 'andrea', f); await F.unroute('**/partners-api/**'); await carga(F, ''); await F.route('**/partners-api/**', r => r.abort()); const g = await pide(F, '', 'Fer Falla', '6140000701'); T('Si ya se conocía a Andrea, sigue con ella aunque falle el servidor', g.wa.includes('wa.me/526140000081') && g.reg.ref === 'DARE001', g); }
for (const u of ['Andrea', 'ANDREA', 'andr%C3%A9a', 'andrea/', '?p=andrea']) { const X = await aparato(devices['Pixel 7']); await carga(X, u + PIEZA); T('También abre escrito como /' + decodeURIComponent(u) + ', y llega a la pieza', await todosA(X, '526140000081') && (await X.innerText('#view')).includes(PZ.nombre)); }
{ L.opciones.regla = false; const X = await aparato(devices['Pixel 7']); await carga(X, q + PIEZA); T('Sin la regla de Cloudflare también abre, por el respaldo', await todosA(X, '526140000081') && (await X.innerText('#view')).includes(PZ.nombre), X.url()); L.opciones.regla = true; }
{ const trae = u => C.evaluate(async u => { const r = await fetch(u); return [r.status, await r.text()]; }, u), [est, h] = await trae('/andrea'), og = k => (new RegExp('property="og:' + k + '" content="([^"]+)').exec(h) || [])[1]; T('Vista previa en WhatsApp: responde 200 con título, texto y foto de DARÉ', est === 200 && /DAR/i.test(og('title')) && og('description') && /^https:\/\/darejoyeria\.com\/og-dare\.jpg/.test(og('image')), [est, og('title'), og('image')]);
  const x = await trae('/no/existe.html'), y = await trae('/partners/'), z = await trae('/d-os6lxs6i3dabo0/'); T('El portal, tu app y las páginas que no existen siguen igual', x[0] === 404 && /Partners/i.test(y[1]) && /Dueño/.test(z[1])); }
await carga(C, q); await carga(C, '?p=0'); T('?p=0 olvida el enlace', await todosA(C, DARE));

console.log('\n— Daré Dueño —');
let W = [{ id: 'web-1', fecha: new Date().toISOString(), nombre: 'Clara Cliente', tel: '6140000600', total: PZ.precio, items: [{ c: PZ.codigo, n: PZ.nombre, q: 1, pr: PZ.precio, m: PZ.material, tp: PZ.tipo }], ref: 'DARE001' }];
if (HOJA) { HOJA.post(o.reg); HOJA.post({ ...o.reg, nombre: 'Sin Enlace', tel: '6140000601', ref: undefined }); HOJA.post({ ...o.reg, nombre: 'Raro', tel: '6140000602', ref: '=HYPERLINK("x")' }); HOJA.post({ ...o.reg, nombre: 'Por Nombre', tel: '6140000603', ref: 'andrea' }); const r = JSON.parse(HOJA.get({ k: 'clave-de-prueba', desde: '0' })).pedidos; T('La hoja guarda el código, y solo si es válido', r.length === 4 && r[3].ref === 'andrea' && r[0].ref === 'DARE001' && !('ref' in r[1]) && !('ref' in r[2]) && HOJA.hojas.Pedidos.f[2].length === 7, r); W = [r[0]]; }
const id = await D.evaluate(W => { recibePedidosWeb(W); recibePedidosWeb(W); save(); render(); return S.pedidos.filter(p => p.web === W[0].id).map(p => p.id); }, W); T('Llega un solo pedido, marcado', id.length === 1 && await D.evaluate(id => pedidoDe(id).ref === 'DARE001', id[0]));
await D.evaluate(() => ir('inicio')); await D.waitForTimeout(300); T('Inicio avisa por el enlace de quién llegó', /Llegó por el enlace de Andrea Prueba/.test(await D.textContent('#vista')));
await D.evaluate(id => verPedido(id), id[0]); await D.waitForTimeout(350); if (CAP) await D.screenshot({ path: CAP + '/dueno.png' });
T('Sin confirmar no cuenta para nadie', (await uno('SELECT COUNT(*) n FROM ventas')).n === 0); await D.click('[data-a=pa-ref-si]'); await D.waitForTimeout(1500);
let v = await uno('SELECT * FROM ventas'); T('Con un toque queda como venta de Andrea, sin duplicar el pedido', v && v.pedido_id === id[0] && v.canal === 'Página web' && v.elegible === 0 && await D.evaluate(() => S.pedidos.length) === 1, v);
await D.evaluate(async id => { cambia(id, p => { p.pagos.push({ id: uid(), monto: totalP(p), fecha: hoy(), metodo: 'Efectivo', nota: '' }); }); await paSinc(); }, id[0]); v = await uno('SELECT * FROM ventas'); T('Al pagarse completo suma a su comisión', v.elegible === Math.round(PZ.precio * 100), v);
await I.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await I.goto(SITIO + 'partners/'); await I.waitForSelector('.enlace'); await I.click('#abajo [data-id=ventas]'); T('Andrea la ve en sus ventas', /Clara Cliente/.test(await I.textContent('#vista')));
/* Ella la registró y además llegó por su enlace */
await I.evaluate(async c => { await fetch('/partners-api/partner/venta', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clave: 'doble', cliente: 'Dora Doble', tel: '6140000800', canal: 'WhatsApp', notas: '', items: [{ codigo: c, cantidad: 1 }] }) }); }, PZ.codigo);
const web = (n, i, t) => D.evaluate(async w => { recibePedidosWeb([w]); save(); await paSinc(); cerrar(); await new Promise(r => setTimeout(r, 400)); verPedido('w-' + w.id); await new Promise(r => setTimeout(r, 350)); }, { ...W[0], id: i, nombre: n, tel: t });
await web('Dora Doble', 'web-2', '6140000800'); await D.click('[data-a=pa-ref-si]'); await D.waitForSelector('#dialogo >> text=Ya la había registrado'); await D.click('#dialogo [type=submit]'); await D.waitForTimeout(1500);
const dd = (await L.db.prepare("SELECT * FROM ventas WHERE tel = '6140000800'").all()).results; T('Si ella ya la había registrado, se liga y no se cuenta doble', dd.length === 1 && dd[0].pedido_id === 'w-web-2', dd);
{ await D.evaluate(async w => { recibePedidosWeb([w, { ...w, id: 'web-6', tel: '6140000951', ref: 'cualquiera' }]); save(); cerrar(); await new Promise(r => setTimeout(r, 400)); verPedido('w-web-5'); await new Promise(r => setTimeout(r, 350)); }, { ...W[0], id: 'web-5', nombre: 'Nora Nombre', tel: '6140000950', ref: 'andrea' }); T('Un pedido marcado con el nombre en vez del código también se reconoce', /Llegó por el enlace de Andrea Prueba/.test(await D.textContent('.nota')) && await D.isVisible('[data-a=pa-ref-si]')); T('Una marca que no es de nadie se ignora', await D.evaluate(() => !refPorConfirmar(pedidoDe('w-web-6')))); await D.evaluate(() => cerrar()); }
await web('Nico No', 'web-3', '6140000900'); await D.click('[data-a=pa-ref-no]'); await D.waitForTimeout(400); await D.evaluate(() => verPedido('w-web-3')); await D.waitForTimeout(300); T('"No es suya" lo deja sin comisión, y se puede asignar después', !await D.isVisible('[data-a=pa-ref-si]') && await D.isVisible('[data-a=pa-asignar]') && !await uno("SELECT 1 x FROM ventas WHERE pedido_id = 'w-web-3'"));
await D.evaluate(async id => { await paManda('partner-estado', { id, activo: false }); await paSinc(); }, xA.id); await carga(C, q); T('Al suspenderla, su enlace vuelve a mandar todo a DARÉ', await todosA(C, DARE) && !await C.isVisible('#socio')); const s = await pide(C, q, 'Sol Suspenso', '6140001000'); T('Y ya no marca los pedidos', !('ref' in s.reg) && s.wa.includes(DARE));
await web('Tere Tarde', 'web-4', '6140001100'); T('Un pedido marcado de una cuenta suspendida no se confirma con un toque', !await D.isVisible('[data-a=pa-ref-si]') && /no está activa/.test(await D.textContent('.nota')));
T('Sin errores de JavaScript ni de seguridad de contenido', !errores.length, errores); T('Nada salió hacia Google ni WhatsApp', !L.log.some(x => /script\.google|wa\.me/.test(x)), L.log.filter(x => /google|wa\.me/.test(x)));
console.log('\n' + ok + ' bien, ' + fallas.length + ' con falla' + (fallas.length ? ': ' + fallas.join(' | ') : '')); await b.close(); await L.cierra(); process.exit(fallas.length ? 1 : 0);
