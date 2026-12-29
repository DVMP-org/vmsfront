import {
  jsx as _jsx,
  Fragment as _Fragment,
  jsxs as _jsxs,
} from "react/jsx-runtime";
import * as React from "react";
import { cn, ControlSpinner } from "./utils";
export function buttonClassName({
  variant = "primary",
  size = "default",
  className,
} = {}) {
  return cn(
    "vms-ui-button",
    `vms-ui-button--${variant}`,
    `vms-ui-button--${size}`,
    className,
  );
}
export const Button = React.forwardRef(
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
    const iconNode = Icon
      ? _jsx(Icon, { className: "vms-ui-icon", "aria-hidden": "true" })
      : null;
    const content = isLoading
      ? _jsxs(_Fragment, {
          children: [
            _jsx(ControlSpinner, {}),
            _jsx("span", {
              className: "vms-ui-button__label",
              children: children || loadingLabel,
            }),
          ],
        })
      : _jsxs(_Fragment, {
          children: [leftNode, iconNode, children, rightNode],
        });
    let element;
    if (asChild && React.isValidElement(children)) {
      const child = children;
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
      element = _jsx("button", {
        ref: ref,
        type: type || "button",
        className: classes,
        disabled: disabled || isLoading,
        "aria-busy": isLoading || undefined,
        ...props,
        children: content,
      });
    }
    if (!tooltip) return element;
    return _jsx("span", {
      className: "vms-ui-tooltip-anchor",
      title: tooltip,
      children: element,
    });
  },
);
Button.displayName = "Button";
//# sourceMappingURL=Button.js.map
