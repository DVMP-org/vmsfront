"use client";

import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import {
  CircleDollarSign,
  CreditCard,
  ReceiptText,
  WalletCards,
} from "lucide-react";

import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Input } from "@/components/ui/Input";
import { formatMoneyWithCode } from "@/lib/currency";
import { formatDateTime } from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { humanize } from "@/lib/strings";
import { hospitalityApi } from "@/features/hospitality/api";
import {
  HospitalityAdminPage,
  ModuleMetrics,
  ModulePanel,
  StatusPill,
} from "@/features/hospitality/HospitalityAdminPage";
import type { GuestFolioLine } from "@/features/hospitality/contracts";
import { useHospitalityAccess } from "@/features/hospitality/use-hospitality-access";
import { hospitalityFolioKeys } from "@/features/hospitality/queries";

export function BillingWorkspace({ stayId }: { stayId: string }) {
  const access = useHospitalityAccess();
  const client = useQueryClient();
  const [mode, setMode] = useState<"charge" | "payment">("charge");
  const [notice, setNotice] = useState("");
  const stayQuery = useQuery({
    queryKey: ["hospitality-billing-stay", access.contextKey, stayId],
    queryFn: () => hospitalityApi.get(stayId),
    enabled: !!stayId && access.allowed("show"),
  });
  const folio = useQuery({
    queryKey: hospitalityFolioKeys.detail(access.contextKey, stayId),
    queryFn: () => hospitalityApi.folios.get(stayId),
    enabled: !!stayId && access.allowed("show"),
  });
  const stay = stayQuery.data;
  const canPost = access.allowed("update") && stay?.status === "checked_in";
  const mutate = useMutation({
    mutationFn: (body: {
      mode: "charge" | "payment";
      amount: string;
      description: string;
      category?: "room" | "service" | "charge";
      reference?: string;
    }) =>
      body.mode === "payment"
        ? hospitalityApi.folios.recordPayment(stayId, {
            amount: body.amount,
            reference: body.reference,
          })
        : hospitalityApi.folios.addLine(stayId, {
            amount: body.amount,
            description: body.description,
            category: body.category || "charge",
          }),
    onSuccess: (next) => {
      setNotice(mode === "payment" ? "Payment recorded." : "Charge added.");
      client.setQueryData(
        hospitalityFolioKeys.detail(access.contextKey, stayId),
        next,
      );
    },
  });
  const lines = folio.data?.lines ?? [];
  const columns: Column<GuestFolioLine>[] = [
    {
      key: "created_at",
      header: "Posted",
      sortable: true,
      minWidth: 180,
      accessor: (line) => (
        <div>
          <span className="block">
            {formatDateTime(line.created_at, access.siteTimezone)}
          </span>
          <span className="text-xs capitalize text-[var(--vms-ink-muted)]">
            {line.category}
          </span>
        </div>
      ),
    },
    {
      key: "description",
      header: "Description",
      sortable: true,
      minWidth: 230,
      accessor: (line) => line.description,
    },
    {
      key: "amount",
      header: "Amount",
      sortable: true,
      minWidth: 150,
      accessor: (line) => (
        <span
          className={
            line.category === "payment"
              ? "font-semibold text-[var(--vms-success)]"
              : "font-semibold"
          }
        >
          {line.category === "payment" ? "−" : ""}
          {formatMoneyWithCode(line.amount, line.currency)}
        </span>
      ),
    },
  ];
  return (
    <HospitalityAdminPage
      access={access}
      title="Guest folio"
      description="Review this stay's charges, payments and outstanding balance."
      secondaryActions={
        <Button asChild variant="outline">
          <Link href="/admin/hospitality/billing">Back to guest billing</Link>
        </Button>
      }
    >
      <div className="space-y-5">
        {stayQuery.isError ? (
          <InlineAlert
            tone={stay ? "warning" : "danger"}
            title={
              stay
                ? "Stay details could not be refreshed"
                : "Stay details could not be loaded"
            }
            action={
              <Button
                variant="outline"
                size="sm"
                isLoading={stayQuery.isFetching}
                onClick={() => void stayQuery.refetch()}
              >
                Retry
              </Button>
            }
          >
            {stay ? "Showing the last loaded stay details. " : ""}
            {parseApiError(stayQuery.error).message}
          </InlineAlert>
        ) : null}
        {notice ? <InlineAlert tone="success" title={notice} /> : null}
        {!access.allowed("show") ? (
          <InlineAlert tone="warning" title="Folio access required">
            Your Site role cannot view this stay's folio.
          </InlineAlert>
        ) : folio.isError && !folio.data ? (
          <InlineAlert
            tone="danger"
            title="Guest folio could not be loaded"
            action={
              <Button
                variant="outline"
                size="sm"
                isLoading={folio.isFetching}
                onClick={() => void folio.refetch()}
              >
                Retry
              </Button>
            }
          >
            {parseApiError(folio.error).message}
          </InlineAlert>
        ) : folio.isPending && !folio.data ? (
          <p role="status" className="text-sm text-[var(--vms-ink-muted)]">
            Loading folio…
          </p>
        ) : folio.data ? (
          <>
            {folio.isError ? (
              <InlineAlert
                tone="warning"
                title="Guest folio could not be refreshed"
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    isLoading={folio.isFetching}
                    onClick={() => void folio.refetch()}
                  >
                    Retry
                  </Button>
                }
              >
                Showing the last loaded folio.{" "}
                {parseApiError(folio.error).message}
              </InlineAlert>
            ) : null}
            <ModuleMetrics
              items={[
                {
                  label: "Guest",
                  value:
                    folio.data.guest_name ||
                    stay?.guests.find((guest) => guest.role === "primary")
                      ?.party.display_name ||
                    "Selected stay",
                  detail: stay?.room_assignments.at(-1)?.room.name
                    ? `Room ${stay.room_assignments.at(-1)?.room.name}`
                    : "Room not reported",
                  icon: ReceiptText,
                },
                {
                  label: "Charges",
                  value: formatMoneyWithCode(
                    folio.data.total,
                    folio.data.currency,
                  ),
                  detail: `${lines.length} posted lines`,
                  icon: CircleDollarSign,
                },
                {
                  label: "Paid",
                  value: formatMoneyWithCode(
                    folio.data.paid,
                    folio.data.currency,
                  ),
                  detail: "Payments received",
                  icon: CreditCard,
                },
                {
                  label: "Balance",
                  value: formatMoneyWithCode(
                    folio.data.balance,
                    folio.data.currency,
                  ),
                  detail:
                    folio.data.status === "settled"
                      ? "Folio settled"
                      : "Outstanding at departure",
                  icon: WalletCards,
                },
              ]}
            />
            <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,0.7fr)]">
              <ModulePanel
                title="Folio activity"
                description="Charges and payments are shown in posting order."
                action={
                  <StatusPill
                    tone={
                      folio.data.status === "settled"
                        ? "success"
                        : folio.data.status === "void"
                          ? "danger"
                          : "warning"
                    }
                  >
                    {humanize(folio.data.status)}
                  </StatusPill>
                }
              >
                <DataTable
                  data={lines}
                  columns={columns}
                  tableLabel="Guest folio lines"
                  searchPlaceholder="Search posted activity"
                  availableFilters={[
                    {
                      field: "category",
                      label: "Kind",
                      type: "select",
                      options: [
                        { value: "room", label: "Room charge" },
                        { value: "service", label: "Service" },
                        { value: "charge", label: "Other charge" },
                        { value: "payment", label: "Payment" },
                      ],
                    },
                  ]}
                  emptyMessage="No charges or payments have been posted."
                  mobileSummary={(line) => (
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <strong className="block">{line.description}</strong>
                        <span className="text-xs capitalize text-[var(--vms-ink-muted)]">
                          {line.category} ·{" "}
                          {formatDateTime(line.created_at, access.siteTimezone)}
                        </span>
                      </div>
                      <span className="font-semibold">
                        {line.category === "payment" ? "−" : ""}
                        {formatMoneyWithCode(line.amount, line.currency)}
                      </span>
                    </div>
                  )}
                />
              </ModulePanel>
              <ModulePanel
                title={mode === "payment" ? "Record payment" : "Post charge"}
                description={
                  mode === "payment"
                    ? "Payments reduce the outstanding guest balance."
                    : "Charges appear immediately on the guest folio."
                }
                action={
                  canPost ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={mutate.isPending}
                      onClick={() =>
                        setMode((current) =>
                          current === "payment" ? "charge" : "payment",
                        )
                      }
                    >
                      {mode === "payment" ? "Post charge" : "Record payment"}
                    </Button>
                  ) : undefined
                }
              >
                {canPost ? (
                  <FolioEntryForm
                    key={mode}
                    mode={mode}
                    currency={folio.data.currency}
                    pending={mutate.isPending}
                    {...(() => {
                      if (!mutate.isError) {
                        return { error: "", fieldErrors: {} };
                      }
                      const parsed = parseApiError(mutate.error);
                      const mapped = mapApiFieldErrors(parsed.fieldErrors, {
                        amount: "amount",
                        description: "description",
                        category: "category",
                        reference: "reference",
                      });
                      return {
                        error:
                          mapped.hasUnmappedErrors ||
                          !Object.keys(mapped.errors).length
                            ? parsed.message
                            : "",
                        fieldErrors: mapped.errors,
                      };
                    })()}
                    onEdit={() => mutate.reset()}
                    onSubmit={(values) => {
                      setNotice("");
                      mutate.mutate({ ...values, mode });
                    }}
                  />
                ) : (
                  <InlineAlert tone="info" title="Posting is unavailable">
                    Charges and payments can be posted only while the guest is
                    checked in and your Site role permits updates.
                  </InlineAlert>
                )}
              </ModulePanel>
            </div>
          </>
        ) : (
          <ModulePanel title="Folio unavailable">
            <p className="text-sm text-[var(--vms-ink-muted)]">
              The selected stay has no billing information to display.
            </p>
          </ModulePanel>
        )}
      </div>
    </HospitalityAdminPage>
  );
}

function FolioEntryForm({
  mode,
  currency,
  pending,
  error,
  fieldErrors,
  onEdit,
  onSubmit,
}: {
  mode: "charge" | "payment";
  currency: string;
  pending: boolean;
  error: string;
  fieldErrors: Record<string, string>;
  onEdit: () => void;
  onSubmit: (values: {
    amount: string;
    description: string;
    category?: "room" | "service" | "charge";
    reference?: string;
  }) => void;
}) {
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<"room" | "service" | "charge">(
    "service",
  );
  const [reference, setReference] = useState("");
  const [validation, setValidation] = useState<{
    field: "amount" | "description";
    message: string;
  } | null>(null);
  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = Number(amount);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setValidation({
        field: "amount",
        message: "Enter an amount greater than zero.",
      });
      return;
    }
    if (mode === "charge" && !description.trim()) {
      setValidation({
        field: "description",
        message: "Describe the charge.",
      });
      return;
    }
    setValidation(null);
    onSubmit({
      amount: parsed.toFixed(2),
      description: mode === "payment" ? "Guest payment" : description.trim(),
      category: mode === "charge" ? category : undefined,
      reference: reference.trim() || undefined,
    });
  }
  return (
    <form onSubmit={submit} className="space-y-4" aria-busy={pending}>
      {mode === "charge" ? (
        <>
          <Input
            label="Description"
            required
            error={
              validation?.field === "description"
                ? validation.message
                : fieldErrors.description
            }
            disabled={pending}
            value={description}
            placeholder="Minibar, laundry, room service…"
            onChange={(event) => {
              setDescription(event.currentTarget.value);
              if (validation?.field === "description") setValidation(null);
              if (fieldErrors.description) onEdit();
            }}
          />
          <Field
            id="folio-charge-type"
            label="Charge type"
            error={fieldErrors.category}
          >
            {(control) => (
              <select
                {...control}
                value={category}
                onChange={(event) => {
                  setCategory(
                    event.currentTarget.value as "room" | "service" | "charge",
                  );
                  if (fieldErrors.category) onEdit();
                }}
                className={fieldControlClassName}
                disabled={pending}
              >
                <option value="service">Service</option>
                <option value="room">Room</option>
                <option value="charge">Other charge</option>
              </select>
            )}
          </Field>
        </>
      ) : (
        <Input
          label="Payment reference"
          disabled={pending}
          error={fieldErrors.reference}
          value={reference}
          placeholder="Card, cash or transfer reference"
          onChange={(event) => {
            setReference(event.currentTarget.value);
            if (fieldErrors.reference) onEdit();
          }}
        />
      )}
      <Input
        label={`Amount (${currency})`}
        required
        error={
          validation?.field === "amount"
            ? validation.message
            : fieldErrors.amount
        }
        disabled={pending}
        type="number"
        min="0.01"
        step="0.01"
        inputMode="decimal"
        value={amount}
        onChange={(event) => {
          setAmount(event.currentTarget.value);
          if (validation?.field === "amount") setValidation(null);
          if (fieldErrors.amount) onEdit();
        }}
      />
      {error ? (
        <InlineAlert
          tone="danger"
          title="Entry was not saved"
          onDismiss={onEdit}
        >
          {error}
        </InlineAlert>
      ) : null}
      <Button
        type="submit"
        disabled={pending}
        isLoading={pending}
        className="min-h-11 w-full"
      >
        {mode === "payment" ? "Record payment" : "Post charge"}
      </Button>
    </form>
  );
}
