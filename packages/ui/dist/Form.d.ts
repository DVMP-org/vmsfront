import * as React from "react";
import { Button } from "./Button";
import { type IconComponent } from "./utils";
export interface FieldControlProps {
    id: string;
    required: boolean;
    "aria-describedby"?: string;
    "aria-errormessage"?: string;
    "aria-invalid"?: true;
}
export interface FieldProps {
    id: string;
    label: string;
    children: (control: FieldControlProps) => React.ReactNode;
    description?: string;
    hint?: string;
    error?: string;
    required?: boolean;
    className?: string;
    icon?: IconComponent;
}
export declare function FormLabel({ htmlFor, children, showAsterisk, error, className, }: {
    htmlFor?: string;
    children: React.ReactNode;
    showAsterisk?: boolean;
    error?: boolean | string;
    className?: string;
}): import("react/jsx-runtime").JSX.Element;
export declare function ErrorMessage({ id, error, className, }: {
    id?: string;
    error?: string;
    className?: string;
}): import("react/jsx-runtime").JSX.Element | null;
export declare function InfoHint({ content, label, className, }: {
    content: React.ReactNode;
    label?: string;
    className?: string;
}): import("react/jsx-runtime").JSX.Element;
export declare function Field({ id, label, children, description, hint, error, required, className, icon: Icon, }: FieldProps): import("react/jsx-runtime").JSX.Element;
export declare const fieldControlClassName = "vms-ui-control";
export interface InputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "size"> {
    label?: string;
    error?: string;
    description?: React.ReactNode;
    hint?: string;
    showAsterisk?: boolean;
    leftNode?: React.ReactNode;
    rightNode?: React.ReactNode;
    icon?: IconComponent;
    isLoading?: boolean;
}
declare const Input: React.ForwardRefExoticComponent<InputProps & React.RefAttributes<HTMLInputElement>>;
export declare const Textarea: React.ForwardRefExoticComponent<React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
    label?: string;
    error?: string;
    description?: string;
    hint?: string;
    showAsterisk?: boolean;
} & React.RefAttributes<HTMLTextAreaElement>>;
export declare const Select: React.ForwardRefExoticComponent<React.SelectHTMLAttributes<HTMLSelectElement> & {
    label?: string;
    error?: string;
    description?: string;
    hint?: string;
    showAsterisk?: boolean;
} & React.RefAttributes<HTMLSelectElement>>;
export declare const Checkbox: React.ForwardRefExoticComponent<React.InputHTMLAttributes<HTMLInputElement> & {
    label?: React.ReactNode;
    description?: React.ReactNode;
    hint?: string;
    compact?: boolean;
    error?: string;
} & React.RefAttributes<HTMLInputElement>>;
export declare function Switch({ checked, onChange, label, description, disabled, id, }: {
    checked: boolean;
    onChange: (next: boolean) => void;
    label: string;
    description?: string;
    disabled?: boolean;
    id?: string;
}): import("react/jsx-runtime").JSX.Element;
export { Button, Input };
