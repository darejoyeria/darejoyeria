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
- Ninguna clave va en el repositorio. `PIMIENTA` es un secreto del Worker; perderla obliga a restablecer todas las contraseñas.

## Pruebas

    node --no-warnings partners-servidor/pruebas/t-servidor.mjs
    NODE_MODULES=<carpeta con miniflare y esbuild> PLAYWRIGHT=<carpeta con playwright> node partners-servidor/pruebas/t-navegador.mjs

La segunda levanta el sitio y el servidor en local; nada sale a internet.

## Publicar

1. Descargar un respaldo desde Daré Dueño (Configuración).
2. Crear la base: `wrangler d1 create dare-partners` y poner su id en `wrangler.jsonc`.
3. `wrangler d1 execute dare-partners --remote --file esquema.sql`
4. `wrangler secret put PIMIENTA` con 32 bytes al azar (`openssl rand -hex 32`). No guardarlo en archivos.
5. `wrangler deploy`. Comprobar que `https://darejoyeria.com/partners-api/dueno/tablero` responde 401 y que la página principal sigue igual.
6. Juntar la rama en `main`. Los colaboradores no pueden entrar hasta que el dueño les cree cuenta.
7. `node herramientas/enlace-dueno.mjs`: ejecutar el SQL en la base y darle el enlace solo al dueño. Sirve una vez, 72 horas.

## Regresar

Revertir el commit en `main` y subir el número de `C` en `sw.js`. El módulo no cambia los datos anteriores de la app; solo agrega `socio` a los pedidos ligados. La base de Partners se conserva aparte.
