"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

/** Announces client-side route changes for screen reader users. */
export function RouteAnnouncer() {
  const pathname = usePathname();
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!pathname) return;
    const title = document.title.trim();
    setMessage(title ? `Navigated to ${title}` : "Page loaded");
  }, [pathname]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="sr-only"
    >
      {message}
    </div>
  );
}
