"use client";

import { FormEvent, useEffect, useState } from "react";
import { Wrench } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Modal } from "@/components/ui/Modal";
import { domainExperience, type DomainUseCase } from "@/config/domains";
import type { PlaceTreeNode } from "@/features/places/api";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { humanize } from "@/lib/strings";
import { type MaintenanceCreateInput, type MaintenanceRequest } from "./api";

export function MaintenanceForm({
  open,
  domain,
  siteId,
  spaces,
  pending,
  serverError,
  onClose,
  onSubmit,
}: {
  open: boolean;
  domain: DomainUseCase;
  siteId: string;
  spaces: PlaceTreeNode[];
  pending: boolean;
  serverError: unknown;
  onClose: () => void;
  onSubmit: (body: MaintenanceCreateInput) => void;
}) {
  const experience = domainExperience(domain)!;
  const [values, setValues] = useState({
    place_id: "",
    category: experience.maintenance.categories[0],
    title: "",
    description: "",
    priority: "normal" as MaintenanceRequest["priority"],
    request_type: "request" as MaintenanceRequest["request_type"],
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!serverError) return;
    const parsed = parseApiError(serverError);
    const mapped = mapApiFieldErrors(parsed.fieldErrors, {
      place_id: "maintenance-space",
      category: "maintenance-category",
      title: "maintenance-title",
      description: "maintenance-description",
      priority: "maintenance-priority",
    });
    setErrors({
      ...mapped.errors,
      ...(mapped.hasUnmappedErrors || !Object.keys(mapped.errors).length
        ? { form: parsed.message }
        : {}),
    });
  }, [serverError]);

  function update<Key extends keyof typeof values>(
    key: Key,
    value: (typeof values)[Key],
    fieldId: string,
  ) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[fieldId] && !current.form) return current;
      const next = { ...current };
      delete next[fieldId];
      delete next.form;
      return next;
    });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!values.place_id) next["maintenance-space"] = "Choose a space.";
    if (values.title.trim().length < 3) {
      next["maintenance-title"] = "Enter a title of at least 3 characters.";
    }
    if (values.description.trim().length < 10) {
      next["maintenance-description"] =
        "Describe the issue in at least 10 characters.";
    }
    if (Object.keys(next).length) {
      setErrors(next);
      return;
    }
    onSubmit({
      site_id: siteId,
      place_id: values.place_id,
      domain,
      request_type: values.request_type,
      category: values.category,
      title: values.title.trim(),
      description: values.description.trim(),
      priority: values.priority,
      requires_access_authorization:
        !!experience.maintenance.requires_access_authorization,
      affects_room_availability:
        !!experience.maintenance.affects_room_availability,
      expense_allocation_required:
        !!experience.maintenance.requires_expense_allocation,
    });
  }

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title={`New ${experience.terminology.maintenance.toLowerCase()}`}
      description="This creates a maintenance record."
    >
      <form onSubmit={submit} className="space-y-4 p-5">
        <FormErrorSummary
          errors={Object.fromEntries(
            Object.entries(errors).filter(([field]) => field !== "form"),
          )}
        />
        {errors.form ? (
          <InlineAlert tone="danger" title="Could not create request">
            {errors.form}
          </InlineAlert>
        ) : null}
        <Field
          id="maintenance-space"
          label="Space / zone"
          required
          error={errors["maintenance-space"]}
        >
          {(control) => (
            <select
              {...control}
              value={values.place_id}
              onChange={(event) =>
                update("place_id", event.target.value, "maintenance-space")
              }
              className={fieldControlClassName}
            >
              <option value="">Select space</option>
              {spaces.map((space) => (
                <option key={space.id} value={space.id}>
                  {space.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="maintenance-category"
            label="Category"
            error={errors["maintenance-category"]}
          >
            {(control) => (
              <select
                {...control}
                value={values.category}
                onChange={(event) =>
                  update(
                    "category",
                    event.target.value,
                    "maintenance-category",
                  )
                }
                className={fieldControlClassName}
              >
                {experience.maintenance.categories.map((category) => (
                  <option key={category} value={category}>
                    {humanize(category)}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field
            id="maintenance-priority"
            label="Priority"
            error={errors["maintenance-priority"]}
          >
            {(control) => (
              <select
                {...control}
                value={values.priority}
                onChange={(event) =>
                  update(
                    "priority",
                    event.target.value as MaintenanceRequest["priority"],
                    "maintenance-priority",
                  )
                }
                className={fieldControlClassName}
              >
                {["low", "normal", "high", "urgent"].map((priority) => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
        <Field
          id="maintenance-title"
          label="Title"
          required
          error={errors["maintenance-title"]}
        >
          {(control) => (
            <input
              {...control}
              value={values.title}
              maxLength={180}
              onChange={(event) =>
                update("title", event.target.value, "maintenance-title")
              }
              className={fieldControlClassName}
            />
          )}
        </Field>
        <Field
          id="maintenance-description"
          label="Description"
          required
          error={errors["maintenance-description"]}
        >
          {(control) => (
            <textarea
              {...control}
              value={values.description}
              maxLength={10000}
              onChange={(event) =>
                update(
                  "description",
                  event.target.value,
                  "maintenance-description",
                )
              }
              className={fieldControlClassName}
            />
          )}
        </Field>
        <div className="flex justify-end">
          <Button type="submit" isLoading={pending}>
            <Wrench className="h-4 w-4" />
            Create request
          </Button>
        </div>
      </form>
    </Modal>
  );
}
