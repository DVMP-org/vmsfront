"use client";

import { queryKeys, type QueryContext } from "@/lib/query-keys";
import type { FormEvent, ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Ban,
  Check,
  CheckCircle2,
  FileText,
  Landmark,
  MapPin,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  UserRound,
  X,
} from "lucide-react";
import { FacetPicker, type FacetItem } from "@/components/facets/FacetPicker";
import { loadFacets } from "@/components/facets/client";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column, type FilterConfig } from "@/components/ui/DataTable";
import {
  FinancialAreaChart,
  type FinancialAreaPoint,
} from "@/components/ui/FinancialAreaChart";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Field, fieldControlClassName, SelectControl } from "@/components/ui/form/Field";
import { FormDrawer } from "@/components/ui/form/FormDrawer";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { FormSection } from "@/components/ui/form/FormSection";
import { Modal } from "@/components/ui/Modal";
import { Drawer } from "@/components/ui/Drawer";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricStrip } from "@/features/dashboard/MetricStrip";
import { parseApiError } from "@/lib/error-utils";
import { formatMoneyWithCode } from "@/lib/currency";
import { formatCalendarDate, formatCalendarMonthYear, toDateInputValue } from "@/lib/datetime";
import { humanize } from "@/lib/strings";
import { useSiteAccess } from "@/features/context/use-site-access";
import { placeGroupsApi, type PlaceGroup } from "@/features/place-groups/api";
import { useAppStore } from "@/store/app-store";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import {
  chargesApi,
  type AssignTargetsResult,
  type Assignment,
  type Definition,
  type Schedule,
} from "./api";
import { DefinitionActivity } from "./DefinitionActivity";

type ChargeAction = "new" | "definition" | "assignment";

const recurrenceLabels: Record<string, string> = {
  one_time: "One time",
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  quarterly: "Quarterly",
  biannual: "Twice yearly",
  yearly: "Yearly",
};

/** Cadences ordered from finest to coarsest, matching the server allow-list. */
const cadenceOrder = [
  "one_time",
  "daily",
  "weekly",
  "monthly",
  "quarterly",
  "biannual",
  "yearly",
];

/** A payer may only acknowledge the same cadence or a coarser one. */
function allowedCadences(baseline?: string | null) {
  const index = cadenceOrder.indexOf(baseline ?? "");
  if (index < 0 || baseline === "one_time") return ["one_time"];
  return cadenceOrder.slice(index).filter((item) => item !== "one_time");
}

export default function ChargesWorkspace({
  id,
  action,
}: {
  id?: string;
  action?: ChargeAction;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const selectedSite = useAppStore((state) => state.selectedSite);
  const access = useSiteAccess();
  const [createOpen, setCreateOpen] = useState(action === "new");
  const contextKey = access.contextKey;
  const profile = access.workspace;
  const allow = (permission: string) =>
    !profile.isError && access.allowed(`charges.${permission}`);

  if (profile.isPending) {
    return <PageSkeleton label="Loading charge permissions" />;
  }
  if (profile.isError) {
    return (
      <PageState
        title="Charge permissions are unavailable"
        detail={parseApiError(profile.error).message}
        onRetry={() => profile.refetch()}
      />
    );
  }

  const required = action === "new" ? "create" : action ? "show" : "list";
  if (!allow(required)) {
    return (
      <PageState
        title="Charge access is restricted"
        detail="You do not have permission to use this charge page. Ask an organization administrator to review your role."
      />
    );
  }

  return (
    <main className="space-y-5 pb-10 text-[var(--vms-ink)]">
      <ChargeHeader
        action={action === "new" ? undefined : action}
        showScheduleRegister={action !== "definition" && action !== "assignment" && allow("list")}
      />
      {action === "new" ? (
        <Directory
          contextKey={contextKey}
          siteId={selectedSite?.id}
          allow={allow}
          onCreate={() => setCreateOpen(true)}
        />
      ) : action === "definition" ? (
        <DefinitionDetail id={id!} contextKey={contextKey} allow={allow} />
      ) : action === "assignment" ? (
        <AssignmentDetail id={id!} contextKey={contextKey} allow={allow} />
      ) : (
        <Directory
          contextKey={contextKey}
          siteId={selectedSite?.id}
          allow={allow}
          onCreate={() => setCreateOpen(true)}
        />
      )}
      <NewDefinition
        open={createOpen}
        siteId={selectedSite?.id}
        onClose={() => {
          setCreateOpen(false);
          if (action === "new") router.push("/admin/charges");
        }}
        onCreated={(definition) => {
          void queryClient.invalidateQueries({
            queryKey: queryKeys.charges.all,
          });
          setCreateOpen(false);
          router.push(`/admin/charges/definitions/${definition.id}`);
        }}
      />
    </main>
  );
}

function ChargeHeader({
  action,
  showScheduleRegister = false,
}: {
  action?: ChargeAction;
  showScheduleRegister?: boolean;
}) {
  const title =
    action === "assignment"
      ? "Charge assignment"
      : action === "definition"
        ? "Charge definition"
        : "Charge definitions";
  return (
    <PageHeader
      eyebrow={
        <span className="flex flex-wrap items-center gap-2">
          <ReceiptText
            className="h-3.5 w-3.5 text-[var(--vms-action)]"
            aria-hidden="true"
          />
          <span>Finance</span>
          <span aria-hidden="true">/</span>
          <span>Charge definitions</span>
          {action ? (
            <>
              <span aria-hidden="true">/</span>
              <span className="capitalize">{action}</span>
            </>
          ) : null}
        </span>
      }
      title={title}
      description={
        action === "assignment"
          ? "Review the assigned Place, responsible Party and payment schedules."
          : action === "definition"
            ? "Amount, term and activity for this charge"
            : "Define billable amounts and schedules for the selected Site. Assign each definition to Places or groups."
      }
      secondaryActions={
        showScheduleRegister && !action ? (
          <Button asChild variant="outline">
            <Link href="/admin/charges/schedules">
              <Landmark className="h-4 w-4" aria-hidden="true" />
              Billed schedules
            </Link>
          </Button>
        ) : undefined
      }
    />
  );
}

function Directory({
  contextKey,
  siteId,
  allow,
  onCreate,
}: {
  contextKey: QueryContext;
  siteId?: string;
  allow: (permission: string) => boolean;
  onCreate: () => void;
}) {
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: queryKeys.charges.definitions(contextKey, page, siteId),
    queryFn: () => chargesApi.definitions(page, siteId),
    enabled: !!siteId,
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[1] === contextKey &&
      previousQuery.queryKey[4] === siteId
        ? previousData
        : undefined,
  });
  const activeOnPage =
    query.data?.items.filter((definition) => definition.is_active).length || 0;
  const columns: Column<Definition>[] = [
    {
      key: "name",
      header: "Charge",
      sortable: false,
      minWidth: 250,
      accessor: (definition) => (
        <span className="min-w-0">
          <Link
            href={`/admin/charges/definitions/${definition.id}`}
            className="block truncate font-semibold text-[var(--vms-ink)] underline-offset-4 hover:underline"
          >
            {definition.name}
          </Link>
          <span className="mt-1 block max-w-md truncate text-xs text-[var(--vms-ink-muted)]">
            {definition.description || "No description"}
          </span>
        </span>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      minWidth: 150,
      accessor: (definition) => (
        <span className="whitespace-nowrap font-semibold tabular-nums">
          {formatMoneyWithCode(definition.amount, definition.currency)}
        </span>
      ),
    },
    {
      key: "recurrence",
      header: "Schedule",
      minWidth: 145,
      accessor: (definition) => recurrenceLabel(definition.recurrence),
    },
    {
      key: "is_active",
      header: "Status",
      minWidth: 115,
      accessor: (definition) => <StatusBadge active={definition.is_active} />,
    },
    {
      key: "open",
      header: "Action",
      className: "text-right",
      minWidth: 100,
      accessor: (definition) => (
        <Button asChild variant="ghost" size="sm">
          <Link href={`/admin/charges/definitions/${definition.id}`}>Open</Link>
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <MetricStrip
        label="Charge definitions summary"
        metrics={[
          { label: "Site definitions", value: query.data?.total ?? "—", detail: "Across all result pages in this Site", icon: FileText },
          { label: "Active definitions", value: query.data ? activeOnPage : "—", detail: "On the current result page", icon: CheckCircle2 },
          { label: "Inactive definitions", value: query.data ? query.data.items.length - activeOnPage : "—", detail: "On the current result page", icon: Landmark },
        ].map((metric) => ({
          ...metric,
          state: query.isError && !query.data ? "error" as const : query.isPending && !query.data ? "loading" as const : "ready" as const,
          detail: query.isError && query.data ? "Last loaded; refresh failed" : metric.detail,
        }))}
      />
      {query.isError ? (
        <p role="status" className="text-sm text-[var(--vms-warning)]">
          {query.data ? "Showing the last available definition counts." : "Definition counts are unavailable."}
        </p>
      ) : null}

      <section aria-labelledby="charge-definitions-heading" className="min-w-0">
        <div className="flex flex-col gap-3 border-b border-[var(--vms-line)] py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="charge-definitions-heading" className="text-lg font-semibold">
              Definitions in this Site
            </h2>
            <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
              Reusable amounts and schedules. Assignments connect a definition
              to a property and payer.
            </p>
          </div>
          {allow("create") ? (
            <Button onClick={onCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create charge
            </Button>
          ) : null}
        </div>

        {query.isPending ? (
          <TableSkeleton />
        ) : query.isError && !query.data ? (
          <InlineFailure
            title="Charges could not be loaded"
            error={query.error}
            onRetry={() => query.refetch()}
          />
        ) : (
          <>
            {query.isError ? (
              <div
                role="status"
                className="flex flex-col gap-2 border-b border-[var(--vms-warning)] bg-[var(--vms-warning-subtle)] px-4 py-3 text-sm text-[var(--vms-warning)] sm:flex-row sm:items-center sm:justify-between"
              >
                <span>Showing the last successful charge snapshot.</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => query.refetch()}
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Retry
                </Button>
              </div>
            ) : null}
            <DataTable
              data={query.data?.items || []}
              columns={columns}
              searchable={false}
              serverSide
              pageSize={20}
              total={query.data?.total || 0}
              currentPage={query.data?.page ?? page}
              onPageChange={setPage}
              isLoading={false}
              emptyMessage="No charges yet."
              tableLabel="Charge definitions"
              scrollHint="Scroll horizontally to compare charge details."
              mobileSummary={(definition) => (
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/admin/charges/definitions/${definition.id}`}
                        className="block truncate text-sm font-semibold underline-offset-4 hover:underline"
                      >
                        {definition.name}
                      </Link>
                      <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                        {definition.description || "No description"}
                      </p>
                    </div>
                    <StatusBadge active={definition.is_active} />
                  </div>
                  <dl className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <dt className="text-[var(--vms-ink-muted)]">Amount</dt>
                      <dd className="mt-1 font-semibold tabular-nums">
                        {formatMoneyWithCode(
                          definition.amount,
                          definition.currency,
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--vms-ink-muted)]">Schedule</dt>
                      <dd className="mt-1 font-semibold">
                        {recurrenceLabel(definition.recurrence)}
                      </dd>
                    </div>
                  </dl>
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/admin/charges/definitions/${definition.id}`}>
                      Open charge
                    </Link>
                  </Button>
                </div>
              )}
            />
          </>
        )}
      </section>
    </div>
  );
}

function NewDefinition({
  open,
  siteId,
  onClose,
  onCreated,
}: {
  open: boolean;
  siteId?: string;
  onClose: () => void;
  onCreated: (definition: Definition) => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("NGN");
  const [recurrence, setRecurrence] = useState("one_time");
  const [startDate, setStartDate] = useState(todayInputValue);
  const [endDate, setEndDate] = useState("");
  const [isFlexible, setIsFlexible] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const isDirty =
    !!name ||
    !!description ||
    !!amount ||
    currency !== "NGN" ||
    recurrence !== "one_time" ||
    isFlexible ||
    !!endDate;
  const canLeave = useUnsavedChanges(isDirty);
  const mutation = useMutation({
    mutationFn: () =>
      chargesApi.create({
        site_id: siteId!,
        name: name.trim(),
        description: description.trim() || null,
        amount,
        currency,
        recurrence,
        start_date: isoFromDateInput(startDate),
        end_date: isoFromDateInput(endDate),
        is_flexible: isFlexible,
      }),
    onSuccess: onCreated,
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!name.trim()) nextErrors["charge-name"] = "Enter a charge name.";
    if (!amount || !Number.isFinite(Number(amount)) || Number(amount) <= 0) {
      nextErrors["charge-amount"] = "Enter an amount greater than zero.";
    }
    if (!/^[A-Z]{3}$/.test(currency)) {
      nextErrors["charge-currency"] = "Use a three-letter currency code.";
    }
    if (!endDate) {
      nextErrors["charge-end-date"] =
        "The amount is the total for the tenure, so say when the tenure ends.";
    }
    if (startDate && endDate && endDate < startDate) {
      nextErrors["charge-end-date"] = "End date must be after the start date.";
    }
    if (!siteId) nextErrors["charge-site"] = "Select a Site first.";
    setErrors(nextErrors);
    if (!Object.keys(nextErrors).length) mutation.mutate();
  }

  function closeDrawer() {
    if (canLeave()) onClose();
  }

  return (
    <FormDrawer
      isOpen={open}
      onClose={closeDrawer}
      title="Create a charge"
      description="Define the reusable amount and recurrence. Assign it to Places or a Place group after creation."
      onSubmit={submit}
      submitLabel="Create charge"
      isSubmitting={mutation.isPending}
      footerNote={
        amount
          ? `${formatMoneyWithCode(amount, currency)} total · ${recurrenceLabel(recurrence)}`
          : "Set the full-term total, billing cadence and date range."
      }
      error={mutation.isError ? parseApiError(mutation.error).message : null}
      size="lg"
    >
      <div className="space-y-6">
        <FormErrorSummary errors={errors} />
        <fieldset className="space-y-4" disabled={mutation.isPending}>
          <FormSection
            title="Charge details"
            description="Name this reusable charge and explain what it covers."
          >
            <Field
              id="charge-name"
              label="Name"
              description="A short name operators will recognise."
              error={errors["charge-name"]}
              required
            >
              {(control) => (
                <input
                  {...control}
                  maxLength={255}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Monthly service charge"
                  className={fieldControlClassName}
                />
              )}
            </Field>
            <Field
              id="charge-description"
              label="Description"
              description="Optional context shown on the definition."
            >
              {(control) => (
                <textarea
                  {...control}
                  maxLength={500}
                  rows={3}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="What this charge covers"
                  className={fieldControlClassName}
                />
              )}
            </Field>
          </FormSection>
          <FormSection
            title="Amount and cadence"
            description="Enter the full amount once. The cadence divides it across the billing term."
          >
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_7rem]">
              <Field
                id="charge-amount"
                label="Total for the tenure"
                description="The amount due across the whole term."
                error={errors["charge-amount"]}
                required
              >
                {(control) => (
                  <input
                    {...control}
                    type="number"
                    inputMode="decimal"
                    min="0.01"
                    step="0.01"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    placeholder="25000.00"
                    className={fieldControlClassName}
                  />
                )}
              </Field>
              <Field
                id="charge-currency"
                label="Currency"
                error={errors["charge-currency"]}
                required
              >
                {(control) => (
                  <input
                    {...control}
                    inputMode="text"
                    autoCapitalize="characters"
                    pattern="[A-Z]{3}"
                    minLength={3}
                    maxLength={3}
                    value={currency}
                    onChange={(event) =>
                      setCurrency(event.target.value.toUpperCase())
                    }
                    className={fieldControlClassName}
                  />
                )}
              </Field>
            </div>
            <Field id="charge-recurrence" label="Recurrence" required>
              {(control) => (
                <select
                  {...control}
                  value={recurrence}
                  onChange={(event) => setRecurrence(event.target.value)}
                  className={fieldControlClassName}
                >
                  {Object.entries(recurrenceLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </FormSection>
          <FormSection
            title="Billing window"
            description="Choose the dates that bound schedule generation."
          >
            <Field
              id="charge-start-date"
              label="Tenure starts"
              description="First day a schedule may fall on."
              required
            >
              {(control) => (
                <input
                  {...control}
                  type="date"
                  value={startDate}
                  onChange={(event) => setStartDate(event.target.value)}
                  className={fieldControlClassName}
                />
              )}
            </Field>
            <Field
              id="charge-end-date"
              label="Tenure ends"
              description="Required: the total is split up to this date."
              error={errors["charge-end-date"]}
              required
            >
              {(control) => (
                <input
                  {...control}
                  type="date"
                  value={endDate}
                  min={startDate || undefined}
                  onChange={(event) => setEndDate(event.target.value)}
                  className={fieldControlClassName}
                />
              )}
            </Field>
            <label className="flex items-start gap-3 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] p-3">
            <input
              type="checkbox"
              checked={isFlexible}
              onChange={(event) => setIsFlexible(event.target.checked)}
              className="mt-0.5 h-4 w-4"
            />
            <span className="min-w-0 text-sm">
              <span className="block font-medium">Flexible frequency</span>
              <span className="mt-0.5 block text-xs leading-5 text-[var(--vms-ink-muted)]">
                Let the payer acknowledge the same or a longer cycle than the
                recurrence above.
              </span>
            </span>
            </label>
          </FormSection>
        </fieldset>
      </div>
    </FormDrawer>
  );
}

function DefinitionDetail({
  id,
  contextKey,
  allow,
}: {
  id: string;
  contextKey: QueryContext;
  allow: (permission: string) => boolean;
}) {
  const [page, setPage] = useState(1);
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignmentStatus, setAssignmentStatus] = useState("");
  const [assignmentSearch, setAssignmentSearch] = useState("");
  const router = useRouter();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["charges", contextKey, "definition", id],
    queryFn: () => chargesApi.definition(id),
  });
  const assignments = useQuery({
    queryKey: [
      "charges",
      contextKey,
      "assignments",
      id,
      assignmentStatus,
      assignmentSearch,
      page,
    ],
    queryFn: () =>
      chargesApi.assignments(
        id,
        page,
        assignmentStatus || undefined,
        assignmentSearch || undefined,
      ),
    enabled: allow("list"),
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[1] === contextKey &&
      previousQuery.queryKey[3] === id &&
      previousQuery.queryKey[4] === assignmentStatus &&
      previousQuery.queryKey[5] === assignmentSearch
        ? previousData
        : undefined,
  });
  useEffect(() => {
    setPage(1);
    setAssignmentStatus("");
    setAssignmentSearch("");
  }, [id]);
  const toggle = useMutation({
    mutationFn: () =>
      chargesApi.update(id, { is_active: !query.data?.is_active }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["charges", contextKey] }),
  });

  if (query.isPending) return <PageSkeleton label="Loading charge" />;
  if (query.isError && !query.data) {
    return (
      <InlineFailure
        title="Charge unavailable"
        error={query.error}
        onRetry={() => query.refetch()}
      />
    );
  }

  const definition = query.data;
  const assignmentColumns: Column<Assignment>[] = [
    {
      key: "place",
      header: "Property",
      accessor: (assignment) => (
        <Link
          href={`/admin/charges/assignments/${assignment.id}`}
          className="font-semibold text-[var(--vms-ink)] underline-offset-4 hover:underline"
        >
          {assignment.target_place.name}
        </Link>
      ),
    },
    {
      key: "status",
      header: "Status",
      accessor: (assignment) => (
        <Badge
          variant={
            assignment.status === "active"
              ? "success"
              : assignment.status === "suspended"
                ? "warning"
                : "secondary"
          }
        >
          {humanize(assignment.status || "active")}
        </Badge>
      ),
      sortValue: (assignment) => assignment.status || "active",
    },
    {
      key: "responsible",
      header: "Responsible Party",
      accessor: (assignment) =>
        assignment.current_responsibility?.responsible_party.display_name ||
        "No responsible person",
    },
    {
      key: "next-due",
      header: "Next due",
      accessor: (assignment) => assignment.next_due_date
        ? formatCalendarDate(assignment.next_due_date)
        : <span className="text-[var(--vms-ink-muted)]">No upcoming schedule</span>,
      sortValue: (assignment) => assignment.next_due_date || "",
      responsiveHide: "sm",
    },
    {
      key: "outstanding",
      header: "Outstanding",
      accessor: (assignment) => (
        <span className="whitespace-nowrap font-semibold tabular-nums">
          {formatMoneyWithCode(
            assignment.outstanding_amount,
            assignment.charge_definition.currency,
          )}
        </span>
      ),
    },
  ];
  return (
    <>
      {query.isError ? (
        <StaleRefreshNotice
          subject="charge definition"
          error={query.error}
          isRetrying={query.isFetching}
          onRetry={() => void query.refetch()}
        />
      ) : null}
      <section className="overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
          <div className="flex min-w-0 gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-[var(--vms-surface-subtle)] text-[var(--vms-action)]">
              <ReceiptText className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-lg font-semibold">
                  {definition.name}
                </h2>
                <StatusBadge active={definition.is_active} />
              </div>
              {definition.description ? (
                <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
                  {definition.description}
                </p>
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {allow("create") && definition.is_active ? (
              <Button onClick={() => setAssignOpen(true)}>
                <UserRound className="h-4 w-4" aria-hidden="true" />
                Assign charge
              </Button>
            ) : null}
            {allow("update") ? (
              <Button
                variant="secondary"
                isLoading={toggle.isPending}
                onClick={() => toggle.mutate()}
              >
                {definition.is_active
                  ? "Deactivate future assignments"
                  : "Activate charge"}
              </Button>
            ) : null}
          </div>
        </div>
        <div
          className={
            definition.end_date
              ? "grid border-t border-[var(--vms-line)] sm:grid-cols-2 lg:grid-cols-3"
              : "grid border-t border-[var(--vms-line)] sm:grid-cols-2"
          }
        >
          <Fact
            label="Amount"
            value={formatMoneyWithCode(definition.amount, definition.currency)}
          />
          <Fact
            label="Recurrence"
            value={
              definition.is_flexible
                ? `${recurrenceLabel(definition.recurrence)} · flexible`
                : recurrenceLabel(definition.recurrence)
            }
          />
          {definition.end_date ? (
            <Fact label="Runs until" value={formatCalendarDate(definition.end_date)} />
          ) : null}
        </div>
        {toggle.isError ? (
          <div className="border-t border-[var(--vms-line)] p-4">
            <InlineError error={toggle.error} />
          </div>
        ) : null}
      </section>

      {allow("list") ? (
        <DefinitionActivity context={contextKey} definitionId={id} />
      ) : null}

      <section className="overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
        <div className="flex flex-col gap-1 border-b border-[var(--vms-line)] px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold">Assignments</h2>
              {assignments.data ? (
                <Badge variant="secondary">
                  {assignments.data.total} {assignments.data.total === 1 ? "Place" : "Places"}
                </Badge>
              ) : null}
            </div>
            <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
              Places carrying this charge, their current status and next due date.
            </p>
          </div>
        </div>
        {!allow("list") ? (
          <RestrictedState detail="You can view the definition, but not its property assignments." />
        ) : assignments.isPending ? (
          <TableSkeleton rows={3} />
        ) : assignments.isError && !assignments.data ? (
          <InlineFailure
            title="Assignments could not be loaded"
            error={assignments.error}
            onRetry={() => assignments.refetch()}
          />
        ) : (
          <DataTable
            data={assignments.data?.items || []}
            columns={assignmentColumns}
            serverSide
            searchPlaceholder="Search Place or responsible Party"
            initialSearch={assignmentSearch}
            onSearchChange={(value) => {
              setAssignmentSearch(value);
              setPage(1);
            }}
            availableFilters={[
              {
                field: "status",
                label: "Status",
                type: "select",
                options: [
                  { value: "active", label: "Active" },
                  { value: "suspended", label: "Suspended" },
                  { value: "ended", label: "Ended" },
                ],
              },
            ]}
            onFiltersChange={(filters: FilterConfig[]) => {
              setAssignmentStatus(
                String(
                  filters.find((filter) => filter.field === "status")?.value ??
                    "",
                ),
              );
              setPage(1);
            }}
            urlStateKey={`charge-definition-assignments-${id}`}
            pageSize={20}
            total={assignments.data?.total || 0}
            currentPage={assignments.data?.page ?? page}
            onPageChange={setPage}
            isFetching={assignments.isFetching}
            isLoading={assignments.isPending}
            emptyMessage={
              assignmentSearch
                ? "No assignments match this search."
                : assignmentStatus
                ? `No ${humanize(assignmentStatus).toLowerCase()} assignments match this filter.`
                : "No assignments yet. Assign this charge to a property and responsible Party."
            }
            emptyAction={
              allow("create") && definition.is_active ? (
                <Button onClick={() => setAssignOpen(true)}>
                  <UserRound className="h-4 w-4" aria-hidden="true" />
                  Assign charge
                </Button>
              ) : undefined
            }
            tableLabel="Charge property assignments"
            scrollHint="Scroll horizontally to compare assignment details."
            isStale={assignments.isError && !!assignments.data}
            onRetry={() => assignments.refetch()}
            mobileSummary={(assignment) => (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <Link
                    href={`/admin/charges/assignments/${assignment.id}`}
                    className="font-semibold underline-offset-4 hover:underline"
                  >
                    {assignment.target_place.name}
                  </Link>
                  <Button asChild variant="ghost" size="sm">
                    <Link href={`/admin/charges/assignments/${assignment.id}`}>
                      Open
                    </Link>
                  </Button>
                </div>
                <dl className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <dt className="text-[var(--vms-ink-muted)]">Responsible</dt>
                    <dd className="mt-1 font-semibold">
                      {assignment.current_responsibility?.responsible_party
                        .display_name || "No responsible person"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--vms-ink-muted)]">Outstanding</dt>
                    <dd className="mt-1 font-semibold tabular-nums">
                      {formatMoneyWithCode(
                        assignment.outstanding_amount,
                        assignment.charge_definition.currency,
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--vms-ink-muted)]">Status</dt>
                    <dd className="mt-1 font-semibold">{humanize(assignment.status || "active")}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--vms-ink-muted)]">Next due</dt>
                    <dd className="mt-1 font-semibold">
                      {assignment.next_due_date ? formatCalendarDate(assignment.next_due_date) : "No upcoming schedule"}
                    </dd>
                  </div>
                </dl>
              </div>
            )}
          />
        )}
      </section>

      {assignOpen ? (
        <AssignCharge
          id={id}
          contextKey={contextKey}
          open={assignOpen}
          onClose={() => setAssignOpen(false)}
          onAssigned={(result) => {
            setAssignOpen(false);
            queryClient.invalidateQueries({
              queryKey: ["charges", contextKey],
            });
            if (result.created.length === 1) {
              router.push(`/admin/charges/assignments/${result.created[0].id}`);
            }
          }}
        />
      ) : null}
    </>
  );
}

function AssignCharge({
  id,
  contextKey,
  open,
  onClose,
  onAssigned,
}: {
  id: string;
  contextKey: QueryContext;
  open: boolean;
  onClose: () => void;
  onAssigned: (result: AssignTargetsResult) => void;
}) {
  const [places, setPlaces] = useState<FacetItem[]>([]);
  const [placeGroup, setPlaceGroup] = useState<PlaceGroup | null>(null);
  const [party, setParty] = useState<FacetItem | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const definition = useQuery({
    queryKey: ["charges", contextKey, "definition", id],
    queryFn: () => chargesApi.definition(id),
    enabled: open,
  });
  const groups = useQuery({
    queryKey: ["place-groups", contextKey],
    queryFn: placeGroupsApi.list,
    enabled: open,
  });
  const mutation = useMutation({
    mutationFn: () =>
      chargesApi.assignTargets({
        charge_definition_id: id,
        target_place_ids: places.map((item) => item.value),
        ...(placeGroup ? { place_group_id: placeGroup.id } : {}),
        ...(party ? { responsible_party_id: party.value } : {}),
      }),
    onSuccess: onAssigned,
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!places.length && !placeGroup) {
      nextErrors["charge-target"] =
        "Choose at least one Place or a Place group.";
    }
    setErrors(nextErrors);
    if (!Object.keys(nextErrors).length) mutation.mutate();
  }

  return (
    <FormDrawer
      isOpen={open}
      onClose={onClose}
      size="lg"
      title={`Assign ${definition.data?.name || "charge"}`}
      description="Pick every Place that should start carrying this charge. A Place group is added to the same selection."
      onSubmit={submit}
      submitLabel="Assign charge"
      isSubmitting={mutation.isPending}
      canSubmit={places.length > 0 || !!placeGroup}
      error={mutation.isError ? parseApiError(mutation.error).message : null}
      footerNote={
        definition.data
          ? `${formatMoneyWithCode(definition.data.amount, definition.data.currency)} · ${recurrenceLabel(definition.data.recurrence)} · schedules open automatically`
          : "Schedules open automatically for every target Place."
      }
    >
      <FormErrorSummary errors={errors} />
      <FormSection
        title="Places"
        description="Search and add as many Places as you need. Selected Places are charged individually."
      >
        <PlaceTargetPicker
          contextKey={contextKey}
          selected={places}
          onChange={setPlaces}
          error={errors["charge-target"]}
        />
      </FormSection>
      <FormSection
        title="Place group"
        description="Optional. Every Place in the group joins the selection when you assign."
      >
        <Field id="charge-place-group" label="Place group">
          {(control) => (
            <select
              {...control}
              value={placeGroup?.id || ""}
              onChange={(event) =>
                setPlaceGroup(
                  groups.data?.find(
                    (group) => group.id === event.target.value,
                  ) || null,
                )
              }
              className={fieldControlClassName}
            >
              <option value="">No group</option>
              {(groups.data ?? []).map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name} · {group.places.length} Places
                </option>
              ))}
            </select>
          )}
        </Field>
      </FormSection>
      <FormSection
        title="Responsibility"
        description="Leave this empty to let any Party at the Place pay the fee."
      >
        <FacetPicker
          facet="parties"
          label="Responsible person or organization (optional)"
          value={party}
          onChange={setParty}
          contextKey={contextKey}
          placeId={places.length === 1 ? places[0].value : undefined}
          description={
            places.length === 1
              ? "Scoped to Parties linked to the selected Place."
              : "Nobody named means every Party at each Place can pay."
          }
          error={errors["charge-responsible"]}
        />
      </FormSection>
    </FormDrawer>
  );
}

function PlaceTargetPicker({
  contextKey,
  selected,
  onChange,
  error,
}: {
  contextKey: QueryContext;
  selected: FacetItem[];
  onChange: (items: FacetItem[]) => void;
  error?: string;
}) {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(true);
  const query = useQuery({
    queryKey: ["facets", contextKey, "places", "assign", search],
    queryFn: ({ signal }) =>
      loadFacets("places", { filters: { is_active: true }, search, signal }),
    staleTime: 0,
  });
  const selectedIds = new Set(selected.map((item) => item.value));
  function toggle(item: FacetItem) {
    onChange(
      selectedIds.has(item.value)
        ? selected.filter((entry) => entry.value !== item.value)
        : [...selected, item],
    );
  }

  return (
    <div className="space-y-3">
      {selected.length ? (
        <ul className="flex flex-wrap gap-2">
          {selected.map((item) => (
            <li key={item.value}>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] py-1 pl-2.5 pr-1.5 text-xs font-medium">
                <MapPin
                  className="h-3.5 w-3.5 text-[var(--vms-action)]"
                  aria-hidden="true"
                />
                {item.label}
                <button
                  type="button"
                  onClick={() => toggle(item)}
                  aria-label={`Remove ${item.label}`}
                  className="grid h-5 w-5 place-items-center rounded-full text-[var(--vms-ink-muted)] hover:bg-[var(--vms-line)] hover:text-[var(--vms-ink)]"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-[var(--vms-ink-muted)]">
          No Places selected yet.
        </p>
      )}
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--vms-ink-muted)]"
          aria-hidden="true"
        />
        <input
          type="search"
          value={search}
          aria-label="Search Places"
          placeholder="Search Places"
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setSearch(event.target.value);
            setOpen(true);
          }}
          className={`${fieldControlClassName} pl-9`}
        />
      </div>
      {open ? (
        <div className="max-h-64 overflow-y-auto rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
          {query.isPending ? (
            <p className="px-3 py-3 text-xs text-[var(--vms-ink-muted)]">
              Loading Places…
            </p>
          ) : query.isError ? (
            <p className="px-3 py-3 text-xs text-[var(--vms-danger)]">
              {parseApiError(query.error).message}
            </p>
          ) : !query.data.items.length ? (
            <p className="px-3 py-3 text-xs text-[var(--vms-ink-muted)]">
              No Places match that search.
            </p>
          ) : (
            <ul
              role="listbox"
              aria-multiselectable="true"
              aria-label="Places"
              className="divide-y divide-[var(--vms-line)]"
            >
              {query.data.items.map((item) => {
                const isSelected = selectedIds.has(item.value);
                return (
                  <li key={item.value}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={item.disabled}
                      onClick={() => toggle(item)}
                      className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm hover:bg-[var(--vms-surface-subtle)] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium">
                          {item.label}
                        </span>
                        {item.description ? (
                          <span className="mt-0.5 block truncate text-xs text-[var(--vms-ink-muted)]">
                            {item.description}
                          </span>
                        ) : null}
                      </span>
                      {isSelected ? (
                        <Check
                          className="h-4 w-4 shrink-0 text-[var(--vms-action)]"
                          aria-hidden="true"
                        />
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : null}
      {error ? (
        <p className="text-xs font-medium text-[var(--vms-danger)]">{error}</p>
      ) : null}
    </div>
  );
}

function AssignmentDetail({
  id,
  contextKey,
  allow,
}: {
  id: string;
  contextKey: QueryContext;
  allow: (permission: string) => boolean;
}) {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [newParty, setNewParty] = useState<FacetItem | null>(null);
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmTransfer, setConfirmTransfer] = useState(false);
  const [waiverSchedule, setWaiverSchedule] = useState<Schedule | null>(null);
  const [selectedSchedules, setSelectedSchedules] = useState<Set<string>>(
    new Set(),
  );
  const [bulkWaiverOpen, setBulkWaiverOpen] = useState(false);
  const [trendView, setTrendView] = useState<"monthly" | "cumulative">(
    "monthly",
  );
  const canLeave = useUnsavedChanges(!!newParty || !!reason);
  const query = useQuery({
    queryKey: ["charges", contextKey, "assignment", id],
    queryFn: () => chargesApi.assignment(id),
  });
  const schedules = useQuery({
    queryKey: ["charges", contextKey, "schedules", id, page],
    queryFn: () => chargesApi.schedules(id, page),
    enabled: allow("list"),
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[1] === contextKey &&
      previousQuery.queryKey[3] === id
        ? previousData
        : undefined,
  });
  const mutation = useMutation({
    mutationFn: (operation: "transfer" | "assign") => {
      if (operation === "assign") {
        return chargesApi.assignResponsibility(id, {
          responsible_party_id: newParty!.value,
        });
      }
      return chargesApi.transfer(id, {
        responsible_party_id: newParty!.value,
        expected_responsibility_id: query.data!.current_responsibility!.id,
        reason: reason.trim(),
      });
    },
    onSuccess: () => {
      setNewParty(null);
      setReason("");
      void queryClient.invalidateQueries({
        queryKey: ["charges", contextKey],
      });
    },
  });
  const scheduleTrend = useMemo<FinancialAreaPoint[]>(() => {
    const buckets = new Map<string, FinancialAreaPoint>();
    for (const schedule of schedules.data?.items ?? []) {
      if (schedule.status === "void") continue;
      const month = schedule.due_date.slice(0, 7);
      const bucket = buckets.get(month) ?? {
        label: formatCalendarMonthYear(`${month}-01`),
        currency: schedule.currency,
        primary: 0,
        secondary: 0,
      };
      bucket.primary += Number(schedule.balance);
      bucket.secondary = (bucket.secondary ?? 0) + Number(schedule.amount);
      buckets.set(month, bucket);
    }
    return [...buckets.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([, point]) => point);
  }, [schedules.data]);
  /**
   * Running totals across the term. Evenly billed schedules flatten the
   * per-month view, while the cumulative view shows the balance the payer still
   * owes at each month and the gap against what was billed.
   */
  const scheduleCumulative = useMemo<FinancialAreaPoint[]>(() => {
    let remaining = 0;
    let billed = 0;
    return scheduleTrend.map((point) => {
      remaining += point.primary;
      billed += point.secondary ?? 0;
      return { ...point, primary: remaining, secondary: billed };
    });
  }, [scheduleTrend]);

  if (query.isPending) return <PageSkeleton label="Loading assignment" />;
  if (query.isError && !query.data) {
    return (
      <InlineFailure
        title="Assignment unavailable"
        error={query.error}
        onRetry={() => query.refetch()}
      />
    );
  }

  const assignment = query.data;
  const definition = assignment.charge_definition;
  const isFlexible = Boolean(definition.is_flexible);
  const awaitingCadence = isFlexible && (schedules.data?.total ?? 0) === 0;
  const scheduleColumns: Column<Schedule>[] = [
    {
      key: "due_date",
      header: "Due date",
      accessor: (schedule) => (
        <time dateTime={schedule.due_date}>
          {formatCalendarDate(schedule.due_date)}
        </time>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      accessor: (schedule) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatMoneyWithCode(schedule.amount, schedule.currency)}
        </span>
      ),
    },
    {
      key: "balance",
      header: "Balance",
      accessor: (schedule) => (
        <span className="whitespace-nowrap font-semibold tabular-nums">
          {formatMoneyWithCode(schedule.balance, schedule.currency)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      accessor: (schedule) => (
        <Badge
          variant={
            schedule.status === "paid"
              ? "success"
              : schedule.status === "void"
                ? "danger"
                : "neutral"
          }
        >
          {scheduleStatusLabel(schedule)}
        </Badge>
      ),
    },
    ...(allow("update")
      ? [
          {
            key: "adjustment",
            header: "Adjust",
            className: "text-right",
            accessor: (schedule: Schedule) => (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setWaiverSchedule(schedule)}
              >
                History
              </Button>
            ),
          } satisfies Column<Schedule>,
        ]
      : []),
  ];
  const waivableSchedules = (schedules.data?.items ?? []).filter(
    (schedule) =>
      selectedSchedules.has(schedule.id) &&
      schedule.status === "scheduled" &&
      Number(schedule.balance) > 0,
  );
  const skippedSelectedCount = Math.max(
    selectedSchedules.size - waivableSchedules.length,
    0,
  );
  const refreshAssignmentSchedules = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["charges", contextKey, "schedules", id],
      }),
      queryClient.invalidateQueries({
        queryKey: ["charges", contextKey, "assignment", id],
      }),
    ]);
  };
  return (
    <>
      {query.isError ? (
        <StaleRefreshNotice
          subject="charge assignment"
          error={query.error}
          isRetrying={query.isFetching}
          onRetry={() => void query.refetch()}
        />
      ) : null}
      <section className="overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[var(--vms-ink-muted)]">
              Charge assignment
            </p>
            <h2 className="mt-1 truncate text-xl font-semibold">
              {assignment.charge_definition.name}
            </h2>
            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2 sm:gap-8">
              <div>
                <dt className="text-xs text-[var(--vms-ink-muted)]">Place</dt>
                <dd className="mt-1 font-medium">
                  {assignment.target_place.name}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--vms-ink-muted)]">
                  Responsible Party
                </dt>
                <dd className="mt-1 font-medium">
                  {assignment.current_responsibility?.responsible_party
                    .display_name || "Unassigned"}
                </dd>
              </div>
            </dl>
          </div>
          <Button asChild variant="outline" className="shrink-0">
            <Link
              href={`/admin/charges/definitions/${assignment.charge_definition_id}`}
            >
              Open definition
            </Link>
          </Button>
        </div>
        <div className="grid border-t border-[var(--vms-line)] sm:grid-cols-3">
          <Fact
            label="Outstanding"
            value={formatMoneyWithCode(
              assignment.outstanding_amount,
              assignment.charge_definition.currency,
            )}
          />
          <Fact
            label="Responsible Party"
            value={
              assignment.current_responsibility?.responsible_party
                .display_name || "Unassigned"
            }
          />
          <Fact
            label="Schedules"
            value={
              schedules.data
                ? String(schedules.data.total)
                : schedules.isError
                  ? "Unavailable"
                  : allow("list")
                    ? "Loading…"
                    : "Restricted"
            }
          />
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(300px,0.65fr)]">
        <section className="overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
          <div className="border-b border-[var(--vms-line)] px-4 py-4">
            <h2 className="text-base font-semibold">Schedules and balances</h2>
            <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
              Amount, due date and remaining balance for this assignment.
            </p>
          </div>
          {!allow("list") ? (
            <RestrictedState detail="You can view the assignment, but not its schedules." />
          ) : schedules.isPending ? (
            <TableSkeleton rows={4} />
          ) : schedules.isError && !schedules.data ? (
            <InlineFailure
              title="Schedules could not be loaded"
              error={schedules.error}
              onRetry={() => schedules.refetch()}
            />
          ) : awaitingCadence ? (
            <div className="space-y-4 px-4 py-6">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--vms-surface-muted)] text-[var(--vms-ink-muted)]">
                  <ReceiptText className="h-5 w-5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold">No schedule yet</p>
                  <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
                    This fee is acknowledged rather than billed on a fixed
                    rhythm, so nothing is scheduled when it is assigned. The
                    payer chooses how often to pay when they acknowledge it, and
                    the schedule is created at that point.
                  </p>
                </div>
              </div>
              {allow("schedule") ? (
                      <p className="text-xs leading-5 text-[var(--vms-ink-muted)]">
                        The payer acknowledges a frequency in their workspace, and
                        that acknowledgement opens the billing run.
                      </p>
              ) : null}
            </div>
          ) : (
            <div className="space-y-3 p-3 sm:p-4">
              {scheduleTrend.length ? (
                        <div className="space-y-2">
                          <div
                            role="tablist"
                            aria-label="Charge balance trend"
                            className="inline-flex rounded-full border border-[var(--vms-line)] bg-[var(--vms-surface)] p-0.5"
                          >
                            {(
                              [
                                { key: "monthly", label: "By due month" },
                                { key: "cumulative", label: "Cumulative" },
                              ] as const
                            ).map((view) => (
                              <button
                                key={view.key}
                                type="button"
                                role="tab"
                                id={`charge-trend-tab-${view.key}`}
                                aria-selected={trendView === view.key}
                                aria-controls="charge-trend-panel"
                                onClick={() => setTrendView(view.key)}
                                className={`min-h-8 rounded-full px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] ${trendView === view.key
                                  ? "bg-[var(--vms-ink)] text-white"
                                  : "text-[var(--vms-ink-muted)] hover:text-[var(--vms-ink)]"
                                  }`}
                              >
                                {view.label}
                              </button>
                            ))}
                          </div>
                          <div
                            role="tabpanel"
                            id="charge-trend-panel"
                            aria-labelledby={`charge-trend-tab-${trendView}`}
                          >
                            <FinancialAreaChart
                              title={
                                trendView === "cumulative"
                                  ? "Cumulative remaining across the term"
                                  : "Remaining balance by due month"
                              }
                              description={
                                trendView === "cumulative"
                                  ? `Running total of what is still owed at each due month across the ${schedules.data?.items.length ?? 0} schedules on this page. The gap to the dashed line is what has been paid or waived.`
                                  : `Outstanding balance against the billed total for each due month across the ${schedules.data?.items.length ?? 0} schedules on this page.`
                              }
                              points={
                                trendView === "cumulative"
                                  ? scheduleCumulative
                                  : scheduleTrend
                              }
                              primaryLabel="Remaining"
                              secondaryLabel="Billed"
                              emptyMessage="Schedules on this page are fully settled, so there is no remaining balance to chart."
                            />
                          </div>
                        </div>
              ) : null}
              <DataTable
              data={schedules.data?.items || []}
              columns={scheduleColumns}
              searchable={false}
              serverSide
              pageSize={20}
              total={schedules.data?.total || 0}
              currentPage={schedules.data?.page ?? page}
              onPageChange={setPage}
                        selectable={allow("update")}
                        getRowId={(schedule) => schedule.id}
                        selectedRows={selectedSchedules}
                        onSelectionChange={setSelectedSchedules}
                        bulkActions={
                          allow("update")
                            ? [
                              {
                                label: "Waive selected",
                                icon: Ban,
                                variant: "secondary" as const,
                                onClick: () => setBulkWaiverOpen(true),
                              },
                            ]
                            : undefined
                        }
              isLoading={schedules.isFetching && !schedules.data}
              emptyMessage="No schedules yet. Generate a schedule when the assignment is ready to bill."
              tableLabel="Charge schedules"
              scrollHint="Scroll horizontally to compare due dates and balances."
              isStale={schedules.isError && !!schedules.data}
              onRetry={() => schedules.refetch()}
              mobileSummary={(schedule) => (
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-[var(--vms-ink-muted)]">
                        Due date
                      </p>
                      <time
                        dateTime={schedule.due_date}
                        className="mt-1 block text-sm font-semibold"
                      >
                        {formatCalendarDate(schedule.due_date)}
                      </time>
                    </div>
                    <Badge
                      variant={
                        schedule.status === "paid"
                          ? "success"
                          : schedule.status === "void"
                            ? "danger"
                            : "neutral"
                      }
                    >
                      {scheduleStatusLabel(schedule)}
                    </Badge>
                  </div>
                  <dl className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <dt className="text-[var(--vms-ink-muted)]">Amount</dt>
                      <dd className="mt-1 font-semibold tabular-nums">
                        {formatMoneyWithCode(
                          schedule.amount,
                          schedule.currency,
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--vms-ink-muted)]">Balance</dt>
                      <dd className="mt-1 font-semibold tabular-nums">
                        {formatMoneyWithCode(
                          schedule.balance,
                          schedule.currency,
                        )}
                      </dd>
                    </div>
                  </dl>
                </div>
              )}
              />
            </div>
          )}
        </section>

        <section className="space-y-4">
          {allow("transfer") && !assignment.current_responsibility ? (
            <ActionPanel
              title="Responsible party"
              description="Nobody is named, so any Party living at this Place can pay. Add a Party to make one payer accountable."
            >
              <form
                className="space-y-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  const nextErrors: Record<string, string> = {};
                  if (!newParty) {
                    nextErrors["charge-new-responsible"] =
                      "Choose the responsible Party.";
                  }
                  setErrors(nextErrors);
                  if (!Object.keys(nextErrors).length)
                    mutation.mutate("assign");
                }}
              >
                <FormErrorSummary errors={errors} />
                <FacetPicker
                  facet="parties"
                  label="Responsible person or organization (optional)"
                  value={newParty}
                  onChange={setNewParty}
                  contextKey={contextKey}
                  placeId={assignment.target_place.id}
                  error={errors["charge-new-responsible"]}
                />
                <p className="text-[11px] leading-4 text-[var(--vms-ink-muted)]">
                  Leaving this empty keeps the charge payable by everyone at{" "}
                  {assignment.target_place.name}.
                </p>
                <Button
                  type="submit"
                  disabled={!newParty || mutation.isPending}
                  className="min-h-11 w-full"
                >
                  {mutation.isPending
                    ? "Assigning…"
                    : "Assign responsible party"}
                </Button>
              </form>
            </ActionPanel>
          ) : null}

          {allow("transfer") && assignment.current_responsibility ? (
            <ActionPanel
              title="Responsibility"
              description="Unpaid schedules follow the new responsible Party. Paid schedules retain their existing payer."
            >
              <form
                className="space-y-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  const nextErrors: Record<string, string> = {};
                  if (!newParty) {
                    nextErrors["charge-new-responsible"] =
                      "Choose the new responsible Party.";
                  }
                  if (!reason.trim()) {
                    nextErrors["charge-transfer-reason"] =
                      "Explain why responsibility is changing.";
                  }
                  setErrors(nextErrors);
                  if (!Object.keys(nextErrors).length) {
                    setConfirmTransfer(true);
                  }
                }}
              >
                <FormErrorSummary errors={errors} />
                <FacetPicker
                  facet="parties"
                  label="New responsible person or organization"
                  value={newParty}
                  onChange={setNewParty}
                  contextKey={contextKey}
                  error={errors["charge-new-responsible"]}
                />
                <Field
                  id="charge-transfer-reason"
                  label="Reason"
                  error={errors["charge-transfer-reason"]}
                  required
                >
                  {(control) => (
                    <input
                      {...control}
                      maxLength={255}
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                      placeholder="Why responsibility is changing"
                      className={fieldControlClassName}
                    />
                  )}
                </Field>
                <Button
                  type="submit"
                  disabled={!newParty || !reason.trim() || mutation.isPending}
                  className="min-h-11 w-full"
                >
                  Review and transfer
                </Button>
              </form>
            </ActionPanel>
          ) : null}
          {mutation.isError ? <InlineError error={mutation.error} /> : null}
          {mutation.isSuccess ? (
            <div
              role="status"
              className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              Assignment updated.
            </div>
          ) : null}
        </section>
      </div>
      <ScheduleWaiverDrawer
        schedule={waiverSchedule}
        canUpdate={allow("update")}
        onClose={() => setWaiverSchedule(null)}
        onChanged={refreshAssignmentSchedules}
      />
      <BulkWaiverDrawer
        open={bulkWaiverOpen}
        schedules={waivableSchedules}
        skippedCount={skippedSelectedCount}
        onClose={() => setBulkWaiverOpen(false)}
        onChanged={async () => {
          setSelectedSchedules(new Set());
          await refreshAssignmentSchedules();
        }}
      />
      <Modal
        isOpen={confirmTransfer}
        onClose={() => setConfirmTransfer(false)}
        title="Transfer charge responsibility?"
        description="Unpaid schedules will follow the new responsible Party. Paid schedules keep their current payer and history."
      >
        <dl className="space-y-3 text-sm">
          <div className="flex items-start justify-between gap-4 border-b border-[var(--vms-line)] pb-3">
            <dt className="text-[var(--vms-ink-muted)]">Current Party</dt>
            <dd className="text-right font-semibold">
              {assignment.current_responsibility?.responsible_party
                .display_name || "Unassigned"}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-4 border-b border-[var(--vms-line)] pb-3">
            <dt className="text-[var(--vms-ink-muted)]">New Party</dt>
            <dd className="text-right font-semibold">{newParty?.label}</dd>
          </div>
          <div>
            <dt className="text-[var(--vms-ink-muted)]">Reason</dt>
            <dd className="mt-1">{reason}</dd>
          </div>
        </dl>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={() => setConfirmTransfer(false)}>
            Keep current Party
          </Button>
          <Button
            isLoading={mutation.isPending}
            onClick={() => {
              mutation.mutate("transfer");
              setConfirmTransfer(false);
            }}
          >
            Transfer responsibility
          </Button>
        </div>
      </Modal>
    </>
  );
}

function scheduleStatusLabel(schedule: Schedule) {
  return schedule.status === "scheduled" &&
    Number(schedule.balance) === 0 &&
    Number(schedule.waived_amount) > 0
    ? "Waived"
    : humanize(schedule.status);
}

function BulkWaiverDrawer({
  open,
  schedules,
  skippedCount,
  onClose,
  onChanged,
}: {
  open: boolean;
  schedules: Schedule[];
  skippedCount: number;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: () =>
      chargesApi.waiveSchedules({
        schedule_ids: schedules.map((schedule) => schedule.id),
        reason: reason.trim(),
      }),
    onSuccess: async () => {
      setReason("");
      setError(null);
      await onChanged();
      onClose();
    },
    onError: (cause) => setError(parseApiError(cause).message),
  });
  const close = () => {
    setReason("");
    setError(null);
    onClose();
  };
  const currency = schedules[0]?.currency ?? "NGN";
  const total = schedules.reduce(
    (sum, schedule) => sum + Number(schedule.balance),
    0,
  );

  return (
    <Drawer
      isOpen={open}
      onClose={close}
      title="Waive selected schedules"
      description="Each schedule in this run is reduced to a zero balance with its own append-only waiver. Payments and the original billed amounts stay unchanged."
    >
      <div className="mt-5 space-y-5">
        {schedules.length ? (
          <>
            {skippedCount > 0 ? (
              <InlineAlert tone="warning" title="Some selections are left out">
                {skippedCount === 1
                  ? "1 selected schedule is already settled, void or not on this page, so it stays untouched."
                  : `${skippedCount} selected schedules are already settled, void or not on this page, so they stay untouched.`}
              </InlineAlert>
            ) : null}
            <ul className="divide-y divide-[var(--vms-line)] rounded-[var(--vms-radius-control)] border border-[var(--vms-line)]">
              {schedules.map((schedule) => (
                <li
                  key={schedule.id}
                  className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                >
                  <time dateTime={schedule.due_date}>
                    {formatCalendarDate(schedule.due_date)}
                  </time>
                  <span className="font-semibold tabular-nums">
                    {formatMoneyWithCode(schedule.balance, schedule.currency)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="flex items-center justify-between text-sm">
              <span className="text-[var(--vms-ink-muted)]">
                Total to waive
              </span>
              <span className="font-semibold tabular-nums">
                {formatMoneyWithCode(total, currency)}
              </span>
            </p>
            {error ? (
              <InlineAlert tone="danger" title="Bulk waiver failed">
                {error}
              </InlineAlert>
            ) : null}
            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                setError(null);
                if (!reason.trim()) {
                  setError("Enter a reason for the waiver.");
                  return;
                }
                mutation.mutate();
              }}
            >
              <label className="block space-y-1 text-xs font-medium">
                <span>Reason</span>
                <textarea
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  maxLength={500}
                  rows={3}
                  className={fieldControlClassName}
                  required
                />
                <span className="block text-[11px] font-normal text-[var(--vms-ink-muted)]">
                  Shared by every waiver recorded in this run.
                </span>
              </label>
              <Button
                type="submit"
                disabled={!reason.trim() || mutation.isPending}
                className="min-h-11 w-full"
              >
                {mutation.isPending
                  ? "Recording…"
                  : `Waive ${schedules.length} schedule${schedules.length === 1 ? "" : "s"
                  }`}
              </Button>
            </form>
          </>
        ) : (
          <>
            <InlineAlert tone="warning" title="Nothing to waive">
              Only unpaid schedules with a remaining balance can be waived.
              Select at least one of those.
            </InlineAlert>
              <Button
                variant="secondary"
                onClick={close}
                className="min-h-11 w-full"
              >
                Close
              </Button>
          </>
        )}
      </div>
    </Drawer>
  );
}

function ScheduleWaiverDrawer({
  schedule,
  canUpdate,
  onClose,
  onChanged,
}: {
  schedule: Schedule | null;
  canUpdate: boolean;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [reversalReasons, setReversalReasons] = useState<Record<string, string>>({});
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (input: { amount: string; reason: string }) =>
      chargesApi.waiveSchedule(schedule!.id, input),
    onSuccess: async () => {
      setAmount("");
      setReason("");
      await onChanged();
      await queryClient.invalidateQueries({ queryKey: ["charge-register"] });
      onClose();
    },
    onError: (cause) => setError(parseApiError(cause).message),
  });
  const reverseMutation = useMutation({
    mutationFn: ({ adjustmentId, reason: reversalReason }: { adjustmentId: string; reason: string }) =>
      chargesApi.reverseScheduleWaiver(schedule!.id, adjustmentId, {
        reason: reversalReason,
      }),
    onSuccess: async () => {
      await onChanged();
      await queryClient.invalidateQueries({ queryKey: ["charge-register"] });
      onClose();
    },
    onError: (cause) => setError(parseApiError(cause).message),
  });
  const reversedIds = new Set(
    schedule?.adjustments
      .filter((adjustment) => adjustment.kind === "reversal")
      .map((adjustment) => adjustment.reverses_adjustment_id)
      .filter((id): id is string => Boolean(id)),
  );

  return (
    <Drawer
      isOpen={!!schedule}
      onClose={onClose}
      title="Schedule adjustments"
      description="Record a full or partial waiver with a reason. Payments and the original billed amount remain unchanged."
    >
      {schedule ? (
        <div className="mt-5 space-y-5">
          <dl className="grid grid-cols-2 gap-3 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface-muted)] p-3 text-sm">
            <MoneyFact label="Billed" amount={schedule.amount} currency={schedule.currency} />
            <MoneyFact label="Paid" amount={schedule.amount_paid} currency={schedule.currency} />
            <MoneyFact label="Net waived" amount={schedule.waived_amount} currency={schedule.currency} />
            <MoneyFact label="Remaining" amount={schedule.balance} currency={schedule.currency} />
          </dl>

          {error ? <InlineAlert tone="danger" title="Adjustment failed">{error}</InlineAlert> : null}

          <section aria-labelledby="schedule-adjustment-history" className="space-y-3">
            <h3 id="schedule-adjustment-history" className="text-sm font-semibold">Adjustment history</h3>
            {schedule.adjustments.length ? (
              <ol className="space-y-3">
                {schedule.adjustments.map((adjustment) => (
                  <li key={adjustment.id} className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium">{adjustment.kind === "waiver" ? "Waiver" : "Waiver reversal"}</p>
                        <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">{adjustment.reason}</p>
                        <time className="mt-1 block text-xs text-[var(--vms-ink-muted)]" dateTime={adjustment.created_at}>{formatCalendarDate(adjustment.created_at)}</time>
                      </div>
                      <span className="whitespace-nowrap text-sm font-semibold tabular-nums">{adjustment.kind === "reversal" ? "+" : "−"}{formatMoneyWithCode(adjustment.amount, schedule.currency)}</span>
                    </div>
                    {canUpdate && adjustment.kind === "waiver" && !reversedIds.has(adjustment.id) ? (
                      <div className="mt-3 space-y-2 border-t border-[var(--vms-line)] pt-3">
                        <label className="block space-y-1 text-xs font-medium">
                          <span>Reason for reversal</span>
                          <input
                            value={reversalReasons[adjustment.id] ?? ""}
                            onChange={(event) => setReversalReasons((current) => ({ ...current, [adjustment.id]: event.target.value }))}
                            maxLength={500}
                            className={fieldControlClassName}
                            placeholder="Explain why the waiver is being reversed"
                          />
                        </label>
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={!reversalReasons[adjustment.id]?.trim() || reverseMutation.isPending}
                          onClick={() => reverseMutation.mutate({ adjustmentId: adjustment.id, reason: reversalReasons[adjustment.id].trim() })}
                        >
                          {reverseMutation.isPending ? "Reversing…" : "Reverse waiver"}
                        </Button>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="rounded-[var(--vms-radius-control)] border border-dashed border-[var(--vms-line-strong)] p-3 text-sm text-[var(--vms-ink-muted)]">No adjustments have been recorded.</p>
            )}
          </section>

          {canUpdate && schedule.status === "scheduled" && Number(schedule.balance) > 0 ? (
            <form
              className="space-y-4 border-t border-[var(--vms-line)] pt-4"
              onSubmit={(event) => {
                event.preventDefault();
                setError(null);
                const numericAmount = Number(amount);
                if (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > Number(schedule.balance)) {
                  setError("Enter an amount greater than zero and no more than the remaining balance.");
                  return;
                }
                if (!reason.trim()) {
                  setError("Enter a reason for the waiver.");
                  return;
                }
                mutation.mutate({ amount: numericAmount.toFixed(2), reason: reason.trim() });
              }}
            >
              <h3 className="text-sm font-semibold">Record a waiver</h3>
              <label className="block space-y-1 text-xs font-medium">
                <span>Amount</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0.01"
                  max={schedule.balance}
                  step="0.01"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  className={fieldControlClassName}
                  required
                />
              </label>
              <label className="block space-y-1 text-xs font-medium">
                <span>Reason</span>
                <textarea
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  maxLength={500}
                  rows={3}
                  className={fieldControlClassName}
                  required
                />
              </label>
              <Button type="submit" disabled={mutation.isPending} className="min-h-11 w-full">
                {mutation.isPending ? "Recording…" : "Record waiver"}
              </Button>
            </form>
          ) : null}
        </div>
      ) : null}
    </Drawer>
  );
}

function MoneyFact({ label, amount, currency }: { label: string; amount: string; currency: string }) {
  return (
    <div>
      <dt className="text-xs text-[var(--vms-ink-muted)]">{label}</dt>
      <dd className="mt-1 font-semibold tabular-nums">{formatMoneyWithCode(amount, currency)}</dd>
    </div>
  );
}

function ActionPanel({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-[var(--vms-line)] bg-white p-4 shadow-[0_1px_2px_rgba(15,27,49,0.04)]">
      <h2 className="text-sm font-semibold">{title}</h2>
      <p className="mt-1 text-xs leading-5 text-[var(--vms-ink-muted)]">
        {description}
      </p>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-[var(--vms-line)] px-4 py-3.5 last:border-b-0 sm:border-b-0 sm:border-r sm:last:border-r-0">
      <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--vms-ink-muted)]">
        {label}
      </dt>
      <dd className="mt-1 text-sm font-semibold">{value}</dd>
    </div>
  );
}

function ReviewFact({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value?: string;
}) {
  return (
    <div className="flex items-start gap-3 border-b border-[var(--vms-line)] pb-3 last:border-0 last:pb-0">
      <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--vms-action)]" />
      <div>
        <dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">
          {label}
        </dt>
        <dd className="mt-0.5 font-medium text-[var(--vms-ink)]">
          {value || "Not selected"}
        </dd>
      </div>
    </div>
  );
}

function StatusBadge({ active }: { active: boolean }) {
  return (
    <span
      className={
        active
          ? "w-fit rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700"
          : "w-fit rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600"
      }
    >
      {active ? "Active" : "Inactive"}
    </span>
  );
}

function RestrictedState({ detail }: { detail: string }) {
  return (
    <div className="flex items-start gap-3 px-4 py-6 text-sm text-[var(--vms-ink-muted)]">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      {detail}
    </div>
  );
}

function InlineError({ error }: { error: unknown }) {
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-[var(--vms-radius-control)] border border-[var(--vms-danger)] bg-[var(--vms-danger-subtle)] px-3 py-2 text-xs text-[var(--vms-danger)]"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      {parseApiError(error).message}
    </p>
  );
}

function InlineFailure({
  title,
  error,
  onRetry,
}: {
  title: string;
  error: unknown;
  onRetry: () => void;
}) {
  return (
    <div role="alert" className="px-5 py-8 text-center">
      <AlertCircle className="mx-auto h-6 w-6 text-red-600" />
      <h3 className="mt-3 text-sm font-semibold">{title}</h3>
      <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
        {parseApiError(error).message}
      </p>
      <Button variant="secondary" className="mt-4" onClick={onRetry}>
        <RefreshCw className="h-4 w-4" aria-hidden="true" />
        Retry
      </Button>
    </div>
  );
}

function StaleRefreshNotice({
  subject,
  error,
  isRetrying,
  onRetry,
}: {
  subject: string;
  error: unknown;
  isRetrying: boolean;
  onRetry: () => void;
}) {
  return (
    <div
      role="status"
      className="flex flex-col gap-2 rounded-[var(--vms-radius-control)] border border-[var(--vms-warning)] bg-[var(--vms-warning-subtle)] px-4 py-3 text-sm text-[var(--vms-warning)] sm:flex-row sm:items-center sm:justify-between"
    >
      <p>
        Could not refresh this {subject}. Showing previously loaded details.{" "}
        {parseApiError(error).message}
      </p>
      <Button
        variant="outline"
        size="sm"
        isLoading={isRetrying}
        onClick={onRetry}
        className="shrink-0"
      >
        <RefreshCw className="h-4 w-4" aria-hidden="true" />
        Retry
      </Button>
    </div>
  );
}

function PageState({
  title,
  detail,
  onRetry,
}: {
  title: string;
  detail: string;
  onRetry?: () => void;
}) {
  return (
    <section
      role={onRetry ? "alert" : "alert"}
      className="rounded-lg border border-[var(--vms-line)] bg-white p-6 text-center shadow-[0_1px_2px_rgba(15,27,49,0.04)]"
    >
      <AlertCircle className="mx-auto h-6 w-6 text-[var(--vms-ink-muted)]" />
      <h1 className="mt-3 text-base font-semibold">{title}</h1>
      <p className="mx-auto mt-1 max-w-lg text-sm leading-6 text-[var(--vms-ink-muted)]">
        {detail}
      </p>
      {onRetry ? (
        <Button variant="secondary" className="mt-4" onClick={onRetry}>
          Retry
        </Button>
      ) : null}
    </section>
  );
}

function PageSkeleton({ label }: { label: string }) {
  return (
    <div className="space-y-4" role="status">
      <span className="sr-only">{label}</span>
      <div className="h-24 animate-pulse rounded-lg bg-[var(--vms-surface-subtle)]" />
      <div className="grid gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className="h-24 animate-pulse rounded-lg bg-[var(--vms-surface-subtle)]"
          />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-lg bg-[var(--vms-surface-subtle)]" />
    </div>
  );
}

function TableSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="divide-y divide-[var(--vms-line)] px-4" role="status">
      <span className="sr-only">Loading charge rows</span>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="h-14 animate-pulse py-3">
          <div className="h-full rounded bg-[var(--vms-surface-subtle)]" />
        </div>
      ))}
    </div>
  );
}

function recurrenceLabel(value: string) {
  return recurrenceLabels[value] || humanize(value);
}

/** Today as a `YYYY-MM-DD` value for `<input type="date">` in the local zone. */
function todayInputValue() {
  return toDateInputValue(new Date());
}

/**
 * Convert a date-only input to an offset-aware timestamp.
 *
 * The API stores timestamps and rejects nothing now, but an anchor at local noon
 * keeps the calendar day stable for every client offset.
 */
function isoFromDateInput(value: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(`${value}T12:00:00`);
  return Number.isFinite(date.getTime()) ? date.toISOString() : undefined;
}
