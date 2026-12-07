import axios from "axios";
import { createCookieUtilities } from "./cookies";
const DEFAULT_API_URL = process.env.NEXT_PUBLIC_API_URL ||
    process.env.EXPO_PUBLIC_API_URL ||
    "https://enfoldapi.to";
function getBrowserStorage() {
    if (typeof window === "undefined")
        return null;
    const storage = window.localStorage;
    // Some runtimes expose a placeholder object instead of a working Storage.
    return typeof storage?.getItem === "function" ? storage : null;
}
export function getStoredAuthToken(options = {}) {
    const storage = options.storage === undefined ? getBrowserStorage() : options.storage;
    if (!storage)
        return null;
    const getCookie = options.getCookie ?? createCookieUtilities().getCookie;
    const cookieToken = getCookie("auth-token");
    if (cookieToken) {
        storage.removeItem("token");
        return cookieToken;
    }
    return storage.getItem("token");
}
function addHeader(config, name, value) {
    if (!config.headers) {
        config.headers = {};
    }
    config.headers[name] = value;
}
/**
 * A key for one money action.
 *
 * Prefers a real UUID when the runtime has one; the timestamp form keeps older
 * runtimes working and is still unique enough for a per-action key.
 */
export function newIdempotencyKey(prefix = "mut") {
    const runtime = globalThis.crypto;
    if (typeof runtime?.randomUUID === "function") {
        return `${prefix}-${runtime.randomUUID()}`;
    }
    const random = Math.random().toString(36).slice(2, 10);
    return `${prefix}-${Date.now().toString(36)}-${random}`;
}
/** No response means the request never reached the server. */
function isTransportFailure(error) {
    return axios.isAxiosError(error) && !error.response;
}
export class ApiClient {
    client;
    options;
    constructor(options = {}) {
        this.options = options;
        this.client =
            options.axiosInstance ??
                axios.create({
                    baseURL: options.baseURL || DEFAULT_API_URL,
                    headers: {
                        "Content-Type": "application/json",
                    },
                    withCredentials: true,
                });
        this.client.interceptors.request.use((config) => {
            const organizationSlug = this.options.getOrganizationSlug?.() ?? null;
            if (organizationSlug) {
                addHeader(config, "X-Organization", organizationSlug);
            }
            const siteId = this.options.getSiteId?.() ?? null;
            if (organizationSlug && siteId) {
                addHeader(config, "X-Site", siteId);
            }
            const token = this.options.getToken?.() ?? getStoredAuthToken();
            if (token) {
                addHeader(config, "Authorization", `Bearer ${token}`);
            }
            return config;
        }, (error) => Promise.reject(error));
        this.client.interceptors.response.use((response) => response, async (error) => {
            const status = error.response?.status;
            if (status !== undefined) {
                try {
                    await this.options.onHttpError?.({
                        status,
                        url: error.config?.url,
                        error,
                    });
                }
                catch {
                    // A listener must never turn one failed request into two.
                }
            }
            if (status === 401) {
                await this.handleUnauthorized();
            }
            return Promise.reject(error);
        });
    }
    async handleUnauthorized() {
        try {
            await this.options.onUnauthorized?.();
        }
        finally {
            this.clearToken();
            const location = this.options.getLocation?.() ??
                (typeof window === "undefined" ? null : window.location);
            if (!location)
                return;
            const currentPath = location.pathname + location.search + location.hash;
            const loginUrl = new URL("/auth/login", location.origin);
            const onAuthRoute = location.pathname.startsWith("/auth");
            if (onAuthRoute) {
                return;
            }
            if (currentPath) {
                loginUrl.searchParams.set("redirect_to", currentPath);
            }
            const loginHref = loginUrl.toString();
            if (this.options.navigate) {
                this.options.navigate(loginHref);
            }
            else if (typeof window !== "undefined") {
                window.location.href = loginHref;
            }
        }
    }
    setToken(token) {
        const storage = getBrowserStorage();
        if (storage)
            storage.setItem("token", token);
    }
    clearToken() {
        const storage = getBrowserStorage();
        if (!storage)
            return;
        storage.removeItem("token");
        storage.removeItem("user");
    }
    async get(url, config) {
        const response = await this.client.get(url, config);
        return response.data;
    }
    async post(url, data, config) {
        const response = await this.client.post(url, data, config);
        return response.data;
    }
    /**
     * A POST that moves money, safe to retry.
     *
     * The server requires an `Idempotency-Key`: it claims the key before charging
     * and replays the stored answer for a retry. So one key is generated per
     * action and reused for the single automatic retry that a transport failure
     * earns — a request the server never received cannot have charged anyone.
     */
    async postIdempotent(url, data, options = {}) {
        const { idempotencyKey, ...config } = options;
        const key = idempotencyKey ?? newIdempotencyKey();
        const send = () => this.post(url, data, {
            ...config,
            headers: { ...(config.headers ?? {}), "Idempotency-Key": key },
        });
        try {
            return await send();
        }
        catch (error) {
            if (!isTransportFailure(error))
                throw error;
            return await send();
        }
    }
    async put(url, data, config) {
        const response = await this.client.put(url, data, config);
        return response.data;
    }
    async patch(url, data, config) {
        const response = await this.client.patch(url, data, config);
        return response.data;
    }
    async delete(url, config) {
        const response = await this.client.delete(url, config);
        return response.data;
    }
}
export function createApiClient(options = {}) {
    return new ApiClient(options);
}
//# sourceMappingURL=api-client.js.map