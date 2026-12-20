import { crearPool, prepararBase } from "./db.js";
import { crearApp } from "./app.js";
import { env } from "./env.js";

const pool = crearPool();
pool.on("error", (e) => console.error("conexión perdida:", e.message));
await prepararBase(pool);
const puerto = Number(env.PORT);
crearApp(pool).listen(puerto, "127.0.0.1", (error?: Error) => {
  if (error) throw error;
  console.log(`Listo en http://localhost:${puerto}/?corte=2026-11-18`);
});
