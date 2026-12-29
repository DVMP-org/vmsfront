import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { createPortal } from "react-dom";
import { Button } from "./Button";
export { useOverlayPresence, useDialogFocus } from "./overlay-hooks";
import { useOverlayPresence, useDialogFocus } from "./overlay-hooks";
import {
  cn,
  errorMessage,
  IconAlertTriangle,
  IconClose,
  renderIcon,
} from "./utils";
export function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  size = "md",
  className,
  ariaLabel = "Dialog",
  icon,
  footer,
  bodyClassName,
}) {
  const panelRef = React.useRef(null);
  const generatedId = React.useId();
  const titleId = `dialog-title-${generatedId.replace(/:/g, "")}`;
  const descriptionId = `dialog-description-${generatedId.replace(/:/g, "")}`;
  const { present, state } = useOverlayPresence(isOpen);
  useDialogFocus(present, onClose, panelRef);
  if (!present || typeof document === "undefined") return null;
  return createPortal(
    _jsxs("div", {
      className: "vms-ui-overlay vms-ui-overlay--modal",
      "data-overlay-root": "",
      children: [
        _jsx("div", {
          className: "vms-ui-backdrop",
          "data-state": state,
          onClick: isOpen ? onClose : undefined,
          "aria-hidden": "true",
        }),
        _jsxs("section", {
          ref: panelRef,
          role: "dialog",
          "aria-modal": "true",
          "aria-labelledby": title ? titleId : undefined,
          "aria-label": title ? undefined : ariaLabel,
          "aria-describedby": description ? descriptionId : undefined,
          tabIndex: -1,
          "data-state": state,
          className: cn("vms-ui-modal", `vms-ui-modal--${size}`, className),
          children: [
            _jsx(OverlayHeader, {
              title: title,
              titleId: titleId,
              description: description,
              descriptionId: descriptionId,
              icon: icon,
              onClose: onClose,
              closeLabel: "Close dialog",
            }),
            _jsx("div", {
              className: cn("vms-ui-overlay__body", bodyClassName),
              children: children,
            }),
            footer
              ? _jsx("footer", {
                  className: "vms-ui-overlay__footer",
                  children: footer,
                })
              : null,
          ],
        }),
      ],
    }),
    document.body,
  );
}
export function SlideOver({
  isOpen,
  onClose,
  title,
  description,
  children,
  size = "md",
  className,
  ariaLabel = "Panel",
  footer,
  bodyClassName,
  side = "right",
  icon,
  eyebrow,
  closeLabel = "Close panel",
  initialFocusSelector,
  dismissible = true,
  busy = false,
}) {
  const panelRef = React.useRef(null);
  const generatedId = React.useId();
  const titleId = `drawer-title-${generatedId.replace(/:/g, "")}`;
  const descriptionId = `drawer-description-${generatedId.replace(/:/g, "")}`;
  const { present, state } = useOverlayPresence(isOpen);
  useDialogFocus(present, onClose, panelRef, initialFocusSelector, dismissible);
  if (!present || typeof document === "undefined") return null;
  return createPortal(
    _jsxs("div", {
      className: cn(
        "vms-ui-overlay",
        side === "left" ? "vms-ui-overlay--left" : "vms-ui-overlay--right",
      ),
      "data-overlay-root": "",
      children: [
        _jsx("div", {
          className: "vms-ui-backdrop",
          "data-state": state,
          onClick: isOpen && dismissible ? onClose : undefined,
          "aria-hidden": "true",
        }),
        _jsxs("section", {
          ref: panelRef,
          role: "dialog",
          "aria-modal": "true",
          "aria-labelledby": title ? titleId : undefined,
          "aria-label": title ? undefined : ariaLabel,
          "aria-describedby": description ? descriptionId : undefined,
          "aria-busy": busy || undefined,
          tabIndex: -1,
          "data-state": state,
          "data-side": side,
          className: cn(
            "vms-ui-slideover",
            side === "left"
              ? "vms-ui-slideover--left"
              : "vms-ui-slideover--right",
            `vms-ui-slideover--${size}`,
            className,
          ),
          children: [
            _jsx(OverlayHeader, {
              title: title,
              titleId: titleId,
              description: description,
              descriptionId: descriptionId,
              icon: icon,
              eyebrow: eyebrow,
              onClose: onClose,
              closeLabel: closeLabel,
              closeDisabled: !dismissible,
            }),
            _jsx("div", {
              className: cn("vms-ui-overlay__body", bodyClassName),
              children: children,
            }),
            footer
              ? _jsx("footer", {
                  className: "vms-ui-overlay__footer",
                  children: footer,
                })
              : null,
          ],
        }),
      ],
    }),
    document.body,
  );
}
export function Drawer({ contentClassName, className, ...props }) {
  return _jsx(SlideOver, {
    ...props,
    size: "custom",
    className: cn("vms-ui-drawer", className),
    bodyClassName: contentClassName,
    closeLabel: "Close drawer",
    initialFocusSelector:
      "input:not([disabled]), select:not([disabled]), textarea:not([disabled])",
  });
}
function OverlayHeader({
  title,
  titleId,
  description,
  descriptionId,
  icon,
  eyebrow,
  onClose,
  closeLabel,
  closeDisabled = false,
}) {
  return _jsxs("header", {
    className: "vms-ui-overlay__header",
    children: [
      icon
        ? _jsx("span", {
            className: "vms-ui-overlay__icon",
            children: renderIcon(icon),
          })
        : null,
      _jsxs("div", {
        className: "vms-ui-overlay__heading",
        children: [
          eyebrow
            ? _jsx("p", {
                className: "vms-ui-overlay__eyebrow",
                children: eyebrow,
              })
            : null,
          title
            ? _jsx("h2", {
                id: titleId,
                className: "vms-ui-overlay__title",
                children: title,
              })
            : null,
          description
            ? _jsx("p", {
                id: descriptionId,
                className: "vms-ui-overlay__description",
                children: description,
              })
            : null,
        ],
      }),
      _jsx("button", {
        type: "button",
        onClick: onClose,
        disabled: closeDisabled,
        "aria-label": closeLabel,
        className: "vms-ui-overlay__close",
        children: _jsx(IconClose, { className: "vms-ui-icon" }),
      }),
    ],
  });
}
export function Tooltip({ content, children, side = "top" }) {
  if (content === null || content === undefined || content === "")
    return children;
  return _jsxs("span", {
    className: cn("vms-ui-tooltip", `vms-ui-tooltip--${side}`),
    tabIndex: 0,
    children: [
      children,
      _jsx("span", {
        role: "tooltip",
        className: "vms-ui-tooltip__content",
        children: content,
      }),
    ],
  });
}
export function useConfirmAction() {
  const [request, setRequest] = React.useState(null);
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState(null);
  const retained = React.useRef(null);
  const busy = React.useRef(false);
  if (request) retained.current = request;
  const current = request || retained.current;
  function confirmAction(next) {
    if (busy.current) return;
    setError(null);
    setRequest(next);
  }
  function close() {
    if (!busy.current) setRequest(null);
  }
  async function execute() {
    if (!request || busy.current) return;
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      await request.onConfirm();
      setRequest(null);
    } catch (reason) {
      setError(errorMessage(reason, "The action could not be completed."));
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  const confirmationDialog = _jsx(Modal, {
    isOpen: Boolean(request),
    onClose: close,
    title: current?.title || "Confirm action",
    description: current?.description,
    icon: IconAlertTriangle,
    size: "sm",
    bodyClassName: "vms-ui-overlay__body--compact",
    footer: _jsxs("div", {
      className: "vms-ui-overlay__actions",
      children: [
        _jsx(Button, {
          variant: "secondary",
          onClick: close,
          disabled: pending,
          children: "Cancel",
        }),
        _jsx(Button, {
          variant: "destructive",
          onClick: () => void execute(),
          isLoading: pending,
          children: current?.confirmLabel || "Confirm",
        }),
      ],
    }),
    children: error
      ? _jsx("p", {
          role: "alert",
          className: "vms-ui-confirm-error",
          children: error,
        })
      : null,
  });
  return { confirmAction, confirmationDialog };
}
//# sourceMappingURL=Overlay.js.map
