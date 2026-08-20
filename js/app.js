import {
  obtenerEstado,
  sembrarAlimentosSiVacio,
  sembrarRecetasSiVacio,
  sembrarPlanSemanalSiVacio,
  sembrarRutinasSiVacio,
} from "./db.js";
import { el } from "./ui.js";

const PESTAÑAS = [
  { ruta: "hoy", etiqueta: "Hoy", icono: "🏠" },
  { ruta: "plan", etiqueta: "Plan", icono: "📋" },
  { ruta: "cuerpo", etiqueta: "Cuerpo", icono: "⚖️" },
  { ruta: "gym", etiqueta: "Gym", icono: "🏋️" },
  { ruta: "analisis", etiqueta: "Análisis", icono: "📊" },
];

// Rutas que ocupan toda la pantalla como una hoja modal: se oculta el nav y el SOS.
const PANTALLAS_COMPLETAS = ["registrar", "sos"];

const RUTA_POR_DEFECTO = "hoy";

function analizarHash() {
  const cruda = location.hash.replace(/^#\/?/, "");
  const [ruta, cadenaQuery] = cruda.split("?");
  return { ruta: ruta || RUTA_POR_DEFECTO, params: new URLSearchParams(cadenaQuery || "") };
}

function renderNav(contenedor, activa) {
  const botones = PESTAÑAS.map((pestaña) =>
    el(
      "a",
      {
        href: `#/${pestaña.ruta}`,
        class: `flex-1 flex flex-col items-center justify-center gap-0.5 min-h-[56px] text-xs ${
          activa === pestaña.ruta ? "text-emerald-700 font-semibold" : "text-neutral-400"
        }`,
      },
      [el("span", { class: "text-lg leading-none", "aria-hidden": "true" }, pestaña.icono), pestaña.etiqueta]
    )
  );
  contenedor.replaceChildren(...botones);
}

async function renderVista(nombreRuta, params, contenedorPrincipal) {
  contenedorPrincipal.setAttribute("aria-busy", "true");
  try {
    const modulo = await import(`./vistas/${nombreRuta}.js`);
    modulo.render(contenedorPrincipal, params);
  } catch (error) {
    console.error(`No se pudo cargar la vista "${nombreRuta}"`, error);
    contenedorPrincipal.replaceChildren(
      el("div", { class: "p-6 text-center text-neutral-400" }, "Esta sección todavía no está lista.")
    );
  } finally {
    contenedorPrincipal.removeAttribute("aria-busy");
  }
}

function enrutar() {
  const { ruta, params } = analizarHash();
  const contenedorPrincipal = document.getElementById("vista-principal");
  const nav = document.getElementById("nav-inferior");
  const botonSos = document.getElementById("boton-sos");
  const esPantallaCompleta = PANTALLAS_COMPLETAS.includes(ruta);

  nav.classList.toggle("hidden", esPantallaCompleta);
  botonSos.classList.toggle("hidden", esPantallaCompleta);
  contenedorPrincipal.classList.toggle("pb-[calc(56px+env(safe-area-inset-bottom))]", !esPantallaCompleta);

  renderNav(nav, ruta);
  renderVista(ruta, params, contenedorPrincipal);
}

function registrarServiceWorker() {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch((error) => {
        console.error("No se pudo registrar el service worker", error);
      });
    });
  }
}

async function sembrarJson(ruta, alSembrar) {
  try {
    const respuesta = await fetch(ruta);
    if (respuesta.ok) alSembrar(await respuesta.json());
  } catch (error) {
    console.error(`No se pudo cargar ${ruta}`, error);
  }
}

async function sembrarDatosBase() {
  await sembrarJson("./data/alimentos.json", sembrarAlimentosSiVacio);
  await sembrarJson("./data/recetas.json", sembrarRecetasSiVacio);
  await sembrarJson("./data/plan_semanal.json", sembrarPlanSemanalSiVacio);
  await sembrarJson("./data/rutinas.json", sembrarRutinasSiVacio);
}

async function iniciar() {
  obtenerEstado(); // asegura que el perfil semilla exista antes de renderizar
  await sembrarDatosBase();
  window.addEventListener("hashchange", enrutar);
  enrutar();
  registrarServiceWorker();
}

iniciar();
