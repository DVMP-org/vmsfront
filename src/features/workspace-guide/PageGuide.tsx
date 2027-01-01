"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";

import {
  GUIDE_CARD_SURFACE,
  GuideFooter,
  GuideHeader,
  GuideTitle,
} from "./GuideCard";
import type { PageGuideSpec } from "./pageGuides";

const CARD_WIDTH = 360;
const VIEWPORT_MARGIN = 16;
const MEASURE_INTERVAL_MS = 200;

function clampIndex(index: number, length: number): number {
  if (length <= 0) return 0;
  return Math.min(Math.max(Math.trunc(index), 0), length - 1);
}

function findVisibleTarget(target: string): HTMLElement | null {
  const selector =
    target === "overlay:form"
      ? '[data-overlay-root] [data-guide-target="overlay:form"], [data-overlay-root] [role="dialog"]'
      : target === "overlay:submit"
        ? '[data-overlay-root] button[type="submit"], [data-overlay-root] input[type="submit"]'
        : `[data-guide-target="${target}"]`;
  const nodes = document.querySelectorAll<HTMLElement>(selector);
  for (const node of nodes) {
    if (
      node.getClientRects().length === 0 ||
      node.closest("[data-guide-card]")
    ) {
      continue;
    }
    const rect = node.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return node;
  }
  return null;
}

function controlForTarget(node: HTMLElement): HTMLElement {
  return node.matches(
    'button, a[href], input, select, textarea, [role="button"]',
  )
    ? node
    : (node.querySelector<HTMLElement>(
        'button, a[href], input, select, textarea, [role="button"]',
      ) ?? node);
}

function isDisabledControl(node: HTMLElement): boolean {
  const control = controlForTarget(node);
  if (
    "disabled" in control &&
    Boolean((control as HTMLButtonElement).disabled)
  ) {
    return true;
  }
  return control.getAttribute("aria-disabled") === "true";
}

function activateTarget(target: string): boolean {
  const node = findVisibleTarget(target);
  if (!node) return false;
  const control = controlForTarget(node);
  if (isDisabledControl(node)) return false;
  control.click();
  return true;
}

/** Tracks the on-page anchor so the spotlight follows loading and scroll. */
function useTargetRect(target: string | null): {
  rect: DOMRect | null;
  stateKey: string;
} {
  const [measured, setMeasured] = useState<{
    rect: DOMRect;
    key: string;
  } | null>(null);

  useEffect(() => {
    setMeasured(null);
    if (!target) return;
    let lastKey = "";
    const measure = () => {
      const node = findVisibleTarget(target);
      const next = node?.getBoundingClientRect() ?? null;
      const key = next
        ? [
            ...[next.top, next.left, next.width, next.height].map(Math.round),
            node && isDisabledControl(node) ? "disabled" : "enabled",
          ].join(",")
        : "";
      if (key === lastKey) return;
      lastKey = key;
      setMeasured(next ? { rect: next, key } : null);
    };
    measure();
    const timer = window.setInterval(measure, MEASURE_INTERVAL_MS);
    const observer = new MutationObserver(measure);
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.clearInterval(timer);
      observer.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [target]);

  return {
    rect: measured?.rect ?? null,
    stateKey: measured?.key ?? "",
  };
}

function cardStyle(rect: DOMRect | null): CSSProperties {
  if (typeof window === "undefined") return {};
  const width = Math.min(
    CARD_WIDTH,
    Math.max(200, window.innerWidth - VIEWPORT_MARGIN * 2),
  );
  const centeredLeft = Math.max(VIEWPORT_MARGIN, (window.innerWidth - width) / 2);
  if (!rect) {
    return { left: centeredLeft, bottom: VIEWPORT_MARGIN, width };
  }
  const rightSide = rect.right + VIEWPORT_MARGIN;
  if (rightSide + width <= window.innerWidth - VIEWPORT_MARGIN) {
    const top = Math.min(
      Math.max(rect.top - 8, VIEWPORT_MARGIN),
      Math.max(VIEWPORT_MARGIN, window.innerHeight - 300),
    );
    return { left: rightSide, top, width };
  }
  const belowTop = rect.bottom + 12;
  if (belowTop + 280 <= window.innerHeight) {
    const left = Math.min(
      Math.max(rect.left, VIEWPORT_MARGIN),
      Math.max(VIEWPORT_MARGIN, window.innerWidth - width - VIEWPORT_MARGIN),
    );
    return { left, top: belowTop, width };
  }
  return { left: centeredLeft, bottom: VIEWPORT_MARGIN, width };
}

/**
 * Per-module page guide. It walks through the page the user is on, anchoring
 * each step to real page controls marked with `data-guide-target`. The card
 * uses the same chrome as the setup wizard and stays non-modal so the page
 * remains usable.
 */
export function PageGuide({
  guide,
  initialStep = 0,
  autoActivate = false,
  onDismiss,
  onComplete,
  onStepChange,
}: {
  guide: PageGuideSpec;
  initialStep?: number;
  /** Opens the initial create control as soon as its target appears. */
  autoActivate?: boolean;
  /** Closed early with Skip or Close; keeps the step for next time. */
  onDismiss: (index: number) => void;
  /** Finished the last step with Done. */
  onComplete: (index: number) => void;
  /** Keeps the host informed of progress when another guide interrupts this one. */
  onStepChange?: (index: number) => void;
}) {
  const steps = guide.steps;
  const [step, setStep] = useState(() => clampIndex(initialStep, steps.length));
  const panelRef = useRef<HTMLElement>(null);
  const autoActivatedRef = useRef(false);
  const onStepChangeRef = useRef(onStepChange);
  const generatedId = useId().replace(/:/g, "");
  const eyebrowId = `guide-module-${generatedId}`;
  const titleId = `guide-page-title-${generatedId}`;
  const descriptionId = `guide-page-description-${generatedId}`;
  const currentIndex = clampIndex(step, steps.length);
  const current = steps[currentIndex];
  const { rect, stateKey } = useTargetRect(current?.target ?? null);
  const close = () => onDismiss(currentIndex);
  const last = currentIndex === steps.length - 1;

  useEffect(() => {
    if (
      !autoActivate ||
      autoActivatedRef.current ||
      !current?.activate ||
      !rect
    ) {
      return;
    }
    if (!activateTarget(current.activate)) return;
    autoActivatedRef.current = true;
    setStep(Math.min(currentIndex + 1, steps.length - 1));
  }, [autoActivate, current, currentIndex, rect, stateKey, steps.length]);

  useEffect(() => {
    onStepChangeRef.current = onStepChange;
  }, [onStepChange]);

  useEffect(() => {
    onStepChangeRef.current?.(currentIndex);
  }, [currentIndex]);

  useEffect(() => {
    const node = panelRef.current;
    if (node && !node.contains(document.activeElement)) {
      node.focus({ preventScroll: true });
    }
  }, [current?.key]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      onDismiss(clampIndex(step, steps.length));
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [step, steps.length, onDismiss]);

  if (!current || typeof document === "undefined") return null;

  return createPortal(
    <>
      {rect ? (
        <div
          aria-hidden="true"
          data-guide-spotlight=""
          className="pointer-events-none fixed z-[100] rounded-[10px] ring-2 ring-[var(--vms-focus)]"
          style={{
            top: rect.top - 4,
            left: rect.left - 4,
            width: rect.width + 8,
            height: rect.height + 8,
            boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.45)",
          }}
        />
      ) : null}
      <section
        ref={panelRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby={`${eyebrowId} ${titleId}`}
        aria-describedby={descriptionId}
        tabIndex={-1}
        data-guide-card=""
        style={cardStyle(rect)}
        className={cn(
          GUIDE_CARD_SURFACE,
          "fixed z-[110] focus:outline-none",
        )}
      >
        <GuideHeader
          step={currentIndex}
          total={steps.length}
          onClose={close}
        />
        <GuideTitle
          eyebrow={guide.title}
          eyebrowId={eyebrowId}
          titleId={titleId}
          descriptionId={descriptionId}
          title={current.title}
          description={current.description}
          className="pb-2"
        />
        <GuideFooter
          skipLabel="Skip guide"
          onSkip={close}
          onBack={
            currentIndex > 0 ? () => setStep(currentIndex - 1) : undefined
          }
          onNext={
            last
              ? undefined
              : () => {
                  if (current.activate) activateTarget(current.activate);
                  setStep(currentIndex + 1);
                }
          }
          onDone={() => onComplete(currentIndex)}
          last={last}
        />
      </section>
    </>,
    document.body,
  );
}
