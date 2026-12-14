import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { runInNewContext } from "node:vm";

describe("OneSignal service worker", () => {
  it("preserves OneSignal while leaving page requests to the browser", () => {
    const workerSource = readFileSync(
      resolve(process.cwd(), "public/OneSignalSDKWorker.js"),
      "utf8",
    );
    const listeners = new Map<string, (...args: never[]) => void>();
    const importScripts = vi.fn();
    const serviceWorker = {
      addEventListener: (event: string, listener: (...args: never[]) => void) => {
        listeners.set(event, listener);
      },
      skipWaiting: vi.fn(() => Promise.resolve()),
      clients: { claim: vi.fn(() => Promise.resolve()) },
      caches: {
        keys: vi.fn(() => Promise.resolve([])),
        delete: vi.fn(() => Promise.resolve(true)),
      },
    };

    runInNewContext(workerSource, {
      self: serviceWorker,
      importScripts,
    });

    expect(importScripts).toHaveBeenCalledWith(
      "https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js",
    );
    expect(listeners.has("fetch")).toBe(false);
    expect(listeners.has("install")).toBe(true);
    expect(listeners.has("activate")).toBe(true);
  });
});
