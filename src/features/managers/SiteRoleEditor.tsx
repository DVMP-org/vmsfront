"use client";

import { useRef, useState } from "react";

import { PermissionSelector } from "@/components/admin/PermissionSelector";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormDrawer } from "@/components/ui/form/FormDrawer";
import { FormSection } from "@/components/ui/form/FormSection";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { parseApiError } from "@/lib/error-utils";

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
};

type RoleValidation = Partial<
  Record<"name" | "code" | "permissions", string>
>;

function roleDraft(role: SiteRole | null): RoleDraft {
  return {
    name: role?.name ?? "",
    code: role?.code ?? "",
    description: role?.description ?? "",
    permissions: role?.permissions_parsed ?? [],
  };
}

export function SiteRoleEditor({
  siteId,
  role,
  canEditPermissions,
  onClose,
  onSaved,
}: {
  siteId: string;
  role: SiteRole | null | "new";
  canEditPermissions: boolean;
  onClose: () => void;
  onSaved: (name: string, isNew: boolean) => void;
}) {
  const isOpen = role !== null;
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
  );
  const create = useCreateSiteRole(siteId);
  const update = useUpdateSiteRole(siteId);

  function clearRequestError() {
    if (create.isError) create.reset();
    if (update.isError) update.reset();
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
    if (canEditPermissions) input.permissions = draft.permissions;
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
      title={role === "new" ? "Create Site role" : "Edit Site role"}
      description="Role grants apply to Site administration only."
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
        create.isError || update.isError
          ? parseApiError(create.error || update.error).message
          : null
      }
      footerNote="Site role permissions apply only to Site administration."
    >
      <FormSection
        title="Role details"
        description="Give this role a clear name and stable code for Site access assignments."
      >
        <Field
          id="site-role-name"
          label="Role name"
          required
          error={validation.name}
        >
          {(control) => (
            <input
              {...control}
              ref={nameRef}
              className={fieldControlClassName}
              value={draft.name}
              onChange={(event) => {
                clearRequestError();
                setDraft((current) => ({ ...current, name: event.target.value }));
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
          error={validation.code}
        >
          {(control) => (
            <input
              {...control}
              ref={codeRef}
              className={fieldControlClassName}
              value={draft.code}
              onChange={(event) => {
                clearRequestError();
                setDraft((current) => ({ ...current, code: event.target.value }));
                setValidation((current) => ({ ...current, code: undefined }));
              }}
            />
          )}
        </Field>
        <Field id="site-role-description" label="Description">
          {(control) => (
            <textarea
              {...control}
              className={`${fieldControlClassName} min-h-20`}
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
      </FormSection>

      {canEditPermissions ? (
        <fieldset
          ref={permissionsRef}
          tabIndex={-1}
          aria-invalid={validation.permissions ? true : undefined}
          aria-describedby={
            validation.permissions ? "site-role-permissions-error" : undefined
          }
          className="space-y-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
        >
          <legend className="text-sm font-medium">Permissions</legend>
          <Checkbox
            label="Grant all Site permissions"
            checked={draft.permissions.includes("*")}
            onChange={(event) => {
              clearRequestError();
              setDraft((current) => ({
                ...current,
                permissions: event.target.checked ? ["*"] : [],
              }));
              setValidation((current) => ({ ...current, permissions: undefined }));
            }}
          />
          {!draft.permissions.includes("*") ? (
            permissions.isPending ? (
              <p role="status" className="text-sm text-[var(--vms-ink-muted)]">
                Loading Site permissions…
              </p>
            ) : permissions.isError && !permissions.data ? (
              <InlineAlert
                tone="danger"
                title="Site permissions could not be loaded"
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
          {validation.permissions ? (
            <p
              id="site-role-permissions-error"
              role="alert"
              className="text-sm text-[var(--vms-danger)]"
            >
              {validation.permissions}
            </p>
          ) : null}
        </fieldset>
      ) : (
        <InlineAlert tone="info" title="Permission editing is restricted">
          Your Site role does not include <code>roles.permissions</code>. This
          form can change role details only; assigned permission grants remain
          unchanged.
        </InlineAlert>
      )}
    </FormDrawer>
  );
}
