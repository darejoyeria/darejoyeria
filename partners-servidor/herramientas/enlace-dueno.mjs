/* Crea el primer enlace del dueño (sirve una vez, 72 horas) y las instrucciones SQL para guardarlo.
   En la base solo queda la huella. Uso: node herramientas/enlace-dueno.mjs [sitio]
   No guardes en el repositorio lo que imprime. */
import { createHash, randomBytes } from 'node:crypto';
export function enlaceDueno(sitio = 'https://darejoyeria.com/', ahora = Date.now()) {
  const t = randomBytes(24).toString('hex'), h = createHash('sha256').update(t).digest('hex');
  return { token: t, enlace: sitio + 'd-os6lxs6i3dabo0/#activar-partners=' + t, sql: [
    `INSERT INTO credenciales (sujeto, usuario, u) VALUES ('dueno', 'dueno', ${ahora}) ON CONFLICT (sujeto) DO NOTHING`,
    `DELETE FROM invitaciones WHERE sujeto = 'dueno'`,
    `INSERT INTO invitaciones (hash, sujeto, vence) VALUES ('${h}', 'dueno', ${ahora + 72 * 36e5})`] };
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) { const e = enlaceDueno(process.argv[2]); console.log(e.sql.join(';\n') + ';\n\n' + e.enlace); }
