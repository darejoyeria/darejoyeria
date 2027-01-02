/* Clientes: CRM */
'use strict';
let cliF = { v: 'todos', q: '', o: 'nombre' };
const CLI_F = { todos: () => true, frecuentes: x => x.frec, nuevos: x => x.nuevo, deben: x => x.debe > 0, seguimiento: x => !!x.seg, codigo: x => cuponesDe({ cliente: x.nombre, tel: x.tel }).some(p => estadoCupon(p).k === 'ok') };
const inicial = n => esc((n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase());
function listaCli() {
  const L = listaClientes().filter(CLI_F[cliF.v]).filter(x => !cliF.q || coincide([x.nombre, x.tel, x.c.pref, x.c.notas].join(' '), cliF.q));
  if (cliF.o === 'compra') L.sort((a, b) => b.comp - a.comp); if (cliF.o === 'reciente') L.sort((a, b) => b.ultima.localeCompare(a.ultima));
  if (!L.length) return '<section class="card">' + vacio(cliF.q ? 'Nadie coincide con “' + esc(cliF.q) + '”' : cliF.v === 'todos' ? 'Aún no tienes clientes' : 'Nadie en esta lista', cliF.v === 'todos' && !cliF.q ? 'Se agregan solos al guardar un pedido, o puedes registrarlos aquí.' : '', btn('nuevo-cliente', 'Registrar cliente', null, 'pri')) + '</section>';
  const G = sinCupon();
  return '<section class="card sinp">' + L.map(x => '<div class="cli"><button type="button" data-a="ver-cliente" data-id="' + esc(x.nombre) + '"><span class="av">' + inicial(x.nombre) + '</span><span class="fm"><b>' + esc(x.nombre) + '</b><small>' + (x.seg ? '<span class="cobre-t">' + esc(x.seg) + '</span>' : x.ultima ? 'Última compra ' + fCorta(x.ultima).toLowerCase() : 'Sin compras entregadas') + '</small></span><span class="cm">' + (x.frec ? '<span class="chip oro">Frecuente</span>' : x.nuevo ? '<span class="chip azul">Nuevo</span>' : '') + '</span><span class="fd"><b>' + $$(x.comp) + '</b><small>' + (x.debe ? 'Debe ' + $$(x.debe) : plural(x.compras, 'compra', 'compras')) + '</small></span></button>' + columnaCupon(x, G) + btnWa(x.tel) + '</div>').join('') + '</section>';
}
function vClientes() {
  const T = listaClientes(), n = k => T.filter(CLI_F[k]).length;
  return '<div class="tit"><h1>Clientes</h1><div>' + (nc => nc ? btn('cupon-lista', 'Cupones (' + nc + ')') : '')(sinCupon().length + sinMandar().length) + btn('nuevo-cliente', 'Registrar cliente', null, 'pri') + '</div></div>' + avisoRepetidos() + '<div class="filtros"><input type="search" id="cli-q" placeholder="Buscar por nombre, teléfono o gustos" value="' + esc(cliF.q) + '" aria-label="Buscar clientes"><select id="cli-o" aria-label="Ordenar">' + opciones([['nombre', 'Por nombre'], ['compra', 'Quien más compra'], ['reciente', 'Compra más reciente']], cliF.o) + '</select>' + seg('cli-filtro', [['todos', 'Todos', T.length], ['frecuentes', 'Frecuentes', n('frecuentes')], ['nuevos', 'Nuevos', n('nuevos')], ['deben', 'Deben', n('deben')], ['codigo', 'Con cupón', n('codigo')], ['seguimiento', 'Dar seguimiento', n('seguimiento')]], cliF.v) + '</div><div id="cli-lista">' + listaCli() + '</div><p class="gris pieg">Frecuente: 3 o más compras entregadas. Nuevo: registrado en los últimos 30 días.</p>';
}
ACC['cli-filtro'] = (t, id) => { cliF.v = id; if (vista !== 'clientes') { cliF.q = ''; ir('clientes'); } else render(); };

function verCliente(nombre) {
  const x = clienteDe(nombre); if (!x) { cerrar(); return; }
  const c = x.c, P = S.pedidos.filter(p => llaveCli(p.cliente) === llaveCli(nombre)).sort((a, b) => (b.creado || '').localeCompare(a.creado || '')), id = x.nombre;
  const G = {}; P.filter(p => p.estado !== 'cancelado').forEach(p => p.items.forEach(i => { if (i.tipo) G[i.tipo] = (G[i.tipo] || 0) + cantI(i); })); const g = Object.keys(G).sort((a, b) => G[b] - G[a]).slice(0, 3);
  let o = hd(esc(x.nombre), btnWa(x.tel)) + '<div class="cuerpo"><div class="linea"><span class="gris">' + (x.tel ? esc(x.tel) : 'Sin teléfono') + (x.creado ? ', cliente desde ' + fCorta(x.creado).toLowerCase() : '') + '</span>' + (x.frec ? '<span class="chip oro">Frecuente</span>' : '') + (x.nuevo ? '<span class="chip azul">Nuevo</span>' : '') + (x.web ? '<span class="chip gris">De la página</span>' : '') + '</div>';
  if (x.seg) o += '<p class="nota">' + esc(x.seg) + '</p>';
  o += '<div class="saldo"><div><span>Ha comprado</span><b>' + $$(x.comp) + '</b></div><div><span>Compras</span><b>' + x.compras + '</b></div><div class="' + (x.debe ? 'debe' : '') + '"><span>Debe</span><b>' + $$(x.debe) + '</b></div></div>';
  if (x.compras) o += '<p class="gris">En promedio ' + $$(x.comp / x.compras) + ' por compra' + (g.length ? '. Suele llevar ' + esc(g.join(', ').toLowerCase()) : '') + '.</p>';
  o += '<div class="botones"><button type="button" class="btn pri" data-a="nuevo-pedido" data-cli="' + esc(id) + '">Nuevo pedido</button><button type="button" class="btn" data-a="nuevo-evento" data-cli="' + esc(id) + '">Agendar compromiso</button></div>';
  o += cuponCliente(x);
  o += '<h3>Pedidos</h3>' + (P.length ? P.map(p => '<button type="button" class="fila" data-a="ver-pedido" data-id="' + esc(p.id) + '"><span class="fm"><b>' + esc(resumenItems(p)) + '</b><small>' + fCorta(p.creado) + '</small></span>' + chip(p) + '<span class="fd"><b>' + $$(totalP(p)) + '</b>' + (saldoP(p) ? '<small>Debe ' + $$(saldoP(p)) + '</small>' : '') + '</span></button>').join('') : '<p class="gris">Aún no tiene pedidos.</p>');
  o += '<h3>Ficha</h3><form id="form-cli" data-id="' + esc(id) + '">' + camposCli(x.nombre, x.tel, c) + '<div class="pie"><button class="btn pri">Guardar ficha</button></div></form>' + (P.length ? '' : '<div class="botones">' + btn('borrar-cliente', 'Borrar cliente', id, 'peli') + '</div>') + '</div>';
  abrir(o, () => { if (!$('#form-cli') || !$('#form-cli').dataset.sucio) verCliente(nombre); });
}
const camposCli = (n, tel, c) => campo('Nombre', '<input id="c-nom" required value="' + esc(n) + '">') + campo('Teléfono', '<input id="c-tel" type="tel" inputmode="tel" value="' + esc(tel) + '" placeholder="614…">') + campo('Preferencias', '<textarea id="c-pref" placeholder="Talla de anillo, oro o plata, estilo, fechas importantes">' + esc(c.pref || '') + '</textarea>') + campo('Notas', '<textarea id="c-not">' + esc(c.notas || '') + '</textarea>') + '<div class="dos">' + campo('Dar seguimiento el', '<input id="c-seg" type="date" value="' + esc(c.seg || '') + '">') + campo('Motivo', '<input id="c-segn" value="' + esc(c.segNota || '') + '" placeholder="Ej. Cumpleaños">') + '</div>';
async function guardaCli(f) {
  let viejo = f.dataset.id, n = $('#c-nom').value.trim(); const tel = $('#c-tel').value.trim(), v = { pref: $('#c-pref').value.trim(), notas: $('#c-not').value, seg: $('#c-seg').value, segNota: $('#c-segn').value.trim() };
  if (!n) return toast('Escribe el nombre'); if (tel && tel10(tel).length < 12) return toast('El teléfono debe tener 10 dígitos');
  const otro = S.clientes.find(c => llaveCli(c.nombre) === llaveCli(n)) || S.pedidos.find(p => llaveCli(p.cliente) === llaveCli(n));
  if (!viejo && otro) return toast('Ya tienes un cliente con ese nombre');
  let unido = false;
  if (viejo && llaveCli(viejo) !== llaveCli(n) && otro) { if (!await dialogo({ titulo: 'Ya existe ' + n, texto: '¿Los unes en una sola ficha? Sus pedidos, notas y citas quedan juntos.', ok: 'Unir clientes' })) return; unido = true; }
  /* ¿Ese teléfono ya es de otro cliente? Solo se pregunta si es nuevo en esta ficha */
  const ant = viejo && clienteDe(viejo), due = !unido && tel && telCli(tel) !== telCli(ant && ant.tel) ? duenoDe(tel, nombresConTel(), [llaveCli(viejo), llaveCli(n)]) : null;
  const r = due && await dialogo({ titulo: 'Ese teléfono ya es de ' + due.nombre, texto: '¿Es la misma persona? Si los unes, quedan en una sola ficha.', ok: 'Unir clientes', alt: 'Son distintos' });
  if (due && !r) return;
  if (viejo && viejo !== n) renombraCliente(viejo, n);
  const c = aseguraCliente(n, tel); 
  if (unido) { if (tel && !c.tel) c.tel = tel; } else { Object.assign(c, v); c.tel = tel; }
  toca(c); S.pedidos.forEach(p => { if (llaveCli(p.cliente) === llaveCli(n) && !p.tel && tel) { p.tel = tel; p.np = p.pagos.length; toca(p); } });
  if (tel) S.piezas.forEach(r => { if (r.regalo && llaveCli(r.cliente) === llaveCli(n) && r.tel !== c.tel) { r.tel = c.tel; toca(r); } });
  let queda = c.nombre;
  if (r === true) { queda = masCompleto(n, due.nombre) ? n : due.nombre; uneClientes([n, due.nombre], queda); unido = true; } else if (r) separaClientes([n, due.nombre], [telCli(tel)]);
  if (!save()) return; toast(unido ? 'Clientes unidos' : 'Ficha guardada'); hojaRe = null; render(); verCliente(queda);
}
ACC['ver-cliente'] = (t, id) => verCliente(id);
ACC['nuevo-cliente'] = () => abrir(hd('Registrar cliente') + '<form class="cuerpo" id="form-cli" data-id="">' + camposCli('', '', {}) + '<div class="pie"><button class="btn pri">Guardar cliente</button></div></form>');
ACC['borrar-cliente'] = async (t, id) => { const c = S.clientes.find(x => x.nombre === id); if (!c || !await dialogo({ titulo: '¿Borrar a ' + id + '?', texto: 'No tiene pedidos. Se borra su ficha y sus notas.', ok: 'Borrar cliente', peligro: true })) return; borraDe('clientes', c.id); regalos().filter(r => llaveCli(r.cliente) === llaveCli(id)).forEach(r => borraDe('piezas', r.id)); save(); cerrar(); render(); toast('Cliente borrado'); };
