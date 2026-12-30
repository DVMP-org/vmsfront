import type { ReactNode } from "react";
import { type IconComponent } from "./utils";
export interface MetricCardProps {
    icon?: IconComponent;
    label: string;
    value: ReactNode;
    hint?: ReactNode;
    className?: string;
}
export declare function MetricCard({ icon: Icon, label, value, hint, className, }: MetricCardProps): import("react/jsx-runtime").JSX.Element;
