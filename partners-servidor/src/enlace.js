/* Enlace de cada partner a la página: darejoyeria.com/andrea
   El nombre sale de su primer nombre; si ya está tomado se le agrega el apellido o un número. El dueño lo puede cambiar.
   En la dirección solo viaja el nombre. El número de WhatsApp siempre sale de aquí. */
import { q, uno, todos, falla } from './base.js';
import { limite } from './acceso.js';
import { aliasLimpio } from '../../partners/js/reglas.js';

/* Direcciones que la página ya usa o que se prestarían a confusión */
const APARTADOS = new Set(('dare joyeria darejoyeria dueno david admin administrador api www web app index inicio home catalogo coleccion colecciones pieza piezas plata oro acero laminado nuevo nuevos novedades ' +
  'buscar carrito pedido pedidos pago pagos cuenta entrar login ayuda contacto whatsapp promo promos promocion promociones oferta ofertas privacidad terminos envio envios cambios garantia fotos tipos null undefined favicon productos').split(' '));
const apartado = a => APARTADOS.has(a) || /^(partners?|d-|cdn-|dare\d)/.test(a);
const sirve = a => /^[a-z][a-z0-9-]{1,28}[a-z0-9]$/.test(a);

export const urlEnlace = (env, alias) => env.SITIO + alias;
/* El primero libre: andrea, andrea-solis, andrea2, andrea3… */
export async function aliasLibre(env, nombre) {
  const w = String(nombre).split(/[\s-]+/).map(aliasLimpio).filter(Boolean), base = (w[0] || 'socio').slice(0, 20).padEnd(3, 'a');
  const raiz = sirve(base) ? base : 'socio', L = [raiz, w[1] && (raiz + '-' + w[1]).slice(0, 30).replace(/-+$/, '')], usados = new Set((await todos(env.DB, 'SELECT alias FROM alias')).map(x => x.alias));
  for (let i = 2; i < 1000; i++) L.push(raiz + i);
  return L.find(a => a && sirve(a) && !apartado(a) && !usados.has(a)) || falla(409, 'alias', 'No se encontró un nombre libre para su enlace');
}
export const pasoAlias = (env, alias, id, ahora) => q(env.DB, 'INSERT INTO alias (alias, partner_id, creado) VALUES (?,?,?)', alias, id, ahora);
/* Cambio pedido por el dueño. El nombre anterior queda apartado para la misma persona, así lo que ya compartió sigue sirviendo. */
export async function cambiaAlias(env, p, pedido, ahora) {
  const a = aliasLimpio(pedido); if (!a || a === p.alias) return { alias: p.alias, pasos: [] };
  if (!sirve(a)) falla(400, 'alias', 'El nombre del enlace lleva de 3 a 30 letras o números y empieza con letra');
  if (apartado(a)) falla(409, 'alias', 'Ese nombre lo usa la página. Elige otro para su enlace');
  const ya = await uno(env.DB, 'SELECT partner_id FROM alias WHERE alias = ?', a);
  if (ya && ya.partner_id !== p.id) falla(409, 'alias', 'Ese enlace ya es o fue de otro colaborador. Elige otro');
  return { alias: a, pasos: ya ? [] : [pasoAlias(env, a, p.id, ahora)] };
}

/* Público, solo lectura: primer nombre, código y WhatsApp, y solo de una cuenta activa */
export async function verEnlace(env, r) {
  const a = String(r.q.c || '').toLowerCase(), p = sirve(a) && await uno(env.DB, 'SELECT p.nombre, p.codigo, p.tel, p.estado FROM alias a JOIN partners p ON p.id = a.partner_id WHERE a.alias = ?', a);
  if (!p) await limite(env, r, 'enlace:' + r.ip, 30, 15);
  if (!p || p.estado !== 'activo') falla(404, 'enlace', 'Este enlace no está activo');
  return { codigo: p.codigo, nombre: p.nombre.split(/\s+/)[0], tel: p.tel };
}
