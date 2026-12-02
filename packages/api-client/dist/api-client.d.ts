import { AxiosError, AxiosInstance, AxiosRequestConfig } from "axios";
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
export declare function getStoredAuthToken(options?: StoredAuthTokenOptions): string | null;
/**
 * A key for one money action.
 *
 * Prefers a real UUID when the runtime has one; the timestamp form keeps older
 * runtimes working and is still unique enough for a per-action key.
 */
export declare function newIdempotencyKey(prefix?: string): string;
export declare class ApiClient {
    private readonly client;
    private readonly options;
    constructor(options?: ApiClientOptions);
    private handleUnauthorized;
    setToken(token: string): void;
    clearToken(): void;
    get<T>(url: string, config?: AxiosRequestConfig): Promise<T>;
    post<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T>;
    /**
     * A POST that moves money, safe to retry.
     *
     * The server requires an `Idempotency-Key`: it claims the key before charging
     * and replays the stored answer for a retry. So one key is generated per
     * action and reused for the single automatic retry that a transport failure
     * earns — a request the server never received cannot have charged anyone.
     */
    postIdempotent<T>(url: string, data?: unknown, options?: ApiIdempotentRequestConfig): Promise<T>;
    put<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T>;
    patch<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T>;
    delete<T>(url: string, config?: AxiosRequestConfig): Promise<T>;
}
export declare function createApiClient(options?: ApiClientOptions): ApiClient;
