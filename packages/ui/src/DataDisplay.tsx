"use client";

import * as React from "react";
import {
  Avatar,
  type AvatarSize,
  type AvatarTone,
  type StatusTone,
} from "./Display";
import { InfoHint } from "./Form";
import { cn, renderIcon, type IconComponent } from "./utils";

export function DefinitionList({
  children,
  columns = 1,
  className,
}: {
  children: React.ReactNode;
  columns?: 1 | 2;
  className?: string;
}) {
  return (
    <dl
      className={cn(
        "vms-ui-definition-list",
        columns === 2 && "vms-ui-definition-list--two",
        className,
      )}
    >
      {children}
    </dl>
  );
}

export function DefinitionItem({
  label,
  children,
  icon,
  tooltip,
  className,
}: {
  label: React.ReactNode;
  children: React.ReactNode;
  icon?: IconComponent;
  tooltip?: string;
  className?: string;
}) {
  const hintLabel = typeof label === "string" ? `About ${label}` : undefined;
  return (
    <div className={cn("vms-ui-definition", className)}>
      <dt className="vms-ui-definition__label">
        {icon ? (
          <span className="vms-ui-definition__icon" aria-hidden="true">
            {renderIcon(icon, "vms-ui-icon-sm")}
          </span>
        ) : null}
        {label}
        {tooltip ? <InfoHint content={tooltip} label={hintLabel} /> : null}
      </dt>
      <dd className="vms-ui-definition__value">{children}</dd>
    </div>
  );
}

export function Timeline({
  children,
  ariaLabel,
  className,
}: {
  children: React.ReactNode;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <ol className={cn("vms-ui-timeline", className)} aria-label={ariaLabel}>
      {children}
    </ol>
  );
}

export function TimelineItem({
  title,
  meta,
  tone = "neutral",
  icon,
  children,
  className,
}: {
  title: React.ReactNode;
  meta?: React.ReactNode;
  tone?: StatusTone;
  icon?: IconComponent;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <li
      className={cn("vms-ui-timeline__item", className)}
      data-tone={tone}
    >
      <span className="vms-ui-timeline__marker" aria-hidden="true">
        {icon ? renderIcon(icon, "vms-ui-icon-sm") : null}
      </span>
      <div className="vms-ui-timeline__content">
        <div className="vms-ui-timeline__title">{title}</div>
        {meta ? <div className="vms-ui-timeline__meta">{meta}</div> : null}
        {children ? (
          <div className="vms-ui-timeline__body">{children}</div>
        ) : null}
      </div>
    </li>
  );
}

export interface AvatarGroupPerson {
  name: string;
  src?: string | null;
  tone?: AvatarTone;
}

export function AvatarGroup({
  people,
  max = 4,
  size = "sm",
  label,
  className,
}: {
  people: AvatarGroupPerson[];
  max?: number;
  size?: AvatarSize;
  label?: string;
  className?: string;
}) {
  if (!people.length) return null;
  const visible = people.slice(0, Math.max(0, max));
  const extra = people.length - visible.length;
  const names = visible.map((person) => person.name).join(", ");
  const groupLabel =
    label ??
    `${names}${extra > 0 ? ` and ${extra} more` : ""}`;
  return (
    <span
      role="group"
      aria-label={groupLabel}
      className={cn("vms-ui-avatar-group", className)}
    >
      {visible.map((person, index) => (
        <Avatar
          key={`${person.name}-${index}`}
          name={person.name}
          src={person.src}
          size={size}
          tone={person.tone}
          decorative
        />
      ))}
      {extra > 0 ? (
        <span
          className="vms-ui-avatar-group__overflow"
          data-size={size}
          aria-hidden="true"
        >
          +{extra}
        </span>
      ) : null}
    </span>
  );
}
