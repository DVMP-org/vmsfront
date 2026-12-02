export declare const RESERVED_SUBDOMAINS: string[];
export interface SubdomainLocation {
    hostname: string;
    protocol: string;
    port: string;
}
export interface SubdomainUtilityOptions {
    baseDomain?: string;
    location?: SubdomainLocation | null;
    reservedSubdomains?: readonly string[];
}
export interface SubdomainUtilities {
    getSubdomain: () => string | null;
    isBaseDomain: () => boolean;
    buildSubdomainUrl: (slug: string, path?: string) => string;
}
export declare function createSubdomainUtilities(options?: SubdomainUtilityOptions): SubdomainUtilities;
