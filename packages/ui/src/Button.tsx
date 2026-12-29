"use client";

import * as React from "react";
import { cn, ControlSpinner, type IconComponent } from "./utils";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "destructive"
  | "destructive-outlined";

export type ButtonSize =
  "sm" | "default" | "md" | "lg" | "icon-sm" | "icon" | "icon-lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  asChild?: boolean;
  isLoading?: boolean;
  loadingLabel?: string;
  leftNode?: React.ReactNode;
  rightNode?: React.ReactNode;
  icon?: IconComponent;
  tooltip?: string;
}

export function buttonClassName({
  variant = "primary",
  size = "default",
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}): string {
  return cn(
    "vms-ui-button",
    `vms-ui-button--${variant}`,
    `vms-ui-button--${size}`,
    className,
  );
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "default",
      asChild = false,
      isLoading = false,
      loadingLabel = "Working…",
      leftNode,
      rightNode,
      icon: Icon,
      tooltip,
      children,
      disabled,
      type,
      ...props
    },
    ref,
  ) => {
    const classes = buttonClassName({ variant, size, className });
    const iconNode = Icon ? (
      <Icon className="vms-ui-icon" aria-hidden="true" />
    ) : null;
    const content = isLoading ? (
      <>
        <ControlSpinner />
        <span className="vms-ui-button__label">{children || loadingLabel}</span>
      </>
    ) : (
      <>
        {leftNode}
        {iconNode}
        {children}
        {rightNode}
      </>
    );

    let element: React.ReactNode;
    if (asChild && React.isValidElement<Record<string, unknown>>(children)) {
      const child = children as React.ReactElement<Record<string, unknown>>;
      element = React.cloneElement(child, {
        className: cn(
          classes,
          typeof child.props.className === "string"
            ? child.props.className
            : undefined,
        ),
        "aria-disabled":
          disabled || isLoading ? true : child.props["aria-disabled"],
        ...(ref ? { ref } : {}),
        ...props,
      });
    } else {
      element = (
        <button
          ref={ref}
          type={type || "button"}
          className={classes}
          disabled={disabled || isLoading}
          aria-busy={isLoading || undefined}
          {...props}
        >
          {content}
        </button>
      );
    }

    if (!tooltip) return element;
    return (
      <span className="vms-ui-tooltip-anchor" title={tooltip}>
        {element}
      </span>
    );
  },
);
Button.displayName = "Button";
