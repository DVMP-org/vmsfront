import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { runInNewContext } from "node:vm";

describe("OneSignal service worker", () => {
  it("keeps OneSignal and falls back to the cached offline page for navigations", async () => {
    const workerSource = readFileSync(
      resolve(process.cwd(), "public/OneSignalSDKWorker.js"),
      "utf8",
    );
    const listeners = new Map<string, (...args: never[]) => void>();
    const importScripts = vi.fn();
    const offlineResponse = { status: 200, body: "offline" };
    const cache = {
      add: vi.fn(() => Promise.resolve()),
      match: vi.fn(() => Promise.resolve(offlineResponse)),
    };
    const serviceWorker = {
      addEventListener: (
        event: string,
        listener: (...args: never[]) => void,
      ) => {
        listeners.set(event, listener);
      },
      skipWaiting: vi.fn(() => Promise.resolve()),
      clients: { claim: vi.fn(() => Promise.resolve()) },
      location: { origin: "https://app.test" },
      caches: {
        open: vi.fn(() => Promise.resolve(cache)),
        keys: vi.fn(() => Promise.resolve(["enfold-pwa-shell-old"])),
        delete: vi.fn(() => Promise.resolve(true)),
      },
    };

    runInNewContext(workerSource, {
      self: serviceWorker,
      importScripts,
      caches: serviceWorker.caches,
      URL,
      fetch: vi.fn(() => Promise.reject(new Error("network unavailable"))),
      Response: { error: vi.fn(() => ({ status: 0 })) },
    });

    expect(importScripts).toHaveBeenCalledWith(
      "https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js",
    );
    expect(listeners.has("fetch")).toBe(true);
    expect(listeners.has("install")).toBe(true);
    expect(listeners.has("activate")).toBe(true);

    let installPromise: Promise<void> | undefined;
    listeners.get("install")?.({
      waitUntil: (promise: Promise<void>) => {
        installPromise = promise;
      },
    } as never);
    await installPromise;
    expect(cache.add).toHaveBeenCalledWith("/offline.html");

    let navigationResponse: Promise<unknown> | undefined;
    listeners.get("fetch")?.({
      request: {
        method: "GET",
        mode: "navigate",
        url: "https://app.test/admin/",
      },
      respondWith: (promise: Promise<unknown>) => {
        navigationResponse = promise;
      },
    } as never);
    await expect(navigationResponse).resolves.toBe(offlineResponse);

    const respondWith = vi.fn();
    listeners.get("fetch")?.({
      request: {
        method: "GET",
        mode: "cors",
        url: "https://app.test/api/private-data",
      },
      respondWith,
    } as never);
    expect(respondWith).not.toHaveBeenCalled();
  });
});
