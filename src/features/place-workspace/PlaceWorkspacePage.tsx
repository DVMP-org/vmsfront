"use client";
import { useMemo } from "react";
import Link from "next/link";
import { Building2, PlugZap } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { AccessWorkspace } from "@/features/access-journey/AccessWorkspace";
import { GuestStayBill } from "@/features/guest-stay/GuestStayBill";
import { HospitalityGuestOverview } from "./HospitalityGuestOverview";
import { PlaceOverviewSection } from "./PlaceOverviewSection";
import { PlaceSettingsPage } from "@/features/place-settings/PlaceSettingsPage";
import { PlaceDocumentsSection } from "@/features/documents/PlaceDocumentsSection";
import { ProfilePage } from "@/features/profile/ProfilePage";
import { WalletSection } from "@/features/wallet/WalletSection";
import { qualifiedPlaceName } from "@/features/workspaces/catalog";
import { PluginContributionMount } from "@/features/plugin-contributions/PluginContributionMount";
import { normalizePath } from "@/lib/plugin-utils";
import { cn } from "@/lib/utils";
import { LeaseWorkspaceSection } from "./LeaseWorkspaceSection";
import { MovementsSection } from "./MovementsSection";
import { PlaceAnnouncementsSection } from "./PlaceAnnouncementsSection";
import { PlaceChargesSection } from "./PlaceChargesSection";
import { PlaceMaintenanceSection } from "./PlaceMaintenanceSection";
import { VisitorsSection } from "./VisitorsSection";
import { usePlaceWorkspace } from "./PlaceWorkspaceShell";
import { resolvePartyPluginPage } from "./plugin-pages";
import {
  placeWorkspaceNavigation,
  pluginWorkspaceSection,
  workspaceSectionAllowed,
} from "./navigation";
import { EmptyRow, surfaceClass, surfacePad } from "./ui";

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
  wallet: () =>
    "Manage your wallet, track activity, and view transaction details.",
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
  wallet: () =>
    "Manage your wallet, track activity, and view transaction details.",
  maintenance: () => "Report a room issue and follow its progress.",
  profile: () => "Your shared identity and contact details.",
};

export function PlaceWorkspacePage({ section }: { section: string }) {
  const context = usePlaceWorkspace();
  const navigation = placeWorkspaceNavigation(context);
  const pluginSection = pluginWorkspaceSection(context, section);
  const pluginPage = useMemo(
    () => resolvePartyPluginPage(context, section),
    [context, section],
  );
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
      )?.label ??
    "Workspace";
  if (!workspaceSectionAllowed(context, section))
    return (
      <div className={cn(surfaceClass, surfacePad)}>
        <EmptyRow
          icon={Building2}
          title="Page unavailable"
          description="This page is not available for your Place relationship or the modules enabled at this Site."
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
      <PageHeader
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
            : ((isHospitalityGuest
                ? hospitalityGuestSectionDescription[section]
                : sectionDescription[section])?.(stayPlaceName) ?? undefined)
        }
      />
      {section === "overview" &&
        (isHospitalityGuest ? (
          <HospitalityGuestOverview />
        ) : (
          <PlaceOverviewSection />
        ))}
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
      {pluginPage ? (
        <PluginContributionMount
          Component={pluginPage.Component}
          pluginId={pluginPage.pluginId}
          pluginVersion={pluginPage.pluginVersion}
          pluginPrefix={pluginPage.pluginPrefix}
          operations={pluginPage.operations}
          permissions={pluginPage.permissions}
          scope={pluginPage.scope}
          params={{}}
          pluginHref={(routePath) => {
            const normalized = normalizePath(routePath);
            return normalized
              ? `/workspace/${context.place.id}/${normalized}`
              : `/workspace/${context.place.id}`;
          }}
        />
      ) : pluginSection ? (
        <EmptyRow
          icon={PlugZap}
          title="Plugin page unavailable"
          description="The active plugin release does not bundle a page for this section."
        />
      ) : null}
    </div>
  );
}
function Visitors() {
  return <VisitorsSection />;
}
function Movements() {
  return <MovementsSection />;
}
