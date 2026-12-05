/**
 * Genera la sección SEED de supabase/schema.sql a partir de src/lib/seed.ts,
 * con fechas relativas a current_date para que el demo siempre tenga turnos "de hoy".
 * Uso: npm run db:seed-sql
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildSeed, DEMO_USERS } from "../src/lib/seed";

const BASE = "2030-01-07"; // lunes: el "día siguiente" del seed queda en +1
const seed = buildSeed(BASE);
const baseMs = Date.UTC(2030, 0, 7);
const dayOffset = (iso: string) => Math.round((Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) - baseMs) / 86400000);
const rel = (iso: string) => `current_date + ${dayOffset(iso)}`;
const relTs = (iso: string) => `(current_date + ${dayOffset(iso.slice(0, 10))})::timestamptz + time '${iso.slice(11, 19)}'`;

const RELATIVE_DATE = new Set(["date", "date_from", "date_to"]);
function lit(key: string, v: unknown): string {
  if (v === null || v === undefined) return "null";
  if (key === "created_at" && typeof v === "string") return relTs(v);
  if (RELATIVE_DATE.has(key) && typeof v === "string") return rel(v);
  if (Array.isArray(v)) return `array[${v.map((x) => `'${x}'`).join(",")}]::uuid[]`;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return `'${String(v).replace(/'/g, "''")}'`;
}
function insert(table: string, rows: object[]): string {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]);
  const values = rows.map((r) => `  (${cols.map((c) => lit(c, (r as Record<string, unknown>)[c])).join(", ")})`).join(",\n");
  return `insert into ${table} (${cols.join(", ")}) values\n${values};\n`;
}

let sql = "\n-- ---------------------------------------------------------------------\n-- SEED: Centro Integral Aura — Salud & Estética\n-- ---------------------------------------------------------------------\n";
sql += insert("settings", [seed.settings]);
sql += insert("specialties", seed.specialties);
sql += insert("services", seed.services);
sql += insert("professionals", seed.professionals);
sql += insert("schedules", seed.schedules);
sql += insert("blocks", seed.blocks);
sql += insert("insurances", seed.insurances);
sql += insert("patients", seed.patients);
sql += insert("appointments", seed.appointments);
sql += insert("clinical_records", seed.clinical_records);

sql += `
-- ---------------------------------------------------------------------
-- USUARIOS (paso manual)
-- 1) Supabase → Authentication → Users → "Add user" con estos emails
--    (contraseña sugerida: ${DEMO_USERS[0].password}) y "Auto Confirm User":
${DEMO_USERS.map((u) => `--      ${u.email.padEnd(22)} ${u.role === "admin" ? "Recepción / Admin" : u.name}`).join("\n")}
-- 2) Ejecutar este bloque para vincularlos a su rol:
-- ---------------------------------------------------------------------
insert into profiles (id, full_name, role, professional_id)
select u.id, v.full_name, v.role, v.professional_id
  from auth.users u
  join (values
${DEMO_USERS.map((u) => `    ('${u.email}', '${u.name}', '${u.role}', ${u.professional_id ? `'${u.professional_id}'::uuid` : "null::uuid"})`).join(",\n")}
  ) as v(email, full_name, role, professional_id) on v.email = u.email
on conflict (id) do update set full_name = excluded.full_name, role = excluded.role, professional_id = excluded.professional_id;
`;

const path = join(process.cwd(), "supabase", "schema.sql");
const current = readFileSync(path, "utf8");
const marker = "-- @@SEED@@";
const head = current.slice(0, current.indexOf(marker));
writeFileSync(path, `${head}${marker} (todo lo que sigue se genera con: npm run db:seed-sql)\n${sql}`);
console.log("supabase/schema.sql actualizado.");
