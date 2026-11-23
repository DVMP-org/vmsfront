"use client";

import { UserPlus } from "lucide-react";

import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Skeleton } from "@/components/ui/Skeleton";
import { roleLabel } from "@/features/workspaces/catalog";
import {
  ACCESS_LEVELS,
  accessLevelFor,
  type HouseholdAccessLevel,
  type HouseholdMember,
} from "../api";
import { SettingsCard } from "./SettingsPrimitives";

export function HouseholdAccessCard({
  members,
  isLoading,
  error,
  isStale,
  onRetry,
  isRetrying,
  canManage,
  onAdd,
  onRemove,
}: {
  members: HouseholdMember[];
  isLoading: boolean;
  error: string | null;
  isStale: boolean;
  onRetry: () => void;
  isRetrying: boolean;
  /** Only a Place administrator may add or remove people. */
  canManage: boolean;
  onAdd: () => void;
  onRemove: (member: HouseholdMember) => void;
}) {
  return (
    <SettingsCard
      title="Household access"
      description="People in your household who can access this Place."
      action={
        canManage ? (
          <Button onClick={onAdd} className="min-h-11 gap-2">
            <UserPlus aria-hidden="true" className="h-4 w-4" />
            Add household member
          </Button>
        ) : null
      }
      bodyClassName="px-4 pb-2 pt-1 sm:px-5 sm:pb-3"
    >
      {error ? (
        <InlineAlert
          tone={isStale ? "warning" : "danger"}
          title={
            isStale
              ? "Household list could not be refreshed"
              : "Household list could not be loaded"
          }
          action={
            <Button
              variant="outline"
              size="sm"
              className="min-h-11"
              onClick={onRetry}
              isLoading={isRetrying}
            >
              Retry
            </Button>
          }
          className="mb-3"
        >
          {error}
          {isStale ? " Showing the last available household list." : null}
        </InlineAlert>
      ) : null}
      {isLoading ? (
        <div
          className="space-y-3 py-3"
          role="status"
          aria-label="Loading household members"
        >
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex items-center gap-3 py-2">
              <Skeleton className="h-10 w-10 rounded-full" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-4 w-2/5" />
                <Skeleton className="h-3 w-3/5" />
              </div>
              <Skeleton className="h-10 w-20" />
            </div>
          ))}
        </div>
      ) : error && !members.length ? null : !members.length ? (
        <div className="py-6">
          <p className="text-sm font-semibold text-[var(--vms-ink)]">
            No household members yet
          </p>
          <p className="mt-1 max-w-md text-sm text-[var(--vms-ink-muted)]">
            People linked to this Place appear here with the access their
            relationship provides.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-[var(--vms-line)]">
          {members.map((member) => {
            const level = member.access_level ?? accessLevelFor(member.role);
            const name = member.party?.display_name ?? "Household member";
            const role = member.is_super_admin
              ? "Super admin · Full access"
              : `${roleLabel(member.role)} · ${levelLabel(level)}`;
            return (
              <li
                key={member.id}
                className="flex flex-wrap items-center gap-3 py-3 sm:flex-nowrap"
              >
                <Avatar name={name} size="md" tone="ink" decorative />
                <div className="min-w-0 flex-1">
                  <p
                    className="truncate text-sm font-semibold leading-5 text-[var(--vms-ink)]"
                    title={name}
                  >
                    {name}
                  </p>
                  <p className="truncate text-xs text-[var(--vms-ink-muted)]">
                    {role}
                  </p>
                  {member.party?.email ? (
                    <p className="truncate text-xs text-[var(--vms-ink-muted)]">
                      {member.party.email}
                    </p>
                  ) : null}
                </div>
                {canManage && !member.is_super_admin ? (
                  <Button
                    type="button"
                    variant="destructive-outlined"
                    size="sm"
                    className="min-h-11 sm:min-h-9"
                    onClick={() => onRemove(member)}
                  >
                    Remove
                    <span className="sr-only"> {name} from this Place</span>
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </SettingsCard>
  );
}

function levelLabel(level: HouseholdAccessLevel) {
  return ACCESS_LEVELS.find((option) => option.value === level)?.label ?? level;
}
