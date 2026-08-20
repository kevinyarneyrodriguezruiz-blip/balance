// Helpers de render compartidos entre vistas.

export function el(tag, attrs = {}, hijos = []) {
  const nodo = document.createElement(tag);
  for (const [clave, valor] of Object.entries(attrs)) {
    if (clave === "class") nodo.className = valor;
    else if (clave.startsWith("on") && typeof valor === "function") {
      nodo.addEventListener(clave.slice(2).toLowerCase(), valor);
    } else if (valor !== false && valor != null) {
      nodo.setAttribute(clave, valor);
    }
  }
  for (const hijo of [].concat(hijos)) {
    if (hijo == null) continue;
    nodo.appendChild(typeof hijo === "string" ? document.createTextNode(hijo) : hijo);
  }
  return nodo;
}

export function formatearKcal(valor) {
  return `${Math.round(valor).toLocaleString("es-CO")} kcal`;
}

export function formatearFechaLarga(fechaIso) {
  const fecha = new Date(fechaIso + "T00:00:00");
  return fecha.toLocaleDateString("es-CO", { day: "numeric", month: "long" });
}

const DIAS_SEMANA = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];

export function diaSemanaClave(fechaIso) {
  return DIAS_SEMANA[new Date(fechaIso + "T00:00:00").getDay()];
}

export function restarDias(fechaIso, dias) {
  const fecha = new Date(fechaIso + "T00:00:00");
  fecha.setDate(fecha.getDate() - dias);
  return fecha.toISOString().slice(0, 10);
}

// Array de `n` fechas ISO ascendentes que terminan en `hastaIso` (incluida).
export function ultimosNDias(n, hastaIso) {
  return Array.from({ length: n }, (_, i) => restarDias(hastaIso, n - 1 - i));
}

export { DIAS_SEMANA };

const scriptsCargados = new Map();

// Carga un <script> externo una sola vez (usado para Chart.js, que solo
// hace falta en Cuerpo y Analisis, no en el arranque de la app).
export function cargarScript(url) {
  if (scriptsCargados.has(url)) return scriptsCargados.get(url);
  const promesa = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = url;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`No se pudo cargar ${url}`));
    document.head.appendChild(script);
  });
  scriptsCargados.set(url, promesa);
  return promesa;
}

let temporizadorToast = null;
export function mostrarToast(mensaje) {
  let contenedor = document.getElementById("toast");
  if (!contenedor) {
    contenedor = el("div", {
      id: "toast",
      class:
        "fixed left-1/2 bottom-24 -translate-x-1/2 bg-neutral-900 text-white text-sm px-4 py-2 rounded-full shadow-lg opacity-0 transition-opacity duration-200 pointer-events-none z-50",
    });
    document.body.appendChild(contenedor);
  }
  contenedor.textContent = mensaje;
  contenedor.classList.remove("opacity-0");
  clearTimeout(temporizadorToast);
  temporizadorToast = setTimeout(() => contenedor.classList.add("opacity-0"), 2200);
}
