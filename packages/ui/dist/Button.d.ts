import * as React from "react";
import { type IconComponent } from "./utils";
export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "destructive"
  | "destructive-outlined";
export type ButtonSize =
  "sm" | "default" | "md" | "lg" | "icon-sm" | "icon" | "icon-lg";
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  asChild?: boolean;
  isLoading?: boolean;
  loadingLabel?: string;
  leftNode?: React.ReactNode;
  rightNode?: React.ReactNode;
  icon?: IconComponent;
  tooltip?: string;
}
export declare function buttonClassName({
  variant,
  size,
  className,
}?: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}): string;
export declare const Button: React.ForwardRefExoticComponent<
  ButtonProps & React.RefAttributes<HTMLButtonElement>
>;
