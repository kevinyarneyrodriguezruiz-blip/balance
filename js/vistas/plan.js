import { obtenerPlanSemanal, obtenerRecetas, obtenerAlimentos, guardarPlanSemanal } from "../db.js";
import { calcularMacrosReceta } from "../calculos.js";
import { el, mostrarToast } from "../ui.js";

const DIAS = [
  { clave: "lunes", etiqueta: "Lunes" },
  { clave: "martes", etiqueta: "Martes" },
  { clave: "miercoles", etiqueta: "Miércoles" },
  { clave: "jueves", etiqueta: "Jueves" },
  { clave: "viernes", etiqueta: "Viernes" },
  { clave: "sabado", etiqueta: "Sábado" },
  { clave: "domingo", etiqueta: "Domingo" },
];

const MOMENTOS = [
  { valor: "desayuno", etiqueta: "Desayuno" },
  { valor: "almuerzo", etiqueta: "Almuerzo" },
  { valor: "merienda", etiqueta: "Merienda" },
  { valor: "cena", etiqueta: "Cena" },
];

const CATEGORIAS = {
  proteina: "Proteínas",
  verdura: "Verduras",
  almidon: "Almidones",
  fruta: "Frutas",
  lacteo: "Lácteos",
  grasa: "Abarrotes y grasas",
  bebida: "Bebidas",
};

export function render(contenedor) {
  const plan = obtenerPlanSemanal();
  const recetas = obtenerRecetas();
  const alimentos = obtenerAlimentos();
  const porId = Object.fromEntries(alimentos.map((a) => [a.id, a]));
  const recetaPorId = Object.fromEntries(recetas.map((r) => [r.id, r]));

  let recetaExpandida = null; // id de receta con detalle abierto
  let recetaEnCambio = null; // {dia, momento} con selector de cambio abierto
  const diasSeleccionados = new Set(DIAS.map((d) => d.clave));

  const contenedorPlan = el("div", { class: "space-y-3" });
  const contenedorMercado = el("div", { class: "space-y-2" });

  function detalleReceta(receta) {
    const macros = calcularMacrosReceta(receta, alimentos);
    return el("div", { class: "bg-neutral-50 rounded-xl p-3 mt-2 space-y-2 text-sm" }, [
      el(
        "p",
        { class: "text-neutral-600" },
        `${Math.round(macros.kcal)} kcal · P ${Math.round(macros.proteina)} g · C ${Math.round(macros.carbos)} g · G ${Math.round(macros.grasa)} g`
      ),
      el(
        "ul",
        { class: "list-disc list-inside text-neutral-600" },
        receta.ingredientes.map((ing) => {
          const alimento = porId[ing.alimento_id];
          return el("li", {}, `${alimento ? alimento.nombre : ing.alimento_id} — ${ing.gramos} g`);
        })
      ),
      receta.pasos?.length
        ? el(
            "ol",
            { class: "list-decimal list-inside text-neutral-500 space-y-0.5" },
            receta.pasos.map((paso) => el("li", {}, paso))
          )
        : null,
    ]);
  }

  function selectorCambio(dia, momento) {
    const opciones = recetas.filter((r) => r.momento === momento);
    return el(
      "div",
      { class: "bg-white border border-emerald-200 rounded-xl p-2 mt-2 space-y-1" },
      opciones.map((r) =>
        el(
          "button",
          {
            type: "button",
            class: "w-full text-left min-h-[44px] px-2 rounded-lg hover:bg-emerald-50",
            onClick: () => {
              const nuevoPlan = { ...plan, [dia]: { ...plan[dia], [momento]: r.id } };
              guardarPlanSemanal(nuevoPlan);
              mostrarToast(`${momento} de ${dia} actualizado`);
              recetaEnCambio = null;
              renderPlan();
            },
          },
          r.nombre
        )
      )
    );
  }

  function filaMomento(dia, momento, etiqueta) {
    const recetaId = plan[dia]?.[momento];
    const receta = recetaId ? recetaPorId[recetaId] : null;
    const abierta = recetaExpandida === `${dia}-${momento}`;
    const cambiando = recetaEnCambio && recetaEnCambio.dia === dia && recetaEnCambio.momento === momento;

    const fila = el("div", { class: "border-b border-neutral-100 last:border-0 py-2" }, [
      el("div", { class: "flex items-center justify-between gap-2" }, [
        el(
          "button",
          {
            type: "button",
            class: "flex-1 text-left min-h-[44px]",
            onClick: () => {
              recetaExpandida = abierta ? null : `${dia}-${momento}`;
              renderPlan();
            },
          },
          [
            el("span", { class: "text-xs text-neutral-400 block" }, etiqueta),
            el("span", { class: "font-medium" }, receta ? receta.nombre : "Sin asignar"),
          ]
        ),
        el(
          "button",
          {
            type: "button",
            class: "min-h-[44px] px-3 text-sm text-emerald-700 font-medium",
            onClick: () => {
              recetaEnCambio = cambiando ? null : { dia, momento };
              renderPlan();
            },
          },
          "Cambiar"
        ),
      ]),
      abierta && receta ? detalleReceta(receta) : null,
      cambiando ? selectorCambio(dia, momento) : null,
    ]);
    return fila;
  }

  function renderPlan() {
    contenedorPlan.replaceChildren(
      ...DIAS.map((dia) =>
        el("section", { class: "bg-white rounded-2xl shadow-sm p-4" }, [
          el("h2", { class: "font-bold mb-1" }, dia.etiqueta),
          ...MOMENTOS.map((m) => filaMomento(dia.clave, m.valor, m.etiqueta)),
        ])
      )
    );
  }

  function generarListaMercado() {
    const consolidado = {}; // alimento_id -> gramos
    for (const dia of DIAS) {
      if (!diasSeleccionados.has(dia.clave)) continue;
      const comidasDelDia = plan[dia.clave] || {};
      for (const momento of MOMENTOS) {
        const receta = recetaPorId[comidasDelDia[momento.valor]];
        if (!receta) continue;
        for (const ing of receta.ingredientes) {
          consolidado[ing.alimento_id] = (consolidado[ing.alimento_id] || 0) + ing.gramos;
        }
      }
    }

    const porCategoria = {};
    for (const [alimentoId, gramos] of Object.entries(consolidado)) {
      const alimento = porId[alimentoId];
      if (!alimento) continue;
      const grupo = CATEGORIAS[alimento.categoria] || "Otros";
      (porCategoria[grupo] ??= []).push({ nombre: alimento.nombre, gramos });
    }

    return porCategoria;
  }

  function textoListaMercado(porCategoria) {
    const lineas = [];
    for (const [grupo, items] of Object.entries(porCategoria)) {
      lineas.push(grupo + ":");
      for (const it of items.sort((a, b) => a.nombre.localeCompare(b.nombre))) {
        lineas.push(`- ${it.nombre}: ${Math.round(it.gramos)} g`);
      }
    }
    return lineas.join("\n");
  }

  function renderMercado() {
    const chips = el(
      "div",
      { class: "flex flex-wrap gap-2" },
      DIAS.map((dia) =>
        el(
          "button",
          {
            type: "button",
            class: `px-3 py-1.5 rounded-full text-sm min-h-[36px] ${
              diasSeleccionados.has(dia.clave) ? "bg-emerald-600 text-white" : "bg-neutral-100 text-neutral-500"
            }`,
            onClick: () => {
              if (diasSeleccionados.has(dia.clave)) diasSeleccionados.delete(dia.clave);
              else diasSeleccionados.add(dia.clave);
              renderMercado();
            },
          },
          dia.etiqueta.slice(0, 3)
        )
      )
    );

    const porCategoria = generarListaMercado();
    const listaVisible = el(
      "div",
      { class: "space-y-3" },
      Object.entries(porCategoria).map(([grupo, items]) =>
        el("div", {}, [
          el("h3", { class: "text-xs font-bold text-neutral-400 uppercase" }, grupo),
          el(
            "ul",
            { class: "text-sm text-neutral-700" },
            items
              .sort((a, b) => a.nombre.localeCompare(b.nombre))
              .map((it) => el("li", { class: "flex justify-between py-0.5" }, [it.nombre, `${Math.round(it.gramos)} g`]))
          ),
        ])
      )
    );

    const botonCopiar = el(
      "button",
      {
        type: "button",
        class: "w-full min-h-[44px] rounded-xl bg-emerald-600 text-white font-semibold",
        onClick: async () => {
          const texto = textoListaMercado(generarListaMercado());
          try {
            await navigator.clipboard.writeText(texto);
            mostrarToast("Lista copiada");
          } catch {
            mostrarToast("No se pudo copiar");
          }
        },
      },
      "Copiar como texto"
    );

    contenedorMercado.replaceChildren(chips, listaVisible, botonCopiar);
  }

  renderPlan();
  renderMercado();

  contenedor.replaceChildren(
    el("div", { class: "p-4 space-y-6 pb-28" }, [
      el("h1", { class: "text-xl font-bold" }, "Plan semanal"),
      contenedorPlan,
      el("section", { class: "bg-white rounded-2xl shadow-sm p-4 space-y-3" }, [
        el("h2", { class: "font-bold" }, "Lista de mercado"),
        contenedorMercado,
      ]),
    ])
  );
}
