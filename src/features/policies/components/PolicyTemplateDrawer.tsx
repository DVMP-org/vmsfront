"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { FormDrawer, FormHint } from "@/components/ui/form/FormDrawer";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { ErrorMessage } from "@/components/ui/form/ErrorMessage";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { FormSection } from "@/components/ui/form/FormSection";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";

import type {
  PolicyDefinitionCatalog,
  PolicyDefinitionEntry,
  PolicyTemplate,
  PolicyValue,
} from "../api";
import { formatPolicyValue } from "../lib";
import { useCreatePolicyTemplate, useUpdatePolicyTemplate } from "../queries";
import { PolicyValueControl } from "./PolicyValueControl";

const CONTEXTS = [
  { value: "residential", label: "Residential" },
  { value: "commercial", label: "Commercial" },
  { value: "hospitality", label: "Hospitality" },
  { value: "mixed_use", label: "Mixed use" },
];

export function PolicyTemplateDrawer({
  slug,
  isOpen,
  onClose,
  template,
  catalog,
}: {
  slug: string;
  isOpen: boolean;
  onClose: () => void;
  template: PolicyTemplate | null;
  catalog?: PolicyDefinitionCatalog;
}) {
  const create = useCreatePolicyTemplate(slug);
  const update = useUpdatePolicyTemplate(slug);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [useCases, setUseCases] = useState<string[]>(["residential"]);
  const [values, setValues] = useState<Record<string, PolicyValue>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const requestError = create.isError
    ? parseApiError(create.error)
    : update.isError
      ? parseApiError(update.error)
      : null;
  const mappedRequestErrors = requestError
    ? mapApiFieldErrors(requestError.fieldErrors, {
        name: "policy-standard-name",
        description: "policy-standard-description",
        use_cases: "policy-standard-contexts",
      })
    : { errors: {}, hasUnmappedErrors: false };
  const fieldErrors = { ...mappedRequestErrors.errors, ...errors };
  const requestErrorAlert =
    requestError &&
    (mappedRequestErrors.hasUnmappedErrors ||
      !Object.keys(mappedRequestErrors.errors).length)
      ? requestError.message
      : null;

  useEffect(() => {
    if (!isOpen) return;
    setName(template?.name ?? "");
    setDescription(template?.description ?? "");
    setUseCases(template?.use_cases ?? ["residential"]);
    setValues(template?.values ?? {});
    setErrors({});
  }, [isOpen, template]);

  const groups = useMemo(() => {
    const definitions = catalog?.groups ?? [];
    return definitions
      .map((group) => ({
        ...group,
        policies: group.policies.filter((policy) =>
          useCases.some((useCase) => policy.domains.includes(useCase)),
        ),
      }))
      .filter((group) => group.policies.length > 0);
  }, [catalog?.groups, useCases]);

  function clearFieldError(fieldId: string) {
    setErrors((current) => {
      if (!current[fieldId]) return current;
      const next = { ...current };
      delete next[fieldId];
      return next;
    });
    if (create.isError) create.reset();
    if (update.isError) update.reset();
  }

  const toggleContext = (value: string) => {
    setUseCases((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value],
    );
    clearFieldError("policy-standard-contexts");
  };

  const togglePolicy = (policy: PolicyDefinitionEntry, enabled: boolean) => {
    if (create.isError) create.reset();
    if (update.isError) update.reset();
    setValues((current) => {
      const next = { ...current };
      if (enabled) next[policy.key] = policy.default;
      else delete next[policy.key];
      return next;
    });
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (create.isError) create.reset();
    if (update.isError) update.reset();
    const nextErrors: Record<string, string> = {};
    if (!name.trim()) {
      nextErrors["policy-standard-name"] = "Enter a name for this standard.";
    }
    if (useCases.length === 0) {
      nextErrors["policy-standard-contexts"] =
        "Select at least one operating context.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    const payload = {
      name: name.trim(),
      description: description.trim() || null,
      use_cases: useCases,
      values,
    };
    try {
      if (template) {
        await update.mutateAsync({ templateId: template.id, input: payload });
      } else {
        await create.mutateAsync(payload);
      }
    } catch {
      return;
    }
    onClose();
  };

  const isPending = create.isPending || update.isPending;

  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={template ? "Edit policy standard" : "New policy standard"}
      description="Choose the operating contexts this standard covers, then set only the policies it should define. Anything left unset keeps its platform or operating default."
      submitLabel={template ? "Save standard" : "Create standard"}
      onSubmit={submit}
      isSubmitting={isPending}
      canSubmit={Boolean(name.trim()) && useCases.length > 0}
      error={requestErrorAlert}
      footerNote="Assigning this standard does not overwrite an existing site override."
      size="lg"
    >
      <FormErrorSummary errors={fieldErrors} />
      <FormSection
        title="Standard"
        description="A name operators will recognise."
      >
        <Field
          id="policy-standard-name"
          label="Name"
          required
          error={fieldErrors["policy-standard-name"]}
        >
          {(control) => (
            <input
              {...control}
              className={fieldControlClassName}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                clearFieldError("policy-standard-name");
              }}
              placeholder="Estate operations standard"
              maxLength={120}
            />
          )}
        </Field>
        <Field
          id="policy-standard-description"
          label="Description"
          error={fieldErrors["policy-standard-description"]}
        >
          {(control) => (
            <textarea
              {...control}
              className={`${fieldControlClassName} min-h-20`}
              value={description}
              onChange={(event) => {
                setDescription(event.target.value);
                clearFieldError("policy-standard-description");
              }}
              placeholder="What this standard is for, and which sites should use it."
              rows={3}
            />
          )}
        </Field>
      </FormSection>

      <FormSection
        title="Applies to"
        description="A standard can be assigned only to a site whose operating context is selected here."
      >
        <div
          id="policy-standard-contexts"
          tabIndex={-1}
          aria-invalid={fieldErrors["policy-standard-contexts"] ? true : undefined}
          aria-describedby={
            fieldErrors["policy-standard-contexts"]
              ? "policy-standard-contexts-error"
              : undefined
          }
          aria-errormessage={
            fieldErrors["policy-standard-contexts"]
              ? "policy-standard-contexts-error"
              : undefined
          }
          className="grid gap-2 rounded-[var(--vms-radius-control)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] sm:grid-cols-2"
        >
          {CONTEXTS.map((context) => (
            <div
              key={context.value}
              className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] px-3"
            >
              <Checkbox
                id={`policy-standard-context-${context.value}`}
                label={context.label}
                checked={useCases.includes(context.value)}
                onChange={() => toggleContext(context.value)}
                className="rounded border-[var(--vms-line-strong)]"
              />
            </div>
          ))}
        </div>
        <ErrorMessage
          id="policy-standard-contexts-error"
          error={fieldErrors["policy-standard-contexts"]}
        />
        <FormHint>
          Mixed-use sites can use residential, commercial and hospitality
          policies.
        </FormHint>
      </FormSection>

      {groups.map((group) => (
        <FormSection
          key={group.key}
          title={group.label}
          description="Turn a policy on to include it in this standard."
        >
          <ul className="space-y-3">
            {group.policies.map((policy) => {
              const included = policy.key in values;
              return (
                <li
                  key={policy.key}
                  className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] p-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{policy.name}</p>
                      <p className="mt-1 text-xs leading-5 text-[var(--vms-ink-muted)]">
                        {policy.description}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant={included ? "outline" : "ghost"}
                      size="sm"
                      aria-pressed={included}
                      onClick={() => togglePolicy(policy, !included)}
                    >
                      {included ? "Included" : "Include"}
                    </Button>
                  </div>
                  {included ? (
                    <div className="mt-3 border-t border-[var(--vms-line)] pt-3">
                      <PolicyValueControl
                        policy={policy}
                        value={values[policy.key]}
                        onChange={(value) => {
                          if (create.isError) create.reset();
                          if (update.isError) update.reset();
                          setValues((current) => ({
                            ...current,
                            [policy.key]: value,
                          }));
                        }}
                      />
                      <p className="mt-2 text-xs text-[var(--vms-ink-muted)]">
                        Standard value:{" "}
                        {formatPolicyValue(policy, values[policy.key])}
                      </p>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </FormSection>
      ))}
    </FormDrawer>
  );
}
