# Cartera Amparo

## Requisitos

- Node.js 22.12 o superior (o 24+)
- Docker con Docker Compose, o PostgreSQL 16 instalado
- Puerto 3000 libre (y 5433 si usa Docker)

## Ponerlo a andar desde cero

### 1. Variables de entorno

Copia el archivo de ejemplo en la raíz del proyecto:

```bash
# Windows (PowerShell)
Copy-Item .env.example .env
```

**Qué puerto usar en `DATABASE_URL`:**

| Entorno                                        |    Puerto     | `DATABASE_URL` en `.env`                                |
| ---------------------------------------------- | :-----------: | ------------------------------------------------------- |
| **Con Docker** (`docker compose up -d --wait`) |    `5433`     | `postgres://amparo:amparo@127.0.0.1:5433/amparo`        |
| **Sin Docker** (PostgreSQL local por defecto)  |    `5432`     | `postgres://amparo:amparo@127.0.0.1:5432/amparo`        |
| **Sin Docker** (puerto personalizado)          | `<tu_puerto>` | `postgres://amparo:amparo@127.0.0.1:<tu_puerto>/amparo` |

### 2. Base de datos

**Con Docker:**

```bash
docker compose up -d --wait
```

**Sin Docker:** en `psql`, como administrador:

```sql
CREATE USER amparo PASSWORD 'amparo';
CREATE DATABASE amparo OWNER amparo;
```

### 3. Servidor

Instala dependencias de forma reproducible:

```bash
npm ci
```

Elige uno de los dos:

| Comando       | Qué hace              |
| ------------- | --------------------- |
| `npm run dev` | Arranque(con recarga) |
| `npm start`   | Arranque normal       |

### 4. Eventos (en otra terminal)

Ejecuta script para procesar eventos:

```bash
npm run replay
```

Abrir <http://localhost:3000/?corte=2026-11-18>.

En una base vacía debe reportar `aplicado: 61, repetido: 2, tipo_desconocido: 1, invalido: 1`.

## Otros comandos

| Comando             | Qué hace                                      |
| ------------------- | --------------------------------------------- |
| `npm run typecheck` | Revisión de tipos                             |
| `npm run reset`     | Borra los eventos para reproducirlos de nuevo |

## Cómo está armado

```
evento ──POST /eventos/pagonorte──> event.parser.ts (valida y traduce las 2 versiones)
                                    event-processor.ts (una transacción, sin duplicados)
                                        │
                                    PostgreSQL: bitácora + eventos
                                        │
      pantalla  /  y  /api/informe <── cartera.ts (reglas, a la fecha de corte)
```

El estado de mora **no se guarda**: se calcula en cada consulta a partir de los Eventos.

| Archivo                  | Contenido                                        |
| ------------------------ | ------------------------------------------------ |
| `sql/schema.sql`         | Tablas                                           |
| `src/event-parser.ts`    | Formatos de la pasarela                          |
| `src/event-processor.ts` | Idempotencia y guardado                          |
| `src/cartera.ts`         | Reglas del negocio, recaudo y casos para revisar |
| `src/web/view.ts`        | Pantalla                                         |
