import * as React from "react";
import { type ButtonSize, type ButtonVariant } from "./Button";
import { type IconComponent } from "./utils";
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
export declare function ActionMenu({ label, trigger, items, align, variant, size, header, disabled, className, }: ActionMenuProps): import("react/jsx-runtime").JSX.Element;
