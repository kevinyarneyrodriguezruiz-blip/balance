import { obtenerAlimentos, obtenerRegistrosComida, agregarRegistroComida, agregarReceta, hoyIso } from "../db.js";
import { el, mostrarToast } from "../ui.js";

const MOMENTOS = [
  { valor: "desayuno", etiqueta: "Desayuno" },
  { valor: "almuerzo", etiqueta: "Almuerzo" },
  { valor: "merienda", etiqueta: "Merienda" },
  { valor: "cena", etiqueta: "Cena" },
  { valor: "extra", etiqueta: "Extra" },
];

const ACENTOS = { á: "a", é: "e", í: "i", ó: "o", ú: "u", ñ: "n" };

function normalizar(texto) {
  return texto
    .toLowerCase()
    .split("")
    .map((c) => ACENTOS[c] || c)
    .join("");
}

function coincidePorPrefijo(nombreAlimento, consulta) {
  const q = normalizar(consulta.trim());
  if (!q) return true;
  return normalizar(nombreAlimento)
    .split(/\s+/)
    .some((palabra) => palabra.startsWith(q));
}

function obtenerRecientes(alimentos, limite = 8) {
  const registros = [...obtenerRegistrosComida()].sort((a, b) => b.fecha.localeCompare(a.fecha));
  const idsVistos = [];
  for (const registro of registros) {
    for (const item of registro.items || []) {
      if (!idsVistos.includes(item.alimento_id)) idsVistos.push(item.alimento_id);
    }
    if (idsVistos.length >= limite) break;
  }
  const porId = Object.fromEntries(alimentos.map((a) => [a.id, a]));
  return idsVistos.map((id) => porId[id]).filter(Boolean).slice(0, limite);
}

function calcularMacros(alimento, gramos) {
  const factor = gramos / 100;
  return {
    kcal: alimento.kcal * factor,
    proteina: alimento.proteina * factor,
    carbos: alimento.carbos * factor,
    grasa: alimento.grasa * factor,
  };
}

export function render(contenedor, params = new URLSearchParams()) {
  const alimentos = obtenerAlimentos();
  const rutaVolver = `#/${params.get("volver") || "hoy"}`;
  let momento = params.get("momento") || "extra";
  let seleccionado = null;
  const carrito = [];

  const encabezado = el("header", { class: "sticky top-0 bg-white border-b border-neutral-200 p-3 flex items-center gap-3 z-10" }, [
    el(
      "a",
      { href: rutaVolver, class: "min-w-[44px] min-h-[44px] flex items-center justify-center text-2xl", "aria-label": "Cerrar" },
      "←"
    ),
    el("h1", { class: "text-lg font-bold" }, "Registrar"),
  ]);

  const inputBusqueda = el("input", {
    type: "search",
    placeholder: "Buscar alimento...",
    inputmode: "search",
    class: "w-full min-h-[44px] rounded-xl border border-neutral-300 px-3 text-base focus:outline-none focus:ring-2 focus:ring-emerald-500",
  });

  const listaResultados = el("div", { class: "space-y-1" });
  const panelDetalle = el("div", {});
  const listaCarrito = el("div", { class: "space-y-1" });
  const resumenCarrito = el("div", { class: "text-sm text-neutral-500" });

  function renderDetalle() {
    if (!seleccionado) {
      panelDetalle.replaceChildren();
      return;
    }
    const gramosIniciales = seleccionado.porcion_comun?.gramos ?? 100;
    const inputGramos = el("input", {
      type: "number",
      inputmode: "decimal",
      value: gramosIniciales,
      min: "0",
      step: "1",
      class: "w-24 min-h-[44px] rounded-xl border border-neutral-300 px-3 text-base text-center",
    });
    const previa = el("div", { class: "text-sm text-neutral-600" });

    function actualizarPrevia() {
      const gramos = Number(inputGramos.value) || 0;
      const m = calcularMacros(seleccionado, gramos);
      previa.textContent = `${Math.round(m.kcal)} kcal · P ${m.proteina.toFixed(1)} g · C ${m.carbos.toFixed(1)} g · G ${m.grasa.toFixed(1)} g`;
    }
    inputGramos.addEventListener("input", actualizarPrevia);
    actualizarPrevia();

    const chips = [];
    if (seleccionado.porcion_comun) {
      chips.push(
        el(
          "button",
          {
            type: "button",
            class: "px-3 py-1.5 rounded-full bg-neutral-100 text-sm text-neutral-700",
            onClick: () => {
              inputGramos.value = seleccionado.porcion_comun.gramos;
              actualizarPrevia();
            },
          },
          `${seleccionado.porcion_comun.etiqueta} (${seleccionado.porcion_comun.gramos} g)`
        )
      );
    }

    const botonAgregar = el(
      "button",
      {
        type: "button",
        class: "min-h-[44px] px-5 rounded-xl bg-emerald-600 text-white font-semibold active:bg-emerald-700",
        onClick: () => {
          const gramos = Number(inputGramos.value) || 0;
          if (gramos <= 0) return;
          const m = calcularMacros(seleccionado, gramos);
          carrito.push({ alimento_id: seleccionado.id, nombre: seleccionado.nombre, gramos, ...m });
          seleccionado = null;
          inputBusqueda.value = "";
          renderDetalle();
          renderListaAlimentos();
          renderCarrito();
        },
      },
      "Agregar"
    );

    panelDetalle.replaceChildren(
      el("div", { class: "bg-emerald-50 rounded-2xl p-3 space-y-3 mt-2" }, [
        el("p", { class: "font-semibold" }, seleccionado.nombre),
        el("div", { class: "flex items-center gap-2 flex-wrap" }, chips),
        el("div", { class: "flex items-center gap-3" }, [inputGramos, el("span", { class: "text-neutral-500" }, "g"), botonAgregar]),
        previa,
      ])
    );
  }

  function filaAlimento(alimento) {
    return el(
      "button",
      {
        type: "button",
        class: "w-full text-left min-h-[44px] px-3 py-2 rounded-xl hover:bg-neutral-50 flex justify-between items-center",
        onClick: () => {
          seleccionado = alimento;
          renderDetalle();
        },
      },
      [
        el("span", {}, alimento.nombre),
        el("span", { class: "text-xs text-neutral-400" }, `${alimento.kcal} kcal/100g`),
      ]
    );
  }

  function renderListaAlimentos() {
    const consulta = inputBusqueda.value;
    if (!consulta.trim()) {
      const favoritos = alimentos.filter((a) => a.favorito);
      const recientes = obtenerRecientes(alimentos);
      listaResultados.replaceChildren(
        favoritos.length
          ? el("section", {}, [el("h3", { class: "text-xs font-bold text-neutral-400 uppercase px-3 pt-2" }, "Favoritos"), ...favoritos.map(filaAlimento)])
          : el("div"),
        recientes.length
          ? el("section", {}, [el("h3", { class: "text-xs font-bold text-neutral-400 uppercase px-3 pt-2" }, "Recientes"), ...recientes.map(filaAlimento)])
          : el("div")
      );
      return;
    }
    const coincidencias = alimentos.filter((a) => coincidePorPrefijo(a.nombre, consulta));
    listaResultados.replaceChildren(
      coincidencias.length
        ? el("section", {}, coincidencias.map(filaAlimento))
        : el("p", { class: "text-sm text-neutral-400 px-3 py-4" }, "Sin resultados.")
    );
  }
  inputBusqueda.addEventListener("input", renderListaAlimentos);

  function totalesCarrito() {
    return carrito.reduce(
      (acc, it) => ({
        kcal: acc.kcal + it.kcal,
        proteina: acc.proteina + it.proteina,
        carbos: acc.carbos + it.carbos,
        grasa: acc.grasa + it.grasa,
      }),
      { kcal: 0, proteina: 0, carbos: 0, grasa: 0 }
    );
  }

  function renderCarrito() {
    listaCarrito.replaceChildren(
      ...carrito.map((it, idx) =>
        el("div", { class: "flex justify-between items-center py-2 border-b border-neutral-100" }, [
          el("div", {}, [
            el("p", { class: "font-medium" }, it.nombre),
            el("p", { class: "text-xs text-neutral-400" }, `${it.gramos} g · ${Math.round(it.kcal)} kcal`),
          ]),
          el(
            "button",
            {
              type: "button",
              class: "min-w-[44px] min-h-[44px] text-neutral-400",
              "aria-label": `Quitar ${it.nombre}`,
              onClick: () => {
                carrito.splice(idx, 1);
                renderCarrito();
              },
            },
            "✕"
          ),
        ])
      )
    );
    const t = totalesCarrito();
    resumenCarrito.textContent = carrito.length
      ? `Total: ${Math.round(t.kcal)} kcal · P ${t.proteina.toFixed(1)} g · C ${t.carbos.toFixed(1)} g · G ${t.grasa.toFixed(1)} g`
      : "Todavía no has agregado nada.";
  }

  const selectMomento = el(
    "select",
    { class: "min-h-[44px] rounded-xl border border-neutral-300 px-3 text-base" },
    MOMENTOS.map((m) => el("option", { value: m.valor, selected: m.valor === momento }, m.etiqueta))
  );
  selectMomento.addEventListener("change", () => (momento = selectMomento.value));

  const botonGuardarComoReceta = el(
    "button",
    {
      type: "button",
      class: "flex-1 min-h-[44px] rounded-xl border border-emerald-600 text-emerald-700 font-semibold",
      onClick: () => {
        if (!carrito.length) return;
        const nombre = prompt("¿Cómo se llama esta receta?");
        if (!nombre) return;
        agregarReceta({
          nombre,
          momento,
          porciones: 1,
          ingredientes: carrito.map((it) => ({ alimento_id: it.alimento_id, gramos: it.gramos })),
          pasos: [],
          tiempo_min: null,
        });
        mostrarToast("Receta guardada");
      },
    },
    "Guardar como receta"
  );

  const botonGuardarRegistro = el(
    "button",
    {
      type: "button",
      class: "flex-1 min-h-[44px] rounded-xl bg-emerald-600 text-white font-semibold active:bg-emerald-700",
      onClick: () => {
        if (!carrito.length) return;
        const t = totalesCarrito();
        agregarRegistroComida({
          fecha: hoyIso(),
          momento,
          origen: "manual",
          items: carrito.map((it) => ({ alimento_id: it.alimento_id, gramos: it.gramos })),
          kcal: Math.round(t.kcal),
          proteina: Math.round(t.proteina),
          carbos: Math.round(t.carbos),
          grasa: Math.round(t.grasa),
          nota: "",
          estado_animo: null,
        });
        mostrarToast("Registrado");
        location.hash = rutaVolver;
      },
    },
    "Guardar registro"
  );

  contenedor.replaceChildren(
    el("div", { class: "flex flex-col min-h-[100dvh]" }, [
      encabezado,
      el("div", { class: "p-3 space-y-2" }, [
        el("label", { class: "block text-sm text-neutral-600" }, [
          "Momento: ",
          selectMomento,
        ]),
        inputBusqueda,
        panelDetalle,
        listaResultados,
      ]),
      el("div", { class: "mt-auto border-t border-neutral-200 bg-white p-3 space-y-2" }, [
        el("h3", { class: "text-xs font-bold text-neutral-400 uppercase" }, "En este registro"),
        listaCarrito,
        resumenCarrito,
        el("div", { class: "flex gap-2 pt-1" }, [botonGuardarComoReceta, botonGuardarRegistro]),
      ]),
    ])
  );

  renderListaAlimentos();
  renderCarrito();
}
