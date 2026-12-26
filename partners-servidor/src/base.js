/* Piezas comunes: errores, base de datos, hash y validación de lo que llega. */
export class Falla extends Error { constructor(estado, codigo, texto) { super(texto); this.estado = estado; this.codigo = codigo; } }
export const falla = (estado, codigo, texto) => { throw new Falla(estado, codigo, texto); };

export const q = (db, sql, ...a) => db.prepare(sql).bind(...a);
export const uno = (db, sql, ...a) => q(db, sql, ...a).first();
export const todos = async (db, sql, ...a) => (await q(db, sql, ...a).all()).results;
export const js = (t, def) => { try { return JSON.parse(t); } catch { return def; } };

const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
export const azarHex = n => hex(crypto.getRandomValues(new Uint8Array(n)));
export const nuevoId = () => crypto.randomUUID();
export const sha = async t => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
export async function hmac(llave, t) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(llave), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(t)));
}
/* Compara sin revelar en qué letra difieren */
export function iguales(a, b) { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1)); return d === 0; }

/* Validación: solo se toman los campos esperados, con tipo y tamaño */
export function texto(v, nombre, max, min = 0) {
  if (v != null && typeof v !== 'string' && typeof v !== 'number') falla(400, 'dato', 'Revisa el campo ' + nombre);
  const s = String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim();
  if (s.length < min) falla(400, 'dato', 'Falta ' + nombre);
  if (s.length > max) falla(400, 'dato', 'El campo ' + nombre + ' es muy largo');
  return s;
}
export function entero(v, nombre, min, max) { if (!Number.isInteger(v) || v < min || v > max) falla(400, 'dato', 'Revisa el campo ' + nombre); return v; }
export function numero(v, nombre, min, max) { if (typeof v !== 'number' || !isFinite(v) || v < min || v > max) falla(400, 'dato', 'Revisa el campo ' + nombre); return v; }
export function unoDe(v, L, nombre) { if (!L.includes(v)) falla(400, 'dato', 'Elige una opción válida en ' + nombre); return v; }
export function idOk(v, nombre) { if (typeof v !== 'string' || !/^[\w:.-]{1,100}$/.test(v)) falla(400, 'dato', 'Falta ' + nombre); return v; }
export function mesOk(v) { if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(v || '')) falla(400, 'dato', 'Mes no válido'); return v; }
export function fechaOk(v) { if (!/^20\d\d-\d\d-\d\d$/.test(v || '') || isNaN(Date.parse(v)) || new Date(v).toISOString().slice(0, 10) !== v) falla(400, 'dato', 'Fecha no válida'); return v; }

export const anotar = (db, ahora, quien, accion, objeto, detalle) =>
  q(db, 'INSERT INTO bitacora (cuando, quien, accion, objeto, detalle) VALUES (?,?,?,?,?)', ahora, quien, accion, objeto || '', detalle ? JSON.stringify(detalle).slice(0, 2000) : '');
