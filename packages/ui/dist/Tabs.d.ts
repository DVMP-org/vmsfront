import * as React from "react";
import { type IconComponent } from "./utils";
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
export declare function Tabs({ items, value, onChange, ariaLabel, idBase, className, }: TabsProps): import("react/jsx-runtime").JSX.Element;
