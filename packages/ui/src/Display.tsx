"use client";

import * as React from "react";
import { Button } from "./Button";
import {
  cn,
  IconAlertCircle,
  IconAlertTriangle,
  IconCheckCircle,
  IconClose,
  IconInfo,
  IconUserRound,
  renderIcon,
  type IconComponent,
} from "./utils";

export type BadgeVariant =
  | "default"
  | "neutral"
  | "info"
  | "success"
  | "warning"
  | "danger"
  | "secondary"
  | "outline";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = "default", ...props }, ref) => (
    <span
      ref={ref}
      className={cn("vms-ui-badge", `vms-ui-badge--${variant}`, className)}
      {...props}
    />
  ),
);
Badge.displayName = "Badge";

export type StatusTone = "neutral" | "info" | "success" | "warning" | "danger";

export function StatusBadge({
  tone = "neutral",
  children,
  icon,
  className,
}: {
  tone?: StatusTone;
  children: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "vms-ui-status-badge",
        `vms-ui-status-badge--${tone}`,
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}

export type InlineAlertTone = "info" | "success" | "warning" | "danger";

const alertIcons = {
  info: IconInfo,
  success: IconCheckCircle,
  warning: IconAlertTriangle,
  danger: IconAlertCircle,
} as const;

export function InlineAlert({
  tone = "info",
  title,
  children,
  action,
  onDismiss,
  dismissLabel = "Dismiss notification",
  className,
}: {
  tone?: InlineAlertTone;
  title?: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
  onDismiss?: () => void;
  dismissLabel?: string;
  className?: string;
}) {
  const Icon = alertIcons[tone];
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn("vms-ui-alert", `vms-ui-alert--${tone}`, className)}
    >
      <Icon className="vms-ui-alert__icon" />
      <div className="vms-ui-alert__body">
        {title ? <p className="vms-ui-alert__title">{title}</p> : null}
        {children ? <div className="vms-ui-alert__copy">{children}</div> : null}
      </div>
      {action ? <div className="vms-ui-alert__action">{action}</div> : null}
      {onDismiss ? (
        <button
          type="button"
          className="vms-ui-alert__dismiss"
          aria-label={dismissLabel}
          onClick={onDismiss}
        >
          <IconClose className="vms-ui-icon-sm" />
        </button>
      ) : null}
    </div>
  );
}

export type AvatarSize = "xs" | "sm" | "md" | "lg";
export type AvatarTone = "ink" | "coral" | "info" | "success" | "warning";

export interface AvatarProps {
  name: string;
  src?: string | null;
  size?: AvatarSize;
  tone?: AvatarTone;
  className?: string;
  decorative?: boolean;
}

export function Avatar({
  name,
  src,
  size = "md",
  tone = "ink",
  className,
  decorative = false,
}: AvatarProps) {
  const [imageFailed, setImageFailed] = React.useState(false);
  const initials = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  return (
    <span
      className={cn(
        "vms-ui-avatar",
        `vms-ui-avatar--${size}`,
        `vms-ui-avatar--${tone}`,
        className,
      )}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : name}
      role={decorative ? undefined : "img"}
    >
      {src && !imageFailed ? (
        <img
          src={src}
          alt=""
          className="vms-ui-avatar__image"
          onError={() => setImageFailed(true)}
        />
      ) : initials ? (
        initials
      ) : (
        <IconUserRound className="vms-ui-avatar__icon" />
      )}
    </span>
  );
}

export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn("vms-ui-skeleton", className)}
      {...props}
    />
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: IconComponent;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode | { label: string; onClick: () => void };
  className?: string;
}) {
  return (
    <section className={cn("vms-ui-empty-state", className)}>
      {Icon ? (
        <span className="vms-ui-empty-state__icon">
          {renderIcon(Icon, "vms-ui-icon")}
        </span>
      ) : null}
      <h3>{title}</h3>
      {description ? (
        <div className="vms-ui-empty-state__description">{description}</div>
      ) : null}
      {action ? (
        <div className="vms-ui-empty-state__action">
          {typeof action === "object" &&
          action !== null &&
          "label" in action ? (
            <Button onClick={action.onClick}>{action.label}</Button>
          ) : (
            (action as React.ReactNode)
          )}
        </div>
      ) : null}
    </section>
  );
}

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn("vms-ui-card", className)} {...props} />
  ),
);
Card.displayName = "Card";

export const CardHeader = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn("vms-ui-card__header", className)}
      {...props}
    />
  ),
);
CardHeader.displayName = "CardHeader";

export const CardTitle = React.forwardRef<
  HTMLHeadingElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h3 ref={ref} className={cn("vms-ui-card__title", className)} {...props} />
));
CardTitle.displayName = "CardTitle";

export const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    className={cn("vms-ui-card__description", className)}
    {...props}
  />
));
CardDescription.displayName = "CardDescription";

export const CardContent = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn("vms-ui-card__content", className)}
      {...props}
    />
  ),
);
CardContent.displayName = "CardContent";

export const CardFooter = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn("vms-ui-card__footer", className)}
      {...props}
    />
  ),
);
CardFooter.displayName = "CardFooter";
