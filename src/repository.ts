import type pg from "pg";
import type { Registros } from "./cartera.js";

export async function consultarRegistros(pool: pg.Pool): Promise<Registros> {
  const db = await pool.connect();
  try {
    await db.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const q = async (sql: string) => (await db.query(sql)).rows;
    const clientes = await q(
      `SELECT subscription_id, document, name, plan, amount_cents, start_date::text AS start_date, billing_day FROM customers ORDER BY name`,
    );
    const pagos = await q(
      `SELECT * FROM payments ORDER BY occurred_at, payment_id`,
    );
    const devoluciones = await q(
      `SELECT * FROM refunds ORDER BY occurred_at, refund_id`,
    );
    const cancelaciones = await q(`SELECT * FROM cancellations`);
    const eventos = await q(
      `SELECT * FROM events WHERE result IN ('conflicto','tipo_desconocido','invalido') ORDER BY created_at, id`,
    );
    await db.query("COMMIT");
    return {
      clientes: clientes.map((r) => ({
        subscriptionId: r.subscription_id,
        documento: r.document,
        nombre: r.name,
        plan: r.plan,
        valorCentavos: Number(r.amount_cents),
        fechaInicio: r.start_date,
        diaCobro: r.billing_day,
      })),
      pagos: pagos.map((r) => ({
        paymentId: r.payment_id,
        subscriptionId: r.subscription_id,
        documento: r.document,
        aprobado: r.approved,
        montoCentavos: Number(r.amount_cents),
        periodo: r.billing_period,
        periodoInferido: r.period_inferred,
        ocurridoEn: r.occurred_at,
        codigoFallo: r.failure_code,
      })),
      devoluciones: devoluciones.map((r) => ({
        refundId: r.refund_id,
        paymentId: r.payment_id,
        montoCentavos: Number(r.amount_cents),
        motivo: r.reason,
        ocurridoEn: r.occurred_at,
      })),
      cancelaciones: cancelaciones.map((r) => ({
        subscriptionId: r.subscription_id,
        efectivaEn: r.effective_at,
        motivo: r.reason,
      })),
      eventos: eventos.map((r) => ({
        id: r.id,
        tipo: r.type,
        creadoEn: r.created_at,
        resultado: r.result,
        detalle: r.detail,
        cuerpo: r.payload,
      })),
    };
  } catch (error) {
    await db.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    db.release();
  }
}
