import { obtenerEstado } from "./db.js";
import { el } from "./ui.js";

const PESTAÑAS = [
  { ruta: "hoy", etiqueta: "Hoy", icono: "🏠" },
  { ruta: "plan", etiqueta: "Plan", icono: "📋" },
  { ruta: "cuerpo", etiqueta: "Cuerpo", icono: "⚖️" },
  { ruta: "gym", etiqueta: "Gym", icono: "🏋️" },
  { ruta: "analisis", etiqueta: "Análisis", icono: "📊" },
];

const RUTA_POR_DEFECTO = "hoy";

function rutaActual() {
  const cruda = location.hash.replace(/^#\/?/, "");
  return cruda || RUTA_POR_DEFECTO;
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

async function renderVista(nombreRuta, contenedorPrincipal) {
  contenedorPrincipal.setAttribute("aria-busy", "true");
  try {
    const modulo = await import(`./vistas/${nombreRuta}.js`);
    modulo.render(contenedorPrincipal);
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
  const ruta = rutaActual();
  const contenedorPrincipal = document.getElementById("vista-principal");
  const nav = document.getElementById("nav-inferior");
  renderNav(nav, ruta);
  renderVista(ruta, contenedorPrincipal);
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

function iniciar() {
  obtenerEstado(); // asegura que el perfil semilla exista antes de renderizar
  window.addEventListener("hashchange", enrutar);
  enrutar();
  registrarServiceWorker();
}

iniciar();
