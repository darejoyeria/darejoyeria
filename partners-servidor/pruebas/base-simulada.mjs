/* Imita la base D1 de Cloudflare sobre SQLite de Node, con el mismo esquema. */
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
export function nuevaBase() {
  const d = new DatabaseSync(':memory:'); d.exec('PRAGMA foreign_keys = ON'); d.exec(readFileSync(new URL('../esquema.sql', import.meta.url), 'utf8'));
  const prep = (sql, a = []) => ({ sql, a, bind: (...x) => prep(sql, x), run: async () => ej(sql, a), all: async () => ({ results: ej(sql, a) }), first: async () => ej(sql, a)[0] || null });
  const ej = (sql, a) => { const s = d.prepare(sql); const num = /\?\d/.test(sql); return (num ? s.all(Object.fromEntries(a.map((v, i) => ['?' + (i + 1), v]))) : s.all(...a)).map(x => ({ ...x })); };
  return { d, prepare: sql => prep(sql), batch: async L => { d.exec('BEGIN'); try { const r = L.map(s => ({ results: ej(s.sql, s.a) })); d.exec('COMMIT'); return r; } catch (e) { d.exec('ROLLBACK'); throw e; } } };
}
