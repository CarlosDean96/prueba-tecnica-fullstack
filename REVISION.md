# Revisión: recordatorios de pago por WhatsApp

## Decisión

**No se puede unir todavía.** Expone un secreto y permite inyección SQL sin autenticación, puede cobrar un valor equivocado y escribirles dos veces a los clientes. La idea y la estructura están bien.

Rutas relativas a `pr-recordatorios/src/`.

## Comentarios

### 1. Token de WhatsApp en el código · **bloquea**

`recordatorios.ts:5-7`. Cualquiera con acceso al repositorio puede escribir a nombre de Amparo.
**Propongo:** revocar el token ya (borrarlo no basta, queda en el historial) y leerlo de una variable de entorno.

### 2. Inyección SQL, en un endpoint sin autenticación · **bloquea**

`recordatorios.ts:26-28`, `rutas.ts:7-9`. `?plan=' OR '1'='1` cambia la consulta; con otras entradas se pueden extraer datos. Además cualquiera que alcance la URL dispara mensajes reales (no veo autenticación en este enrutador).
**Propongo:** Parametrizar con `WHERE plan = $1` y exigir una credencial para llamar el endpoint.

### 3. El valor del mensaje puede salir 100 veces menor · **bloquea**

`recordatorios.ts:15-17, 45`. `formatearPesos` divide por 100. Si `valor_plan` está en pesos, como en `clientes.csv` (49900), el cliente lee "$499.00".
**Propongo:** confirmar la unidad, nombrar la columna o variable con ella.

### 4. Puede enviar el mismo recordatorio dos veces · **bloquea**

`recordatorios.ts:33-57`, `migracion.sql`. Primero consulta, luego envía y al final registra. Si el cron y una llamada manual coinciden, ambos ven la lista vacía. Si el `INSERT` falla después de enviar, el reintento reenvía. Nada en la base lo impide.
**Propongo:** `UNIQUE (documento, fecha)` y **reservar antes de enviar** (`INSERT ... ON CONFLICT DO NOTHING RETURNING id`); enviar solo si se reservó, con estado `pendiente/enviado/fallido`. Ante un fallo dudoso es preferible no reenviar.

### 5. Un fallo se reporta como éxito con cero envíos · **bloquea**

`recordatorios.ts:43-59`, `rutas.ts:12-13`. Si un teléfono es inválido, `Promise.all` rechaza de inmediato mientras los demás siguen enviando, y la ruta responde `200 {"enviados":0}`. El cron cree que todo salió bien y el error se pierde.
**Propongo:** manejar el error por cliente, limitar la concurrencia (el proveedor tendrá un límite), devolver `{enviados, fallidos}`, y responder 500 con registro si falla el proceso.

### 6. No respeta los límites legales de cobranza · **bloquea** (validar con jurídica)

El cron es diario. La [Ley 2300 de 2023](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=213990) limita la cobranza a canales autorizados por el consumidor, lunes a viernes de 7 a. m. a 7 p. m. y sábados de 8 a. m. a 3 p. m., nunca domingos ni festivos, y prohíbe contactar por varios canales en una misma semana. La llamada manual no tiene restricción de hora.
**Propongo:** validar día y hora dentro del servicio (no solo en el cron), y comprobar la autorización del canal.

### 7. "Hoy" se calcula en UTC · **importante**

`recordatorios.ts:12, 31`. A partir de las 7 p. m. en Bogotá ya es "mañana": una llamada manual a esa hora reenvía a quien lo recibió en la mañana. Además `new Date("AAAA-MM-DD")` es medianoche UTC, es decir, el día anterior en Bogotá, y la mora podría calcularse con un día de atraso.
**Propongo:** una sola función de fecha en `America/Bogota`, probada en el borde.

### 8. Datos personales en los registros · **importante**

`recordatorios.ts:51`. Imprime documento, nombre y teléfono de cada deudor.
**Propongo:** registrar solo un identificador interno y el resultado.

### 9. `enviado_en` sin zona horaria · **menor**

`migracion.sql:6`. Usar `TIMESTAMPTZ`.

## Preguntas para la autora

1. ¿En qué unidad está `clientes.valor_plan`?
2. ¿`clientesEnMora` excluye cancelados? ¿Qué hace con pagos devueltos o en disputa?
3. ¿Puede un documento tener dos suscripciones? Con la llave actual, ¿se quiere un mensaje por persona o por suscripción?
4. ¿Tenemos registrada la autorización de cada cliente para WhatsApp? ¿El proveedor exige plantillas aprobadas?
5. ¿El enrutador queda detrás de alguna autenticación que no se ve aquí?
