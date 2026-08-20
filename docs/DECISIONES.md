# Bitácora de decisiones técnicas

## Fase 4 — vista Cuerpo: gráfico, promedio móvil, proyección

**Construido:** `calculos.js` ganó `promedioMovil()` (ventana de 7 días de
calendario, no de últimas N entradas, para que los días sin registrar no
distorsionen el promedio), `tendenciaSemanal()` (regresión lineal simple
sobre los últimos 14 días) y `proyeccion()`. `js/vistas/cuerpo.js`: entrada
rápida de peso/cintura, gráfico de línea (peso diario gris + promedio móvil
grueso verde + línea punteada en el peso objetivo), segundo gráfico de
cintura (solo si hay datos), tarjeta de proyección, y el mensaje obligatorio
si el peso de hoy es mayor que el de ayer.

**Decisión — Chart.js se carga bajo demanda, no en el arranque:** en vez de
poner el `<script>` de Chart.js en `index.html` (como sugiere §2.1
literalmente), se agregó `cargarScript()` a `ui.js` e `import()` dinámico de
Chart.js solo dentro de `cuerpo.js` (y así será también en `analisis.js` en
la Fase 6). La vista Hoy —la que se usa a diario y tiene que cargar en
"4 toques o menos"— nunca paga el costo de bajar Chart.js. El service worker
lo cachea la primera vez que se visita Cuerpo, así que funciona offline
después de esa primera vez.

**Decisión — `proyeccion()` no sigue la fórmula de §5 al pie de la letra:**
la fórmula de la especificación (`semanasRestantes = (promedioActual -
objetivo) / abs(tendencia)`) puede dar un número negativo si la tendencia va
en la dirección contraria al objetivo, lo que produciría una fecha estimada
en el pasado. Se agregó un guard: si `semanasRestantes <= 0` o la tendencia
es prácticamente plana, la tarjeta muestra un mensaje neutral en vez de una
fecha sin sentido. Verificado con datos sintéticos (una tendencia de
-0,42 kg/semana proyecta correctamente 82 kg para el 9 de octubre).

## Fase 3 — recetas.json, plan_semanal.json, vista Plan, lista de mercado

**Construido:** `data/recetas.json` (16 recetas: 3 desayunos, 4 almuerzos, 5
meriendas, 4 cenas, de §4 del plan nutricional), `data/plan_semanal.json`
(rotación de 7 días, verificada por script para que ningún momento repita
receta en días consecutivos), `js/vistas/plan.js` (vista semanal con detalle
de receta expandible, botón "Cambiar" para intercambiar receta por otra del
mismo momento, y generador de lista de mercado con selección de días,
agrupado por categoría y botón "Copiar como texto"). `calculos.js` ganó
`calcularMacrosReceta()`. `js/vistas/hoy.js` ahora lee el plan del día
(según el día de la semana real) y permite registrar la comida planificada
de un solo toque, sin pasar por el modal de Registrar.

**Decisión — ingrediente faltante (`galletas_soda`):** la receta M4 (atún
con galletas de soda) necesita un alimento que no está en la lista de 80 de
§9 de la especificación. Se agregó como entrada #81 de `alimentos.json`,
marcada `"verificar": true`, en vez de omitir el ingrediente o inventar un
`alimento_id` que no resuelve — un ingrediente de receta que no existe en la
base de alimentos rompería el cálculo de macros de esa receta.

**Decisión — cantidades "al gusto" o "ensalada libre":** varias recetas del
plan (tomate/cebolla/cilantro "al gusto", "ensalada libre") no traen gramaje.
Se asignaron cantidades razonables y pequeñas (25-50 g) a los vegetales
listados; cilantro y limón no están en la base de 80 alimentos y son
calóricamente insignificantes, así que se mencionan solo en los pasos de
preparación, no como ingrediente cuantificado.

**Verificado:** un script valida que los 16 `alimento_id` referenciados en
`recetas.json` (más los ya usados en fases previas) existan todos en
`alimentos.json`, y que la rotación semanal no repita receta en días
consecutivos por cada momento. Los 4 módulos nuevos/editados pasan
`node --check` y las rutas responden 200.

## Fase 2 — alimentos.json, vista Registrar, vista Hoy

**Construido:** `data/alimentos.json` (80 entradas), `js/vistas/registrar.js`
(modal de registro: buscador por prefijo, favoritos/recientes, carrito
multi-item, guardar como receta), `js/vistas/hoy.js` (anillo de kcal
restantes en SVG, barras de macros, 4 tarjetas de comida, botón "+ Extra"
con presupuesto de antojos). `app.js` ahora siembra `alimentos.json` en
`localStorage` la primera vez que abre la app, y el router soporta query
params (`#/registrar?momento=desayuno&volver=hoy`) y pantallas de tipo modal
que ocultan el nav inferior y el botón SOS.

**Decisión — origen de datos de `alimentos.json`:** de las 80 entradas
pedidas en §9, solo 31 aparecen en las tablas de `docs/PLAN_NUTRICIONAL.md`
§3 (con kcal + un macro). Para esas 31 se usó el valor del plan convertido a
base 100 g, sin marcar `verificar`. Las 49 restantes (todas las verduras,
frutas salvo aguacate, lácteos, y buena parte de proteínas/grasas/bebidas que
el plan no cubre) se completaron con valores típicos de tablas de composición
colombianas/estándar y quedaron con `"verificar": true` — son estimaciones
razonables, no datos verificados contra el ICBF, y Kevin debe revisarlas.

**Decisión — "Registrar" es una ruta de pantalla completa, no un `<dialog>`:**
con hash routing simple no hay necesidad de manejar un modal real; `#/registrar`
renderiza a pantalla completa y oculta nav/SOS, con un botón "←" que vuelve a
la ruta indicada en `?volver=`. Es visualmente equivalente a una hoja modal y
evita la complejidad de manejar apertura/cierre de `<dialog>` con foco y
scroll-lock a mano.

**Decisión — tarjetas de comida en Hoy sin receta todavía:** como
`recetas.json`/`plan_semanal.json` no existen hasta la Fase 3, cada tarjeta
de comida (Desayuno/Almuerzo/Merienda/Cena) hoy solo muestra si ya se
registró algo y un botón "Registrar" que abre el modal con el momento
preseleccionado. En la Fase 3 se agrega el nombre de la receta planificada y
el botón de un toque "Registrar como planificado", sin tener que tocar esta
vista de nuevo desde cero.

**Pendiente de verificación manual (no bloqueante):** no hay navegador
disponible en este entorno para probar la UI visualmente; se verificó
sintaxis con `node --check` en los 5 módulos y que todas las rutas
responden 200 vía `python3 -m http.server`, pero Kevin debe abrir la app en
Safari antes de confiar en que el flujo de registro se siente bien al tacto.

## Fase 1 — Shell, db.js, calculos.js, vista Perfil

**Construido:**
`index.html` (shell SPA, meta tags PWA, nav inferior de 5 pestañas, botón SOS flotante),
`manifest.json`, `sw.js` (cache-first con precarga del shell + cacheo en runtime de
todo GET same-origin, para que los archivos de fases futuras se cacheen solos),
`.gitignore`, `css/custom.css`, `js/app.js` (bootstrap + router por hash),
`js/db.js` (única puerta de entrada a `localStorage`, con CRUD completo para las
9 colecciones del modelo de datos y export/import de respaldo), `js/calculos.js`,
`js/vistas/perfil.js`, e íconos PWA generados por script (`assets/icons/`).

**Decisión — redondeo en `calculos.js` (contradicción resuelta con el usuario antes de
implementar):** la fórmula literal de `docs/ESPECIFICACION_APP.md` §5
(`kcal_base = get - deficit`, `proteina_g = 1.9 * peso`, etc., sin redondeos)
NO reproduce los números objetivo del plan (TMB 1863 / GET 2422 / 1950 kcal /
proteína 165 g / grasa 60 g / carbos 187 g): da 1972 kcal, 163.4 g de proteína y
188.5 g de carbos. Comparando las tres filas de la tabla de
`docs/PLAN_NUTRICIONAL.md` §1.2 se reconstruyó el patrón real: el objetivo
calórico se redondea al múltiplo de 50 más cercano después de restar el
déficit, proteína y grasa se redondean al múltiplo de 5 g más cercano, y los
carbohidratos son el resto truncado hacia abajo (no redondeado). Con ese
esquema, `calcularObjetivos()` reproduce los 8 valores objetivo exactos
(verificado con un script en Node). Confirmado con el usuario antes de
implementar.

**Decisión — `js/vistas/perfil.js` no listado en la estructura de §3:** la Fase 1
de §7 pide "vista Perfil" pero la lista de archivos de §3 no incluye
`perfil.js`. Se agregó por coherencia; no es un archivo que reemplace ninguno
de los listados.

**Decisión — semilla de perfil nunca se commitea:** los datos personales de
Kevin (peso, edad, altura, etc.) se generan en `js/db.js` la primera vez que
`localStorage` está vacío (`estadoInicial()`), en tiempo de ejecución en el
dispositivo. Ningún archivo con esos valores queda en el repositorio.

**Decisión — íconos PWA:** no hay diseñador ni assets provistos, así que se
generaron con un script Python/Pillow (no commiteado) un ícono simple: fondo
verde con un anillo blanco parcial, evocando el anillo de progreso de kcal de
la vista Hoy. `assets/icons/icon-192.png`, `icon-512.png` y
`apple-touch-icon.png` (180×180, sin transparencia).

**Decisión — service worker con cacheo en runtime:** en vez de mantener a mano
una lista de precarga que cambiaría en cada fase, `sw.js` solo precarga el
shell base y cachea cualquier GET same-origin la primera vez que se pide. Así
`data/*.json` y las vistas de fases 2-6 quedan disponibles offline sin volver
a tocar este archivo.

**Verificado:** los 5 módulos ES6 pasan `node --check`, `manifest.json` es JSON
válido, y las rutas de `index.html`/`sw.js` responden 200 sirviendo con
`python3 -m http.server`.
