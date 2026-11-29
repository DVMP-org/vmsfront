import { useMemo, useState } from "react";
import { humanize } from "@/lib/strings";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { PermissionDictionary } from "@/types";

interface PermissionSelectorProps {
  permissions: PermissionDictionary;
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
  className?: string;
}

interface PermissionGroup {
  resource: string;
  actions: string[];
}

export function PermissionSelector({
  permissions,
  value,
  onChange,
  disabled,
  className,
}: PermissionSelectorProps) {
  const [search, setSearch] = useState("");

  const groups = useMemo<PermissionGroup[]>(() => {
    return Object.entries(permissions || {})
      .map(([resource, actions]) => ({
        resource,
        actions: actions ?? [],
      }))
      .sort((a, b) => a.resource.localeCompare(b.resource));
  }, [permissions]);

  const filteredGroups = useMemo(() => {
    if (!search.trim()) {
      return groups;
    }
    const needle = search.toLowerCase();
    return groups
      .map((group) => {
        const filteredActions = group.actions.filter(
          (action) =>
            action.toLowerCase().includes(needle) ||
            group.resource.toLowerCase().includes(needle),
        );
        return { ...group, actions: filteredActions };
      })
      .filter((group) => group.actions.length > 0);
  }, [groups, search]);

  const selectedSet = useMemo(() => new Set(value), [value]);

  const togglePermission = (permission: string) => {
    if (disabled) return;
    const next = new Set(selectedSet);
    if (next.has(permission)) {
      next.delete(permission);
    } else {
      next.add(permission);
    }
    onChange(Array.from(next));
  };

  const toggleGroup = (resource: string, actions: string[]) => {
    if (disabled) return;
    const next = new Set(selectedSet);
    const dotPermissions = actions.map((action) => `${resource}.${action}`);
    const allSelected = dotPermissions.every((perm) => next.has(perm));
    dotPermissions.forEach((perm) => {
      if (allSelected) {
        next.delete(perm);
      } else {
        next.add(perm);
      }
    });
    onChange(Array.from(next));
  };

  const clearAll = () => {
    if (disabled) return;
    onChange([]);
  };

  const selectVisible = () => {
    if (disabled) return;
    const next = new Set(selectedSet);
    filteredGroups.forEach((group) => {
      group.actions.forEach((action) => {
        next.add(`${group.resource}.${action}`);
      });
    });
    onChange(Array.from(next));
  };

  const visiblePermissionCount = filteredGroups.reduce(
    (count, group) => count + group.actions.length,
    0,
  );

  return (
    <div className={className}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <Input
          type="search"
          aria-label="Search permissions"
          placeholder="Search resources or actions"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          disabled={disabled}
        />
        <div className="flex flex-wrap items-center gap-2">
          <span
            aria-live="polite"
            className="mr-auto text-xs font-medium text-[var(--vms-ink-muted)] sm:mr-1"
          >
            {value.length} selected
          </span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={clearAll}
            disabled={disabled || value.length === 0}
          >
            Clear selection
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={selectVisible}
            disabled={disabled || visiblePermissionCount === 0}
          >
            {search.trim() ? "Select results" : "Select all"}
          </Button>
        </div>
      </div>

      <div className="mt-4 max-h-[24rem] space-y-3 overflow-y-auto rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-3 sm:p-4">
        {filteredGroups.length === 0 ? (
          <p className="px-1 py-4 text-sm text-[var(--vms-ink-muted)]">
            No permissions match your search.
          </p>
        ) : (
          filteredGroups.map((group) => {
            const dotPermissions = group.actions.map(
              (action) => `${group.resource}.${action}`,
            );
            const selectedCount = dotPermissions.filter((perm) =>
              selectedSet.has(perm),
            ).length;
            const allSelected =
              selectedCount > 0 && selectedCount === dotPermissions.length;
            const resourceId = `permission-group-${group.resource.replace(/[^a-z0-9]+/gi, "-")}`;

            return (
              <section
                key={group.resource}
                aria-labelledby={resourceId}
                className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-3 sm:p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--vms-line)] pb-3">
                  <div>
                    <h3
                      id={resourceId}
                      className="text-sm font-semibold text-[var(--vms-ink)]"
                    >
                      {humanize(group.resource)}
                    </h3>
                    <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
                      {selectedCount} of {dotPermissions.length} selected
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => toggleGroup(group.resource, group.actions)}
                    disabled={disabled}
                    aria-pressed={allSelected}
                    aria-label={`${allSelected ? "Clear" : "Select"} ${search.trim() ? "matching " : ""}${humanize(group.resource)} permissions (${selectedCount} of ${dotPermissions.length} shown selected)`}
                  >
                    {allSelected
                      ? search.trim()
                        ? "Clear shown"
                        : "Clear group"
                      : search.trim()
                        ? "Select shown"
                        : "Select group"}
                  </Button>
                </div>
                <div className="mt-2 grid gap-x-4 gap-y-1 md:grid-cols-2">
                  {group.actions.map((action) => {
                    const permission = `${group.resource}.${action}`;
                    return (
                      <Checkbox
                        key={permission}
                        label={humanize(action)}
                        aria-label={`${humanize(action)} ${humanize(group.resource)}`}
                        checked={selectedSet.has(permission)}
                        onChange={() => togglePermission(permission)}
                        disabled={disabled}
                      />
                    );
                  })}
                </div>
              </section>
            );
          })
        )}
      </div>
    </div>
  );
}
