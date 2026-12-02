importScripts("https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js");

const SHELL_CACHE = "vmsfront-pwa-shell-v1";
const STATIC_CACHE = "vmsfront-pwa-static-v1";
const PAGE_CACHE = "vmsfront-pwa-pages-v1";
const APP_SHELL = [
  "/offline.html",
  "/manifest.webmanifest",
  "/icon-192.png",
  "/icon-512.png",
];
const APP_CACHE_PREFIX = "vmsfront-pwa-";
const LEGACY_APP_CACHE = "vmscore-cache-v2";
const PAGE_NETWORK_TIMEOUT_MS = 2500;

async function fetchPage(request) {
  if (!self.navigator.onLine) throw new Error("Browser is offline");

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    PAGE_NETWORK_TIMEOUT_MS,
  );
  try {
    return await fetch(request, { signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (
              (key.startsWith(APP_CACHE_PREFIX) &&
                key !== SHELL_CACHE &&
                key !== STATIC_CACHE &&
                key !== PAGE_CACHE) ||
              key === LEGACY_APP_CACHE
            ) {
              return caches.delete(key);
            }
            return undefined;
          }),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) {
    return;
  }
  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
    return;
  }

  const isNextAsset = url.pathname.startsWith("/_next/static/");
  const isPublicAsset = /\.(?:css|eot|gif|ico|jpe?g|js|png|svg|webp|woff2?)$/i.test(
    url.pathname,
  );
  const isNextRoutePayload =
    request.headers.get("RSC") === "1" || url.searchParams.has("_rsc");
  const isPrivatePage =
    request.mode === "navigate" || isNextRoutePayload;
  const isAuthRoute = /^\/(?:auth|login|register|logout)(?:\/|$)/i.test(
    url.pathname,
  );

  if (isPrivatePage) {
    event.respondWith(
      (async () => {
        const fallback = async () => {
          const shell = await caches.open(SHELL_CACHE);
          return (
            (await shell.match("/offline.html")) ||
            new Response("You are offline. Reconnect to use VMS Core.", {
              status: 503,
              headers: { "Content-Type": "text/plain; charset=utf-8" },
            })
          );
        };

        if (isAuthRoute) {
          try {
            return await fetch(request);
          } catch {
            return fallback();
          }
        }

        const cache = await caches.open(PAGE_CACHE);
        try {
          const response = await fetchPage(request);
          if (response.status === 200 && response.type === "basic") {
            try {
              await cache.put(request, response.clone());
              const cachedRequests = await cache.keys();
              const excessRequests = cachedRequests.slice(
                0,
                Math.max(0, cachedRequests.length - 40),
              );
              await Promise.all(
                excessRequests.map((cachedRequest) => cache.delete(cachedRequest)),
              );
            } catch {
              // The online response is still useful if the browser refuses to cache it.
            }
          }
          return response;
        } catch {
          const cached = await cache.match(request);
          if (cached) return cached;
          return request.mode === "navigate"
            ? fallback()
            : new Response(null, { status: 503 });
        }
      })(),
    );
    return;
  }

  if (!isNextAsset && !isPublicAsset) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(STATIC_CACHE);
      const cachedResponse = await cache.match(request);
      if (cachedResponse) return cachedResponse;

      try {
        const response = await fetch(request);
        if (response.status === 200 && response.type === "basic") {
          try {
            await cache.put(request, response.clone());
            const cachedRequests = await cache.keys();
            const excessRequests = cachedRequests.slice(
              0,
              Math.max(0, cachedRequests.length - 180),
            );
            await Promise.all(
              excessRequests.map((cachedRequest) => cache.delete(cachedRequest)),
            );
          } catch {
            // The online response is still useful if the browser refuses to cache it.
          }
        }
        return response;
      } catch {
        return new Response("This file is not available offline.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      }
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "CLEAR_PRIVATE_PAGES") {
    event.waitUntil(caches.delete(PAGE_CACHE));
  }
});
