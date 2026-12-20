import { readFileSync } from "node:fs";
import {
  pesos,
  type EstadoCliente,
  type Informe,
  type Intento,
  type PeriodoDebido,
} from "../cartera.js";
import { fechaBogota } from "../date.js";

export const FILTROS = {
  todos: "Todos",
  en_mora: "En mora",
  al_dia: "Al día",
  cancelado: "Cancelados",
} as const;
export type Filtro = keyof typeof FILTROS;

const NOMBRE_ESTADO = {
  al_dia: "Al día",
  en_mora: "En mora",
  cancelado: "Cancelado",
};

const FALLOS: Record<string, string> = {
  insufficient_funds: "fondos insuficientes",
  card_declined: "tarjeta rechazada",
  card_expired: "tarjeta vencida",
};

const MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const mes = (p: string) => `${MESES[Number(p.slice(5)) - 1]} ${p.slice(0, 4)}`;

function leerArchivoWeb(nombre: "view.html" | "view.css"): string {
  const url = new URL(`./${nombre}`, import.meta.url);
  try {
    return readFileSync(url, "utf8");
  } catch {
    throw new Error(`Falta el archivo de vista requerido: ${url.pathname}`);
  }
}

function reemplazarMarcador(
  html: string,
  clave: string,
  valor: string,
): string {
  const letras = clave.split("").join("\\s*");
  const regex = new RegExp(`\\{\\s*\\{\\s*${letras}\\s*\\}\\s*\\}`, "g");
  return html.replace(regex, () => valor);
}

function contar(i: Intento): string {
  const cuando = fechaBogota(i.ocurridoEn);
  if (!i.aprobado) {
    return `${cuando}: cobro rechazado por ${FALLOS[i.codigoFallo ?? ""] ?? i.codigoFallo}`;
  }
  const devolucion = i.devoluciones
    .map((d) => fechaBogota(d.ocurridoEn))
    .join(", ");
  return `${cuando}: cobro aprobado por ${pesos(i.montoCentavos)}, devuelto por completo el ${devolucion}`;
}

function porque(d: PeriodoDebido): string {
  const hechos = d.intentos.length
    ? d.intentos.map((i) => `<li>${esc(contar(i))}</li>`).join("")
    : "<li>No hay ningún intento de cobro registrado.</li>";
  return `<div class="periodo"><b>${mes(d.periodo)}</b> · exigible desde ${esc(d.exigibleDesde)}<ul>${hechos}</ul></div>`;
}

function filaCliente(e: EstadoCliente): string {
  const { cliente: c, estado, debe } = e;
  const saldo = debe.length ? pesos(debe.length * c.valorCentavos) : "—";
  const detalle = debe.length
    ? `<tr class="motivo"><td colspan="4">${debe.map(porque).join("")}</td></tr>`
    : "";
  return `<tr>
    <td><b>${esc(c.nombre)}</b><br><small>${esc(c.documento)}</small></td>
    <td>${esc(c.plan)}<br><small>${pesos(c.valorCentavos)} · día ${c.diaCobro}</small></td>
    <td><span class="estado ${estado}">${NOMBRE_ESTADO[estado]}</span></td>
    <td class="n">${saldo}</td>
  </tr>${detalle}`;
}

export function pagina(informe: Informe, filtro: Filtro): string {
  const { corte, clientes, recaudo, casos } = informe;
  const corteEsc = esc(corte);
  const filtroEsc = esc(filtro);

  const cuantos = (f: Filtro) =>
    clientes.filter((c) => f === "todos" || c.estado === f).length;

  const navegacion = (Object.keys(FILTROS) as Filtro[])
    .map((f) => {
      const actual = f === filtro ? ' aria-current="page"' : "";
      return `<a href="?corte=${encodeURIComponent(corte)}&estado=${encodeURIComponent(f)}"${actual}>${FILTROS[f]} (${cuantos(f)})</a>`;
    })
    .join("");

  const filasClientes =
    clientes
      .filter((c) => filtro === "todos" || c.estado === filtro)
      .map(filaCliente)
      .join("") ||
    '<tr><td colspan="4">No hay clientes con este estado.</td></tr>';

  const filasRecaudo = recaudo
    .map(
      (r) =>
        `<tr><td>${esc(mes(r.periodo))}</td><td class="n">${pesos(r.cobrado)}</td><td class="n">${pesos(r.devuelto)}</td><td class="n"><b>${pesos(r.neto)}</b></td><td class="n">${pesos(r.sinIdentificar)}</td></tr>`,
    )
    .join("");

  const filasCasos = casos
    .map(
      (c) =>
        `<tr><td class="p${c.prioridad}"><b>${esc(c.titulo)}</b></td><td>${esc(c.quien)}</td><td>${esc(c.detalle)}</td></tr>`,
    )
    .join("");

  let html = leerArchivoWeb("view.html");
  const estilos = leerArchivoWeb("view.css");

  const reemplazos: Record<string, string> = {
    ESTILOS: estilos,
    CORTE: corteEsc,
    CORTE_ATTR: corteEsc,
    FILTRO_ATTR: filtroEsc,
    NAVEGACION: navegacion,
    FILAS_CLIENTES: filasClientes,
    FILAS_RECAUDO: filasRecaudo,
    TOTAL_CASOS: String(casos.length),
    FILAS_CASOS: filasCasos,
  };

  for (const [clave, valor] of Object.entries(reemplazos)) {
    html = reemplazarMarcador(html, clave, valor);
  }

  return html;
}
