import type { ComponentType, ReactNode } from "react";
export type IconComponent = ComponentType<{
  className?: string;
  "aria-hidden"?: boolean | "true" | "false";
}>;
export declare function cn(
  ...values: Array<string | false | null | undefined>
): string;
export declare function ControlSpinner({
  className,
}: {
  className?: string;
}): import("react/jsx-runtime").JSX.Element;
export declare function renderIcon(
  Icon: IconComponent | undefined,
  className?: string,
): ReactNode;
export declare const IconClose: ({
  className,
}: {
  className?: string;
}) => import("react/jsx-runtime").JSX.Element;
export declare const IconChevronDown: ({
  className,
}: {
  className?: string;
}) => import("react/jsx-runtime").JSX.Element;
export declare const IconAlertCircle: ({
  className,
}: {
  className?: string;
}) => import("react/jsx-runtime").JSX.Element;
export declare const IconAlertTriangle: ({
  className,
}: {
  className?: string;
}) => import("react/jsx-runtime").JSX.Element;
export declare const IconCheckCircle: ({
  className,
}: {
  className?: string;
}) => import("react/jsx-runtime").JSX.Element;
export declare const IconInfo: ({
  className,
}: {
  className?: string;
}) => import("react/jsx-runtime").JSX.Element;
export declare const IconUserRound: ({
  className,
}: {
  className?: string;
}) => import("react/jsx-runtime").JSX.Element;
export declare function errorMessage(
  reason: unknown,
  fallback?: string,
): string;
