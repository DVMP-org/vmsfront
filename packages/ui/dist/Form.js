import {
  jsx as _jsx,
  Fragment as _Fragment,
  jsxs as _jsxs,
} from "react/jsx-runtime";
import * as React from "react";
import { Button } from "./Button";
import {
  cn,
  ControlSpinner,
  IconAlertCircle,
  IconChevronDown,
  IconInfo,
} from "./utils";
export function FormLabel({
  htmlFor,
  children,
  showAsterisk,
  error,
  className,
}) {
  return _jsx("label", {
    htmlFor: htmlFor,
    className: cn(
      "vms-ui-label",
      error ? "vms-ui-label--error" : undefined,
      className,
    ),
    children: showAsterisk
      ? _jsxs(_Fragment, {
          children: [
            children,
            _jsx("span", {
              "aria-hidden": "true",
              className: "vms-ui-required",
              children: "*",
            }),
            _jsx("span", {
              className: "vms-ui-sr-only",
              children: " (required)",
            }),
          ],
        })
      : children,
  });
}
export function ErrorMessage({ id, error, className }) {
  if (!error) return null;
  return _jsxs("p", {
    id: id,
    role: "alert",
    className: cn("vms-ui-error-message", className),
    children: [
      _jsx(IconAlertCircle, { className: "vms-ui-icon-sm" }),
      _jsx("span", { children: error }),
    ],
  });
}
export function InfoHint({ content, label = "More information", className }) {
  return _jsxs("span", {
    className: cn("vms-ui-tooltip", className),
    tabIndex: 0,
    children: [
      _jsx("button", {
        type: "button",
        "aria-label": label,
        className: "vms-ui-info-hint",
        children: _jsx(IconInfo, { className: "vms-ui-icon-sm" }),
      }),
      _jsx("span", {
        role: "tooltip",
        className: "vms-ui-tooltip__content",
        children: content,
      }),
    ],
  });
}
export function Field({
  id,
  label,
  children,
  description,
  hint,
  error,
  required = false,
  className,
  icon: Icon,
}) {
  const descriptionId = description ? `${id}-description` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy =
    [descriptionId, errorId].filter(Boolean).join(" ") || undefined;
  return _jsxs("div", {
    className: cn("vms-ui-field", className),
    children: [
      _jsxs("div", {
        className: "vms-ui-field__label-row",
        children: [
          _jsx(FormLabel, {
            htmlFor: id,
            showAsterisk: required,
            error: Boolean(error),
            children: label,
          }),
          hint
            ? _jsx(InfoHint, { content: hint, label: `About ${label}` })
            : null,
        ],
      }),
      _jsxs("div", {
        className: cn(
          "vms-ui-field__control",
          Icon && "vms-ui-field__control--icon",
        ),
        children: [
          Icon
            ? _jsx(Icon, {
                className: "vms-ui-field__icon",
                "aria-hidden": "true",
              })
            : null,
          children({
            id,
            required,
            "aria-describedby": describedBy,
            "aria-errormessage": errorId,
            "aria-invalid": error ? true : undefined,
          }),
        ],
      }),
      description
        ? _jsx("p", {
            id: descriptionId,
            className: "vms-ui-field__description",
            children: description,
          })
        : null,
      _jsx(ErrorMessage, { id: errorId, error: error }),
    ],
  });
}
export const fieldControlClassName = "vms-ui-control";
const Input = React.forwardRef(
  (
    {
      className,
      label,
      error,
      description,
      hint,
      showAsterisk,
      leftNode,
      rightNode,
      icon: Icon,
      isLoading,
      id,
      disabled,
      "aria-describedby": ariaDescribedBy,
      "aria-invalid": ariaInvalid,
      ...props
    },
    ref,
  ) => {
    const generatedId = React.useId();
    const inputId = id || `input-${generatedId.replace(/:/g, "")}`;
    const descriptionId = description ? `${inputId}-description` : undefined;
    const errorId = error ? `${inputId}-error` : undefined;
    const describedBy =
      [ariaDescribedBy, descriptionId, errorId].filter(Boolean).join(" ") ||
      undefined;
    const invalid =
      Boolean(error) ||
      (ariaInvalid !== undefined &&
        ariaInvalid !== false &&
        ariaInvalid !== "false");
    return _jsxs("div", {
      className: "vms-ui-field",
      children: [
        label
          ? _jsxs("div", {
              className: "vms-ui-field__label-row",
              children: [
                _jsx(FormLabel, {
                  htmlFor: inputId,
                  showAsterisk: showAsterisk,
                  error: invalid,
                  children: label,
                }),
                hint
                  ? _jsx(InfoHint, { content: hint, label: `About ${label}` })
                  : null,
              ],
            })
          : null,
        _jsxs("div", {
          className: cn(
            "vms-ui-control-shell",
            invalid && "vms-ui-control-shell--error",
            isLoading && "vms-ui-control-shell--loading",
            className,
          ),
          children: [
            leftNode
              ? _jsx("span", {
                  className: "vms-ui-control-side",
                  children: leftNode,
                })
              : null,
            Icon && !leftNode
              ? _jsx(Icon, {
                  className: "vms-ui-control-icon",
                  "aria-hidden": "true",
                })
              : null,
            _jsx("input", {
              ...props,
              ref: ref,
              id: inputId,
              disabled: disabled || isLoading,
              "aria-invalid": error ? true : invalid || undefined,
              "aria-describedby": describedBy,
              "aria-busy": isLoading || undefined,
              className: cn(fieldControlClassName, "vms-ui-control--inner"),
            }),
            isLoading
              ? _jsx(ControlSpinner, { className: "vms-ui-control-spinner" })
              : null,
            rightNode
              ? _jsx("span", {
                  className: "vms-ui-control-side",
                  children: rightNode,
                })
              : null,
          ],
        }),
        description
          ? _jsx("p", {
              id: descriptionId,
              className: "vms-ui-field__description",
              children: description,
            })
          : null,
        _jsx(ErrorMessage, { id: errorId, error: error }),
      ],
    });
  },
);
Input.displayName = "Input";
export const Textarea = React.forwardRef(
  (
    { className, label, error, description, hint, showAsterisk, id, ...props },
    ref,
  ) => {
    const generatedId = React.useId();
    const textareaId = id || `textarea-${generatedId.replace(/:/g, "")}`;
    const descriptionId = description ? `${textareaId}-description` : undefined;
    const errorId = error ? `${textareaId}-error` : undefined;
    return _jsxs("div", {
      className: "vms-ui-field",
      children: [
        label
          ? _jsxs("div", {
              className: "vms-ui-field__label-row",
              children: [
                _jsx(FormLabel, {
                  htmlFor: textareaId,
                  showAsterisk: showAsterisk,
                  error: Boolean(error),
                  children: label,
                }),
                hint
                  ? _jsx(InfoHint, { content: hint, label: `About ${label}` })
                  : null,
              ],
            })
          : null,
        _jsx("textarea", {
          ...props,
          ref: ref,
          id: textareaId,
          "aria-invalid": error ? true : props["aria-invalid"],
          "aria-describedby":
            [descriptionId, errorId].filter(Boolean).join(" ") || undefined,
          className: cn(fieldControlClassName, className),
        }),
        description
          ? _jsx("p", {
              id: descriptionId,
              className: "vms-ui-field__description",
              children: description,
            })
          : null,
        _jsx(ErrorMessage, { id: errorId, error: error }),
      ],
    });
  },
);
Textarea.displayName = "Textarea";
export const Select = React.forwardRef(
  (
    { className, label, error, description, hint, showAsterisk, id, ...props },
    ref,
  ) => {
    const generatedId = React.useId();
    const selectId = id || `select-${generatedId.replace(/:/g, "")}`;
    const descriptionId = description ? `${selectId}-description` : undefined;
    const errorId = error ? `${selectId}-error` : undefined;
    const control = _jsxs("span", {
      className: "vms-ui-select",
      children: [
        _jsx("select", {
          ...props,
          ref: ref,
          id: selectId,
          "aria-invalid": error ? true : props["aria-invalid"],
          "aria-describedby":
            [descriptionId, errorId].filter(Boolean).join(" ") || undefined,
          className: cn(
            fieldControlClassName,
            "vms-ui-select__control",
            className,
          ),
        }),
        _jsx(IconChevronDown, { className: "vms-ui-select__chevron" }),
      ],
    });
    if (!label && !description && !error && !hint) return control;
    return _jsxs("div", {
      className: "vms-ui-field",
      children: [
        label
          ? _jsxs("div", {
              className: "vms-ui-field__label-row",
              children: [
                _jsx(FormLabel, {
                  htmlFor: selectId,
                  showAsterisk: showAsterisk,
                  error: Boolean(error),
                  children: label,
                }),
                hint
                  ? _jsx(InfoHint, { content: hint, label: `About ${label}` })
                  : null,
              ],
            })
          : null,
        control,
        description
          ? _jsx("p", {
              id: descriptionId,
              className: "vms-ui-field__description",
              children: description,
            })
          : null,
        _jsx(ErrorMessage, { id: errorId, error: error }),
      ],
    });
  },
);
Select.displayName = "Select";
export const Checkbox = React.forwardRef(
  (
    {
      label,
      description,
      compact = false,
      className,
      id,
      "aria-describedby": ariaDescribedBy,
      "aria-invalid": ariaInvalid,
      ...props
    },
    ref,
  ) => {
    const generatedId = React.useId();
    const inputId = id || `checkbox-${generatedId.replace(/:/g, "")}`;
    const descriptionId = `${inputId}-description`;
    const describedBy =
      [ariaDescribedBy, description ? descriptionId : undefined]
        .filter(Boolean)
        .join(" ") || undefined;
    return _jsxs("div", {
      className: cn("vms-ui-checkbox", compact && "vms-ui-checkbox--compact"),
      children: [
        _jsxs("label", {
          htmlFor: inputId,
          className: "vms-ui-checkbox__label",
          children: [
            _jsx("input", {
              id: inputId,
              type: "checkbox",
              ref: ref,
              "aria-invalid": ariaInvalid,
              "aria-describedby": describedBy,
              className: cn("vms-ui-checkbox__input", className),
              ...props,
            }),
            label ? _jsx("span", { children: label }) : null,
          ],
        }),
        description
          ? _jsx("p", {
              id: descriptionId,
              className: "vms-ui-checkbox__description",
              children: description,
            })
          : null,
      ],
    });
  },
);
Checkbox.displayName = "Checkbox";
export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  id,
}) {
  const descriptionId = id ? `${id}-description` : undefined;
  return _jsxs("button", {
    type: "button",
    id: id,
    role: "switch",
    "aria-checked": checked,
    "aria-label": label,
    "aria-describedby": descriptionId,
    disabled: disabled,
    onClick: () => onChange(!checked),
    className: cn("vms-ui-switch", checked && "vms-ui-switch--checked"),
    children: [
      _jsx("span", {
        "aria-hidden": "true",
        className: "vms-ui-switch__thumb",
      }),
      description
        ? _jsx("span", {
            id: descriptionId,
            className: "vms-ui-sr-only",
            children: description,
          })
        : null,
    ],
  });
}
export { Button, Input };
//# sourceMappingURL=Form.js.map
