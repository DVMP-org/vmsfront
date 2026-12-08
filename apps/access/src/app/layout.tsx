import type { ReactNode } from "react";
import "@dvmp-org/ui/tokens.css";

export const metadata = {
  title: "Enfold Access",
  description: "Gate, visitor and access-control operations",
};

export default function AccessLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          background: "var(--vms-canvas)",
          color: "var(--vms-ink)",
          fontFamily: "var(--vms-font-interface)",
        }}
      >
        {children}
      </body>
    </html>
  );
}
