/* Conexión con el servidor. La sesión es una cookie HttpOnly: este código no la ve ni la guarda. */
export async function transporte(metodo, accion, cuerpo) {
  const r = await fetch('/partners-api/partner/' + accion, { method: metodo, credentials: 'same-origin', cache: 'no-store', headers: metodo === 'POST' ? { 'Content-Type': 'application/json' } : {}, body: metodo === 'POST' ? JSON.stringify(cuerpo || {}) : undefined });
  return { estado: r.status, d: await r.json() };
}
export const CATALOGO = '../';                       // dónde están productos.json y las fotos
export const SITIO = 'https://darejoyeria.com/';
