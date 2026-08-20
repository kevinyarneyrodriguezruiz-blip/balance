import {
  obtenerRutinas,
  obtenerProgramaActivo,
  establecerProgramaActivo,
  obtenerRegistrosEntreno,
  agregarRegistroEntreno,
  hoyIso,
} from "../db.js";
import { el, diaSemanaClave, mostrarToast } from "../ui.js";

const PROGRAMAS = {
  casa: { lunes: "casa", martes: null, miercoles: "casa", jueves: null, viernes: "casa", sabado: null, domingo: null },
  gym_torso_pierna: {
    lunes: "torso_a",
    martes: "pierna_a",
    miercoles: null,
    jueves: "torso_b",
    viernes: "pierna_b",
    sabado: null,
    domingo: null,
  },
};

const NOMBRES_PROGRAMA = { casa: "Casa (sin equipo)", gym_torso_pierna: "Gimnasio — Torso/Pierna" };

function ultimaSerieDe(registros, rutinaId, nombreEjercicio, antesDe) {
  const previos = registros
    .filter((r) => r.rutina_id === rutinaId && r.fecha < antesDe)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
  for (const registro of previos) {
    const series = registro.series.filter((s) => s.ejercicio === nombreEjercicio);
    if (series.length) return { fecha: registro.fecha, series };
  }
  return null;
}

function cumpleProgresion(ejercicio, ultima) {
  if (!ultima || ejercicio.rep_max == null) return false;
  return ultima.series.every((s) => s.reps >= ejercicio.rep_max);
}

function filaEjercicio(ejercicio, registrosEntreno, rutinaId, hoy, filasInput) {
  const ultima = ultimaSerieDe(registrosEntreno, rutinaId, ejercicio.nombre, hoy);
  const sugiereSubir = cumpleProgresion(ejercicio, ultima);
  const esTiempo = ejercicio.duracion_seg != null;

  const objetivo = esTiempo
    ? `${ejercicio.series} × ${ejercicio.duracion_seg} s`
    : ejercicio.rep_max != null
    ? `${ejercicio.series} × ${ejercicio.rep_min}-${ejercicio.rep_max}${ejercicio.rir != null ? ` · RIR ${ejercicio.rir}` : ""}`
    : `${ejercicio.series} × máximo`;

  const filasSeries = [];
  for (let n = 1; n <= ejercicio.series; n++) {
    const inputPeso = el("input", {
      type: "number",
      inputmode: "decimal",
      step: "0.5",
      placeholder: "kg",
      class: "w-16 min-h-[40px] rounded-lg border border-neutral-300 text-center text-sm",
    });
    const inputReps = el("input", {
      type: "number",
      inputmode: "numeric",
      placeholder: esTiempo ? "seg" : "reps",
      class: "w-16 min-h-[40px] rounded-lg border border-neutral-300 text-center text-sm",
    });
    const ajustar = (delta) => () => {
      inputPeso.value = (Number(inputPeso.value || 0) + delta).toFixed(1);
    };
    filasSeries.push(
      el("div", { class: "flex items-center gap-1.5" }, [
        el("span", { class: "text-xs text-neutral-400 w-4" }, String(n)),
        el("button", { type: "button", class: "min-w-[36px] min-h-[36px] rounded-lg bg-neutral-100 text-sm", onClick: ajustar(-2.5) }, "−2.5"),
        inputPeso,
        el("button", { type: "button", class: "min-w-[36px] min-h-[36px] rounded-lg bg-neutral-100 text-sm", onClick: ajustar(2.5) }, "+2.5"),
        inputReps,
      ])
    );
    filasInput.push({ ejercicio: ejercicio.nombre, n, inputPeso, inputReps });
  }

  return el("div", { class: "border-b border-neutral-100 last:border-0 py-3 space-y-2" }, [
    el("div", { class: "flex items-center justify-between gap-2" }, [
      el("p", { class: "font-medium" }, ejercicio.nombre),
      sugiereSubir ? el("span", { class: "text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full" }, "↑ Sube 2.5 kg") : null,
    ]),
    el("p", { class: "text-xs text-neutral-400" }, objetivo),
    ultima
      ? el("p", { class: "text-xs text-neutral-500" }, `Última vez (${ultima.fecha}): ${ultima.series.map((s) => `${s.peso_kg}kg×${s.reps}`).join(", ")}`)
      : el("p", { class: "text-xs text-neutral-300" }, "Sin sesiones previas"),
    el("div", { class: "space-y-1.5" }, filasSeries),
  ]);
}

export function render(contenedor) {
  const hoy = hoyIso();
  const rutinas = obtenerRutinas();
  const registrosEntreno = obtenerRegistrosEntreno();
  const programa = obtenerProgramaActivo();
  const diaHoy = diaSemanaClave(hoy);
  const rutinaIdHoy = PROGRAMAS[programa]?.[diaHoy] ?? null;
  const rutinaHoy = rutinaIdHoy ? rutinas.find((r) => r.id === rutinaIdHoy) : null;

  const selectorPrograma = el(
    "div",
    { class: "flex gap-2" },
    Object.entries(NOMBRES_PROGRAMA).map(([valor, etiqueta]) =>
      el(
        "button",
        {
          type: "button",
          class: `flex-1 min-h-[44px] rounded-xl text-sm font-semibold ${
            programa === valor ? "bg-emerald-600 text-white" : "bg-neutral-100 text-neutral-500"
          }`,
          onClick: () => {
            establecerProgramaActivo(valor);
            render(contenedor);
          },
        },
        etiqueta
      )
    )
  );

  if (!rutinaHoy) {
    contenedor.replaceChildren(
      el("div", { class: "p-4 space-y-4 pb-28" }, [
        el("h1", { class: "text-xl font-bold" }, "Gym"),
        selectorPrograma,
        el("section", { class: "bg-white rounded-2xl shadow-sm p-6 text-center text-neutral-500" }, [
          el("p", { class: "font-semibold mb-1" }, "Hoy toca descanso"),
          el("p", { class: "text-sm" }, "Camina o haz algo activo suave si tienes ganas."),
        ]),
      ])
    );
    return;
  }

  const filasInput = [];
  const listaEjercicios = el(
    "div",
    {},
    rutinaHoy.ejercicios.map((ej) => filaEjercicio(ej, registrosEntreno, rutinaIdHoy, hoy, filasInput))
  );

  const botonGuardar = el(
    "button",
    {
      type: "button",
      class: "w-full min-h-[44px] rounded-xl bg-emerald-600 text-white font-semibold",
      onClick: () => {
        const series = filasInput
          .filter((f) => f.inputPeso.value !== "" || f.inputReps.value !== "")
          .map((f) => ({ ejercicio: f.ejercicio, n: f.n, peso_kg: Number(f.inputPeso.value) || 0, reps: Number(f.inputReps.value) || 0 }));
        if (!series.length) {
          mostrarToast("Registra al menos una serie");
          return;
        }
        agregarRegistroEntreno({ fecha: hoy, rutina_id: rutinaIdHoy, series, duracion_min: null, sensacion: null });
        mostrarToast("Entreno guardado");
        render(contenedor);
      },
    },
    "Guardar entreno"
  );

  contenedor.replaceChildren(
    el("div", { class: "p-4 space-y-4 pb-28" }, [
      el("h1", { class: "text-xl font-bold" }, "Gym"),
      selectorPrograma,
      el("section", { class: "bg-white rounded-2xl shadow-sm p-4" }, [
        el("h2", { class: "font-bold mb-1" }, rutinaHoy.nombre),
        listaEjercicios,
      ]),
      botonGuardar,
    ])
  );
}
