import type { ReactNode } from "react";
import { BriefcaseBusiness } from "lucide-react";

import { CheckpointConsole } from "@/features/checkpoints/CheckpointConsolePage";

import type { StaffMovementLogScope } from "../lib";
import { StaffMovementLog } from "./StaffMovementLog";

export function StaffCheckpointSection({
  siteId,
  movementLogScope,
  timeZone = null,
  checkpointConsole,
  showMovementLog = true,
}: {
  siteId: string;
  movementLogScope: StaffMovementLogScope;
  timeZone?: string | null;
  checkpointConsole?: ReactNode;
  showMovementLog?: boolean;
}) {
  return (
    <section
      id="staff-checkpoint"
      className="scroll-mt-24 space-y-6"
      aria-labelledby="staff-checkpoint-heading"
    >
      <div>
        <h2
          id="staff-checkpoint-heading"
          className="flex items-center gap-2 text-lg font-semibold"
        >
          <BriefcaseBusiness className="h-5 w-5" aria-hidden="true" />
          Checkpoint operations
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-[var(--vms-ink-muted)]">
          Record entries and exits at your assigned checkpoint and review the
          movement visible to your role.
        </p>
      </div>
      {checkpointConsole ?? <CheckpointConsole staffMode />}
      {showMovementLog ? (
        <StaffMovementLog
          siteId={siteId}
          scope={movementLogScope}
          timeZone={timeZone}
        />
      ) : null}
    </section>
  );
}
