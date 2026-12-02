export interface CookieDocument {
    cookie: string;
}
export interface CookieLocation {
    hostname: string;
    protocol: string;
}
export interface CookieUtilityOptions {
    baseDomain?: string;
    document?: CookieDocument;
    location?: CookieLocation;
}
export interface CookieUtilities {
    setCookie: (name: string, value: string, days?: number) => void;
    getCookie: (name: string) => string | null;
    deleteCookie: (name: string) => void;
}
/**
 * Build cookie helpers with an injected base domain and browser. Production
 * cookies are shared across tenant subdomains; localhost omits the domain
 * attribute and should use a local wildcard domain such as `lvh.me` when
 * cross-subdomain browser acceptance is required.
 */
export declare function createCookieUtilities(options?: CookieUtilityOptions): CookieUtilities;
