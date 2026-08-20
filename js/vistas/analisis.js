import {
  obtenerPerfil,
  obtenerObjetivos,
  obtenerRegistrosComida,
  obtenerRegistrosCuerpo,
  obtenerAntojos,
  hayEntrenoEnFecha,
  guardarPerfil,
  agregarAjusteCalorias,
  exportarEstadoJson,
  importarEstadoJson,
  hoyIso,
} from "../db.js";
import { promedioMovil, adherencia, sugerenciaAjuste } from "../calculos.js";
import { el, cargarScript, mostrarToast, ultimosNDias, restarDias } from "../ui.js";

const CHART_JS_URL = "https://cdn.jsdelivr.net/npm/chart.js@4.4.4/dist/chart.umd.min.js";

const ETIQUETA_GATILLO = {
  estres_trabajo: "Estrés / trabajo",
  aburrimiento: "Aburrimiento",
  social: "Social",
  hambre_real: "Hambre real",
  cansancio: "Cansancio",
  otro: "Otro",
};

function tarjeta(etiqueta, valor) {
  return el("div", { class: "bg-white rounded-2xl shadow-sm p-4" }, [
    el("p", { class: "text-xs text-neutral-400" }, etiqueta),
    el("p", { class: "text-lg font-bold" }, valor),
  ]);
}

function graficoBarraConLinea(canvas, labels, valores, objetivo) {
  return new Chart(canvas, {
    data: {
      labels,
      datasets: [
        { type: "bar", label: "kcal", data: valores, backgroundColor: "#a7f3d0" },
        { type: "line", label: "Objetivo", data: labels.map(() => objetivo), borderColor: "#059669", borderWidth: 2, pointRadius: 0 },
      ],
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } },
  });
}

function graficoBarraSimple(canvas, labels, valores) {
  return new Chart(canvas, {
    type: "bar",
    data: { labels, datasets: [{ data: valores, backgroundColor: "#6ee7b7" }] },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { y: { ticks: { precision: 0 } } },
    },
  });
}

function tarjetaSugerencia(contenedor, sugerencia, perfil, objetivos, hoy) {
  if (!sugerencia) {
    contenedor.replaceChildren(
      el("p", { class: "text-sm text-neutral-500" }, "Con tu ritmo actual no hay ningún ajuste que sugerir. Vas en el rango esperado.")
    );
    return;
  }

  contenedor.replaceChildren(
    el("div", { class: "space-y-3" }, [
      el("p", { class: "text-sm text-neutral-700" }, sugerencia.motivo),
      el("p", { class: "font-semibold" }, `Sugerencia: pasar de ${sugerencia.kcal_anterior} a ${sugerencia.kcal_nueva} kcal/día.`),
      el("div", { class: "flex gap-2" }, [
        el(
          "button",
          {
            type: "button",
            class: "flex-1 min-h-[44px] rounded-xl bg-emerald-600 text-white font-semibold",
            onClick: () => {
              const deltaDeficit = objetivos.kcal_objetivo - sugerencia.kcal_nueva;
              guardarPerfil({ deficit_kcal: perfil.deficit_kcal + deltaDeficit });
              agregarAjusteCalorias({
                fecha: hoy,
                kcal_anterior: sugerencia.kcal_anterior,
                kcal_nueva: sugerencia.kcal_nueva,
                motivo: sugerencia.motivo,
              });
              mostrarToast("Objetivo actualizado");
              location.hash = "#/analisis";
              location.reload();
            },
          },
          "Aplicar"
        ),
        el(
          "button",
          {
            type: "button",
            class: "flex-1 min-h-[44px] rounded-xl border border-neutral-300 font-semibold",
            onClick: () => {
              contenedor.replaceChildren(el("p", { class: "text-sm text-neutral-400" }, "Sugerencia ignorada por ahora."));
            },
          },
          "Ignorar"
        ),
      ]),
    ])
  );
}

export async function render(contenedor) {
  contenedor.replaceChildren(el("div", { class: "p-6 text-center text-neutral-400" }, "Cargando análisis..."));

  let chartDisponible = true;
  try {
    await cargarScript(CHART_JS_URL);
  } catch (error) {
    console.error(error);
    chartDisponible = false;
  }

  const hoy = hoyIso();
  const fechas7 = ultimosNDias(7, hoy);
  const perfil = obtenerPerfil();
  const objetivos = obtenerObjetivos();
  const registrosSemana = obtenerRegistrosComida().filter((r) => fechas7.includes(r.fecha));

  const kcalPorDia = fechas7.map((f) => registrosSemana.filter((r) => r.fecha === f).reduce((s, r) => s + r.kcal, 0));
  const objetivoPorDia = fechas7.map((f) => (hayEntrenoEnFecha(f) ? objetivos.kcal_dia_entreno : objetivos.kcal_objetivo));
  const kcalPromedio = Math.round(kcalPorDia.reduce((a, b) => a + b, 0) / 7);
  const objetivoPromedio = Math.round(objetivoPorDia.reduce((a, b) => a + b, 0) / 7);
  const proteinaPromedio = Math.round(
    fechas7.map((f) => registrosSemana.filter((r) => r.fecha === f).reduce((s, r) => s + r.proteina, 0)).reduce((a, b) => a + b, 0) / 7
  );
  const adherenciaPct = Math.round(adherencia(registrosSemana, fechas7));

  const registrosCuerpo = obtenerRegistrosCuerpo();
  const serieMovil = promedioMovil(registrosCuerpo, 7);
  const promedioHoyObj = serieMovil.find((p) => p.fecha === hoy) ?? serieMovil.at(-1) ?? null;
  const promedioHace7Obj = serieMovil.find((p) => p.fecha === restarDias(hoy, 7));
  const cambioSemana = promedioHoyObj && promedioHace7Obj ? promedioHoyObj.promedio - promedioHace7Obj.promedio : null;

  const antojosTodos = obtenerAntojos();
  const antojosSemana = antojosTodos.filter((a) => fechas7.includes(a.fecha));
  const pctResistidos = antojosSemana.length
    ? Math.round((antojosSemana.filter((a) => a.resultado === "resistido").length / antojosSemana.length) * 100)
    : null;

  const promedioHace14Obj = serieMovil.find((p) => p.fecha === restarDias(hoy, 14));
  const sugerencia =
    promedioHoyObj && promedioHace14Obj
      ? sugerenciaAjuste(promedioHace14Obj.promedio, promedioHoyObj.promedio, objetivos.kcal_objetivo)
      : null;

  const resumen = el("div", { class: "grid grid-cols-2 gap-3" }, [
    tarjeta("Kcal promedio vs objetivo", `${kcalPromedio} / ${objetivoPromedio}`),
    tarjeta("Adherencia", `${adherenciaPct}%`),
    tarjeta("Proteína promedio", `${proteinaPromedio} g`),
    tarjeta("Cambio de peso (7 días)", cambioSemana != null ? `${cambioSemana >= 0 ? "+" : ""}${cambioSemana.toFixed(1)} kg` : "—"),
    tarjeta("Antojos esta semana", String(antojosSemana.length)),
    tarjeta("% resistidos", pctResistidos != null ? `${pctResistidos}%` : "—"),
  ]);

  const contenedorSugerencia = el("div", {});
  tarjetaSugerencia(contenedorSugerencia, sugerencia, perfil, objetivos, hoy);

  const inputImportar = el("input", { type: "file", accept: "application/json", class: "hidden" });
  inputImportar.addEventListener("change", async () => {
    const archivo = inputImportar.files[0];
    if (!archivo) return;
    if (!confirm("Esto reemplaza todos tus datos actuales por los del archivo. ¿Continuar?")) {
      inputImportar.value = "";
      return;
    }
    try {
      importarEstadoJson(await archivo.text());
      mostrarToast("Datos importados");
      location.hash = "#/hoy";
      location.reload();
    } catch (error) {
      console.error(error);
      mostrarToast("El archivo no es un respaldo válido");
    }
  });

  const seccionRespaldo = el("section", { class: "bg-white rounded-2xl shadow-sm p-4 space-y-2" }, [
    el("h2", { class: "font-bold" }, "Respaldo"),
    el("p", { class: "text-xs text-neutral-400" }, "Tus datos solo viven en este dispositivo. Exporta cada tanto y guarda el archivo donde quieras (iCloud, Drive)."),
    el("div", { class: "flex gap-2" }, [
      el(
        "button",
        {
          type: "button",
          class: "flex-1 min-h-[44px] rounded-xl bg-emerald-600 text-white font-semibold",
          onClick: () => {
            const texto = exportarEstadoJson();
            const blob = new Blob([texto], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const enlace = el("a", { href: url, download: `balance_backup_${hoy}.json` });
            document.body.appendChild(enlace);
            enlace.click();
            enlace.remove();
            URL.revokeObjectURL(url);
            mostrarToast("Exportado");
          },
        },
        "Exportar JSON"
      ),
      el(
        "button",
        {
          type: "button",
          class: "flex-1 min-h-[44px] rounded-xl border border-neutral-300 font-semibold",
          onClick: () => inputImportar.click(),
        },
        "Importar JSON"
      ),
    ]),
    inputImportar,
  ]);

  const bloques = [
    el("h1", { class: "text-xl font-bold" }, "Análisis"),
    resumen,
    el("section", { class: "bg-white rounded-2xl shadow-sm p-4 space-y-3" }, [el("h2", { class: "font-bold" }, "Ajuste sugerido"), contenedorSugerencia]),
  ];

  let graficoKcal = null;
  let graficoHoras = null;
  let graficoGatillos = null;
  let porHora = null;
  let porGatillo = null;

  if (chartDisponible) {
    graficoKcal = el("div", { class: "bg-white rounded-2xl shadow-sm p-4" }, [
      el("h2", { class: "font-bold mb-2" }, "Kcal por día"),
      el("div", { class: "relative h-48" }, [el("canvas")]),
    ]);
    bloques.push(graficoKcal);

    if (antojosTodos.length) {
      porHora = Array(24).fill(0);
      antojosTodos.forEach((a) => {
        const hora = Number((a.hora || "0:0").split(":")[0]);
        if (!Number.isNaN(hora)) porHora[hora] += 1;
      });
      porGatillo = {};
      antojosTodos.forEach((a) => {
        porGatillo[a.gatillo] = (porGatillo[a.gatillo] || 0) + 1;
      });

      graficoHoras = el("div", { class: "bg-white rounded-2xl shadow-sm p-4" }, [
        el("h2", { class: "font-bold mb-2" }, "Mapa de gatillos — por hora del día"),
        el("div", { class: "relative h-40" }, [el("canvas")]),
      ]);
      graficoGatillos = el("div", { class: "bg-white rounded-2xl shadow-sm p-4" }, [
        el("h2", { class: "font-bold mb-2" }, "Mapa de gatillos — por tipo"),
        el("div", { class: "relative h-40" }, [el("canvas")]),
      ]);
      bloques.push(graficoHoras, graficoGatillos);
    }
  }

  bloques.push(seccionRespaldo);
  contenedor.replaceChildren(el("div", { class: "p-4 space-y-4 pb-28" }, bloques));

  // Los graficos se crean despues de adjuntar al DOM: Chart.js necesita que
  // el canvas ya tenga layout real para medir su tamano.
  if (graficoKcal) {
    graficoBarraConLinea(graficoKcal.querySelector("canvas"), fechas7.map((f) => f.slice(5)), kcalPorDia, objetivoPromedio);
  }
  if (graficoHoras) {
    graficoBarraSimple(graficoHoras.querySelector("canvas"), Array.from({ length: 24 }, (_, h) => `${h}h`), porHora);
    graficoBarraSimple(
      graficoGatillos.querySelector("canvas"),
      Object.keys(porGatillo).map((g) => ETIQUETA_GATILLO[g] || g),
      Object.values(porGatillo)
    );
  }
}
