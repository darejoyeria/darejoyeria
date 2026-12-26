/* Lo que puede hacer un partner. Cada consulta lleva su propio id, tomado de la sesión y nunca de lo que mande el teléfono. */
import { q, uno, todos, js, falla, texto, entero, unoDe, idOk, nuevoId, anotar } from './base.js';
import { limite } from './acceso.js';
import { urlEnlace } from './enlace.js';
import { config, periodoAbierto, resumenMes } from './comisiones.js';
import { CANALES, SEGUIMIENTO, CLASES, claseDe, centavos, suma, tel10, clabeOk, ultimoDia } from '../../partners/js/reglas.js';

export async function tablero(env, r, yo) {
  const db = env.DB, id = yo.partner.id, { general } = await config(env), periodo = await periodoAbierto(env, r.ahora, general.hora_corte);
  const [mes, V, I, P, L, T, A, sinCorte, usr] = await Promise.all([
    resumenMes(env, id, periodo, general),
    todos(db, 'SELECT folio, id, cliente, tel, canal, notas, creada, estado, motivo, autorizado, neto, elegible, periodo, retenida, pagada_en FROM ventas WHERE partner_id = ? ORDER BY folio DESC LIMIT 300', id),
    todos(db, 'SELECT i.venta_id, i.codigo, i.nombre, i.talla, i.cantidad, i.precio, i.promo FROM venta_items i JOIN ventas v ON v.id = i.venta_id WHERE v.partner_id = ? ORDER BY v.folio DESC, i.n LIMIT 2000', id),
    todos(db, 'SELECT id, nombre, tel, interes, canal, estado, notas, creado FROM prospectos WHERE partner_id = ? ORDER BY creado DESC LIMIT 500', id),
    todos(db, 'SELECT periodo, facturacion, pedidos, nivel, pct, comision, ajustes, saldo_ant, pagar, saldo_sig FROM corte_lineas WHERE partner_id = ? ORDER BY periodo DESC', id),
    todos(db, "SELECT id, periodo, monto, fecha, banco, referencia, comprobante <> '' comprobante FROM transferencias WHERE partner_id = ? AND anulada IS NULL ORDER BY fecha DESC, creada DESC", id),
    todos(db, 'SELECT periodo, monto, motivo, creado FROM ajustes WHERE partner_id = ? ORDER BY creado DESC LIMIT 100', id),
    /* meses que ya cerraron por fecha pero cuyo corte aún no se aprueba */
    todos(db, 'SELECT DISTINCT periodo FROM ventas WHERE partner_id = ? AND elegible > 0 AND periodo < ? AND periodo NOT IN (SELECT periodo FROM cortes)', id, periodo),
    uno(db, 'SELECT usuario FROM credenciales WHERE sujeto = ?', id)]);
  const enCorte = [];
  for (const x of sinCorte) { const m = await resumenMes(env, id, x.periodo, general); enCorte.push({ periodo: x.periodo, facturacion: m.facturacion, nivel: m.nivel.nombre, pct: m.pct, total: m.total }); }
  const p = yo.partner;
  return {
    perfil: { nombre: p.nombre, codigo: p.codigo, usuario: usr.usuario, tel: p.tel, correo: p.correo, ciudad: p.ciudad, banco: p.banco, titular: p.titular, clabe: p.clabe ? '•••• ' + p.clabe.slice(-4) : '', enlace: await urlEnlace(env, p.codigo) },
    mes: { periodo, facturacion: mes.facturacion, pedidos: mes.pedidos, nivel: mes.nivel, siguiente: mes.siguiente, falta: mes.falta, pct: mes.pct, comision: mes.comision, ajustes: mes.ajustes, saldo_ant: mes.saldo_ant, total: mes.total, cierra: ultimoDia(periodo), hora: general.hora_corte },
    niveles: mes.niveles, topes: general.topes, clases: general.clases, enCorte,
    ventas: V.map(v => Object.assign(v, { items: I.filter(i => i.venta_id === v.id).map(({ venta_id, ...i }) => i) })), prospectos: P, cortes: L, transferencias: T, ajustes: A
  };
}

/* La pieza, su precio y su material salen del catálogo publicado. Lo que mande el teléfono no cuenta. */
export async function piezas(env, r, lista, clases) {
  if (!Array.isArray(lista) || !lista.length || lista.length > 20) falla(400, 'dato', 'Agrega entre 1 y 20 piezas');
  const cat = await env.catalogo(r.ahora), M = {};
  if (!cat) falla(503, 'catalogo', 'No se pudo revisar el catálogo. Intenta en un momento');
  cat.forEach(p => { M[String(p.codigo).toUpperCase()] = { p, v: p }; (p.tallas || []).forEach(t => { M[String(t.codigo).toUpperCase()] = { p, v: t }; }); });
  return lista.map(i => {
    const c = texto(i && i.codigo, 'código', 40, 1).toUpperCase(), x = M[c], cantidad = entero(i.cantidad, 'cantidad', 1, 20);
    if (!x || x.p.ejemplo) falla(400, 'pieza', 'La pieza ' + c + ' no está en el catálogo');
    if (x.v === x.p && x.p.tallas && x.p.tallas.length) falla(400, 'pieza', 'Elige la talla de ' + c);
    if (x.p.agotado || x.v.agotado) falla(409, 'pieza', 'La pieza ' + c + ' está agotada');
    const precio = x.v.precio != null ? x.v.precio : x.p.precio, clase = claseDe(x.p);
    if (!(precio > 0)) falla(409, 'pieza', 'La pieza ' + c + ' no tiene precio publicado. Pregunta a DARÉ');
    if (!clases.includes(clase)) falla(409, 'pieza', 'La pieza ' + c + ' no está autorizada para Partners');
    return { codigo: c, nombre: String(x.p.nombre).slice(0, 120), talla: String(x.v.talla || ''), material: x.p.material || '', tipo: x.p.tipo || '', clase, cantidad, precio: centavos(precio), promo: x.p.promo ? 1 : 0 };
  });
}
export async function registraVenta(env, r, yo) {
  const db = env.DB, d = r.cuerpo, id = yo.partner.id, clave = idOk(d.clave, 'la clave de la venta');
  const ya = await uno(db, 'SELECT folio, id FROM ventas WHERE partner_id = ? AND clave = ?', id, clave);
  if (ya) return { ok: true, folio: ya.folio, repetida: true }; // el mismo envío dos veces cuenta una
  await limite(env, r, 'venta:' + id, 40, 60);
  const cliente = texto(d.cliente, 'el nombre del cliente', 80, 2), tel = tel10(texto(d.tel, 'teléfono', 20, 1)); if (!tel) falla(400, 'dato', 'El teléfono debe tener 10 dígitos');
  const canal = unoDe(d.canal, CANALES, 'canal'), notas = texto(d.notas, 'notas', 500), { general } = await config(env), L = await piezas(env, r, d.items, general.clases), total = suma(L, i => i.precio * i.cantidad), v = nuevoId();
  try {
    await db.batch([
      q(db, "INSERT INTO ventas (id, partner_id, clave, cliente, tel, canal, notas, creada, estado, autorizado, u) VALUES (?,?,?,?,?,?,?,?,'pendiente',?,?)", v, id, clave, cliente, tel, canal, notas, r.ahora, total, r.ahora),
      ...L.map((i, n) => q(db, 'INSERT INTO venta_items (venta_id, n, codigo, nombre, talla, material, tipo, clase, cantidad, precio, promo) VALUES (?,?,?,?,?,?,?,?,?,?,?)', v, n, i.codigo, i.nombre, i.talla, i.material, i.tipo, i.clase, i.cantidad, i.precio, i.promo)),
      anotar(db, r.ahora, id, 'registró una venta', v, { total: total / 100 })]);
  } catch (e) { if (!/UNIQUE/i.test(String(e && e.message))) throw e; }
  const f = await uno(db, 'SELECT folio FROM ventas WHERE partner_id = ? AND clave = ?', id, clave);
  return { ok: true, folio: f.folio };
}
export async function retiraVenta(env, r, yo) {
  const id = idOk(r.cuerpo.id, 'la venta');
  const x = await q(env.DB, "UPDATE ventas SET estado = 'cancelada', motivo = 'La retiró el partner', u = ? WHERE id = ? AND partner_id = ? AND estado IN ('pendiente','revision') AND pedido_id IS NULL RETURNING folio", r.ahora, id, yo.partner.id).first();
  if (!x) falla(409, 'estado', 'Esa venta ya no se puede retirar');
  await anotar(env.DB, r.ahora, yo.partner.id, 'retiró una venta', id).run(); return { ok: true };
}
export async function guardaProspecto(env, r, yo) {
  const d = r.cuerpo, db = env.DB, me = yo.partner.id, nombre = texto(d.nombre, 'el nombre', 80, 2), tel = tel10(texto(d.tel, 'teléfono', 20, 1)); if (!tel) falla(400, 'dato', 'El teléfono debe tener 10 dígitos');
  const interes = texto(d.interes, 'interés', 160), canal = unoDe(d.canal, CANALES, 'canal'), estado = unoDe(d.estado || 'nuevo', Object.keys(SEGUIMIENTO), 'seguimiento'), notas = texto(d.notas, 'notas', 500);
  if (d.id) {
    const x = await q(db, 'UPDATE prospectos SET nombre=?, tel=?, interes=?, canal=?, estado=?, notas=?, u=? WHERE id=? AND partner_id=? RETURNING id', nombre, tel, interes, canal, estado, notas, r.ahora, idOk(d.id, 'el prospecto'), me).first();
    if (!x) falla(404, 'no', 'No se encontró ese prospecto'); return { ok: true, id: x.id };
  }
  await limite(env, r, 'prospecto:' + me, 60, 60);
  if (await uno(db, 'SELECT 1 x FROM prospectos WHERE partner_id = ? AND tel = ?', me, tel)) falla(409, 'repetido', 'Ya tienes un prospecto con ese teléfono');
  const id = nuevoId();
  await db.batch([q(db, 'INSERT INTO prospectos (id, partner_id, nombre, tel, interes, canal, estado, notas, creado, u) VALUES (?,?,?,?,?,?,?,?,?,?)', id, me, nombre, tel, interes, canal, estado, notas, r.ahora, r.ahora), anotar(db, r.ahora, me, 'registró un prospecto', id)]);
  return { ok: true, id };
}
export async function guardaPerfil(env, r, yo) {
  const d = r.cuerpo, tel = tel10(texto(d.tel, 'teléfono', 20)); if (tel === null) falla(400, 'dato', 'El teléfono debe tener 10 dígitos');
  const correo = texto(d.correo, 'correo', 120); if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) falla(400, 'dato', 'Revisa el correo');
  /* La CLABE solo cambia si se escribe una nueva; el portal nunca recibe la completa */
  const c = texto(d.clabe, 'CLABE', 24).replace(/\s/g, ''), nueva = c ? (clabeOk(c) ? c : falla(400, 'dato', 'La CLABE no es válida. Son 18 dígitos')) : yo.partner.clabe;
  await env.DB.batch([q(env.DB, 'UPDATE partners SET tel=?, correo=?, ciudad=?, banco=?, titular=?, clabe=?, u=? WHERE id=?', tel, correo, texto(d.ciudad, 'ciudad', 80), texto(d.banco, 'banco', 60), texto(d.titular, 'titular', 80), nueva, r.ahora, yo.partner.id),
    anotar(env.DB, r.ahora, yo.partner.id, nueva !== yo.partner.clabe ? 'cambió su CLABE' : 'editó su perfil')]);
  return { ok: true };
}
export async function comprobante(env, r, yo) {
  const x = await uno(env.DB, "SELECT comprobante FROM transferencias WHERE id = ? AND partner_id = ? AND anulada IS NULL AND comprobante <> ''", idOk(r.q.id, 'el comprobante'), yo.partner.id);
  if (!x) falla(404, 'no', 'No hay comprobante'); return { imagen: x.comprobante };
}
