import axios, { AxiosError, AxiosInstance, AxiosRequestConfig } from "axios";

import { createCookieUtilities } from "./cookies";

const DEFAULT_API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  process.env.EXPO_PUBLIC_API_URL ||
  "https://enfoldapi.to";

export interface ApiBrowserLocation {
  href: string;
  origin: string;
  pathname: string;
  search: string;
  hash: string;
}

export interface StoredAuthTokenOptions {
  getCookie?: (name: string) => string | null;
  storage?: Pick<Storage, "getItem" | "removeItem"> | null;
}

export interface ApiHttpErrorInfo {
  /** The HTTP status the server answered with. */
  status: number;
  /** The request path, without the base URL. */
  url?: string;
  error: AxiosError;
}

/** Request config with the key that makes a money post safe to retry. */
export interface ApiIdempotentRequestConfig extends AxiosRequestConfig {
  /**
   * A key that identifies *this* money action. Reuse the returned value when a
   * retry is needed; never derive a new one per attempt.
   */
  idempotencyKey?: string;
}

export interface ApiClientOptions {
  baseURL?: string;
  axiosInstance?: AxiosInstance;
  getToken?: () => string | null;
  getOrganizationSlug?: () => string | null;
  /** The active Site id. Every Site-scoped request carries it as ``X-Site``. */
  getSiteId?: () => string | null;
  onUnauthorized?: () => void | Promise<void>;
  /**
   * Observe any failed response before the client acts on it.
   *
   * Lets a caller distinguish the 401 sign-out (already handled) from the
   * statuses that mean something else: a revoked membership (403), a
   * workspace relationship that ended (403 on a scoped route) or a service in
   * maintenance (503). Listeners never decide whether the 401 path runs.
   */
  onHttpError?: (info: ApiHttpErrorInfo) => void | Promise<void>;
  getLocation?: () => ApiBrowserLocation;
  navigate?: (url: string) => void;
}

function getBrowserStorage(): Pick<
  Storage,
  "getItem" | "setItem" | "removeItem"
> | null {
  if (typeof window === "undefined") return null;
  const storage = window.localStorage as Storage | undefined;
  // Some runtimes expose a placeholder object instead of a working Storage.
  return typeof storage?.getItem === "function" ? storage : null;
}

export function getStoredAuthToken(
  options: StoredAuthTokenOptions = {},
): string | null {
  const storage =
    options.storage === undefined ? getBrowserStorage() : options.storage;
  if (!storage) return null;

  const getCookie = options.getCookie ?? createCookieUtilities().getCookie;
  const cookieToken = getCookie("auth-token");
  if (cookieToken) {
    storage.removeItem("token");
    return cookieToken;
  }

  return storage.getItem("token");
}

function addHeader(
  config: AxiosRequestConfig,
  name: string,
  value: string,
): void {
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
export function newIdempotencyKey(prefix = "mut"): string {
  const runtime = globalThis.crypto as Crypto | undefined;
  if (typeof runtime?.randomUUID === "function") {
    return `${prefix}-${runtime.randomUUID()}`;
  }
  const random = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${random}`;
}

/** No response means the request never reached the server. */
function isTransportFailure(error: unknown): boolean {
  return axios.isAxiosError(error) && !error.response;
}

export class ApiClient {
  private readonly client: AxiosInstance;
  private readonly options: ApiClientOptions;

  constructor(options: ApiClientOptions = {}) {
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

    this.client.interceptors.request.use(
      (config) => {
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
      },
      (error) => Promise.reject(error),
    );

    this.client.interceptors.response.use(
      (response) => response,
      async (error: AxiosError) => {
        const status = error.response?.status;
        if (status !== undefined) {
          try {
            await this.options.onHttpError?.({
              status,
              url: error.config?.url,
              error,
            });
          } catch {
            // A listener must never turn one failed request into two.
          }
        }
        if (status === 401) {
          await this.handleUnauthorized();
        }
        return Promise.reject(error);
      },
    );
  }

  private async handleUnauthorized(): Promise<void> {
    try {
      await this.options.onUnauthorized?.();
    } finally {
      this.clearToken();

      const location =
        this.options.getLocation?.() ??
        (typeof window === "undefined" ? null : window.location);
      if (!location) return;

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
      } else if (typeof window !== "undefined") {
        window.location.href = loginHref;
      }
    }
  }

  public setToken(token: string): void {
    const storage = getBrowserStorage();
    if (storage) storage.setItem("token", token);
  }

  public clearToken(): void {
    const storage = getBrowserStorage();
    if (!storage) return;
    storage.removeItem("token");
    storage.removeItem("user");
  }

  async get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.get<T>(url, config);
    return response.data;
  }

  async post<T>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig,
  ): Promise<T> {
    const response = await this.client.post<T>(url, data, config);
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
  async postIdempotent<T>(
    url: string,
    data?: unknown,
    options: ApiIdempotentRequestConfig = {},
  ): Promise<T> {
    const { idempotencyKey, ...config } = options;
    const key = idempotencyKey ?? newIdempotencyKey();
    const send = () =>
      this.post<T>(url, data, {
        ...config,
        headers: { ...(config.headers ?? {}), "Idempotency-Key": key },
      });

    try {
      return await send();
    } catch (error) {
      if (!isTransportFailure(error)) throw error;
      return await send();
    }
  }

  async put<T>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig,
  ): Promise<T> {
    const response = await this.client.put<T>(url, data, config);
    return response.data;
  }

  async patch<T>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig,
  ): Promise<T> {
    const response = await this.client.patch<T>(url, data, config);
    return response.data;
  }

  async delete<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.delete<T>(url, config);
    return response.data;
  }
}

export function createApiClient(options: ApiClientOptions = {}): ApiClient {
  return new ApiClient(options);
}
