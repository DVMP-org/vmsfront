"use client";

import { useRef, useState } from "react";

import { PermissionSelector } from "@/components/admin/PermissionSelector";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormDrawer } from "@/components/ui/form/FormDrawer";
import { FormSection } from "@/components/ui/form/FormSection";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { parseApiError } from "@/lib/error-utils";
import { humanize } from "@/lib/strings";

import {
  useCreateSiteRole,
  useSiteRolePermissions,
  useUpdateSiteRole,
} from "./role-queries";
import type { SiteRole, SiteRoleInput } from "./api";

type RoleDraft = {
  name: string;
  code: string;
  description: string;
  permissions: string[];
  domain: string;
  maintenance_categories: string;
};

type RoleValidation = Partial<
  Record<"name" | "code" | "permissions" | "domain", string>
>;

const EMPLOYEE_DOMAINS = [
  "security",
  "cleaning",
  "maintenance",
  "hospitality",
  "general",
] as const;

function roleDraft(role: SiteRole | null): RoleDraft {
  return {
    name: role?.name ?? "",
    code: role?.code ?? "",
    description: role?.description ?? "",
    permissions: role?.permissions_parsed ?? [],
    domain: role?.domain ?? "general",
    maintenance_categories: (role?.maintenance_categories ?? []).join(", "),
  };
}

export function SiteRoleEditor({
  siteId,
  role,
  audience = "admin",
  canEditPermissions,
  onClose,
  onSaved,
}: {
  siteId: string;
  role: SiteRole | null | "new";
  audience?: "admin" | "employee";
  canEditPermissions: boolean;
  onClose: () => void;
  onSaved: (name: string, isNew: boolean) => void;
}) {
  const isOpen = role !== null;
  const isEmployee = audience === "employee";
  const [draft, setDraft] = useState<RoleDraft>(() =>
    roleDraft(role === "new" ? null : role),
  );
  const [validation, setValidation] = useState<RoleValidation>({});
  const nameRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const permissionsRef = useRef<HTMLFieldSetElement>(null);
  const permissions = useSiteRolePermissions(
    siteId,
    isOpen && canEditPermissions,
    audience,
  );
  const create = useCreateSiteRole(siteId);
  const update = useUpdateSiteRole(siteId);
  const request = create.isError
    ? parseApiError(create.error)
    : update.isError
      ? parseApiError(update.error)
      : null;
  const mappedRequestErrors = request
    ? mapApiFieldErrors(request.fieldErrors, {
        name: "site-role-name",
        code: "site-role-code",
        description: "site-role-description",
        permissions: "site-role-permissions",
        domain: "site-role-domain",
        maintenance_categories: "site-role-categories",
      })
    : { errors: {}, hasUnmappedErrors: false };

  function clearRequestError() {
    if (create.isError) create.reset();
    if (update.isError) update.reset();
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearRequestError();
    const name = draft.name.trim();
    const code = draft.code.trim().toLowerCase().replace(/\s+/g, "_");
    const next: RoleValidation = {};
    if (!name) next.name = "Enter a role name.";
    if (!code) {
      next.code = "Enter a role code.";
    } else if (!/^[a-z][a-z0-9_]*$/.test(code)) {
      next.code =
        "Use lowercase letters, numbers, and underscores. Start with a letter.";
    }
    if (canEditPermissions && !draft.permissions.length) {
      next.permissions = "Select at least one permission.";
    }
    if (isEmployee && draft.permissions.includes("*")) {
      next.permissions = "Employee roles use explicit permissions only.";
    }
    setValidation(next);
    if (Object.keys(next).length) {
      if (next.name) nameRef.current?.focus();
      else if (next.code) codeRef.current?.focus();
      else permissionsRef.current?.focus();
      return;
    }
    if (canEditPermissions && permissions.isError && !permissions.data) return;

    const input: SiteRoleInput = {
      name,
      code,
      description: draft.description.trim(),
    };
    if (isEmployee) {
      input.audience = "employee";
      input.domain = draft.domain as SiteRoleInput["domain"];
      input.maintenance_categories = draft.maintenance_categories
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean);
    }
    if (canEditPermissions) {
      input.permissions = isEmployee
        ? draft.permissions.filter((permission) => permission !== "*")
        : draft.permissions;
    }
    if (role === "new") {
      create.mutate(input, { onSuccess: () => onSaved(name, true) });
    } else if (role) {
      update.mutate(
        { roleId: role.id, input },
        { onSuccess: () => onSaved(name, false) },
      );
    }
  }

  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={
        role === "new"
          ? isEmployee
            ? "Create employee role"
            : "Create Site role"
          : isEmployee
            ? "Edit employee role"
            : "Edit Site role"
      }
      description={
        isEmployee
          ? "Employee roles give Site staff explicit permissions. They are separate from Site administrator roles."
          : "Role grants apply to Site administration only."
      }
      size="lg"
      onSubmit={submit}
      submitLabel={role === "new" ? "Create role" : "Save role"}
      isSubmitting={create.isPending || update.isPending}
      canSubmit={
        !(
          canEditPermissions &&
          !draft.permissions.includes("*") &&
          !permissions.data
        )
      }
      error={
        request &&
        (mappedRequestErrors.hasUnmappedErrors ||
          !Object.keys(mappedRequestErrors.errors).length)
          ? request.message
          : null
      }
      footerNote={
        isEmployee
          ? "Employee roles use explicit permissions only. They never include wildcard or Site administrator access."
          : "Site role permissions apply only to Site administration."
      }
    >
      <FormSection
        title="Role details"
        description={
          isEmployee
            ? "Give this role a name, code, staff domain and optional work categories."
            : "Give this role a name and code for Site access assignments."
        }
      >
        <FormErrorSummary
          errors={mappedRequestErrors.errors}
          className="mb-2"
        />
        <Field
          id="site-role-name"
          label="Role name"
          required
          error={
            validation.name ?? mappedRequestErrors.errors["site-role-name"]
          }
        >
          {(control) => (
            <input
              {...control}
              ref={nameRef}
              className={fieldControlClassName}
              maxLength={100}
              value={draft.name}
              onChange={(event) => {
                clearRequestError();
                setDraft((current) => ({
                  ...current,
                  name: event.target.value,
                }));
                setValidation((current) => ({ ...current, name: undefined }));
              }}
            />
          )}
        </Field>
        <Field
          id="site-role-code"
          label="Role code"
          required
          description="Lowercase letters, numbers, and underscores."
          error={
            validation.code ?? mappedRequestErrors.errors["site-role-code"]
          }
        >
          {(control) => (
            <input
              {...control}
              ref={codeRef}
              className={fieldControlClassName}
              maxLength={100}
              value={draft.code}
              onChange={(event) => {
                clearRequestError();
                setDraft((current) => ({
                  ...current,
                  code: event.target.value,
                }));
                setValidation((current) => ({ ...current, code: undefined }));
              }}
            />
          )}
        </Field>
        <Field
          id="site-role-description"
          label="Description"
          error={mappedRequestErrors.errors["site-role-description"]}
        >
          {(control) => (
            <textarea
              {...control}
              className={`${fieldControlClassName} min-h-20`}
              maxLength={255}
              value={draft.description}
              onChange={(event) => {
                clearRequestError();
                setDraft((current) => ({
                  ...current,
                  description: event.target.value,
                }));
              }}
            />
          )}
        </Field>
        {isEmployee ? (
          <>
            <Field
              id="site-role-domain"
              label="Employee domain"
              required
              error={
                validation.domain ??
                mappedRequestErrors.errors["site-role-domain"]
              }
            >
              {(control) => (
                <select
                  {...control}
                  className={fieldControlClassName}
                  value={draft.domain}
                  onChange={(event) => {
                    clearRequestError();
                    setDraft((current) => ({
                      ...current,
                      domain: event.target.value,
                    }));
                    setValidation((current) => ({
                      ...current,
                      domain: undefined,
                    }));
                  }}
                >
                  {EMPLOYEE_DOMAINS.map((domain) => (
                    <option key={domain} value={domain}>
                      {humanize(domain)}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field
              id="site-role-categories"
              label="Work categories"
              description="Optional comma-separated categories, such as plumbing, electrical or cleaning."
              error={mappedRequestErrors.errors["site-role-categories"]}
            >
              {(control) => (
                <input
                  {...control}
                  className={fieldControlClassName}
                  value={draft.maintenance_categories}
                  onChange={(event) => {
                    clearRequestError();
                    setDraft((current) => ({
                      ...current,
                      maintenance_categories: event.target.value,
                    }));
                  }}
                />
              )}
            </Field>
          </>
        ) : null}
      </FormSection>

      {canEditPermissions ? (
        <fieldset
          id="site-role-permissions"
          ref={permissionsRef}
          tabIndex={-1}
          aria-invalid={
            validation.permissions ||
            mappedRequestErrors.errors["site-role-permissions"]
              ? true
              : undefined
          }
          aria-describedby={
            validation.permissions ||
            mappedRequestErrors.errors["site-role-permissions"]
              ? "site-role-permissions-error"
              : undefined
          }
          className="space-y-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
        >
          <legend className="text-sm font-medium">Permissions</legend>
          {!isEmployee ? (
            <Checkbox
              label="Grant all Site permissions"
              checked={draft.permissions.includes("*")}
              onChange={(event) => {
                clearRequestError();
                setDraft((current) => ({
                  ...current,
                  permissions: event.target.checked ? ["*"] : [],
                }));
                setValidation((current) => ({
                  ...current,
                  permissions: undefined,
                }));
              }}
            />
          ) : null}
          {isEmployee || !draft.permissions.includes("*") ? (
            permissions.isPending ? (
              <p role="status" className="text-sm text-[var(--vms-ink-muted)]">
                Loading permissions…
              </p>
            ) : permissions.isError && !permissions.data ? (
              <InlineAlert
                tone="danger"
                title="Could not load permissions"
                action={
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-11"
                    disabled={permissions.isFetching}
                    onClick={() => void permissions.refetch()}
                  >
                    {permissions.isFetching ? "Retrying…" : "Retry"}
                  </Button>
                }
              />
            ) : permissions.data ? (
              <PermissionSelector
                permissions={permissions.data}
                value={draft.permissions}
                onChange={(value) => {
                  clearRequestError();
                  setDraft((current) => ({ ...current, permissions: value }));
                  setValidation((current) => ({
                    ...current,
                    permissions: undefined,
                  }));
                }}
              />
            ) : null
          ) : null}
          {validation.permissions ||
          mappedRequestErrors.errors["site-role-permissions"] ? (
            <p
              id="site-role-permissions-error"
              role="alert"
              className="text-sm text-[var(--vms-danger)]"
            >
              {validation.permissions ??
                mappedRequestErrors.errors["site-role-permissions"]}
            </p>
          ) : null}
        </fieldset>
      ) : (
        <InlineAlert tone="info" title="Permission editing is restricted">
          You do not have permission to edit role permissions. You can update
          role details, but existing permissions stay unchanged.
        </InlineAlert>
      )}
    </FormDrawer>
  );
}
