"use client";

import type { ReactNode } from "react";
import Link from "next/link";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import PageLoader from "@/components/ui/PageLoader";
import { useWorkspaceContext } from "@/features/context/use-workspace-context";
import { useAppStore } from "@/store/app-store";

export function DomainModuleBoundary({
  moduleKey,
  moduleLabel,
  children,
}: {
  moduleKey: string;
  moduleLabel: string;
  children: ReactNode;
}) {
  const selectedProperty = useAppStore((state) => state.selectedProperty);
  const context = useWorkspaceContext();

  if (!selectedProperty) return children;

  if (context.isPending) {
    return (
      <PageLoader message={`Loading ${moduleLabel.toLowerCase()} modules…`} />
    );
  }

  if (context.isError) {
    return (
      <InlineAlert
        tone="danger"
        title={`Could not verify ${moduleLabel.toLowerCase()} availability`}
        action={
          <Button variant="outline" size="sm" onClick={() => context.refetch()}>
            Retry
          </Button>
        }
      >
        Check your connection or refresh the selected property context.
      </InlineAlert>
    );
  }

  if (!context.data?.modules.includes(moduleKey)) {
    return <DomainModuleUnavailable moduleLabel={moduleLabel} />;
  }

  return children;
}

export function DomainModuleUnavailable({
  moduleLabel,
}: {
  moduleLabel: string;
}) {
  return (
    <section
      role="alert"
      className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5 sm:p-7"
    >
      <h2 className="text-lg font-semibold">
        {moduleLabel} is unavailable for this property
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--vms-ink-muted)]">
        A property administrator can enable this module in the property
        settings, or choose another property where it is enabled.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button asChild variant="outline">
          <Link href="/admin/properties">Open property settings</Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href="/organization/workspaces">Choose another workspace</Link>
        </Button>
      </div>
    </section>
  );
}
