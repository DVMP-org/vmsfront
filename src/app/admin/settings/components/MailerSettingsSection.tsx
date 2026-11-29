"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import {
  useMailerSettings,
  useUpdateMailerSettings,
} from "@/hooks/use-config-settings";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { InlineAlert } from "@/components/ui/InlineAlert";
import {
  Mail,
  Loader2,
  Save,
  Eye,
  EyeOff,
  Server,
  Settings,
  CheckCircle2,
  XCircle,
  AlertCircle,
} from "lucide-react";
import { UpdateMailerSettingsRequest } from "@/types";
import { cn } from "@/lib/utils";
import { parseApiError } from "@/lib/error-utils";
import { FormSection } from "@/components/ui/form/FormSection";

type MailerSubTab = "smtp" | "sender";

interface SubTabConfig {
  id: MailerSubTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const SUB_TABS: SubTabConfig[] = [
  { id: "smtp", label: "SMTP Credentials", icon: Server },
  { id: "sender", label: "Sender Settings", icon: Settings },
];

interface MailerFormState {
  smtp_host: string;
  smtp_port: string;
  smtp_user: string;
  smtp_password: string;
  from_email: string;
}

const initialFormState: MailerFormState = {
  smtp_host: "",
  smtp_port: "587",
  smtp_user: "",
  smtp_password: "",
  from_email: "",
};

// Email Status Component
function EmailStatus({ formState }: { formState: MailerFormState }) {
  const isConfigured = useMemo(() => {
    return !!(
      formState.smtp_host.trim() &&
      formState.smtp_port &&
      formState.smtp_user.trim() &&
      formState.smtp_password &&
      formState.from_email.trim()
    );
  }, [formState]);

  const missingFields = useMemo(() => {
    const fields: string[] = [];
    if (!formState.smtp_host.trim()) fields.push("SMTP Host");
    if (!formState.smtp_port) fields.push("SMTP Port");
    if (!formState.smtp_user.trim()) fields.push("SMTP Username");
    if (!formState.smtp_password) fields.push("SMTP Password");
    if (!formState.from_email.trim()) fields.push("From Email");
    return fields;
  }, [formState]);

  if (isConfigured) {
    return (
      <div className="flex items-center gap-3 rounded-[var(--vms-radius-control)] border border-[var(--vms-success)]/20 bg-[var(--vms-success-subtle)] p-4">
        <CheckCircle2 className="h-5 w-5 shrink-0 text-[var(--vms-success)]" />
        <div>
          <p className="text-sm font-medium text-[var(--vms-ink)]">
            Email Sending Enabled
          </p>
          <p className="text-xs text-[var(--vms-success)]">
            Your SMTP configuration is complete. Emails can be sent from this
            platform.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3 rounded-[var(--vms-radius-control)] border border-[var(--vms-warning)]/20 bg-[var(--vms-warning-subtle)] p-4">
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--vms-warning)]" />
      <div>
        <p className="text-sm font-medium text-[var(--vms-ink)]">
          Email Sending Disabled
        </p>
        <p className="mt-1 text-xs text-[var(--vms-warning)]">
          Complete the following to enable email sending:
        </p>
        <ul className="mt-1 list-inside list-disc text-xs text-[var(--vms-warning)]">
          {missingFields.map((field) => (
            <li key={field}>{field}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// SMTP Credentials Tab Content
function SmtpCredentialsTab({
  formState,
  setFormState,
  showPassword,
  setShowPassword,
  hasChanges,
  setHasChanges,
  updateSettings,
}: {
  formState: MailerFormState;
  setFormState: React.Dispatch<React.SetStateAction<MailerFormState>>;
  showPassword: boolean;
  setShowPassword: React.Dispatch<React.SetStateAction<boolean>>;
  hasChanges: boolean;
  setHasChanges: (hasChanges: boolean) => void;
  updateSettings: ReturnType<typeof useUpdateMailerSettings>;
}) {
  const handleInputChange = (field: keyof MailerFormState, value: string) => {
    setFormState((prev) => ({ ...prev, [field]: value }));
    setHasChanges(true);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const data: UpdateMailerSettingsRequest = {
      smtp_host: formState.smtp_host.trim(),
      smtp_port: parseInt(formState.smtp_port, 10) || 587,
      smtp_user: formState.smtp_user.trim() || null,
      smtp_password: formState.smtp_password || null,
      from_email: formState.from_email.trim() || null,
    };

    updateSettings.mutate(data, {
      onSuccess: () => {
        setHasChanges(false);
      },
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 sm:p-6">
        <FormSection title="SMTP server" description="Connection details used to deliver organization email." icon={Server}>
        {/* SMTP Host */}
        <div className="space-y-2">
          <label
            htmlFor="smtp_host"
            className="text-[13px] font-semibold leading-[18px] text-[var(--vms-ink)]"
          >
              SMTP Host <span className="text-[var(--vms-danger)]">*</span>
          </label>
          <Input
            id="smtp_host"
            type="text"
            placeholder="smtp.example.com"
            value={formState.smtp_host}
            onChange={(e) => handleInputChange("smtp_host", e.target.value)}
            required
          />
          <p className="text-xs leading-[18px] text-[var(--vms-ink-muted)]">
            The hostname of your SMTP server (e.g., smtp.gmail.com,
            smtp.sendgrid.net)
          </p>
        </div>

        {/* SMTP Port */}
        <div className="space-y-2">
          <label
            htmlFor="smtp_port"
            className="text-[13px] font-semibold leading-[18px] text-[var(--vms-ink)]"
          >
              SMTP Port <span className="text-[var(--vms-danger)]">*</span>
          </label>
          <Input
            id="smtp_port"
            type="number"
            placeholder="587"
            value={formState.smtp_port}
            onChange={(e) => handleInputChange("smtp_port", e.target.value)}
            min={1}
            max={65535}
            required
          />
          <p className="text-xs leading-[18px] text-[var(--vms-ink-muted)]">
            Common ports: 587 (TLS), 465 (SSL), 25 (unencrypted)
          </p>
        </div>

        {/* SMTP User */}
        <div className="space-y-2">
          <label
            htmlFor="smtp_user"
            className="text-[13px] font-semibold leading-[18px] text-[var(--vms-ink)]"
          >
              SMTP Username <span className="text-[var(--vms-danger)]">*</span>
          </label>
          <Input
            id="smtp_user"
            type="text"
            placeholder="your-username@example.com"
            value={formState.smtp_user}
            onChange={(e) => handleInputChange("smtp_user", e.target.value)}
          />
          <p className="text-xs leading-[18px] text-[var(--vms-ink-muted)]">
            The username for SMTP authentication (often your email address)
          </p>
        </div>

        {/* SMTP Password */}
        <div className="space-y-2">
          <label
            htmlFor="smtp_password"
            className="text-[13px] font-semibold leading-[18px] text-[var(--vms-ink)]"
          >
              SMTP Password <span className="text-[var(--vms-danger)]">*</span>
          </label>
          <div className="relative">
            <Input
              id="smtp_password"
              type={showPassword ? "text" : "password"}
              placeholder="••••••••"
              value={formState.smtp_password}
              onChange={(e) =>
                handleInputChange("smtp_password", e.target.value)
              }
              className="pr-10"
            />
            <button
              type="button"
              aria-label={showPassword ? "Hide SMTP password" : "Show SMTP password"}
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-1.5 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md text-[var(--vms-ink-muted)] transition-colors hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          <p className="text-xs leading-[18px] text-[var(--vms-ink-muted)]">
            The password or app-specific password for SMTP authentication
          </p>
        </div>
        </FormSection>
      </div>

      {/* Submit Button */}
      <div className="flex flex-col-reverse gap-2 border-t border-[var(--vms-line)] pt-4 sm:flex-row sm:justify-end">
        <Button
          type="submit"
          className="min-h-11"
          disabled={
            !hasChanges ||
            updateSettings.isPending ||
            !formState.smtp_host ||
            !formState.smtp_port
          }
        >
          {updateSettings.isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="mr-2 h-4 w-4" />
              Save SMTP Settings
            </>
          )}
        </Button>
      </div>
    </form>
  );
}

// Sender Settings Tab Content
function SenderSettingsTab({
  formState,
  setFormState,
  hasChanges,
  setHasChanges,
  updateSettings,
}: {
  formState: MailerFormState;
  setFormState: React.Dispatch<React.SetStateAction<MailerFormState>>;
  hasChanges: boolean;
  setHasChanges: (hasChanges: boolean) => void;
  updateSettings: ReturnType<typeof useUpdateMailerSettings>;
}) {
  const handleInputChange = (field: keyof MailerFormState, value: string) => {
    setFormState((prev) => ({ ...prev, [field]: value }));
    setHasChanges(true);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const data: UpdateMailerSettingsRequest = {
      smtp_host: formState.smtp_host.trim(),
      smtp_port: parseInt(formState.smtp_port, 10) || 587,
      smtp_user: formState.smtp_user.trim() || null,
      smtp_password: formState.smtp_password || null,
      from_email: formState.from_email.trim() || null,
    };

    updateSettings.mutate(data, {
      onSuccess: () => {
        setHasChanges(false);
      },
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 sm:p-6">
        <FormSection title="Sender identity" description="The address recipients see on messages sent by this organization." icon={Mail}>
        {/* From Email */}
        <div className="space-y-2">
          <label
            htmlFor="from_email"
            className="text-[13px] font-semibold leading-[18px] text-[var(--vms-ink)]"
          >
              From Email <span className="text-[var(--vms-danger)]">*</span>
          </label>
          <Input
            id="from_email"
            type="email"
            placeholder="noreply@example.com"
            value={formState.from_email}
            onChange={(e) => handleInputChange("from_email", e.target.value)}
          />
          <p className="text-xs leading-[18px] text-[var(--vms-ink-muted)]">
            The email address that will appear as the sender for all outgoing
            emails
          </p>
        </div>
        </FormSection>
      </div>

      {/* Submit Button */}
      <div className="flex flex-col-reverse gap-2 border-t border-[var(--vms-line)] pt-4 sm:flex-row sm:justify-end">
        <Button
          type="submit"
          className="min-h-11"
          disabled={!hasChanges || updateSettings.isPending}
        >
          {updateSettings.isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="mr-2 h-4 w-4" />
              Save Sender Settings
            </>
          )}
        </Button>
      </div>
    </form>
  );
}

export function MailerSettingsSection() {
  const [activeSubTab, setActiveSubTab] = useState<MailerSubTab>("smtp");
  const [formState, setFormState] = useState<MailerFormState>(initialFormState);
  const [showPassword, setShowPassword] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const hasChangesRef = useRef(false);

  const updateDirtyState = (dirty: boolean) => {
    hasChangesRef.current = dirty;
    setHasChanges(dirty);
  };

  const {
    data: settings,
    isLoading,
    isError,
    error,
    refetch,
  } = useMailerSettings();
  const updateSettings = useUpdateMailerSettings();

  // Populate form with existing settings
  useEffect(() => {
    if (settings && !hasChangesRef.current) {
      setFormState({
        smtp_host: settings.smtp_host || "",
        smtp_port: settings.smtp_port?.toString() || "587",
        smtp_user: settings.smtp_user || "",
        smtp_password: settings.smtp_password || "",
        from_email: settings.from_email || "",
      });
      hasChangesRef.current = false;
      setHasChanges(false);
    }
  }, [settings]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--vms-ink-muted)]" />
      </div>
    );
  }

  if (isError && !settings) {
    return (
      <InlineAlert
        tone="danger"
        title="Mailer settings could not be loaded"
        action={
          <Button size="sm" variant="outline" onClick={() => void refetch()}>
            Retry
          </Button>
        }
      >
        {parseApiError(error).message}
      </InlineAlert>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg">
          <Mail className="h-5 w-5 text-[var(--vms-ink-muted)]" />
        </div>
        <div>
          <h2 className="text-base font-semibold text-[var(--vms-ink)]">
            Mailer Settings
          </h2>
          <p className="text-sm text-[var(--vms-ink-muted)]">
            Configure SMTP settings for sending emails from your platform.
          </p>
        </div>
      </div>

      {/* Email Status */}
      <EmailStatus formState={formState} />
      {isError && settings ? (
        <InlineAlert
          tone="warning"
          title="Showing saved settings"
          action={
            <Button size="sm" variant="outline" onClick={() => void refetch()}>
              Retry
            </Button>
          }
        >
          The latest refresh failed. Your current values and unsaved edits are
          still available.
        </InlineAlert>
      ) : null}

      {/* Main Content with Side Tabs */}
      <div className="flex flex-col gap-4 sm:flex-row sm:gap-6">
        {/* Side Tabs */}
        <div className="w-full flex-shrink-0 sm:w-48">
          <nav
            aria-label="Mailer settings sections"
            className="grid grid-cols-3 gap-1 sm:flex sm:flex-col"
          >
            {SUB_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeSubTab === tab.id;

              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveSubTab(tab.id)}
                  type="button"
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-lg px-2 py-2 text-center text-xs font-medium transition-colors sm:w-full sm:justify-start sm:px-3 sm:text-sm sm:text-left",
                    isActive
                      ? "bg-[var(--vms-action)]/10 text-[var(--vms-ink)] border-l-2 border-[var(--vms-action)]"
                      : "text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)] ",
                  )}
                >
                  <Icon className="h-4 w-4 flex-none" aria-hidden="true" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Content Area */}
        <div className="flex-1 min-w-0 max-w-2xl">
          {activeSubTab === "smtp" && (
            <SmtpCredentialsTab
              formState={formState}
              setFormState={setFormState}
              showPassword={showPassword}
              setShowPassword={setShowPassword}
              hasChanges={hasChanges}
              setHasChanges={updateDirtyState}
              updateSettings={updateSettings}
            />
          )}
          {activeSubTab === "sender" && (
            <SenderSettingsTab
              formState={formState}
              setFormState={setFormState}
              hasChanges={hasChanges}
              setHasChanges={updateDirtyState}
              updateSettings={updateSettings}
            />
          )}
        </div>
      </div>
    </div>
  );
}
