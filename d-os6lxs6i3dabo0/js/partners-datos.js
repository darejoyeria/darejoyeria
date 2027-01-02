/* Daré Partners: conexión entre los pedidos de esta app y las ventas de los colaboradores.
   Los pagos, los costos y la entrega se siguen llevando SOLO aquí, en el pedido. Al servidor de Partners
   viaja lo necesario para la comisión: piezas, importe, descuento, pagado y estado. Nunca costos ni utilidad.
   Si este aparato no ha entrado a Partners, nada de este archivo hace peticiones. */
'use strict';
const KEY_PARTNERS = 'dare_dueno_partners' + (DEMO ? '_demo' : '');   // solo dice "este aparato ya entró"
const PA = { d: null, curso: false, otra: false, t: 0, error: '', leido: 0 };
const paActivo = () => { try { return !!localStorage.getItem(KEY_PARTNERS); } catch (e) { return false; } };
const paMarca = si => { try { si ? localStorage.setItem(KEY_PARTNERS, '1') : localStorage.removeItem(KEY_PARTNERS); } catch (e) {} };
const cent = n => Math.round(num(n) * 100);

async function paPide(metodo, accion, cuerpo) {
  let r; try { r = await transportePartners(metodo, accion, cuerpo); } catch (e) { throw new Error(navigator.onLine ? 'No se pudo hablar con el servidor de Partners' : 'Sin internet'); }
  if (r.estado === 401 && r.d.error === 'sesion') { paMarca(false); PA.d = null; }
  if (r.estado !== 200) throw new Error(r.d && r.d.texto || 'Algo falló. Intenta otra vez');
  return r.d;
}
const paManda = (a, c) => paPide('POST', a, c);
/* La contraseña no sale del aparato: viaja una llave derivada (misma cuenta que en el portal) */
async function paLlave(usuario, clave) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(clave.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode('dare-partners:' + usuario), iterations: 600000 }, k, 256));
}

/* Material de una pieza para la comisión. Misma regla que claseDe en partners/js/reglas.js */
const CLASES_P = { plata: 'Plata .925', acero: 'Acero inoxidable', laminado: 'Oro laminado 18K', oro_nacional: 'Oro sólido nacional', oro_italiano: 'Oro italiano', oro_otro: 'Oro de otro origen', otro: 'Otro material' };
function claseItem(i) {
  if (!i.codigo && /^(\d+× )?env[ií]o\b/i.test(i.nombre || '')) return 'envio';
  const x = enCat(i.codigo), m = String(i.material || (x && x.p.material) || '').toLowerCase(), o = String(x && x.p.origen || '').toLowerCase();
  if (/lamin/.test(m)) return 'laminado';
  if (/oro/.test(m)) return /italian/.test(o) ? 'oro_italiano' : /nacional/.test(o) ? 'oro_nacional' : 'oro_otro';
  return /plata/.test(m) ? 'plata' : /acero/.test(m) ? 'acero' : 'otro';
}
function pedidoParaPartners(p) {
  return { pedido_id: p.id, u: Math.round(p.u || 1), cancelado: p.estado === 'cancelado', entregado: p.estado === 'entregado', descuento: Math.max(0, cent(p.descuento)), pagado: cent(pagadoP(p)),
    items: p.items.map(i => ({ codigo: String(i.codigo || '').slice(0, 40), nombre: String(i.nombre || 'Pieza').slice(0, 160), clase: claseItem(i), cantidad: Math.max(1, Math.min(999, cantI(i))), importe: Math.max(0, cent(i.precio)) })) };
}
const partnerDe = id => PA.d && PA.d.partners.find(p => p.id === id);
const ventaDePedido = id => PA.d && PA.d.ventas.find(v => v.pedido_id === id);
const ORIGEN_P = { WhatsApp: 'WhatsApp', Instagram: 'Instagram', Facebook: 'Facebook', 'En persona': 'En persona' };

/* Pedido que nace de una venta aprobada. Su id sale de la venta: si dos aparatos lo crean, al sincronizar queda uno.
   La marca de tiempo es la de la venta, así que cualquier edición real siempre gana. */
function pedidoDeVenta(v) {
  const p = partnerDe(v.partner_id) || { codigo: '', nombre: '' };
  return { id: 'dp-' + v.id, u: v.creada, cliente: v.cliente, tel: v.tel, origen: ORIGEN_P[v.canal] || 'Otro', socio: { venta: v.id, folio: v.folio, partner: v.partner_id, codigo: p.codigo, nombre: p.nombre },
    items: v.items.map(i => { const x = enCat(i.codigo), c = x ? costoPieza(x.p, x.v) : { c: costoDe(i.precio / 100, i.material, i.tipo) }, it = { codigo: i.codigo, nombre: (i.cantidad > 1 ? i.cantidad + '× ' : '') + i.nombre + (i.talla ? ' (talla ' + i.talla + ')' : ''), material: i.material, tipo: i.tipo, precio: i.precio * i.cantidad / 100, costo: Math.round(c.c * i.cantidad) }; if (c.conf) it.costoConf = true; return it; }),
    pagos: [], np: 0, descuento: 0, entrega: { fecha: '', hora: '', tipo: 'domicilio', lugar: '' }, notas: 'Venta de ' + p.nombre + ' (' + p.codigo + '), folio ' + v.folio + (v.notas ? '. ' + v.notas : ''), estado: '', creado: ymd(new Date(v.creada)), hist: [] };
}

/* Trae lo de Partners, crea aquí los pedidos aprobados que falten y avisa cómo van los pagos */
async function paSinc(manual) {
  if (!paActivo()) return; if (PA.curso) { PA.otra = true; return; }
  PA.curso = true;
  try {
    PA.d = await paPide('GET', 'tablero'); let nuevos = 0;
    PA.d.ventas.forEach(v => {
      if (v.pedido_id !== 'dp-' + v.id || v.estado === 'cancelada' || pedidoDe(v.pedido_id) || S.borr[v.pedido_id]) return;
      const p = pedidoDeVenta(v); S.pedidos.push(p); juntaNuevo(p); aseguraCliente(p.cliente, p.tel); nuevos++;
    });
    if (nuevos) { escribe(); pideSinc(); }
    const L = [];
    PA.d.ventas.forEach(v => {
      if (!v.pedido_id) return; const p = pedidoDe(v.pedido_id), b = S.borr[v.pedido_id];
      if (p && Math.round(p.u || 1) > v.pedido_u) L.push(pedidoParaPartners(p));
      else if (!p && b && b > v.pedido_u) L.push({ pedido_id: v.pedido_id, u: b, cancelado: true, entregado: false, descuento: 0, pagado: 0, items: [] });
    });
    for (let i = 0; i < L.length; i += 40) await paManda('sincronizar', { pedidos: L.slice(i, i + 40) });
    if (L.length) PA.d = await paPide('GET', 'tablero');
    PA.error = ''; PA.leido = Date.now(); if (manual) toast('Partners al día');
  } catch (e) { PA.error = e.message; if (manual) toast(e.message); }
  PA.curso = false;
  /* No repinta encima de algo que se está escribiendo */
  if (!draft && (vista === 'inicio' || (vista === 'partners' && paV !== 'ajustes' && !$('#vista form :focus')))) render();
  if (PA.otra) { PA.otra = false; pidePartners(); }
}
/* La llama save(): cada cambio en un pedido ligado llega a Partners unos segundos después */
function pidePartners() { if (!paActivo()) return; clearTimeout(PA.t); PA.t = setTimeout(paSinc, 2000); }

/* Pedido de la página que llegó por el enlace de un Partner. No cuenta para nadie hasta que el dueño lo confirme */
const partnerRef = p => PA.d && PA.d.partners.find(x => x.codigo === p.ref || x.alias === p.ref);
const nomRef = p => { const q = partnerRef(p); return q ? q.nombre : p.ref; };
const refPorConfirmar = p => !!p.ref && (!PA.d || !!partnerRef(p)) && !p.socio && !p.refNo && p.estado !== 'cancelado';

/* Avisos para Inicio */
function alertasPartners(pon) {
  if (!PA.d) return; const V = PA.d.ventas, n = V.filter(v => v.estado === 'pendiente').length, r = V.filter(v => v.retenida && v.estado !== 'cancelada').length;
  const W = S.pedidos.filter(p => refPorConfirmar(p) && !p.nuevo && partnerRef(p));
  if (W.length) pon(2, plural(W.length, 'pedido llegó', 'pedidos llegaron') + ' por el enlace de un Partner', 'Confirma de quién es la venta', 'ver-pedido', W[0].id);
  if (n) pon(2, plural(n, 'venta', 'ventas') + ' de Partners por revisar', 'Apruébalas para que se vuelvan pedido', 'pa-ver', 'ventas');
  if (r) pon(2, plural(r, 'venta cobrada', 'ventas cobradas') + ' con descuento sin autorizar', 'La comisión está detenida hasta que decidas', 'pa-ver', 'ventas');
  PA.d.porCerrar.forEach(m => pon(3, 'Falta aprobar el corte de ' + nomMes(m), 'Tus Partners esperan su comisión', 'pa-ver', 'comisiones'));
  PA.d.cortes.forEach(c => { const f = PA.d.lineas.filter(l => l.periodo === c.periodo && faltaPagar(l) > 0).length; if (f) pon(3, 'Comisiones por transferir de ' + nomMes(c.periodo), plural(f, 'colaborador', 'colaboradores'), 'pa-ver', 'comisiones'); });
}
const nomMes = m => MES[+m.slice(5) - 1] + ' ' + m.slice(0, 4);
const pagadoA = l => suma(PA.d.transferencias.filter(t => !t.anulada && t.periodo === l.periodo && t.partner_id === l.partner_id), t => t.monto);
const faltaPagar = l => l.pagar - pagadoA(l);
