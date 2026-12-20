import type pg from "pg";
import { interpretar, type Payment, type Event } from "./event-parser.js";

export type Resultado =
  | "aplicado"
  | "repetido"
  | "conflicto"
  | "tipo_desconocido"
  | "invalido";

export async function recibirEvento(
  pool: pg.Pool,
  evento: Event,
  cuerpo: unknown,
): Promise<Resultado> {
  const cliente = await pool.connect();
  try {
    await cliente.query("BEGIN");
    const nuevo = await cliente.query(
      `INSERT INTO events (id, type, created_at, payload) VALUES ($1,$2,$3,$4) ON CONFLICT (id) DO NOTHING`,
      [evento.id, evento.type, evento.created_at, JSON.stringify(cuerpo)],
    );
    let resultado: Resultado;
    if (nuevo.rowCount === 0) {
      await cliente.query(
        `UPDATE events SET deliveries = deliveries + 1,
           result = CASE WHEN payload = $2::jsonb THEN result ELSE 'conflicto' END,
           detail = CASE WHEN payload = $2::jsonb THEN detail ELSE 'llegó otra entrega con el mismo id y distinto contenido' END
         WHERE id = $1`,
        [evento.id, JSON.stringify(cuerpo)],
      );
      resultado = "repetido";
    } else {
      const aplicado = await procesarEvento(cliente, evento);
      resultado = aplicado.resultado;
      await cliente.query(
        `UPDATE events SET result=$2, detail=$3 WHERE id=$1`,
        [evento.id, resultado, aplicado.detalle],
      );
    }
    await cliente.query("COMMIT");
    return resultado;
  } catch (error) {
    await cliente.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    cliente.release();
  }
}

async function procesarEvento(
  db: pg.PoolClient,
  evento: Event,
): Promise<{ resultado: Resultado; detalle: string | null }> {
  const eventoInterpretado = interpretar(evento);
  const listo = (resultado: Resultado, detalle: string | null = null) => ({
    resultado,
    detalle,
  });

  switch (eventoInterpretado.tipo) {
    case "tipo_desconocido":
      return listo("tipo_desconocido");
    case "invalido":
      return listo("invalido", eventoInterpretado.detalle);
    case "pago":
      return aplicarPago(db, eventoInterpretado);
    case "devolucion": {
      const r = await db.query(
        `INSERT INTO refunds VALUES ($1,$2,$3,$4,$5) ON CONFLICT (refund_id) DO NOTHING`,
        [
          eventoInterpretado.refundId,
          eventoInterpretado.paymentId,
          eventoInterpretado.montoCentavos,
          eventoInterpretado.motivo,
          eventoInterpretado.ocurridoEn,
        ],
      );
      if (r.rowCount) return listo("aplicado");
      const igual = await db.query(
        `SELECT 1 FROM refunds WHERE refund_id=$1 AND payment_id=$2 AND amount_cents=$3`,
        [
          eventoInterpretado.refundId,
          eventoInterpretado.paymentId,
          eventoInterpretado.montoCentavos,
        ],
      );
      return igual.rowCount
        ? listo("repetido")
        : listo(
            "conflicto",
            `devolución ${eventoInterpretado.refundId} llegó con datos distintos`,
          );
    }
    case "cancelacion":
      await db.query(
        `INSERT INTO cancellations VALUES ($1,$2,$3) ON CONFLICT (subscription_id)
         DO UPDATE SET effective_at=$2, reason=$3 WHERE cancellations.effective_at > $2`,
        [
          eventoInterpretado.subscriptionId,
          eventoInterpretado.efectivaEn,
          eventoInterpretado.motivo,
        ],
      );
      return listo("aplicado");
  }
}

async function aplicarPago(
  db: pg.PoolClient,
  p: Payment,
): Promise<{ resultado: Resultado; detalle: string | null }> {
  const valores = [
    p.paymentId,
    p.subscriptionId,
    p.documento,
    p.aprobado,
    p.montoCentavos,
    p.periodo,
    p.periodoInferido,
    p.ocurridoEn,
    p.codigoFallo,
  ];
  const insertado = await db.query(
    `INSERT INTO payments VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT (payment_id) DO NOTHING`,
    valores,
  );
  if (insertado.rowCount) return { resultado: "aplicado", detalle: null };

  const { rows } = await db.query(
    `SELECT * FROM payments WHERE payment_id=$1 FOR UPDATE`,
    [p.paymentId],
  );
  const previo = rows[0];
  const igual =
    previo.approved === p.aprobado &&
    Number(previo.amount_cents) === p.montoCentavos &&
    previo.billing_period === p.periodo &&
    previo.subscription_id === p.subscriptionId;
  if (igual) return { resultado: "repetido", detalle: null };
  if (!previo.approved && p.aprobado) {
    await db.query(
      `UPDATE payments SET subscription_id=$2, document=$3, approved=$4, amount_cents=$5, billing_period=$6,
         period_inferred=$7, occurred_at=$8, failure_code=$9 WHERE payment_id=$1`,
      valores,
    );
  }
  return {
    resultado: "conflicto",
    detalle: `el pago ${p.paymentId} llegó con datos distintos`,
  };
}
