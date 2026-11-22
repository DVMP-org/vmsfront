"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Home,
  Maximize2,
  Users,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Modal } from "@/components/ui/Modal";
import { Loader } from "@/components/ui/loader";
import { formatDateTime } from "@/lib/datetime";
import { generalService } from "@/services/general-service";
import type { PublicVisitPass } from "@/types";

const passStatusStyles: Record<string, string> = {
  active:
    "border-[var(--vms-success)] bg-[var(--vms-success-subtle)] text-[var(--vms-success)]",
  approved:
    "border-[var(--vms-success)] bg-[var(--vms-success-subtle)] text-[var(--vms-success)]",
  checked_in:
    "border-[var(--vms-info)] bg-[color-mix(in_srgb,var(--vms-info)_8%,white)] text-[var(--vms-info)]",
  expired:
    "border-[var(--vms-danger)] bg-[var(--vms-danger-subtle)] text-[var(--vms-danger)]",
  declined:
    "border-[var(--vms-danger)] bg-[var(--vms-danger-subtle)] text-[var(--vms-danger)]",
  revoked:
    "border-[var(--vms-danger)] bg-[var(--vms-danger-subtle)] text-[var(--vms-danger)]",
  cancelled:
    "border-[var(--vms-danger)] bg-[var(--vms-danger-subtle)] text-[var(--vms-danger)]",
};

function humanizeStatus(status: string) {
  return status.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function statusStyle(status: string) {
  return (
    passStatusStyles[status] ??
    "border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] text-[var(--vms-ink-muted)]"
  );
}

export default function PublicGatePassPage() {
  const searchParams = useSearchParams();
  const code = searchParams?.get("code")?.trim() ?? "";
  const [pass, setPass] = useState<PublicVisitPass | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedCredential, setExpandedCredential] = useState<string | null>(
    null,
  );

  useEffect(() => {
    let active = true;
    const fetchPass = async () => {
      setLoading(true);
      setError(null);
      setPass(null);
      setExpandedCredential(null);
      if (!code) {
        setError("This pass link is missing its invitation code.");
        setLoading(false);
        return;
      }

      try {
        const response = await generalService.getPublicVisitPass(code);
        if (!active) return;
        if (response.success && response.data) {
          setPass(response.data);
        } else {
          setError(response.message || "Invitation pass not found.");
        }
      } catch (err: any) {
        if (!active) return;
        setError(
          err?.response?.data?.message || "Invitation pass not found.",
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    void fetchPass();
    return () => {
      active = false;
    };
  }, [code]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--vms-canvas)] px-4 text-[var(--vms-ink)]">
        <div className="space-y-3 text-center">
          <div className="flex justify-center">
            <Loader size={40} colour="action" />
          </div>
          <p className="text-sm text-[var(--vms-ink-muted)]">
            Loading invitation pass…
          </p>
        </div>
      </div>
    );
  }

  if (error || !pass) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--vms-canvas)] p-4 text-[var(--vms-ink)]">
        <div className="w-full max-w-md space-y-4 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-6 text-center shadow-[var(--vms-shadow-surface)]">
          <div className="mx-auto inline-flex rounded-[var(--vms-radius-control)] border border-[var(--vms-danger)] bg-[var(--vms-danger-subtle)] p-4">
            <AlertCircle className="h-8 w-8 text-[var(--vms-danger)]" />
          </div>
          <div className="space-y-1">
            <h1 className="text-lg font-semibold text-[var(--vms-ink)]">
              Invitation Pass Not Found
            </h1>
            <p className="text-sm text-[var(--vms-ink-muted)]">
              {error || "Check the invitation code and try again."}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const isGroup = pass.guests.length > 1;
  const canPresentPass = ["approved", "active"].includes(pass.status);

  return (
    <div className="min-h-screen bg-[var(--vms-canvas)] px-4 py-8 text-[var(--vms-ink)]">
      <motion.main
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-auto max-w-3xl"
      >
        <article className="overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] shadow-[var(--vms-shadow-surface)]">
          <header className="border-b border-[var(--vms-line)] bg-[var(--vms-action)] px-5 py-5 text-[var(--vms-on-action)] sm:px-6 sm:py-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h1 className="text-2xl font-semibold">
                  {isGroup ? "Group Invitation Pass" : "Visitor Pass"}
                </h1>
                <p className="mt-1 text-sm text-[var(--vms-on-action)] opacity-75">
                  {pass.site_name}
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${statusStyle(pass.status)}`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                {humanizeStatus(pass.status)}
              </span>
            </div>
            <div className="mt-5 border-t border-white/20 pt-3">
              <p className="text-xs font-medium uppercase tracking-widest text-[var(--vms-on-action)] opacity-75">
                Invitation code
              </p>
              <p className="mt-1 font-mono text-2xl font-bold tracking-wider">
                {pass.code}
              </p>
            </div>
          </header>

          <section className="grid gap-3 border-b border-[var(--vms-line)] px-5 py-5 sm:grid-cols-2 sm:px-6">
            <DetailCard
              icon={Home}
              label="Destination"
              value={pass.destination_name || pass.site_name}
            />
            <DetailCard
              icon={Calendar}
              label="Valid from"
              value={formatDateTime(pass.valid_from)}
            />
            <DetailCard
              icon={Clock}
              label="Valid until"
              value={formatDateTime(pass.valid_to)}
            />
            {pass.purpose ? (
              <DetailCard icon={CheckCircle2} label="Purpose" value={pass.purpose} />
            ) : null}
          </section>

          {canPresentPass ? (
            <section className="flex flex-col items-center gap-3 border-b border-[var(--vms-line)] px-5 py-5 sm:px-6">
              <p className="text-xs font-medium uppercase tracking-wide text-[var(--vms-ink-muted)]">
                Scan invitation code at the gate
              </p>
              <button
                type="button"
                onClick={() => setExpandedCredential(pass.code)}
                aria-label="Expand invitation QR code"
                aria-expanded={expandedCredential === pass.code}
                className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-white p-3 transition-colors hover:bg-[var(--vms-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] focus-visible:ring-offset-2"
              >
                <QRCodeSVG
                  value={pass.code}
                  size={176}
                  level="M"
                  aria-hidden="true"
                />
              </button>
              <p className="font-mono text-sm font-medium text-[var(--vms-ink)]">
                {pass.code}
              </p>
              <p className="inline-flex items-center gap-1 text-xs text-[var(--vms-ink-muted)]">
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                Select QR code to expand
              </p>
              <p className="text-center text-xs text-[var(--vms-ink-muted)]">
                {isGroup
                  ? "This group code lets gate staff select the arriving visitor."
                  : "Present this code to authorized gate personnel."}
              </p>
            </section>
          ) : (
            <section className="border-b border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] px-5 py-4 text-center text-sm text-[var(--vms-ink-muted)] sm:px-6">
              This invitation is not currently available for entry.
            </section>
          )}

          <section className="space-y-3 px-5 py-5 sm:px-6">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--vms-ink)]">
              <Users className="h-4 w-4 text-[var(--vms-action)]" />
              {isGroup ? `Visitors (${pass.guests.length})` : "Visitor"}
            </h2>
            <div className="divide-y divide-[var(--vms-line)] overflow-hidden rounded-[var(--vms-radius-control)] border border-[var(--vms-line)]">
              {pass.guests.map((guest, index) => (
                <div
                  key={`${guest.display_name}-${index}`}
                  className="bg-[var(--vms-surface)] p-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[var(--vms-ink)]">
                      {guest.display_name}
                    </p>
                    <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                      {guest.state === "checked_in"
                        ? "Checked in"
                        : "Not checked in"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <p className="text-xs text-[var(--vms-ink-muted)]">
              Present the matching invitation code or QR at the gate.
            </p>
          </section>

          <footer className="border-t border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] px-5 py-3 text-center text-xs text-[var(--vms-ink-muted)] sm:px-6">
            Keep this pass private and show it only to authorized gate personnel.
          </footer>
        </article>
      </motion.main>

      <Modal
        isOpen={expandedCredential !== null}
        onClose={() => setExpandedCredential(null)}
        title="Invitation QR code"
        description="Present this code at the gate entry point."
        size="sm"
        bodyClassName="flex flex-col items-center gap-4"
      >
        {expandedCredential ? (
          <>
            <div className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-white p-4">
              <QRCodeSVG
                value={expandedCredential}
                size={240}
                level="M"
                aria-hidden="true"
              />
            </div>
            <p className="font-mono text-sm font-medium text-[var(--vms-ink)]">
              {expandedCredential}
            </p>
          </>
        ) : null}
      </Modal>
    </div>
  );
}

function DetailCard({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Home;
  label: string;
  value: string;
}) {
  return (
    <div className="flex gap-3 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-3">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vms-action)]" />
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--vms-ink-muted)]">
          {label}
        </p>
        <p className="mt-0.5 break-words text-sm font-medium text-[var(--vms-ink)]">
          {value}
        </p>
      </div>
    </div>
  );
}
