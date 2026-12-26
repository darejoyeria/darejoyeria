/* Pruebas del servidor: permisos, ventas, niveles, cortes. Base en memoria y datos inventados. Uso: node pruebas/t-servidor.mjs */
import { readFileSync } from 'node:fs';
import { atiende, RUTAS } from '../src/api.js';
import { invita, RAIZ, GALLETA } from '../src/acceso.js';
import { nuevaBase } from './base-simulada.mjs';
import { aplicaPromo, nivelDe, comisionDe, calcula, periodoDe, fechaHora, NIVELES_INICIALES as N, centavos, reparte, clabeOk } from '../../partners/js/reglas.js';

let ok = 0; const fallas = [];
const T = (n, c, x) => { c ? ok++ : fallas.push(n); console.log((c ? '✓ ' : '✗ ') + n + (c || x === undefined ? '' : '  → ' + JSON.stringify(x).slice(0, 400))); };
const CAT = readFileSync(new URL('../../productos.json', import.meta.url), 'utf8');
const DB = nuevaBase(), O = 'https://darejoyeria.com';
let ahora = Date.parse('2027-01-05T18:00:00Z'), nip = 0;
const env = { DB, PIMIENTA: 'secreto-de-prueba', SITIO: O + '/', ORIGENES: [O], catalogo: async t => aplicaPromo(JSON.parse(CAT), fechaHora(t).fecha) };
const llave = s => Buffer.from(s.padEnd(32, '.')).toString('hex').slice(0, 64);
function cliente(rol) {
  const c = { g: {}, ip: '10.0.0.' + (++nip) };
  c.pide = async (metodo, accion, cuerpo, o = {}) => {
    const [a, qs] = accion.split('?'), r = await atiende(env, { metodo, ruta: RAIZ + (o.rol || rol) + '/' + a, q: Object.fromEntries(new URLSearchParams(qs)), cuerpo: metodo === 'POST' ? JSON.stringify(cuerpo || {}) : '', galletas: o.galletas || c.g, ip: c.ip, origen: o.origen === undefined ? O : o.origen, tipo: o.tipo || 'application/json', ahora });
    if (r.galleta) { const [k, v] = r.galleta.split(';')[0].split('='); if (v) c.g[k] = v; else delete c.g[k]; c.cruda = r.galleta; }
    return Object.assign({ e: r.estado }, r.cuerpo);
  };
  c.lee = (a, o) => c.pide('GET', a, null, o); c.manda = (a, b, o) => c.pide('POST', a, b, o); return c;
}
const abrePartner = async (dueno, nombre, usuario) => { const x = await dueno.manda('partner-crear', { nombre, usuario, tel: '6140000011' }), p = cliente('partner'); p.id = x.id; p.codigo = x.codigo; p.enlace = x.enlace; const t = x.enlace.split('=')[1]; p.act = await p.manda('activar', { token: t, llave: llave(usuario) }); return p; };

console.log('\n— Niveles: límites exactos —');
for (const [m, k, pct] of [[0, 'bronce', 8], [1, 'bronce', 8], [4999, 'bronce', 8], [4999.5, 'bronce', 8], [4999.99, 'bronce', 8], [5000, 'plata', 10], [5000.01, 'plata', 10], [10999, 'plata', 10], [10999.99, 'plata', 10], [11000, 'oro', 12], [19999.99, 'oro', 12], [20000, 'diamante', 18], [20000.01, 'diamante', 18]]) { const n = nivelDe(centavos(m), N); T(m.toLocaleString('es-MX') + ' es ' + k + ' (' + pct + '%)', n.nivel.k === k && n.nivel.pct === pct, n); }
T('15,000 es Oro y le faltan 5,000 para Diamante', nivelDe(1500000, N).falta === 500000);
T('Los centavos no se redondean: con 4,999.50 faltan 0.50 para Plata', nivelDe(499950, N).falta === 50 && comisionDe({ plata: 499950 }, 8, {}) === 39996);
T('El porcentaje se aplica al total: 20,000 × 18% = 3,600', comisionDe({ plata: 2000000 }, 18, {}) === 360000);
T('19,999.99 × 12% = 2,400.00', comisionDe({ plata: 1999999 }, 12, {}) === 240000);
T('Con tope de 8% en oro nacional, solo ese material baja', comisionDe({ plata: 1000000, oro_nacional: 1000000 }, 18, { oro_nacional: 8 }) === 260000);
T('Repartir un descuento no pierde centavos', Object.values(reparte({ plata: 3333, oro_nacional: 3333, acero: 3334 }, 9999)).reduce((a, b) => a + b) === 9999);
T('Antes de la hora límite cuenta en enero', periodoDe(Date.parse('2027-01-31T17:59:00-06:00'), '18:00') === '2027-01');
T('Después de la hora límite cuenta en febrero', periodoDe(Date.parse('2027-01-31T18:00:00-06:00'), '18:00') === '2027-02');
T('Diciembre pasa a enero del año siguiente', periodoDe(Date.parse('2026-12-31T19:00:00-06:00'), '18:00') === '2027-01');
T('CLABE con dígito de control correcto e incorrecto', clabeOk('032180000118359719') && !clabeOk('032180000118359718'));

console.log('\n— Acceso —');
const D = cliente('dueno'), nadie = cliente('dueno');
DB.d.prepare("INSERT INTO credenciales (sujeto, usuario, u) VALUES ('dueno','dueno',0)").run();
const ini = await invita(env, { ahora }, 'dueno', 48); await DB.batch(ini.pasos);
T('El enlace del dueño no sirve para entrar como partner', (await cliente('partner').manda('activar', { token: ini.token, llave: llave('x') })).e === 410);
T('El dueño crea su contraseña con su enlace', (await D.manda('activar', { token: ini.token, llave: llave('dueno'), aparato: 'iPhone' })).ok);
T('El enlace ya no sirve otra vez', (await nadie.manda('activar', { token: ini.token, llave: llave('otra') })).e === 410);
T('La cookie es HttpOnly, Secure y SameSite=Strict, solo para su ruta', /HttpOnly; Secure; SameSite=Strict/.test(D.cruda) && /Path=\/partners-api\/dueno;/.test(D.cruda), D.cruda);
const A = await abrePartner(D, 'Andrea Prueba', 'andrea'), B = await abrePartner(D, 'Beto Prueba', 'beto');
T('Códigos únicos y seguidos', A.codigo === 'DARE001' && B.codigo === 'DARE002');
T('Partner activa su cuenta', A.act.ok === true, A.act);
T('No se repite un usuario', (await D.manda('partner-crear', { nombre: 'Otra', usuario: 'Andrea' })).e === 409);
const cred = DB.d.prepare('SELECT * FROM credenciales').all();
T('En la base no hay contraseñas, solo huellas con sal', cred.every(c => c.hash.length === 64 && c.sal && !JSON.stringify(c).includes(llave(c.usuario))));
T('En la base no hay sesiones utilizables, solo su huella', DB.d.prepare('SELECT hash FROM sesiones').all().every(s => !Object.values(A.g).includes(s.hash)));
let r = [];
for (const m of ['GET', 'POST']) for (const a in RUTAS.dueno[m]) { r.push([a, (await A.pide(m, a, {}, { rol: 'dueno' })).e]); r.push([a + ' (cookie cambiada de nombre)', (await A.pide(m, a, {}, { rol: 'dueno', galletas: { [GALLETA.dueno]: A.g[GALLETA.partner] } })).e]); r.push([a + ' (sin sesión)', (await nadie.pide(m, a, {})).e]); }
T('Un partner no puede usar NINGUNA de las ' + r.length / 3 + ' funciones del dueño', r.every(x => x[1] === 401), r.filter(x => x[1] !== 401));
r = []; for (const m of ['GET', 'POST']) for (const a in RUTAS.partner[m]) r.push((await cliente('partner').pide(m, a, {})).e); T('Sin sesión no se abre nada del portal', r.every(x => x === 401), r);
T('Rutas raras no abren nada', (await A.lee('__proto__')).e === 404 && (await A.lee('tablero', { rol: 'constructor' })).e === 404 && (await A.lee('tablero/x')).e === 404);
T('Otra página no puede mandar acciones (origen)', (await A.manda('prospecto', {}, { origen: 'https://malo.com' })).e === 403 && (await A.manda('prospecto', {}, { origen: '' })).e === 403);
T('Contraseña incorrecta y usuario inexistente responden igual', JSON.stringify(await cliente('partner').manda('entrar', { usuario: 'andrea', llave: llave('no') })) === JSON.stringify(await cliente('partner').manda('entrar', { usuario: 'nadie', llave: llave('no') })));
const at = cliente('partner'); let ult; for (let i = 0; i < 9; i++) ult = await at.manda('entrar', { usuario: 'andrea', llave: llave('m' + i) });
T('Al noveno intento fallido se bloquea esa red', ult.e === 429, ult); T('El bloqueo no saca a Andrea de su teléfono', (await A.lee('tablero')).e === 200);
T('El partner no entra por la puerta del dueño', (await cliente('dueno').manda('entrar', { usuario: 'andrea', llave: llave('andrea') })).e === 401);
T('El dueño no entra por la puerta del partner', (await cliente('partner').manda('entrar', { usuario: 'dueno', llave: llave('dueno') })).e === 401);

console.log('\n— Ventas —');
const cat = JSON.parse(CAT), libre = f => cat.filter(p => !p.agotado && !p.tallas && p.precio > 0 && f(p)), plata = libre(p => p.material === 'Plata'), nal = libre(p => p.origen === 'Nacional')[0];
const pz = plata[0], venta = (c, o = {}) => c.manda('venta', Object.assign({ clave: 'k' + Math.random().toString(36).slice(2), cliente: 'Cliente Prueba', tel: '6140000099', canal: 'WhatsApp', items: [{ codigo: pz.codigo, cantidad: 1 }] }, o));
const v5 = await venta(A, { clave: 'cinco', items: [{ codigo: pz.codigo, cantidad: 5, precio: 1, comision: 90 }], pct: 99, nivel: 'diamante', estado: 'pagada', elegible: 9999999, partner_id: B.id });
let t = await A.lee('tablero'), v = t.ventas[0];
T('La venta entra pendiente con el precio del catálogo, no el que manda el teléfono', v5.ok && v.estado === 'pendiente' && v.autorizado === centavos(pz.precio) * 5, v);
T('No puede marcarla pagada, ponerse nivel ni registrarla a nombre de otro', v.elegible === 0 && t.mes.comision === 0 && t.mes.nivel.k === 'bronce' && (await B.lee('tablero')).ventas.length === 0);
T('Mandar dos veces el mismo formulario crea una sola venta', (await venta(A, { clave: 'cinco' })).repetida && (await A.lee('tablero')).ventas.length === 1);
T('Pieza inexistente, cantidad inválida o teléfono malo se rechazan', (await venta(A, { items: [{ codigo: 'NOEXISTE', cantidad: 1 }] })).e === 400 && (await venta(A, { items: [{ codigo: pz.codigo, cantidad: -3 }] })).e === 400 && (await venta(A, { items: [{ codigo: pz.codigo, cantidad: 1.5 }] })).e === 400 && (await venta(A, { tel: '12' })).e === 400);
T('Pieza agotada se rechaza', (await venta(A, { items: [{ codigo: cat.find(p => p.agotado && !p.tallas).codigo, cantidad: 1 }] })).e === 409);
let dt = await D.lee('tablero'); const vid = dt.ventas[0].id;
T('Beto no puede retirar ni ver la venta de Andrea', (await B.manda('venta-retirar', { id: vid })).e === 409 && !JSON.stringify(await B.lee('tablero')).includes('Cliente Prueba'));
const plano = JSON.stringify(t); T('El portal no recibe costos, márgenes, otros partners ni pedidos internos', !/costo|margen|utilidad|gana|Beto|DARE002|pedido_id|bitacora|"notas_admin"/i.test(plano), plano.match(/.{20}(costo|margen|utilidad|gana|Beto|pedido_id).{20}/i));
let uu = 100; const pedido = (id, o = {}) => ({ pedido_id: id, u: ++uu, items: [{ codigo: 'X', nombre: 'Pieza', clase: 'plata', cantidad: 1, importe: 300000 }], descuento: 0, pagado: 0, ...o });
const sin = (...L) => D.manda('sincronizar', { pedidos: L });
T('Aprobar la venta la liga a un pedido', (await D.manda('venta-vincular', { id: vid, pedido_id: 'ped1' })).ok);
const v2 = await venta(A); dt = await D.lee('tablero');
T('El mismo pedido no puede contar para dos ventas', (await D.manda('venta-vincular', { id: dt.ventas[0].id, pedido_id: 'ped1' })).e === 409);
T('Rechazar guarda el motivo', (await D.manda('venta-revisar', { id: dt.ventas[0].id, accion: 'rechazar', motivo: 'Repetida' })).ok && (await A.lee('tablero')).ventas[0].motivo === 'Repetida');
DB.d.prepare('UPDATE ventas SET autorizado = 300000 WHERE id = ?').run(vid);
const cuanto = async c => (await c.lee('tablero')).mes;
await sin(pedido('ped1')); T('Pedido sin pagar no suma', (await cuanto(A)).facturacion === 0);
await sin(pedido('ped1', { pagado: 299900 })); T('Pedido parcialmente pagado no suma', (await cuanto(A)).facturacion === 0 && (await A.lee('tablero')).ventas.find(x => x.id === vid).estado === 'esperando');
await sin(pedido('ped1', { pagado: 300000 })); let m = await cuanto(A);
T('Cinco pulseras por 3,000 suman 3,000 y un solo pedido', m.facturacion === 300000 && m.pedidos === 1 && m.comision === 24000, m);
await sin(pedido('ped1', { pagado: 300000 }), pedido('ped1', { pagado: 300000 })); T('Avisar varias veces no lo cuenta dos veces', (await cuanto(A)).facturacion === 300000);
await sin({ ...pedido('ped1', { pagado: 0 }), u: 5 }); T('Un aviso viejo de otro aparato no cambia nada', (await cuanto(A)).facturacion === 300000);
await sin(pedido('ped1', { items: [{ codigo: 'X', nombre: 'P', clase: 'plata', cantidad: 1, importe: 300000 }, { codigo: '', nombre: 'Envío', clase: 'envio', cantidad: 1, importe: 15000 }], pagado: 300000 }));
T('Si falta pagar el envío, el pedido no está completo', (await cuanto(A)).facturacion === 0);
await sin(pedido('ped1', { items: [{ codigo: 'X', nombre: 'P', clase: 'plata', cantidad: 1, importe: 300000 }, { codigo: '', nombre: 'Envío', clase: 'envio', cantidad: 1, importe: 15000 }], pagado: 315000 }));
T('El envío no genera comisión', (await cuanto(A)).facturacion === 300000);
await sin(pedido('ped1', { descuento: 50000, pagado: 250000 })); m = await cuanto(A);
T('Un descuento no autorizado detiene la comisión', m.facturacion === 0 && (await A.lee('tablero')).ventas.find(x => x.id === vid).retenida === 'descuento');
await D.manda('venta-descuento', { id: vid, motivo: 'Cliente frecuente' }); m = await cuanto(A); T('Al autorizarlo cuenta lo cobrado, 2,500', m.facturacion === 250000 && m.comision === 20000, m);
await sin(pedido('ped1', { pagado: 300000, cancelado: true })); T('Pedido cancelado no suma', (await cuanto(A)).facturacion === 0);
await sin(pedido('ped1', { pagado: 300000, entregado: true })); T('Entregado y pagado sí suma', (await cuanto(A)).facturacion === 300000 && (await A.lee('tablero')).ventas.find(x => x.id === vid).estado === 'entregada');
let np = 0; const cobrada = async (c, importe, o = {}) => { const ped = 'px' + (++np); const a = await D.manda('venta-asignar', { partner: c.id, pedido_id: ped, cliente: 'C', tel: '', canal: 'WhatsApp', pedido: pedido(ped, { items: [{ codigo: 'X', nombre: 'P', clase: o.clase || 'plata', cantidad: 1, importe }] }) }); await sin(pedido(ped, { items: [{ codigo: 'X', nombre: 'P', clase: o.clase || 'plata', cantidad: 1, importe }], pagado: importe })); return { ped, id: a.id, importe }; };
const w1 = await cobrada(A, 1700000); m = await cuanto(A); T('Al llegar a 20,000 sube a Diamante y aplica 18% a todo', m.facturacion === 2000000 && m.nivel.k === 'diamante' && m.comision === 360000 && !m.siguiente, m);
T('Un pedido ya asignado no se asigna otra vez', (await D.manda('venta-asignar', { partner: B.id, pedido_id: w1.ped, cliente: 'C', canal: 'WhatsApp', pedido: pedido(w1.ped) })).e === 409);
await cobrada(B, 600000); T('Beto solo ve lo suyo', (await cuanto(B)).facturacion === 600000 && (await cuanto(B)).nivel.k === 'plata');

const otraVez = async () => { for (const [c, u] of [[D, 'dueno'], [A, 'andrea'], [B, 'beto']]) await c.manda('entrar', { usuario: u, llave: llave(u) }); };
console.log('\n— Prospectos y perfil —');
const pr = await A.manda('prospecto', { nombre: 'Lupita Prueba', tel: '6140000050', canal: 'Instagram', interes: 'Anillo' });
T('Registra un prospecto y no lo repite', pr.ok && (await A.manda('prospecto', { nombre: 'Lupita', tel: '614 000 0050', canal: 'Instagram' })).e === 409);
T('Beto no puede editar el prospecto de Andrea', (await B.manda('prospecto', { id: pr.id, nombre: 'Robado', tel: '6140000051', canal: 'Instagram' })).e === 404);
await A.manda('perfil', { tel: '6140000012', clabe: '032180000118359719', banco: 'Prueba', titular: 'Andrea', codigo: 'DARE999', estado: 'x', num: 9 }); t = await A.lee('tablero');
T('Guarda su CLABE y el portal solo muestra el final', t.perfil.clabe === '•••• 9719' && t.perfil.codigo === 'DARE001', t.perfil);

console.log('\n— Corte de enero —');
T('No se puede aprobar antes de la hora límite', (await D.manda('corte-aprobar', { periodo: '2027-01', pagar: 0 })).e === 409);
await D.manda('ajuste', { partner: B.id, monto: -100000, motivo: 'Anticipo ya entregado', clave: 'aj1' });
await D.manda('ajuste', { partner: B.id, monto: -100000, motivo: 'Anticipo ya entregado', clave: 'aj1' });
ahora = Date.parse('2027-01-31T18:05:00-06:00'); await otraVez();
const tarde = await cobrada(B, 100000); dt = await D.lee('tablero');
T('Lo confirmado después de la hora límite pasa a febrero', dt.periodo === '2027-02' && dt.ventas.find(x => x.id === tarde.id).periodo === '2027-02');
T('El contador del mes nuevo empieza de cero', (await cuanto(A)).facturacion === 0 && (await cuanto(A)).nivel.k === 'bronce'); T('Enero sigue visible, en espera de corte', (await A.lee('tablero')).enCorte[0].facturacion === 2000000);
await D.manda('venta-mover', { id: tarde.id, periodo: '2027-01', motivo: 'Pagó a las 5' }); let P = await D.lee('previo?periodo=2027-01');
T('Una venta registrada tarde se puede regresar a su mes', P.facturacion === 2700000, P); await D.manda('venta-mover', { id: tarde.id, periodo: '2027-02', motivo: 'Prueba' });
P = await D.lee('previo?periodo=2027-01'); const la = P.lineas.find(l => l.partner_id === A.id), lb = P.lineas.find(l => l.partner_id === B.id);
T('Andrea 3,600; Beto: 600 menos ajuste de 1,000 = 0 y quedan −400', la.pagar === 360000 && lb.pagar === 0 && lb.saldo_sig === -40000, [la, lb]);
T('Si el total no es el que se revisó, no se aprueba', (await D.manda('corte-aprobar', { periodo: '2027-01', pagar: 1 })).e === 409);
T('No hay transferencias sin corte aprobado', (await D.manda('transferencia', { clave: 't0', periodo: '2027-01', partner: A.id, monto: 100, fecha: '2027-01-31', banco: 'BBVA', referencia: '1', registro: 'David' })).e === 409);
T('Se aprueba el corte', (await D.manda('corte-aprobar', { periodo: '2027-01', pagar: P.pagar })).ok); T('No se aprueba dos veces', (await D.manda('corte-aprobar', { periodo: '2027-01', pagar: P.pagar })).e === 409);
t = await A.lee('tablero'); T('Cerrar el corte no marca nada como pagado', t.cortes[0].pagar === 360000 && t.transferencias.length === 0);
const muta = s => { try { DB.d.exec(s); return true; } catch { return false; } };
T('La base impide cambiar o borrar un corte aprobado', !['UPDATE corte_lineas SET pagar = 1', 'DELETE FROM corte_lineas', 'UPDATE cortes SET pagar = 1', 'DELETE FROM cortes', 'UPDATE corte_ventas SET elegible = 1', 'DELETE FROM corte_ventas', "INSERT INTO corte_ventas SELECT periodo, 'x', partner_id, 9, 'z', 1, '{}' FROM cortes, partners LIMIT 1", 'UPDATE ajustes SET monto = 1', 'DELETE FROM ajustes', 'DELETE FROM bitacora', 'DELETE FROM ventas', "INSERT INTO ajustes SELECT 'zz', partner_id, '2027-01', 5, 'x', 'manual', NULL, 1 FROM corte_lineas LIMIT 1"].some(muta));

T('Una venta de un corte aprobado no se separa de su pedido', (await D.manda('venta-desvincular', { id: w1.id })).e === 409); await D.manda('venta-desvincular', { id: tarde.id }); T('Una venta mal ligada se separa y deja de contar', (await D.lee('tablero')).ventas.find(x => x.id === tarde.id).estado === 'revision' && (await cuanto(B)).facturacion === 0);

console.log('\n— Transferencias —');
const tr = (clave, monto, o = {}) => D.manda('transferencia', { clave, periodo: '2027-01', partner: A.id, monto, fecha: '2027-01-31', banco: 'BBVA', referencia: 'REF123', registro: 'David', comprobante: 'data:image/png;base64,iVBORw0KGgo=', ...o });
T('No se registra más de lo que se debe', (await tr('t1', 360001)).e === 409); T('No acepta archivos que no sean imagen', (await tr('t1', 10, { comprobante: 'data:text/html;base64,AAAA' })).e === 400);
T('Se registra la transferencia, una sola vez aunque se repita', (await tr('t1', 360000)).ok && (await tr('t1', 360000)).ok && DB.d.prepare('SELECT COUNT(*) n FROM transferencias').get().n === 1); T('Ya pagado, no acepta otra', (await tr('t2', 1)).e === 409);
t = await A.lee('tablero'); T('Andrea ve su transferencia y su comprobante', t.transferencias[0].referencia === 'REF123' && (await A.lee('comprobante?id=t1')).imagen.startsWith('data:image')); T('Beto no puede ver el comprobante de Andrea', (await B.lee('comprobante?id=t1')).e === 404);
T('Anular exige motivo y libera el saldo', (await D.manda('transferencia-anular', { id: 't1', motivo: '' })).e === 400 && (await D.manda('transferencia-anular', { id: 't1', motivo: 'Cuenta equivocada' })).ok && (await tr('t3', 360000)).ok); T('Una transferencia no se edita ni se borra', !muta('UPDATE transferencias SET monto = 1') && !muta('DELETE FROM transferencias'));

console.log('\n— Devoluciones después del corte —');
ahora = Date.parse('2027-02-10T18:00:00Z');
await sin(pedido(w1.ped, { items: [{ codigo: 'X', nombre: 'P', clase: 'plata', cantidad: 1, importe: w1.importe }], pagado: 0, cancelado: true })); m = await cuanto(A);
T('Devolver 17,000 deja enero en 3,000 a 8%: ajuste de −3,360 en febrero', m.ajustes === -336000 && m.total === -336000, m); T('El corte de enero queda igual', (await A.lee('tablero')).cortes[0].comision === 360000);
await sin(pedido(w1.ped, { pagado: 0, cancelado: true })); T('Repetir el aviso no duplica el ajuste', (await cuanto(A)).ajustes === -336000);
await Promise.all([sin(pedido(w1.ped, { pagado: 0, cancelado: true })), sin(pedido(w1.ped, { pagado: 0, cancelado: true }))]); T('Dos avisos al mismo tiempo tampoco', (await cuanto(A)).ajustes === -336000);
await sin(pedido(w1.ped, { items: [{ codigo: 'X', nombre: 'P', clase: 'plata', cantidad: 1, importe: w1.importe }], pagado: w1.importe })); T('Si se corrige, el ajuste se compensa y enero no se cuenta otra vez en febrero', (await cuanto(A)).ajustes === 0 && (await cuanto(A)).facturacion === 0);
await sin(pedido(w1.ped, { items: [{ codigo: 'X', nombre: 'P', clase: 'plata', cantidad: 1, importe: 5000000 }], pagado: 5000000 })); T('Subir un pedido ya pagado en un corte no genera más comisión', (await cuanto(A)).ajustes === 0);
m = await cuanto(B); T('El saldo negativo de Beto se arrastra a febrero', m.saldo_ant === -40000, m);

console.log('\n— Configuración —');
const cf = (await D.lee('tablero')).config; T('Los márgenes solo los ve el dueño', cf.margenes.oro_nacional.gana === 800);
const nv = N.map(n => ({ ...n })); nv[3].pct = 15; T('Cambiar niveles desde el mes siguiente no toca el actual', (await D.manda('niveles', { niveles: nv, desde: 'siguiente' })).desde === '2027-03' && (await D.lee('tablero')).niveles[3].pct === 18);
T('Niveles desordenados se rechazan', (await D.manda('niveles', { niveles: [nv[1], nv[0]] })).e === 400);
await D.manda('config', { hora_corte: '17:00', desc_max: 0, clases: cf.general.clases.filter(c => c !== 'oro_nacional'), topes: { oro_italiano: 6 }, margenes: cf.margenes });
T('Un material no autorizado no se puede vender', (await venta(A, { items: [{ codigo: nal.codigo, cantidad: 1 }] })).e === 409); T('El corte aprobado conserva los niveles con que se hizo', (await D.lee('tablero')).cortes[0].niveles[3].pct === 18);
ahora = Date.parse('2027-02-15T18:00:00Z'); const promo = (await env.catalogo(ahora)).find(p => p.promo && !p.tallas && p.material === 'Plata'); if (promo) { await venta(A, { items: [{ codigo: promo.codigo, cantidad: 1 }] }); T('En día de promoción toma el precio con 20% menos', (await A.lee('tablero')).ventas[0].autorizado === centavos(promo.precio) && promo.precio < cat.find(p => p.codigo === promo.codigo).precio); }
T('El respaldo no lleva contraseñas ni sesiones', !/"(hash|sal)"/.test(JSON.stringify(await D.lee('respaldo'))));

console.log('\n— Enlace propio —');
const pub = (c, ip) => atiende(env, { metodo: 'GET', ruta: RAIZ + 'publico/enlace', q: c === undefined ? {} : { c }, cuerpo: '', galletas: {}, ip: ip || '10.9.0.1', origen: '', tipo: '', ahora });
await A.manda('perfil', { tel: '614 000 0081', correo: '', ciudad: '', banco: '', titular: '', clabe: '' });
const al = async p => (await p.lee('tablero')).perfil.enlace.slice(O.length + 1), cA = await al(A), cB = await al(B); let e1 = await pub(cA);
T('Cada partner tiene su enlace con su nombre: darejoyeria.com/andrea', (await A.lee('tablero')).perfil.enlace === O + '/andrea' && cB === 'beto', [cA, cB]);
T('El enlace da SOLO nombre, código y el WhatsApp que registró', e1.estado === 200 && JSON.stringify(e1.cuerpo) === JSON.stringify({ codigo: 'DARE001', nombre: 'Andrea', tel: '6140000081' }) && !e1.galleta, e1);
T('Funciona aunque lo escriban en mayúsculas', (await pub('ANDREA')).estado === 200);
T('Con el código, un nombre inventado o vacío no da nada', (await Promise.all(['DARE001', 'nadie', 'andrea-', 'an', "x' OR 1=1", '', undefined].map(c => pub(c)))).every(x => x.estado === 404 && !x.cuerpo.tel));
await A.manda('perfil', { tel: '6140000099', correo: '', ciudad: '', banco: '', titular: '', clabe: '' }); T('Si cambia su número, el mismo enlace da el nuevo', (await pub(cA)).cuerpo.tel === '6140000099');
await D.manda('partner-estado', { id: B.id, activo: false }); T('Suspendido: su enlace deja de dar su número', (await pub(cB)).estado === 404); await D.manda('partner-estado', { id: B.id, activo: true }); T('Reactivado: vuelve a servir el mismo', (await pub(cB)).estado === 200);
let fr; for (let i = 0; i < 31; i++) fr = await pub('nombre' + i, '10.9.0.2'); T('Probar nombres al azar se frena, y los buenos siguen abriendo', fr.estado === 429 && (await pub(cA, '10.9.0.2')).estado === 200, fr);
{ const { aliasLibre } = await import('../src/enlace.js'), crea = async (nombre, usuario) => { const x = await D.manda('partner-crear', { nombre, usuario }); return (await D.lee('tablero')).partners.find(p => p.id === x.id); }, fila = async id => (await D.lee('tablero')).partners.find(p => p.id === id);
  const a2 = await crea('Andrea Solís', 'alias1'), a3 = await crea('Andrea Solis', 'alias2'), a4 = await crea('Andrea', 'alias3'), s = await crea('Sofía Núñez', 'alias4');
  T('Nombres repetidos: andrea-solis, andrea2, andrea3', [a2, a3, a4].map(p => p.alias).join() === 'andrea-solis,andrea2,andrea3', [a2.alias, a3.alias, a4.alias]);
  T('Los acentos y la ñ se quitan', s.alias === 'sofia' && s.enlace === O + '/sofia' && await aliasLibre(env, 'Ñoño Pérez') === 'nono');
  T('Nadie toma palabras que usa la página', await aliasLibre(env, 'Plata Ruiz') === 'plata-ruiz' && await aliasLibre(env, 'Oro') === 'oro2' && (await aliasLibre(env, 'Jo')).length >= 3 && await aliasLibre(env, '李') === 'socio');
  const ed = (p, alias) => D.manda('partner-editar', { id: p.id, nombre: p.nombre, tel: p.tel, alias });
  T('El dueño lo puede cambiar, con acentos o espacios se acomoda', (await ed(s, 'Joyas Sofía')).alias === 'joyas-sofia' && (await fila(s.id)).enlace === O + '/joyas-sofia');
  T('El anterior sigue apartado para ella y puede regresar', (await ed(a4, 'sofia')).e === 409 && await aliasLibre(env, 'Sofía') === 'sofia2' && (await ed(s, 'sofia')).alias === 'sofia' && (await ed(s, 'joyas-sofia')).e === 200);
  T('No puede tomar el de otra persona, uno de la página ni uno inválido', (await ed(s, 'andrea')).e === 409 && (await ed(s, 'partners')).e === 409 && (await ed(s, 'catalogo')).e === 409 && (await ed(s, 'dare001')).e === 409 && (await ed(s, 'ab')).e === 400 && (await ed(s, '12345')).e === 400 && (await fila(s.id)).alias === 'joyas-sofia');
  T('Editar otros datos o el nombre no cambia el enlace', (await D.manda('partner-editar', { id: s.id, nombre: 'Sofía N. Ruiz' })).alias === 'joyas-sofia');
  T('Un colaborador no puede cambiar su propio enlace', (await A.manda('perfil', { alias: 'otra', tel: '6140000099', correo: '', ciudad: '', banco: '', titular: '', clabe: '' })).e === 200 && await al(A) === 'andrea');
  const act = await D.manda('partner-restablecer', { id: s.id }), S1 = cliente('partner'); await S1.manda('activar', { token: act.enlace.split('=')[1], llave: llave('sofi') });
  T('Lo que ya compartió con el nombre anterior sigue abriendo', (await pub('sofia')).cuerpo.codigo === s.codigo && (await pub('joyas-sofia')).cuerpo.codigo === s.codigo);
  let nb = 0; for (const x of ["DELETE FROM alias WHERE alias = 'sofia'", "UPDATE alias SET partner_id = 'z' WHERE alias = 'sofia'"]) try { await DB.prepare(x).run(); } catch (e) { nb++; } T('La base impide borrar un enlace o pasarlo a otra persona', nb === 2); }
T('La puerta pública solo lee: no acepta POST ni otras rutas', (await atiende(env, { metodo: 'POST', ruta: RAIZ + 'publico/enlace', q: { c: cA }, cuerpo: '{}', galletas: {}, ip: '1', origen: O, tipo: 'application/json', ahora })).estado === 404 && (await atiende(env, { metodo: 'GET', ruta: RAIZ + 'publico/tablero', q: {}, cuerpo: '', galletas: {}, ip: '1', origen: O, tipo: '', ahora })).estado === 404);
await B.manda('entrar', { usuario: 'beto', llave: llave('beto') });

console.log('\n— Cuentas —');
T('Suspender cierra la sesión al instante', (await D.manda('partner-estado', { id: B.id, activo: false })).ok && (await B.lee('tablero')).e === 401); T('Suspendido no puede entrar', (await B.manda('entrar', { usuario: 'beto', llave: llave('beto') })).e === 403);
await D.manda('partner-estado', { id: B.id, activo: true }); T('Reactivado vuelve a entrar con su contraseña e historial', (await B.manda('entrar', { usuario: 'beto', llave: llave('beto') })).ok && (await B.lee('tablero')).cortes.length === 1);
const re = await D.manda('partner-restablecer', { id: B.id }); T('Restablecer cierra sesiones y anula la contraseña anterior', (await B.lee('tablero')).e === 401 && (await B.manda('entrar', { usuario: 'beto', llave: llave('beto') })).e === 401);
T('Con el enlace nuevo crea otra contraseña', (await B.manda('activar', { token: re.enlace.split('=')[1], llave: llave('nueva') })).ok && (await B.lee('tablero')).e === 200);
T('Cambiar contraseña pide la actual', (await B.manda('clave', { actual: llave('mal'), nueva: llave('z') })).e === 403 && (await B.manda('clave', { actual: llave('nueva'), nueva: llave('z') })).ok);
const viejaG = { ...A.g }; await A.manda('salir', {}); T('Al salir, la cookie anterior ya no sirve', (await A.lee('tablero', { galletas: viejaG })).e === 401);
await A.manda('entrar', { usuario: 'andrea', llave: llave('andrea') }); ahora += 15 * 864e5; T('Una sesión sin uso por 14 días vence', (await A.lee('tablero')).e === 401);

console.log('\n' + ok + ' pasaron, ' + fallas.length + ' fallaron' + (fallas.length ? ':\n- ' + fallas.join('\n- ') : '')); process.exit(fallas.length ? 1 : 0);
