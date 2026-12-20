import express from "express";
import type pg from "pg";
import { calcularInforme } from "./cartera.js";
import { Event } from "./event-parser.js";
import { esFechaValida, fechaBogota } from "./date.js";
import { recibirEvento } from "./event-processor.js";
import { consultarRegistros } from "./repository.js";
import { FILTROS, pagina, type Filtro } from "./web/view.js";

export function crearApp(pool: pg.Pool) {
  const app = express();

  app.post(
    "/webhooks/events",
    express.json({ limit: "100kb" }),
    async (req, res) => {
      const sobre = Event.safeParse(req.body);
      if (!sobre.success)
        return void res
          .status(400)
          .json({ error: "el cuerpo no es un evento de PagoNorte" });
      const resultado = await recibirEvento(pool, sobre.data, req.body);
      res.status(200).json({ resultado });
    },
  );

  const consultarInforme = async (query: express.Request["query"]) => {
    const corte = query.corte || fechaBogota(new Date());
    if (
      typeof corte !== "string" ||
      !esFechaValida(corte) ||
      corte < "2000-01-01" ||
      corte > "2100-12-31"
    )
      return null;
    return calcularInforme(await consultarRegistros(pool), corte);
  };

  app.get("/", async (req, res) => {
    const informe = await consultarInforme(req.query);
    console.log(`Informe generado para corte: ${req.query.corte}`);
    if (!informe)
      return void res
        .status(400)
        .send("Fecha de corte no válida (AAAA-MM-DD).");
    const filtro = Object.hasOwn(FILTROS, String(req.query.estado))
      ? (req.query.estado as Filtro)
      : "todos";
    res.send(pagina(informe, filtro));
  });

  app.use(
    (
      error: any,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      const estado = error.status && error.status < 500 ? error.status : 500;
      if (estado === 500) console.error(error.message);
      res.status(estado).json({
        error: estado === 500 ? "error interno" : "petición no válida",
      });
    },
  );
  return app;
}
