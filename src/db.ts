import { readFile } from "node:fs/promises";
import pg from "pg";
import { env } from "./env.js";

export const URL_BD = env.DATABASE_URL;

export function crearPool(url = URL_BD): pg.Pool {
  if (!url) {
    throw new Error(
      "Falta definir DATABASE_URL en el entorno o en el archivo .env",
    );
  }

  return new pg.Pool({
    connectionString: url,
    connectionTimeoutMillis: 3000,
    statement_timeout: 4000,
  });
}

export async function prepararBase(pool: pg.Pool): Promise<void> {
  await pool.query(
    await readFile(new URL("../sql/schema.sql", import.meta.url), "utf8"),
  );
  const csv = await readFile(
    new URL("../datos/clientes.csv", import.meta.url),
    "utf8",
  );
  const [encabezado, ...filas] = csv.trim().split(/\r?\n/);
  if (
    encabezado !==
    "documento,nombre,plan,valor_plan,fecha_inicio,dia_cobro,subscription_id"
  ) {
    throw new Error("clientes.csv no tiene las columnas esperadas");
  }
  for (const fila of filas) {
    const [documento, nombre, plan, valor, inicio, dia, sub] = fila.split(",");
    await pool.query(
      `INSERT INTO customers (subscription_id, document, name, plan, amount_cents, start_date, billing_day)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (subscription_id) DO UPDATE SET document=$2, name=$3, plan=$4, amount_cents=$5, start_date=$6, billing_day=$7`,
      [sub, documento, nombre, plan, Number(valor) * 100, inicio, Number(dia)],
    );
  }
}
