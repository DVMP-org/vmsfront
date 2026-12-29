"use client";

import {
  Bell,
  Mail,
  MessageCircle,
  MessageSquare,
  Smartphone,
} from "lucide-react";

import { InlineAlert } from "@/components/ui/InlineAlert";
import { Skeleton } from "@/components/ui/Skeleton";
import { Switch } from "@/components/ui/Switch";
import { useAppStore } from "@/store/app-store";
import { useAuthStore } from "@/store/auth-store";
import { parseApiError } from "@/lib/error-utils";
import {
  useNotificationPreferences,
  useSaveNotificationPreference,
} from "./queries";
import { useWebPush } from "./OneSignalWebPush";

const channels = [
  { id: "email", label: "Email", icon: Mail },
  { id: "push", label: "Push notifications", icon: Smartphone },
  { id: "twilio", label: "SMS (Twilio)", icon: MessageSquare },
  { id: "whatsapp", label: "WhatsApp", icon: MessageCircle },
] as const;

const events = [
  {
    id: "visitor_invitation_created",
    label: "Invitation created",
    description: "A visitor invitation was created for your Place or Site.",
  },
  {
    id: "visitor_invitation_revoked",
    label: "Invitation revoked",
    description: "An existing visitor invitation was revoked.",
  },
  {
    id: "visitor_invitation_cancelled",
    label: "Invitation cancelled",
    description: "A visitor invitation was cancelled before use.",
  },
  {
    id: "visitor_checkpoint_entered",
    label: "Visitor entered a checkpoint",
    description:
      "A visitor passed an entry checkpoint on the way to or within the Site.",
  },
  {
    id: "visitor_checkpoint_exited",
    label: "Visitor exited a checkpoint",
    description: "A visitor passed an exit checkpoint.",
  },
  {
    id: "visitor_invitation_sent",
    label: "Invitation sent to me",
    description: "An invitation was sent to an account linked to your email.",
  },
] as const;

export function NotificationPreferencesPanel() {
  const organizationSlug = useAppStore((state) => state.organization?.slug);
  const userId = useAuthStore((state) => state.user?.id);
  const webPush = useWebPush();
  const preferences = useNotificationPreferences(organizationSlug, userId);
  const save = useSaveNotificationPreference(organizationSlug, userId);

  if (!organizationSlug) {
    return (
      <InlineAlert tone="info" title="Choose an organization">
        Notification preferences are saved separately for each organization.
        Select an organization, then return here to manage delivery.
      </InlineAlert>
    );
  }
  if (!userId) {
    return (
      <InlineAlert tone="info" title="Sign in to manage preferences">
        Notification preferences are attached to your signed-in account.
      </InlineAlert>
    );
  }

  if (preferences.isPending && !preferences.data) {
    return (
      <div
        className="space-y-3"
        role="status"
        aria-label="Loading notification preferences"
      >
        {[0, 1, 2].map((item) => (
          <Skeleton key={item} className="h-24 w-full" />
        ))}
      </div>
    );
  }

  if (preferences.isError && !preferences.data) {
    return (
      <InlineAlert
        tone="danger"
        title="Notification preferences could not be loaded"
        action={
          <button
            type="button"
            className="min-h-11 rounded-md border border-[var(--vms-line)] px-3 text-sm font-semibold"
            onClick={() => void preferences.refetch()}
            disabled={preferences.isFetching}
          >
            Retry
          </button>
        }
      >
        {parseApiError(preferences.error).message}
      </InlineAlert>
    );
  }

  const rows = preferences.data ?? [];
  const isEnabled = (eventType: string, channel: string) =>
    rows.find((row) => row.event_type === eventType && row.channel === channel)
      ?.enabled ?? true;

  return (
    <div className="space-y-5">
      {preferences.isError ? (
        <InlineAlert
          tone="warning"
          title="Showing saved notification preferences"
          action={
            <button
              type="button"
              className="min-h-11 rounded-md border border-[var(--vms-line)] px-3 text-sm font-semibold"
              onClick={() => void preferences.refetch()}
              disabled={preferences.isFetching}
            >
              Retry
            </button>
          }
        >
          The latest refresh failed. Your saved preferences remain available.
        </InlineAlert>
      ) : null}
      <section className="flex flex-col gap-4 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--vms-ink)]">
            <Smartphone aria-hidden="true" className="h-4 w-4" />
            This browser
          </h2>
          <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
            {webPush.state === "subscribed"
              ? "This browser is subscribed to push notifications."
              : webPush.state === "unavailable"
                ? "Push is not configured for this organization, so this browser cannot register."
                : webPush.state === "blocked"
                  ? "Notifications are blocked in browser settings. Allow them for this site, then refresh."
                  : webPush.state === "unsupported"
                    ? "This browser does not support web push notifications."
                    : webPush.state === "error"
                      ? "Push setup failed. Retry after checking your connection."
                      : "Enable browser notifications to receive eligible visitor access updates."}
          </p>
        </div>
        {webPush.state !== "subscribed" &&
        webPush.state !== "unavailable" &&
        webPush.state !== "blocked" &&
        webPush.state !== "unsupported" ? (
          <button
            type="button"
            className="min-h-11 shrink-0 rounded-md bg-[var(--vms-ink)] px-4 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-60"
            onClick={() => void webPush.requestPermission()}
            disabled={webPush.requesting || webPush.state === "checking"}
          >
            {webPush.requesting
              ? "Enabling…"
              : webPush.state === "error"
                ? "Try again"
                : "Enable browser notifications"}
          </button>
        ) : null}
      </section>
      <section className="overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
        <div className="border-b border-[var(--vms-line)] px-5 py-4">
          <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--vms-ink)]">
            <Bell aria-hidden="true" className="h-4 w-4" />
            Visitor access updates
          </h2>
          <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
            Choose which optional channels can reach you. SMS and WhatsApp
            preferences apply when your Organization sends through those
            channels. When a policy enables push, an in-app copy is also kept in
            your inbox.
          </p>
        </div>
        <div className="divide-y divide-[var(--vms-line)]">
          {events.map((event) => (
            <div
              key={event.id}
              className="flex flex-col gap-4 px-5 py-4 md:flex-row md:items-center md:justify-between"
            >
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-[var(--vms-ink)]">
                  {event.label}
                </h3>
                <p className="mt-1 text-xs leading-5 text-[var(--vms-ink-muted)]">
                  {event.description}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-x-5 gap-y-3">
                {channels.map((channel) => {
                  const Icon = channel.icon;
                  const label = `${event.label}: ${channel.label}`;
                  const pending =
                    save.isPending &&
                    save.variables?.event_type === event.id &&
                    save.variables?.channel === channel.id;
                  return (
                    <div key={channel.id} className="flex items-center gap-2">
                      <Icon
                        aria-hidden="true"
                        className="h-4 w-4 text-[var(--vms-ink-muted)]"
                      />
                      <Switch
                        id={`notification-${event.id}-${channel.id}`}
                        label={label}
                        checked={isEnabled(event.id, channel.id)}
                        disabled={save.isPending}
                        onChange={(enabled) =>
                          save.mutate({
                            event_type: event.id,
                            channel: channel.id,
                            enabled,
                          })
                        }
                      />
                      {pending ? (
                        <span className="sr-only">Saving {channel.label}</span>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>
      {save.isError ? (
        <InlineAlert tone="danger" title="Preference was not saved">
          {parseApiError(save.error).message}
        </InlineAlert>
      ) : null}
      {save.isSuccess ? (
        <p role="status" className="text-sm text-[var(--vms-success)]">
          Notification preference saved.
        </p>
      ) : null}
      <p className="text-xs leading-5 text-[var(--vms-ink-muted)]">
        Site and Organization notification rules may require certain operational
        alerts. Required alerts can’t be disabled here.
      </p>
    </div>
  );
}
