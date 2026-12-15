
const CACHE_NAME = "valora-cache-v3";

const ARQUIVOS = [
    "./",
    "./index.html",
    "./app.js",
    "./manifest.json",
    "./icon-192.png"
];

// Instalação
self.addEventListener("install", event => {

    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => {
            return cache.addAll(ARQUIVOS);
        })
    );

    self.skipWaiting();
});

// Ativação e limpeza do cache antigo
self.addEventListener("activate", event => {

    event.waitUntil(
        caches.keys().then(chaves => {

            return Promise.all(
                chaves
                    .filter(chave => chave !== CACHE_NAME)
                    .map(chave => caches.delete(chave))
            );

        })
    );

    self.clients.claim();
});

// Requisições
self.addEventListener("fetch", event => {

    if (event.request.method !== "GET") return;

    const url = new URL(event.request.url);

    // Não interceptar serviços externos, como Firebase.
    if (url.origin !== self.location.origin) return;

    event.respondWith(

        fetch(event.request)
            .then(response => {

                if (response.ok) {

                    const copia = response.clone();

                    caches.open(CACHE_NAME).then(cache => {
                        cache.put(event.request, copia);
                    });

                }

                return response;

            })
            .catch(() => {
                return caches.match(event.request);
            })

    );

});
