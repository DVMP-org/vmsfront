"use client";

import * as React from "react";
import {
  cn,
  IconAlertTriangle,
  IconCheckCircle,
} from "./utils";

export type ProgressTone = "ink" | "success" | "warning" | "danger" | "coral";

export interface ProgressProps {
  value: number;
  max?: number;
  label?: React.ReactNode;
  valueLabel?: React.ReactNode;
  tone?: ProgressTone;
  size?: "sm" | "md";
  "aria-label"?: string;
  className?: string;
}

export function Progress({
  value,
  max = 100,
  label,
  valueLabel,
  tone = "ink",
  size = "md",
  "aria-label": ariaLabel,
  className,
}: ProgressProps) {
  const safeMax = max > 0 ? max : 100;
  const clamped = Math.min(Math.max(value, 0), safeMax);
  const percent = Math.round((clamped / safeMax) * 100);
  return (
    <div
      className={cn(
        "vms-ui-progress",
        `vms-ui-progress--${size}`,
        className,
      )}
    >
      {label || valueLabel ? (
        <div className="vms-ui-progress__meta">
          {label ? (
            <span className="vms-ui-progress__label">{label}</span>
          ) : null}
          {valueLabel ? (
            <span className="vms-ui-progress__value">{valueLabel}</span>
          ) : null}
        </div>
      ) : null}
      <div
        role="progressbar"
        aria-label={
          ariaLabel ?? (typeof label === "string" ? label : undefined)
        }
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={clamped}
        className="vms-ui-progress__track"
      >
        <span
          className={cn(
            "vms-ui-progress__fill",
            `vms-ui-progress__fill--${tone}`,
          )}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

export interface ProgressRingProps {
  value: number;
  max?: number;
  size?: number;
  stroke?: number;
  tone?: ProgressTone;
  label?: React.ReactNode;
  "aria-label"?: string;
  className?: string;
}

export function ProgressRing({
  value,
  max = 100,
  size = 68,
  stroke = 7,
  tone = "ink",
  label,
  "aria-label": ariaLabel,
  className,
}: ProgressRingProps) {
  const safeMax = max > 0 ? max : 100;
  const clamped = Math.min(Math.max(value, 0), safeMax);
  const percent = Math.round((clamped / safeMax) * 100);
  const radius = Math.max(0, (size - stroke) / 2);
  const circumference = 2 * Math.PI * radius;
  const dash = (percent / 100) * circumference;
  const center = size / 2;
  return (
    <div
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={clamped}
      className={cn(
        "vms-ui-progress-ring",
        `vms-ui-progress-ring--${tone}`,
        className,
      )}
      style={{ width: size, height: size }}
    >
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true" focusable="false">
        <circle
          className="vms-ui-progress-ring__track"
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          strokeWidth={stroke}
        />
        <circle
          className="vms-ui-progress-ring__fill"
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${Math.max(0, circumference - dash)}`}
          transform={`rotate(-90 ${center} ${center})`}
        />
      </svg>
      <span className="vms-ui-progress-ring__label">{label ?? `${percent}%`}</span>
    </div>
  );
}

export type ProgressStepState = "complete" | "current" | "upcoming" | "blocked";

export interface ProgressStep {
  id: string;
  label: React.ReactNode;
  description?: React.ReactNode;
  state?: ProgressStepState;
}

export interface ProgressStepsProps {
  steps: ProgressStep[];
  currentId?: string;
  ariaLabel?: string;
  className?: string;
}

const stepStateLabels: Record<ProgressStepState, string> = {
  complete: "Completed",
  current: "Current step",
  upcoming: "Upcoming",
  blocked: "Blocked",
};

export function ProgressSteps({
  steps,
  currentId,
  ariaLabel = "Progress",
  className,
}: ProgressStepsProps) {
  const currentIndex = steps.findIndex((step) => step.id === currentId);
  return (
    <ol
      className={cn("vms-ui-steps", className)}
      aria-label={ariaLabel}
    >
      {steps.map((step, index) => {
        const state: ProgressStepState =
          step.state ??
          (currentIndex === -1
            ? "upcoming"
            : index < currentIndex
              ? "complete"
              : index === currentIndex
                ? "current"
                : "upcoming");
        return (
          <li
            key={step.id}
            className="vms-ui-steps__step"
            data-state={state}
            aria-current={state === "current" ? "step" : undefined}
          >
            <span className="vms-ui-steps__marker" aria-hidden="true">
              {state === "complete" ? (
                <IconCheckCircle className="vms-ui-icon-sm" />
              ) : state === "blocked" ? (
                <IconAlertTriangle className="vms-ui-icon-sm" />
              ) : null}
            </span>
            <span className="vms-ui-steps__copy">
              <span className="vms-ui-steps__label">
                {step.label}
                <span className="vms-ui-sr-only">
                  {" — "}
                  {stepStateLabels[state]}
                </span>
              </span>
              {step.description ? (
                <span className="vms-ui-steps__description">
                  {step.description}
                </span>
              ) : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
