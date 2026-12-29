import * as React from "react";
export { useOverlayPresence, useDialogFocus } from "./overlay-hooks";
import { type IconComponent } from "./utils";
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
export declare function Modal({ isOpen, onClose, title, description, children, size, className, ariaLabel, icon, footer, bodyClassName, }: ModalProps): React.ReactPortal | null;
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
export declare function SlideOver({ isOpen, onClose, title, description, children, size, className, ariaLabel, footer, bodyClassName, side, icon, eyebrow, closeLabel, initialFocusSelector, dismissible, busy, }: SlideOverProps): React.ReactPortal | null;
export declare function Drawer({ contentClassName, className, ...props }: Omit<SlideOverProps, "size" | "initialFocusSelector" | "closeLabel"> & {
    contentClassName?: string;
}): import("react/jsx-runtime").JSX.Element;
export interface TooltipProps {
    content: React.ReactNode;
    children: React.ReactElement;
    side?: "top" | "right" | "bottom" | "left";
    align?: "start" | "center" | "end";
    delayDuration?: number;
    hideArrow?: boolean;
}
export declare function Tooltip({ content, children, side }: TooltipProps): import("react/jsx-runtime").JSX.Element;
interface ConfirmationRequest {
    title: string;
    description: string;
    confirmLabel?: string;
    onConfirm: () => unknown | Promise<unknown>;
}
export declare function useConfirmAction(): {
    confirmAction: (next: ConfirmationRequest) => void;
    confirmationDialog: import("react/jsx-runtime").JSX.Element;
};
