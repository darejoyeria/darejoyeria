-- Daré Partners · base de datos (Cloudflare D1 / SQLite). Dinero en centavos, fechas en milisegundos.
-- No guarda costos ni utilidad por pieza. Las tablas nuevas no tocan la hoja de Google de Daré Dueño.
CREATE TABLE config (clave TEXT PRIMARY KEY, valor TEXT NOT NULL, u INTEGER NOT NULL);
CREATE TABLE niveles (desde_periodo TEXT PRIMARY KEY, datos TEXT NOT NULL, u INTEGER NOT NULL);

CREATE TABLE partners (
  id TEXT PRIMARY KEY, num INTEGER NOT NULL UNIQUE, codigo TEXT NOT NULL UNIQUE, alias TEXT NOT NULL UNIQUE, nombre TEXT NOT NULL, tel TEXT NOT NULL DEFAULT '', correo TEXT NOT NULL DEFAULT '',
  ciudad TEXT NOT NULL DEFAULT '', notas TEXT NOT NULL DEFAULT '', estado TEXT NOT NULL CHECK (estado IN ('invitado','activo','suspendido')),
  banco TEXT NOT NULL DEFAULT '', clabe TEXT NOT NULL DEFAULT '', titular TEXT NOT NULL DEFAULT '', creado INTEGER NOT NULL, u INTEGER NOT NULL);

-- Nombres de enlace (darejoyeria.com/andrea). Se conservan los anteriores: siguen sirviendo y nunca pasan a otra persona
CREATE TABLE alias (alias TEXT PRIMARY KEY, partner_id TEXT NOT NULL REFERENCES partners(id), creado INTEGER NOT NULL);
CREATE TRIGGER t_alias_u BEFORE UPDATE ON alias BEGIN SELECT RAISE(ABORT, 'un enlace no cambia de persona'); END;
CREATE TRIGGER t_alias_d BEFORE DELETE ON alias BEGIN SELECT RAISE(ABORT, 'los enlaces no se borran'); END;

-- sujeto: 'dueno' o el id de un partner
CREATE TABLE credenciales (sujeto TEXT PRIMARY KEY, usuario TEXT NOT NULL UNIQUE, sal TEXT NOT NULL DEFAULT '', hash TEXT NOT NULL DEFAULT '', u INTEGER NOT NULL);
CREATE TABLE invitaciones (hash TEXT PRIMARY KEY, sujeto TEXT NOT NULL, vence INTEGER NOT NULL);
CREATE TABLE sesiones (hash TEXT PRIMARY KEY, id TEXT NOT NULL UNIQUE, sujeto TEXT NOT NULL, aparato TEXT NOT NULL, creada INTEGER NOT NULL, uso INTEGER NOT NULL, vence INTEGER NOT NULL);
CREATE INDEX i_sesiones ON sesiones (sujeto);
CREATE TABLE intentos (clave TEXT PRIMARY KEY, n INTEGER NOT NULL, hasta INTEGER NOT NULL);

CREATE TABLE prospectos (
  id TEXT PRIMARY KEY, partner_id TEXT NOT NULL REFERENCES partners(id), nombre TEXT NOT NULL, tel TEXT NOT NULL, interes TEXT NOT NULL DEFAULT '',
  canal TEXT NOT NULL, estado TEXT NOT NULL, notas TEXT NOT NULL DEFAULT '', creado INTEGER NOT NULL, u INTEGER NOT NULL);
CREATE INDEX i_prospectos ON prospectos (partner_id, creado);

CREATE TABLE ventas (
  folio INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, partner_id TEXT NOT NULL REFERENCES partners(id), clave TEXT NOT NULL,
  cliente TEXT NOT NULL, tel TEXT NOT NULL DEFAULT '', canal TEXT NOT NULL, notas TEXT NOT NULL DEFAULT '', creada INTEGER NOT NULL,
  estado TEXT NOT NULL CHECK (estado IN ('pendiente','revision','esperando','pagada','entregada','cancelada')), motivo TEXT NOT NULL DEFAULT '',
  autorizado INTEGER NOT NULL,                -- precio de catálogo de las piezas, comprobado en el servidor
  pedido_id TEXT UNIQUE, pedido_u INTEGER NOT NULL DEFAULT 0,
  neto INTEGER NOT NULL DEFAULT 0, pagado INTEGER NOT NULL DEFAULT 0, neto_clases TEXT NOT NULL DEFAULT '{}',
  liquidado INTEGER NOT NULL DEFAULT 0,       -- 1 = pagado completo y no cancelado, según Daré Dueño
  descuento_ok INTEGER NOT NULL DEFAULT 0, retenida TEXT NOT NULL DEFAULT '',
  elegible INTEGER NOT NULL DEFAULT 0 CHECK (elegible >= 0), clases TEXT NOT NULL DEFAULT '{}', periodo TEXT, pagada_en INTEGER, u INTEGER NOT NULL,
  UNIQUE (partner_id, clave));
CREATE INDEX i_ventas_p ON ventas (partner_id, periodo);
CREATE INDEX i_ventas_m ON ventas (periodo);
CREATE TABLE venta_items (venta_id TEXT NOT NULL REFERENCES ventas(id), n INTEGER NOT NULL, codigo TEXT NOT NULL, nombre TEXT NOT NULL, talla TEXT NOT NULL DEFAULT '',
  material TEXT NOT NULL DEFAULT '', tipo TEXT NOT NULL DEFAULT '', clase TEXT NOT NULL, cantidad INTEGER NOT NULL, precio INTEGER NOT NULL, promo INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (venta_id, n));

CREATE TABLE ajustes (id TEXT PRIMARY KEY, partner_id TEXT NOT NULL REFERENCES partners(id), periodo TEXT NOT NULL, monto INTEGER NOT NULL, motivo TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('auto','manual')), corte_origen TEXT, creado INTEGER NOT NULL);
CREATE INDEX i_ajustes ON ajustes (partner_id, periodo);

CREATE TABLE cortes (periodo TEXT PRIMARY KEY, aprobado INTEGER NOT NULL, niveles TEXT NOT NULL, topes TEXT NOT NULL, facturacion INTEGER NOT NULL, pagar INTEGER NOT NULL, nota TEXT NOT NULL DEFAULT '');
CREATE TABLE corte_lineas (periodo TEXT NOT NULL, partner_id TEXT NOT NULL REFERENCES partners(id), codigo TEXT NOT NULL, nombre TEXT NOT NULL, facturacion INTEGER NOT NULL, pedidos INTEGER NOT NULL,
  nivel TEXT NOT NULL, pct REAL NOT NULL, comision INTEGER NOT NULL, ajustes INTEGER NOT NULL, saldo_ant INTEGER NOT NULL, pagar INTEGER NOT NULL CHECK (pagar >= 0), saldo_sig INTEGER NOT NULL CHECK (saldo_sig <= 0), PRIMARY KEY (periodo, partner_id));
CREATE TABLE corte_ventas (periodo TEXT NOT NULL, venta_id TEXT NOT NULL UNIQUE REFERENCES ventas(id), partner_id TEXT NOT NULL, folio INTEGER NOT NULL, pedido_id TEXT NOT NULL, elegible INTEGER NOT NULL, clases TEXT NOT NULL);
CREATE INDEX i_corte_ventas ON corte_ventas (periodo, partner_id);
CREATE TABLE transferencias (id TEXT PRIMARY KEY, periodo TEXT NOT NULL, partner_id TEXT NOT NULL, monto INTEGER NOT NULL CHECK (monto > 0), fecha TEXT NOT NULL, banco TEXT NOT NULL, referencia TEXT NOT NULL,
  comprobante TEXT NOT NULL DEFAULT '', registro TEXT NOT NULL, creada INTEGER NOT NULL, anulada INTEGER, motivo TEXT NOT NULL DEFAULT '');
CREATE TABLE verificaciones (ok INTEGER NOT NULL);  -- siempre vacía: aborta un corte si los datos cambiaron mientras se aprobaba
CREATE TABLE bitacora (id INTEGER PRIMARY KEY AUTOINCREMENT, cuando INTEGER NOT NULL, quien TEXT NOT NULL, accion TEXT NOT NULL, objeto TEXT NOT NULL DEFAULT '', detalle TEXT NOT NULL DEFAULT '');

-- Un corte aprobado no se puede cambiar ni borrar. Lo impide la base de datos, no la pantalla.
CREATE TRIGGER t_cortes_u BEFORE UPDATE ON cortes BEGIN SELECT RAISE(ABORT, 'corte aprobado'); END;
CREATE TRIGGER t_cortes_d BEFORE DELETE ON cortes BEGIN SELECT RAISE(ABORT, 'corte aprobado'); END;
CREATE TRIGGER t_lineas_i BEFORE INSERT ON corte_lineas WHEN EXISTS (SELECT 1 FROM cortes WHERE periodo = NEW.periodo) BEGIN SELECT RAISE(ABORT, 'corte aprobado'); END;
CREATE TRIGGER t_lineas_u BEFORE UPDATE ON corte_lineas BEGIN SELECT RAISE(ABORT, 'corte aprobado'); END;
CREATE TRIGGER t_lineas_d BEFORE DELETE ON corte_lineas BEGIN SELECT RAISE(ABORT, 'corte aprobado'); END;
CREATE TRIGGER t_cv_i BEFORE INSERT ON corte_ventas WHEN EXISTS (SELECT 1 FROM cortes WHERE periodo = NEW.periodo) BEGIN SELECT RAISE(ABORT, 'corte aprobado'); END;
CREATE TRIGGER t_cv_u BEFORE UPDATE ON corte_ventas BEGIN SELECT RAISE(ABORT, 'corte aprobado'); END;
CREATE TRIGGER t_cv_d BEFORE DELETE ON corte_ventas BEGIN SELECT RAISE(ABORT, 'corte aprobado'); END;
CREATE TRIGGER t_ajustes_i BEFORE INSERT ON ajustes WHEN EXISTS (SELECT 1 FROM cortes WHERE periodo = NEW.periodo) BEGIN SELECT RAISE(ABORT, 'corte aprobado'); END;
CREATE TRIGGER t_ajustes_u BEFORE UPDATE ON ajustes BEGIN SELECT RAISE(ABORT, 'los ajustes no se editan'); END;
CREATE TRIGGER t_ajustes_d BEFORE DELETE ON ajustes BEGIN SELECT RAISE(ABORT, 'los ajustes no se borran'); END;
CREATE TRIGGER t_bitacora_u BEFORE UPDATE ON bitacora BEGIN SELECT RAISE(ABORT, 'la bitacora no se edita'); END;
CREATE TRIGGER t_bitacora_d BEFORE DELETE ON bitacora BEGIN SELECT RAISE(ABORT, 'la bitacora no se borra'); END;
CREATE TRIGGER t_ventas_d BEFORE DELETE ON ventas BEGIN SELECT RAISE(ABORT, 'las ventas no se borran'); END;
-- Una transferencia solo existe sobre un corte aprobado, nunca pasa de lo que se debe y solo se puede anular
CREATE TRIGGER t_transf_i BEFORE INSERT ON transferencias WHEN NOT EXISTS (SELECT 1 FROM cortes WHERE periodo = NEW.periodo)
  OR NEW.monto > COALESCE((SELECT pagar FROM corte_lineas WHERE periodo = NEW.periodo AND partner_id = NEW.partner_id), 0) - (SELECT COALESCE(SUM(monto), 0) FROM transferencias WHERE periodo = NEW.periodo AND partner_id = NEW.partner_id AND anulada IS NULL)
  BEGIN SELECT RAISE(ABORT, 'transferencia mayor a lo pendiente'); END;
CREATE TRIGGER t_transf_u BEFORE UPDATE ON transferencias WHEN OLD.anulada IS NOT NULL OR NEW.anulada IS NULL OR NEW.id IS NOT OLD.id OR NEW.monto IS NOT OLD.monto OR NEW.periodo IS NOT OLD.periodo OR NEW.partner_id IS NOT OLD.partner_id
  OR NEW.fecha IS NOT OLD.fecha OR NEW.banco IS NOT OLD.banco OR NEW.referencia IS NOT OLD.referencia OR NEW.comprobante IS NOT OLD.comprobante OR NEW.registro IS NOT OLD.registro OR NEW.creada IS NOT OLD.creada
  BEGIN SELECT RAISE(ABORT, 'una transferencia solo se puede anular'); END;
CREATE TRIGGER t_transf_d BEFORE DELETE ON transferencias BEGIN SELECT RAISE(ABORT, 'las transferencias no se borran'); END;
