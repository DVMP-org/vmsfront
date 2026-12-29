import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Button } from "./Button";
import {
  cn,
  IconAlertCircle,
  IconAlertTriangle,
  IconCheckCircle,
  IconInfo,
  IconUserRound,
  renderIcon,
} from "./utils";
export const Badge = React.forwardRef(
  ({ className, variant = "default", ...props }, ref) =>
    _jsx("span", {
      ref: ref,
      className: cn("vms-ui-badge", `vms-ui-badge--${variant}`, className),
      ...props,
    }),
);
Badge.displayName = "Badge";
export function StatusBadge({ tone = "neutral", children, icon, className }) {
  return _jsxs("span", {
    className: cn(
      "vms-ui-status-badge",
      `vms-ui-status-badge--${tone}`,
      className,
    ),
    children: [icon, children],
  });
}
const alertIcons = {
  info: IconInfo,
  success: IconCheckCircle,
  warning: IconAlertTriangle,
  danger: IconAlertCircle,
};
export function InlineAlert({
  tone = "info",
  title,
  children,
  action,
  className,
}) {
  const Icon = alertIcons[tone];
  return _jsxs("div", {
    role: tone === "danger" ? "alert" : "status",
    className: cn("vms-ui-alert", `vms-ui-alert--${tone}`, className),
    children: [
      _jsx(Icon, { className: "vms-ui-alert__icon" }),
      _jsxs("div", {
        className: "vms-ui-alert__body",
        children: [
          title
            ? _jsx("p", { className: "vms-ui-alert__title", children: title })
            : null,
          children
            ? _jsx("div", {
                className: "vms-ui-alert__copy",
                children: children,
              })
            : null,
        ],
      }),
      action
        ? _jsx("div", { className: "vms-ui-alert__action", children: action })
        : null,
    ],
  });
}
export function Avatar({
  name,
  src,
  size = "md",
  tone = "ink",
  className,
  decorative = false,
}) {
  const [imageFailed, setImageFailed] = React.useState(false);
  const initials = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  return _jsx("span", {
    className: cn(
      "vms-ui-avatar",
      `vms-ui-avatar--${size}`,
      `vms-ui-avatar--${tone}`,
      className,
    ),
    "aria-hidden": decorative || undefined,
    "aria-label": decorative ? undefined : name,
    role: decorative ? undefined : "img",
    children:
      src && !imageFailed
        ? _jsx("img", {
            src: src,
            alt: "",
            className: "vms-ui-avatar__image",
            onError: () => setImageFailed(true),
          })
        : initials
          ? initials
          : _jsx(IconUserRound, { className: "vms-ui-avatar__icon" }),
  });
}
export function Skeleton({ className, ...props }) {
  return _jsx("div", {
    "aria-hidden": "true",
    className: cn("vms-ui-skeleton", className),
    ...props,
  });
}
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}) {
  return _jsxs("section", {
    className: cn("vms-ui-empty-state", className),
    children: [
      Icon
        ? _jsx("span", {
            className: "vms-ui-empty-state__icon",
            children: renderIcon(Icon, "vms-ui-icon"),
          })
        : null,
      _jsx("h3", { children: title }),
      description
        ? _jsx("div", {
            className: "vms-ui-empty-state__description",
            children: description,
          })
        : null,
      action
        ? _jsx("div", {
            className: "vms-ui-empty-state__action",
            children:
              typeof action === "object" && action !== null && "label" in action
                ? _jsx(Button, {
                    onClick: action.onClick,
                    children: action.label,
                  })
                : action,
          })
        : null,
    ],
  });
}
export const Card = React.forwardRef(({ className, ...props }, ref) =>
  _jsx("div", { ref: ref, className: cn("vms-ui-card", className), ...props }),
);
Card.displayName = "Card";
export const CardHeader = React.forwardRef(({ className, ...props }, ref) =>
  _jsx("div", {
    ref: ref,
    className: cn("vms-ui-card__header", className),
    ...props,
  }),
);
CardHeader.displayName = "CardHeader";
export const CardTitle = React.forwardRef(({ className, ...props }, ref) =>
  _jsx("h3", {
    ref: ref,
    className: cn("vms-ui-card__title", className),
    ...props,
  }),
);
CardTitle.displayName = "CardTitle";
export const CardDescription = React.forwardRef(
  ({ className, ...props }, ref) =>
    _jsx("p", {
      ref: ref,
      className: cn("vms-ui-card__description", className),
      ...props,
    }),
);
CardDescription.displayName = "CardDescription";
export const CardContent = React.forwardRef(({ className, ...props }, ref) =>
  _jsx("div", {
    ref: ref,
    className: cn("vms-ui-card__content", className),
    ...props,
  }),
);
CardContent.displayName = "CardContent";
export const CardFooter = React.forwardRef(({ className, ...props }, ref) =>
  _jsx("div", {
    ref: ref,
    className: cn("vms-ui-card__footer", className),
    ...props,
  }),
);
CardFooter.displayName = "CardFooter";
//# sourceMappingURL=Display.js.map
