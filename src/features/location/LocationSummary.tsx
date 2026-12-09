import { Badge } from "@/components/ui/Badge";
import type { LocationResponse } from "./location";

export function LocationSummary({
  location,
}: {
  location?: LocationResponse | null;
}) {
  if (!location) return null;
  const verified = location.verification_status === "verified";
  const coordinates = location.coordinates;

  return (
    <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
      <Badge variant={verified ? "success" : "warning"}>
        {verified ? "Verified address" : "Unverified address"}
      </Badge>
      {location.source ? (
        <span className="text-xs text-[var(--vms-ink-muted)]">
          Source: {location.source === "here" ? "HERE" : location.source}
        </span>
      ) : null}
      {coordinates ? (
        <span className="text-xs text-[var(--vms-ink-muted)]">
          Coordinates: {Number(coordinates.latitude).toFixed(5)},{" "}
          {Number(coordinates.longitude).toFixed(5)}
        </span>
      ) : null}
    </div>
  );
}
