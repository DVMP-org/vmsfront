import * as React from "react";
import { type AvatarSize, type AvatarTone, type StatusTone } from "./Display";
import { type IconComponent } from "./utils";
export declare function DefinitionList({ children, columns, className, }: {
    children: React.ReactNode;
    columns?: 1 | 2;
    className?: string;
}): import("react/jsx-runtime").JSX.Element;
export declare function DefinitionItem({ label, children, icon, tooltip, className, }: {
    label: React.ReactNode;
    children: React.ReactNode;
    icon?: IconComponent;
    tooltip?: string;
    className?: string;
}): import("react/jsx-runtime").JSX.Element;
export declare function Timeline({ children, ariaLabel, className, }: {
    children: React.ReactNode;
    ariaLabel?: string;
    className?: string;
}): import("react/jsx-runtime").JSX.Element;
export declare function TimelineItem({ title, meta, tone, icon, children, className, }: {
    title: React.ReactNode;
    meta?: React.ReactNode;
    tone?: StatusTone;
    icon?: IconComponent;
    children?: React.ReactNode;
    className?: string;
}): import("react/jsx-runtime").JSX.Element;
export interface AvatarGroupPerson {
    name: string;
    src?: string | null;
    tone?: AvatarTone;
}
export declare function AvatarGroup({ people, max, size, label, className, }: {
    people: AvatarGroupPerson[];
    max?: number;
    size?: AvatarSize;
    label?: string;
    className?: string;
}): import("react/jsx-runtime").JSX.Element | null;
