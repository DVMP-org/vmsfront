"use client";

import * as React from "react";
import {
  buttonClassName,
  type ButtonSize,
  type ButtonVariant,
} from "./Button";
import {
  cn,
  IconCheckCircle,
  IconChevronDown,
  renderIcon,
  type IconComponent,
} from "./utils";

export interface ActionMenuItem {
  id: string;
  label: React.ReactNode;
  description?: React.ReactNode;
  icon?: IconComponent;
  tone?: "default" | "danger";
  selected?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

export interface ActionMenuProps {
  label: string;
  trigger: React.ReactNode;
  items: ActionMenuItem[];
  align?: "start" | "end";
  variant?: ButtonVariant;
  size?: ButtonSize;
  header?: React.ReactNode;
  disabled?: boolean;
  className?: string;
}

export function ActionMenu({
  label,
  trigger,
  items,
  align = "end",
  variant = "secondary",
  size = "sm",
  header,
  disabled = false,
  className,
}: ActionMenuProps) {
  const [open, setOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const itemRefs = React.useRef<Array<HTMLButtonElement | null>>([]);
  const itemsRef = React.useRef(items);
  itemsRef.current = items;

  React.useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", onKeyDown);
    const firstEnabled = itemsRef.current.findIndex((item) => !item.disabled);
    if (firstEnabled >= 0) itemRefs.current[firstEnabled]?.focus();
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const enabledIndexes = items
    .map((item, index) => (item.disabled ? -1 : index))
    .filter((index) => index >= 0);

  const moveFocus = (current: number, delta: number) => {
    if (!enabledIndexes.length) return;
    const position = enabledIndexes.indexOf(current);
    const next =
      position === -1
        ? 0
        : (position + delta + enabledIndexes.length) % enabledIndexes.length;
    itemRefs.current[enabledIndexes[next]]?.focus();
  };

  return (
    <div className={cn("vms-ui-menu", className)} ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className={buttonClassName({ variant, size, className: "vms-ui-menu__trigger" })}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        disabled={disabled}
        onClick={() => setOpen((value) => !value)}
      >
        {trigger}
        <IconChevronDown
          className="vms-ui-icon-sm vms-ui-menu__chevron"
          aria-hidden="true"
        />
      </button>
      {open ? (
        <div
          className={cn(
            "vms-ui-menu__panel",
            `vms-ui-menu__panel--${align}`,
          )}
          role="menu"
          aria-label={label}
        >
          {header ? <div className="vms-ui-menu__header">{header}</div> : null}
          {items.map((item, index) => (
            <button
              key={item.id}
              ref={(node) => {
                itemRefs.current[index] = node;
              }}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              className="vms-ui-menu__item"
              data-tone={item.tone ?? "default"}
              data-selected={item.selected ? "true" : undefined}
              aria-current={item.selected ? "true" : undefined}
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  moveFocus(index, 1);
                } else if (event.key === "ArrowUp") {
                  event.preventDefault();
                  moveFocus(index, -1);
                } else if (event.key === "Home") {
                  event.preventDefault();
                  if (enabledIndexes.length) {
                    itemRefs.current[enabledIndexes[0]]?.focus();
                  }
                } else if (event.key === "End") {
                  event.preventDefault();
                  if (enabledIndexes.length) {
                    itemRefs.current[
                      enabledIndexes[enabledIndexes.length - 1]
                    ]?.focus();
                  }
                } else if (event.key === "Tab") {
                  setOpen(false);
                }
              }}
            >
              <span className="vms-ui-menu__item-icon" aria-hidden="true">
                {item.selected ? (
                  <IconCheckCircle className="vms-ui-icon-sm" />
                ) : (
                  renderIcon(item.icon, "vms-ui-icon-sm")
                )}
              </span>
              <span className="vms-ui-menu__item-copy">
                <span className="vms-ui-menu__item-label">{item.label}</span>
                {item.description ? (
                  <span className="vms-ui-menu__item-description">
                    {item.description}
                  </span>
                ) : null}
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
