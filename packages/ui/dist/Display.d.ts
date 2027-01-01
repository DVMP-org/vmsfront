import * as React from "react";
import { type IconComponent } from "./utils";
export type BadgeVariant = "default" | "neutral" | "info" | "success" | "warning" | "danger" | "secondary" | "outline";
export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
    variant?: BadgeVariant;
}
export declare const Badge: React.ForwardRefExoticComponent<BadgeProps & React.RefAttributes<HTMLSpanElement>>;
export type StatusTone = "neutral" | "info" | "success" | "warning" | "danger";
export declare function StatusBadge({ tone, children, icon, className, }: {
    tone?: StatusTone;
    children: React.ReactNode;
    icon?: React.ReactNode;
    className?: string;
}): import("react/jsx-runtime").JSX.Element;
export type InlineAlertTone = "info" | "success" | "warning" | "danger";
export declare function InlineAlert({ tone, title, children, action, onDismiss, dismissLabel, className, }: {
    tone?: InlineAlertTone;
    title?: string;
    children?: React.ReactNode;
    action?: React.ReactNode;
    onDismiss?: () => void;
    dismissLabel?: string;
    className?: string;
}): import("react/jsx-runtime").JSX.Element;
export type AvatarSize = "xs" | "sm" | "md" | "lg";
export type AvatarTone = "ink" | "coral" | "info" | "success" | "warning";
export interface AvatarProps {
    name: string;
    src?: string | null;
    size?: AvatarSize;
    tone?: AvatarTone;
    className?: string;
    decorative?: boolean;
}
export declare function Avatar({ name, src, size, tone, className, decorative, }: AvatarProps): import("react/jsx-runtime").JSX.Element;
export declare function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>): import("react/jsx-runtime").JSX.Element;
export declare function EmptyState({ icon: Icon, title, description, action, className, }: {
    icon?: IconComponent;
    title: string;
    description?: React.ReactNode;
    action?: React.ReactNode | {
        label: string;
        onClick: () => void;
    };
    className?: string;
}): import("react/jsx-runtime").JSX.Element;
export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
}
export declare const Card: React.ForwardRefExoticComponent<CardProps & React.RefAttributes<HTMLDivElement>>;
export declare const CardHeader: React.ForwardRefExoticComponent<CardProps & React.RefAttributes<HTMLDivElement>>;
export declare const CardTitle: React.ForwardRefExoticComponent<React.HTMLAttributes<HTMLHeadingElement> & React.RefAttributes<HTMLHeadingElement>>;
export declare const CardDescription: React.ForwardRefExoticComponent<React.HTMLAttributes<HTMLParagraphElement> & React.RefAttributes<HTMLParagraphElement>>;
export declare const CardContent: React.ForwardRefExoticComponent<CardProps & React.RefAttributes<HTMLDivElement>>;
export declare const CardFooter: React.ForwardRefExoticComponent<CardProps & React.RefAttributes<HTMLDivElement>>;
