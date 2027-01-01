"use client";
import { useEffect, useState } from "react";
/**
 * Track a CSS media query in React. Used by the DataTable to render compact
 * pagination below 480px and to close the mobile filter drawer once the
 * viewport returns to a desktop width.
 */
export function useMediaQuery(query, defaultValue = false) {
    const [matches, setMatches] = useState(defaultValue);
    useEffect(() => {
        if (typeof window === "undefined" || !window.matchMedia)
            return;
        const list = window.matchMedia(query);
        const update = () => setMatches(list.matches);
        update();
        list.addEventListener("change", update);
        return () => list.removeEventListener("change", update);
    }, [query]);
    return matches;
}
//# sourceMappingURL=useMediaQuery.js.map