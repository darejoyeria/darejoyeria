/* Pedidos: lista por estado, ficha con dinero e historial, y formulario */
'use strict';
let pedF = { v: 'activos', q: '', n: 40 }, draft = null, draftIni = '';
const ORIGENES = ['Marketplace', 'WhatsApp', 'Instagram', 'Facebook', 'TikTok', 'Página web', 'En persona', 'Otro'];
const METODOS = ['Efectivo', 'Transferencia', 'Tarjeta', 'Otro'];

/* ───── Lista ───── */
function filtraPedidos() {
  const f = pedF.v; let L = S.pedidos.filter(p => f === 'todos' || (f === 'activos' ? activo(p) : f === 'deben' ? saldoP(p) > 0 : etapa(p) === f));
  if (pedF.q) L = L.filter(p => coincide([p.cliente, p.tel, p.notas, p.items.map(i => i.codigo + ' ' + i.nombre).join(' ')].join(' '), pedF.q));
  return L.sort((a, b) => activo(a) !== activo(b) ? (activo(a) ? -1 : 1) : activo(a) ? !!b.nuevo - !!a.nuevo || (a.entrega.fecha || '9').localeCompare(b.entrega.fecha || '9') || (b.creado || '').localeCompare(a.creado || '') : fechaVenta(b).localeCompare(fechaVenta(a)));
}
function filaPedido(p) {
  const s = saldoP(p), t = totalP(p), pg = t > 0 ? Math.max(0, Math.min(1, pagadoP(p) / t)) : 0;
  const f = p.estado === 'entregado' ? 'Entregado ' + fCorta(fechaVenta(p)).toLowerCase() : p.estado === 'cancelado' ? '' : p.entrega.fecha ? 'Entrega ' + fCorta(p.entrega.fecha).toLowerCase() : 'Sin fecha de entrega';
  return '<button type="button" class="ped" data-a="ver-pedido" data-id="' + esc(p.id) + '">' + foto((p.items[0] || {}).codigo) + '<span class="pm"><b>' + esc(p.cliente || 'Sin nombre') + '</b><small>' + esc(resumenItems(p)) + '</small></span><span class="pe">' + chip(p) + '<small' + (activo(p) && p.entrega.fecha && p.entrega.fecha < hoy() ? ' class="rojo-t"' : '') + '>' + f + '</small></span><span class="pd"><b>' + $$(t) + '</b><small>' + (p.estado === 'cancelado' ? '' : s ? 'Debe ' + $$(s) : 'Pagado') + '</small><i class="prog"><u style="width:' + pg * 100 + '%"></u></i></span></button>';
}
function listaPedidos() {
  const L = filtraPedidos(), co = suma(L.filter(p => p.estado !== 'cancelado'), pagadoP), de = suma(L, saldoP);
  if (!L.length) return '<section class="card">' + vacio(pedF.q ? 'Nada coincide con “' + esc(pedF.q) + '”' : 'No hay pedidos aquí', pedF.q ? 'Prueba con el nombre, el teléfono o el código de la pieza.' : '', btn('nuevo-pedido', 'Registrar pedido', null, 'pri')) + '</section>';
  return '<div class="cuenta"><span>' + plural(L.length, 'pedido', 'pedidos') + '</span><span>Recibido <b>' + $$(co) + '</b></span><span>Falta por cobrar <b>' + $$(de) + '</b></span></div><section class="card sinp">' + L.slice(0, pedF.n).map(filaPedido).join('') + '</section>' + (L.length > pedF.n ? btn('ped-mas', 'Ver más (' + (L.length - pedF.n) + ')', null, 'ancho') : '');
}
function vPedidos() {
  const c = { activos: 0, deben: 0, todos: S.pedidos.length }; ETAPAS.forEach(e => { c[e[0]] = 0; });
  S.pedidos.forEach(p => { if (activo(p)) c.activos++; if (saldoP(p) > 0) c.deben++; c[etapa(p)]++; });
  return '<div class="tit"><h1>Pedidos</h1><div>' + btn('nueva-venta', 'Registrar venta') + btn('nuevo-pedido', 'Nuevo pedido', null, 'pri') + '</div></div>' +
    '<div class="filtros"><input type="search" id="ped-q" placeholder="Buscar por cliente, teléfono o código" value="' + esc(pedF.q) + '" aria-label="Buscar pedidos">' + seg('ped-f', [['activos', 'En curso', c.activos], ['deben', 'Por cobrar', c.deben], ['entregado', 'Entregados', c.entregado], ['cancelado', 'Cancelados', c.cancelado], ['todos', 'Todos', c.todos]], pedF.v) +
    seg('ped-f', ETAPAS.slice(0, 8).filter(e => c[e[0]] || pedF.v === e[0]).map(e => [e[0], e[1], c[e[0]]]), pedF.v, 'fino') + '</div><div id="ped-lista">' + listaPedidos() + '</div>';
}
ACC['ped-f'] = (t, id) => { pedF.v = id; pedF.n = 40; render(); };
ACC['ped-etapa'] = (t, id) => { pedF = { v: id, q: '', n: 40 }; ir('pedidos'); };
ACC['ped-mas'] = () => { pedF.n += 60; render(); };

/* ───── Ficha del pedido ───── */
function verPedido(id) {
  const p = pedidoDe(id); if (!p) { cerrar(); return toast('Ese pedido ya no existe'); }
  const e = etapa(p), t = totalP(p), pg = pagadoP(p), s = saldoP(p), fav = favorP(p), c = costoP(p), PG = pagosDe(p), gp = S.gastos.filter(g => g.pedido === id), ve = vence(p), conf = costoConfirmado(p), act = activo(p);
  let o = hd(esc(p.cliente || 'Sin nombre'), btnWa(p.tel) + '<button class="ib" data-a="editar-pedido" data-id="' + esc(id) + '" aria-label="Editar pedido">' + ico('editar') + '</button>') + '<div class="cuerpo">';
  o += '<div class="linea">' + chip(p) + '<span class="gris">' + esc([p.tel, 'Pedido ' + fCorta(p.creado).toLowerCase(), p.origen].filter(Boolean).join(', ')) + '</span></div>';
  if (typeof socioPedido === 'function') o += socioPedido(p);
  o += cuponPedido(p);
  if (act) o += campo('Estado del pedido', '<select id="p-etapa" data-id="' + esc(id) + '">' + (p.nuevo ? '<option value="nuevo" selected>Nuevo</option>' : '') + '<option value=""' + (!p.nuevo && !p.etapa ? ' selected' : '') + '>Según los pagos: ' + nomEtapa(etapaAuto(p)) + '</option>' + opciones(ETAPAS.slice(1, 8).map(x => [x[0], x[1]]), p.nuevo ? '' : p.etapa) + '</select>', (ETAPAS.find(x => x[0] === e) || [])[2]);
  o += '<div class="saldo"><div><span>Total</span><b>' + $$(t) + '</b></div><div><span>Recibido</span><b>' + $$(pg) + '</b></div><div class="' + (s ? 'debe' : '') + '"><span>' + (fav ? 'A favor del cliente' : 'Falta') + '</span><b>' + $$(fav || s) + '</b></div><i class="prog"><u style="width:' + (t > 0 ? Math.max(0, Math.min(100, pg / t * 100)) : 0) + '%"></u></i></div>';
  if (p.estado !== 'cancelado') o += '<div class="botones">' + (s ? btn('pagar', 'Registrar pago', id, 'pri') : '') + (act ? btn('entregar', 'Marcar entregado', id, s ? '' : 'pri') : '') + '</div>';
  if (act && ve) o += '<p class="nota">Apartado el ' + fCorta(fApartado(p)).toLowerCase() + '. El mes se cumple el ' + fLarga(ve) + (ve < hoy() ? ', ya venció.' : '.') + '</p>';
  o += '<h3>Piezas</h3>' + (p.items.map(i => { const d = act ? dispDe(i.codigo) : null, x = enCat(i.codigo), ph = x && precioV(x.p, x.v) * cantI(i); return '<div class="item">' + foto(i.codigo) + '<span class="fm"><b>' + esc(i.nombre || 'Pieza') + '</b><small>' + esc([i.codigo, i.material].filter(Boolean).join(', ')) + (d && ['agotado', 'no', 'si'].includes(d.k) && !['recibido', 'listo'].includes(e) ? ' <span class="chip ' + (DISP[d.k][1] === 'mal' ? 'cobre' : 'verde') + '">' + DISP[d.k][0] + '</span>' : '') + '</small>' + (act && ph && Math.round(ph) !== Math.round(num(i.precio)) ? '<small class="rojo-t">Precio de hoy en la página: ' + $$(ph) + '</small>' : '') + '</span><span class="fd"><b>' + $$(i.precio) + '</b><small>costo ' + $$(i.costo) + (i.costoConf ? '' : ' est.') + '</small></span></div>'; }).join('') || '<p class="gris">Sin piezas</p>');
  o += '<div class="cuentas">' + (manualP(p) ? '<div><span>Descuento</span><b>−' + $$(manualP(p)) + '</b></div>' : '') + (p.cuponUso ? '<div><span>Código ' + esc(p.cuponUso.cod) + '</span><b>−' + $$(p.cuponUso.monto) + '</b></div>' : '') + '<div><span>Costo del proveedor' + (conf ? '' : ' (estimado)') + '</span><b>' + $$(c) + '</b></div><div class="fuerte"><span>' + (gananciaRealDe(p) ? 'Ganancia real' : 'Ganancia estimada') + '</span><b>' + $$(t - c) + '</b></div>' + (gananciaRealDe(p) || p.estado === 'cancelado' ? '' : '<p>Será ganancia real cuando ' + [p.estado !== 'entregado' && 'se entregue', s && 'se liquide', !conf && 'confirmes el costo'].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' y $1') + '.</p>') + '</div>';
  if (p.estado !== 'cancelado') o += '<div class="botones">' + (conf ? '' : btn('costo-conf', 'Confirmar costo', id)) + btn('pagar-prov', 'Pagar a proveedor', id) + '</div>';
  o += '<h3>Pagos</h3>' + (PG.map(x => '<div class="mov"><span class="fm"><b>' + x.tipo + '</b><small>' + esc([fCorta(x.fecha), x.metodo, x.nota].filter(Boolean).join(', ')) + '</small></span><b>' + $$(x.monto) + '</b><button class="ib chico" data-a="quitar-pago" data-id="' + esc(id) + '" data-k="' + x.k + '" aria-label="Quitar pago">' + ico('x') + '</button></div>').join('') || '<p class="gris">Todavía no hay pagos.</p>');
  if (gp.length) o += '<h3>Pagado al proveedor</h3>' + gp.map(g => '<button type="button" class="mov" data-a="ver-gasto" data-id="' + esc(g.id) + '"><span class="fm"><b>' + esc(g.nota || 'Pago') + '</b><small>' + fCorta(g.fecha) + '</small></span><b>' + $$(g.monto) + '</b></button>').join('');
  o += '<h3>Entrega</h3><p>' + (p.entrega.fecha ? may(fLarga(p.entrega.fecha)) + (p.entrega.hora ? ', ' + hora(p.entrega.hora) : '') : 'Sin fecha') + '<br><span class="gris">' + esc((p.entrega.tipo === 'punto' ? 'Punto medio' : 'A domicilio') + (p.entrega.lugar ? ': ' + p.entrega.lugar : '')) + '</span></p>' + (p.entrega.fecha && act ? '<div class="botones">' + btn('ics-pedido', 'Agregar a mi calendario', id) + (DEMO ? '' : btn('ics-pedido-c', 'Compartir archivo', id)) + '</div>' : '');
  if (p.notas) o += '<h3>Notas internas</h3><p class="pre">' + esc(p.notas) + '</p>';
  const H = (p.hist || []).slice().reverse();
  o += '<h3>Historial</h3><ol class="hist">' + H.map(x => '<li><b>' + esc(x.t) + '</b><small>' + cuando(x.f) + '</small></li>').join('') + '<li><b>' + (p.web ? 'Llegó desde la página' : 'Pedido registrado') + '</b><small>' + fCorta(p.creado) + '</small></li></ol>';
  o += '<div class="botones fin">' + (act ? btn('cancelar-pedido', 'Cancelar pedido', id, 'peli') : btn('reabrir', 'Reabrir pedido', id)) + btn('borrar-pedido', 'Borrar', id, 'peli') + '</div></div>';
  abrir(o, () => verPedido(id));
}
ACC['ver-pedido'] = (t, id) => verPedido(id);
/* Cambia un pedido guardado, deja rastro en el historial y repinta */
function cambia(id, f, aviso) { const p = clon(pedidoDe(id)); const r = f(p); if (r === false) return false; const con = !!p.cupon, ok = guardaPedido(p), q = pedidoDe(id); render(); if (ok && aviso) toast(!con && q.cupon ? aviso + '. Se generó su cupón ' + q.cupon.cod : aviso); return ok; }
function ponEtapa(id, v) { if (v === 'nuevo') return; cambia(id, p => { const a = nomEtapa(etapa(p)); p.nuevo = false; p.etapa = v; anota(p, 'Estado: ' + a + ' → ' + nomEtapa(etapa(p))); }, 'Estado actualizado'); }

/* ───── Pagos ───── */
function sumaPago(p, monto, fecha, metodo, nota) {
  p.pagos.push({ id: uid(), monto, fecha: fecha || hoy(), metodo: metodo || '', nota: nota || '' });
  p.nuevo = false; if (['anticipo', 'apartado', 'liquidar'].includes(p.etapa)) p.etapa = '';
  anota(p, (monto < 0 ? 'Devolución de ' : 'Pago de ') + $$(Math.abs(monto)) + (metodo ? ' en ' + metodo.toLowerCase() : ''));
}
async function pagar(id) {
  const p = pedidoDe(id), s = saldoP(p), q = Math.ceil(totalP(p) * .25), sin = pagadoP(p) <= 0;
  const r = await dialogo({ titulo: 'Pago de ' + (p.cliente || 'cliente'), texto: 'Debe ' + $$(s) + ' de ' + $$(totalP(p)) + '.', ok: 'Guardar pago',
    html: campo('Monto', '<input name="m" inputmode="decimal" required value="' + s + '">') + '<div class="botones izq">' + (sin && q < s ? '<button type="button" class="btn ch" data-pon="' + q + '">Apartar con 25%: ' + $$(q) + '</button>' : '') + '<button type="button" class="btn ch" data-pon="' + s + '">Todo: ' + $$(s) + '</button></div><div class="dos">' + campo('Fecha', '<input name="f" type="date" required value="' + hoy() + '">') + campo('Forma de pago', '<select name="x">' + opciones(METODOS, 'Efectivo') + '</select>') + '</div>' + campo('Nota', '<input name="n" placeholder="Opcional">') + '<p class="err" role="alert"></p>',
    lee: f => { const m = num(f.m.value); if (!(m > 0)) { $('.err', f).textContent = 'Escribe un monto mayor a cero'; return; } if (f.f.value > hoy()) { $('.err', f).textContent = 'La fecha del pago no puede ser futura'; return; } if (m > s + .5 && !f.dataset.ok) { f.dataset.ok = 1; $('.err', f).textContent = 'Es más de lo que debe. Si es correcto, guarda otra vez'; return; } return { m, f: f.f.value, x: f.x.value, n: f.n.value.trim() }; } });
  if (!r) return;
  cambia(id, x => sumaPago(x, r.m, r.f, r.x, r.n), 'Pago de ' + $$(r.m) + ' guardado');
}
ACC.pagar = (t, id) => pagar(id);
ACC['quitar-pago'] = async (t, id) => { const k = +t.dataset.k, x = pedidoDe(id).pagos[k]; if (!x || !await dialogo({ titulo: '¿Quitar este pago?', texto: $$(x.monto) + ' del ' + fCorta(x.fecha).toLowerCase() + '. El saldo del pedido volverá a subir.', ok: 'Quitar pago', peligro: true })) return; cambia(id, p => { const y = p.pagos.splice(k, 1)[0]; if (y.id) (p.pagosBorr = p.pagosBorr || {})[y.id] = Date.now(); anota(p, 'Se quitó un pago de ' + $$(y.monto)); }, 'Pago quitado'); };
ACC['nuevo-pago'] = () => {
  const L = porCobrar().ent.concat(porCobrar().act).sort((a, b) => (a.cliente || '').localeCompare(b.cliente || ''));
  abrir(hd('¿Quién pagó?') + '<div class="cuerpo">' + (L.length ? L.map(p => '<button type="button" class="fila" data-a="pago-de" data-id="' + esc(p.id) + '"><span class="fm"><b>' + esc(p.cliente || 'Sin nombre') + '</b><small>' + esc(resumenItems(p)) + '</small></span><span class="fd"><b>' + $$(saldoP(p)) + '</b><small>debe</small></span></button>').join('') : vacio('Nadie te debe', 'Los pagos se registran dentro de un pedido.', btn('nuevo-pedido', 'Registrar pedido', null, 'pri'))) + '</div>');
};
ACC['pago-de'] = async (t, id) => { verPedido(id); pagar(id); };

/* ───── Entregar, cancelar, reabrir, borrar ───── */
ACC.entregar = async (t, id) => {
  const s = saldoP(pedidoDe(id)); let liq = false;
  if (s > 0) { liq = await dialogo({ titulo: 'Todavía debe ' + $$(s), texto: '¿Te pagó el resto al entregar? Si no, queda como entregado sin liquidar y lo sigues viendo en Por cobrar.', ok: 'Sí, pagó', alt: 'Entregar sin cobrar' }); if (!liq) return; }
  cambia(id, p => { if (liq === true) sumaPago(p, s, hoy(), '', 'Al entregar'); p.estado = 'entregado'; p.fechaEntregado = hoy(); p.nuevo = false; anota(p, 'Entregado'); }, 'Venta registrada');
};
ACC.reabrir = (t, id) => cambia(id, p => { anota(p, 'Se reabrió (estaba ' + nomEtapa(p.estado).toLowerCase() + ')'); p.estado = ''; delete p.fechaEntregado; if (p.cuponUso && usosDe(p.cuponUso.cod, p.id).length) { anota(p, 'Se quitó el código ' + p.cuponUso.cod + ': ya se usó en otro pedido'); quitaCupon(p); } }, 'Pedido abierto otra vez');
ACC['cancelar-pedido'] = async (t, id) => {
  const pg = pagadoP(pedidoDe(id)); let dev = false;
  if (pg > 0) { dev = await dialogo({ titulo: '¿Cancelar este pedido?', texto: 'Ya recibiste ' + $$(pg) + '. ¿Se lo devuelves al cliente?', ok: 'Cancelar y devolver', alt: 'Cancelar y conservar', no: 'No cancelar', peligro: true }); if (!dev) return; }
  else if (!await dialogo({ titulo: '¿Cancelar este pedido?', texto: 'No se borra: lo encuentras en Cancelados y lo puedes reabrir.', ok: 'Cancelar pedido', no: 'No cancelar', peligro: true })) return;
  cambia(id, p => { if (dev === true) sumaPago(p, -pg, hoy(), '', 'Por cancelación'); p.estado = 'cancelado'; p.nuevo = false; anota(p, 'Cancelado'); }, 'Pedido cancelado');
};
ACC['borrar-pedido'] = async (t, id) => { const p = pedidoDe(id); if (!await dialogo({ titulo: '¿Borrar este pedido para siempre?', texto: 'Se quita de ventas, pagos y del historial de ' + (p.cliente || 'este cliente') + ' en todos tus aparatos. Si solo no se concretó, mejor cancélalo.', ok: 'Borrar para siempre', peligro: true })) return; borraDe('pedidos', id); save(); cerrar(); render(); toast('Pedido borrado'); };
ACC['costo-conf'] = async (t, id) => {
  const p = pedidoDe(id), r = await dialogo({ titulo: 'Costo real de cada pieza', texto: 'Escribe lo que de verdad te cobró el proveedor.', ok: 'Confirmar costo', html: p.items.map((i, k) => campo(esc((i.codigo ? i.codigo + ' ' : '') + i.nombre), '<input name="c' + k + '" inputmode="decimal" required value="' + num(i.costo) + '">')).join('') + '<label class="ck"><input type="checkbox" name="g" checked> Usar este costo en los próximos pedidos de estas piezas</label>', lee: f => ({ c: p.items.map((i, k) => num(f['c' + k].value)), g: f.g.checked }) });
  if (!r) return;
  if (r.g) p.items.forEach((i, k) => { if (i.codigo && r.c[k] > 0) guardaPieza(i.codigo, { costo: r.c[k] / cantI(i), costoF: hoy() }); });
  cambia(id, x => { x.items.forEach((i, k) => { i.costo = r.c[k]; i.costoConf = true; }); anota(x, 'Costo confirmado: ' + $$(costoP(x))); }, 'Costo confirmado');
};
ACC['pagar-prov'] = (t, id) => { const p = pedidoDe(id), ya = suma(S.gastos.filter(g => g.pedido === id), g => num(g.monto)); editaGasto(null, { cat: 'proveedor', pedido: id, monto: Math.max(0, costoP(p) - ya), nota: 'Piezas de ' + (p.cliente || 'pedido') }); };
ACC['ics-pedido'] = (t, id) => { const p = pedidoDe(id); icsAbre(icsPedido(p), icsNombre(p)); };
ACC['ics-pedido-c'] = (t, id) => { const p = pedidoDe(id); icsComparte(icsPedido(p), icsNombre(p)); };

/* ───── Formulario ───── */
const pedidoVacio = () => ({ id: '', cliente: '', tel: '', origen: 'Marketplace', items: [], pagos: [], descuento: 0, entrega: { fecha: '', hora: '', tipo: 'domicilio', lugar: '' }, notas: '', estado: '', creado: hoy() });
async function editaPedido(id, pre) {
  let d = id ? clon(pedidoDe(id)) : pedidoVacio(), venta = !!(pre && pre.venta);
  draftIni = JSON.stringify(d);
  if (!id && !pre) { const b = leeBorrador(); if (b && await dialogo({ titulo: 'Tienes un pedido sin guardar', texto: (b.cliente || 'Sin nombre') + ', ' + plural(b.items.length, 'pieza', 'piezas') + '. ¿Lo retomas?', ok: 'Retomar', no: 'Empezar de cero' })) d = b; else borraBorrador(); }
  if (pre) { if (pre.item) d.items.push(pre.item); if (pre.fecha) d.entrega.fecha = pre.fecha; if (pre.cliente) { const c = clienteDe(pre.cliente); d.cliente = pre.cliente; d.tel = c ? c.tel : ''; } }
  draft = d; draft._venta = venta; pintaForm();
}
function pintaForm() {
  const d = draft, v = d._venta;
  let o = hd(d.id ? 'Editar pedido' : v ? 'Registrar venta' : 'Nuevo pedido') + '<form class="cuerpo" id="form-ped" autocomplete="off">';
  if (v) o += '<p class="nota">Para algo que ya entregaste: queda como venta terminada y cobrada.</p>';
  o += campo('Cliente', '<input id="f-cli" list="dl-cli" value="' + esc(d.cliente) + '" placeholder="Nombre" required><datalist id="dl-cli">' + listaClientes().map(x => '<option value="' + esc(x.nombre) + '">').join('') + '</datalist>');
  o += '<div class="dos">' + campo('Teléfono', '<input id="f-tel" type="tel" inputmode="tel" value="' + esc(d.tel) + '" placeholder="614…">') + campo('Llegó por', '<select id="f-org">' + opciones(ORIGENES.includes(d.origen) || !d.origen ? ORIGENES : ORIGENES.concat(d.origen), d.origen) + '</select>') + '</div>';
  o += '<h3>Piezas</h3><div id="f-items">' + itemsHtml() + '</div><input id="f-buscar" type="search" placeholder="Agregar por código o nombre" aria-label="Agregar pieza"><div id="f-res"></div>' + btn('item-mano', 'Escribir una pieza a mano', null, 'link');
  o += campo('Descuento', '<input id="f-desc" inputmode="decimal" value="' + (manualP(d) || '') + '" placeholder="$0">') + '<div id="f-cup">' + cuponForm() + '</div><div class="cuentas" id="f-tot"></div>';
  if (v) o += '<div class="dos">' + campo('Fecha de la venta', '<input id="f-fv" type="date" max="' + hoy() + '" value="' + hoy() + '">') + campo('Forma de pago', '<select id="f-met">' + opciones(METODOS, 'Efectivo') + '</select>') + '</div>';
  else {
    if (!d.id) o += '<h3>Anticipo</h3><div class="dos">' + campo('Monto recibido', '<input id="f-ant" inputmode="decimal" placeholder="$0" value="' + (d._ant || '') + '">') + campo('Forma de pago', '<select id="f-met">' + opciones(METODOS, 'Efectivo') + '</select>') + '</div>' + btn('ant-25', 'Apartar con 25%', null, 'ch');
    o += '<h3>Entrega</h3><div class="dos">' + campo('Fecha estimada', '<input id="f-ef" type="date" value="' + esc(d.entrega.fecha) + '">') + campo('Hora', '<input id="f-eh" type="time" value="' + esc(d.entrega.hora) + '">') + '</div>' + campo('Tipo', '<select id="f-et">' + opciones([['domicilio', 'A domicilio'], ['punto', 'Punto medio']], d.entrega.tipo) + '</select>') + campo('Lugar', '<input id="f-el" value="' + esc(d.entrega.lugar) + '" placeholder="Dirección o punto de encuentro">');
  }
  o += campo('Notas internas', '<textarea id="f-not" placeholder="Talla, grabado, detalles">' + esc(d.notas) + '</textarea>') + '<div class="pie"><button type="submit" class="btn pri">' + (d.id ? 'Guardar cambios' : v ? 'Guardar venta' : 'Guardar pedido') + '</button></div></form>';
  abrir(o); pintaTot();
}
function itemsHtml() {
  return draft.items.map((i, k) => '<div class="itf"><div class="itt"><span class="gris">' + esc([i.codigo || 'Sin código', i.material].filter(Boolean).join(', ')) + '</span><button type="button" class="ib chico" data-a="item-quitar" data-id="' + k + '" aria-label="Quitar pieza">' + ico('x') + '</button></div><input data-i="' + k + '" data-k="nombre" value="' + esc(i.nombre) + '" placeholder="Nombre de la pieza" aria-label="Nombre"><div class="dos">' + campo('Precio de venta', '<input data-i="' + k + '" data-k="precio" inputmode="decimal" value="' + num(i.precio) + '">') + campo('Te cuesta' + (i.costoConf ? '' : ' (estimado)'), '<input data-i="' + k + '" data-k="costo" inputmode="decimal" value="' + num(i.costo) + '">') + '</div>' + (['agotado', 'no'].includes(dispDe(i.codigo).k) ? '<small class="rojo-t">' + DISP[dispDe(i.codigo).k][0] + '</small>' : '') + '</div>').join('');
}
function pintaItems() { $('#f-items').innerHTML = itemsHtml(); pintaTot(); guardaBorrador(); }
function pintaTot() { ponDescuento(draft, manualP(draft)); if (draft.cuponUso) pintaCupon(); const t = totalP(draft), c = costoP(draft), a = draft._ant || 0; $('#f-tot').innerHTML = '<div class="fuerte"><span>Total</span><b>' + $$(t) + '</b></div>' + (draft.id ? '<div><span>Recibido</span><b>' + $$(pagadoP(draft)) + '</b></div><div><span>Falta</span><b>' + $$(Math.max(0, t - pagadoP(draft))) + '</b></div>' : '') + '<div><span>Ganancia estimada</span><b>' + $$(t - c) + '</b></div>' + (a > 0 && a < t * .25 - .5 ? '<p class="rojo-t">El anticipo es menor al 25% (' + $$(Math.ceil(t * .25)) + ')</p>' : ''); }
function leeForm() { const d = draft; if (!d || !$('#f-cli')) return; d.cliente = $('#f-cli').value.trim(); d.tel = $('#f-tel').value.trim(); d.origen = $('#f-org').value; ponDescuento(d, num($('#f-desc').value)); d.notas = $('#f-not').value; if ($('#f-ant')) d._ant = num($('#f-ant').value); if ($('#f-ef')) d.entrega = Object.assign({}, d.entrega, { fecha: $('#f-ef').value, hora: $('#f-eh').value, tipo: $('#f-et').value, lugar: $('#f-el').value.trim() }); }
const limpio = d => { const x = clon(d); delete x._venta; delete x._ant; return x; };
function cambioDraft() { leeForm(); return JSON.stringify(limpio(draft)) !== draftIni || !!draft._ant; }
/* El pedido nuevo se va guardando como borrador: si la app se cierra, no se pierde lo capturado */
function guardaBorrador() { if (!draft || draft.id || draft._venta) return; leeForm(); try { localStorage.setItem(KEY_BORRADOR, JSON.stringify(draft)); } catch (e) {} }
function leeBorrador() { try { const b = JSON.parse(localStorage.getItem(KEY_BORRADOR)); return b && (b.cliente || (b.items || []).length) ? b : null; } catch (e) { return null; } }
function borraBorrador() { try { localStorage.removeItem(KEY_BORRADOR); } catch (e) {} }

function guardaForm() {
  leeForm(); const d = draft, v = d._venta, nuevo = !d.id;
  if (!d.cliente) { toast('Escribe el nombre del cliente'); $('#f-cli').focus(); return; }
  if (!d.items.length) { toast('Agrega al menos una pieza'); $('#f-buscar').focus(); return; }
  if ($('#f-cod') && limpiaCod($('#f-cod').value)) { const no = ponCupon(d, $('#f-cod').value); if (no) { toast(no); $('#f-cod').focus(); return; } $('#f-cup').innerHTML = cuponForm(); pintaTot(); }
  if (d.cuponUso) { const u = usosDe(d.cuponUso.cod, d.id)[0], x = !d.id && noSirve(d.cuponUso.cod, d); if (u || x) return toast(x || 'Ese código ya se usó en el pedido de ' + (u.cliente || 'otro cliente')); const w = cuponDeCod(d.cuponUso.cod); if (w && !mismoCliente(w, d)) return toast('Ese código es de ' + w.cliente + ' y no es transferible'); if (faltaCupon(d) > 0) return toast('Faltan ' + $$(faltaCupon(d)) + ' para usar el código. Agrega piezas o quítalo'); }
  if (totalP(d) < 0) { toast('El descuento es mayor que el total'); $('#f-desc').focus(); return; }
  if (d.tel && tel10(d.tel).length < 12) { toast('El teléfono debe tener 10 dígitos'); $('#f-tel').focus(); return; }
  const met = $('#f-met') ? $('#f-met').value : '', ant = d._ant || 0, p = limpio(d);
  if (nuevo) {
    p.id = uid();
    if (v) { const f = $('#f-fv').value || hoy(); p.creado = f; p.estado = 'entregado'; p.fechaEntregado = f; if (totalP(p) > 0) sumaPago(p, totalP(p), f, met); anota(p, 'Venta registrada'); }
    else { p.creado = hoy(); if (ant > 0) sumaPago(p, ant, hoy(), met); }
  } else {
    const a = JSON.parse(draftIni), c = []; p.nuevo = false;
    /* Los pagos y el estado pudieron cambiar en otro aparato mientras editabas: se toman los actuales */
    const act = pedidoDe(p.id); if (act) ['pagos', 'pagosBorr', 'estado', 'etapa', 'fechaEntregado', 'hist', 'cupon'].forEach(k => { if (act[k] !== undefined) p[k] = clon(act[k]); });
    if (totalP(a) !== totalP(p)) c.push('total ' + $$(totalP(a)) + ' → ' + $$(totalP(p))); if (resumenItems(a) !== resumenItems(p)) c.push('piezas');
    if ((a.entrega.fecha || '') !== p.entrega.fecha) c.push('entrega ' + (p.entrega.fecha ? fCorta(p.entrega.fecha).toLowerCase() : 'sin fecha')); if (a.cliente !== p.cliente) c.push('cliente');
    anota(p, 'Editado' + (c.length ? ': ' + c.join(', ') : ''));
  }
  const p0 = !!p.cupon, d0 = p.cliente;
  if (!guardaPedido(p)) return;
  borraBorrador(); draft = null; { const q = pedidoDe(p.id); toast((v ? 'Venta guardada' : nuevo ? 'Pedido guardado' : 'Cambios guardados') + (llaveCli(q.cliente) !== llaveCli(d0) ? ' con ' + q.cliente + ', que ya tiene ese teléfono' : '') + (q.cupon && !p0 ? '. Se generó su cupón ' + q.cupon.cod : '')); } render(); verPedido(p.id);
}
ACC['nuevo-pedido'] = (t, id) => editaPedido(null, t && t.dataset.cli ? { cliente: t.dataset.cli } : id ? { fecha: id } : null);
ACC['nueva-venta'] = () => editaPedido(null, { venta: true });
ACC['editar-pedido'] = (t, id) => editaPedido(id);
ACC['item-quitar'] = (t, id) => { leeForm(); draft.items.splice(+id, 1); pintaItems(); };
ACC['item-mano'] = () => { leeForm(); draft.items.push({ codigo: '', nombre: '', material: '', tipo: '', precio: 0, costo: 0 }); pintaItems(); const L = $all('#f-items input[data-k=nombre]'); L[L.length - 1].focus(); };
ACC['item-pon'] = (t, id) => { leeForm(); const i = itemDe(id); if (i) draft.items.push(i); $('#f-res').innerHTML = ''; $('#f-buscar').value = ''; pintaItems(); };
ACC['ant-25'] = () => { leeForm(); const t = Math.ceil(totalP(draft) * .25); if (!t) return toast('Primero agrega las piezas'); $('#f-ant').value = draft._ant = t; pintaTot(); };
function inputForm(t) {
  if (t.dataset.i != null && draft) { const i = draft.items[+t.dataset.i], k = t.dataset.k; i[k] = k === 'nombre' ? t.value : num(t.value); if (k === 'costo') i.costoConf = false; if (k === 'precio' && i.material && !i.costoConf) { i.costo = costoDe(i.precio, i.material, i.tipo); const c = t.closest('.itf').querySelector('[data-k=costo]'); if (c) c.value = i.costo; } pintaTot(); }
  else if (t.id === 'f-desc' || t.id === 'f-ant') { leeForm(); pintaTot(); }
  else if (t.id === 'f-cli') { const c = clienteDe(t.value); if (c && c.tel && !$('#f-tel').value) $('#f-tel').value = c.tel; leeForm(); pintaCupon(); }
  else if (t.id === 'f-tel') { leeForm(); pintaCupon(); }
  else if (t.id === 'f-buscar') { const q = t.value.trim(), L = q.length < 2 ? [] : buscaPiezas(q, 8); $('#f-res').innerHTML = L.length ? '<div class="res">' + L.map(c => { const x = IDX[c]; return '<button type="button" data-a="item-pon" data-id="' + esc(c) + '">' + foto(c) + '<span class="fm"><b>' + esc(x.p.nombre) + '</b><small>' + esc(x.v.codigo || x.p.codigo) + (x.v.talla ? ', talla ' + esc(x.v.talla) : '') + (x.p.agotado ? ', agotada' : '') + '</small></span><b>' + $$(precioV(x.p, x.v)) + '</b></button>'; }).join('') + '</div>' : q.length < 2 ? '' : '<p class="gris">' + (catOk ? 'No está en el catálogo. Escríbela a mano.' : 'El catálogo aún no carga.') + '</p>'; fotos($('#f-res')); }
  guardaBorrador();
}
