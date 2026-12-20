import { crearPool, prepararBase } from "../src/db.js";

const pool = crearPool();
await pool.query(
  "DROP TABLE IF EXISTS events, payments, refunds, cancellations",
);
await prepararBase(pool);
await pool.end();
console.log("Base reiniciada.");
