// Cache-first: preferimos lo que ya esta en disco, y solo vamos a red cuando
// hace falta. Todo lo que se pide por GET queda cacheado para la proxima vez,
// asi las vistas/datos que se agreguen en fases futuras se cachean solos sin
// tener que tocar este archivo cada vez.

const CACHE_NAME = "balance-v5";

const ARCHIVOS_PRECARGA = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/custom.css",
  "./js/app.js",
  "./js/db.js",
  "./js/calculos.js",
  "./js/ui.js",
  "./js/vistas/perfil.js",
  "./js/vistas/hoy.js",
  "./js/vistas/registrar.js",
  "./js/vistas/plan.js",
  "./js/vistas/cuerpo.js",
  "./js/vistas/gym.js",
  "./js/vistas/sos.js",
  "./js/vistas/analisis.js",
  "./data/alimentos.json",
  "./data/recetas.json",
  "./data/plan_semanal.json",
  "./data/rutinas.json",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/apple-touch-icon.png",
];

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ARCHIVOS_PRECARGA)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((claves) => Promise.all(claves.filter((c) => c !== CACHE_NAME).map((c) => caches.delete(c))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (evento) => {
  if (evento.request.method !== "GET") return;

  evento.respondWith(
    caches.match(evento.request).then((respuestaCacheada) => {
      if (respuestaCacheada) return respuestaCacheada;

      return fetch(evento.request)
        .then((respuestaRed) => {
          const copia = respuestaRed.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(evento.request, copia));
          return respuestaRed;
        })
        .catch(() => caches.match("./index.html"));
    })
  );
});
