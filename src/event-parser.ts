import { z } from "zod";
import { fechaBogota } from "./date.js";

const texto = z.string().min(1);
const instante = z.iso.datetime({ offset: true }).transform((s) => new Date(s));

export const Event = z.object({
  id: texto,
  api_version: texto,
  type: texto,
  created_at: instante,
  data: z.record(z.string(), z.unknown()),
});
export type Event = z.infer<typeof Event>;

export type Payment = {
  tipo: "pago";
  paymentId: string;
  subscriptionId: string;
  documento: string;
  aprobado: boolean;
  montoCentavos: number;
  periodo: string;
  periodoInferido: boolean;
  ocurridoEn: Date;
  codigoFallo: string | null;
};

export type Refund = {
  tipo: "devolucion";
  refundId: string;
  paymentId: string;
  montoCentavos: number;
  motivo: string;
  ocurridoEn: Date;
};

export type Cancellation = {
  tipo: "cancelacion";
  subscriptionId: string;
  efectivaEn: Date;
  motivo: string;
};

export type EventResult =
  | Payment
  | Refund
  | Cancellation
  | { tipo: "tipo_desconocido" }
  | { tipo: "invalido"; detalle: string };

const centavos = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);

const pesosTexto = z
  .string()
  .regex(/^\d{1,12}\.\d{2}$/)
  .transform((s) => Number(s.replace(".", "")))
  .pipe(centavos);
const moneda = z.literal("COP");
const periodo = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

export function interpretar(evento: Event): EventResult {
  const { type, api_version: version, data } = evento;
  const conocidos = [
    "payment.succeeded",
    "payment.failed",
    "payment.refunded",
    "subscription.cancelled",
  ];
  if (!conocidos.includes(type)) return { tipo: "tipo_desconocido" };
  if (version !== "2026-01" && version !== "2024-06") {
    return {
      tipo: "invalido",
      detalle: `versión de formato desconocida: ${version}`,
    };
  }
  const antigua = version === "2024-06";
  const monto = antigua ? pesosTexto : centavos;

  try {
    if (type === "payment.refunded") {
      const d = z
        .object({
          refund_id: texto,
          payment_id: texto,
          amount: monto,
          currency: moneda,
          reason: texto,
          refunded_at: instante,
        })
        .parse(data);
      return {
        tipo: "devolucion",
        refundId: d.refund_id,
        paymentId: d.payment_id,
        montoCentavos: d.amount,
        motivo: d.reason,
        ocurridoEn: d.refunded_at,
      };
    }
    if (type === "subscription.cancelled") {
      const d = z
        .object({
          subscription_id: texto,
          reason: texto,
          effective_at: instante,
        })
        .parse(data);
      return {
        tipo: "cancelacion",
        subscriptionId: d.subscription_id,
        efectivaEn: d.effective_at,
        motivo: d.reason,
      };
    }

    const aprobado = type === "payment.succeeded";
    const d = z
      .object({
        payment_id: texto,
        subscription_id: texto,
        customer_document: texto,
        amount: monto,
        currency: moneda,
        billing_period: antigua ? z.undefined().optional() : periodo,
      })
      .parse(data);
    const ocurridoEn = instante.parse(data[aprobado ? "paid_at" : "failed_at"]);
    return {
      tipo: "pago",
      paymentId: d.payment_id,
      subscriptionId: d.subscription_id,
      documento: d.customer_document,
      aprobado,
      montoCentavos: d.amount,
      periodo: d.billing_period ?? fechaBogota(ocurridoEn).slice(0, 7),
      periodoInferido: antigua,
      ocurridoEn,
      codigoFallo: aprobado ? null : texto.parse(data.failure_code),
    };
  } catch (error) {
    if (!(error instanceof z.ZodError)) throw error;
    const campos = [
      ...new Set(error.issues.map((i) => i.path.join(".") || "fecha")),
    ];
    return {
      tipo: "invalido",
      detalle: `faltan o están mal los campos: ${campos.join(", ")}`,
    };
  }
}
