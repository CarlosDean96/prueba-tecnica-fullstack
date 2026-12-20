import {
  fechaBogota,
  fechaExigible,
  finDelDia,
  inicioDelDia,
  periodoSiguiente,
} from "./date.js";

export type Cliente = {
  subscriptionId: string;
  documento: string;
  nombre: string;
  plan: string;
  valorCentavos: number;
  fechaInicio: string;
  diaCobro: number;
};

export type PagoGuardado = {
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

export type Devolucion = {
  refundId: string;
  paymentId: string;
  montoCentavos: number;
  motivo: string;
  ocurridoEn: Date;
};

export type Cancelacion = {
  subscriptionId: string;
  efectivaEn: Date;
  motivo: string;
};

export type Evento = {
  id: string;
  tipo: string;
  creadoEn: Date;
  resultado: string;
  detalle: string | null;
  cuerpo: any;
};

export type Registros = {
  clientes: Cliente[];
  pagos: PagoGuardado[];
  devoluciones: Devolucion[];
  cancelaciones: Cancelacion[];
  eventos: Evento[];
};

export type Intento = PagoGuardado & {
  devueltoCentavos: number;
  devoluciones: Devolucion[];
};

export type PeriodoDebido = {
  periodo: string;
  exigibleDesde: string;
  intentos: Intento[];
};

export type Estado = "al_dia" | "en_mora" | "cancelado";

export type EstadoCliente = {
  cliente: Cliente;
  estado: Estado;
  debe: PeriodoDebido[];
  cancelacion: Cancelacion | null;
};

export type Recaudo = {
  periodo: string;
  cobrado: number;
  devuelto: number;
  neto: number;
  sinIdentificar: number;
};

export type Caso = {
  prioridad: 1 | 2 | 3;
  titulo: string;
  quien: string;
  detalle: string;
};

export type Informe = {
  corte: string;
  clientes: EstadoCliente[];
  recaudo: Recaudo[];
  casos: Caso[];
};

export const pesos = (centavos: number) =>
  "$" + (centavos / 100).toLocaleString("es-CO", { maximumFractionDigits: 2 });

const cubre = (i: Intento) =>
  i.aprobado && i.devueltoCentavos < i.montoCentavos;

export function calcularInforme(registros: Registros, corte: string): Informe {
  const fin = finDelDia(corte);
  const hastaElCorte = (d: Date) => d < fin;

  // 1. Filtra devoluciones y pagos ocurridos hasta la fecha de corte, y cruza cada pago con sus devoluciones.
  const devoluciones = registros.devoluciones.filter((d) =>
    hastaElCorte(d.ocurridoEn),
  );
  const pagosRealizados: Intento[] = registros.pagos
    .filter((p) => hastaElCorte(p.ocurridoEn))
    .sort((a, b) => a.ocurridoEn.getTime() - b.ocurridoEn.getTime())
    .map((p) => {
      const propias = devoluciones.filter((d) => d.paymentId === p.paymentId);
      return {
        ...p,
        devoluciones: propias,
        devueltoCentavos: propias.reduce((s, d) => s + d.montoCentavos, 0),
      };
    });

  // 2. Evalúa el estado de cada cliente período a período desde su inicio hasta `corte` o cancelación.
  const clientes: EstadoCliente[] = registros.clientes.map((cliente) => {
    const cancelacionRegistrada =
      registros.cancelaciones.find(
        (c) => c.subscriptionId === cliente.subscriptionId,
      ) ?? null;
    // La cancelación está vigente a la fecha de corte solo si su fecha efectiva es anterior a `fin`.
    const vigente =
      cancelacionRegistrada && cancelacionRegistrada.efectivaEn < fin
        ? cancelacionRegistrada
        : null;
    const pagosDelCliente = pagosRealizados.filter(
      (i) => i.subscriptionId === cliente.subscriptionId,
    );

    const debe: PeriodoDebido[] = [];
    for (
      let periodo = cliente.fechaInicio.slice(0, 7);
      ;
      periodo = periodoSiguiente(periodo)
    ) {
      const exigible = fechaExigible(periodo, cliente.diaCobro);
      if (exigible > corte) break;
      if (
        cancelacionRegistrada &&
        inicioDelDia(exigible) >= cancelacionRegistrada.efectivaEn
      )
        break;
      const pagosDelPeriodo = pagosDelCliente.filter(
        (i) => i.periodo === periodo,
      );
      // Si ningún intento del período lo cubre, se registra como período adeudado.
      if (!pagosDelPeriodo.some(cubre))
        debe.push({
          periodo,
          exigibleDesde: exigible,
          intentos: pagosDelPeriodo,
        });
    }

    const estado: Estado = vigente
      ? "cancelado"
      : debe.length
        ? "en_mora"
        : "al_dia";
    return { cliente, estado, debe, cancelacion: cancelacionRegistrada };
  });

  // 3. Construye el resumen de recaudo por período y detecta casos para revisión.
  return {
    corte,
    clientes,
    recaudo: recaudar(registros.clientes, pagosRealizados),
    casos: detectarCasos(
      registros,
      clientes,
      pagosRealizados,
      devoluciones,
      fin,
    ),
  };
}

function recaudar(clientes: Cliente[], intentos: Intento[]): Recaudo[] {
  const clientesConocidos = new Set(clientes.map((c) => c.subscriptionId));
  const porPeriodo = new Map<string, Recaudo>();

  for (const i of intentos.filter((x) => x.aprobado)) {
    const r = porPeriodo.get(i.periodo) ?? {
      periodo: i.periodo,
      cobrado: 0,
      devuelto: 0,
      neto: 0,
      sinIdentificar: 0,
    };
    porPeriodo.set(i.periodo, r);

    if (clientesConocidos.has(i.subscriptionId)) {
      r.cobrado += i.montoCentavos;
      r.devuelto += i.devueltoCentavos;
      r.neto += i.montoCentavos - i.devueltoCentavos;
    } else {
      r.sinIdentificar += i.montoCentavos - i.devueltoCentavos;
    }
  }

  return [...porPeriodo.values()].sort((a, b) =>
    a.periodo.localeCompare(b.periodo),
  );
}

function detectarCasos(
  registros: Registros,
  estados: EstadoCliente[],
  intentos: Intento[],
  devoluciones: Devolucion[],
  fin: Date,
): Caso[] {
  const casos: Caso[] = [];
  const agregar = (
    prioridad: Caso["prioridad"],
    titulo: string,
    quien: string,
    detalle: string,
  ) => casos.push({ prioridad, titulo, quien, detalle });
  const soloDigitos = (s: string) => s.replace(/\D/g, "");
  const porSubcripcion = new Map(
    registros.clientes.map((c) => [c.subscriptionId, c]),
  );

  // A. Casos asociados a clientes conocidos.
  for (const { cliente, cancelacion, debe } of estados) {
    const susPagos = intentos.filter(
      (i) => i.subscriptionId === cliente.subscriptionId,
    );
    const aprobados = susPagos.filter((i) => i.aprobado);
    const quien = cliente.nombre;

    // Está en mora pero nunca hubo un intento de cobro registrado.
    if (!susPagos.length && debe.length) {
      agregar(
        1,
        "Sin ningún cobro registrado",
        quien,
        `Aparece en mora por ${debe.length} periodo(s), pero la pasarela nunca reportó un intento. Confirmar que el cobro esté configurado antes de gestionar la mora.`,
      );
    }

    // Más de un pago aprobado que cubre el mismo período.
    for (const periodo of new Set(
      aprobados.filter(cubre).map((i) => i.periodo),
    )) {
      const vigentes = aprobados.filter(
        (i) => i.periodo === periodo && cubre(i),
      );
      if (vigentes.length > 1) {
        agregar(
          1,
          "Posible cobro doble",
          quien,
          `${vigentes.length} pagos aprobados del periodo ${periodo}: ${vigentes.map((i) => `${i.paymentId} (${pesos(i.montoCentavos)})`).join(", ")}.`,
        );
      }
    }

    // Revisiones por intento aprobado (fechas, montos y devoluciones).
    for (const i of aprobados) {
      if (cancelacion && i.ocurridoEn >= cancelacion.efectivaEn && cubre(i)) {
        agregar(
          1,
          "Cobro después de la cancelación",
          quien,
          `Se cobraron ${pesos(i.montoCentavos - i.devueltoCentavos)} el ${fechaBogota(i.ocurridoEn)}, con la cancelación vigente desde el ${fechaBogota(cancelacion.efectivaEn)}. Posible devolución pendiente.`,
        );
      }
      if (i.montoCentavos !== cliente.valorCentavos) {
        agregar(
          2,
          "Valor distinto al del plan",
          quien,
          `Periodo ${i.periodo}: se cobraron ${pesos(i.montoCentavos)} y el plan vale ${pesos(cliente.valorCentavos)}. Hoy el periodo cuenta como cubierto.`,
        );
      }
      if (i.devueltoCentavos > 0 && i.devueltoCentavos < i.montoCentavos) {
        agregar(
          2,
          "Devolución parcial",
          quien,
          `Periodo ${i.periodo}: se devolvieron ${pesos(i.devueltoCentavos)} de ${pesos(i.montoCentavos)}. El periodo sigue cubierto.`,
        );
      }
      if (i.devueltoCentavos >= i.montoCentavos) {
        agregar(
          2,
          "Pago devuelto completo",
          quien,
          `Periodo ${i.periodo} (${i.devoluciones.map((d) => d.motivo).join(", ")}). ${debe.some((d) => d.periodo === i.periodo) ? "Quedó sin cubrir: confirmar si debe cobrarse de nuevo." : "Hay otro pago que cubre el periodo."}`,
        );
      }
      if (i.devueltoCentavos > i.montoCentavos) {
        agregar(
          1,
          "Se devolvió más de lo pagado",
          quien,
          `Pago ${i.paymentId}.`,
        );
      }
    }

    // Compara documentos ignorando puntos, guiones o espacios.
    if (
      susPagos.some(
        (i) => soloDigitos(i.documento) !== soloDigitos(cliente.documento),
      )
    ) {
      agregar(
        2,
        "Documento del pagador no coincide",
        quien,
        "Algún cobro trae un documento distinto al registrado (puede ser un tercero que paga).",
      );
    }

    // Cancelación ya efectiva al corte pero con períodos previos aún en mora.
    if (cancelacion && cancelacion.efectivaEn < fin && debe.length) {
      agregar(
        2,
        "Cancelado con saldo pendiente",
        quien,
        `Debe ${debe.map((d) => d.periodo).join(", ")}, anterior a la cancelación.`,
      );
    }

    // Cancelación registrada cuya fecha efectiva es igual o posterior a `fin`.
    if (cancelacion && cancelacion.efectivaEn >= fin) {
      agregar(
        3,
        "Cancelación programada",
        quien,
        `Efectiva el ${fechaBogota(cancelacion.efectivaEn)}.`,
      );
    }
  }

  // B. Intentos cuya suscripción no figura en `clientes`.
  const sinCliente = intentos.filter(
    (i) => !porSubcripcion.has(i.subscriptionId),
  );
  for (const i of sinCliente) {
    agregar(
      1,
      i.aprobado
        ? "Pago de una suscripción desconocida"
        : "Rechazo de una suscripción desconocida",
      `Documento ${i.documento}`,
      `${pesos(i.montoCentavos)}, periodo ${i.periodo}, suscripción ${i.subscriptionId}. No está en clientes.csv.`,
    );
  }

  // C. Devoluciones cuyo `paymentId` no corresponde a ningún pago aprobado conocido.
  const pagosConocidos = new Set(
    intentos.filter((i) => i.aprobado).map((i) => i.paymentId),
  );
  for (const d of devoluciones.filter(
    (x) => !pagosConocidos.has(x.paymentId),
  )) {
    agregar(
      1,
      "Devolución sin pago conocido",
      "Sin identificar",
      `${pesos(d.montoCentavos)} (${d.motivo}) sobre ${d.paymentId}, un pago que nunca llegó. No se restó del recaudo.`,
    );
  }

  // D. Eventos atípicos o no estándar ocurridos antes de `fin`.
  for (const e of registros.eventos.filter((x) => x.creadoEn < fin)) {
    const pago = intentos.find(
      (i) => i.paymentId === e.cuerpo?.data?.payment_id,
    );
    const quien =
      (pago && porSubcripcion.get(pago.subscriptionId)?.nombre) ??
      "Sin identificar";
    if (e.tipo === "payment.disputed") {
      agregar(
        1,
        "Cobro en disputa",
        quien,
        `El titular desconoce el cobro del periodo ${pago?.periodo ?? "?"} (evento ${e.id}). La pasarela no documenta este tipo: sigue contando como pagado.`,
      );
    } else if (e.resultado === "tipo_desconocido") {
      agregar(
        2,
        "Tipo de evento desconocido",
        quien,
        `${e.tipo} (evento ${e.id}). Se guardó sin aplicar.`,
      );
    } else {
      agregar(
        1,
        e.resultado === "invalido"
          ? "Evento que no se pudo interpretar"
          : "Datos contradictorios",
        quien,
        `Evento ${e.id} (${e.tipo}): ${e.detalle}.`,
      );
    }
  }

  return casos.sort(
    (a, b) => a.prioridad - b.prioridad || a.quien.localeCompare(b.quien, "es"),
  );
}
