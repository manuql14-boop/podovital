// Guarda la app en el celular para que abra sin internet. Los datos no pasan por aquí.
const VERSION = 'podovital-v15';
const ARCHIVOS = ['./', 'index.html', 'estilos.css', 'app.js', 'db.js', 'logica.js', 'podograma.js', 'excel.js', 'ia.js', 'pie3d.js', 'consentimientos.js', 'iconos.js', 'pdf.js', 'titulos.woff2', 'textos.woff2', 'fuentes-licencia.txt', 'cabecera.png', 'manifest.webmanifest', 'logo.png', 'pie.webp', 'icono-192.png', 'icono-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARCHIVOS.map((a) => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Primero la red (para recibir mejoras); sin internet, lo guardado.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    // no-cache: pregunta siempre al servidor, para no mezclar archivos de dos versiones
    fetch(e.request, { cache: 'no-cache' }).then((r) => {
      if (r.ok) { const copia = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copia)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html')))
  );
});
