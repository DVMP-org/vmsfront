import {
  Building,
  Building2,
  DoorOpen,
  FileCheck2,
  Hotel,
  UsersRound,
  WalletCards,
  Wrench,
} from "lucide-react";

const domains = ["Residential", "Commercial", "Hospitality", "Mixed-use"];

const workflows = [
  {
    icon: UsersRound,
    title: "Occupancy",
    detail: "People · places",
    kind: "people",
    tone: "sage",
  },
  {
    icon: DoorOpen,
    title: "Visitor access",
    detail: "Invitations · checkpoints",
    kind: "access",
    tone: "rust",
  },
  {
    icon: FileCheck2,
    title: "Leases",
    detail: "Offers · documents",
    kind: "leases",
    tone: "sand",
  },
  {
    icon: WalletCards,
    title: "Charges",
    detail: "Schedules · payments",
    kind: "charges",
    tone: "charcoal",
  },
  {
    icon: Wrench,
    title: "Maintenance",
    detail: "Requests · resolution",
    kind: "maintenance",
    tone: "sage",
  },
  {
    icon: Hotel,
    title: "Hospitality",
    detail: "Rooms · reservations · stays",
    kind: "hospitality",
    tone: "rust",
  },
];

export function HomeOperationsIllustration() {
  return (
    <div
      className="mk-home-ops-map"
      role="img"
      aria-label="Enfold connects an organization and its residential, commercial, hospitality and mixed-use sites to place workspaces for occupancy, visitor access, leases, charges, maintenance and hospitality stays."
    >
      <div className="mk-home-ops-org">
        <span className="mk-home-ops-org-icon">
          <Building2 size={18} aria-hidden="true" />
        </span>
        <span className="mk-home-ops-org-copy">
          <b>Organization</b>
          <small>Portfolio and shared settings</small>
        </span>
        <span className="mk-home-ops-scope-label">Portfolio</span>
      </div>

      <span className="mk-home-ops-stem" aria-hidden="true" />

      <div className="mk-home-ops-domain-group" aria-hidden="true">
        <span className="mk-home-ops-group-label">Site contexts</span>
        <div className="mk-home-ops-domains">
          {domains.map((domain) => (
            <span className="mk-home-ops-domain" key={domain}>
              <Building size={13} />
              {domain}
            </span>
          ))}
        </div>
      </div>

      <span className="mk-home-ops-stem mk-home-ops-stem-short" aria-hidden="true" />

      <div className="mk-home-ops-place-row" aria-hidden="true">
        <span>
          <DoorOpen size={13} /> Places
        </span>
        <span>
          <UsersRound size={13} /> Role-based workspaces
        </span>
      </div>

      <div className="mk-home-ops-workflows" aria-hidden="true">
        <div className="mk-home-ops-workflows-label">
          <span>Connected workflows</span>
          <i />
        </div>
        <div className="mk-home-ops-grid">
          {workflows.map(({ icon: Icon, title, detail, kind, tone }) => (
            <div className="mk-home-ops-node" data-tone={tone} key={title}>
              <span className="mk-home-ops-node-icon">
                <Icon size={15} />
              </span>
              <span className="mk-home-ops-node-copy">
                <b>{title}</b>
                <small>{detail}</small>
              </span>
              <span className={`mk-home-ops-motif mk-home-ops-motif-${kind}`}>
                <i />
                <i />
                <i />
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
