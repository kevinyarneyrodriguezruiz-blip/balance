// Unico punto de acceso a localStorage. Ninguna vista debe leer o escribir
// localStorage directamente: todo pasa por las funciones de este modulo.
import { calcularObjetivos } from "./calculos.js";

const CLAVE = "balance_v1";
const VERSION_ESQUEMA = 1;

let cache = null;

export function hoyIso() {
  return new Date().toISOString().slice(0, 10);
}

function generarId() {
  return crypto.randomUUID();
}

function estadoInicial() {
  const perfil = {
    nombre: "Kevin",
    sexo: "M",
    fecha_nacimiento: "2003-01-01",
    altura_cm: 178,
    peso_inicial_kg: 86.0,
    peso_objetivo_kg: 82.0,
    factor_actividad: 1.3,
    bonus_dia_entreno_kcal: 200,
    deficit_kcal: 450,
    presupuesto_antojos_kcal: 150,
    fecha_inicio: hoyIso(),
  };
  const objetivos = calcularObjetivos(perfil, perfil.peso_inicial_kg);
  return {
    esquema_version: VERSION_ESQUEMA,
    perfil,
    objetivos,
    alimentos: [],
    recetas: [],
    plan_semanal: {},
    registros_comida: [],
    registros_cuerpo: [
      { fecha: perfil.fecha_inicio, peso_kg: perfil.peso_inicial_kg, cintura_cm: null, nota: "" },
    ],
    rutinas: [],
    programa_activo: "casa",
    registros_entreno: [],
    antojos: [],
    ajustes_calorias: [],
  };
}

function migrar(estado) {
  if (!estado.esquema_version) estado.esquema_version = VERSION_ESQUEMA;
  return estado;
}

function cargar() {
  if (cache) return cache;
  const crudo = localStorage.getItem(CLAVE);
  if (!crudo) {
    cache = estadoInicial();
    persistir();
    return cache;
  }
  cache = migrar(JSON.parse(crudo));
  return cache;
}

function persistir() {
  localStorage.setItem(CLAVE, JSON.stringify(cache));
}

export function obtenerEstado() {
  return cargar();
}

// --- Perfil y objetivos ---

export function obtenerPerfil() {
  return cargar().perfil;
}

export function guardarPerfil(perfilParcial) {
  const estado = cargar();
  estado.perfil = { ...estado.perfil, ...perfilParcial };
  persistir();
  return recalcularObjetivos();
}

export function obtenerObjetivos() {
  return cargar().objetivos;
}

export function pesoActual() {
  const estado = cargar();
  const registros = estado.registros_cuerpo;
  if (!registros.length) return estado.perfil.peso_inicial_kg;
  return [...registros].sort((a, b) => a.fecha.localeCompare(b.fecha)).at(-1).peso_kg;
}

export function recalcularObjetivos() {
  const estado = cargar();
  estado.objetivos = calcularObjetivos(estado.perfil, pesoActual());
  persistir();
  return estado.objetivos;
}

// --- Alimentos ---

export function obtenerAlimentos() {
  return cargar().alimentos;
}

export function sembrarAlimentosSiVacio(lista) {
  const estado = cargar();
  if (estado.alimentos.length === 0) {
    estado.alimentos = lista;
    persistir();
  }
  return estado.alimentos;
}

export function agregarAlimento(alimento) {
  const estado = cargar();
  estado.alimentos.push(alimento);
  persistir();
  return alimento;
}

// --- Recetas y plan semanal ---

export function obtenerRecetas() {
  return cargar().recetas;
}

export function sembrarRecetasSiVacio(lista) {
  const estado = cargar();
  if (estado.recetas.length === 0) {
    estado.recetas = lista;
    persistir();
  }
  return estado.recetas;
}

export function obtenerPlanSemanal() {
  return cargar().plan_semanal;
}

export function sembrarPlanSemanalSiVacio(plan) {
  const estado = cargar();
  if (Object.keys(estado.plan_semanal).length === 0) {
    estado.plan_semanal = plan;
    persistir();
  }
  return estado.plan_semanal;
}

export function agregarReceta(receta) {
  const estado = cargar();
  const conId = { id: receta.id || generarId(), ...receta };
  estado.recetas.push(conId);
  persistir();
  return conId;
}

export function guardarPlanSemanal(plan) {
  const estado = cargar();
  estado.plan_semanal = plan;
  persistir();
  return estado.plan_semanal;
}

// --- Registros de comida ---

export function obtenerRegistrosComida(fecha = null) {
  const registros = cargar().registros_comida;
  return fecha ? registros.filter((r) => r.fecha === fecha) : registros;
}

export function agregarRegistroComida(registro) {
  const estado = cargar();
  const conId = { id: generarId(), ...registro };
  estado.registros_comida.push(conId);
  persistir();
  return conId;
}

export function eliminarRegistroComida(id) {
  const estado = cargar();
  estado.registros_comida = estado.registros_comida.filter((r) => r.id !== id);
  persistir();
}

// --- Registros de cuerpo (peso / cintura) ---

export function obtenerRegistrosCuerpo() {
  return [...cargar().registros_cuerpo].sort((a, b) => a.fecha.localeCompare(b.fecha));
}

export function agregarRegistroCuerpo(registro) {
  const estado = cargar();
  const idx = estado.registros_cuerpo.findIndex((r) => r.fecha === registro.fecha);
  if (idx >= 0) estado.registros_cuerpo[idx] = { ...estado.registros_cuerpo[idx], ...registro };
  else estado.registros_cuerpo.push(registro);
  persistir();
  recalcularObjetivos();
  return registro;
}

// --- Rutinas y registros de entreno ---

export function obtenerRutinas() {
  return cargar().rutinas;
}

export function sembrarRutinasSiVacio(lista) {
  const estado = cargar();
  if (estado.rutinas.length === 0) {
    estado.rutinas = lista;
    persistir();
  }
  return estado.rutinas;
}

export function obtenerProgramaActivo() {
  return cargar().programa_activo;
}

export function establecerProgramaActivo(programa) {
  const estado = cargar();
  estado.programa_activo = programa;
  persistir();
  return programa;
}

export function obtenerRegistrosEntreno() {
  return cargar().registros_entreno;
}

export function hayEntrenoEnFecha(fecha) {
  return cargar().registros_entreno.some((r) => r.fecha === fecha);
}

export function agregarRegistroEntreno(registro) {
  const estado = cargar();
  estado.registros_entreno.push(registro);
  persistir();
  return registro;
}

// --- Antojos ---

export function obtenerAntojos() {
  return cargar().antojos;
}

export function agregarAntojo(antojo) {
  const estado = cargar();
  const conId = { id: generarId(), ...antojo };
  estado.antojos.push(conId);
  persistir();
  return conId;
}

// --- Ajustes de calorias ---

export function obtenerAjustesCalorias() {
  return cargar().ajustes_calorias;
}

export function agregarAjusteCalorias(ajuste) {
  const estado = cargar();
  estado.ajustes_calorias.push(ajuste);
  persistir();
  return ajuste;
}

// --- Exportar / importar (respaldo manual, Fase 6) ---

export function exportarEstadoJson() {
  return JSON.stringify(cargar(), null, 2);
}

export function importarEstadoJson(texto) {
  const nuevo = migrar(JSON.parse(texto));
  cache = nuevo;
  persistir();
  return cache;
}
