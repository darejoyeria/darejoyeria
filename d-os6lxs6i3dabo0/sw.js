/* Daré Dueño: funciona sin internet.
   La app completa se sirve de UNA versión guardada, para no mezclar archivos viejos y nuevos.
   Al publicar cambios hay que subir el número de C. */
var C = 'dare-dueno-v9', F = 'dare-dueno-fotos';
var SHELL = ['./', './index.html', './manifest.json', './icono-180.png', './icono-192.png', './css/estilo.css', './cupon-fidelidad.jpg', './cupon-fidelidad-250.jpg'].concat(
  ['config', 'util', 'datos', 'calculos', 'catalogo', 'ui', 'graficas', 'respaldo', 'sinc', 'calendario', 'candado', 'partners-red', 'partners-datos', 'cupones', 'repetidos', 'vistas/inicio', 'vistas/pedidos', 'vistas/agenda', 'vistas/clientes', 'vistas/productos', 'vistas/finanzas', 'vistas/partners', 'vistas/web', 'vistas/config', 'app'].map(function (x) { return './js/' + x + '.js'; }));
var URLS = SHELL.map(function (x) { return new URL(x, location.href).href; });
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(C).then(function (c) { return c.addAll(SHELL.map(function (x) { return new Request(x, { cache: 'reload' }); })); }).then(function () { return self.skipWaiting(); }));
});
/* Al actualizar se conservan catálogo, fotos y letras que ya estaban guardadas */
self.addEventListener('activate', function (e) {
  e.waitUntil(Promise.all([caches.keys(), caches.open(F)]).then(function (r) {
    return Promise.all(r[0].filter(function (k) { return k !== C && k !== F && k.indexOf('dare-dueno') === 0; }).map(function (k) {
      return caches.open(k).then(function (v) { return v.keys().then(function (ks) { return Promise.all(ks.filter(function (q) { return URLS.indexOf(q.url) < 0; }).map(function (q) { return v.match(q).then(function (m) { return r[1].put(q, m); }); })); }); }).then(function () { return caches.delete(k); });
    }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request; if (req.method !== 'GET') return;
  var u = new URL(req.url), mio = u.origin === location.origin; u.search = ''; u.hash = ''; var k = u.href;
  if (req.mode === 'navigate') { e.respondWith(caches.open(C).then(function (c) { return c.match(URLS[0]); }).then(function (m) { return m || fetch(req); })); return; }
  if (mio && URLS.indexOf(k) >= 0) { e.respondWith(caches.open(C).then(function (c) { return c.match(k); }).then(function (m) { return m || fetch(req); })); return; }
  if (mio && /\/productos\.json$/.test(u.pathname)) { /* primero internet; si no hay, lo guardado */
    e.respondWith(caches.open(F).then(function (c) { return fetch(req, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; c.put(k, r.clone()); return r; }).catch(function () { return c.match(k).then(function (m) { return m || Response.error(); }); }); })); return; }
  var letra = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname), clave = letra ? req.url : k;
  if (letra || (mio && /\/(t|p|b|fotos)\//.test(u.pathname))) /* lo guardado al instante y se actualiza por detrás */
    e.respondWith(caches.open(F).then(function (c) { return c.match(clave).then(function (m) { var red = fetch(req).then(function (r) { if (r && (r.ok || r.type === 'opaque')) c.put(clave, r.clone()); return r; }).catch(function () { return m || Response.error(); }); if (m) e.waitUntil(red); return m || red; }); }));
});
