const CACHE_NAME = 'skydash-cache-v5'; // Incrementado a v5 para cargar de inmediato style.css con variables corregidas

// Recursos estáticos iniciales (App Shell + CDN de Leaflet)
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './style.css',
  './app.js',
  'https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&display=swap',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
];

// 1. Evento Install: se ejecuta al registrar el SW por primera vez
self.addEventListener('install', event => {
  console.log('[Service Worker] Instalando y precacheando App Shell...');
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(ASSETS_TO_CACHE);
    }).then(() => self.skipWaiting())
  );
});

// 2. Evento Activate: se ejecuta cuando toma control del navegador
self.addEventListener('activate', event => {
  console.log('[Service Worker] Activado y listo para interceptar peticiones.');
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cache => {
          if (cache !== CACHE_NAME) {
            console.log('[Service Worker] Eliminando caché obsoleta:', cache);
            return caches.delete(cache);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// 3. Evento Fetch: intercepta peticiones de red
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then(cachedResponse => {
      if (cachedResponse) {
        return cachedResponse;
      }

      return fetch(event.request).then(networkResponse => {
        const isMapTile = event.request.url.includes('tile.openstreetmap.org');
        const isWeatherAPI = event.request.url.includes('api.open-meteo.com');
        const isGeocodingAPI = event.request.url.includes('nominatim.openstreetmap.org');

        if (networkResponse.status === 200 && (isMapTile || isWeatherAPI || isGeocodingAPI)) {
          return caches.open(CACHE_NAME).then(cache => {
            cache.put(event.request, networkResponse.clone());
            return networkResponse;
          });
        }

        return networkResponse;
      }).catch(err => {
        console.log('[Service Worker] Error al buscar en red:', event.request.url, err);
        return new Response('No internet connection', { status: 503, statusText: 'Service Unavailable' });
      });
    })
  );
});
