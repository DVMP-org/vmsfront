import * as matchers from "@testing-library/jest-dom/matchers";
import { cleanup } from "@testing-library/react";
import { afterEach, expect } from "vitest";

expect.extend(matchers);

/**
 * Node 26 exposes its own experimental `localStorage` global, which resolves to
 * `undefined` unless the process was started with `--localstorage-file`. Vitest
 * copies the jsdom window onto the global scope but leaves existing globals
 * alone, so the undefined Node accessor wins and every suite that touches
 * `localStorage` crashes. Install an in-memory Storage on the jsdom window and
 * the global scope whenever the environment did not provide a usable one.
 */
function installMemoryStorage(name: "localStorage" | "sessionStorage") {
  const items = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return items.size;
    },
    key: (index) => Array.from(items.keys())[index] ?? null,
    getItem: (key) => (items.has(String(key)) ? items.get(String(key))! : null),
    setItem: (key, value) => {
      items.set(String(key), String(value));
    },
    removeItem: (key) => {
      items.delete(String(key));
    },
    clear: () => {
      items.clear();
    },
  };

  for (const target of [globalThis, globalThis.window] as const) {
    if (!target) continue;
    Object.defineProperty(target, name, {
      value: storage,
      writable: true,
      configurable: true,
    });
  }
}

if (typeof globalThis.localStorage?.setItem !== "function") {
  installMemoryStorage("localStorage");
}
if (typeof globalThis.sessionStorage?.setItem !== "function") {
  installMemoryStorage("sessionStorage");
}

/**
 * jsdom has no `ResizeObserver`. Charts (recharts `ResponsiveContainer`)
 * observe their container box and throw before any state can be asserted.
 * Suites that need chart internals still mock `recharts` itself.
 */
if (typeof globalThis.ResizeObserver === "undefined") {
  class ResizeObserverStub {
    observe() { }
    unobserve() { }
    disconnect() { }
  }
  for (const target of [globalThis, globalThis.window] as const) {
    if (!target) continue;
    Object.defineProperty(target, "ResizeObserver", {
      value: ResizeObserverStub,
      writable: true,
      configurable: true,
    });
  }
}

afterEach(() => {
  cleanup();
});
