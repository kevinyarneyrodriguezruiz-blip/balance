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
