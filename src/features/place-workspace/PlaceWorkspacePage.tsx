"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Building2,
  FileText,
  History,
  Megaphone,
  ReceiptText,
  Ticket,
  Wrench,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { AccessWorkspace } from "@/features/access-journey/AccessWorkspace";
import { accessJourneyApi } from "@/features/access-journey/api";
import { myChargesApi } from "@/features/charges/my-charges/api";
import { GuestStayBill } from "@/features/guest-stay/GuestStayBill";
import { HospitalityGuestOverview } from "./HospitalityGuestOverview";
import { PlaceSettingsPage } from "@/features/place-settings/PlaceSettingsPage";
import { PlaceDocumentsSection } from "@/features/documents/PlaceDocumentsSection";
import { ProfilePage } from "@/features/profile/ProfilePage";
import { WalletSection } from "@/features/wallet/WalletSection";
import { qualifiedPlaceName, roleLabel } from "@/features/workspaces/catalog";
import { partyPluginSection } from "@/plugins/registry";
import { parseApiError } from "@/lib/error-utils";
import { formatMoney } from "@/lib/currency";
import {
  formatCalendarDate,
  formatDate,
  formatTime,
} from "@/lib/datetime";
import { titleCase } from "@/lib/strings";
import { cn } from "@/lib/utils";
import { domainExperience } from "@/config/domains";
import { cadenceLabel } from "./cadence";
import { announcementPriorityRank } from "./announcements";
import { LeaseSummaryCard } from "./LeaseSummaryCard";
import { LeaseWorkspaceSection } from "./LeaseWorkspaceSection";
import { MovementsSection } from "./MovementsSection";
import { PartyBadgeStrip } from "./PartyBadgeStrip";
import { PlaceAddressLine } from "./PlaceAddressLine";
import { PlaceAnnouncementsSection } from "./PlaceAnnouncementsSection";
import { PlaceChargesSection } from "./PlaceChargesSection";
import { PlaceMaintenanceSection } from "./PlaceMaintenanceSection";
import { PlaceRecentActivity } from "./PlaceRecentActivity";
import { PlaceQuickActions } from "./PlaceQuickActions";
import { VisitorsSection } from "./VisitorsSection";
import { placeWorkspaceApi } from "./api";
import { usePlaceWorkspace } from "./PlaceWorkspaceShell";
import {
  placeWorkspaceNavigation,
  pluginWorkspaceSection,
  workspaceSectionAllowed,
} from "./navigation";
import {
  EmptyRow,
  PageHeading,
  PlaceRowSkeleton,
  StatusPill,
  surfaceClass,
  surfacePad,
} from "./ui";

/** Dismissed announcement ids survive reloads for this Party + Place. */
function readDismissedAnnouncements(key: string): string[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

const initials = (value: string) =>
  value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "V";
/** Friendly bucket label used by the dashboard activity feed. */
const dayBucket = (value: string, timeZone?: string | null) => {
  const target = new Date(value);
  if (Number.isNaN(target.getTime())) return "Earlier";
  const calendarKey = (date: Date) => {
    const parts = new Intl.DateTimeFormat("en-CA", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone: timeZone || undefined,
    }).formatToParts(date);
    const part = (type: string) => parts.find((item) => item.type === type)?.value;
    return `${part("year")}-${part("month")}-${part("day")}`;
  };
  const today = new Date(`${calendarKey(new Date())}T00:00:00Z`).getTime();
  const targetDay = new Date(`${calendarKey(target)}T00:00:00Z`).getTime();
  const diff = Math.round((today - targetDay) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return formatDate(target, timeZone);
};
/** `Starting now`, `in 3 h`, `in 2 days` for the upcoming visits card. */
function visitCountdown(value: string) {
  const diff = new Date(value).getTime() - Date.now();
  if (diff <= 0) return "Starting now";
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 60) return `in ${Math.max(1, minutes)} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `in ${hours} h`;
  const days = Math.floor(hours / 24);
  return `in ${days} day${days === 1 ? "" : "s"}`;
}
const sectionDescription: Record<string, (placeName: string) => string> = {
  overview: (placeName) =>
    `Your Place activity and current priorities at ${placeName}.`,
  invitations: (placeName) =>
    `Create and manage visitor invitations for ${placeName}.`,
  visitors: () => "People on your invitations and the state of their access.",
  movements: () => "Entry and exit activity recorded for your visitors.",
  announcements: (placeName) => `Notices published for ${placeName}.`,
  charges: (placeName) => `Charges and payment records for ${placeName}.`,
  lease: () => "Review your lease, choose a payment cadence and activate it.",
  wallet: () => "Manage your wallet, track activity, and view transaction details.",
  maintenance: () => "Requests you raised and their current progress.",
  documents: (placeName) => `Shared documents and records for ${placeName}.`,
  profile: () => "Your shared identity, contact details and profile photo.",
  settings: (placeName) => `Preferences for ${placeName}.`,
};

const homeDescriptions = {
  residential: (placeName: string) =>
    `Your home, access, charges and services at ${placeName}.`,
  commercial: (placeName: string) =>
    `Your tenancy, access, charges and service requests at ${placeName}.`,
  hospitality: (placeName: string) =>
    `Your stay, bill, access and guest services at ${placeName}.`,
  mixed_use: (placeName: string) =>
    `Your access, account and services for ${placeName}.`,
} as const;

const hospitalityGuestSectionDescription: Record<
  string,
  (placeName: string) => string
> = {
  overview: (placeName) =>
    `Your stay at ${placeName}: status, bill and the services available to you.`,
  invitations: (placeName) => `Invite someone to visit you at ${placeName}.`,
  visitors: () => "People you have invited and the state of their access.",
  movements: () => "Entry and exit activity recorded for your guests.",
  announcements: (placeName) => `Notices for guests staying at ${placeName}.`,
  charges: () => "Your stay bill, charges and payment history.",
  wallet: () => "Manage your wallet, track activity, and view transaction details.",
  maintenance: () => "Report a room issue and follow its progress.",
  profile: () => "Your shared identity and contact details.",
};

export function PlaceWorkspacePage({ section }: { section: string }) {
  const context = usePlaceWorkspace();
  const navigation = placeWorkspaceNavigation(context);
  const pluginSection = pluginWorkspaceSection(context, section);
  const PluginSection = pluginSection
    ? partyPluginSection(pluginSection.plugin, section)
    : null;
  const placeName = qualifiedPlaceName(context.place);
  const isHospitalityGuest =
    context.effective_use_case === "hospitality" &&
    context.relationships.some((item) =>
      ["guest", "guest_of"].includes(item.role),
    );
  const stayPlaceName = context.place.site_name || placeName;
  const title =
    pluginSection?.label ??
    navigation
      .flatMap((group) => group.items)
      .find(
        (item) =>
          item.href.split("/").at(-1) === section ||
          (section === "overview" &&
            item.href === `/workspace/${context.place.id}`),
      )?.label ?? "Workspace";
  if (!workspaceSectionAllowed(context, section))
    return (
      <div className={cn(surfaceClass, surfacePad)}>
        <EmptyRow
          icon={Building2}
          title="Page unavailable"
          description="This page is not available for your Place relationship or the modules enabled at this property."
          action={
            <Button asChild variant="outline" className="mt-2">
              <Link href={`/workspace/${context.place.id}`}>
                Back to overview
              </Link>
            </Button>
          }
        />
      </div>
    );
  const relationship = context.relationships[0];
  return (
    <div className="space-y-5">
      <PageHeading
        eyebrow={
          isHospitalityGuest
            ? `Your stay · ${stayPlaceName}`
            : section === "overview" && context.place.site_name
              ? `${context.place.site_name} · ${context.place.name}`
              : context.place.name
        }
        title={title}
        description={
          section === "overview"
            ? isHospitalityGuest
              ? hospitalityGuestSectionDescription.overview(stayPlaceName)
              : homeDescriptions[context.effective_use_case](
                  context.place.site_name || placeName,
                )
            : (isHospitalityGuest
                ? hospitalityGuestSectionDescription[section]
                : sectionDescription[section])?.(stayPlaceName) ?? undefined
        }
      />
      {section === "overview" &&
        (isHospitalityGuest ? <HospitalityGuestOverview /> : <Overview />)}
      {section === "invitations" && (
        <AccessWorkspace
          relationship={relationship}
          partyName={context.party.display_name}
          partyEmail={context.party.email}
          siteId={context.site_id}
        />
      )}
      {section === "visitors" && <Visitors />}
      {section === "movements" && <Movements />}
      {section === "announcements" && <PlaceAnnouncementsSection />}
      {section === "charges" &&
        (isHospitalityGuest ? (
          <GuestStayBill
            placeId={context.place.id}
            siteTimezone={context.site_timezone}
          />
        ) : (
          <PlaceChargesSection />
        ))}
      {section === "maintenance" && <PlaceMaintenanceSection />}
      {section === "lease" && (
        <LeaseWorkspaceSection
          placeId={context.place.id}
          partyId={context.party.id}
        />
      )}
      {section === "documents" && (
        <PlaceDocumentsSection placeId={context.place.id} />
      )}
      {section === "wallet" && <WalletSection />}
      {section === "profile" && (
        <ProfilePage audience={isHospitalityGuest ? "guest" : "resident"} />
      )}
      {section === "settings" && <PlaceSettingsPage />}
      {PluginSection ? <PluginSection /> : null}
    </div>
  );
}
function Overview() {
  const context = usePlaceWorkspace();
  const { place, party } = context;
  const dashboardSections = new Set(
    (domainExperience(context.effective_use_case)?.workspace_dashboard ?? [])
      .filter(({ module }) => context.modules.includes(module))
      .map(({ section }) => section),
  );
  const hasAccess = dashboardSections.has("invitations");
  const hasCharges = dashboardSections.has("charges");
  const hasMaintenance = dashboardSections.has("maintenance");
  const hasAnnouncements = dashboardSections.has("announcements");
  const hasLeases = context.modules.includes("leases");
  const dismissedKey = `vms.announcements.dismissed.${party.id}.${place.id}`;
  const [dismissedAlerts, setDismissedAlerts] = useState<string[]>([]);
  // Load after hydration so the server and first client render agree.
  useEffect(() => {
    setDismissedAlerts(readDismissedAnnouncements(dismissedKey));
  }, [dismissedKey]);
  function dismissAnnouncement(id: string) {
    setDismissedAlerts((current) => {
      if (current.includes(id)) return current;
      const next = [...current, id];
      try {
        window.localStorage.setItem(dismissedKey, JSON.stringify(next));
      } catch {
        // Storage can be unavailable; the in-memory dismissal still applies.
      }
      return next;
    });
  }
  const announcements = useQuery({
    queryKey: ["place-announcements", place.id, party.id],
    queryFn: () => placeWorkspaceApi.announcements(place.id),
    enabled: hasAnnouncements,
    retry: false,
  });
  const charges = useQuery({
    queryKey: ["place-charges", place.id, party.id, 1],
    queryFn: () => placeWorkspaceApi.charges(place.id, 1),
    enabled: hasCharges,
    retry: false,
  });
  const invitations = useQuery({
    queryKey: ["workspace", "visit-authorizations", place.id, party.id],
    queryFn: () => accessJourneyApi.list(place.id),
    enabled: hasAccess,
    retry: false,
  });
  const maintenance = useQuery({
    queryKey: ["place-maintenance", place.id, 1],
    queryFn: () => placeWorkspaceApi.maintenance(place.id, 1),
    enabled: hasMaintenance,
    retry: false,
  });
  const movements = useQuery({
    queryKey: ["place-movements", place.id, party.id, 1],
    queryFn: () => placeWorkspaceApi.movements(place.id, 1),
    enabled: hasAccess,
    retry: false,
  });
  const alerts = useMemo(
    () =>
      [...(hasAnnouncements ? announcements.data ?? [] : [])]
        .filter((item) => !dismissedAlerts.includes(item.id))
        .sort((left, right) => {
          const rank =
            announcementPriorityRank(right.priority) -
            announcementPriorityRank(left.priority);
          if (rank !== 0) return rank;
          return (
            new Date(right.published_at).getTime() -
            new Date(left.published_at).getTime()
          );
        })
        .slice(0, 3),
    [announcements.data, dismissedAlerts, hasAnnouncements],
  );
  const upcoming = useMemo(() => {
    const now = Date.now();
    const terminal = new Set(["cancelled", "revoked", "expired"]);
    return (invitations.data?.items ?? [])
      .filter((item) => {
        // Approval status is not the signal: a visitor who is already on site
        // is excluded, and only visits with time left are "upcoming".
        const effective = item.display_status ?? item.status;
        if (terminal.has(item.status) || effective === "expired") return false;
        if (effective === "active") return false;
        return new Date(item.valid_to).getTime() >= now;
      })
      .sort(
        (left, right) =>
          new Date(left.valid_from).getTime() -
          new Date(right.valid_from).getTime(),
      )
      .slice(0, 3);
  }, [invitations.data]);
  // A request the party has closed stays out of the dashboard for good.
  const requests = (maintenance.data?.items ?? [])
    .filter((item) => item.status !== "closed")
    .slice(0, 2);
  const openCharges = useMemo(
    () =>
      (charges.data?.items ?? [])
        .filter(
          (item) =>
            item.is_mine !== false &&
            Number(item.balance) > 0 &&
            item.status !== "void",
        )
        .sort(
          (left, right) =>
            new Date(left.due_date).getTime() -
            new Date(right.due_date).getTime(),
        ),
    [charges.data],
  );
  const nextDue = openCharges[0];
  const payNext = useMutation({
    mutationFn: myChargesApi.pay,
    onSuccess: (checkout) => window.location.assign(checkout.authorization_url),
  });
  const activity = useMemo(() => {
    const entries = [
      ...(hasAccess ? (movements.data?.items ?? []) : [])
        .slice(0, 3)
        .map((item) => ({
          id: `movement-${item.id}`,
          icon: History,
          title: `${item.person_name ?? "Visitor"} · ${
            item.direction === "entry" ? "entry" : "exit"
          } ${item.outcome}`,
          meta: `${item.gate_name} · ${titleCase(item.reason_code)}`,
          when: item.occurred_at,
          href: `/workspace/${place.id}/movements/${encodeURIComponent(item.subject_key ?? item.id)}`,
          tone: (item.outcome === "allowed" ? "success" : "danger") as
            "success" | "danger",
        })),
      ...(hasCharges ? (charges.data?.items ?? []) : [])
        .slice(0, 2)
        .map((item) => ({
          id: `charge-${item.id}`,
          icon: ReceiptText,
          title: `Charge due — ${item.title}`,
          meta: `${formatMoney(item.balance, item.currency)} ${
            Number(item.balance) > 0 ? "outstanding" : "settled"
          }`,
          when: item.due_date,
          href: `/workspace/${place.id}/charges?charges_definition=${encodeURIComponent(item.definition_id ?? "")}&charge=${encodeURIComponent(item.id)}`,
          tone: (Number(item.balance) > 0 ? "warning" : "success") as
            "warning" | "success",
        })),
      ...(hasAccess ? (invitations.data?.items ?? []) : [])
        .slice(0, 2)
        .map((item) => ({
          id: `invitation-${item.id}`,
          icon: Ticket,
          title: `Invitation for ${
            item.guests[0]?.display_name_snapshot ?? "a visitor"
          }`,
          meta: `Invitation · ${titleCase(item.status)}`,
          when: item.requested_at,
          href: `/workspace/${place.id}/invitations?invitation=${encodeURIComponent(item.id)}`,
          tone: "info" as const,
        })),
      ...(hasMaintenance ? (maintenance.data?.items ?? []) : [])
        .slice(0, 2)
        .map((item) => ({
          id: `maintenance-${item.id}`,
          icon: Wrench,
          title: `Maintenance request — ${item.title}`,
          meta: `Request · ${titleCase(item.status)}`,
          when: item.created_at,
          href: `/workspace/${place.id}/maintenance?maintenance_id=${encodeURIComponent(item.id)}`,
          tone: "warning" as const,
        })),
    ];
    return entries
      .filter((entry) => Boolean(entry.when))
      .sort(
        (left, right) =>
          new Date(right.when).getTime() - new Date(left.when).getTime(),
      )
      .slice(0, 6);
  }, [
    charges.data,
    hasAccess,
    hasCharges,
    hasMaintenance,
    invitations.data,
    maintenance.data,
    movements.data,
    place.id,
  ]);
  const roleNames = Array.from(
    new Set(context.relationships.map((item) => roleLabel(item.role))),
  );
  const quickActions = [
    ...(workspaceSectionAllowed(context, "invitations")
      ? [
          {
            href: `/workspace/${place.id}/invitations`,
            icon: Users,
            title: "Invite visitor",
            detail: "Share access to your Place",
          },
        ]
      : []),
    ...(workspaceSectionAllowed(context, "charges")
      ? [{ href: `/workspace/${place.id}/charges`, icon: ReceiptText, title: "Pay charges", detail: "View and settle your charges" }]
      : []),
    ...(workspaceSectionAllowed(context, "maintenance")
      ? [
          {
            href: `/workspace/${place.id}/maintenance`,
            icon: Wrench,
            title:
              context.effective_use_case === "hospitality"
                ? "Report a room issue"
                : context.effective_use_case === "commercial"
                  ? "Request service"
                  : "Request maintenance",
            detail: "Report an issue and track it",
          },
        ]
      : []),
    ...(workspaceSectionAllowed(context, "documents")
      ? [{ href: `/workspace/${place.id}/documents`, icon: FileText, title: "View documents", detail: "Access important files" }]
      : []),
  ];
  const hasActivity = hasAccess || hasCharges || hasMaintenance;
  const activityLoading =
    (hasAccess && (movements.isPending || invitations.isPending)) ||
    (hasCharges && charges.isPending) ||
    (hasMaintenance && maintenance.isPending);
  const dashboardSources = [
    ...(hasAnnouncements
      ? [{ label: "Announcements", query: announcements }]
      : []),
    ...(hasCharges ? [{ label: "Charges", query: charges }] : []),
    ...(hasAccess
      ? [
          { label: "Invitations", query: invitations },
          { label: "Access activity", query: movements },
        ]
      : []),
    ...(hasMaintenance
      ? [{ label: "Maintenance", query: maintenance }]
      : []),
  ];
  const failedDashboardSources = dashboardSources.filter(
    ({ query }) => query.isError,
  );
  const failedActivitySources = failedDashboardSources.filter(
    ({ label }) => label !== "Announcements",
  );
  const activityHref = hasAccess
    ? `/workspace/${place.id}/movements`
    : hasMaintenance
      ? `/workspace/${place.id}/maintenance`
      : `/workspace/${place.id}/charges`;

  return (
    <div className="space-y-5">
      {failedDashboardSources.length ? (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--vms-warning-accent)] bg-[var(--vms-warning-subtle)] px-4 py-3 text-sm">
          <p>Some dashboard information could not be refreshed. Affected: {failedDashboardSources.map(({ label }) => label).join(", ")}.</p>
          <Button size="sm" variant="outline" onClick={() => void Promise.all(failedDashboardSources.map(({ query }) => query.refetch()))}>Retry failed sections</Button>
        </div>
      ) : null}

      <section aria-label="Your Place and next payment" className="grid overflow-hidden rounded-2xl border border-[var(--vms-line)] bg-white shadow-sm lg:grid-cols-[minmax(0,1.55fr)_minmax(250px,0.9fr)]">
        <div className="min-w-0 px-5 py-6 sm:px-7 lg:my-6 lg:py-0">
          <h2 className="break-words text-[27px] font-semibold leading-tight tracking-[-0.035em] text-[var(--vms-ink)] sm:text-[30px]">{context.place.name}{context.place.site_name ? ` — ${context.place.site_name}` : ""}</h2>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {roleNames.map((role) => <Badge key={role} variant="neutral">{role}</Badge>)}
            <Badge variant="success">Active</Badge>
          </div>
          <PlaceAddressLine placeId={context.place.id} address={context.place.address} />
          <div className="mt-3 flex items-center gap-3">
            <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-xl bg-[var(--vms-surface-subtle)] text-[var(--vms-ink)]"><Building2 className="size-6" /></span>
            <div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--vms-ink-muted)]">Your access badge</p><PartyBadgeStrip /></div>
          </div>
        </div>
        {hasCharges ? (
          <aside className="flex min-w-0 flex-col justify-center border-t border-[var(--vms-line)] px-5 py-6 sm:px-7 lg:my-6 lg:border-l lg:border-t-0 lg:py-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-[var(--vms-ink-muted)]">Next payment</p>
            {charges.isPending ? <PlaceRowSkeleton rows={2} /> : nextDue ? (
              <>
                <p className="mt-3 truncate text-sm font-semibold">{nextDue.title}</p>
                <p className="mt-1 text-[29px] font-bold leading-tight tracking-[-0.035em] tabular-nums">{formatMoney(nextDue.balance, nextDue.currency)}</p>
                <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">Due {formatCalendarDate(nextDue.due_date)}{nextDue.is_recurring ? ` · ${cadenceLabel(nextDue.acknowledged_cadence ?? nextDue.recurrence)} recurring` : ""}</p>
                {nextDue.status === "overdue" ? <p className="mt-1 text-xs font-semibold text-[var(--vms-danger)]">Overdue</p> : null}
                <Button
                  asChild
                  size="md"
                  className="mt-5 w-fit gap-4"
                >
                  <Link
                    href={`/workspace/${place.id}/charges?charges_definition=${encodeURIComponent(nextDue.definition_id ?? "")}&charge=${encodeURIComponent(nextDue.id)}`}
                  >
                    View charge
                    <ArrowRight aria-hidden className="size-4" />
                  </Link>
                </Button>
                {nextDue.can_pay && nextDue.status === "scheduled" ? <button type="button" onClick={() => payNext.mutate(nextDue.id)} disabled={payNext.isPending} className="mt-2 w-fit text-xs font-semibold text-[var(--vms-action)] underline-offset-2 hover:underline disabled:opacity-50">{payNext.isPending ? "Opening checkout…" : "Pay now"}</button> : null}
                {payNext.isError ? <p role="alert" className="mt-2 text-xs text-[var(--vms-danger)]">{parseApiError(payNext.error).message}</p> : null}
                {openCharges.length > 1 ? <Link href={`/workspace/${place.id}/charges`} className="mt-3 w-fit text-xs text-[var(--vms-ink-muted)] underline-offset-2 hover:underline">{openCharges.length - 1} other open {openCharges.length === 2 ? "charge" : "charges"}</Link> : null}
              </>
            ) : <p className="mt-3 text-sm text-[var(--vms-ink-muted)]">{charges.isError ? "Payment details are unavailable." : "Nothing scheduled"}</p>}
          </aside>
        ) : null}
      </section>

      <PlaceQuickActions items={quickActions} />

      <div className={`grid items-start gap-4 ${hasLeases || hasAnnouncements ? "lg:grid-cols-2" : ""}`}>
        {(hasAccess || hasMaintenance) ? (
          <section aria-labelledby="place-coming-up-heading" className="rounded-2xl border border-[var(--vms-line)] bg-white px-5 py-4 shadow-sm sm:px-6">
            <h2 id="place-coming-up-heading" className="text-xl font-semibold tracking-[-0.025em]">Coming up</h2>
            <p className="mt-0.5 text-sm text-[var(--vms-ink-muted)]">Your scheduled visits and open service requests.</p>
            <ul className="mt-3 divide-y divide-[var(--vms-line)]">
              {hasAccess ? (
                <li className="flex min-h-[70px] items-center gap-3 py-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[var(--vms-surface-subtle)] text-[var(--vms-ink-muted)]"><Users aria-hidden className="size-5" /></span>
                  {invitations.isPending ? <PlaceRowSkeleton rows={1} /> : upcoming[0] ? <>
                    <Link href={`/workspace/${place.id}/invitations?invitation=${encodeURIComponent(upcoming[0].id)}`} className="min-w-0 flex-1 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"><span className="block truncate text-sm font-semibold">Visit — {upcoming[0].guests[0]?.display_name_snapshot || "Visitor"}</span><span className="mt-0.5 block text-xs text-[var(--vms-ink-muted)]">{formatDate(upcoming[0].valid_from, context.site_timezone)} · {formatTime(upcoming[0].valid_from, context.site_timezone)}</span></Link><StatusPill status="upcoming" />
                  </> : <Link href={`/workspace/${place.id}/invitations`} className="min-w-0 flex-1 text-sm text-[var(--vms-ink-muted)]">{invitations.isError ? "Visits are unavailable" : "No upcoming visits"}</Link>}
                </li>
              ) : null}
              {hasMaintenance ? (
                <li className="flex min-h-[70px] items-center gap-3 py-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#fff3df] text-[#bd6d13]"><Wrench aria-hidden className="size-5" /></span>
                  {maintenance.isPending ? <PlaceRowSkeleton rows={1} /> : requests[0] ? <>
                    <Link href={`/workspace/${place.id}/maintenance?maintenance_id=${encodeURIComponent(requests[0].id)}`} className="min-w-0 flex-1 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"><span className="block truncate text-sm font-semibold">Maintenance — {requests[0].title}</span><span className="mt-0.5 block text-xs text-[var(--vms-ink-muted)]">Reported {formatDate(requests[0].created_at, context.site_timezone)}</span></Link><StatusPill status={requests[0].status} />
                  </> : <Link href={`/workspace/${place.id}/maintenance`} className="min-w-0 flex-1 text-sm text-[var(--vms-ink-muted)]">{maintenance.isError ? "Requests are unavailable" : "No open requests"}</Link>}
                </li>
              ) : null}
            </ul>
          </section>
        ) : null}
        <div className="space-y-3">
          {hasLeases ? (
            <div id="place-home-agreement">
              <LeaseSummaryCard placeId={place.id} partyId={party.id} />
            </div>
          ) : null}
          {hasAnnouncements ? (
            <section aria-labelledby="place-latest-notice-heading" className="rounded-2xl border border-[var(--vms-line)] bg-white px-5 py-4 shadow-sm sm:px-6">
              <div className="flex items-center gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--vms-coral-soft)] text-[#f05235]"><Megaphone aria-hidden className="size-5" /></span>
                <div className="min-w-0 flex-1"><h2 id="place-latest-notice-heading" className="text-sm font-semibold">Latest notice</h2><p className="mt-0.5 truncate text-xs text-[var(--vms-ink-muted)]">{announcements.isPending ? "Loading notices…" : alerts[0]?.title ?? (announcements.isError ? "Notices are unavailable" : "No new notices")}</p></div>
                {alerts[0] ? <><span className="hidden shrink-0 text-xs text-[var(--vms-ink-muted)] sm:inline">{formatDate(alerts[0].published_at, context.site_timezone)}</span><Link href={`/workspace/${place.id}/announcements`} aria-label={`View notice: ${alerts[0].title}`} className="rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"><ArrowRight aria-hidden className="size-4" /></Link><button type="button" aria-label={`Dismiss notice: ${alerts[0].title}`} onClick={() => dismissAnnouncement(alerts[0].id)} className="rounded-sm text-xs text-[var(--vms-ink-muted)] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]">Dismiss</button></> : null}
              </div>
              {alerts.length > 1 ? <Link href={`/workspace/${place.id}/announcements`} className="ml-14 text-xs text-[var(--vms-ink-muted)] underline-offset-2 hover:underline">{alerts.length - 1} more {alerts.length === 2 ? "notice" : "notices"}</Link> : null}
            </section>
          ) : null}
        </div>
      </div>

      <PlaceRecentActivity
        entries={activity}
        isLoading={activityLoading}
        hasActivity={hasActivity}
        activityHref={activityHref}
        hasFailedSources={failedActivitySources.length > 0}
        siteTimezone={context.site_timezone}
      />
    </div>
  );
}
function Visitors() {
  return <VisitorsSection />;
}
function Movements() {
  return <MovementsSection />;
}
