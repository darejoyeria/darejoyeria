/* Qué suma, a qué mes, cuánto se paga. Todo se calcula aquí a partir de lo que el dueño confirmó. */
import { q, uno, todos, js, falla, anotar } from './base.js';
import { NIVELES_INICIALES, calcula, comisionDe, juntaClases, nivelDe, suma, periodoDe, mueveMes, yaCerro, reparte } from '../../partners/js/reglas.js';

export const GENERAL = { hora_corte: '18:00', desc_max: 0, clases: ['plata', 'acero', 'laminado', 'oro_nacional', 'oro_italiano', 'oro_otro'], topes: {} };
export const MARGENES = { plata: { pct: 50 }, acero: { pct: 50 }, laminado: { pct: 50 }, oro_nacional: { gramo: 2400, gana: 800 }, oro_italiano: { gramo: 2700, gana: 800 } };
export async function config(env) {
  const L = await todos(env.DB, "SELECT clave, valor FROM config WHERE clave IN ('general', 'margenes')"), c = Object.fromEntries(L.map(x => [x.clave, js(x.valor, {})]));
  return { general: Object.assign({}, GENERAL, c.general), margenes: Object.assign({}, MARGENES, c.margenes) };
}
export async function nivelesDe(env, periodo) {
  const n = await uno(env.DB, 'SELECT datos FROM niveles WHERE desde_periodo <= ? ORDER BY desde_periodo DESC LIMIT 1', periodo);
  return n ? js(n.datos, NIVELES_INICIALES) : NIVELES_INICIALES;
}
/* Primer mes sin corte aprobado a partir del que toca por la hora */
export async function periodoAbierto(env, ahora, horaCorte) {
  let p = periodoDe(ahora, horaCorte);
  while (await uno(env.DB, 'SELECT 1 x FROM cortes WHERE periodo = ?', p)) p = mueveMes(p, 1);
  return p;
}
const comoVenta = v => ({ elegible: v.elegible, clases: js(v.clases, {}) });

/* ───── Recalcula una venta con lo que dice su pedido ─────
   cambios: lo nuevo que llegó. Regresa los pasos para la base; no guarda nada por su cuenta. */
export async function recalcula(env, ahora, v, cambios, gen) {
  const n = Object.assign({}, v, cambios), clases = js(n.neto_clases, {});
  n.retenida = n.liquidado && !n.descuento_ok && n.neto < Math.floor(n.autorizado * (100 - gen.desc_max) / 100) ? 'descuento' : '';
  const cuenta = n.liquidado && !n.retenida && n.neto > 0 && n.estado !== 'cancelada';
  n.elegible = cuenta ? n.neto : 0; n.clases = JSON.stringify(cuenta ? reparte(clases, n.neto) : {});
  const enCorte = await uno(env.DB, 'SELECT periodo FROM corte_ventas WHERE venta_id = ?', v.id);
  if (enCorte) n.periodo = enCorte.periodo; // ya se pagó en ese mes: cualquier cambio será un ajuste
  else if (cuenta) {
    const cerrado = n.periodo && await uno(env.DB, 'SELECT 1 x FROM cortes WHERE periodo = ?', n.periodo);
    if (!n.periodo || cerrado) { n.periodo = await periodoAbierto(env, ahora, gen.hora_corte); n.pagada_en = ahora; }
  }
  const pasos = [q(env.DB, `UPDATE ventas SET estado=?, motivo=?, pedido_id=?, pedido_u=?, neto=?, pagado=?, neto_clases=?, liquidado=?, descuento_ok=?, retenida=?, elegible=?, clases=?, periodo=?, pagada_en=?, autorizado=?, u=? WHERE id=?`,
    n.estado, n.motivo, n.pedido_id, n.pedido_u, n.neto, n.pagado, n.neto_clases, n.liquidado, n.descuento_ok, n.retenida, n.elegible, n.clases, n.periodo, n.pagada_en, n.autorizado, ahora, v.id)];
  if (enCorte) pasos.push(...await ajusteDeCorte(env, ahora, n.partner_id, enCorte.periodo, gen, n));
  return { n, pasos };
}

/* Devoluciones después del corte: el corte no se toca. Se vuelve a calcular cómo habría quedado ese mes
   y la diferencia se registra como ajuste en el mes abierto. Nunca sube más de lo que ya se aprobó. */
export async function ajusteDeCorte(env, ahora, partner, periodo, gen, cambiada) {
  const db = env.DB, corte = await uno(db, 'SELECT * FROM cortes WHERE periodo = ?', periodo), linea = await uno(db, 'SELECT * FROM corte_lineas WHERE periodo = ? AND partner_id = ?', periodo, partner);
  if (!corte || !linea) return [];
  const L = (await todos(db, 'SELECT c.venta_id, c.elegible antes, c.clases clases_antes, v.elegible, v.clases FROM corte_ventas c JOIN ventas v ON v.id = c.venta_id WHERE c.periodo = ? AND c.partner_id = ?', periodo, partner)).map(x => {
    if (cambiada && cambiada.id === x.venta_id) { x.elegible = cambiada.elegible; x.clases = cambiada.clases; }
    return x.elegible >= x.antes ? { elegible: x.antes, clases: js(x.clases_antes, {}) } : comoVenta(x);
  });
  const fact = suma(L, x => x.elegible), niveles = js(corte.niveles, []), pct = nivelDe(fact, niveles).nivel.pct;
  const debio = comisionDe(juntaClases(L.map(x => x.clases)), Math.min(pct, linea.pct), js(corte.topes, {}));
  const ya = await uno(db, "SELECT COUNT(*) n, COALESCE(SUM(monto), 0) t FROM ajustes WHERE tipo = 'auto' AND corte_origen = ? AND partner_id = ?", periodo, partner);
  const dif = debio - linea.comision - ya.t;
  if (!dif) return [];
  const abierto = await periodoAbierto(env, ahora, gen.hora_corte), motivo = dif < 0 ? 'Devolución o cancelación de una venta de ' + periodo : 'Se corrigió una venta de ' + periodo;
  /* El id depende de cuántos ajustes había: si dos aparatos avisan a la vez, solo entra uno */
  return [q(db, "INSERT INTO ajustes (id, partner_id, periodo, monto, motivo, tipo, corte_origen, creado) VALUES (?,?,?,?,?,'auto',?,?) ON CONFLICT (id) DO NOTHING", 'auto:' + periodo + ':' + partner + ':' + ya.n, partner, abierto, dif, motivo, periodo, ahora),
    anotar(db, ahora, 'sistema', 'ajuste por devolución', partner, { corte: periodo, monto: dif / 100 })];
}

/* ───── Resumen de un partner en un mes abierto ───── */
export async function resumenMes(env, partner, periodo, gen) {
  const [V, A, S, niveles] = await Promise.all([
    todos(env.DB, 'SELECT elegible, clases FROM ventas WHERE partner_id = ? AND periodo = ? AND elegible > 0', partner, periodo),
    uno(env.DB, 'SELECT COALESCE(SUM(monto), 0) t FROM ajustes WHERE partner_id = ? AND periodo = ?', partner, periodo),
    uno(env.DB, 'SELECT saldo_sig FROM corte_lineas WHERE partner_id = ? AND periodo < ? ORDER BY periodo DESC LIMIT 1', partner, periodo),
    nivelesDe(env, periodo)]);
  const c = calcula(V.map(comoVenta), niveles, gen.topes), saldo = S ? S.saldo_sig : 0;
  return Object.assign(c, { ajustes: A.t, saldo_ant: saldo, total: c.comision + A.t + saldo, niveles });
}

/* ───── Corte mensual (también da las cifras del mes en curso) ───── */
export async function previoCorte(env, ahora, periodo, gen) {
  const db = env.DB;
  const [V, A, S, P, niveles, hecho, antes, dudas] = await Promise.all([
    todos(db, 'SELECT id, folio, partner_id, pedido_id, elegible, clases FROM ventas WHERE periodo = ? AND elegible > 0 ORDER BY folio', periodo),
    todos(db, 'SELECT partner_id, monto FROM ajustes WHERE periodo = ?', periodo),
    todos(db, 'SELECT l.partner_id, l.saldo_sig FROM corte_lineas l WHERE l.periodo = (SELECT MAX(periodo) FROM corte_lineas m WHERE m.partner_id = l.partner_id AND m.periodo < ?) AND l.saldo_sig < 0', periodo),
    todos(db, 'SELECT id, codigo, nombre FROM partners'), nivelesDe(env, periodo),
    uno(db, 'SELECT 1 x FROM cortes WHERE periodo = ?', periodo),
    uno(db, 'SELECT MIN(periodo) p FROM (SELECT periodo FROM ventas WHERE elegible > 0 AND periodo < ?1 UNION ALL SELECT periodo FROM ajustes WHERE periodo < ?1) WHERE periodo NOT IN (SELECT periodo FROM cortes)', periodo),
    uno(db, "SELECT COALESCE(SUM(retenida <> '' AND estado <> 'cancelada'), 0) retenidas, COALESCE(SUM(estado IN ('pendiente', 'revision')), 0) por_revisar, COALESCE(SUM(estado = 'esperando'), 0) sin_pagar FROM ventas")]);
  const ids = new Set([...V.map(x => x.partner_id), ...A.map(x => x.partner_id), ...S.map(x => x.partner_id)]);
  const lineas = P.filter(p => ids.has(p.id)).map(p => {
    const c = calcula(V.filter(v => v.partner_id === p.id).map(comoVenta), niveles, gen.topes);
    const aj = suma(A.filter(a => a.partner_id === p.id), a => a.monto), sa = (S.find(s => s.partner_id === p.id) || { saldo_sig: 0 }).saldo_sig, t = c.comision + aj + sa;
    return { partner_id: p.id, codigo: p.codigo, nombre: p.nombre, facturacion: c.facturacion, pedidos: c.pedidos, nivel: c.nivel.nombre, k: c.nivel.k, falta: c.falta, siguiente: c.siguiente ? c.siguiente.nombre : '', pct: c.pct, comision: c.comision, ajustes: aj, saldo_ant: sa, total: t, pagar: Math.max(0, t), saldo_sig: Math.min(0, t) };
  }).sort((a, b) => b.facturacion - a.facturacion);
  const impide = hecho ? 'Este corte ya está aprobado' : !yaCerro(periodo, ahora, gen.hora_corte) ? 'Se puede aprobar el último día del mes, después de las ' + gen.hora_corte : antes.p ? 'Primero aprueba el corte de ' + antes.p : !lineas.length ? 'No hay ventas ni ajustes en este mes' : '';
  return { periodo, lineas, niveles, ventas: V, facturacion: suma(lineas, l => l.facturacion), pagar: suma(lineas, l => l.pagar), dudas, impide, sumaAjustes: suma(A, a => a.monto), nAjustes: A.length };
}
export async function apruebaCorte(env, ahora, periodo, gen, esperado, nota) {
  const db = env.DB, P = await previoCorte(env, ahora, periodo, gen);
  if (P.impide) falla(409, 'corte', P.impide);
  if (P.pagar !== esperado) falla(409, 'cambio', 'Los números cambiaron desde que abriste el corte. Revísalo otra vez');
  const pasos = [
    /* Si alguna venta o ajuste cambió entre la lectura y este momento, se cancela todo el corte */
    q(db, 'INSERT INTO verificaciones (ok) SELECT CASE WHEN (SELECT COUNT(*) FROM ventas WHERE periodo = ?1 AND elegible > 0) = ?2 AND (SELECT COALESCE(SUM(elegible), 0) FROM ventas WHERE periodo = ?1) = ?3 AND (SELECT COUNT(*) FROM ajustes WHERE periodo = ?1) = ?4 THEN 1 ELSE NULL END', periodo, P.ventas.length, P.facturacion, P.nAjustes),
    q(db, 'DELETE FROM verificaciones'),
    ...P.lineas.map(l => q(db, 'INSERT INTO corte_lineas (periodo, partner_id, codigo, nombre, facturacion, pedidos, nivel, pct, comision, ajustes, saldo_ant, pagar, saldo_sig) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)', periodo, l.partner_id, l.codigo, l.nombre, l.facturacion, l.pedidos, l.nivel, l.pct, l.comision, l.ajustes, l.saldo_ant, l.pagar, l.saldo_sig)),
    q(db, 'INSERT INTO corte_ventas (periodo, venta_id, partner_id, folio, pedido_id, elegible, clases) SELECT periodo, id, partner_id, folio, pedido_id, elegible, clases FROM ventas WHERE periodo = ? AND elegible > 0', periodo),
    q(db, 'INSERT INTO cortes (periodo, aprobado, niveles, topes, facturacion, pagar, nota) VALUES (?,?,?,?,?,?,?)', periodo, ahora, JSON.stringify(P.niveles), JSON.stringify(gen.topes), P.facturacion, P.pagar, nota),
    anotar(db, ahora, 'dueno', 'aprobó el corte', periodo, { facturacion: P.facturacion / 100, pagar: P.pagar / 100, partners: P.lineas.length })];
  try { await db.batch(pasos); } catch (e) { if (/NOT NULL|corte aprobado|UNIQUE/i.test(String(e && e.message))) falla(409, 'cambio', 'Los datos cambiaron mientras se aprobaba. No se guardó nada; revísalo otra vez'); throw e; }
  return { ok: true };
}
