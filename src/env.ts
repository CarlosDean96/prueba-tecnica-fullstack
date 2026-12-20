import { loadEnvFile } from "node:process";
import { z } from "zod";

loadEnvFile(new URL("../.env", import.meta.url));

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL es obligatoria"),
  URL_EVENTOS: z.string().min(1, "URL_EVENTOS es obligatoria"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(
    "Error en variables de entorno:",
    parsed.error.flatten().fieldErrors,
  );
  process.exit(1);
}

export const env = parsed.data;
