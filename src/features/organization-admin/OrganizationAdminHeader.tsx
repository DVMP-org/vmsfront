import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";

export function OrganizationAdminHeader({
  eyebrow,
  title,
  description,
  actions,
  backHref,
  backLabel,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <PageHeader
      eyebrow={
        <span className="inline-flex items-center gap-2">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          {eyebrow}
        </span>
      }
      title={title}
      description={description}
      breadcrumbs={
        backHref ? (
          <Link
            href={backHref}
            className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--vms-ink-muted)] transition-colors hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {backLabel || "Back"}
          </Link>
        ) : null
      }
      secondaryActions={actions}
    />
  );
}
