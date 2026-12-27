"use client";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
    ArrowRight,
    BellRing,
    Plus,
    ReceiptText,
    Wrench,
} from "lucide-react";

import { usePlaceWorkspace } from "./PlaceWorkspaceShell";
import { placeWorkspaceApi } from "./api";
import {
    EmptyRow,
    PlaceRowSkeleton,
    SectionCard,
    StatusPill,
    WorkspaceActionList,
    type WorkspaceActionItem,
    listRowClass,
    surfaceClass,
} from "./ui";
import { domainExperience } from "@/config/domains";
import { GuestStayDashboard } from "@/features/guest-stay/GuestStayDashboard";
import { workspaceSectionAllowed } from "./navigation";
import { accessJourneyApi } from "@/features/access-journey/api";
import { parseApiError } from "@/lib/error-utils";
import { relativeTime } from "@/lib/datetime";
import { cn } from "@/lib/utils";

/**
 * The hospitality guest's home.
 *
 * A hotel guest is not a resident: the desk owns the room, the bill and the
 * stay lifecycle, so this page leads with the stay and the bill and keeps the
 * guest's own decisions — who may visit, what needs fixing, what the hotel is
 * saying — below it. Nothing here offers an action the guest cannot finish.
 */
export function HospitalityGuestOverview() {
    const context = usePlaceWorkspace();
    const { place, party, guest_access_expired, site_timezone } = context;
    const dashboardSections = new Set(
        (domainExperience(context.effective_use_case)?.workspace_dashboard ?? [])
            .filter(({ module }) => context.modules.includes(module))
            .map(({ section }) => section),
    );
    const hasStay = dashboardSections.has("stay");
    const hasAnnouncements = dashboardSections.has("announcements");
    const hasInvitations = dashboardSections.has("invitations");
    const announcements = useQuery({
        queryKey: ["place-announcements", place.id, party.id],
        queryFn: () => placeWorkspaceApi.announcements(place.id),
        enabled: !guest_access_expired && hasAnnouncements,
        retry: false,
    });
    const invitations = useQuery({
        queryKey: ["workspace", "visit-authorizations", place.id, party.id],
        queryFn: () => accessJourneyApi.list(place.id),
        enabled: !guest_access_expired && hasInvitations,
        retry: false,
    });

    const notices = (announcements.data ?? []).slice(0, 3);
    const now = Date.now();
    const terminal = new Set(["cancelled", "revoked", "expired"]);
    const upcoming = (invitations.data?.items ?? [])
        .filter((invitation) => {
            const effective = invitation.display_status ?? invitation.status;
            return (
                !terminal.has(invitation.status) &&
                effective !== "expired" &&
                effective !== "active" &&
                new Date(invitation.valid_to).getTime() >= now
            );
        })
        .sort(
            (left, right) =>
                new Date(left.valid_from).getTime() -
                new Date(right.valid_from).getTime(),
        )
        .slice(0, 3);

    const stayActions: WorkspaceActionItem[] = [];
    if (workspaceSectionAllowed(context, "invitations")) {
        stayActions.push({
            href: `/workspace/${place.id}/invitations`,
            icon: Plus,
            title: "Invite a guest",
            detail: "Give someone access to visit you",
            primary: true,
        });
    }
    if (workspaceSectionAllowed(context, "charges")) {
        stayActions.push({
            href: `/workspace/${place.id}/charges`,
            icon: ReceiptText,
            title: "View your bill",
            detail: "Charges, payments and balance",
        });
    }
    if (workspaceSectionAllowed(context, "maintenance")) {
        stayActions.push({
            href: `/workspace/${place.id}/maintenance`,
            icon: Wrench,
            title: "Report a room issue",
            detail: "Tell the hotel what needs fixing",
        });
    }
    if (workspaceSectionAllowed(context, "announcements")) {
        stayActions.push({
            href: `/workspace/${place.id}/announcements`,
            icon: BellRing,
            title: "Hotel announcements",
            detail: "Notices for guests",
        });
    }

    if (guest_access_expired) {
        return (
            <div className="space-y-4">
                {hasStay ? (
                    <GuestStayDashboard placeId={place.id} siteTimezone={site_timezone} />
                ) : null}
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {hasStay ? (
                <GuestStayDashboard placeId={place.id} siteTimezone={site_timezone} />
            ) : null}

            {stayActions.length ? (
                <SectionCard
                    title="During your stay"
                    description="The things a guest does most, without leaving the workspace."
                >
                    <WorkspaceActionList
                        label="Guest stay tasks"
                        items={stayActions}
                    />
                </SectionCard>
            ) : null}

            <div
                className={
                    hasAnnouncements && hasInvitations
                        ? "grid gap-4 lg:grid-cols-2"
                        : "grid gap-4"
                }
            >
                {hasAnnouncements ? (
                    <SectionCard
                        title="Hotel announcements"
                    actionHref={`/workspace/${place.id}/announcements`}
                    actionLabel="All notices"
                >
                    {announcements.isError && announcements.data ? (
                        <div className="mb-3">
                            <InlineAlert
                                tone="warning"
                                title="Showing the latest available notices"
                                action={
                                    <Button size="sm" variant="outline" onClick={() => void announcements.refetch()}>
                                        Retry
                                    </Button>
                                }
                            >
                                {parseApiError(announcements.error).message}
                            </InlineAlert>
                        </div>
                    ) : null}
                    {announcements.isPending ? (
                        <PlaceRowSkeleton rows={2} />
                    ) : announcements.isError && !announcements.data ? (
                        <p role="alert" className="text-sm text-[var(--vms-danger)]">
                            {parseApiError(announcements.error).message}
                        </p>
                    ) : notices.length ? (
                        <ul>
                            {notices.map((notice) => (
                                <li key={notice.id} className={listRowClass}>
                                    <div className="min-w-0 flex-1">
                                        <p className="break-words text-sm font-semibold text-[var(--vms-ink)]">
                                            {notice.title}
                                        </p>
                                        <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
                                            {relativeTime(notice.published_at)}
                                        </p>
                                    </div>
                                    {notice.priority ? (
                                        <StatusPill status={notice.priority} />
                                    ) : null}
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <EmptyRow
                            icon={BellRing}
                            title="No notices right now"
                            description="Messages from the hotel will appear here."
                        />
                    )}
                </SectionCard>
                ) : null}

                {hasInvitations ? (
                <SectionCard
                    title="Your guest invitations"
                    actionHref={`/workspace/${place.id}/invitations`}
                    actionLabel="All invitations"
                >
                    {invitations.isError && invitations.data ? (
                        <div className="mb-3">
                            <InlineAlert
                                tone="warning"
                                title="Showing the latest available invitations"
                                action={
                                    <Button size="sm" variant="outline" onClick={() => void invitations.refetch()}>
                                        Retry
                                    </Button>
                                }
                            >
                                {parseApiError(invitations.error).message}
                            </InlineAlert>
                        </div>
                    ) : null}
                    {invitations.isPending ? (
                        <PlaceRowSkeleton rows={2} />
                    ) : invitations.isError && !invitations.data ? (
                        <p role="alert" className="text-sm text-[var(--vms-danger)]">
                            {parseApiError(invitations.error).message}
                        </p>
                    ) : upcoming.length ? (
                        <ul>
                            {upcoming.map((invitation) => {
                                const guest = invitation.guests[0];
                                const extra = invitation.guests.length - 1;
                                return (
                                    <li key={invitation.id} className={listRowClass}>
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-semibold text-[var(--vms-ink)]">
                                                {guest?.display_name_snapshot || "Guest"}
                                                {extra > 0 ? (
                                                    <span className="font-normal text-[var(--vms-ink-muted)]">
                                                        {" "}
                                                        +{extra} more
                                                    </span>
                                                ) : null}
                                            </p>
                                            <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
                                                {relativeTime(invitation.valid_from)}
                                            </p>
                                        </div>
                                        <StatusPill status={invitation.status} />
                                    </li>
                                );
                            })}
                        </ul>
                    ) : (
                        <EmptyRow
                            icon={ArrowRight}
                            title="No upcoming guests"
                            description="Invite someone to visit you during your stay."
                            action={
                                <Link
                                    href={`/workspace/${place.id}/invitations`}
                                    className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[var(--vms-action)] underline-offset-4 hover:underline"
                                >
                                    Create an invitation
                                    <ArrowRight aria-hidden className="h-4 w-4" />
                                </Link>
                            }
                        />
                    )}
                </SectionCard>
                ) : null}
            </div>

            <section className={cn(surfaceClass, "px-4 py-3 text-xs text-[var(--vms-ink-muted)]")}>
                Room changes, extensions and checkout are handled by hotel reception.
                Your workspace shows what the desk has recorded.
            </section>
        </div>
    );
}
