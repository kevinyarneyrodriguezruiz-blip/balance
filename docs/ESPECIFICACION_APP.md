# Especificación técnica — App "Balance"

**Para:** construcción asistida con Claude Code
**Destino:** repositorio GitHub → GitHub Pages → PWA instalada en pantalla de inicio de iPhone

---

## 1. Objetivo del producto

Aplicación web personal, offline-first, sin backend ni login, que centralice:
control calórico diario, plan de comidas colombiano con gramajes, registro de peso y cintura con proyección, registro de entrenamiento, gestión de antojos, y análisis semanal con ajuste automático de calorías.

**Usuario único.** No es multi-tenant. No hay servidor. Toda la información vive en el dispositivo.

---

## 2. Decisiones de arquitectura

### 2.1 Stack

| Capa | Elección | Justificación |
|------|----------|---------------|
| UI | HTML + Tailwind CSS (CDN) + JavaScript vanilla (módulos ES6) | Cero build, cero dependencias, funciona directo en GitHub Pages. Aprovecha tu base de HTML/CSS. |
| Estado | `localStorage` con capa de abstracción en `js/db.js` | Simple, síncrono, suficiente para <5 MB. La abstracción permite migrar a IndexedDB después sin tocar el resto. |
| Gráficos | Chart.js (CDN) | Ligero, suficiente para línea de peso y barras de adherencia. |
| Offline | Service Worker + `manifest.json` | Requisito para instalar en iPhone y funcionar sin señal. |
| Hosting | GitHub Pages | Gratis, HTTPS incluido (obligatorio para PWA). |

**Por qué no Python/FastAPI aquí:** requeriría un servidor corriendo 24/7, costo mensual y latencia. Esta app no necesita backend. Guarda ese stack para Mantente.

### 2.2 Privacidad — punto crítico

GitHub Pages gratuito exige **repositorio público**. Por lo tanto:

> **El repositorio contiene únicamente código y la base de alimentos. NUNCA datos personales.**
> Peso, comidas, antojos y medidas viven exclusivamente en el `localStorage` del iPhone.

- `.gitignore` debe incluir `data/usuario*.json`, `backups/`, `*.local.json`
- El respaldo se hace por **exportación manual a JSON** que tú descargas y guardas donde quieras (iCloud, Drive).
- **No implementar** commit automático al repo con un token de GitHub: un PAT en código cliente de un repo público es una filtración de credenciales.
- *Alternativa si quieres repo privado:* desplegar con Cloudflare Pages o Netlify (ambos gratis desde repos privados).

### 2.3 Instalación en iPhone
Safari → abrir la URL → botón Compartir → "Añadir a pantalla de inicio".
Requiere: `manifest.json` válido, iconos 192px y 512px, `apple-touch-icon`, y `<meta name="apple-mobile-web-app-capable" content="yes">`.

---

## 3. Estructura del repositorio

```
balance/
├── index.html                 # Shell único (SPA por hash routing)
├── manifest.json
├── sw.js                      # Service worker (cache-first para assets)
├── .gitignore
├── README.md
├── assets/
│   └── icons/                 # 192, 512, apple-touch-icon
├── css/
│   └── custom.css             # Solo lo que Tailwind no cubre
├── js/
│   ├── app.js                 # Bootstrap + router por hash
│   ├── db.js                  # CRUD sobre localStorage + versionado de esquema
│   ├── calculos.js            # TMB, GET, macros, promedio móvil, proyección
│   ├── ui.js                  # Helpers de render y componentes
│   └── vistas/
│       ├── hoy.js
│       ├── registrar.js
│       ├── plan.js
│       ├── cuerpo.js
│       ├── gym.js
│       ├── sos.js
│       └── analisis.js
├── data/
│   ├── alimentos.json         # Base de alimentos colombianos (semilla)
│   ├── recetas.json           # 3 desayunos, 4 almuerzos, 5 meriendas, 4 cenas
│   ├── plan_semanal.json      # Rotación por defecto
│   └── rutinas.json           # Torso/Pierna A y B
└── docs/
    ├── PLAN_NUTRICIONAL.md
    └── DECISIONES.md          # Bitácora de decisiones técnicas
```

---

## 4. Modelo de datos

Todo bajo la clave raíz `balance_v1` en `localStorage`.

```jsonc
{
  "esquema_version": 1,

  "perfil": {
    "nombre": "Kevin",
    "sexo": "M",
    "fecha_nacimiento": "2003-01-01",   // 23 años
    "altura_cm": 178,
    "peso_inicial_kg": 86.0,
    "peso_objetivo_kg": 82.0,
    "factor_actividad": 1.30,           // base sin gym; 8-10.000 pasos
    "bonus_dia_entreno_kcal": 200,      // se suma solo si hay entreno registrado
    "deficit_kcal": 450,
    "presupuesto_antojos_kcal": 150,
    "fecha_inicio": "2026-08-19"
  },

  "objetivos": {                     // Recalculado por calculos.js
    "tmb": 1863,
    "get": 2422,
    "kcal_objetivo": 1950,           // día base
    "kcal_dia_entreno": 2150,
    "proteina_g": 165,
    "grasa_g": 60,
    "carbos_g": 187,                 // 237 en día de entreno
    "fibra_g": 30,
    "calculado_en": "2026-08-19"
  },

  "alimentos": [
    {
      "id": "arroz_blanco_cocido",
      "nombre": "Arroz blanco cocido",
      "categoria": "almidon",
      "base": "100g",
      "kcal": 130, "proteina": 2.7, "carbos": 28.0, "grasa": 0.3, "fibra": 0.4,
      "porcion_comun": { "etiqueta": "1 taza rasa", "gramos": 150 },
      "favorito": true
    }
  ],

  "recetas": [
    {
      "id": "d1_arepa_huevos",
      "nombre": "Arepa asada con huevos revueltos",
      "momento": "desayuno",
      "porciones": 1,
      "ingredientes": [
        { "alimento_id": "arepa_maiz_asada", "gramos": 80 },
        { "alimento_id": "huevo_entero", "gramos": 150 },
        { "alimento_id": "aceite_vegetal", "gramos": 5 },
        { "alimento_id": "queso_campesino", "gramos": 25 }
      ],
      "pasos": ["Asar la arepa 6 min por lado…"],
      "tiempo_min": 15
    }
  ],

  "plan_semanal": {
    "lunes":  { "desayuno": "d1_arepa_huevos", "almuerzo": "a1_pollo_guisado",
                "merienda": "m1_yogur_fruta", "cena": "c1_sopa_pollo" }
    // … resto de días
  },

  "registros_comida": [
    {
      "id": "uuid",
      "fecha": "2026-08-19",
      "momento": "desayuno",            // desayuno|almuerzo|merienda|cena|extra
      "origen": "receta",               // receta|manual
      "receta_id": "d1_arepa_huevos",
      "items": [{ "alimento_id": "arroz_blanco_cocido", "gramos": 150 }],
      "kcal": 505, "proteina": 36, "carbos": 42, "grasa": 22,
      "nota": "",
      "estado_animo": 3                 // 1-5, opcional
    }
  ],

  "registros_cuerpo": [
    { "fecha": "2026-08-19", "peso_kg": 86.0, "cintura_cm": null, "nota": "" }
  ],

  "rutinas": [
    {
      "id": "torso_a",
      "nombre": "Torso A",
      "ejercicios": [
        { "nombre": "Press banca con mancuernas", "series": 4,
          "rep_min": 8, "rep_max": 10, "rir": 2 }
      ]
    }
  ],

  "registros_entreno": [
    {
      "fecha": "2026-08-19",
      "rutina_id": "torso_a",
      "series": [
        { "ejercicio": "Press banca con mancuernas", "n": 1, "peso_kg": 22, "reps": 10 }
      ],
      "duracion_min": 62,
      "sensacion": 4
    }
  ],

  "antojos": [
    {
      "fecha": "2026-08-19", "hora": "16:20",
      "gatillo": "estres_trabajo",      // estres_trabajo|aburrimiento|social|hambre_real|cansancio|otro
      "intensidad": 4,                  // 1-5
      "protocolo_completado": true,
      "resultado": "resistido",         // resistido|merienda_planificada|cedido
      "que_comio": "",
      "kcal_extra": 0
    }
  ],

  "ajustes_calorias": [
    { "fecha": "2026-09-01", "kcal_anterior": 2100, "kcal_nueva": 1950,
      "motivo": "promedio movil sin cambio en 2 semanas" }
  ]
}
```

---

## 5. Fórmulas — `js/calculos.js`

```javascript
// Edad exacta a partir de fecha de nacimiento
edad(fechaNacimiento) -> años

// TMB — Mifflin-St Jeor
tmb = (10 * peso_kg) + (6.25 * altura_cm) - (5 * edad) + (sexo === 'M' ? 5 : -161)

// Gasto Energético Total
get = tmb * factor_actividad

// Objetivo calórico, con piso de seguridad
kcal_base = Math.max(get - deficit_kcal, 1700)

// Objetivo DINÁMICO del día: +200 kcal solo si hay entreno registrado hoy
kcal_objetivo_hoy = hayEntrenoHoy(fecha)
  ? kcal_base + perfil.bonus_dia_entreno_kcal
  : kcal_base

// Macros — proteína y grasa fijas; el bonus del día de entreno va todo a carbos
proteina_g = 1.9 * peso_actual_kg
grasa_g    = 0.70 * peso_actual_kg
carbos_g   = (kcal_objetivo_hoy - (proteina_g * 4) - (grasa_g * 9)) / 4

// Promedio móvil de 7 días — ÚNICA métrica válida de progreso
promedioMovil(registros, 7)

// Tendencia semanal (kg/semana) por regresión lineal sobre los últimos 14 días
tendenciaSemanal(registros) -> kg/semana

// Proyección a peso objetivo
semanasRestantes = (promedioMovilActual - peso_objetivo) / Math.abs(tendenciaSemanal)
fechaEstimada = hoy + semanasRestantes * 7 días

// Adherencia semanal
adherencia = (días con las 3 comidas registradas / 7) * 100

// Ajuste automático (ejecuta domingos, compara contra hace 14 días)
delta = promedioMovil(hace_14_dias) - promedioMovil(hoy)
if (delta < 0.5)       sugerir kcal_objetivo - 150
else if (delta > 2.0)  sugerir kcal_objetivo + 150
else                   mantener
// Nunca por debajo de 1700. Siempre SUGERIR, nunca aplicar solo.
```

---

## 6. Vistas y criterios de aceptación

Navegación inferior fija, 5 pestañas: **Hoy · Plan · Cuerpo · Gym · Análisis**. El botón SOS es flotante y siempre visible.

### 6.1 Hoy (`#/hoy`) — pantalla de arranque
- Anillo de progreso con **kcal restantes** (no consumidas). Verde <100 % · ámbar 100-110 % · rojo >110 %.
- Tres barras de macros con gramos restantes.
- Cuatro tarjetas: Desayuno / Almuerzo / Merienda / Cena. Cada una muestra la receta planificada del día y un botón **"Registrar como planificado"** de un solo toque.
- Botón separado **"+ Extra"** para lo no planificado, con contador visible del presupuesto de antojos (150 kcal).
- **Criterio de aceptación:** registrar un día completo siguiendo el plan debe tomar **4 toques o menos**. Si toma más, la app no se usará después de dos semanas.

### 6.2 Registrar (modal)
- Buscador con filtrado por prefijo sobre `alimentos.json`.
- Sección "Favoritos" y "Recientes" arriba, siempre.
- Entrada en gramos con atajos de porción común ("1 taza rasa = 150 g").
- Cálculo de macros en vivo mientras se escribe.
- Poder guardar una combinación de items como receta nueva.

### 6.3 Plan (`#/plan`)
- Vista de 7 días con las 4 comidas de cada uno.
- Toque en una comida → detalle de receta: ingredientes con gramos, pasos, macros.
- Poder intercambiar una receta por otra del mismo momento.
- **Generador de lista de mercado:** suma los ingredientes de los días seleccionados, agrupa por categoría (proteínas, verduras, almidones, abarrotes) y consolida gramos. Botón para copiar como texto.

### 6.4 Cuerpo (`#/cuerpo`)
- Entrada rápida de peso (teclado numérico decimal) y cintura.
- Gráfico de línea: puntos diarios en gris claro + **promedio móvil 7 días en línea gruesa** + línea horizontal punteada en 82 kg.
- Tarjeta de proyección: "A tu ritmo actual (−0,42 kg/sem), llegas a 82 kg el 28 de octubre."
- Segundo gráfico para cintura.
- **Mensaje obligatorio si el peso subió respecto a ayer:** "Las fluctuaciones diarias de 1-2 kg son normales (sal, agua, digestión). Lo único que importa es la línea gruesa."

### 6.5 Gym (`#/gym`)
- Detecta la rutina del día según el ciclo Torso A → Pierna A → descanso → Torso B → Pierna B.
- Por ejercicio: muestra **el peso y reps de la última sesión** (esto es lo que hace útil el registro).
- Entrada rápida por serie: peso + reps, con botones ±2,5 kg.
- Marca visual cuando se cumple el criterio de progresión (todas las series en el rango alto) → sugiere subir 2,5 kg.

### 6.6 SOS (botón flotante)
- Temporizador de 10 minutos a pantalla completa.
- Guía paso a paso: registrar gatillo → 500 ml de agua → respiración 4-7-8 con animación → caminar 5 min.
- Al terminar: "¿Te comerías un huevo cocido ahora mismo?" → Sí = hambre real, ofrece la merienda planificada. No = hambre emocional, muestra el resultado y registra.
- Registra siempre el evento, incluso si cedió. **Sin lenguaje de culpa en ningún estado de la interfaz.**

### 6.7 Análisis (`#/analisis`)
- Resumen semanal: kcal promedio vs objetivo, adherencia %, gramos de proteína promedio, cambio de peso, número de antojos y % resistidos.
- Gráfico de barras de calorías por día con línea de objetivo.
- **Mapa de gatillos:** histograma de antojos por hora del día y por tipo de gatillo. Este dato es el que revela el patrón real.
- Tarjeta de sugerencia de ajuste (§5), con botones Aplicar / Ignorar.
- Botones **Exportar JSON** e **Importar JSON**.

---

## 7. Fases de construcción con Claude Code

| Fase | Alcance | Entregable verificable |
|------|---------|------------------------|
| **1** | Shell HTML + Tailwind + router hash + `db.js` + `manifest.json` + `sw.js` + vista Perfil + `calculos.js` | La app se instala en el iPhone, guarda el perfil y muestra las 2.100 kcal calculadas |
| **2** | `alimentos.json` (~80 alimentos) + vista Registrar + vista Hoy con anillo | Se puede registrar un día completo y ver kcal restantes |
| **3** | `recetas.json` + `plan_semanal.json` + vista Plan + lista de mercado | Registro de un día en 4 toques |
| **4** | Vista Cuerpo: gráfico, promedio móvil, proyección | Curva de peso con línea de tendencia |
| **5** | Vista Gym: rutinas, registro de series, progresión | Muestra la sesión anterior por ejercicio |
| **6** | SOS + Análisis + exportar/importar | Ciclo completo funcionando |

**Regla de trabajo con Claude Code:** una fase por sesión, commit al terminar cada una, y probar en el iPhone real antes de pasar a la siguiente. No pedir las 6 fases de una vez.

---

## 8. Prompt inicial para Claude Code

```
Vamos a construir una PWA personal de seguimiento nutricional llamada "Balance".
La especificación completa está en docs/ESPECIFICACION_APP.md y el plan
nutricional en docs/PLAN_NUTRICIONAL.md. Léelos primero.

Restricciones no negociables:
- HTML + Tailwind por CDN + JavaScript vanilla con módulos ES6. Sin frameworks,
  sin paso de build, sin npm.
- Todo el estado en localStorage a través de js/db.js. Sin backend, sin login.
- El repositorio es público: NINGÚN dato personal se commitea. Verifica .gitignore.
- Debe funcionar offline e instalarse en pantalla de inicio de iPhone (Safari).
- Diseño mobile-first, botones de mínimo 44x44 px, contraste alto,
  legible con una sola mano.

Hoy trabajamos ÚNICAMENTE la Fase 1 de la sección 7. No adelantes fases.
Al terminar, explícame qué archivos creaste y cómo probarlos localmente
con `python3 -m http.server`.
```

---

## 9. Base de alimentos — semilla mínima

Fuente recomendada: **Tabla de Composición de Alimentos Colombianos (TCAC), ICBF** — PDF público y gratuito. Es la referencia oficial y evita el error de usar datos de USDA para alimentos que aquí se preparan distinto.

Cargar al menos estas 80 entradas antes de la Fase 2:

- **Almidones (12):** arroz blanco cocido, arepa de maíz asada, arepa de maíz frita, papa pastusa, papa criolla, yuca cocida, plátano maduro asado, plátano verde cocido, patacón, pan francés, pan integral, avena en hojuelas
- **Proteínas (18):** pechuga de pollo, muslo de pollo, carne de res magra, carne molida, cerdo lomo, chicharrón, tilapia, bocachico, atún en agua, atún en aceite, huevo entero, clara de huevo, frijol cocido, lenteja cocida, garbanzo, queso campesino, queso costeño, proteína en polvo
- **Verduras (15):** tomate, cebolla, cebolla larga, pimentón, zanahoria, habichuela, repollo, lechuga, espinaca, pepino, auyama, zucchini, brócoli, ahuyama, apio
- **Frutas (12):** banano, papaya, mango, piña, guayaba, naranja, mandarina, fresa, sandía, melón, maracuyá, aguacate
- **Lácteos (6):** leche entera, leche descremada, yogur natural, yogur griego sin azúcar, kumis, cuajada
- **Grasas y otros (10):** aceite vegetal, aceite de oliva, mantequilla, margarina, maní, almendras, mayonesa, hogao, panela, azúcar
- **Bebidas (7):** gaseosa regular, gaseosa zero, agua de panela, jugo natural, limonada con azúcar, café negro, cerveza

Cada entrada requiere: `kcal`, `proteina`, `carbos`, `grasa`, `fibra` por 100 g, y al menos una `porcion_comun` con etiqueta en lenguaje cotidiano.
