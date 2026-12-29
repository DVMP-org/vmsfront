import * as React from "react";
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
export declare function Progress({ value, max, label, valueLabel, tone, size, "aria-label": ariaLabel, className, }: ProgressProps): import("react/jsx-runtime").JSX.Element;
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
export declare function ProgressRing({ value, max, size, stroke, tone, label, "aria-label": ariaLabel, className, }: ProgressRingProps): import("react/jsx-runtime").JSX.Element;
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
export declare function ProgressSteps({ steps, currentId, ariaLabel, className, }: ProgressStepsProps): import("react/jsx-runtime").JSX.Element;
