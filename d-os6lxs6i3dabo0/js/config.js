/* Daré Dueño v2 · Configuración de la instalación.
   Es el ÚNICO archivo que cambia entre la demostración y la versión real. */
'use strict';
const DEMO = false;
const VERSION = '2.1';
const BASE = DEMO ? './' : '../';        // dónde están productos.json y las fotos
const SITIO = 'https://darejoyeria.com/';

/* La versión real usa la MISMA llave que la app anterior: abre los mismos datos sin copiarlos. */
const KEY = DEMO ? 'dare_dueno_demo_v2' : 'dare_dueno_v1';
const KEY_ANTES = KEY + '_antes_v2';     // copia intacta de los datos, hecha antes del primer cambio
const KEY_SESION = 'dare_dueno_sesion';  // sesión del servidor (solo en este aparato, nunca en respaldos)
const KEY_BORRADOR = KEY + '_borrador';  // pedido a medio capturar
const KEY_STATS = KEY + '_visitas';      // última lectura de visitas, para verla sin internet
