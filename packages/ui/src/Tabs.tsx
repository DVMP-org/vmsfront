"use client";

import * as React from "react";
import { cn, renderIcon, type IconComponent } from "./utils";

export interface TabItem {
  id: string;
  label: React.ReactNode;
  count?: number;
  icon?: IconComponent;
}

export interface TabsProps {
  items: TabItem[];
  value: string;
  onChange: (id: string) => void;
  ariaLabel: string;
  /** Shared prefix for tab and tabpanel ids. Pairs with `${idBase}-panel-${id}`. */
  idBase?: string;
  className?: string;
}

export function Tabs({
  items,
  value,
  onChange,
  ariaLabel,
  idBase,
  className,
}: TabsProps) {
  const generatedId = React.useId();
  const base = idBase ?? `vms-tabs-${generatedId.replace(/:/g, "")}`;
  const refs = React.useRef<Array<HTMLButtonElement | null>>([]);

  const moveTo = (index: number) => {
    const nextIndex = (index + items.length) % items.length;
    const next = items[nextIndex];
    if (!next) return;
    onChange(next.id);
    refs.current[nextIndex]?.focus();
  };

  const onKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      moveTo(index + 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      moveTo(index - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      moveTo(0);
    } else if (event.key === "End") {
      event.preventDefault();
      moveTo(items.length - 1);
    }
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn("vms-ui-tabs", className)}
    >
      {items.map((item, index) => {
        const selected = item.id === value;
        return (
          <button
            key={item.id}
            ref={(node) => {
              refs.current[index] = node;
            }}
            id={`${base}-tab-${item.id}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={`${base}-panel-${item.id}`}
            tabIndex={selected ? 0 : -1}
            className="vms-ui-tabs__tab"
            onClick={() => onChange(item.id)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            {item.icon ? (
              <span className="vms-ui-tabs__icon">
                {renderIcon(item.icon)}
              </span>
            ) : null}
            <span className="vms-ui-tabs__label">{item.label}</span>
            {typeof item.count === "number" ? (
              <span className="vms-ui-tabs__count">{item.count}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
