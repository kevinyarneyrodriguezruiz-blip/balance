import { obtenerRegistrosCuerpo, obtenerPerfil, agregarRegistroCuerpo, hoyIso } from "../db.js";
import { promedioMovil, tendenciaSemanal, proyeccion } from "../calculos.js";
import { el, cargarScript, mostrarToast } from "../ui.js";

const CHART_JS_URL = "https://cdn.jsdelivr.net/npm/chart.js@4.4.4/dist/chart.umd.min.js";

function etiquetaCorta(fechaIso) {
  return new Date(fechaIso + "T00:00:00").toLocaleDateString("es-CO", { day: "numeric", month: "short" });
}

function formatearFechaLarga(fechaIso) {
  return new Date(fechaIso + "T00:00:00").toLocaleDateString("es-CO", { day: "numeric", month: "long" });
}

function crearGraficoPeso(canvas, registros, perfil) {
  const promedio = promedioMovil(registros, 7);
  return new Chart(canvas, {
    type: "line",
    data: {
      labels: registros.map((r) => etiquetaCorta(r.fecha)),
      datasets: [
        {
          label: "Peso diario",
          data: registros.map((r) => r.peso_kg),
          borderColor: "#d4d4d4",
          backgroundColor: "#d4d4d4",
          borderWidth: 1,
          pointRadius: 2,
          tension: 0,
        },
        {
          label: "Promedio 7 días",
          data: promedio.map((p) => p.promedio),
          borderColor: "#059669",
          borderWidth: 3,
          pointRadius: 0,
          tension: 0.3,
        },
        {
          label: "Objetivo",
          data: registros.map(() => perfil.peso_objetivo_kg),
          borderColor: "#a3a3a3",
          borderDash: [6, 6],
          borderWidth: 1,
          pointRadius: 0,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { y: { ticks: { callback: (v) => `${v} kg` } } },
    },
  });
}

function crearGraficoCintura(canvas, registrosConCintura) {
  return new Chart(canvas, {
    type: "line",
    data: {
      labels: registrosConCintura.map((r) => etiquetaCorta(r.fecha)),
      datasets: [
        {
          label: "Cintura",
          data: registrosConCintura.map((r) => r.cintura_cm),
          borderColor: "#059669",
          backgroundColor: "#059669",
          borderWidth: 2,
          pointRadius: 3,
          tension: 0.2,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { y: { ticks: { callback: (v) => `${v} cm` } } },
    },
  });
}

function tarjetaProyeccion(promedioActual, perfil, tendencia) {
  if (Math.abs(tendencia) < 0.01) {
    return el("p", { class: "text-sm text-neutral-500" }, "Todavía no hay suficientes datos para calcular una tendencia.");
  }
  const proy = proyeccion(promedioActual, perfil.peso_objetivo_kg, tendencia);
  const signo = tendencia <= 0 ? "" : "+";
  const textoTendencia = `${signo}${tendencia.toFixed(2)} kg/sem`;
  if (!proy) {
    return el("p", { class: "text-sm text-neutral-500" }, `Tu ritmo actual es de ${textoTendencia}. Con esa tendencia no hay una fecha estimada hacia tu objetivo todavía.`);
  }
  return el(
    "p",
    { class: "text-sm text-neutral-700" },
    `A tu ritmo actual (${textoTendencia}), llegas a ${perfil.peso_objetivo_kg} kg el ${formatearFechaLarga(proy.fechaEstimada)}.`
  );
}

export async function render(contenedor) {
  contenedor.replaceChildren(el("div", { class: "p-6 text-center text-neutral-400" }, "Cargando gráficos..."));

  try {
    await cargarScript(CHART_JS_URL);
  } catch (error) {
    console.error(error);
    contenedor.replaceChildren(
      el("div", { class: "p-6 text-center text-neutral-400" }, "No se pudieron cargar los gráficos sin conexión.")
    );
    return;
  }

  const perfil = obtenerPerfil();
  const registros = obtenerRegistrosCuerpo();
  const registrosConCintura = registros.filter((r) => r.cintura_cm != null);

  const promedio = promedioMovil(registros, 7);
  const promedioActual = promedio.at(-1)?.promedio ?? perfil.peso_inicial_kg;
  const tendencia = tendenciaSemanal(registros);

  const hoy = hoyIso();
  const ayer = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const registroHoy = registros.find((r) => r.fecha === hoy);
  const registroAyer = registros.find((r) => r.fecha === ayer);
  const subioHoy = registroHoy && registroAyer && registroHoy.peso_kg > registroAyer.peso_kg;

  const inputPeso = el("input", {
    type: "number",
    inputmode: "decimal",
    step: "0.1",
    placeholder: "Peso (kg)",
    value: registroHoy?.peso_kg ?? "",
    class: "flex-1 min-h-[44px] rounded-xl border border-neutral-300 px-3 text-base text-center",
  });
  const inputCintura = el("input", {
    type: "number",
    inputmode: "decimal",
    step: "0.5",
    placeholder: "Cintura (cm, opcional)",
    value: registroHoy?.cintura_cm ?? "",
    class: "flex-1 min-h-[44px] rounded-xl border border-neutral-300 px-3 text-base text-center",
  });

  const formulario = el("form", { class: "bg-white rounded-2xl shadow-sm p-4 space-y-3" }, [
    el("h2", { class: "font-bold" }, "Registro de hoy"),
    el("div", { class: "flex gap-2" }, [inputPeso, inputCintura]),
    el(
      "button",
      { type: "submit", class: "w-full min-h-[44px] rounded-xl bg-emerald-600 text-white font-semibold" },
      "Guardar"
    ),
  ]);

  formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();
    const peso = Number(inputPeso.value);
    if (!peso) return;
    agregarRegistroCuerpo({
      fecha: hoy,
      peso_kg: peso,
      cintura_cm: inputCintura.value ? Number(inputCintura.value) : null,
      nota: "",
    });
    mostrarToast("Registro guardado");
    render(contenedor);
  });

  const graficoPeso = el("div", { class: "bg-white rounded-2xl shadow-sm p-4" }, [
    el("h2", { class: "font-bold mb-2" }, "Peso"),
    el("div", { class: "relative h-56" }, [el("canvas")]),
  ]);

  const graficoCintura = registrosConCintura.length
    ? el("div", { class: "bg-white rounded-2xl shadow-sm p-4" }, [
        el("h2", { class: "font-bold mb-2" }, "Cintura"),
        el("div", { class: "relative h-56" }, [el("canvas")]),
      ])
    : null;

  contenedor.replaceChildren(
    el("div", { class: "p-4 space-y-4 pb-28" }, [
      el("h1", { class: "text-xl font-bold" }, "Cuerpo"),
      subioHoy
        ? el(
            "p",
            { class: "bg-neutral-100 text-neutral-600 text-sm rounded-xl p-3" },
            "Las fluctuaciones diarias de 1-2 kg son normales (sal, agua, digestión). Lo único que importa es la línea gruesa."
          )
        : null,
      formulario,
      el("section", { class: "bg-white rounded-2xl shadow-sm p-4" }, [tarjetaProyeccion(promedioActual, perfil, tendencia)]),
      graficoPeso,
      graficoCintura,
    ])
  );

  crearGraficoPeso(graficoPeso.querySelector("canvas"), registros, perfil);
  if (graficoCintura) crearGraficoCintura(graficoCintura.querySelector("canvas"), registrosConCintura);
}
