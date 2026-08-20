import { obtenerPerfil, guardarPerfil, obtenerObjetivos } from "../db.js";
import { el, formatearKcal, mostrarToast } from "../ui.js";

function tarjetaObjetivos(objetivos) {
  const fila = (etiqueta, valor) =>
    el("div", { class: "flex justify-between py-1.5 border-b border-neutral-100 last:border-0" }, [
      el("span", { class: "text-neutral-500" }, etiqueta),
      el("span", { class: "font-semibold text-neutral-900" }, valor),
    ]);

  return el("section", { class: "bg-white rounded-2xl shadow-sm p-4 space-y-1" }, [
    el("h2", { class: "text-base font-bold text-emerald-800 mb-2" }, "Tus objetivos calculados"),
    fila("TMB", formatearKcal(objetivos.tmb)),
    fila("Gasto total (GET)", formatearKcal(objetivos.get)),
    fila("Objetivo — dia sin entreno", formatearKcal(objetivos.kcal_objetivo)),
    fila("Objetivo — dia con entreno", formatearKcal(objetivos.kcal_dia_entreno)),
    fila("Proteina", `${objetivos.proteina_g} g`),
    fila("Grasa", `${objetivos.grasa_g} g`),
    fila("Carbohidratos (base / entreno)", `${objetivos.carbos_g} g / ${objetivos.carbos_g_dia_entreno} g`),
    fila("Fibra minima", `${objetivos.fibra_g} g`),
  ]);
}

function campo(etiqueta, input) {
  return el("label", { class: "block" }, [
    el("span", { class: "block text-sm text-neutral-600 mb-1" }, etiqueta),
    input,
  ]);
}

function input(nombre, tipo, valor, extra = {}) {
  return el("input", {
    name: nombre,
    type: tipo,
    value: valor,
    class:
      "w-full min-h-[44px] rounded-xl border border-neutral-300 px-3 text-base focus:outline-none focus:ring-2 focus:ring-emerald-500",
    ...extra,
  });
}

export function render(contenedor) {
  const perfil = obtenerPerfil();

  const inputNombre = input("nombre", "text", perfil.nombre);
  const selectSexo = el(
    "select",
    {
      name: "sexo",
      class: "w-full min-h-[44px] rounded-xl border border-neutral-300 px-3 text-base",
    },
    [
      el("option", { value: "M", selected: perfil.sexo === "M" }, "Masculino"),
      el("option", { value: "F", selected: perfil.sexo === "F" }, "Femenino"),
    ]
  );
  const inputNacimiento = input("fecha_nacimiento", "date", perfil.fecha_nacimiento);
  const inputAltura = input("altura_cm", "number", perfil.altura_cm, { step: "1", inputmode: "numeric" });
  const inputPesoObjetivo = input("peso_objetivo_kg", "number", perfil.peso_objetivo_kg, {
    step: "0.1",
    inputmode: "decimal",
  });
  const inputFactor = input("factor_actividad", "number", perfil.factor_actividad, {
    step: "0.05",
    inputmode: "decimal",
  });
  const inputBonus = input("bonus_dia_entreno_kcal", "number", perfil.bonus_dia_entreno_kcal, {
    step: "10",
    inputmode: "numeric",
  });
  const inputDeficit = input("deficit_kcal", "number", perfil.deficit_kcal, {
    step: "10",
    inputmode: "numeric",
  });
  const inputAntojos = input("presupuesto_antojos_kcal", "number", perfil.presupuesto_antojos_kcal, {
    step: "10",
    inputmode: "numeric",
  });

  const contenedorObjetivos = el("div", {}, [tarjetaObjetivos(obtenerObjetivos())]);

  const formulario = el(
    "form",
    { class: "bg-white rounded-2xl shadow-sm p-4 space-y-4" },
    [
      el("h2", { class: "text-base font-bold text-neutral-900" }, "Perfil"),
      campo("Nombre", inputNombre),
      campo("Sexo", selectSexo),
      campo("Fecha de nacimiento", inputNacimiento),
      campo("Altura (cm)", inputAltura),
      campo("Peso objetivo (kg)", inputPesoObjetivo),
      campo("Factor de actividad", inputFactor),
      campo("Bonus dia de entreno (kcal)", inputBonus),
      campo("Deficit calorico (kcal)", inputDeficit),
      campo("Presupuesto de antojos (kcal/dia)", inputAntojos),
      el(
        "button",
        {
          type: "submit",
          class:
            "w-full min-h-[44px] rounded-xl bg-emerald-600 text-white font-semibold active:bg-emerald-700",
        },
        "Guardar perfil"
      ),
    ]
  );

  formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();
    const datos = new FormData(formulario);
    const objetivosActualizados = guardarPerfil({
      nombre: datos.get("nombre"),
      sexo: datos.get("sexo"),
      fecha_nacimiento: datos.get("fecha_nacimiento"),
      altura_cm: Number(datos.get("altura_cm")),
      peso_objetivo_kg: Number(datos.get("peso_objetivo_kg")),
      factor_actividad: Number(datos.get("factor_actividad")),
      bonus_dia_entreno_kcal: Number(datos.get("bonus_dia_entreno_kcal")),
      deficit_kcal: Number(datos.get("deficit_kcal")),
      presupuesto_antojos_kcal: Number(datos.get("presupuesto_antojos_kcal")),
    });
    contenedorObjetivos.replaceChildren(tarjetaObjetivos(objetivosActualizados));
    mostrarToast("Perfil guardado");
  });

  contenedor.replaceChildren(
    el("div", { class: "p-4 space-y-4 pb-28" }, [contenedorObjetivos, formulario])
  );
}
