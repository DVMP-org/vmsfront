"use client";

import { useMemo, useState } from "react";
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
import { parseApiError } from "@/lib/error-utils";
import { useNotificationPolicies, useSaveNotificationPolicy } from "./queries";

const channels = [
  { id: "database", label: "In-app inbox", icon: Bell },
  { id: "email", label: "Email", icon: Mail },
  { id: "push", label: "OneSignal push", icon: Smartphone },
  { id: "twilio", label: "SMS (Twilio)", icon: MessageSquare },
  { id: "whatsapp", label: "WhatsApp", icon: MessageCircle },
] as const;

const events = [
  {
    id: "visitor_invitation_created",
    label: "Invitation created",
    defaultChannels: ["database", "email", "push"],
  },
  {
    id: "visitor_invitation_revoked",
    label: "Invitation revoked",
    defaultChannels: ["database", "email", "push"],
  },
  {
    id: "visitor_invitation_cancelled",
    label: "Invitation cancelled",
    defaultChannels: ["database", "email", "push"],
  },
  {
    id: "visitor_invitation_sent",
    label: "Invitation sent to a guest",
    defaultChannels: ["email"],
  },
  {
    id: "visitor_checkpoint_entered",
    label: "Visitor entered a checkpoint",
    defaultChannels: ["database", "push"],
  },
  {
    id: "visitor_checkpoint_exited",
    label: "Visitor exited a checkpoint",
    defaultChannels: ["database", "push"],
  },
] as const;

type EventId = (typeof events)[number]["id"];
type Draft = { required: boolean; channels: string[] };

export function OrganizationNotificationPolicies() {
  const organizationSlug = useAppStore((state) => state.organization?.slug);
  const policies = useNotificationPolicies(organizationSlug);
  const save = useSaveNotificationPolicy(organizationSlug);
  const activePolicies = useMemo(
    () =>
      new Map(
        (policies.data ?? [])
          .filter((policy) => policy.active && policy.site_id === null)
          .map((policy) => [policy.event_type, policy]),
      ),
    [policies.data],
  );
  const [drafts, setDrafts] = useState<Partial<Record<EventId, Draft>>>({});

  if (!organizationSlug) {
    return (
      <InlineAlert tone="info" title="Choose an organization">
        Organization notification policies are managed separately for each
        organization.
      </InlineAlert>
    );
  }
  if (policies.isPending) {
    return (
      <div
        className="space-y-3"
        role="status"
        aria-label="Loading notification policies"
      >
        {[0, 1, 2].map((item) => (
          <Skeleton key={item} className="h-40 w-full" />
        ))}
      </div>
    );
  }
  if (policies.isError) {
    return (
      <InlineAlert
        tone="danger"
        title="Organization notification policies could not be loaded"
        action={
          <button
            type="button"
            className="min-h-11 rounded-md border border-[var(--vms-line)] px-3 text-sm font-semibold"
            onClick={() => void policies.refetch()}
            disabled={policies.isFetching}
          >
            Retry
          </button>
        }
      >
        {parseApiError(policies.error).message}
      </InlineAlert>
    );
  }

  const setDraft = (eventId: EventId, update: Partial<Draft>) => {
    const existing = activePolicies.get(eventId);
    const defaults = events.find(
      (item) => item.id === eventId,
    )!.defaultChannels;
    setDrafts((current) => ({
      ...current,
      [eventId]: {
        required: current[eventId]?.required ?? existing?.required ?? false,
        channels: current[eventId]?.channels ??
          existing?.channels ?? [...defaults],
        ...update,
      },
    }));
  };

  return (
    <div className="space-y-4">
      <div className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-4 text-sm leading-6 text-[var(--vms-ink-muted)]">
        These Organization defaults select delivery channels. SMS and WhatsApp
        require their Organization integrations to be enabled and configured. A
        Site-specific policy can override the channel set; Site notification
        settings can also suppress visitor-arrival alerts. User opt-outs apply
        to optional channels, while required Organization alerts cannot be opted
        out of.
      </div>
      {events.map((event) => {
        const policy = activePolicies.get(event.id);
        const draft = drafts[event.id];
        const selectedChannels = draft?.channels ??
          policy?.channels ?? [...event.defaultChannels];
        const required = draft?.required ?? policy?.required ?? false;
        const saving =
          save.isPending && save.variables?.event_type === event.id;
        return (
          <section
            key={event.id}
            className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[var(--vms-ink)]">
                  {event.label}
                </h2>
                <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                  {policy
                    ? `Organization policy v${policy.version}`
                    : "Using event defaults until you save an Organization policy."}
                </p>
              </div>
              <button
                type="button"
                className="min-h-11 rounded-md bg-[var(--vms-ink)] px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                disabled={saving}
                onClick={() =>
                  save.mutate({
                    site_id: null,
                    event_type: event.id,
                    required,
                    channels: selectedChannels,
                    recipient_roles: policy?.recipient_roles ?? [],
                    template: policy?.template ?? {},
                    schedule: policy?.schedule ?? {},
                  })
                }
              >
                {saving ? "Saving…" : "Save policy"}
              </button>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
              {channels.map((channel) => {
                const Icon = channel.icon;
                const checked = selectedChannels.includes(channel.id);
                return (
                  <div
                    key={channel.id}
                    className="flex min-h-12 items-center justify-between gap-3 rounded-md border border-[var(--vms-line)] px-3 py-2"
                  >
                    <span className="flex items-center gap-2 text-sm font-medium text-[var(--vms-ink)]">
                      <Icon
                        aria-hidden="true"
                        className="h-4 w-4 text-[var(--vms-ink-muted)]"
                      />
                      {channel.label}
                    </span>
                    <Switch
                      label={`${event.label}: ${channel.label}`}
                      checked={checked}
                      disabled={
                        saving || (checked && selectedChannels.length === 1)
                      }
                      onChange={(enabled) =>
                        setDraft(event.id, {
                          channels: enabled
                            ? [...selectedChannels, channel.id]
                            : selectedChannels.filter(
                                (item) => item !== channel.id,
                              ),
                        })
                      }
                    />
                  </div>
                );
              })}
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-[var(--vms-line)] pt-4">
              <div>
                <h3 className="text-sm font-semibold text-[var(--vms-ink)]">
                  Required notification
                </h3>
                <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                  User channel preferences cannot suppress this event.
                </p>
              </div>
              <Switch
                label={`${event.label}: required notification`}
                checked={required}
                disabled={saving}
                onChange={(enabled) =>
                  setDraft(event.id, { required: enabled })
                }
              />
            </div>
          </section>
        );
      })}
      {save.isError ? (
        <InlineAlert tone="danger" title="Notification policy was not saved">
          {parseApiError(save.error).message}
        </InlineAlert>
      ) : null}
      {save.isSuccess ? (
        <p role="status" className="text-sm text-[var(--vms-success)]">
          Notification policy saved.
        </p>
      ) : null}
    </div>
  );
}
