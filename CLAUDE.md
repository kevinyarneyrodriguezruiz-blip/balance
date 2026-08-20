# Balance — Contexto del proyecto

App web personal (PWA) de seguimiento nutricional y de entrenamiento para un solo usuario.
Se instala en la pantalla de inicio de un iPhone y funciona sin conexión.

## Documentos de referencia — LEER SIEMPRE ANTES DE CODIFICAR

- `docs/ESPECIFICACION_APP.md` — arquitectura, modelo de datos, fórmulas, vistas, fases
- `docs/PLAN_NUTRICIONAL.md` — cálculos nutricionales, menús, porciones, rutinas

Estos dos documentos son la fuente de verdad. Si algo que te pido contradice
la especificación, avísame antes de implementarlo.

## Restricciones no negociables

1. **Sin frameworks, sin build, sin npm.** HTML + Tailwind por CDN + JavaScript
   vanilla con módulos ES6. El sitio debe funcionar abriendo `index.html`.
2. **Sin backend, sin login, sin base de datos remota.** Todo el estado en
   `localStorage`, accedido únicamente a través de `js/db.js`.
3. **El repositorio es PÚBLICO.** Ningún dato personal se commitea jamás.
   `.gitignore` debe cubrir `data/usuario*.json`, `backups/`, `*.local.json`.
4. **Nunca escribir tokens, claves de API ni credenciales** en el código.
   No implementar sincronización con la API de GitHub.
5. **Mobile-first.** Objetivo: iPhone en Safari. Botones de mínimo 44×44 px,
   contraste alto, uso con una sola mano, tipografía legible sin zoom.
6. **PWA instalable:** `manifest.json` válido, service worker con estrategia
   cache-first para assets, `apple-touch-icon`, y las meta tags de
   `apple-mobile-web-app-*`.

## Criterio de diseño que manda sobre todos los demás

Registrar un día completo siguiendo el plan debe tomar **4 toques o menos**.
Si una función añade fricción al registro diario, no va. Una app de nutrición
que se abandona a las dos semanas no sirve de nada.

## Tono de la interfaz

Sin lenguaje de culpa en ningún estado. Si el usuario se pasa de calorías o
cede a un antojo, la app registra el dato y sigue. Nunca regaña, nunca usa
rojo agresivo con mensajes de fracaso, nunca dice "fallaste".

## Comandos útiles

```bash
python3 -m http.server 8000   # servidor local para probar
```

## Convenciones

- Todo el texto de la interfaz en **español**.
- Nombres de variables, funciones y archivos en español, sin tildes ni ñ
  (`registrosComida`, `calcularTmb`, `plan_semanal.json`).
- Un commit por fase completada, con mensaje descriptivo.
- Comentarios en el código solo donde la intención no sea obvia.
