import { Suspense } from "react";

import { ContractorDocuments } from "@/features/contractors/components/ContractorDocuments";

export default function ContractorDocumentsPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-dvh bg-[var(--vms-app-bg)] p-6 text-sm text-[var(--vms-ink-muted)]">
          Loading your documents…
        </main>
      }
    >
      <ContractorDocuments />
    </Suspense>
  );
}
