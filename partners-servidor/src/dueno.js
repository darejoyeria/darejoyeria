/* Lo que puede hacer el dueño. Todas estas rutas exigen la sesión del dueño. */
import { q, uno, todos, js, falla, texto, entero, numero, unoDe, idOk, mesOk, fechaOk, nuevoId, anotar } from './base.js';
import { invita } from './acceso.js';
import { urlEnlace, aliasLibre, pasoAlias, cambiaAlias } from './enlace.js';
import { config, periodoAbierto, recalcula, previoCorte, apruebaCorte } from './comisiones.js';
import { CLASES, CANALES, suma, tel10, usuarioLimpio, mueveMes, juntaClases, fechaHora, clabeOk } from '../../partners/js/reglas.js';

const partnerDe = async (env, id) => await uno(env.DB, 'SELECT * FROM partners WHERE id = ?', idOk(id, 'el colaborador')) || falla(404, 'no', 'No se encontró ese colaborador');
const ventaDe = async (env, id) => await uno(env.DB, 'SELECT * FROM ventas WHERE id = ?', idOk(id, 'la venta')) || falla(404, 'no', 'No se encontró esa venta');

export async function tablero(env, r) {
  const db = env.DB, cfg = await config(env), periodo = await periodoAbierto(env, r.ahora, cfg.general.hora_corte), desde = mueveMes(periodo, -12);
  const [previo, P, V, I, PR, C, L, T, A, B, meses, pend] = await Promise.all([
    previoCorte(env, r.ahora, periodo, cfg.general),
    todos(db, 'SELECT p.*, c.usuario, (SELECT MAX(uso) FROM sesiones s WHERE s.sujeto = p.id) ultimo FROM partners p JOIN credenciales c ON c.sujeto = p.id ORDER BY p.num'),
    todos(db, "SELECT folio, id, partner_id, cliente, tel, canal, notas, creada, estado, motivo, autorizado, pedido_id, pedido_u, neto, pagado, liquidado, descuento_ok, retenida, elegible, clases, periodo, pagada_en FROM ventas WHERE estado NOT IN ('cancelada','entregada') OR periodo >= ?1 OR creada >= ?2 ORDER BY folio DESC LIMIT 1500", desde, r.ahora - 400 * 864e5),
    todos(db, 'SELECT * FROM venta_items ORDER BY rowid DESC LIMIT 6000'),
    todos(db, 'SELECT * FROM prospectos ORDER BY creado DESC LIMIT 1000'),
    todos(db, 'SELECT * FROM cortes ORDER BY periodo DESC'), todos(db, 'SELECT * FROM corte_lineas ORDER BY periodo DESC, facturacion DESC'),
    todos(db, "SELECT id, periodo, partner_id, monto, fecha, banco, referencia, comprobante <> '' comprobante, registro, creada, anulada, motivo FROM transferencias ORDER BY creada DESC"),
    todos(db, 'SELECT * FROM ajustes ORDER BY creado DESC LIMIT 500'), todos(db, 'SELECT * FROM bitacora ORDER BY id DESC LIMIT 150'),
    todos(db, 'SELECT periodo, partner_id, SUM(elegible) facturacion, COUNT(*) pedidos FROM ventas WHERE elegible > 0 AND periodo >= ? GROUP BY periodo, partner_id', desde),
    todos(db, 'SELECT DISTINCT periodo FROM (SELECT periodo FROM ventas WHERE elegible > 0 UNION ALL SELECT periodo FROM ajustes) WHERE periodo < ? AND periodo NOT IN (SELECT periodo FROM cortes) ORDER BY periodo', periodo)]);
  const xV = {}; I.forEach(i => { (xV[i.venta_id] = xV[i.venta_id] || []).push(i); });
  for (const p of P) p.enlace = urlEnlace(env, p.alias);
  const mes = {}; previo.lineas.forEach(l => { mes[l.partner_id] = l; });
  return { ahora: r.ahora, periodo, config: cfg, niveles: previo.niveles, partners: P, mes, ventas: V.map(v => Object.assign(v, { clases: js(v.clases, {}), items: (xV[v.id] || []).sort((a, b) => a.n - b.n) })), prospectos: PR,
    cortes: C.map(c => Object.assign(c, { niveles: js(c.niveles, []) })), lineas: L, transferencias: T, ajustes: A, bitacora: B, meses, porCerrar: pend.map(x => x.periodo) };
}

/* ───── Colaboradores ───── */
const datosPartner = d => {
  const tel = tel10(texto(d.tel, 'teléfono', 20)); if (tel === null) falla(400, 'dato', 'El teléfono debe tener 10 dígitos');
  const clabe = texto(d.clabe, 'CLABE', 24).replace(/\s/g, ''); if (clabe && !clabeOk(clabe)) falla(400, 'dato', 'La CLABE no es válida. Son 18 dígitos');
  return { nombre: texto(d.nombre, 'el nombre', 80, 2), tel, correo: texto(d.correo, 'correo', 120), ciudad: texto(d.ciudad, 'ciudad', 80), notas: texto(d.notas, 'notas', 1000), banco: texto(d.banco, 'banco', 60), titular: texto(d.titular, 'titular', 80), clabe };
};
const enlace = (env, t) => env.SITIO + 'partners/#activar=' + t;
export async function creaPartner(env, r) {
  const db = env.DB, d = datosPartner(r.cuerpo), usuario = usuarioLimpio(texto(r.cuerpo.usuario, 'el usuario', 40, 3)), id = nuevoId();
  if (usuario.length < 3) falla(400, 'dato', 'El usuario debe tener al menos 3 letras o números');
  if (usuario === 'dueno' || await uno(db, 'SELECT 1 x FROM credenciales WHERE usuario = ?', usuario)) falla(409, 'usuario', 'Ese usuario ya existe. Prueba con otro');
  const num = (await uno(db, 'SELECT COALESCE(MAX(num), 0) + 1 n FROM partners')).n, codigo = 'DARE' + String(num).padStart(3, '0'), alias = await aliasLibre(env, d.nombre), inv = await invita(env, r, id, 72);
  try {
    await db.batch([
      q(db, "INSERT INTO partners (id, num, codigo, alias, nombre, tel, correo, ciudad, notas, estado, banco, clabe, titular, creado, u) VALUES (?,?,?,?,?,?,?,?,?,'invitado',?,?,?,?,?)", id, num, codigo, alias, d.nombre, d.tel, d.correo, d.ciudad, d.notas, d.banco, d.clabe, d.titular, r.ahora, r.ahora),
      q(db, 'INSERT INTO credenciales (sujeto, usuario, u) VALUES (?,?,?)', id, usuario, r.ahora), pasoAlias(env, alias, id, r.ahora), ...inv.pasos, anotar(db, r.ahora, 'dueno', 'creó colaborador', id, { codigo })]);
  } catch (e) { if (/UNIQUE/i.test(String(e && e.message))) falla(409, 'repetido', 'Ese usuario o código se acaba de usar. Intenta otra vez'); throw e; }
  return { ok: true, id, codigo, usuario, enlace: enlace(env, inv.token), vence: inv.vence };
}
export async function editaPartner(env, r) {
  const p = await partnerDe(env, r.cuerpo.id), d = datosPartner(r.cuerpo), al = await cambiaAlias(env, p, texto(r.cuerpo.alias, 'el enlace', 60), r.ahora);
  await env.DB.batch([...al.pasos, q(env.DB, 'UPDATE partners SET alias=?, nombre=?, tel=?, correo=?, ciudad=?, notas=?, banco=?, titular=?, clabe=?, u=? WHERE id=?', al.alias, d.nombre, d.tel, d.correo, d.ciudad, d.notas, d.banco, d.titular, d.clabe, r.ahora, p.id), anotar(env.DB, r.ahora, 'dueno', 'editó colaborador', p.id, al.alias !== p.alias && { alias: al.alias })]);
  return { ok: true, alias: al.alias };
}
export async function estadoPartner(env, r) {
  const p = await partnerDe(env, r.cuerpo.id), activo = r.cuerpo.activo === true, c = await uno(env.DB, 'SELECT hash FROM credenciales WHERE sujeto = ?', p.id);
  const e = activo ? (c.hash ? 'activo' : 'invitado') : 'suspendido';
  await env.DB.batch([q(env.DB, 'UPDATE partners SET estado = ?, u = ? WHERE id = ?', e, r.ahora, p.id), q(env.DB, 'DELETE FROM sesiones WHERE sujeto = ?', p.id), q(env.DB, 'DELETE FROM invitaciones WHERE sujeto = ? AND ? = 0', p.id, activo ? 1 : 0), anotar(env.DB, r.ahora, 'dueno', activo ? 'reactivó' : 'suspendió', p.id)]);
  return { ok: true, estado: e };
}
/* Restablecer: la contraseña anterior deja de servir, se cierran sus sesiones y se da un enlace de un solo uso */
export async function restablece(env, r) {
  const p = await partnerDe(env, r.cuerpo.id); if (p.estado === 'suspendido') falla(409, 'estado', 'Primero reactiva la cuenta');
  const inv = await invita(env, r, p.id, 72);
  await env.DB.batch([q(env.DB, "UPDATE credenciales SET sal = '', hash = '', u = ? WHERE sujeto = ?", r.ahora, p.id), q(env.DB, "UPDATE partners SET estado = 'invitado', u = ? WHERE id = ?", r.ahora, p.id), q(env.DB, 'DELETE FROM sesiones WHERE sujeto = ?', p.id), ...inv.pasos, anotar(env.DB, r.ahora, 'dueno', 'restableció el acceso', p.id)]);
  return { ok: true, enlace: enlace(env, inv.token), vence: inv.vence };
}

/* ───── Ventas ───── */
export async function revisaVenta(env, r) {
  const v = await ventaDe(env, r.cuerpo.id), a = unoDe(r.cuerpo.accion, ['revision', 'rechazar', 'reabrir'], 'acción');
  if (v.pedido_id) falla(409, 'estado', 'Esa venta ya tiene pedido. Cámbiala desde el pedido');
  if (a === 'reabrir' ? v.estado !== 'cancelada' : !['pendiente', 'revision'].includes(v.estado)) falla(409, 'estado', 'Esa venta ya cambió de estado');
  const motivo = a === 'rechazar' ? texto(r.cuerpo.motivo, 'el motivo', 200, 3) : '';
  await env.DB.batch([q(env.DB, 'UPDATE ventas SET estado = ?, motivo = ?, u = ? WHERE id = ? AND pedido_id IS NULL', a === 'rechazar' ? 'cancelada' : 'revision', motivo, r.ahora, v.id), anotar(env.DB, r.ahora, 'dueno', { revision: 'puso en revisión', rechazar: 'rechazó una venta', reabrir: 'reabrió una venta' }[a], v.id, motivo && { motivo })]);
  return { ok: true };
}
/* Aprobar = ligarla a UN pedido de Daré Dueño. La base impide que un pedido quede en dos ventas. */
export async function vinculaVenta(env, r) {
  const v = await ventaDe(env, r.cuerpo.id), ped = idOk(r.cuerpo.pedido_id, 'el pedido');
  if (v.pedido_id === ped) return { ok: true };
  if (v.pedido_id) falla(409, 'estado', 'Esa venta ya está ligada a otro pedido');
  if (!['pendiente', 'revision'].includes(v.estado)) falla(409, 'estado', 'Esa venta ya cambió de estado');
  try { await env.DB.batch([q(env.DB, "UPDATE ventas SET pedido_id = ?, estado = 'esperando', motivo = '', u = ? WHERE id = ? AND pedido_id IS NULL", ped, r.ahora, v.id), anotar(env.DB, r.ahora, 'dueno', 'aprobó una venta', v.id, { pedido: ped })]); }
  catch (e) { if (/UNIQUE/i.test(String(e && e.message))) falla(409, 'duplicado', 'Ese pedido ya cuenta para otra venta'); throw e; }
  return { ok: true };
}
/* Se ligó al pedido equivocado: vuelve a revisión, mientras no esté en un corte aprobado */
export async function desvincula(env, r) {
  const v = await ventaDe(env, r.cuerpo.id); if (!v.pedido_id) falla(409, 'estado', 'Esa venta no tiene pedido');
  if (await uno(env.DB, 'SELECT 1 x FROM corte_ventas WHERE venta_id = ?', v.id)) falla(409, 'corte', 'Esa venta ya está en un corte aprobado');
  await env.DB.batch([q(env.DB, "UPDATE ventas SET pedido_id = NULL, pedido_u = 0, estado = 'revision', neto = 0, pagado = 0, neto_clases = '{}', liquidado = 0, descuento_ok = 0, retenida = '', elegible = 0, clases = '{}', periodo = NULL, pagada_en = NULL, u = ? WHERE id = ?", r.ahora, v.id), anotar(env.DB, r.ahora, 'dueno', 'separó una venta de su pedido', v.id, { pedido: v.pedido_id })]);
  return { ok: true };
}
/* Un pedido que ya existía (por ejemplo, de la página) se le asigna a un colaborador */
export async function asignaPedido(env, r) {
  const d = r.cuerpo, p = await partnerDe(env, d.partner), ped = idOk(d.pedido_id, 'el pedido'), x = leePedido(d.pedido), id = nuevoId();
  if (await uno(env.DB, 'SELECT 1 x FROM ventas WHERE pedido_id = ?', ped)) falla(409, 'duplicado', 'Ese pedido ya cuenta para un colaborador');
  await env.DB.batch([
    q(env.DB, "INSERT INTO ventas (id, partner_id, clave, cliente, tel, canal, notas, creada, estado, autorizado, pedido_id, u) VALUES (?,?,?,?,?,?,'Asignada por DARÉ',?,'esperando',?,?,?)", id, p.id, 'ped:' + ped, texto(d.cliente, 'cliente', 80) || 'Cliente', tel10(texto(d.tel, 'teléfono', 30)) || '', CANALES.includes(d.canal) || d.canal === 'Página web' ? d.canal : 'Recomendación', r.ahora, suma(Object.values(x.bruto), y => y), ped, r.ahora),
    ...x.items.map((i, n) => q(env.DB, 'INSERT INTO venta_items (venta_id, n, codigo, nombre, clase, cantidad, precio) VALUES (?,?,?,?,?,?,?)', id, n, i.codigo, i.nombre, i.clase, i.cantidad, Math.round(i.importe / i.cantidad))),
    anotar(env.DB, r.ahora, 'dueno', 'asignó un pedido', id, { pedido: ped, codigo: p.codigo })]);
  return { ok: true, id };
}
function leePedido(d) {
  if (!d || !Array.isArray(d.items) || d.items.length > 60) falla(400, 'dato', 'El pedido no se puede leer');
  const items = d.items.map(i => ({ codigo: texto(i.codigo, 'código', 40), nombre: texto(i.nombre, 'nombre', 160), clase: unoDe(i.clase, Object.keys(CLASES).concat('envio'), 'material'), cantidad: entero(i.cantidad, 'cantidad', 1, 999), importe: entero(i.importe, 'importe', 0, 1e10) }));
  const prod = items.filter(i => i.clase !== 'envio'), bruto = juntaClases(prod.map(i => ({ [i.clase]: i.importe })));
  return { items, bruto, envio: suma(items, i => i.importe) - suma(prod, i => i.importe), descuento: entero(d.descuento, 'descuento', 0, 1e10), pagado: entero(d.pagado, 'pagado', -1e10, 1e10), u: entero(d.u, 'versión', 0, 1e15), cancelado: d.cancelado === true, entregado: d.entregado === true };
}
/* Daré Dueño avisa cómo van los pedidos ligados. Un aviso viejo (u menor o igual) no cambia nada. */
export async function sincroniza(env, r) {
  const L = r.cuerpo.pedidos; if (!Array.isArray(L) || L.length > 40) falla(400, 'dato', 'Manda hasta 40 pedidos');
  const { general } = await config(env), hechos = [];
  for (const d of L) {
    const ped = idOk(d.pedido_id, 'el pedido'), x = leePedido(d), v = await uno(env.DB, 'SELECT * FROM ventas WHERE pedido_id = ?', ped);
    if (!v || x.u <= v.pedido_u) continue;
    const neto = Math.max(0, suma(Object.values(x.bruto), y => y) - x.descuento), total = neto + x.envio;
    const liquidado = !x.cancelado && neto > 0 && x.pagado >= total ? 1 : 0;
    const estado = x.cancelado ? 'cancelada' : !liquidado ? 'esperando' : x.entregado ? 'entregada' : 'pagada';
    const { n, pasos } = await recalcula(env, r.ahora, v, { pedido_u: x.u, neto, pagado: x.pagado, neto_clases: JSON.stringify(x.bruto), liquidado, estado, motivo: x.cancelado ? 'Pedido cancelado' : '' }, general);
    if (n.estado !== v.estado || n.elegible !== v.elegible || n.retenida !== v.retenida) pasos.push(anotar(env.DB, r.ahora, 'dueno', 'pedido actualizado', v.id, { de: v.estado, a: n.estado, cuenta: n.elegible / 100, retenida: n.retenida || undefined }));
    await env.DB.batch(pasos); hechos.push({ id: v.id, estado: n.estado, elegible: n.elegible, retenida: n.retenida });
  }
  return { ok: true, hechos };
}
export async function autorizaDescuento(env, r) {
  const v = await ventaDe(env, r.cuerpo.id); if (v.retenida !== 'descuento') falla(409, 'estado', 'Esa venta no está detenida por descuento');
  const { general } = await config(env), { pasos } = await recalcula(env, r.ahora, v, { descuento_ok: 1 }, general);
  await env.DB.batch(pasos.concat(anotar(env.DB, r.ahora, 'dueno', 'autorizó un descuento', v.id, { autorizado: v.autorizado / 100, cobrado: v.neto / 100, motivo: texto(r.cuerpo.motivo, 'motivo', 200) }))); return { ok: true };
}
/* Una venta que se cobró a tiempo pero se registró tarde puede regresar a su mes, si ese corte sigue abierto */
export async function mueveVenta(env, r) {
  const v = await ventaDe(env, r.cuerpo.id), p = mesOk(r.cuerpo.periodo), motivo = texto(r.cuerpo.motivo, 'el motivo', 200, 3), { general } = await config(env), ab = await periodoAbierto(env, r.ahora, general.hora_corte);
  if (!v.elegible) falla(409, 'estado', 'Esa venta todavía no cuenta');
  if (![ab, mueveMes(ab, -1)].includes(p)) falla(409, 'mes', 'Solo se puede mover al mes abierto o al anterior');
  if (await uno(env.DB, 'SELECT 1 x FROM cortes WHERE periodo IN (?, ?)', p, v.periodo)) falla(409, 'corte', 'Ese corte ya está aprobado. Usa un ajuste');
  await env.DB.batch([q(env.DB, 'UPDATE ventas SET periodo = ?, u = ? WHERE id = ?', p, r.ahora, v.id), anotar(env.DB, r.ahora, 'dueno', 'movió una venta de mes', v.id, { de: v.periodo, a: p, motivo })]);
  return { ok: true };
}
export async function ajuste(env, r) {
  const p = await partnerDe(env, r.cuerpo.partner), monto = entero(r.cuerpo.monto, 'monto', -1e9, 1e9), motivo = texto(r.cuerpo.motivo, 'el motivo', 200, 3), id = 'man:' + idOk(r.cuerpo.clave, 'la clave'), { general } = await config(env);
  if (!monto) falla(400, 'dato', 'El monto no puede ser cero');
  const per = await periodoAbierto(env, r.ahora, general.hora_corte), pend = r.cuerpo.periodo ? mesOk(r.cuerpo.periodo) : per;
  if (pend > per || await uno(env.DB, 'SELECT 1 x FROM cortes WHERE periodo = ?', pend)) falla(409, 'corte', 'Ese mes no acepta ajustes');
  if (await uno(env.DB, 'SELECT 1 x FROM ajustes WHERE id = ?', id)) return { ok: true };
  await env.DB.batch([q(env.DB, "INSERT INTO ajustes (id, partner_id, periodo, monto, motivo, tipo, creado) VALUES (?,?,?,?,?,'manual',?)", id, p.id, pend, monto, motivo, r.ahora), anotar(env.DB, r.ahora, 'dueno', 'registró un ajuste', p.id, { monto: monto / 100, motivo, mes: pend })]);
  return { ok: true };
}

/* ───── Cortes y transferencias ───── */
export async function verPrevio(env, r) { const { general } = await config(env), P = await previoCorte(env, r.ahora, mesOk(r.q.periodo), general); delete P.ventas; return P; }
export async function aprueba(env, r) { const { general } = await config(env); return apruebaCorte(env, r.ahora, mesOk(r.cuerpo.periodo), general, entero(r.cuerpo.pagar, 'total', 0, 1e12), texto(r.cuerpo.nota, 'nota', 300)); }
export async function transfiere(env, r) {
  const d = r.cuerpo, id = idOk(d.clave, 'la clave'), per = mesOk(d.periodo), p = await partnerDe(env, d.partner), monto = entero(d.monto, 'importe', 1, 1e10), fecha = fechaOk(d.fecha), comp = d.comprobante || '';
  if (await uno(env.DB, 'SELECT 1 x FROM transferencias WHERE id = ?', id)) return { ok: true, id };
  if (fecha > fechaHora(r.ahora).fecha) falla(400, 'dato', 'La fecha no puede ser futura');
  if (comp && (typeof comp !== 'string' || comp.length > 700000 || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(comp))) falla(400, 'dato', 'El comprobante debe ser una imagen de menos de 500 KB');
  try {
    await env.DB.batch([q(env.DB, 'INSERT INTO transferencias (id, periodo, partner_id, monto, fecha, banco, referencia, comprobante, registro, creada) VALUES (?,?,?,?,?,?,?,?,?,?)', id, per, p.id, monto, fecha, texto(d.banco, 'banco o método', 60, 2), texto(d.referencia, 'la referencia', 60, 1), comp, texto(d.registro, 'quién registra', 60, 2), r.ahora),
      anotar(env.DB, r.ahora, 'dueno', 'registró una transferencia', p.id, { corte: per, monto: monto / 100, referencia: d.referencia })]);
  } catch (e) { if (/transferencia mayor/i.test(String(e && e.message))) falla(409, 'monto', 'Ese importe es mayor a lo que falta pagar, o el corte no está aprobado'); throw e; }
  return { ok: true, id };
}
export async function anulaTransferencia(env, r) {
  const id = idOk(r.cuerpo.id, 'la transferencia'), motivo = texto(r.cuerpo.motivo, 'el motivo', 200, 3);
  const x = await q(env.DB, 'UPDATE transferencias SET anulada = ?, motivo = ? WHERE id = ? AND anulada IS NULL RETURNING partner_id', r.ahora, motivo, id).first(); if (!x) falla(409, 'estado', 'Esa transferencia ya estaba anulada');
  await anotar(env.DB, r.ahora, 'dueno', 'anuló una transferencia', x.partner_id, { id, motivo }).run(); return { ok: true };
}
export async function comprobante(env, r) { const x = await uno(env.DB, "SELECT comprobante FROM transferencias WHERE id = ? AND comprobante <> ''", idOk(r.q.id, 'el comprobante')); if (!x) falla(404, 'no', 'No hay comprobante'); return { imagen: x.comprobante }; }

/* ───── Configuración ───── */
export async function guardaConfig(env, r) {
  const d = r.cuerpo, g = {}, m = {};
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(d.hora_corte || '')) falla(400, 'dato', 'Revisa la hora límite'); g.hora_corte = d.hora_corte;
  g.desc_max = numero(d.desc_max, 'descuento permitido', 0, 50);
  if (!Array.isArray(d.clases)) falla(400, 'dato', 'Elige los materiales'); g.clases = d.clases.map(c => unoDe(c, Object.keys(CLASES), 'materiales'));
  g.topes = {}; for (const c in d.topes || {}) { unoDe(c, Object.keys(CLASES), 'materiales'); if (d.topes[c] != null) g.topes[c] = numero(d.topes[c], 'tope de ' + CLASES[c], 0, 100); }
  for (const c in d.margenes || {}) { unoDe(c, Object.keys(CLASES), 'materiales'); const x = d.margenes[c]; m[c] = x.gramo != null ? { gramo: numero(x.gramo, 'precio por gramo', 1, 1e6), gana: numero(x.gana, 'utilidad por gramo', 0, x.gramo) } : { pct: numero(x.pct, 'utilidad', 0, 100) }; }
  const pon = (k, v) => q(env.DB, 'INSERT INTO config (clave, valor, u) VALUES (?1,?2,?3) ON CONFLICT (clave) DO UPDATE SET valor = ?2, u = ?3', k, JSON.stringify(v), r.ahora);
  await env.DB.batch([pon('general', g), pon('margenes', m), anotar(env.DB, r.ahora, 'dueno', 'cambió la configuración', '', g)]); return { ok: true };
}
export async function guardaNiveles(env, r) {
  const L = r.cuerpo.niveles, { general } = await config(env), ab = await periodoAbierto(env, r.ahora, general.hora_corte), desde = r.cuerpo.desde === 'siguiente' ? mueveMes(ab, 1) : ab;
  if (!Array.isArray(L) || L.length < 1 || L.length > 8) falla(400, 'dato', 'Revisa los niveles');
  const N = L.map((n, i) => ({ k: ['bronce', 'plata', 'oro', 'diamante'][i] || 'n' + i, nombre: texto(n.nombre, 'nombre del nivel', 20, 2), desde: numero(n.desde, 'mínimo', 0, 1e8), pct: numero(n.pct, 'porcentaje', 0, 60) }));
  N.forEach((n, i) => { if (i && n.desde <= N[i - 1].desde) falla(400, 'dato', 'Cada nivel debe empezar más arriba que el anterior'); });
  await env.DB.batch([
    q(env.DB, 'DELETE FROM niveles WHERE desde_periodo > ?', desde),
    q(env.DB, 'INSERT INTO niveles (desde_periodo, datos, u) VALUES (?1,?2,?3) ON CONFLICT (desde_periodo) DO UPDATE SET datos = ?2, u = ?3', desde, JSON.stringify(N), r.ahora), anotar(env.DB, r.ahora, 'dueno', 'cambió los niveles', desde, N)]);
  return { ok: true, desde };
}
/* Copia completa para guardar en archivo. Sin contraseñas, sesiones ni imágenes de comprobantes. */
export async function respaldo(env, r) {
  const o = { formato: 'dare-partners', hecho: new Date(r.ahora).toISOString() };
  for (const t of ['config', 'niveles', 'partners', 'prospectos', 'ventas', 'venta_items', 'ajustes', 'cortes', 'corte_lineas', 'corte_ventas', 'bitacora']) o[t] = await todos(env.DB, 'SELECT * FROM ' + t);
  o.usuarios = await todos(env.DB, 'SELECT sujeto, usuario FROM credenciales');
  o.transferencias = await todos(env.DB, 'SELECT id, periodo, partner_id, monto, fecha, banco, referencia, registro, creada, anulada, motivo FROM transferencias'); return o;
}
