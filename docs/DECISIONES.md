# Bitácora de decisiones técnicas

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
