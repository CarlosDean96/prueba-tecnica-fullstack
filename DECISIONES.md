# Decisiones

## Lo que el enunciado no definía

1. Fecha de corte

Cuenta lo que ocurrió hasta las 23:59 de ese día en Bogotá, aunque el aviso haya llegado después. Ejemplo: con corte 2026-09-10, la devolución de Elena (ocurrida el 10) ya cuenta. Razón: cartera pregunta qué pasó, no qué sabíamos ese día. Límite: no reconstruye lo que se veía en pantalla en esa fecha.

2. Cuándo se exige un periodo

Desde las 00:00 del día de cobro; si el mes no tiene ese día (cobro el 31 en febrero), el último día del mes. Ejemplo: Hugo cobra el 15; con corte el 14 no debe nada y el 15 sí. Razón: la regla habla de "día", no de hora.

3. Formato antiguo sin periodo (Gloria)(sub_cb73d267ba3696)

La versión 2024-06 no trae billing_period; la documentación dice que es el mes de paid_at en la zona del comercio. Ejemplo: su pago del 1-nov 02:40 UTC es 31-oct 21:40 en Bogotá, así que es de octubre. Si usara UTC, quedaría en noviembre y se vería un periodo mal cubierto.

4. Devoluciones (Fabio, Elena)

Solo dejan de cubrir cuando suman el total del pago. Fabio: devolvieron $20.000 de $79.900, sigue cubierto(sub_2cca888d9f65d2)(pay_623e8742487de8). Elena: devolución completa, septiembre queda sin cubrir(sub_2c7692bdd860a1)(pay_6b917f73ff03ca). Además, la devolución se resta del periodo del pago, no del mes en que se devolvió. Razón: la regla dice "devuelto completo".

5. Valor, cobros de más y pagos incompletos (Nicolás, Jorge, Irene)

Nicolás pagó $19.900 de un plan de $29.900: cubre el periodo(sub_24dcee2d870b00)(pay_376772c3a8f874).
Jorge tiene dos pagos en noviembre(sub_879e4a179c9ac5); Irene, un cobro después de cancelar(sub_11cc10907e53e1).

En los tres el dinero cuenta en el recaudo y el caso va a revisión. Razón: la regla dice "un pago aprobado", sin mirar el valor, y devolver dinero lo decide cartera. Es lo más discutible.

6. Cancelación

Aplica desde effective_at; si llegan varias, la más temprana. Desde ahí no se exigen periodos, pero la deuda anterior se sigue mostrando. Ejemplo: Irene cancela con efecto el 1-oct y queda "Cancelado"(sub_11cc10907e53e1). Razón: Cancelado es un estado propio.

7. Sin cobros o en disputa (Luis, Marta)

Luis nunca tuvo un evento: por las reglas está en mora(sub_7f8ec2d6b3d5cd), pero con aviso, porque podría ser un cobro mal configurado.
Marta: llegó payment.disputed(sub_d2a50d0a0936e1)(pay_6b7f9f742bcdd2), un tipo no documentado. Se responde 200, sigue pagado y va a revisión, porque no se sabe cómo termina una disputa.

8. Repetidos y contradicciones

Mismo evento dos veces (Bruno): se cuenta una, por id(evt_304a259ba5af9f).
Pago reemitido con otro id (Carla): se cuenta una, por payment_id(sub_862b623678a929)(pay_64a8d32c6f71b9).
Mismo identificador con datos distintos: se conserva lo primero y va a revisión; solo una aprobación reemplaza a un rechazo.

Razón: no duplicar dinero ni perder uno aprobado por el orden de llegada.

9. Lo que no puedo asociar

Una devolución de un pago que nunca llegó (pay_51cf95309879e5), o un pago de una suscripción desconocida(sub_7992833c8baa1f)(pay_ef5ef238aca55a): se guarda, va a revisión y queda fuera del neto. No uso el documento para asignarlo (Karen lo escribió distinto en dos pagos, pero se cruza por subscription_id)(sub_4145de322372ea). Razón: asignar plata por aproximación es peor que dejarla pendiente.

10. Lo que no puedo interpretar

Evento incompleto(evt_ae93801a5376c8), versión desconocida o moneda distinta de COP: responde 200 y queda marcado como inválido. Si no trae id o tipo, 400. Razón: reintentar el mismo cuerpo no lo arregla. Ojo: si el error fuera nuestro, la pasarela ya no reintenta; por eso el evento queda guardado crudo.

11. Supuestos y límites

La deuda usa el valor actual del plan: no hay historial de precios.
Una devolución en formato antiguo se lee en pesos; ninguna lo es en los datos.
Un pago de un periodo anterior al inicio o futuro cuenta, pero no genera caso, y debería.

## Cómo comprobé los resultados

- **A mano:** revisé el histórico suscripción por suscripción antes de programar las reglas. Al 18-nov deben estar en mora Diego (oct), Elena (sep), Hugo (nov) y Luis (sep–nov).
- **Pruebas:** mora y recaudo esperados.

## Lo que dejé por fuera

Autenticación (la pantalla muestra datos personales; el servidor solo escucha en `127.0.0.1`), verificación del origen de los eventos (no se documenta firma: se podría inventar un pago), reprocesar eventos guardados, marcar casos como revisados, editar clientes, paginar y exportar.

## Antes de producción

1. Verificar la firma de PagoNorte (o secreto, lista de IP) y conciliar contra sus reportes.
2. Autenticación, permisos, HTTPS y política de datos personales (Ley 1581 de 2012).
3. Migraciones, copias de seguridad, registros y alertas.
4. Confirmar con el negocio: pago por menor valor, disputas y cobros tras cancelar.
