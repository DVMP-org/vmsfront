export interface ParsedApiError {
    message: string;
    fieldErrors: Record<string, string>;
}
export declare function getApiErrorStatus(error: unknown): number | undefined;
export declare function parseApiError(error: unknown): ParsedApiError;
