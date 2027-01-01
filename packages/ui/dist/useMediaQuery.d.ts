/**
 * Track a CSS media query in React. Used by the DataTable to render compact
 * pagination below 480px and to close the mobile filter drawer once the
 * viewport returns to a desktop width.
 */
export declare function useMediaQuery(query: string, defaultValue?: boolean): boolean;
