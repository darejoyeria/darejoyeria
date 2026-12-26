/* Daré Partners: portal del colaborador. Muestra lo que manda el servidor; no calcula ni decide comisiones. */
import { $, $$, esc, num, pesos, nomMes, may, fecha, hora, plural, coincide, wa, clave, pide, manda, llave, aviso, abre, cierra, ico, campo, boton, opciones, pestanas, vacio } from './base.js';
import { ESTADOS, CANALES, SEGUIMIENTO, CLASES, claseDe, centavos, suma, mueveMes } from './reglas.js';
import { cat, cargaCatalogo, precio, vendible, fotos } from './catalogo.js';
import { SITIO } from './red.js';
import { tarjetaInstalar, descargar, luego, preparaInstalar } from './instalar.js';

let D = null, vista = 'inicio', sub = { ventas: 'ventas', comisiones: 'mes' }, F = { q: '', tipo: '', n: 24 }, venta = null, token = '', invitado = null;
const SECCIONES = { inicio: 'Inicio', ventas: 'Ventas', catalogo: 'Catálogo', comisiones: 'Comisiones', perfil: 'Perfil' };
const BORRADOR = 'dare_partners_borrador';
const nivel = (k, t) => '<span class="nivel n-' + esc(k) + '">' + esc(t) + '</span>';
const chip = e => '<span class="chip e-' + e + '">' + ESTADOS[e] + '</span>';

/* ───── Entrada ───── */
const marca = '<div class="marca">Daré<span>Partners</span></div>';
function pintaEntrar(error) {
  document.body.className = 'fuera'; $('#abajo').hidden = true;
  $('#vista').innerHTML = '<div class="puerta">' + marca + '<form id="f-entrar"><h1>Entra a tu cuenta</h1>' + campo('Usuario', '<input name="usuario" required autocapitalize="off" autocomplete="username" spellcheck="false">') + campo('Contraseña', '<input name="pass" type="password" required autocomplete="current-password">') + '<p class="err" role="alert">' + esc(error || '') + '</p><button class="btn pri">Entrar</button><p class="chico">¿Olvidaste tu contraseña? Pídele a DARÉ un enlace nuevo.</p></form></div>';
}
function pintaActivar() {
  document.body.className = 'fuera'; $('#abajo').hidden = true;
  $('#vista').innerHTML = '<div class="puerta">' + marca + (invitado ? '<form id="f-activar"><h1>Hola, ' + esc(invitado.nombre.split(' ')[0]) + '</h1><p>Tu código es <b>' + esc(invitado.codigo) + '</b> y tu usuario es <b>' + esc(invitado.usuario) + '</b>. Crea tu contraseña para empezar.</p><input type="text" name="usuario" autocomplete="username" value="' + esc(invitado.usuario) + '" hidden>' + campo('Contraseña nueva', '<input name="pass" type="password" required minlength="8" autocomplete="new-password">', 'Al menos 8 caracteres.') + campo('Escríbela otra vez', '<input name="pass2" type="password" required autocomplete="new-password">') + '<p class="err" role="alert"></p><button class="btn pri">Crear contraseña y entrar</button></form>' : '<div class="tarjeta"><h1>Este enlace ya no sirve</h1><p>Ya se usó o pasaron más de 3 días. Pídele uno nuevo a DARÉ.</p>' + boton('a-entrar', 'Ya tengo contraseña', null, 'pri') + '</div>') + '</div>';
}
const aparato = () => /iPhone/.test(navigator.userAgent) ? 'iPhone' : /iPad/.test(navigator.userAgent) ? 'iPad' : /Android/.test(navigator.userAgent) ? 'Android' : 'Computadora';
async function envia(f, tarea) { const b = $('button:not([type=button])', f), e = $('.err', f), t = b.textContent; if (b.disabled) return; b.disabled = true; b.textContent = 'Un momento…'; e.textContent = ''; try { await tarea(); } catch (x) { if (x.codigo === 'sesion') return sale(x.message); if (f.isConnected) e.textContent = x.message; } if (b.isConnected) { b.disabled = false; b.textContent = t; } }
const sale = m => { D = null; cierra(); pintaEntrar(m); };

/* ───── Datos ───── */
async function trae() { D = await pide('GET', 'tablero'); }
async function refresca() { try { await trae(); if ($('#hoja').hidden && !$('#vista form :focus') && document.activeElement.id !== 'cat-q') pinta(); } catch (e) { if (e.codigo === 'sesion') sale(e.message); } }
async function abrePortal() { await trae(); vista = 'inicio'; pinta(); cargaCatalogo(D.clases).then(() => { if (vista !== 'perfil') pinta(); }); }

function pinta() {
  if (!D) return; document.body.className = 'v-' + vista; const n = $('#abajo'); n.hidden = false;
  n.innerHTML = Object.keys(SECCIONES).map(k => '<button type="button" data-a="ve" data-id="' + k + '"' + (k === vista ? ' aria-current="page"' : '') + '>' + ico(k) + '<span>' + SECCIONES[k] + '</span></button>').join('');
  $('#vista').innerHTML = V[vista](); document.title = SECCIONES[vista] + ' | Daré Partners'; fotos($('#vista'));
}

/* ───── La cadena: cada eslabón es una parte del camino al nivel siguiente ───── */
function cadena() {
  const m = D.mes, i = D.niveles.findIndex(n => n.k === m.nivel.k), ini = i ? centavos(m.nivel.desde) : 0, fin = m.siguiente ? centavos(m.siguiente.desde) : 0, p = m.siguiente ? Math.max(0, Math.min(1, (m.facturacion - ini) / (fin - ini))) : 1, N = 15, ll = p * N;
  let o = ''; for (let k = 0; k < N; k++) { const x = 12 + k * 20, plano = k % 2, on = ll >= k + 1 ? 1 : ll > k ? .35 + .4 * (ll - k) : 0; o += (plano ? '<rect x="' + (x - 7) + '" y="12.500" width="24" height="5" rx="2.500"' : '<rect x="' + (x - 8) + '" y="6" width="26" height="18" rx="9"') + ' class="' + (on ? 'on' : '') + '"' + (on && on < 1 ? ' style="opacity:' + on.toFixed(2) + '"' : '') + '/>'; }
  return '<svg class="cadena" viewBox="1 0 312 30" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(p * 100) + '" aria-label="Avance al siguiente nivel">' + o + '</svg><div class="puntas"><span>' + esc(m.nivel.nombre) + '</span><span>' + (m.siguiente ? esc(m.siguiente.nombre) + ', ' + num(fin) : 'Nivel más alto') + '</span></div>';
}

/* ───── Mi enlace: la página de DARÉ con el WhatsApp del partner ───── */
const telBonito = t => t.replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3');
function miEnlace() {
  const p = D.perfil, txt = 'Hola, soy ' + p.nombre.split(' ')[0] + ', de DARÉ Joyería. Aquí puedes ver las piezas y hacer tu pedido conmigo:\n' + p.enlace;
  if (!p.tel) return '<section class="tarjeta enlace"><h2>Tu enlace para vender</h2><p>Escribe tu WhatsApp para activarlo. Ahí te van a escribir tus clientes.</p><form id="f-tel">' + campo('Tu WhatsApp', '<input name="tel" type="tel" inputmode="tel" autocomplete="tel-national" required placeholder="10 dígitos">') + '<p class="err" role="alert"></p><button class="btn pri">Activar mi enlace</button></form></section>';
  return '<section class="tarjeta enlace"><h2>Tu enlace para vender</h2><a class="url" target="_blank" rel="noopener" href="' + esc(p.enlace) + '">' + esc(p.enlace.replace('https://', '')) + '</a><p>Es la página de DARÉ con tu WhatsApp, <b>' + esc(telBonito(p.tel)) + '</b>. Compártelo y tus clientes te escriben a ti.</p><div class="acciones"><a class="btn pri" target="_blank" rel="noopener" href="' + esc(wa('', txt)) + '">' + ico('wa') + 'Compartir</a>' + boton('copia-enlace', 'Copiar enlace') + '</div><p class="chico">Lo que pidan desde tu enlace le llega marcado con tu código a DARÉ, que lo confirma. No tienes que registrarlo tú.</p>' + boton('ve', 'Cambiar mi número', 'perfil', 'link') + '</section>';
}

const V = {};
V.inicio = () => {
  const m = D.mes, p = D.perfil, ab = D.ventas.filter(v => ['pendiente', 'revision', 'esperando'].includes(v.estado));
  let o = '<section class="frente"><div class="quien">' + marca + '<span>' + esc(p.codigo) + '</span></div><h1>' + esc(p.nombre.split(' ').slice(0, 2).join(' ')) + '</h1><div class="nv">' + nivel(m.nivel.k, m.nivel.nombre) + '<span>Comisión ' + m.pct + '%</span></div><p class="et">Vendido en ' + nomMes(m.periodo) + '</p><p class="total">' + num(m.facturacion) + '</p>' + cadena() + '<p class="meta">' + (m.siguiente ? 'Te faltan <b>' + num(m.falta) + '</b> para alcanzar ' + esc(m.siguiente.nombre) + ' y ganar ' + m.siguiente.pct + '%.' : 'Ya ganas la comisión más alta en todo lo que vendas este mes.') + '</p></section>';
  o += tarjetaInstalar('inicio') + miEnlace() + '<section class="gana"><div><h2>Comisión acumulada</h2><p>Estimada. Se confirma en el corte del ' + fecha(m.cierra) + '.</p></div><b>' + pesos(m.total) + '</b></section><div class="acciones">' + boton('nueva-venta', ico('mas') + 'Registrar venta', null, 'pri') + boton('nuevo-prospecto', 'Nuevo prospecto') + '</div>';
  if (p.clabe === '') o += '<section class="tarjeta linea"><p>Agrega tu CLABE para recibir tus comisiones.</p>' + boton('ve', 'Agregar', 'perfil') + '</section>';
  D.enCorte.forEach(x => { o += '<section class="tarjeta"><h2>' + may(nomMes(x.periodo)) + ' está en revisión</h2><p>Vendiste ' + num(x.facturacion) + '. DARÉ está confirmando tu comisión estimada de ' + pesos(x.total) + '.</p></section>'; });
  o += '<section class="tarjeta"><h2>En camino</h2>' + (ab.length ? ab.slice(0, 4).map(fila).join('') + '<p class="chico">Suman a tu nivel cuando el cliente termina de pagar.</p>' : vacio('Nada pendiente', 'Cuando registres una venta, aquí verás cómo va.')) + '</section>';
  const T = D.topes, c = Object.keys(T).filter(k => D.clases.includes(k));
  return o + '<section class="tarjeta"><h2>Niveles</h2><ul class="niveles">' + D.niveles.map((n, i) => { const s = D.niveles[i + 1]; return '<li' + (n.k === m.nivel.k ? ' class="mio"' : '') + '>' + nivel(n.k, n.nombre) + '<span>' + n.desde.toLocaleString('es-MX') + (s ? ' a ' + (n.k === 'oro' || s.desde % 10 === 0 ? 'menos de ' + s.desde.toLocaleString('es-MX') : (s.desde - 1).toLocaleString('es-MX')) : ' en adelante') + '</span><b>' + n.pct + '%</b></li>'; }).join('') + '</ul><p class="chico">El porcentaje se aplica a todo lo que vendas en el mes. Cada mes empieza de cero.' + (c.length ? ' En ' + c.map(k => CLASES[k].toLowerCase() + ' la comisión máxima es ' + T[k] + '%').join('; en ') + '.' : '') + '</p></section>';
};

/* ───── Ventas y prospectos ───── */
const importe = v => v.elegible || v.autorizado;
const fila = v => '<button type="button" class="fila" data-a="ver-venta" data-id="' + esc(v.id) + '"><span class="tx"><b>' + esc(v.cliente) + '</b><small>Folio ' + v.folio + ', ' + fecha(v.creada) + '</small></span><span class="der"><b>' + pesos(importe(v)) + '</b>' + chip(v.estado) + '</span></button>';
V.ventas = () => '<header class="cab"><h1>' + (sub.ventas === 'ventas' ? 'Mis ventas' : 'Mis prospectos') + '</h1>' + (sub.ventas === 'ventas' ? boton('nueva-venta', 'Registrar', null, 'pri') : boton('nuevo-prospecto', 'Agregar', null, 'pri')) + '</header>' + pestanas('sub-ventas', [['ventas', 'Ventas'], ['prospectos', 'Prospectos']], sub.ventas) + '<section class="tarjeta">' + (sub.ventas === 'ventas' ? D.ventas.map(fila).join('') || vacio('Aún no registras ventas', 'Registra la primera cuando tu cliente elija su pieza.', boton('nueva-venta', 'Registrar venta', null, 'pri')) : D.prospectos.map(p => '<div class="fila"><button type="button" class="tx" data-a="ver-prospecto" data-id="' + esc(p.id) + '"><b>' + esc(p.nombre) + '</b><small>' + esc([SEGUIMIENTO[p.estado], p.interes].filter(Boolean).join(', ')) + '</small></button><a class="ic" target="_blank" rel="noopener" href="' + esc(wa(p.tel)) + '" aria-label="Escribir por WhatsApp">' + ico('wa') + '</a></div>').join('') || vacio('Sin prospectos', 'Guarda aquí a quien preguntó por una pieza, para darle seguimiento.')) + '</section>';
const QUE = { pendiente: 'DARÉ todavía no la revisa.', revision: 'DARÉ la está revisando.', esperando: 'Aprobada. Falta que el cliente termine de pagar.', pagada: 'Pagada completa. Ya suma a tu nivel.', entregada: 'Pagada y entregada.', cancelada: 'No suma a tu nivel.' };
function verVenta(id) {
  const v = D.ventas.find(x => x.id === id); if (!v) return;
  abre('Folio ' + v.folio, '<div class="linea">' + chip(v.estado) + '<span>' + fecha(v.creada) + ', ' + esc(v.canal) + '</span></div><p>' + (v.retenida && v.estado !== 'cancelada' ? 'Se cobró con descuento. DARÉ debe autorizarlo para que genere comisión.' : QUE[v.estado]) + (v.motivo ? ' ' + esc(v.motivo) + '.' : '') + '</p><h3>' + esc(v.cliente) + '</h3><p>' + esc(v.tel) + '</p><h3>Piezas</h3>' + v.items.map(i => '<div class="fila"><span class="mini"><img alt="" data-foto="' + esc(i.codigo.toUpperCase()) + '"></span><span class="tx"><b>' + esc(i.nombre) + '</b><small>' + esc(i.codigo) + (i.talla ? ', talla ' + esc(i.talla) : '') + ', ' + plural(i.cantidad, 'pieza', 'piezas') + '</small></span><b>' + pesos(i.precio * i.cantidad) + '</b></div>').join('') + '<div class="suma"><span>' + (v.elegible ? 'Suma a tu nivel en ' + nomMes(v.periodo) : 'Total') + '</span><b>' + pesos(importe(v)) + '</b></div>' + (v.notas ? '<h3>Notas</h3><p class="pre">' + esc(v.notas) + '</p>' : '') + (['pendiente', 'revision'].includes(v.estado) ? boton('retirar', 'Retirar esta venta', id, 'peli') : '')); fotos($('#panel'));
}
function formProspecto(p) {
  p = p || {}; abre(p.id ? 'Prospecto' : 'Nuevo prospecto', '<form id="f-prospecto" data-id="' + esc(p.id || '') + '">' + campo('Nombre', '<input name="nombre" required minlength="2" maxlength="80" value="' + esc(p.nombre) + '">') + campo('Teléfono', '<input name="tel" type="tel" inputmode="tel" required value="' + esc(p.tel) + '" placeholder="10 dígitos">') + campo('¿Qué le interesa?', '<input name="interes" maxlength="160" value="' + esc(p.interes) + '" placeholder="Anillo de plata talla 7">') + '<div class="dos">' + campo('Llegó por', '<select name="canal">' + opciones(CANALES, p.canal) + '</select>') + campo('Seguimiento', '<select name="estado">' + opciones(Object.entries(SEGUIMIENTO), p.estado) + '</select>') + '</div>' + campo('Notas', '<textarea name="notas" maxlength="500">' + esc(p.notas) + '</textarea>') + '<p class="err" role="alert"></p><button class="btn pri">Guardar prospecto</button></form>');
}

/* ───── Registrar venta ───── */
const guardaBorrador = () => { try { sessionStorage.setItem(BORRADOR, JSON.stringify(venta)); } catch {} };
function nuevaVenta(cod) {
  if (!venta) { try { venta = JSON.parse(sessionStorage.getItem(BORRADOR)); } catch {} }
  venta = venta || { clave: clave(), cliente: '', tel: '', canal: 'WhatsApp', notas: '', items: [] }; if (cod) agrega(cod); formVenta();
}
function agrega(cod) { const y = venta.items.find(i => i.codigo === cod); y ? y.cantidad++ : venta.items.push({ codigo: cod, cantidad: 1 }); guardaBorrador(); }
function formVenta() {
  abre('Registrar venta', '<form id="f-venta" autocomplete="off">' + campo('Cliente', '<input name="cliente" required minlength="2" maxlength="80" value="' + esc(venta.cliente) + '" placeholder="Nombre">') + '<div class="dos">' + campo('Teléfono', '<input name="tel" type="tel" inputmode="tel" required value="' + esc(venta.tel) + '" placeholder="10 dígitos">') + campo('Canal de venta', '<select name="canal">' + opciones(CANALES, venta.canal) + '</select>') + '</div><h3>Piezas</h3><div id="v-items"></div><input id="v-busca" type="search" placeholder="Buscar por código o nombre" aria-label="Agregar pieza"><div id="v-res"></div><div id="v-total"></div>' + campo('Notas', '<textarea name="notas" maxlength="500" placeholder="Fecha de entrega, grabado, detalles">' + esc(venta.notas) + '</textarea>') + '<p class="err" role="alert"></p><button class="btn pri">Enviar venta a DARÉ</button><p class="chico">DARÉ confirma el pago con el cliente. Tu comisión se suma cuando esté pagada completa.</p></form>'); pintaItems();
}
function pintaItems() {
  $('#v-items').innerHTML = venta.items.map((i, k) => { const x = cat.idx[i.codigo]; return '<div class="fila"><span class="mini"><img alt="" data-foto="' + esc(i.codigo) + '"></span><span class="tx"><b>' + esc(x ? x.p.nombre : i.codigo) + '</b><small>' + esc(i.codigo) + (x && x.v.talla ? ', talla ' + esc(x.v.talla) : '') + (x ? ', ' + pesos(centavos(precio(x.p, x.v))) : '') + '</small></span><span class="cant"><button type="button" data-a="cant" data-id="' + k + '" data-n="-1" aria-label="Quitar una">−</button><b>' + i.cantidad + '</b><button type="button" data-a="cant" data-id="' + k + '" data-n="1" aria-label="Agregar una">+</button></span></div>'; }).join('');
  const t = suma(venta.items, i => { const x = cat.idx[i.codigo]; return x ? centavos(precio(x.p, x.v)) * i.cantidad : 0; }); $('#v-total').innerHTML = venta.items.length ? '<div class="suma"><span>Precio autorizado</span><b>' + pesos(t) + '</b></div>' : ''; fotos($('#v-items'));
}
function buscaPieza(q) {
  const r = $('#v-res'); if (q.trim().length < 2) { r.innerHTML = ''; return; }
  const L = []; for (const c in cat.idx) { const { p, v } = cat.idx[c]; if ((p.tallas && p.tallas.length && v === p) || !vendible(p) || v.agotado) continue; if (coincide(c + ' ' + p.nombre, q)) { L.push(c); if (L.length > 7) break; } }
  r.innerHTML = L.map(c => { const { p, v } = cat.idx[c]; return '<button type="button" class="fila" data-a="pon" data-id="' + esc(c) + '"><span class="mini"><img alt="" data-foto="' + esc(c) + '"></span><span class="tx"><b>' + esc(p.nombre) + '</b><small>' + esc(c) + (v.talla ? ', talla ' + esc(v.talla) : '') + '</small></span><b>' + pesos(centavos(precio(p, v))) + '</b></button>'; }).join('') || '<p class="chico">' + (cat.listo ? 'No hay piezas disponibles con ese nombre o código.' : 'El catálogo todavía está cargando.') + '</p>'; fotos(r);
}

/* ───── Catálogo ───── */
function piezas() { const L = cat.L.filter(p => vendible(p) && (!F.tipo || (F.tipo[0] === '*' ? claseDe(p) === F.tipo.slice(1) : p.tipo === F.tipo)) && (!F.q || coincide(p.codigo + ' ' + p.nombre + ' ' + p.tipo, F.q))); if (!F.q && !F.tipo) L.sort((a, b) => (b.promo ? 1 : 0) - (a.promo ? 1 : 0)); return (L.length ? '<p class="chico">' + plural(L.length, 'pieza disponible', 'piezas disponibles') + '</p><div class="piezas">' + L.slice(0, F.n).map(p => '<button type="button" data-a="ver-pieza" data-id="' + esc(p.codigo.toUpperCase()) + '"><span class="foto"><img alt="" data-foto="' + esc(p.codigo.toUpperCase()) + '"></span><b>' + esc(p.nombre) + '</b><small>' + esc(p.codigo) + '</small><span>' + (p.tallas ? 'Desde ' : '') + pesos(centavos(precio(p))) + (p.promo ? ' <i>Promoción</i>' : '') + '</span></button>').join('') + '</div>' + (L.length > F.n ? boton('mas-piezas', 'Ver más piezas', null, 'ancho') : '') : vacio('No encontramos esa pieza', 'Prueba con otro nombre o con el código.')); }
V.catalogo = () => '<header class="cab"><h1>Mi catálogo</h1></header>' + (cat.listo ? '<div class="filtros"><input id="cat-q" type="search" placeholder="Buscar por nombre o código" aria-label="Buscar en el catálogo" value="' + esc(F.q) + '"><select id="cat-tipo" aria-label="Filtrar">' + opciones([['', 'Todo el catálogo']].concat(D.clases.filter(c => cat.L.some(p => claseDe(p) === c)).map(c => ['*' + c, CLASES[c]]), [...new Set(cat.L.map(p => p.tipo))].sort().map(t => [t, t])), F.tipo) + '</select></div><div id="cat-lista">' + piezas() + '</div>' : cat.error ? vacio('No se pudo abrir el catálogo', 'Revisa tu conexión.', boton('cat-otra', 'Intentar otra vez', null, 'pri')) : '<p class="espera">Abriendo el catálogo…</p>');
function verPieza(cod) {
  const { p } = cat.idx[cod], url = (D.perfil.tel ? D.perfil.enlace : SITIO) + '#pieza-' + p.codigo.toLowerCase(), txt = 'Mira esta pieza de DARÉ Joyería: ' + p.nombre + ', ' + pesos(centavos(precio(p))) + '.\n' + url + '\n\nTe atiende ' + D.perfil.nombre.split(' ')[0] + ', código ' + D.perfil.codigo + '.', T = (p.tallas || []).filter(t => !t.agotado);
  abre(esc(p.nombre), '<div class="grande"><img alt="' + esc(p.nombre) + '" data-foto="' + esc(cod) + '"></div><p class="precio">' + (T.length ? 'Desde ' : '') + pesos(centavos(precio(p))) + (p.promo ? ' <i>Promoción de hoy</i>' : '') + '</p><p>' + esc(p.descripcion || '') + '</p><p class="chico">' + esc([p.codigo, p.ley, p.peso, p.medidas].filter(Boolean).join(', ')) + '. Disponible sujeto a confirmación de DARÉ.</p>' + (T.length ? '<h3>Elige la talla</h3><div class="tallas">' + T.map(t => boton('vender', esc(t.talla), t.codigo.toUpperCase())).join('') + '</div>' : boton('vender', 'Registrar venta de esta pieza', cod, 'pri ancho')) + '<a class="btn ancho" target="_blank" rel="noopener" href="' + esc(wa('', txt)) + '">' + ico('wa') + 'Compartir por WhatsApp</a>' + boton('copia', 'Copiar mensaje', txt, 'ancho')); fotos($('#panel'));
}

/* ───── Comisiones y rendimiento ───── */
const pagado = p => suma(D.transferencias.filter(t => t.periodo === p), t => t.monto);
V.comisiones = () => {
  const m = D.mes, pend = suma(D.cortes, c => c.pagar - pagado(c.periodo)), rec = suma(D.transferencias, t => t.monto); let o = '<header class="cab"><h1>' + (sub.comisiones === 'mes' ? 'Mis comisiones' : 'Mi rendimiento') + '</h1></header>' + pestanas('sub-comisiones', [['mes', 'Comisiones'], ['rendimiento', 'Rendimiento']], sub.comisiones);
  if (sub.comisiones === 'rendimiento') return o + rendimiento();
  o += '<section class="tarjeta"><h2>' + may(nomMes(m.periodo)) + ', estimada</h2><div class="cuenta"><div><span>' + m.pct + '% de ' + num(m.facturacion) + '</span><b>' + pesos(m.comision) + '</b></div>' + (m.ajustes ? '<div><span>Ajustes</span><b>' + pesos(m.ajustes) + '</b></div>' : '') + (m.saldo_ant ? '<div><span>Saldo del mes anterior</span><b>' + pesos(m.saldo_ant) + '</b></div>' : '') + '<div class="t"><span>Acumulado</span><b>' + pesos(m.total) + '</b></div></div><p class="chico">Se confirma en el corte del ' + fecha(m.cierra) + '. Cuenta lo que esté pagado antes de las ' + hora(m.hora) + '; lo demás pasa al mes siguiente.</p></section>';
  o += '<div class="par"><section class="tarjeta"><h2>Por recibir</h2><b class="cifra">' + pesos(pend) + '</b></section><section class="tarjeta"><h2>Recibido</h2><b class="cifra">' + pesos(rec) + '</b></section></div><section class="tarjeta"><h2>Meses anteriores</h2>' + (D.cortes.map(c => { const f = c.pagar - pagado(c.periodo); return '<div class="fila"><span class="tx"><b>' + may(nomMes(c.periodo)) + '</b><small>' + esc(c.nivel) + ' ' + c.pct + '% de ' + num(c.facturacion) + (c.ajustes + c.saldo_ant ? ', ajustes ' + pesos(c.ajustes + c.saldo_ant) : '') + '</small></span><span class="der"><b>' + pesos(c.pagar) + '</b><span class="chip ' + (f <= 0 ? 'e-pagada' : 'e-esperando') + '">' + (!c.pagar ? 'Sin pago' : f <= 0 ? 'Pagado' : 'Por recibir') + '</span></span></div>'; }).join('') || vacio('Aún no hay cortes', 'Tu primera comisión definitiva aparecerá al cerrar el mes.')) + '</section>';
  o += '<section class="tarjeta"><h2>Transferencias</h2>' + (D.transferencias.map(t => '<div class="fila"><span class="tx"><b>' + pesos(t.monto) + '</b><small>' + fecha(t.fecha) + ', ' + esc(t.banco) + ', ref. ' + esc(t.referencia) + '</small></span>' + (t.comprobante ? boton('comprobante', 'Ver', t.id) : '') + '</div>').join('') || vacio('Sin transferencias', 'Aquí quedará cada pago con su referencia.')) + '</section>';
  return o + (D.ajustes.length ? '<section class="tarjeta"><h2>Ajustes</h2>' + D.ajustes.map(a => '<div class="fila"><span class="tx"><b>' + esc(a.motivo) + '</b><small>' + may(nomMes(a.periodo)) + '</small></span><b>' + pesos(a.monto) + '</b></div>').join('') + '</section>' : '');
};
function rendimiento() {
  const M = {}; D.cortes.forEach(c => { M[c.periodo] = c.facturacion; }); D.enCorte.forEach(c => { M[c.periodo] = c.facturacion; }); M[D.mes.periodo] = D.mes.facturacion;
  const k = Object.keys(M).sort(), L = []; for (let p = k[0]; p <= D.mes.periodo; p = mueveMes(p, 1)) L.push([p, M[p] || 0]); const max = Math.max(1, ...L.map(x => x[1])), mejor = L.slice().sort((a, b) => b[1] - a[1])[0];
  return '<section class="frente corta"><p class="et">Vendido en ' + nomMes(D.mes.periodo) + '</p><p class="total">' + num(D.mes.facturacion) + '</p>' + cadena() + (D.mes.siguiente ? '<p class="meta">Te faltan <b>' + num(D.mes.falta) + '</b> para alcanzar ' + esc(D.mes.siguiente.nombre) + '.</p>' : '') + '</section><section class="tarjeta"><h2>Mejor mes</h2>' + (mejor[1] ? '<b class="cifra">' + num(mejor[1]) + '</b><p>' + may(nomMes(mejor[0])) + (mejor[0] === D.mes.periodo ? ', y todavía sigue' : '') + '</p>' : '<p>Lo sabrás con tu primera venta pagada.</p>') + '</section><section class="tarjeta"><h2>Mes por mes</h2><div class="barras">' + L.slice(-12).reverse().map(([p, v]) => '<div><span>' + may(nomMes(p)) + '</span><b>' + num(v) + '</b><i><u style="width:' + v / max * 100 + '%"></u></i></div>').join('') + '</div></section>';
}

/* ───── Perfil ───── */
V.perfil = () => { const p = D.perfil; return '<header class="cab"><h1>Mi perfil</h1></header><section class="tarjeta"><h2>' + esc(p.nombre) + '</h2><div class="cuenta"><div><span>Tu código</span><b>' + esc(p.codigo) + '</b></div><div><span>Usuario</span><b>' + esc(p.usuario) + '</b></div></div></section>' + tarjetaInstalar('perfil') + '<form id="f-perfil"><section class="tarjeta"><h2>Contacto</h2>' + campo('WhatsApp', '<input name="tel" type="tel" inputmode="tel" value="' + esc(p.tel) + '">', 'Aquí te escriben los clientes que entran con tu enlace.') + campo('Correo', '<input name="correo" type="email" autocomplete="email" value="' + esc(p.correo) + '">') + campo('Ciudad', '<input name="ciudad" value="' + esc(p.ciudad) + '">') + '</section><section class="tarjeta"><h2>Dónde recibes tus comisiones</h2>' + campo('Banco', '<input name="banco" value="' + esc(p.banco) + '">') + campo('Titular de la cuenta', '<input name="titular" value="' + esc(p.titular) + '">') + campo('CLABE', '<input name="clabe" inputmode="numeric" autocomplete="off" placeholder="' + (p.clabe ? 'Guardada: ' + esc(p.clabe) : '18 dígitos') + '">', p.clabe ? 'Escríbela solo si quieres cambiarla.' : 'Revísala bien: ahí llegará tu dinero.') + '<p class="err" role="alert"></p><button class="btn pri">Guardar perfil</button></section></form><section class="tarjeta"><h2>Cuenta</h2><div class="acciones">' + boton('clave', 'Cambiar contraseña') + boton('salir', 'Cerrar sesión') + '</div>' + boton('salir-todas', 'Cerrar sesión en todos mis aparatos', null, 'link') + '</section>'; };

/* ───── Acciones ───── */
const A = {
  cierra: () => cierra(), 've': id => { vista = id; cierra(); pinta(); scrollTo(0, 0); refresca(); }, 'a-entrar': () => { token = ''; pintaEntrar(); },
  'sub-ventas': id => { sub.ventas = id; pinta(); }, 'sub-comisiones': id => { sub.comisiones = id; pinta(); },
  'nueva-venta': () => nuevaVenta(), 'ver-venta': verVenta, 'nuevo-prospecto': () => formProspecto(), 'ver-prospecto': id => formProspecto(D.prospectos.find(p => p.id === id)),
  pon: id => { agrega(id); $('#v-busca').value = ''; $('#v-res').innerHTML = ''; pintaItems(); }, vender: id => nuevaVenta(id),
  cant: (id, b) => { const i = venta.items[+id]; i.cantidad += +b.dataset.n; if (i.cantidad < 1) venta.items.splice(+id, 1); else if (i.cantidad > 20) i.cantidad = 20; guardaBorrador(); pintaItems(); },
  retirar: async (id, b) => { if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = 'Toca otra vez para retirarla'; return; } await manda('venta-retirar', { id }); await trae(); cierra(); pinta(); aviso('Venta retirada'); },
  'ver-pieza': verPieza, 'mas-piezas': () => { F.n += 24; $('#cat-lista').innerHTML = piezas(); fotos($('#cat-lista')); }, 'cat-otra': async () => { await cargaCatalogo(D.clases); pinta(); },
  descargar: () => descargar(D.perfil.usuario), 'descargar-luego': luego,
  copia: async id => { try { await navigator.clipboard.writeText(id); aviso(/^https:\S+$/.test(id) ? 'Dirección copiada' : 'Mensaje copiado'); } catch { aviso('No se pudo copiar'); } },
  'copia-enlace': async () => { try { await navigator.clipboard.writeText(D.perfil.enlace); aviso('Enlace copiado'); } catch { aviso('Mantén presionado el enlace para copiarlo'); } },
  comprobante: async id => { const r = await pide('GET', 'comprobante?id=' + encodeURIComponent(id)); abre('Comprobante', '<img class="comp" alt="Comprobante de la transferencia" src="' + esc(r.imagen) + '">'); },
  clave: () => abre('Cambiar contraseña', '<form id="f-clave"><input type="text" autocomplete="username" value="' + esc(D.perfil.usuario) + '" hidden>' + campo('Contraseña actual', '<input name="a" type="password" required autocomplete="current-password">') + campo('Contraseña nueva', '<input name="b" type="password" required minlength="8" autocomplete="new-password">', 'Al menos 8 caracteres.') + '<p class="err" role="alert"></p><button class="btn pri">Cambiar contraseña</button></form>'),
  salir: async () => { await manda('salir', {}); try { sessionStorage.removeItem(BORRADOR); } catch {} venta = null; sale(''); }, 'salir-todas': async () => { await manda('salir', { todas: true }); venta = null; sale(''); }
};
document.addEventListener('click', async e => { if (e.target.id === 'hoja') return cierra(); const b = e.target.closest('[data-a]'); if (!b || !Object.hasOwn(A, b.dataset.a)) return; try { await A[b.dataset.a](b.dataset.id, b); } catch (x) { x.codigo === 'sesion' ? sale(x.message) : aviso(x.message); } });
const datos = f => Object.fromEntries(Array.from(new FormData(f), ([k, v]) => [k, String(v).trim()]));
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, d = datos(f), pass = f.pass && f.pass.value;
  if (f.id === 'f-entrar') envia(f, async () => { await manda('entrar', { usuario: d.usuario, llave: await llave(d.usuario, pass), aparato: aparato() }); await abrePortal(); });
  if (f.id === 'f-activar') envia(f, async () => { if (pass !== f.pass2.value) throw new Error('Las contraseñas no coinciden'); if (pass.length < 8) throw new Error('Usa al menos 8 caracteres'); await manda('activar', { token, llave: await llave(invitado.usuario, pass), aparato: aparato() }); token = ''; await abrePortal(); });
  if (f.id === 'f-venta') envia(f, async () => { if (!venta.items.length) throw new Error('Agrega al menos una pieza'); const r = await manda('venta', { clave: venta.clave, cliente: d.cliente, tel: d.tel, canal: d.canal, notas: d.notas, items: venta.items }); venta = null; try { sessionStorage.removeItem(BORRADOR); } catch {} await trae(); cierra(); vista = 'ventas'; sub.ventas = 'ventas'; pinta(); aviso('Venta enviada. Folio ' + r.folio); });
  if (f.id === 'f-prospecto') envia(f, async () => { await manda('prospecto', Object.assign(d, f.dataset.id ? { id: f.dataset.id } : {})); await trae(); cierra(); vista = 'ventas'; sub.ventas = 'prospectos'; pinta(); aviso('Prospecto guardado'); });
  if (f.id === 'f-tel') envia(f, async () => { if (!d.tel) throw new Error('Escribe tu WhatsApp'); await manda('perfil', Object.assign({}, D.perfil, { tel: d.tel, clabe: '' })); await trae(); pinta(); aviso('Tu enlace ya está activo'); });
  if (f.id === 'f-perfil') envia(f, async () => { await manda('perfil', d); await trae(); pinta(); aviso('Perfil guardado'); });
  if (f.id === 'f-clave') envia(f, async () => { if (f.b.value.length < 8) throw new Error('Usa al menos 8 caracteres'); await manda('clave', { actual: await llave(D.perfil.usuario, f.a.value), nueva: await llave(D.perfil.usuario, f.b.value) }); cierra(); aviso('Contraseña cambiada'); });
});
let tq; document.addEventListener('input', e => { const t = e.target; if (t.id === 'v-busca') { clearTimeout(tq); tq = setTimeout(() => t.isConnected && buscaPieza(t.value), 160); } else if (t.id === 'cat-q') { F.q = t.value; F.n = 24; clearTimeout(tq); tq = setTimeout(() => { const l = $('#cat-lista'); if (l) { l.innerHTML = piezas(); fotos(l); } }, 160); } else if (venta && t.form && t.form.id === 'f-venta' && t.name) { venta[t.name] = t.value; guardaBorrador(); } });
document.addEventListener('change', e => { if (e.target.id === 'cat-tipo') { F.tipo = e.target.value; F.n = 24; const l = $('#cat-lista'); l.innerHTML = piezas(); fotos(l); } });
document.addEventListener('keydown', e => { if ($('#hoja').hidden) return; if (e.key === 'Escape') cierra(); if (e.key === 'Tab') { const L = $$('button,input:not([hidden]),select,textarea,a[href]', $('#panel')).filter(x => !x.disabled && x.offsetParent), a = L[0], z = L[L.length - 1]; if (e.shiftKey && (document.activeElement === a || document.activeElement === $('#panel'))) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && D) refresca(); });
setInterval(() => { if (!document.hidden && D) refresca(); }, 45000);

/* ───── Arranque ───── */
export async function arranca() {
  const m = /^#activar=([0-9a-f]{48})$/.exec(location.hash);
  if (m) { token = m[1]; history.replaceState(null, '', location.pathname); invitado = await manda('invitacion', { token }).catch(() => null); return pintaActivar(); }
  try { await abrePortal(); } catch (e) { pintaEntrar(e.codigo === 'sesion' ? '' : e.message); }
}
preparaInstalar(() => { if (D && $('#hoja').hidden && !$('#vista form :focus')) pinta(); });
arranca();
