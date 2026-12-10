import { titleCase } from "@/lib/strings";

/** The cadences the server supports, ordered finest to coarsest. */
export const cadenceOrder = [
  "one_time",
  "daily",
  "weekly",
  "monthly",
  "quarterly",
  "biannual",
  "yearly",
] as const;

const cadenceLabels: Record<string, string> = {
  one_time: "One-off",
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  quarterly: "Quarterly",
  biannual: "Twice yearly",
  yearly: "Yearly",
};

export function cadenceLabel(value?: string | null) {
  if (!value) return "—";
  return cadenceLabels[value] ?? titleCase(value);
}

/**
 * A payer may only acknowledge the same cadence or a coarser one. This mirrors
 * `ChargeService.allowed_cadences`; the server remains the authority.
 */
export function allowedCadences(baseline?: string | null) {
  const index = cadenceOrder.indexOf(
    baseline as (typeof cadenceOrder)[number],
  );
  if (index < 0 || baseline === "one_time") return ["one_time"];
  return cadenceOrder.slice(index).filter((item) => item !== "one_time");
}
