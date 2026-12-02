import type { ReactNode } from "react";

export const documentControlClass =
  "min-h-11 w-full rounded-md border border-[var(--vms-line)] bg-[var(--vms-surface)] px-3 py-2 text-sm text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]";

export function DocumentFormField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1.5 text-sm font-medium">
      <span>{label}</span>
      {children}
    </label>
  );
}
