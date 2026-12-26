# Daré Partners

Tres piezas:

- `partners/`: portal del colaborador (GitHub Pages, `darejoyeria.com/partners/`). `js/reglas.js` tiene los niveles, los estados y las cuentas; lo usan el portal y el servidor.
- `partners-servidor/`: servidor en Cloudflare Workers con base D1, en `darejoyeria.com/partners-api/*`. Aquí se comprueban identidad, rol y permisos en cada petición, y aquí se calcula la comisión.
- Módulo Partners de Daré Dueño: `js/partners-red.js`, `js/partners-datos.js`, `js/vistas/partners.js`.

## Reglas que no se deben romper

- Pagos, costos y entrega viven solo en Daré Dueño, dentro del pedido. Al servidor viajan piezas, importe, descuento, pagado y estado. Nunca costos.
- Una venta se liga a un solo pedido (`pedido_id` único). El pedido que nace de una venta se llama `dp-<id de la venta>`.
- Cuenta solo lo pagado completo, sin envío y después de descuentos. El mes es el del momento en que se confirma el pago; después de la hora límite pasa al siguiente.
- Un corte aprobado no se cambia: lo impiden disparadores en la base. Una devolución posterior crea un ajuste en el mes abierto.
- El dinero se guarda en centavos enteros.
- Si cambia `claseDe` en `reglas.js`, cambiar igual `claseItem` en `partners-datos.js`. Si cambia la promoción de quincena en la página, cambiar `aplicaPromo`.
- Enlace del Partner: `darejoyeria.com/?p=DARE001-xxxx`. La terminación sale de `PIMIENTA` y el teléfono lo da `publico/enlace`, nunca la dirección. Cuenta suspendida o enlace malo: la página vuelve a DARÉ y no marca el pedido. Sin enlace, la página no hace nada distinto.
- El pedido de la página lleva `ref` (el código), pasa por la hoja (columna Partner, Apps Script v3) y llega a Daré Dueño como `pedido.ref`. No cuenta para nadie hasta que el dueño confirma (`venta-asignar` o `venta-vincular`).
- Ninguna clave va en el repositorio. `PIMIENTA` es un secreto del Worker; perderla obliga a restablecer todas las contraseñas y cambia todos los enlaces de los Partners.

## Pruebas

    node --no-warnings partners-servidor/pruebas/t-servidor.mjs
    NODE_MODULES=<carpeta con miniflare y esbuild> PLAYWRIGHT=<carpeta con playwright> node partners-servidor/pruebas/t-navegador.mjs
    NODE_MODULES=… PLAYWRIGHT=… HOJA=<carpeta dare-dueno-v2> node partners-servidor/pruebas/t-enlace.mjs

Las dos últimas levantan el sitio y el servidor en local; nada sale a internet.

## Publicar

1. Descargar un respaldo desde Daré Dueño (Configuración).
2. Crear la base: `wrangler d1 create dare-partners` y poner su id en `wrangler.jsonc`.
3. `wrangler d1 execute dare-partners --remote --file esquema.sql`
4. `wrangler secret put PIMIENTA` con 32 bytes al azar (`openssl rand -hex 32`). No guardarlo en archivos.
5. `wrangler deploy`. Comprobar que `https://darejoyeria.com/partners-api/dueno/tablero` responde 401 y que la página principal sigue igual.
6. El dueño pega el Apps Script v3 (con columna Partner). Sin él todo funciona, pero los pedidos de la página llegan sin marca y se asignan a mano.
7. Juntar la rama en `main`. Los colaboradores no pueden entrar hasta que el dueño les cree cuenta.
8. `node herramientas/enlace-dueno.mjs`: ejecutar el SQL en la base y darle el enlace solo al dueño. Sirve una vez, 72 horas.

## Regresar

Revertir el commit en `main` y subir el número de `C` en `sw.js`. El módulo no cambia los datos anteriores de la app; solo agrega `socio` a los pedidos ligados. La base de Partners se conserva aparte.
