import Image from "next/image";
import { ClipboardCheck, DoorOpen, Wrench } from "lucide-react";

const records = [
  { icon: DoorOpen, label: "Visitor access", status: "Entry recorded" },
  { icon: Wrench, label: "Property care", status: "Work assigned" },
  {
    icon: ClipboardCheck,
    label: "Site operations",
    status: "Follow-up tracked",
  },
];

export function SiteOperationsStory() {
  return (
    <div
      className="mk-site-story"
      aria-label="Property activity organized in Enfold"
    >
      <Image
        className="mk-site-story-plan"
        src="/images/marketing/site-operations-plan.webp"
        alt="Illustrated site plan with buildings, landscaped paths and marked routes"
        fill
        priority
        sizes="(max-width: 900px) 100vw, 50vw"
      />
      <div className="mk-site-story-label">A site, clearly in view</div>
      <div
        className="mk-site-story-records"
        aria-label="Examples of digital property work records"
      >
        {records.map(({ icon: Icon, label, status }) => (
          <div className="mk-site-story-record" key={label}>
            <span>
              <Icon size={15} aria-hidden="true" />
            </span>
            <div>
              <b>{label}</b>
              <small>{status}</small>
            </div>
            <i aria-hidden="true" />
          </div>
        ))}
      </div>
      <p className="mk-site-story-caption">
        Physical activity, connected to a clear digital record.
      </p>
    </div>
  );
}
