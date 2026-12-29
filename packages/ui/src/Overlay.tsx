"use client";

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
  type IconComponent,
} from "./utils";

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: React.ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
  ariaLabel?: string;
  icon?: IconComponent;
  footer?: React.ReactNode;
  bodyClassName?: string;
}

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
}: ModalProps) {
  const panelRef = React.useRef<HTMLDivElement>(null);
  const generatedId = React.useId();
  const titleId = `dialog-title-${generatedId.replace(/:/g, "")}`;
  const descriptionId = `dialog-description-${generatedId.replace(/:/g, "")}`;
  const { present, state } = useOverlayPresence(isOpen);
  useDialogFocus(present, onClose, panelRef);

  if (!present || typeof document === "undefined") return null;

  return createPortal(
    <div className="vms-ui-overlay vms-ui-overlay--modal" data-overlay-root="">
      <div
        className="vms-ui-backdrop"
        data-state={state}
        onClick={isOpen ? onClose : undefined}
        aria-hidden="true"
      />
      <section
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : ariaLabel}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        data-state={state}
        className={cn("vms-ui-modal", `vms-ui-modal--${size}`, className)}
      >
        <OverlayHeader
          title={title}
          titleId={titleId}
          description={description}
          descriptionId={descriptionId}
          icon={icon}
          onClose={onClose}
          closeLabel="Close dialog"
        />
        <div className={cn("vms-ui-overlay__body", bodyClassName)}>
          {children}
        </div>
        {footer ? (
          <footer className="vms-ui-overlay__footer">{footer}</footer>
        ) : null}
      </section>
    </div>,
    document.body,
  );
}

export interface SlideOverProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: React.ReactNode;
  size?: "sm" | "md" | "lg" | "xl" | "full" | "custom";
  className?: string;
  ariaLabel?: string;
  footer?: React.ReactNode;
  bodyClassName?: string;
  side?: "left" | "right";
  icon?: IconComponent;
  eyebrow?: string;
  closeLabel?: string;
  initialFocusSelector?: string;
  dismissible?: boolean;
  busy?: boolean;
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
}: SlideOverProps) {
  const panelRef = React.useRef<HTMLDivElement>(null);
  const generatedId = React.useId();
  const titleId = `drawer-title-${generatedId.replace(/:/g, "")}`;
  const descriptionId = `drawer-description-${generatedId.replace(/:/g, "")}`;
  const { present, state } = useOverlayPresence(isOpen);
  useDialogFocus(present, onClose, panelRef, initialFocusSelector, dismissible);

  if (!present || typeof document === "undefined") return null;

  return createPortal(
    <div
      className={cn(
        "vms-ui-overlay",
        side === "left" ? "vms-ui-overlay--left" : "vms-ui-overlay--right",
      )}
      data-overlay-root=""
    >
      <div
        className="vms-ui-backdrop"
        data-state={state}
        onClick={isOpen && dismissible ? onClose : undefined}
        aria-hidden="true"
      />
      <section
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : ariaLabel}
        aria-describedby={description ? descriptionId : undefined}
        aria-busy={busy || undefined}
        tabIndex={-1}
        data-state={state}
        data-side={side}
        className={cn(
          "vms-ui-slideover",
          side === "left"
            ? "vms-ui-slideover--left"
            : "vms-ui-slideover--right",
          `vms-ui-slideover--${size}`,
          className,
        )}
      >
        <OverlayHeader
          title={title}
          titleId={titleId}
          description={description}
          descriptionId={descriptionId}
          icon={icon}
          eyebrow={eyebrow}
          onClose={onClose}
          closeLabel={closeLabel}
          closeDisabled={!dismissible}
        />
        <div className={cn("vms-ui-overlay__body", bodyClassName)}>
          {children}
        </div>
        {footer ? (
          <footer className="vms-ui-overlay__footer">{footer}</footer>
        ) : null}
      </section>
    </div>,
    document.body,
  );
}

export function Drawer({
  contentClassName,
  className,
  ...props
}: Omit<SlideOverProps, "size" | "initialFocusSelector" | "closeLabel"> & {
  contentClassName?: string;
}) {
  return (
    <SlideOver
      {...props}
      size="custom"
      className={cn("vms-ui-drawer", className)}
      bodyClassName={contentClassName}
      closeLabel="Close drawer"
      initialFocusSelector="input:not([disabled]), select:not([disabled]), textarea:not([disabled])"
    />
  );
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
}: {
  title?: string;
  titleId: string;
  description?: string;
  descriptionId: string;
  icon?: IconComponent;
  eyebrow?: string;
  onClose: () => void;
  closeLabel: string;
  closeDisabled?: boolean;
}) {
  return (
    <header className="vms-ui-overlay__header">
      {icon ? (
        <span className="vms-ui-overlay__icon">{renderIcon(icon)}</span>
      ) : null}
      <div className="vms-ui-overlay__heading">
        {eyebrow ? <p className="vms-ui-overlay__eyebrow">{eyebrow}</p> : null}
        {title ? (
          <h2 id={titleId} className="vms-ui-overlay__title">
            {title}
          </h2>
        ) : null}
        {description ? (
          <p id={descriptionId} className="vms-ui-overlay__description">
            {description}
          </p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={onClose}
        disabled={closeDisabled}
        aria-label={closeLabel}
        className="vms-ui-overlay__close"
      >
        <IconClose className="vms-ui-icon" />
      </button>
    </header>
  );
}

export interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactElement;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  delayDuration?: number;
  hideArrow?: boolean;
}

export function Tooltip({ content, children, side = "top" }: TooltipProps) {
  if (content === null || content === undefined || content === "")
    return children;
  return (
    <span
      className={cn("vms-ui-tooltip", `vms-ui-tooltip--${side}`)}
      tabIndex={0}
    >
      {children}
      <span role="tooltip" className="vms-ui-tooltip__content">
        {content}
      </span>
    </span>
  );
}

interface ConfirmationRequest {
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => unknown | Promise<unknown>;
}

export function useConfirmAction() {
  const [request, setRequest] = React.useState<ConfirmationRequest | null>(
    null,
  );
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const retained = React.useRef<ConfirmationRequest | null>(null);
  const busy = React.useRef(false);
  if (request) retained.current = request;
  const current = request || retained.current;

  function confirmAction(next: ConfirmationRequest) {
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

  const confirmationDialog = (
    <Modal
      isOpen={Boolean(request)}
      onClose={close}
      title={current?.title || "Confirm action"}
      description={current?.description}
      icon={IconAlertTriangle}
      size="sm"
      bodyClassName="vms-ui-overlay__body--compact"
      footer={
        <div className="vms-ui-overlay__actions">
          <Button variant="secondary" onClick={close} disabled={pending}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => void execute()}
            isLoading={pending}
          >
            {current?.confirmLabel || "Confirm"}
          </Button>
        </div>
      }
    >
      {error ? (
        <p role="alert" className="vms-ui-confirm-error">
          {error}
        </p>
      ) : null}
    </Modal>
  );

  return { confirmAction, confirmationDialog };
}
