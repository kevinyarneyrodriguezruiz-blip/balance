import { obtenerObjetivos, obtenerRegistrosComida, obtenerPerfil, hayEntrenoEnFecha, hoyIso } from "../db.js";
import { el, formatearFechaLarga } from "../ui.js";

const MOMENTOS = [
  { valor: "desayuno", etiqueta: "Desayuno" },
  { valor: "almuerzo", etiqueta: "Almuerzo" },
  { valor: "merienda", etiqueta: "Merienda" },
  { valor: "cena", etiqueta: "Cena" },
];

function colorAnillo(pct) {
  if (pct > 110) return "#dc2626"; // rojo
  if (pct >= 100) return "#d97706"; // ambar
  return "#059669"; // verde
}

function anillo(consumido, objetivo) {
  const pct = objetivo > 0 ? (consumido / objetivo) * 100 : 0;
  const radio = 70;
  const circunferencia = 2 * Math.PI * radio;
  const avance = Math.min(pct, 100) / 100;
  const restante = Math.round(objetivo - consumido);

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 160 160");
  svg.setAttribute("class", "w-48 h-48 mx-auto -rotate-90");

  const fondo = document.createElementNS(svg.namespaceURI, "circle");
  fondo.setAttribute("cx", "80");
  fondo.setAttribute("cy", "80");
  fondo.setAttribute("r", String(radio));
  fondo.setAttribute("fill", "none");
  fondo.setAttribute("stroke", "#e7e5e4");
  fondo.setAttribute("stroke-width", "14");
  svg.appendChild(fondo);

  const arco = document.createElementNS(svg.namespaceURI, "circle");
  arco.setAttribute("cx", "80");
  arco.setAttribute("cy", "80");
  arco.setAttribute("r", String(radio));
  arco.setAttribute("fill", "none");
  arco.setAttribute("stroke", colorAnillo(pct));
  arco.setAttribute("stroke-width", "14");
  arco.setAttribute("stroke-linecap", "round");
  arco.setAttribute("stroke-dasharray", String(circunferencia));
  arco.setAttribute("stroke-dashoffset", String(circunferencia * (1 - avance)));
  svg.appendChild(arco);

  const textoCentral = el("div", { class: "absolute inset-0 flex flex-col items-center justify-center" }, [
    el("span", { class: "text-3xl font-bold text-neutral-900" }, `${Math.max(restante, 0)}`),
    el("span", { class: "text-xs text-neutral-400" }, restante >= 0 ? "kcal restantes" : `${Math.abs(restante)} kcal sobre el objetivo`),
  ]);

  return el("div", { class: "relative w-48 h-48 mx-auto" }, [svg, textoCentral]);
}

function barraMacro(etiqueta, consumido, objetivo) {
  const pct = objetivo > 0 ? Math.min((consumido / objetivo) * 100, 100) : 0;
  const restante = Math.max(Math.round(objetivo - consumido), 0);
  return el("div", { class: "space-y-1" }, [
    el("div", { class: "flex justify-between text-xs text-neutral-500" }, [
      el("span", {}, etiqueta),
      el("span", {}, `${restante} g restantes`),
    ]),
    el("div", { class: "h-2 rounded-full bg-neutral-100 overflow-hidden" }, [
      el("div", { class: "h-full bg-emerald-500", style: `width:${pct}%` }),
    ]),
  ]);
}

function tarjetaComida(momento, etiqueta, consumido) {
  return el("div", { class: "bg-white rounded-2xl shadow-sm p-4 flex items-center justify-between" }, [
    el("div", {}, [
      el("p", { class: "font-semibold" }, etiqueta),
      el(
        "p",
        { class: "text-xs text-neutral-400" },
        consumido > 0 ? `${Math.round(consumido)} kcal registradas` : "Sin registrar todavía"
      ),
    ]),
    el(
      "a",
      {
        href: `#/registrar?momento=${momento}&volver=hoy`,
        class: "min-h-[44px] px-4 rounded-xl bg-emerald-50 text-emerald-700 font-semibold flex items-center",
      },
      "Registrar"
    ),
  ]);
}

export function render(contenedor) {
  const fecha = hoyIso();
  const perfil = obtenerPerfil();
  const objetivos = obtenerObjetivos();
  const registrosHoy = obtenerRegistrosComida(fecha);

  const conEntreno = hayEntrenoEnFecha(fecha);
  const objetivoKcal = conEntreno ? objetivos.kcal_dia_entreno : objetivos.kcal_objetivo;
  const objetivoCarbos = conEntreno ? objetivos.carbos_g_dia_entreno : objetivos.carbos_g;

  const totales = registrosHoy.reduce(
    (acc, r) => ({
      kcal: acc.kcal + r.kcal,
      proteina: acc.proteina + r.proteina,
      carbos: acc.carbos + r.carbos,
      grasa: acc.grasa + r.grasa,
    }),
    { kcal: 0, proteina: 0, carbos: 0, grasa: 0 }
  );

  const kcalExtraHoy = registrosHoy.filter((r) => r.momento === "extra").reduce((s, r) => s + r.kcal, 0);
  const presupuestoRestante = Math.max(perfil.presupuesto_antojos_kcal - kcalExtraHoy, 0);

  const tarjetasComida = MOMENTOS.map((m) => {
    const consumido = registrosHoy.filter((r) => r.momento === m.valor).reduce((s, r) => s + r.kcal, 0);
    return tarjetaComida(m.valor, m.etiqueta, consumido);
  });

  contenedor.replaceChildren(
    el("div", { class: "p-4 space-y-5 pb-28" }, [
      el("header", {}, [
        el("p", { class: "text-sm text-neutral-400 capitalize" }, formatearFechaLarga(fecha)),
        el("h1", { class: "text-xl font-bold" }, `Hola, ${perfil.nombre}`),
        conEntreno ? el("p", { class: "text-xs text-emerald-600 font-medium" }, "Día de entreno: objetivo con bonus de carbohidratos") : null,
      ]),
      anillo(totales.kcal, objetivoKcal),
      el("section", { class: "bg-white rounded-2xl shadow-sm p-4 space-y-3" }, [
        barraMacro("Proteína", totales.proteina, objetivos.proteina_g),
        barraMacro("Grasa", totales.grasa, objetivos.grasa_g),
        barraMacro("Carbohidratos", totales.carbos, objetivoCarbos),
      ]),
      el("section", { class: "space-y-2" }, tarjetasComida),
      el(
        "a",
        {
          href: "#/registrar?momento=extra&volver=hoy",
          class:
            "w-full min-h-[44px] rounded-xl border border-amber-400 text-amber-700 font-semibold flex items-center justify-center gap-2",
        },
        `+ Extra · ${presupuestoRestante} kcal de antojos disponibles`
      ),
    ])
  );
}
