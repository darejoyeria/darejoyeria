/* Conexión con la hoja de Google (Apps Script).
   Orden: primero se guarda en el aparato y después se manda. Si falla, el dato sigue aquí y se reintenta.
   Dos formas de entrar: el link con clave (como siempre) o una sesión con contraseña comprobada en el servidor. */
'use strict';
const SY = { t: 0, curso: false, otra: false, web: false, sinSoporte: false, error: '', espera: 0 };

function sesion() { try { return JSON.parse(localStorage.getItem(KEY_SESION)); } catch (e) { return null; } }
function ponSesion(x) { try { x ? localStorage.setItem(KEY_SESION, JSON.stringify(x)) : localStorage.removeItem(KEY_SESION); } catch (e) {} }
const conectado = () => !DEMO && !!(sesion() || S.ajustes.webUrl);
const urlLimpia = u => u.split('?')[0];
const claveDe = u => { const m = /[?&]k=([^&]+)/.exec(u || ''); return m ? decodeURIComponent(m[1]) : ''; };

function apiLee(q) {
  const s = sesion(), u = s ? s.url + '?s=' + encodeURIComponent(s.token) : S.ajustes.webUrl;
  return fetch(u + (u.includes('?') ? '&' : '?') + q + '&t=' + Date.now(), { cache: 'no-store' }).then(r => r.json()).then(d => {
    if (d && d.error === 'sesion') { ponSesion(null); throw new Error('Tu sesión se cerró. Entra otra vez en Configuración'); }
    if (d && d.error) throw new Error('La hoja no aceptó el acceso. Revisa el link en Configuración');
    return d;
  });
}
function apiManda(obj) {
  const s = sesion(), u = s ? s.url : (obj.url || S.ajustes.webUrl); delete obj.url;
  if (s) obj.s = s.token; else if (!obj.k) obj.k = claveDe(u);
  return fetch(urlLimpia(u), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(obj) }).then(r => r.text());
}
const errRed = e => e && e.message && !/fetch|network|load failed|JSON|token/i.test(e.message) ? e.message : 'No se pudo hablar con tu hoja. Se intentará otra vez';

/* Pedidos nuevos de la página */
function sincWeb(manual) {
  if (!conectado()) return Promise.resolve(); if (!navigator.onLine) { if (manual) toast('Sin internet'); return Promise.resolve(); }
  if (SY.web) return Promise.resolve(); SY.web = true;
  return apiLee('desde=' + Math.max(0, (S.web.ultimo || 0) - 864e5)).then(d => {
    const n = recibePedidosWeb(d.pedidos || []);
    S.web.revisado = new Date().toISOString(); SY.error = ''; n ? save() : escribe();
    if (n) { toast(n === 1 ? '1 pedido nuevo de la página' : n + ' pedidos nuevos de la página'); render(); } else if (manual) toast('Sin pedidos nuevos');
  }).catch(e => { SY.error = errRed(e); if (manual) toast(SY.error); }).then(() => { SY.web = false; pintaEstado(); });
}
/* Cada pedido de la hoja entra una sola vez: por su id en web.ids y, además, por el campo web del pedido */
function recibePedidosWeb(L) {
  let n = 0;
  L.forEach(w => {
    const t = Date.parse(w.fecha) || 0; if (t > S.web.ultimo) S.web.ultimo = t;
    if (S.web.ids[w.id] || S.pedidos.some(p => p.web === w.id)) { S.web.ids[w.id] = 1; return; }
    S.web.ids[w.id] = 1; n++;
    const f = new Date(t || Date.now()), h = hora(pad(f.getHours()) + ':' + pad(f.getMinutes()));
    const items = (w.items || []).map(i => { const q = Math.max(1, +i.q || 1), pr = i.pr == null ? 0 : num(i.pr) * q; return { codigo: i.c || '', nombre: (q > 1 ? q + '× ' : '') + (i.n || '') + (i.t ? ' (talla ' + i.t + ')' : ''), material: i.m || '', tipo: i.tp || '', precio: pr, costo: costoDe(pr, i.m, i.tp) }; });
    S.pedidos.push({ id: 'w-' + w.id, u: t || 1, web: w.id, nuevo: true, cliente: String(w.nombre || 'Cliente de la página'), tel: String(w.tel || ''), origen: 'Página web', items, pagos: [], descuento: 0, entrega: { fecha: '', hora: '', tipo: 'domicilio', lugar: '' }, notas: 'Pidió desde la página el ' + pd(ymd(f)).getDate() + ' de ' + MES[f.getMonth()] + ' a las ' + h, estado: '', creado: ymd(f) });
    if (/^(DARE\d{3,6}|[a-z][a-z0-9-]{2,29})$/.test(w.ref || '')) S.pedidos[S.pedidos.length - 1].ref = w.ref; // llegó por el enlace de un Partner; falta que lo confirmes
    if (juntaNuevo(S.pedidos[S.pedidos.length - 1])) return; // su teléfono ya es de un cliente
    const k = llaveCli(w.nombre);
    if (k && !S.clientes.some(c => llaveCli(c.nombre) === k)) S.clientes.push({ id: uid(), u: t || 1, nombre: String(w.nombre), tel: String(w.tel || ''), notas: '', creado: ymd(f) });
  });
  return n;
}

/* Tus datos entre aparatos */
function pideSinc() { if (DEMO) return; clearTimeout(SY.t); SY.t = setTimeout(sincDatos, 2500); }
function sincDatos(manual) {
  if (!conectado() || !navigator.onLine || (SY.sinSoporte && !manual)) { if (manual) toast(conectado() ? 'Sin internet' : 'Primero conecta tu hoja'); return Promise.resolve(); }
  if (SY.curso) { SY.otra = true; return Promise.resolve(); }
  SY.curso = true; pintaEstado(); let cambioLocal = false;
  return apiLee('datos=1').then(d => {
    if (!d || !('datos' in d)) { SY.sinSoporte = true; throw new Error('Tu hoja todavía no guarda copias entre aparatos. Falta pegar el Apps Script nuevo'); }
    SY.sinSoporte = false;
    const remoto = d.datos ? JSON.parse(d.datos) : paquete({}), local = paquete(S), M = mezcla(local, remoto);
    cambioLocal = firma(M) !== firma(local);
    if (cambioLocal) { aplicaPaquete(M); escribe(); }
    if (firma(M) !== firma(remoto) || !d.datos) return apiManda({ guardar: JSON.stringify(M) }).then(t => { if (!t.includes('guardado')) throw new Error('La hoja no confirmó que guardó'); });
  }).then(() => { S.sinc = new Date().toISOString(); SY.error = ''; SY.espera = 0; escribe(); if (cambioLocal) render(); if (manual) toast(cambioLocal ? 'Datos actualizados' : 'Todo al día'); })
    .catch(e => { SY.error = errRed(e); if (manual) toast(SY.error); if (!SY.sinSoporte) { SY.espera = Math.min(300, (SY.espera || 10) * 2); clearTimeout(SY.t); SY.t = setTimeout(sincDatos, SY.espera * 1000); } })
    .then(() => { SY.curso = false; pintaEstado(); if (SY.otra) { SY.otra = false; pideSinc(); } });
}
function estadoConexion() {
  if (DEMO) return { k: 'demo', t: S.demo ? 'Datos de prueba' : 'Tu respaldo, solo en este navegador', m: 'La demostración no se conecta con tu hoja' };
  if (!conectado()) return { k: 'mal', t: 'Sin conectar', m: 'Tus datos están solo en este aparato' };
  if (!navigator.onLine) return { k: 'sin', t: 'Sin internet', m: 'Todo se guarda aquí y se sincroniza al volver' };
  if (SY.curso) return { k: 'va', t: 'Sincronizando…', m: '' };
  if (SY.error) return { k: 'mal', t: SY.sinSoporte ? 'Sin copia entre aparatos' : 'Falta sincronizar', m: SY.error };
  return S.sinc ? { k: 'ok', t: 'Sincronizado', m: cuando(S.sinc) } : { k: 'sin', t: 'Aún sin sincronizar', m: '' };
}
function pintaEstado() { const e = estadoConexion(); if (DEMO) { const z = $('.cinta span'); if (z) z.textContent = S.demo ? ' con datos de prueba' : ' con tu respaldo'; } $all('[data-estado]').forEach(x => { x.className = 'estado ' + e.k; x.innerHTML = '<i></i><span>' + esc(e.t) + '</span>'; x.title = e.m; }); const c = $('#estado-largo'); if (c) c.textContent = e.t + (e.m ? '. ' + e.m : ''); }

/* Visitas: la hoja nueva manda hasta 180 días; la anterior, 15 */
function leeStats() { try { return JSON.parse(localStorage.getItem(KEY_STATS)); } catch (e) { return null; } }
function cargarStats() {
  if (!conectado() || !navigator.onLine) return Promise.resolve(false);
  return apiLee('stats=1&dias=180').then(d => { if (d.hoy == null) throw new Error('Tu hoja todavía no cuenta visitas'); d.leido = new Date().toISOString(); try { localStorage.setItem(KEY_STATS, JSON.stringify(d)); } catch (e) {} return true; });
}
