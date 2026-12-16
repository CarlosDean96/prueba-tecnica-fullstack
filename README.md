# Prueba técnica: desarrollador full-stack

Un caso, una entrega y una sustentación en vivo. Lee todo antes de empezar.

## Qué buscamos

Que entiendas el problema, decidas con criterio y sepas explicar lo que hiciste. Por eso la sustentación pesa más que el código.

## Reglas

- **Tiempo.** Es una prueba de un día para otro: la entregas al día siguiente de recibirla, a más tardar a la hora que te indicamos al enviártela. Está pensada para unas 4 a 5 horas de trabajo.
- **IA.** Puedes usar las herramientas que quieras. Todo lo que entregues debes entenderlo y poder defenderlo, lo hayas escrito tú o no.
- **Tecnología.** TypeScript y PostgreSQL son obligatorios. Lo demás lo eliges tú.
- **Alcance.** Si no alcanzas a terminar algo, déjalo escrito. Preferimos menos cosas, bien hechas y bien explicadas.

## El caso

Amparo es una empresa colombiana (ficticia) que vende planes mensuales de asistencia. Opera desde Bogotá y cierra sus cuentas por mes calendario.

Cada cliente tiene una suscripción. El cobro se hace cada mes en su día de cobro, a través de la pasarela de pagos PagoNorte; el primero, el día en que inicia el plan. La pasarela le avisa a Amparo lo que pasa con cada cobro mediante notificaciones de eventos.

Hoy Amparo lleva ese control a mano en una hoja de cálculo, y el equipo de cartera no sabe con certeza quién está en mora. Tu trabajo es reemplazar esa hoja.

| Archivo | Contenido |
|---|---|
| `datos/clientes.csv` | Los clientes, con su plan, fecha de inicio y día de cobro. |
| `datos/eventos.json` | Los eventos que envió la pasarela entre agosto y noviembre de 2026, en el orden en que llegaron. |
| `docs/pasarela.md` | La documentación de la pasarela sobre sus notificaciones. |

## Qué debes construir

Un servicio que reciba los eventos de la pasarela y mantenga el estado de cada cliente.

1. **Recibir eventos.** Un endpoint que reciba las notificaciones, una por petición, como lo describe `docs/pasarela.md`.
2. **Reproducir el histórico.** Un comando que envíe a ese endpoint los eventos de `datos/eventos.json`, uno por uno y en el orden del archivo.
3. **Calcular el estado de cada cliente** a una fecha de corte:
   - **Al día:** no tiene periodos exigibles sin cubrir.
   - **En mora:** tiene al menos un periodo exigible sin cubrir.
   - **Cancelado:** su suscripción fue cancelada.
4. **Mostrarlo en una pantalla** para el equipo de cartera, con:
   - La lista de clientes con su estado, y la forma de ver solo los que están en mora.
   - Para cada cliente en mora, **por qué** lo está: qué periodos debe y qué pasó con sus cobros.
   - El recaudo neto por periodo (lo cobrado menos lo devuelto).
   - Una sección de **casos para revisar**: situaciones que encuentres en los datos y que, a tu juicio, una persona de cartera debería mirar. Qué entra en esta lista lo decides tú.

### Reglas del negocio

- Un periodo es un mes calendario y se vuelve exigible en el día de cobro del cliente.
- Un periodo está cubierto cuando tiene un pago aprobado.
- Un pago que se devuelve completo deja de cubrir su periodo.
- La fecha de corte debe poder fijarse. En la sustentación vamos a usar el **18 de noviembre de 2026**.

Estas reglas no cubren todo lo que vas a encontrar en los datos. Cuando algo no esté definido, pregúntanos respondiendo al correo con el que recibiste la prueba, o decide y déjalo escrito. Lo que no vale es que la decisión quede escondida en el código.

## Qué entregas

Haz un fork de este repositorio, desarrolla ahí tu solución y déjalo público. Cuando termines, responde a ese mismo correo con el enlace a tu fork. Debe traer:

1. **El código** y las instrucciones para ponerlo a andar desde cero. Lo vamos a correr en un equipo limpio: si no arranca siguiendo tus instrucciones, no podemos evaluarlo.
2. **`DECISIONES.md`**, de máximo dos páginas:
   - Qué decidiste donde el enunciado no definía qué hacer, y por qué.
   - Qué dejaste por fuera y qué harías antes de poner esto en producción.
   - Cómo comprobaste que los resultados son correctos.
3. **`REVISION.md`**, la parte adicional: una revisión escrita de un cambio de código. Las instrucciones están en [`revision/README.md`](revision/README.md).

## La sustentación

Unos 45 minutos por videollamada, compartiendo tu pantalla y con la solución corriendo en tu equipo:

1. **Explicación.** Nos cuentas qué construiste como se lo contarías a alguien de cartera, sin tecnicismos.
2. **Recorrido.** Te pedimos que nos muestres partes concretas del código y de los datos. Las elegimos nosotros.
3. **Preguntas.** Sobre tus decisiones, sobre lo que dejaste por fuera y sobre cómo se comportaría esto en producción.

Ten todo listo antes de empezar: la base de datos arriba y los eventos reproducidos.

## Cómo evaluamos

| Qué | Peso |
|---|---|
| Entrega | 40 % |
| Sustentación | 60 % |

En la entrega miramos que funcione, que los resultados sean correctos y que las decisiones estén escritas. En la sustentación, que entiendas lo que entregaste, que razones con claridad cuando algo cambia y que distingas lo que sabes de lo que supones.
