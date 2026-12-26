/* Quién eres y qué puedes hacer. Se comprueba aquí en CADA petición, nunca en la pantalla.
   · La contraseña no viaja: el teléfono manda una llave derivada (PBKDF2, 600 mil vueltas) y aquí se guarda
     solo un HMAC de esa llave con sal propia y un secreto del servidor.
   · El dueño y los partners usan cookies distintas, con rutas distintas. Una no sirve en el lugar de la otra.
   · La cookie es HttpOnly: el código de la página no la puede leer. En la base solo queda su huella. */
import { q, uno, sha, hmac, iguales, azarHex, nuevoId, falla, texto, anotar } from './base.js';
import { usuarioLimpio } from '../../partners/js/reglas.js';

const DIA = 864e5;
const VIDA = { dueno: { total: 90 * DIA, quieta: 30 * DIA }, partner: { total: 60 * DIA, quieta: 14 * DIA } };
export const GALLETA = { dueno: '__Secure-dare_dueno', partner: '__Secure-dare_partner' };
export const RAIZ = '/partners-api/';
const rolDe = sujeto => sujeto === 'dueno' ? 'dueno' : 'partner';

function galleta(rol, valor, seg) { return GALLETA[rol] + '=' + valor + '; Path=' + RAIZ + rol + '; Max-Age=' + seg + '; HttpOnly; Secure; SameSite=Strict'; }
export const galletaVacia = rol => galleta(rol, '', 0);

export async function sesion(env, r, rol) {
  const t = r.galletas[GALLETA[rol]];
  if (!t || !/^[0-9a-f]{64}$/.test(t)) falla(401, 'sesion', 'Entra con tu usuario y contraseña');
  const s = await uno(env.DB, 'SELECT * FROM sesiones WHERE hash = ?', await sha(t));
  if (!s || rolDe(s.sujeto) !== rol || s.vence <= r.ahora || r.ahora - s.uso > VIDA[rol].quieta) falla(401, 'sesion', 'Tu sesión terminó. Entra otra vez');
  let partner = null;
  if (rol === 'partner') {
    partner = await uno(env.DB, 'SELECT * FROM partners WHERE id = ?', s.sujeto);
    if (!partner || partner.estado !== 'activo') falla(401, 'sesion', 'Tu cuenta no está activa. Escribe a DARÉ Joyería');
  }
  if (r.ahora - s.uso > 36e5) await q(env.DB, 'UPDATE sesiones SET uso = ? WHERE hash = ?', r.ahora, s.hash).run();
  return { rol, sujeto: s.sujeto, sesion: s.id, partner };
}

async function abre(env, r, sujeto, aparato) {
  const t = azarHex(32), rol = rolDe(sujeto), v = VIDA[rol];
  await env.DB.batch([
    q(env.DB, 'DELETE FROM sesiones WHERE vence <= ? OR uso < ?', r.ahora, r.ahora - VIDA.dueno.quieta),
    q(env.DB, 'INSERT INTO sesiones (hash, id, sujeto, aparato, creada, uso, vence) VALUES (?,?,?,?,?,?,?)', await sha(t), nuevoId(), sujeto, texto(aparato, 'aparato', 60) || 'Aparato', r.ahora, r.ahora, r.ahora + v.total)
  ]);
  return galleta(rol, t, Math.floor(v.total / 1000));
}

/* Frena a quien prueba contraseñas: por usuario desde una misma red, y por red */
async function cuenta(env, r, clave, max, minutos) {
  const x = await uno(env.DB, 'INSERT INTO intentos (clave, n, hasta) VALUES (?1, 1, ?2) ON CONFLICT (clave) DO UPDATE SET n = CASE WHEN hasta <= ?3 THEN 1 ELSE n + 1 END, hasta = CASE WHEN hasta <= ?3 THEN ?2 ELSE hasta END RETURNING n', clave, r.ahora + minutos * 6e4, r.ahora);
  if (x.n > max) falla(429, 'espera', 'Demasiados intentos. Espera ' + minutos + ' minutos');
}
export const limite = cuenta;

function llaveOk(v) { if (typeof v !== 'string' || !/^[0-9a-f]{64}$/.test(v)) falla(400, 'dato', 'Contraseña no válida'); return v; }
const huella = (env, sal, llave) => hmac(env.PIMIENTA, sal + ':' + llave);

export async function entrar(env, r, rol) {
  const usuario = usuarioLimpio(texto(r.cuerpo.usuario, 'usuario', 60, 1)), llave = llaveOk(r.cuerpo.llave);
  await cuenta(env, r, 'red:' + r.ip, 40, 15); await cuenta(env, r, 'entra:' + rol + ':' + usuario + ':' + r.ip, 8, 15);
  const c = await uno(env.DB, 'SELECT * FROM credenciales WHERE usuario = ?', usuario);
  const h = await huella(env, c ? c.sal : 'nadie', llave); // mismo trabajo exista o no el usuario
  const mal = () => falla(401, 'mal', 'Usuario o contraseña incorrectos');
  if (!c || !c.hash || rolDe(c.sujeto) !== rol || !iguales(h, c.hash)) { await anotar(env.DB, r.ahora, 'nadie', 'entrada fallida', rol + ':' + usuario).run(); mal(); }
  if (rol === 'partner') { const p = await uno(env.DB, 'SELECT estado FROM partners WHERE id = ?', c.sujeto); if (!p || p.estado !== 'activo') falla(403, 'suspendida', 'Tu cuenta está suspendida. Escribe a DARÉ Joyería'); }
  await env.DB.batch([q(env.DB, 'DELETE FROM intentos WHERE clave = ? OR hasta <= ?', 'entra:' + rol + ':' + usuario + ':' + r.ip, r.ahora), anotar(env.DB, r.ahora, c.sujeto, 'entró')]);
  return abre(env, r, c.sujeto, r.cuerpo.aparato);
}

/* Enlace de un solo uso para crear o restablecer la contraseña. El dueño nunca la conoce. */
export async function invita(env, r, sujeto, horas) {
  const t = azarHex(24);
  return { token: t, vence: r.ahora + horas * 36e5, pasos: [
    q(env.DB, 'DELETE FROM invitaciones WHERE sujeto = ? OR vence <= ?', sujeto, r.ahora),
    q(env.DB, 'INSERT INTO invitaciones (hash, sujeto, vence) VALUES (?,?,?)', await sha(t), sujeto, r.ahora + horas * 36e5) ] };
}
async function leeInvitacion(env, r, rol) {
  await cuenta(env, r, 'red:' + r.ip, 40, 15);
  const t = r.cuerpo.token, h = typeof t === 'string' && /^[0-9a-f]{48}$/.test(t) ? await sha(t) : '';
  const i = h && await uno(env.DB, 'SELECT i.hash, i.sujeto, c.usuario FROM invitaciones i JOIN credenciales c ON c.sujeto = i.sujeto WHERE i.hash = ? AND i.vence > ?', h, r.ahora);
  if (!i || rolDe(i.sujeto) !== rol) falla(410, 'invitacion', 'Este enlace ya se usó o venció. Pide uno nuevo');
  if (rol === 'partner') { const p = await uno(env.DB, 'SELECT nombre, codigo, estado FROM partners WHERE id = ?', i.sujeto); if (p.estado === 'suspendido') falla(403, 'suspendida', 'Tu cuenta está suspendida. Escribe a DARÉ Joyería'); Object.assign(i, p); }
  return i;
}
export async function verInvitacion(env, r, rol) { const i = await leeInvitacion(env, r, rol); return { usuario: i.usuario, nombre: i.nombre || '', codigo: i.codigo || '' }; }
export async function activar(env, r, rol) {
  const i = await leeInvitacion(env, r, rol), llave = llaveOk(r.cuerpo.llave), sal = azarHex(16);
  const gasta = await q(env.DB, 'DELETE FROM invitaciones WHERE hash = ? RETURNING sujeto', i.hash).first();
  if (!gasta) falla(410, 'invitacion', 'Este enlace ya se usó o venció. Pide uno nuevo');
  await env.DB.batch([
    q(env.DB, 'UPDATE credenciales SET sal = ?, hash = ?, u = ? WHERE sujeto = ?', sal, await huella(env, sal, llave), r.ahora, i.sujeto),
    q(env.DB, "UPDATE partners SET estado = 'activo', u = ? WHERE id = ? AND estado = 'invitado'", r.ahora, i.sujeto),
    q(env.DB, 'DELETE FROM sesiones WHERE sujeto = ?', i.sujeto),
    anotar(env.DB, r.ahora, i.sujeto, 'creó su contraseña') ]);
  return abre(env, r, i.sujeto, r.cuerpo.aparato);
}
export async function cambiaClave(env, r, yo) {
  await cuenta(env, r, 'clave:' + yo.sujeto, 8, 15);
  const c = await uno(env.DB, 'SELECT * FROM credenciales WHERE sujeto = ?', yo.sujeto);
  if (!iguales(await huella(env, c.sal, llaveOk(r.cuerpo.actual)), c.hash)) falla(403, 'mal', 'La contraseña actual no es correcta');
  const sal = azarHex(16), h = await huella(env, sal, llaveOk(r.cuerpo.nueva));
  await env.DB.batch([ q(env.DB, 'UPDATE credenciales SET sal = ?, hash = ?, u = ? WHERE sujeto = ?', sal, h, r.ahora, yo.sujeto),
    q(env.DB, 'DELETE FROM sesiones WHERE sujeto = ? AND id <> ?', yo.sujeto, yo.sesion), anotar(env.DB, r.ahora, yo.sujeto, 'cambió su contraseña') ]);
  return { ok: true };
}
export async function salir(env, r, yo) {
  await q(env.DB, r.cuerpo.todas === true ? 'DELETE FROM sesiones WHERE sujeto = ?1 AND ?2 = ?2' : 'DELETE FROM sesiones WHERE sujeto = ?1 AND id = ?2', yo.sujeto, yo.sesion).run();
}
