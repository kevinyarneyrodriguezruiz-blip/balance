import { agregarAntojo, obtenerPlanSemanal, obtenerRecetas, obtenerAlimentos, agregarRegistroComida, hoyIso } from "../db.js";
import { calcularMacrosReceta } from "../calculos.js";
import { el, diaSemanaClave, mostrarToast } from "../ui.js";

const GATILLOS = [
  { valor: "estres_trabajo", etiqueta: "Estrés / trabajo" },
  { valor: "aburrimiento", etiqueta: "Aburrimiento" },
  { valor: "social", etiqueta: "Social" },
  { valor: "hambre_real", etiqueta: "Hambre real" },
  { valor: "cansancio", etiqueta: "Cansancio" },
  { valor: "otro", etiqueta: "Otro" },
];

const DURACION_TOTAL_SEG = 10 * 60;
let intervaloActivo = null;

function encabezado(onCerrar) {
  return el("header", { class: "flex justify-end p-3" }, [
    el(
      "button",
      { type: "button", class: "min-w-[44px] min-h-[44px] text-2xl text-neutral-400", "aria-label": "Cerrar", onClick: onCerrar },
      "✕"
    ),
  ]);
}

function pasoGatillo(contenedor, estado, avanzar) {
  let gatillo = null;
  let intensidad = 3;

  const botonesGatillo = GATILLOS.map((g) =>
    el(
      "button",
      {
        type: "button",
        class: "min-h-[44px] px-3 rounded-xl border border-neutral-200 text-left",
        onClick: (evento) => {
          gatillo = g.valor;
          [...evento.currentTarget.parentElement.children].forEach((b) => b.classList.remove("bg-emerald-600", "text-white"));
          evento.currentTarget.classList.add("bg-emerald-600", "text-white");
        },
      },
      g.etiqueta
    )
  );

  const inputIntensidad = el("input", { type: "range", min: "1", max: "5", value: "3", class: "w-full" });
  const etiquetaIntensidad = el("p", { class: "text-center text-sm text-neutral-500" }, "Intensidad: 3 / 5");
  inputIntensidad.addEventListener("input", () => {
    intensidad = Number(inputIntensidad.value);
    etiquetaIntensidad.textContent = `Intensidad: ${intensidad} / 5`;
  });

  contenedor.replaceChildren(
    encabezado(() => (location.hash = "#/hoy")),
    el("div", { class: "p-4 space-y-5 -mt-3" }, [
      el("h1", { class: "text-xl font-bold text-center" }, "¿Qué está pasando?"),
      el("p", { class: "text-sm text-neutral-500 text-center" }, "Registra primero. No hay respuesta incorrecta."),
      el("div", { class: "grid grid-cols-2 gap-2" }, botonesGatillo),
      el("div", { class: "space-y-1" }, [inputIntensidad, etiquetaIntensidad]),
      el(
        "button",
        {
          type: "button",
          class: "w-full min-h-[44px] rounded-xl bg-emerald-600 text-white font-semibold",
          onClick: () => {
            if (!gatillo) {
              mostrarToast("Elige qué lo disparó");
              return;
            }
            estado.gatillo = gatillo;
            estado.intensidad = intensidad;
            avanzar();
          },
        },
        "Empezar los 10 minutos"
      ),
    ])
  );
}

function temporizador() {
  const texto = el("div", { class: "text-4xl font-bold text-center tabular-nums" }, "10:00");
  let restante = DURACION_TOTAL_SEG;
  clearInterval(intervaloActivo);
  intervaloActivo = setInterval(() => {
    restante -= 1;
    const min = String(Math.floor(Math.max(restante, 0) / 60)).padStart(2, "0");
    const seg = String(Math.max(restante, 0) % 60).padStart(2, "0");
    texto.textContent = `${min}:${seg}`;
    if (restante <= 0) clearInterval(intervaloActivo);
  }, 1000);
  return texto;
}

function pasoRespiracion() {
  const circulo = el("div", {
    class: "w-32 h-32 mx-auto rounded-full bg-emerald-100 border-4 border-emerald-500 flex items-center justify-center transition-transform duration-[4000ms]",
  });
  const etiquetaFase = el("p", { class: "text-center font-semibold text-emerald-700" }, "Prepárate...");
  const contadorCiclo = el("p", { class: "text-center text-xs text-neutral-400" }, "");

  const fases = [
    { texto: "Inhala", seg: 4, escala: "scale-125" },
    { texto: "Sostén", seg: 7, escala: "scale-125" },
    { texto: "Exhala", seg: 8, escala: "scale-75" },
  ];

  let ciclo = 0;
  let cancelado = false;
  function correr(indiceFase) {
    if (cancelado) return;
    if (indiceFase === 0) ciclo += 1;
    if (ciclo > 5) {
      etiquetaFase.textContent = "Listo";
      return;
    }
    const fase = fases[indiceFase];
    etiquetaFase.textContent = fase.texto;
    contadorCiclo.textContent = `Ciclo ${ciclo} / 5`;
    circulo.className = circulo.className.replace(/scale-\d+/g, "").trim() + " " + fase.escala;
    setTimeout(() => correr((indiceFase + 1) % fases.length), fase.seg * 1000);
  }
  correr(0);

  const contenedor = el("div", { class: "space-y-4" }, [circulo, etiquetaFase, contadorCiclo]);
  contenedor._detener = () => (cancelado = true);
  return contenedor;
}

function pasoGuiado(contenedor, estado, avanzar) {
  const pasos = [
    { titulo: "Toma 500 ml de agua", cuerpo: el("p", { class: "text-center text-neutral-500" }, "De un solo tirón, sin afán.") },
    { titulo: "Respiración 4-7-8", cuerpo: pasoRespiracion() },
    { titulo: "Camina 5 minutos", cuerpo: el("p", { class: "text-center text-neutral-500" }, "Aunque sea dentro de la oficina o la casa.") },
  ];
  let indice = 0;

  function renderPasoActual() {
    const actual = pasos[indice];
    contenedor.replaceChildren(
      encabezado(() => {
        clearInterval(intervaloActivo);
        location.hash = "#/hoy";
      }),
      el("div", { class: "p-4 space-y-6" }, [
        temporizador(),
        el("div", { class: "bg-white rounded-2xl shadow-sm p-5 space-y-4" }, [
          el("h2", { class: "text-lg font-bold text-center" }, actual.titulo),
          actual.cuerpo,
        ]),
        el(
          "button",
          {
            type: "button",
            class: "w-full min-h-[44px] rounded-xl bg-emerald-600 text-white font-semibold",
            onClick: () => {
              actual.cuerpo._detener?.();
              indice += 1;
              if (indice >= pasos.length) avanzar();
              else renderPasoActual();
            },
          },
          indice === pasos.length - 1 ? "Ya decido" : "Listo, siguiente"
        ),
      ])
    );
  }
  renderPasoActual();
}

function pasoDecision(contenedor, estado, avanzar) {
  contenedor.replaceChildren(
    el("div", { class: "p-4 space-y-6" }, [
      el("h1", { class: "text-xl font-bold text-center" }, "¿Te comerías un huevo cocido ahora mismo?"),
      el("p", { class: "text-sm text-neutral-500 text-center" }, "Si la respuesta es cualquier comida, es hambre real. Si solo acepta lo que pedía el antojo, es otra cosa."),
      el("div", { class: "flex gap-3" }, [
        el(
          "button",
          {
            type: "button",
            class: "flex-1 min-h-[44px] rounded-xl bg-emerald-600 text-white font-semibold",
            onClick: () => {
              estado.hambreReal = true;
              avanzar();
            },
          },
          "Sí"
        ),
        el(
          "button",
          {
            type: "button",
            class: "flex-1 min-h-[44px] rounded-xl border border-neutral-300 font-semibold",
            onClick: () => {
              estado.hambreReal = false;
              avanzar();
            },
          },
          "No"
        ),
      ]),
    ])
  );
}

function pasoHambreReal(contenedor, estado) {
  const fecha = hoyIso();
  const plan = obtenerPlanSemanal()[diaSemanaClave(fecha)] || {};
  const recetas = obtenerRecetas();
  const alimentos = obtenerAlimentos();
  const receta = plan.merienda ? recetas.find((r) => r.id === plan.merienda) : null;

  agregarAntojo({
    fecha,
    hora: new Date().toTimeString().slice(0, 5),
    gatillo: estado.gatillo,
    intensidad: estado.intensidad,
    protocolo_completado: true,
    resultado: "merienda_planificada",
    que_comio: "",
    kcal_extra: 0,
  });

  contenedor.replaceChildren(
    el("div", { class: "p-4 space-y-5 text-center" }, [
      el("h1", { class: "text-xl font-bold" }, "Es hambre real"),
      el("p", { class: "text-neutral-500" }, "Ve por tu merienda planificada."),
      receta
        ? el(
            "button",
            {
              type: "button",
              class: "w-full min-h-[44px] rounded-xl bg-emerald-600 text-white font-semibold",
              onClick: () => {
                const macros = calcularMacrosReceta(receta, alimentos);
                agregarRegistroComida({
                  fecha,
                  momento: "merienda",
                  origen: "receta",
                  receta_id: receta.id,
                  items: receta.ingredientes,
                  kcal: Math.round(macros.kcal),
                  proteina: Math.round(macros.proteina),
                  carbos: Math.round(macros.carbos),
                  grasa: Math.round(macros.grasa),
                  nota: "",
                  estado_animo: null,
                });
                mostrarToast("Merienda registrada");
                location.hash = "#/hoy";
              },
            },
            `Registrar "${receta.nombre}"`
          )
        : el("a", { href: "#/registrar?momento=merienda&volver=hoy", class: "block w-full min-h-[44px] rounded-xl bg-emerald-600 text-white font-semibold leading-[44px]" }, "Registrar merienda"),
      el("a", { href: "#/hoy", class: "block text-sm text-neutral-400 pt-2" }, "Volver a Hoy"),
    ])
  );
}

function pasoHambreEmocional(contenedor, estado) {
  const fecha = hoyIso();

  function registrar(resultado, queComio = "", kcalExtra = 0) {
    agregarAntojo({
      fecha,
      hora: new Date().toTimeString().slice(0, 5),
      gatillo: estado.gatillo,
      intensidad: estado.intensidad,
      protocolo_completado: true,
      resultado,
      que_comio: queComio,
      kcal_extra: kcalExtra,
    });
    mostrarToast("Registrado");
    location.hash = "#/hoy";
  }

  contenedor.replaceChildren(
    el("div", { class: "p-4 space-y-5 text-center" }, [
      el("h1", { class: "text-xl font-bold" }, "Gracias por registrarlo"),
      el("p", { class: "text-neutral-500" }, "Sea cual sea el resultado, ya hiciste lo importante: no lo dejaste pasar sin mirarlo."),
      el("div", { class: "flex flex-col gap-3" }, [
        el(
          "button",
          {
            type: "button",
            class: "min-h-[44px] rounded-xl bg-emerald-600 text-white font-semibold",
            onClick: () => registrar("resistido"),
          },
          "Lo resistí"
        ),
        el(
          "button",
          {
            type: "button",
            class: "min-h-[44px] rounded-xl border border-neutral-300 font-semibold",
            onClick: () => registrar("cedido"),
          },
          "Cedí, y está bien"
        ),
      ]),
    ])
  );
}

export function render(contenedor) {
  const estado = {};
  const pasoContenedor = el("div", {});
  contenedor.replaceChildren(pasoContenedor);

  const avanzarAGuiado = () => pasoGuiado(pasoContenedor, estado, avanzarADecision);
  function avanzarADecision() {
    pasoDecision(pasoContenedor, estado, () => {
      if (estado.hambreReal) pasoHambreReal(pasoContenedor, estado);
      else pasoHambreEmocional(pasoContenedor, estado);
    });
  }

  pasoGatillo(pasoContenedor, estado, avanzarAGuiado);
}
