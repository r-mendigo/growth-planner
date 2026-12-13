/* GROWTH Planner service worker */
const CACHE_NAME = "growth-planner-v1";
const APP_SHELL = [
    "./",
    "./manifest.json",
    "./icon-192.png",
    "./icon-512.png",
    "./icon-512-maskable.png",
    "./apple-touch-icon.png"
];

self.addEventListener("install", (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(async (cache) => {
            // Cache each resource independently so one missing optional icon
            // does not prevent the service worker from installing.
            await Promise.all(
                APP_SHELL.map(async (resource) => {
                    try {
                        const response = await fetch(resource, { cache: "reload" });
                        if (response.ok) await cache.put(resource, response);
                    } catch (error) {
                        // A resource that is unavailable online can be fetched later.
                    }
                })
            );
        }).then(() => self.skipWaiting())
    );
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(
                keys
                    .filter((key) => key.startsWith("growth-planner-") && key !== CACHE_NAME)
                    .map((key) => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener("fetch", (event) => {
    const request = event.request;
    const url = new URL(request.url);

    // Leave cross-origin requests (Google Fonts, etc.) to the browser.
    if (url.origin !== self.location.origin) return;

    // App navigation: prefer the network, then fall back to the cached app root.
    if (request.mode === "navigate") {
        event.respondWith(
            fetch(request)
                .then((response) => {
                    if (response && response.ok) {
                        const copy = response.clone();
                        caches.open(CACHE_NAME).then((cache) => cache.put("./", copy));
                    }
                    return response;
                })
                .catch(async () => {
                    return (await caches.match("./")) || Response.error();
                })
        );
        return;
    }

    // Same-origin app assets: serve cache-first and refresh from the network.
    event.respondWith(
        caches.match(request).then((cached) => {
            const networkFetch = fetch(request).then((response) => {
                if (response && response.ok && response.type === "basic") {
                    const copy = response.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
                }
                return response;
            });
            return cached || networkFetch;
        })
    );
});
