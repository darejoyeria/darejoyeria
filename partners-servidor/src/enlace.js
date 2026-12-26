/* Enlace de cada partner a la página: darejoyeria.com/?p=DARE001-k7x2
   La terminación sale de un secreto del servidor, así nadie arma la lista de teléfonos probando DARE001, DARE002...
   El número de WhatsApp siempre sale de aquí. En la dirección solo viaja el código, nunca un teléfono. */
import { uno, hmac, iguales, falla } from './base.js';
import { limite } from './acceso.js';

const LETRAS = 'abcdefghjkmnpqrstuvwxyz23456789';
export async function claveEnlace(env, codigo) {
  const h = await hmac(env.PIMIENTA, 'enlace:' + codigo); let s = '';
  for (let i = 0; i < 4; i++) s += LETRAS[parseInt(h.slice(i * 4, i * 4 + 4), 16) % LETRAS.length];
  return codigo + '-' + s;
}
export const urlEnlace = async (env, codigo) => env.SITIO + '?p=' + await claveEnlace(env, codigo);

/* Público, solo lectura: primer nombre, código y WhatsApp, y solo de una cuenta activa */
export async function verEnlace(env, r) {
  const m = /^(dare\d{3,6})-([a-z0-9]{4})$/i.exec(String(r.q.c || '')), codigo = m ? m[1].toUpperCase() : '';
  const buena = codigo && iguales(await claveEnlace(env, codigo), codigo + '-' + m[2].toLowerCase());
  const p = buena && await uno(env.DB, 'SELECT nombre, codigo, tel, estado FROM partners WHERE codigo = ?', codigo);
  if (!buena) await limite(env, r, 'enlace:' + r.ip, 30, 15);
  if (!p || p.estado !== 'activo') falla(404, 'enlace', 'Este enlace no está activo');
  return { codigo: p.codigo, nombre: p.nombre.split(/\s+/)[0], tel: p.tel };
}
