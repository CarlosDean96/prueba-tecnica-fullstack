import { readFile } from "node:fs/promises";
import { env } from "../src/env.js";

const url = env.URL_EVENTOS;

const eventos: { id: string }[] = JSON.parse(
  await readFile(new URL("../datos/eventos.json", import.meta.url), "utf8"),
);
const conteo: Record<string, number> = {};

for (const [i, evento] of eventos.entries()) {
  const respuesta = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(evento),
    signal: AbortSignal.timeout(5000),
  });
  if (!respuesta.ok) {
    console.error(
      `Falló el evento ${i + 1} (${evento.id}): HTTP ${respuesta.status}`,
    );
    process.exit(1);
  }
  const { resultado } = (await respuesta.json()) as { resultado: string };
  conteo[resultado] = (conteo[resultado] ?? 0) + 1;
}
console.log(`${eventos.length} eventos enviados:`, conteo);
