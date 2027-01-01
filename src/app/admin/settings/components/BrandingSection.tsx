"use client";

import { useId, useState } from "react";
import {
  useBrandingThemes,
  useActiveBrandingTheme,
  useCreateBrandingTheme,
  useUpdateBrandingTheme,
  useDeleteBrandingTheme,
  useActivateBrandingTheme,
} from "@/hooks/use-admin-branding";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/Table";
import { Modal } from "@/components/ui/Modal";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { parseApiError } from "@/lib/error-utils";
import {
  BrandingTheme,
  CreateBrandingThemeRequest,
  UpdateBrandingThemeRequest,
} from "@/types";
import {
  Palette,
  Plus,
  Edit,
  Trash2,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { AttachmentManager } from "@/features/files/components/AttachmentManager";
import { useAppStore } from "@/store/app-store";
import { formatDate } from "@/lib/datetime";

interface ThemeFormState {
  name: string;
  primary_color: string;
  secondary_color: string;
  logo_url: string;
  dark_logo_url: string;
  favicon_url: string;
  custom_css: string;
  custom_js: string;
}

const initialFormState: ThemeFormState = {
  name: "",
  primary_color: "#213928",
  secondary_color: "#64748b",
  logo_url: "",
  dark_logo_url: "",
  favicon_url: "",
  custom_css: "",
  custom_js: "",
};

export function BrandingSection() {
  const organization = useAppStore((state) => state.organization);
  const createFormId = useId();
  const editFormId = useId();
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [formState, setFormState] = useState<ThemeFormState>(initialFormState);
  const [editingTheme, setEditingTheme] = useState<BrandingTheme | null>(null);
  const [deletingTheme, setDeletingTheme] = useState<BrandingTheme | null>(
    null,
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const { data: themes, isLoading: themesLoading } = useBrandingThemes();
  const { data: activeTheme } = useActiveBrandingTheme();
  const createTheme = useCreateBrandingTheme();
  const updateTheme = useUpdateBrandingTheme();
  const deleteTheme = useDeleteBrandingTheme();
  const activateTheme = useActivateBrandingTheme();

  const knownThemeFields = [
    "name",
    "primary_color",
    "secondary_color",
    "logo_url",
    "dark_logo_url",
    "favicon_url",
    "custom_css",
    "custom_js",
    "active",
  ];

  function themeErrorState(error: unknown, isError: boolean) {
    if (!isError) {
      return { serverFieldErrors: {} as Record<string, string>, formError: null as string | null };
    }
    const parsed = parseApiError(error);
    const serverFieldErrors = parsed.fieldErrors;
    const hasUnmapped = Object.keys(serverFieldErrors).some(
      (field) => !knownThemeFields.includes(field),
    );
    return {
      serverFieldErrors,
      formError:
        Object.keys(serverFieldErrors).length === 0 || hasUnmapped
          ? parsed.message
          : null,
    };
  }

  const createErrorState = themeErrorState(
    createTheme.error,
    Boolean(createTheme.isError),
  );
  const updateErrorState = themeErrorState(
    updateTheme.error,
    Boolean(updateTheme.isError),
  );
  const fieldError = (
    serverFieldErrors: Record<string, string>,
    field: string,
  ) => fieldErrors[field] || serverFieldErrors[field];
  const createFieldError = (field: string) =>
    fieldError(createErrorState.serverFieldErrors, field);
  const updateFieldError = (field: string) =>
    fieldError(updateErrorState.serverFieldErrors, field);

  function resetThemeMutations() {
    createTheme.reset?.();
    updateTheme.reset?.();
  }

  function clearError(...fields: string[]) {
    setFormError(null);
    setFieldErrors((current) => {
      if (!fields.some((field) => current[field])) return current;
      const next = { ...current };
      fields.forEach((field) => delete next[field]);
      return next;
    });
    resetThemeMutations();
  }

  const handleOpenCreateModal = () => {
    setFormState(initialFormState);
    setFieldErrors({});
    setFormError(null);
    resetThemeMutations();
    setCreateModalOpen(true);
  };

  const handleOpenEditModal = (theme: BrandingTheme) => {
    setEditingTheme(theme);
    setFieldErrors({});
    setFormError(null);
    resetThemeMutations();
    setFormState({
      name: theme.name || "",
      primary_color: theme.primary_color || "#213928",
      secondary_color: theme.secondary_color || "#64748b",
      logo_url: theme.logo_url || "",
      dark_logo_url: theme.dark_logo_url || "",
      favicon_url: theme.favicon_url || "",
      custom_css: theme.custom_css || "",
      custom_js: theme.custom_js || "",
    });
    setEditModalOpen(true);
  };

  const handleOpenDeleteModal = (theme: BrandingTheme) => {
    setDeletingTheme(theme);
    setDeleteModalOpen(true);
  };

  const handleCreateTheme = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFieldErrors({});
    setFormError(null);
    const data: CreateBrandingThemeRequest = {
      name: formState.name.trim(),
      primary_color: formState.primary_color,
      secondary_color: formState.secondary_color,
      logo_url: formState.logo_url.trim() || undefined,
      dark_logo_url: formState.dark_logo_url.trim() || undefined,
      favicon_url: formState.favicon_url.trim() || undefined,
      custom_css: formState.custom_css.trim() || undefined,
      custom_js: formState.custom_js.trim() || undefined,
    };

    createTheme.mutate(data, {
      onSuccess: () => {
        setCreateModalOpen(false);
        setFormState(initialFormState);
        setFieldErrors({});
        setFormError(null);
      },
      onError: (error: unknown) => {
        const parsed = parseApiError(error);
        const nextFieldErrors: Record<string, string> = {};
        let hasUnmappedError = false;
        for (const [field, message] of Object.entries(parsed.fieldErrors)) {
          if (knownThemeFields.includes(field)) nextFieldErrors[field] = message;
          else hasUnmappedError = true;
        }
        setFieldErrors(nextFieldErrors);
        setFormError(
          Object.keys(parsed.fieldErrors).length === 0 || hasUnmappedError
            ? parsed.message
            : null,
        );
      },
    });
  };

  const handleUpdateTheme = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingTheme) return;

    const data: UpdateBrandingThemeRequest = {
      name: formState.name.trim() || editingTheme.name,
      primary_color: formState.primary_color || editingTheme.primary_color,
      secondary_color:
        formState.secondary_color || editingTheme.secondary_color,
      logo_url: formState.logo_url.trim() || null,
      dark_logo_url: formState.dark_logo_url.trim() || null,
      favicon_url: formState.favicon_url.trim() || null,
      custom_css: formState.custom_css.trim() || null,
      custom_js: formState.custom_js.trim() || null,
      active: editingTheme.active,
    };

    updateTheme.mutate(
      { themeId: editingTheme.id, data },
      {
        onSuccess: () => {
          setEditModalOpen(false);
          setEditingTheme(null);
          setFormState(initialFormState);
          setFieldErrors({});
          setFormError(null);
        },
        onError: (error: unknown) => {
          const parsed = parseApiError(error);
          const nextFieldErrors: Record<string, string> = {};
          let hasUnmappedError = false;
          for (const [field, message] of Object.entries(parsed.fieldErrors)) {
            if (knownThemeFields.includes(field)) nextFieldErrors[field] = message;
            else hasUnmappedError = true;
          }
          setFieldErrors(nextFieldErrors);
          setFormError(
            Object.keys(parsed.fieldErrors).length === 0 || hasUnmappedError
              ? parsed.message
              : null,
          );
        },
      },
    );
  };

  const handleDeleteTheme = () => {
    if (!deletingTheme) return;
    deleteTheme.mutate(deletingTheme.id, {
      onSuccess: () => {
        setDeleteModalOpen(false);
        setDeletingTheme(null);
      },
    });
  };

  const handleActivateTheme = (themeId: string) => {
    activateTheme.mutate(themeId);
  };

  if (themesLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none text-[var(--vms-ink-muted)]" />
      </div>
    );
  }

  return (
    <>
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="text-xs text-muted-foreground">
            Create and manage branding themes
          </p>
        </div>
        <Button
          size="sm"
          onClick={handleOpenCreateModal}
          className="h-8 text-xs"
        >
          <Plus className="h-3.5 w-3.5 mr-1.5" />
          Create Theme
        </Button>
      </div>

      {organization?.id ? (
        <div className="mb-4 rounded-lg border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4">
          <AttachmentManager
            entityType="organization"
            entityId={organization.id}
            category="logo"
            variant="single"
            isPublic
            allowCrop
            aspect="wide"
            title="Organization logo"
            description="Used in settings, as the default mark for new Sites, and on public pages that have no Site logo."
          />
        </div>
      ) : null}

      {activeTheme && (
        <div className="border border-green-200 bg-green-50/50 rounded-lg p-3 mb-4">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-600" />
            <div>
              <p className="text-sm font-medium text-green-900">
                Active Theme: {activeTheme.name}
              </p>
              <p className="text-xs text-green-700">
                This theme is currently applied to your application.
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="border border-[var(--vms-line)] rounded-lg">
        <div className="border-b border-[var(--vms-line)] px-4 py-3">
          <h2 className="text-sm font-semibold text-foreground">
            Branding Themes
          </h2>
        </div>
        {!themes || themes.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-muted-foreground">
            No branding themes yet. Create your first theme to customize the
            appearance.
          </div>
        ) : (
          <Table
            scrollLabel="Branding themes"
            scrollHint="Scroll horizontally to compare theme colours, status and dates."
          >
            <TableHeader>
              <TableRow>
                <TableHead>Theme</TableHead>
                <TableHead>Colors</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {themes.map((theme) => {
                const isActive = theme.active || theme.id === activeTheme?.id;
                return (
                  <TableRow key={theme.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div
                          className="h-8 w-8 rounded border flex items-center justify-center"
                          style={{
                            background: `linear-gradient(135deg, ${theme.primary_color} 0%, ${theme.secondary_color} 100%)`,
                          }}
                        >
                          <Palette className="h-4 w-4 text-white" />
                        </div>
                        <div>
                          <div className="text-sm font-medium text-foreground">
                            {theme.name}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            #{theme.id.slice(0, 8)}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <div
                          className="h-5 w-5 rounded-full border border-[var(--vms-line)]"
                          style={{ backgroundColor: theme.primary_color }}
                          title={`Primary: ${theme.primary_color}`}
                        />
                        <div
                          className="h-5 w-5 rounded-full border border-[var(--vms-line)]"
                          style={{ backgroundColor: theme.secondary_color }}
                          title={`Secondary: ${theme.secondary_color}`}
                        />
                      </div>
                    </TableCell>
                    <TableCell>
                      {isActive ? (
                        <Badge className="bg-green-500 text-white text-xs">
                          <CheckCircle2 className="h-3 w-3 mr-1" />
                          Active
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="text-xs">
                          Inactive
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {theme.created_at ? formatDate(theme.created_at) : "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1.5">
                        {!isActive && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleActivateTheme(theme.id)}
                            isLoading={activateTheme.isPending}
                            className="h-7 px-2 text-xs"
                          >
                            Activate
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenEditModal(theme)}
                          aria-label={`Edit ${theme.name}`}
                          className="h-7 px-2"
                        >
                          <Edit className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleOpenDeleteModal(theme)}
                          aria-label={`Delete ${theme.name}`}
                          isLoading={
                            deleteTheme.isPending &&
                            deletingTheme?.id === theme.id
                          }
                          className="h-7 px-2"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Create Modal */}
      <Modal
        isOpen={createModalOpen}
        onClose={() => {
          if (!createTheme.isPending) {
            setCreateModalOpen(false);
            setFormState(initialFormState);
            resetThemeMutations();
          }
        }}
        title="Create Branding Theme"
        size="lg"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="ghost"
              className="min-h-11"
              disabled={createTheme.isPending}
              onClick={() => {
                setCreateModalOpen(false);
                setFormState(initialFormState);
                resetThemeMutations();
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form={createFormId}
              className="min-h-11"
              isLoading={createTheme.isPending}
            >
              Create Theme
            </Button>
          </div>
        }
      >
        <form
          id={createFormId}
          onSubmit={handleCreateTheme}
          className="space-y-4"
        >
          {createErrorState.formError ? (
            <InlineAlert tone="danger" title="Theme could not be created">
              {createErrorState.formError}
            </InlineAlert>
          ) : null}
          <Input
            label="Theme Name"
            placeholder="Corporate Theme"
            value={formState.name}
            error={createFieldError("name")}
            onChange={(e) => {
              clearError("name");
              setFormState((prev) => ({ ...prev, name: e.target.value }));
            }}
            required
          />

          <div className="grid gap-4 md:grid-cols-2">
            <Field
              id={`${createFormId}-primary-color`}
              label="Primary color"
              required
              error={createFieldError("primary_color")}
            >
              {(control) => (
                <div className="flex gap-2">
                  <input
                    aria-label="Choose primary color"
                    type="color"
                    aria-invalid={createFieldError("primary_color") ? true : undefined}
                    value={formState.primary_color}
                    onChange={(e) => {
                      clearError("primary_color");
                      setFormState((prev) => ({
                        ...prev,
                        primary_color: e.target.value,
                      }));
                    }}
                    className="h-11 w-14 shrink-0 cursor-pointer rounded-[var(--vms-radius-control)] border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] p-1"
                  />
                  <Input
                    {...control}
                    value={formState.primary_color}
                    onChange={(e) => {
                      clearError("primary_color");
                      setFormState((prev) => ({
                        ...prev,
                        primary_color: e.target.value,
                      }));
                    }}
                    placeholder="#213928"
                  />
                </div>
              )}
            </Field>

            <Field
              id={`${createFormId}-secondary-color`}
              label="Secondary color"
              required
              error={createFieldError("secondary_color")}
            >
              {(control) => (
                <div className="flex gap-2">
                  <input
                    aria-label="Choose secondary color"
                    type="color"
                    aria-invalid={createFieldError("secondary_color") ? true : undefined}
                    value={formState.secondary_color}
                    onChange={(e) => {
                      clearError("secondary_color");
                      setFormState((prev) => ({
                        ...prev,
                        secondary_color: e.target.value,
                      }));
                    }}
                    className="h-11 w-14 shrink-0 cursor-pointer rounded-[var(--vms-radius-control)] border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] p-1"
                  />
                  <Input
                    {...control}
                    value={formState.secondary_color}
                    onChange={(e) => {
                      clearError("secondary_color");
                      setFormState((prev) => ({
                        ...prev,
                        secondary_color: e.target.value,
                      }));
                    }}
                    placeholder="#64748b"
                  />
                </div>
              )}
            </Field>
          </div>

          <Input
            label="Logo URL"
            placeholder="https://example.com/logo.png"
            value={formState.logo_url}
            error={createFieldError("logo_url")}
            onChange={(e) => {
              clearError("logo_url");
              setFormState((prev) => ({ ...prev, logo_url: e.target.value }));
            }}
            type="url"
          />

          <Input
            label="Dark Mode Logo URL"
            placeholder="https://example.com/logo-dark.png"
            value={formState.dark_logo_url}
            error={createFieldError("dark_logo_url")}
            onChange={(e) => {
              clearError("dark_logo_url");
              setFormState((prev) => ({
                ...prev,
                dark_logo_url: e.target.value,
              }));
            }}
            type="url"
          />

          <Input
            label="Favicon URL"
            placeholder="https://example.com/favicon.ico"
            value={formState.favicon_url}
            error={createFieldError("favicon_url")}
            onChange={(e) => {
              clearError("favicon_url");
              setFormState((prev) => ({ ...prev, favicon_url: e.target.value }));
            }}
            type="url"
          />

          <Field
            id={`${createFormId}-custom-css`}
            label="Custom CSS"
            error={createFieldError("custom_css")}
          >
            {(control) => (
              <textarea
                {...control}
                value={formState.custom_css}
                onChange={(e) => {
                  clearError("custom_css");
                  setFormState((prev) => ({
                    ...prev,
                    custom_css: e.target.value,
                  }));
                }}
                placeholder=":root { --custom-var: value; }"
                className={`${fieldControlClassName} min-h-28 resize-y font-mono`}
              />
            )}
          </Field>

          <Field
            id={`${createFormId}-custom-js`}
            label="Custom JavaScript"
            error={createFieldError("custom_js")}
          >
            {(control) => (
              <textarea
                {...control}
                value={formState.custom_js}
                onChange={(e) => {
                  clearError("custom_js");
                  setFormState((prev) => ({
                    ...prev,
                    custom_js: e.target.value,
                  }));
                }}
                placeholder="console.log('Custom JS');"
                className={`${fieldControlClassName} min-h-28 resize-y font-mono`}
              />
            )}
          </Field>
        </form>
      </Modal>

      {/* Edit Modal */}
      <Modal
        isOpen={editModalOpen}
        onClose={() => {
          if (!updateTheme.isPending) {
            setEditModalOpen(false);
            setEditingTheme(null);
            setFormState(initialFormState);
            resetThemeMutations();
          }
        }}
        title="Edit Branding Theme"
        size="lg"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="ghost"
              className="min-h-11"
              disabled={updateTheme.isPending}
              onClick={() => {
                setEditModalOpen(false);
                setEditingTheme(null);
                setFormState(initialFormState);
                resetThemeMutations();
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form={editFormId}
              className="min-h-11"
              isLoading={updateTheme.isPending}
            >
              Update Theme
            </Button>
          </div>
        }
      >
        <form
          id={editFormId}
          onSubmit={handleUpdateTheme}
          className="space-y-4"
        >
          {updateErrorState.formError ? (
            <InlineAlert tone="danger" title="Theme could not be updated">
              {updateErrorState.formError}
            </InlineAlert>
          ) : null}
          <Input
            label="Theme Name"
            placeholder="Corporate Theme"
            value={formState.name}
            error={updateFieldError("name")}
            onChange={(e) => {
              clearError("name");
              setFormState((prev) => ({ ...prev, name: e.target.value }));
            }}
            required
          />

          <div className="grid gap-4 md:grid-cols-2">
            <Field
              id={`${editFormId}-primary-color`}
              label="Primary color"
              required
              error={updateFieldError("primary_color")}
            >
              {(control) => (
                <div className="flex gap-2">
                  <input
                    aria-label="Choose primary color"
                    type="color"
                    aria-invalid={updateFieldError("primary_color") ? true : undefined}
                    value={formState.primary_color}
                    onChange={(e) => {
                      clearError("primary_color");
                      setFormState((prev) => ({
                        ...prev,
                        primary_color: e.target.value,
                      }));
                    }}
                    className="h-11 w-14 shrink-0 cursor-pointer rounded-[var(--vms-radius-control)] border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] p-1"
                  />
                  <Input
                    {...control}
                    value={formState.primary_color}
                    onChange={(e) => {
                      clearError("primary_color");
                      setFormState((prev) => ({
                        ...prev,
                        primary_color: e.target.value,
                      }));
                    }}
                    placeholder="#213928"
                  />
                </div>
              )}
            </Field>

            <Field
              id={`${editFormId}-secondary-color`}
              label="Secondary color"
              required
              error={updateFieldError("secondary_color")}
            >
              {(control) => (
                <div className="flex gap-2">
                  <input
                    aria-label="Choose secondary color"
                    type="color"
                    aria-invalid={updateFieldError("secondary_color") ? true : undefined}
                    value={formState.secondary_color}
                    onChange={(e) => {
                      clearError("secondary_color");
                      setFormState((prev) => ({
                        ...prev,
                        secondary_color: e.target.value,
                      }));
                    }}
                    className="h-11 w-14 shrink-0 cursor-pointer rounded-[var(--vms-radius-control)] border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] p-1"
                  />
                  <Input
                    {...control}
                    value={formState.secondary_color}
                    onChange={(e) => {
                      clearError("secondary_color");
                      setFormState((prev) => ({
                        ...prev,
                        secondary_color: e.target.value,
                      }));
                    }}
                    placeholder="#64748b"
                  />
                </div>
              )}
            </Field>
          </div>

          <Input
            label="Logo URL"
            placeholder="https://example.com/logo.png"
            value={formState.logo_url}
            error={updateFieldError("logo_url")}
            onChange={(e) => {
              clearError("logo_url");
              setFormState((prev) => ({ ...prev, logo_url: e.target.value }));
            }}
            type="url"
          />

          <Input
            label="Dark Mode Logo URL"
            placeholder="https://example.com/logo-dark.png"
            value={formState.dark_logo_url}
            error={updateFieldError("dark_logo_url")}
            onChange={(e) => {
              clearError("dark_logo_url");
              setFormState((prev) => ({
                ...prev,
                dark_logo_url: e.target.value,
              }));
            }}
            type="url"
          />

          <Input
            label="Favicon URL"
            placeholder="https://example.com/favicon.ico"
            value={formState.favicon_url}
            error={updateFieldError("favicon_url")}
            onChange={(e) => {
              clearError("favicon_url");
              setFormState((prev) => ({ ...prev, favicon_url: e.target.value }));
            }}
            type="url"
          />

          <Field
            id={`${editFormId}-custom-css`}
            label="Custom CSS"
            error={updateFieldError("custom_css")}
          >
            {(control) => (
              <textarea
                {...control}
                value={formState.custom_css}
                onChange={(e) => {
                  clearError("custom_css");
                  setFormState((prev) => ({
                    ...prev,
                    custom_css: e.target.value,
                  }));
                }}
                placeholder=":root { --custom-var: value; }"
                className={`${fieldControlClassName} min-h-28 resize-y font-mono`}
              />
            )}
          </Field>

          <Field
            id={`${editFormId}-custom-js`}
            label="Custom JavaScript"
            error={updateFieldError("custom_js")}
          >
            {(control) => (
              <textarea
                {...control}
                value={formState.custom_js}
                onChange={(e) => {
                  clearError("custom_js");
                  setFormState((prev) => ({
                    ...prev,
                    custom_js: e.target.value,
                  }));
                }}
                placeholder="console.log('Custom JS');"
                className={`${fieldControlClassName} min-h-28 resize-y font-mono`}
              />
            )}
          </Field>
        </form>
      </Modal>

      {/* Delete Modal */}
      <Modal
        isOpen={deleteModalOpen}
        onClose={() => {
          if (!deleteTheme.isPending) {
            setDeleteModalOpen(false);
            setDeletingTheme(null);
          }
        }}
        title="Delete Theme"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Are you sure you want to delete the theme{" "}
            <strong>{deletingTheme?.name}</strong>? This action cannot be
            undone.
          </p>
          {deletingTheme?.active && (
            <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-3">
              <p className="text-sm text-yellow-800">
                This is the active theme. Deleting it will remove the active
                branding from your application.
              </p>
            </div>
          )}
          <div className="flex gap-3">
            <Button
              variant="destructive"
              onClick={handleDeleteTheme}
              isLoading={deleteTheme.isPending}
            >
              Delete
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setDeleteModalOpen(false);
                setDeletingTheme(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
