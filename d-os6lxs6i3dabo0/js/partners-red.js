/* Daré Partners: cómo habla esta app con el servidor de Partners.
   La sesión es una cookie HttpOnly de darejoyeria.com: no se guarda aquí ni en los respaldos. */
'use strict';
const PARTNERS_API = '/partners-api/dueno/';
function transportePartners(metodo, accion, cuerpo) {
  return fetch(PARTNERS_API + accion, { method: metodo, credentials: 'same-origin', cache: 'no-store', headers: metodo === 'POST' ? { 'Content-Type': 'application/json' } : {}, body: metodo === 'POST' ? JSON.stringify(cuerpo || {}) : undefined })
    .then(r => r.json().then(d => ({ estado: r.status, d })));
}
