"use client";

import Link from "next/link";
import { useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, ArrowUpRight, Check } from "lucide-react";

import { useDialogFocus } from "@/components/ui/useDialogFocus";
import { operatingTypeLabel } from "@/features/organization-workspace/lib";
import { withSite } from "@/lib/site-context";
import { cn } from "@/lib/utils";

import {
  GUIDE_CARD_SURFACE,
  GuideFooter,
  GuideHeader,
  GuideTitle,
} from "./GuideCard";
import { groupCapabilities, type WorkspaceGuide } from "./model";

const SETUP_STEP = 0;
const CAPABILITIES_STEP = 1;
const DONE_STEP = 2;
const TOTAL_STEPS = 3;

const COUNT_WORDS = [
  "No",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
];

function quickStepsLabel(total: number): string {
  const count = COUNT_WORDS[total] ?? String(total);
  return `${count} quick ${total === 1 ? "step" : "steps"}`;
}

export function WorkspaceGuideModal({
  guide,
  initialStep = 0,
  siteId,
  onDismiss,
  onComplete,
  onOpenDestination,
}: {
  guide: WorkspaceGuide;
  initialStep?: number;
  siteId?: string | null;
  /** Skipping or closing keeps the step so a manual reopen continues there. */
  onDismiss: (lastStep: number) => void;
  onComplete: () => void;
  /** Called with the Site-scoped destination when a guide link opens a page. */
  onOpenDestination?: (
    href: string,
    options?: { create?: boolean },
  ) => void;
}) {
  const [step, setStep] = useState(() =>
    Math.min(Math.max(Math.trunc(initialStep), 0), DONE_STEP),
  );
  const panelRef = useRef<HTMLDivElement>(null);
  const generatedId = useId().replace(/:/g, "");
  const titleId = `guide-title-${generatedId}`;
  const descriptionId = `guide-description-${generatedId}`;
  const close = () => onDismiss(step);
  useDialogFocus(true, close, panelRef);

  const allDone = guide.total > 0 && guide.completed >= guide.total;
  const domainLabel = guide.domain ? operatingTypeLabel(guide.domain) : null;
  const destination = (href: string) => withSite(href, siteId);
  const openDestination = (
    href: string,
    options?: { create?: boolean },
  ) => {
    close();
    if (options) {
      onOpenDestination?.(destination(href), options);
    } else {
      onOpenDestination?.(destination(href));
    }
  };
  const nextSetupAction =
    step === SETUP_STEP && guide.workspace.kind === "site"
      ? (guide.steps.find((item) => !item.complete && item.action)?.action ??
        null)
      : null;

  const title =
    step === SETUP_STEP
      ? `Set up ${guide.workspace.label}`
      : step === CAPABILITIES_STEP
        ? `What you can do in ${guide.workspace.label}`
        : allDone
          ? "You're all set"
          : "You're set for now";

  const description =
    step === SETUP_STEP
      ? allDone
        ? `Every setup step for ${guide.workspace.label} is complete.`
        : `${quickStepsLabel(guide.total)}, then you can run day-to-day operations.`
      : step === CAPABILITIES_STEP
        ? domainLabel
          ? `Enabled for this ${domainLabel} workspace.`
          : "What is enabled for this workspace."
        : allDone
          ? `Every setup step for ${guide.workspace.label} is complete.`
          : `${guide.completed} of ${guide.total} setup steps complete for ${guide.workspace.label}.`;

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      data-overlay-root=""
      className="fixed inset-0 z-50 flex items-end justify-center px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-[max(0.5rem,env(safe-area-inset-top))] sm:items-center sm:px-4 sm:py-6"
    >
      <div
        className="absolute inset-0 bg-black/40"
        onClick={close}
        aria-hidden="true"
      />
      <section
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
        className={cn(
          GUIDE_CARD_SURFACE,
          "relative flex max-h-[min(94dvh,42rem)] w-full max-w-md flex-col overflow-hidden",
        )}
      >
        <GuideHeader step={step} total={TOTAL_STEPS} onClose={close} />

        <GuideTitle
          titleId={titleId}
          descriptionId={descriptionId}
          title={title}
          description={description}
        />

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-1 sm:px-6">
          {step === SETUP_STEP ? (
            <SetupChecklist
              guide={guide}
              destination={destination}
              onOpen={(href) =>
                openDestination(href, {
                  create: guide.workspace.kind === "site",
                })
              }
              onShowCapabilities={() => setStep(CAPABILITIES_STEP)}
            />
          ) : null}
          {step === CAPABILITIES_STEP ? (
            <CapabilityList
              guide={guide}
              domainLabel={domainLabel}
              destination={destination}
              onOpen={openDestination}
            />
          ) : null}
          {step === DONE_STEP ? (
            <div className="space-y-3 text-sm leading-6 text-[var(--vms-ink-muted)]">
              <p>
                {allDone
                  ? "Nothing is left on the setup list."
                  : "You can pick up the remaining steps whenever you are ready."}
              </p>
              <p>
                Reopen this guide from{" "}
                <span className="font-medium text-[var(--vms-ink)]">
                  Workspace guide
                </span>{" "}
                in the sidebar.
              </p>
            </div>
          ) : null}
        </div>

        <GuideFooter
          skipLabel={
            step < DONE_STEP
              ? step === SETUP_STEP
                ? "Skip setup"
                : "Skip guide"
              : null
          }
          onSkip={close}
          onBack={step > SETUP_STEP ? () => setStep(step - 1) : undefined}
          onNext={
            nextSetupAction
              ? () => openDestination(nextSetupAction.href, { create: true })
              : step < DONE_STEP
                ? () => setStep(step + 1)
                : undefined
          }
          nextHref={
            nextSetupAction ? destination(nextSetupAction.href) : undefined
          }
          onDone={onComplete}
          last={step === DONE_STEP}
        />
      </section>
    </div>,
    document.body,
  );
}

function StepCard({
  current,
  complete,
  label,
  children,
}: {
  current: boolean;
  complete: boolean;
  label: ReactNode;
  children: ReactNode;
}) {
  return (
    <li
      aria-current={current ? "step" : undefined}
      className={cn(
        "flex items-start gap-3 rounded-[10px] border p-3.5 transition-colors",
        current
          ? "border-[var(--vms-line-strong)]"
          : "border-[var(--vms-line)]",
      )}
    >
      {label}
      <div className="min-w-0 flex-1">{children}</div>
    </li>
  );
}

function SetupChecklist({
  guide,
  destination,
  onOpen,
  onShowCapabilities,
}: {
  guide: WorkspaceGuide;
  destination: (href: string) => string;
  onOpen: (href: string, options?: { create?: boolean }) => void;
  onShowCapabilities: () => void;
}) {
  if (!guide.steps.length) {
    return (
      <p className="text-sm leading-6 text-[var(--vms-ink-muted)]">
        There are no setup steps for this workspace yet.
      </p>
    );
  }
  return (
    <div className="space-y-4">
      {guide.playbookSummary ? (
        <p className="text-xs leading-5 text-[var(--vms-ink-muted)]">
          {guide.playbookSummary}
        </p>
      ) : null}
      <ol className="space-y-2">
        {guide.steps.map((item, index) => {
          const current = !item.complete && item.key === guide.nextStep;
          const action = item.action;
          return (
            <StepCard
              key={item.key}
              current={current}
              complete={item.complete}
              label={
                <span
                  className={cn(
                    "mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold",
                    item.complete
                      ? "bg-[var(--vms-success-subtle)] text-[var(--vms-success)]"
                      : current
                        ? "bg-[var(--vms-ink)] text-[var(--vms-surface)]"
                        : "bg-[var(--vms-surface-subtle)] text-[var(--vms-ink-muted)]",
                  )}
                >
                  {item.complete ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    index + 1
                  )}
                  {item.complete ? <span className="sr-only">Done</span> : null}
                </span>
              }
            >
              <p
                className={cn(
                  "text-sm font-semibold leading-5",
                  item.complete
                    ? "text-[var(--vms-ink-muted)]"
                    : "text-[var(--vms-ink)]",
                )}
              >
                {item.label}
              </p>
              {item.description ? (
                <p className="mt-0.5 text-xs leading-5 text-[var(--vms-ink-muted)]">
                  {item.description}
                </p>
              ) : null}
              {!item.complete && action ? (
                <Link
                  href={destination(action.href)}
                  onClick={() => onOpen(action.href)}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[var(--vms-ink)] underline decoration-[var(--vms-line-strong)] underline-offset-4 transition-colors hover:decoration-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                >
                  {action.label}
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
              ) : null}
            </StepCard>
          );
        })}
      </ol>
      <button
        type="button"
        onClick={onShowCapabilities}
        className="inline-flex items-center gap-1 text-xs font-medium text-[var(--vms-ink-muted)] underline decoration-[var(--vms-line-strong)] underline-offset-4 transition-colors hover:text-[var(--vms-ink)] hover:decoration-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
      >
        See what this workspace can do
        <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
      </button>
      {guide.operations?.length ? (
        <section aria-labelledby="guide-operations-heading">
          <h3
            id="guide-operations-heading"
            className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]"
          >
            Then run day-to-day operations
          </h3>
          <ul className="space-y-2">
            {guide.operations.map((operation) => (
              <li
                key={operation.key}
                className="rounded-[10px] border border-[var(--vms-line)] p-3"
              >
                <Link
                  href={destination(operation.href)}
                  onClick={() => onOpen(operation.href, { create: true })}
                  className="flex items-start justify-between gap-2 text-sm font-medium leading-5 text-[var(--vms-ink)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                >
                  <span>{operation.label}</span>
                  <ArrowRight
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--vms-ink-muted)]"
                    aria-hidden="true"
                  />
                </Link>
                <p className="mt-1 text-xs leading-5 text-[var(--vms-ink-muted)]">
                  {operation.description}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function CapabilityList({
  guide,
  domainLabel,
  destination,
  onOpen,
}: {
  guide: WorkspaceGuide;
  domainLabel: string | null;
  destination: (href: string) => string;
  onOpen: (href: string) => void;
}) {
  const groups = groupCapabilities(guide.capabilities);
  const offLabels = guide.availableCapabilities.map(
    (capability) => capability.label,
  );

  if (!groups.length) {
    return (
      <p className="text-sm leading-6 text-[var(--vms-ink-muted)]">
        No modules are turned on for this workspace yet.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <section key={group.key} aria-labelledby={`guide-group-${group.key}`}>
          <h3
            id={`guide-group-${group.key}`}
            className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]"
          >
            {group.label}
          </h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {group.capabilities.map((capability) => {
              const content = (
                <>
                  <span className="flex items-start justify-between gap-2 text-sm font-medium leading-5 text-[var(--vms-ink)]">
                    <span>{capability.label}</span>
                    {capability.href ? (
                      <ArrowUpRight
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--vms-ink-muted)]"
                        aria-hidden="true"
                      />
                    ) : null}
                  </span>
                  {capability.description ? (
                    <span className="mt-1 block text-xs leading-5 text-[var(--vms-ink-muted)]">
                      {capability.description}
                    </span>
                  ) : null}
                </>
              );
              return capability.href ? (
                <Link
                  key={capability.key}
                  href={destination(capability.href)}
                  onClick={() => onOpen(capability.href!)}
                  className="block rounded-[10px] border border-[var(--vms-line)] p-3 transition-colors hover:border-[var(--vms-line-strong)] hover:bg-[var(--vms-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                >
                  {content}
                </Link>
              ) : (
                <div
                  key={capability.key}
                  className="rounded-[10px] border border-[var(--vms-line)] p-3"
                >
                  {content}
                </div>
              );
            })}
          </div>
        </section>
      ))}
      {offLabels.length ? (
        <p className="text-xs leading-5 text-[var(--vms-ink-muted)]">
          Available{domainLabel ? ` for ${domainLabel}` : ""} but turned off:{" "}
          {offLabels.join(", ")}.
        </p>
      ) : null}
    </div>
  );
}
