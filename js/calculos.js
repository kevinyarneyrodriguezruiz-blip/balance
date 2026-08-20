// Formulas nutricionales. Ver docs/DECISIONES.md (Fase 1) para el porque de
// los redondeos: reproducen exactamente los objetivos de docs/PLAN_NUTRICIONAL.md,
// que la formula "cruda" de la especificacion no reproducia.

export function edad(fechaNacimientoIso, hoy = new Date()) {
  const nacimiento = new Date(fechaNacimientoIso + "T00:00:00");
  let años = hoy.getFullYear() - nacimiento.getFullYear();
  const aunNoCumple =
    hoy.getMonth() < nacimiento.getMonth() ||
    (hoy.getMonth() === nacimiento.getMonth() && hoy.getDate() < nacimiento.getDate());
  if (aunNoCumple) años -= 1;
  return años;
}

export function redondearA(valor, multiplo) {
  return Math.round(valor / multiplo) * multiplo;
}

export function calcularTmb(pesoKg, alturaCm, edadAnios, sexo) {
  const base = 10 * pesoKg + 6.25 * alturaCm - 5 * edadAnios + (sexo === "M" ? 5 : -161);
  return Math.round(base);
}

export function calcularGet(tmb, factorActividad) {
  return Math.round(tmb * factorActividad);
}

export function calcularKcalBase(get, deficitKcal, pisoKcal = 1700) {
  return Math.max(redondearA(get - deficitKcal, 50), pisoKcal);
}

export function calcularMacros(kcalObjetivo, pesoKg) {
  const proteina_g = redondearA(1.9 * pesoKg, 5);
  const grasa_g = redondearA(0.7 * pesoKg, 5);
  const carbos_g = Math.floor((kcalObjetivo - proteina_g * 4 - grasa_g * 9) / 4);
  return { proteina_g, grasa_g, carbos_g };
}

// Recalcula el bloque "objetivos" completo a partir del perfil.
// pesoActualKg: ultimo peso registrado, o peso_inicial_kg si aun no hay registros.
// registros: array de {fecha, peso_kg}, ordenado ascendente por fecha.
// Para cada registro promedia los peso_kg de los ultimos `ventanaDias`
// dias de calendario (no las ultimas N entradas), asi los huecos por dias
// sin registrar no distorsionan el promedio.
export function promedioMovil(registros, ventanaDias = 7) {
  return registros.map((r) => {
    const fechaActual = new Date(r.fecha);
    const enVentana = registros.filter((otro) => {
      const dias = (fechaActual - new Date(otro.fecha)) / 86400000;
      return dias >= 0 && dias < ventanaDias;
    });
    const promedio = enVentana.reduce((suma, x) => suma + x.peso_kg, 0) / enVentana.length;
    return { fecha: r.fecha, promedio };
  });
}

// Regresion lineal simple de peso_kg vs. dias, sobre los registros de los
// ultimos `diasVentana` dias de calendario. Devuelve kg/semana (negativo si
// esta bajando de peso).
export function tendenciaSemanal(registros, diasVentana = 14) {
  if (registros.length < 2) return 0;
  const ultimaFecha = new Date(registros.at(-1).fecha);
  const ventana = registros.filter((r) => (ultimaFecha - new Date(r.fecha)) / 86400000 < diasVentana);
  if (ventana.length < 2) return 0;

  const inicio = new Date(ventana[0].fecha);
  const xs = ventana.map((r) => (new Date(r.fecha) - inicio) / 86400000);
  const ys = ventana.map((r) => r.peso_kg);
  const n = xs.length;
  const sumaX = xs.reduce((a, b) => a + b, 0);
  const sumaY = ys.reduce((a, b) => a + b, 0);
  const sumaXY = xs.reduce((s, x, i) => s + x * ys[i], 0);
  const sumaXX = xs.reduce((s, x) => s + x * x, 0);
  const denominador = n * sumaXX - sumaX * sumaX;
  if (denominador === 0) return 0;

  const pendientePorDia = (n * sumaXY - sumaX * sumaY) / denominador;
  return pendientePorDia * 7;
}

// Proyecta cuando se alcanza pesoObjetivo si la tendencia actual se mantiene.
// Devuelve null si la tendencia es plana o va en la direccion contraria al
// objetivo (no hay una fecha futura razonable que proyectar).
export function proyeccion(promedioActual, pesoObjetivo, tendenciaSemanalKg, hoy = new Date()) {
  if (!tendenciaSemanalKg) return null;
  const semanasRestantes = (promedioActual - pesoObjetivo) / Math.abs(tendenciaSemanalKg);
  if (semanasRestantes <= 0) return null;
  const fecha = new Date(hoy);
  fecha.setDate(fecha.getDate() + Math.round(semanasRestantes * 7));
  return { semanasRestantes, fechaEstimada: fecha.toISOString().slice(0, 10) };
}

// Cuenta un dia como "adherente" si tiene registro de desayuno, almuerzo y
// cena (la merienda no cuenta: es el antojo presupuestado, no una comida
// principal que se pueda "fallar").
export function adherencia(registrosComida, fechas) {
  const momentosClave = ["desayuno", "almuerzo", "cena"];
  const diasCompletos = fechas.filter((fecha) =>
    momentosClave.every((momento) => registrosComida.some((r) => r.fecha === fecha && r.momento === momento))
  ).length;
  return (diasCompletos / fechas.length) * 100;
}

// Compara el promedio movil de hoy contra el de hace 14 dias y sugiere un
// ajuste de kcal_objetivo. Nunca se aplica sola: solo sugiere.
export function sugerenciaAjuste(promedioHace14, promedioHoy, kcalObjetivoActual, pisoKcal = 1700) {
  const deltaKg = promedioHace14 - promedioHoy; // positivo = bajaste de peso
  let kcalNueva = kcalObjetivoActual;
  let motivo = "";

  if (deltaKg < 0.5) {
    kcalNueva = Math.max(kcalObjetivoActual - 150, pisoKcal);
    motivo = "El promedio móvil bajó menos de 0.5 kg en las últimas 2 semanas.";
  } else if (deltaKg > 2.0) {
    kcalNueva = kcalObjetivoActual + 150;
    motivo = "El promedio móvil bajó más de 2 kg en las últimas 2 semanas: vas muy rápido.";
  } else {
    return null;
  }

  if (kcalNueva === kcalObjetivoActual) return null;
  return { kcal_anterior: kcalObjetivoActual, kcal_nueva: kcalNueva, motivo };
}

export function calcularMacrosReceta(receta, alimentos) {
  const porId = Object.fromEntries(alimentos.map((a) => [a.id, a]));
  return receta.ingredientes.reduce(
    (acc, ing) => {
      const alimento = porId[ing.alimento_id];
      if (!alimento) return acc;
      const factor = ing.gramos / 100;
      return {
        kcal: acc.kcal + alimento.kcal * factor,
        proteina: acc.proteina + alimento.proteina * factor,
        carbos: acc.carbos + alimento.carbos * factor,
        grasa: acc.grasa + alimento.grasa * factor,
      };
    },
    { kcal: 0, proteina: 0, carbos: 0, grasa: 0 }
  );
}

export function calcularObjetivos(perfil, pesoActualKg, hoy = new Date()) {
  const edadAnios = edad(perfil.fecha_nacimiento, hoy);
  const tmb = calcularTmb(pesoActualKg, perfil.altura_cm, edadAnios, perfil.sexo);
  const get = calcularGet(tmb, perfil.factor_actividad);
  const kcal_objetivo = calcularKcalBase(get, perfil.deficit_kcal);
  const kcal_dia_entreno = kcal_objetivo + perfil.bonus_dia_entreno_kcal;
  const macrosBase = calcularMacros(kcal_objetivo, pesoActualKg);
  const macrosEntreno = calcularMacros(kcal_dia_entreno, pesoActualKg);
  return {
    tmb,
    get,
    kcal_objetivo,
    kcal_dia_entreno,
    proteina_g: macrosBase.proteina_g,
    grasa_g: macrosBase.grasa_g,
    carbos_g: macrosBase.carbos_g,
    carbos_g_dia_entreno: macrosEntreno.carbos_g,
    fibra_g: 30,
    calculado_en: hoy.toISOString().slice(0, 10),
  };
}
