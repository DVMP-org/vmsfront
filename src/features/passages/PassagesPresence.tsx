import type { AccessPresence } from "@/features/checkpoints/api";
import { humanize, initials } from "@/lib/strings";

export function PassagesPresence({
  items,
  total,
}: {
  items: AccessPresence[];
  total?: number;
}) {
  if (!items.length) return null;

  return (
    <section className="movement-presence" aria-label="Currently on site">
      <header>
        <strong>Currently on site</strong>
        <span>{total ?? items.length} people</span>
      </header>
      <ul>
        {items.map((item) => (
          <li
            key={`${item.subject_type}:${item.party_id ?? item.site_employee_id ?? item.person_name}:${item.gate_id ?? "site"}`}
          >
            <span className="movement-avatar">
              {initials(item.person_name)}
            </span>
            <span>
              <strong>{item.person_name}</strong>
              <small>
                {humanize(item.subject_type)} ·{" "}
                {item.gate_name || item.place_name || "Site"}
              </small>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
