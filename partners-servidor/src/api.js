/* Puerta única. Cada ruta declara para quién es; sin sesión de ese rol no se ejecuta nada. */
import { Falla, falla } from './base.js';
import { sesion, entrar, verInvitacion, activar, cambiaClave, salir, galletaVacia, RAIZ } from './acceso.js';
import * as D from './dueno.js';
import * as P from './partner.js';
import { verEnlace } from './enlace.js';

const conSalida = rol => async (env, r, yo) => { await salir(env, r, yo); return { _galleta: galletaVacia(rol), ok: true }; };
export const RUTAS = {
  dueno: {
    GET: { tablero: D.tablero, previo: D.verPrevio, comprobante: D.comprobante, respaldo: D.respaldo },
    POST: { 'partner-crear': D.creaPartner, 'partner-editar': D.editaPartner, 'partner-estado': D.estadoPartner, 'partner-restablecer': D.restablece,
      'venta-revisar': D.revisaVenta, 'venta-vincular': D.vinculaVenta, 'venta-desvincular': D.desvincula, 'venta-asignar': D.asignaPedido, 'venta-descuento': D.autorizaDescuento, 'venta-mover': D.mueveVenta, sincronizar: D.sincroniza,
      ajuste: D.ajuste, 'corte-aprobar': D.aprueba, transferencia: D.transfiere, 'transferencia-anular': D.anulaTransferencia, config: D.guardaConfig, niveles: D.guardaNiveles, clave: cambiaClave, salir: conSalida('dueno') }
  },
  partner: {
    GET: { tablero: P.tablero, comprobante: P.comprobante },
    POST: { venta: P.registraVenta, 'venta-retirar': P.retiraVenta, prospecto: P.guardaProspecto, perfil: P.guardaPerfil, clave: cambiaClave, salir: conSalida('partner') }
  }
};
const PUBLICAS = { entrar: async (env, r, rol) => ({ _galleta: await entrar(env, r, rol), ok: true }), invitacion: verInvitacion, activar: async (env, r, rol) => ({ _galleta: await activar(env, r, rol), ok: true }) };
const tiene = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/* r: { metodo, ruta, q, cuerpo (texto), galletas, ip, origen, tipo, ahora } */
export async function atiende(env, r) {
  try {
    const [rol, accion, extra] = r.ruta.startsWith(RAIZ) ? r.ruta.slice(RAIZ.length).split('/') : [];
    if (r.ruta === RAIZ + 'publico/enlace' && r.metodo === 'GET') return arma(200, await verEnlace(env, r)); // lo único sin sesión que se puede leer
    if (!rol || !accion || extra !== undefined || !tiene(RUTAS, rol) || !['GET', 'POST'].includes(r.metodo)) falla(404, 'ruta', 'No existe');
    if (r.metodo === 'POST') {
      if (!env.ORIGENES.includes(r.origen)) falla(403, 'origen', 'Petición no permitida');
      if (!/^application\/json/i.test(r.tipo || '')) falla(415, 'tipo', 'Petición no permitida');
      if ((r.cuerpo || '').length > 800000) falla(413, 'grande', 'Demasiada información');
      try { r.cuerpo = JSON.parse(r.cuerpo || '{}'); } catch { falla(400, 'dato', 'Petición no válida'); }
      if (!r.cuerpo || typeof r.cuerpo !== 'object' || Array.isArray(r.cuerpo)) falla(400, 'dato', 'Petición no válida');
      if (tiene(PUBLICAS, accion)) return arma(200, await PUBLICAS[accion](env, r, rol));
    }
    const f = tiene(RUTAS[rol][r.metodo], accion) && RUTAS[rol][r.metodo][accion];
    const yo = await sesion(env, r, rol); // primero quién eres, luego si la ruta existe
    if (!f) falla(404, 'ruta', 'No existe');
    return arma(200, await f(env, r, yo));
  } catch (e) {
    if (e instanceof Falla) return arma(e.estado, { error: e.codigo, texto: e.message });
    console.error('partners', r.ruta, e && e.stack || e); // el detalle queda en el servidor, no se manda
    return arma(500, { error: 'servidor', texto: 'Algo falló de nuestro lado. Intenta otra vez' });
  }
}
function arma(estado, c) { const g = c._galleta; delete c._galleta; return { estado, cuerpo: c, galleta: g || '' }; }
