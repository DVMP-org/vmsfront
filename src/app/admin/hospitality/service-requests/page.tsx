"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, Check, CircleAlert, Clock3, Search } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { HospitalityAdminPage } from "@/features/hospitality/HospitalityAdminPage";
import { hospitalityApi } from "@/features/hospitality/api";
import { useHospitalityAccess } from "@/features/hospitality/use-hospitality-access";
import type { GuestServiceRequest } from "@/features/hospitality/contracts";
import { formatDateTime } from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { formatMoneyWithCode } from "@/lib/currency";
import { humanize } from "@/lib/strings";
import { useUrlQuerySync } from "@/hooks/use-url-query-sync";

const statuses = ["all", "requested", "quoted", "accepted", "fulfilled", "declined"] as const;
type StatusFilter = (typeof statuses)[number];

export default function HospitalityServiceRequestsPage() {
  const access = useHospitalityAccess();
  const client = useQueryClient();
  const queryConfig = useMemo(
    () => ({
      filter: { defaultValue: "all" },
      search: { defaultValue: "" },
    }),
    [],
  );
  const { initializeFromUrl, syncToUrl } = useUrlQuerySync({
    config: queryConfig,
    skipInitialSync: true,
  });
  const [filter, setFilter] = useState<StatusFilter>(
    () => initializeFromUrl("filter") || "all",
  );
  const [search, setSearch] = useState(
    () => initializeFromUrl("search") || "",
  );
  const [focusedRequestId, setFocusedRequestId] = useState("");
  const [mutationError, setMutationError] = useState("");
  useEffect(() => {
    setFocusedRequestId(new URLSearchParams(window.location.search).get("request") ?? "");
  }, []);
  useEffect(() => {
    syncToUrl({ filter, search });
  }, [filter, search, syncToUrl]);
  const requests = useQuery({
    queryKey: ["hospitality-service-requests", access.contextKey],
    queryFn: () => hospitalityApi.serviceRequests.list("all"),
    enabled: !!access.organization?.id && access.allowed("list"),
  });
  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Parameters<typeof hospitalityApi.serviceRequests.act>[1] }) => hospitalityApi.serviceRequests.act(id, body),
    onSuccess: async () => {
      setMutationError("");
      await client.invalidateQueries({ queryKey: ["hospitality-service-requests", access.contextKey] });
    },
    onError: (error) => setMutationError(parseApiError(error).message),
  });

  const counts = useMemo(() => {
    const all = requests.data ?? [];
    return {
      all: all.length,
      requested: all.filter((request) => request.status === "requested").length,
      quoted: all.filter((request) => request.status === "quoted").length,
      accepted: all.filter((request) => request.status === "accepted").length,
      fulfilled: all.filter((request) => request.status === "fulfilled").length,
      declined: all.filter((request) => request.status === "declined").length,
    };
  }, [requests.data]);

  const visible = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return (requests.data ?? []).filter((request) => {
      if (focusedRequestId && request.id !== focusedRequestId) return false;
      const matchesStatus = filter === "all" || request.status === filter;
      const matchesSearch = !query || [request.guest_name, request.place_name, request.request_text]
        .some((value) => value?.toLocaleLowerCase().includes(query));
      return matchesStatus && matchesSearch;
    });
  }, [filter, focusedRequestId, requests.data, search]);

  return (
    <HospitalityAdminPage access={access} title="Guest service requests" description="Coordinate guest requests from quote through approval and fulfilment. Accepted services can be posted to the stay folio.">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Guest request summary">
        <SummaryCard label="Needs a quote" value={counts.requested} detail="New requests to review" tone="warning" />
        <SummaryCard label="Waiting on guest" value={counts.quoted} detail="Quotes sent" tone="info" />
        <SummaryCard label="Ready to fulfil" value={counts.accepted} detail="Guest approved" tone="success" />
        <SummaryCard label="Completed" value={counts.fulfilled} detail={`${counts.declined} declined · ${counts.all} total`} tone="neutral" />
      </div>

      <section className="mt-5 overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]" aria-labelledby="guest-request-queue-title">
        <div className="border-b border-[var(--vms-line)] p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="guest-request-queue-title" className="text-base font-semibold">Request queue</h2>
              <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">Filter by progress or find a guest, room, or request.</p>
            </div>
            <label className="relative min-w-[min(100%,16rem)] flex-1 sm:max-w-xs">
              <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--vms-ink-muted)]" />
              <span className="sr-only">Search guest requests</span>
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search requests" className="min-h-10 w-full rounded-lg border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] pl-9 pr-3 text-sm text-[var(--vms-ink)] placeholder:text-[var(--vms-ink-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]" />
            </label>
          </div>
          <div className="mt-4 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter guest requests">
            {statuses.map((status) => (
              <button key={status} type="button" onClick={() => setFilter(status)} aria-pressed={filter === status} className={`inline-flex min-h-9 shrink-0 items-center gap-2 rounded-full border px-3 text-xs font-semibold transition-colors ${filter === status ? "border-[var(--vms-action)] bg-[var(--vms-action-subtle)] text-[var(--vms-action)]" : "border-[var(--vms-line)] text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)]"}`}>
                {humanize(status)}<span className="tabular-nums">{counts[status]}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 p-3 sm:p-4">
          {mutationError ? <InlineAlert tone="danger" title="Request update failed">{mutationError}</InlineAlert> : null}
          {requests.isPending ? <div role="status" className="rounded-xl bg-[var(--vms-surface-subtle)] px-5 py-10 text-center text-sm text-[var(--vms-ink-muted)]">Loading guest service requests…</div> : null}
          {requests.isError ? <InlineAlert tone="danger" title="Guest requests could not be loaded" action={<Button variant="outline" size="sm" onClick={() => void requests.refetch()}>Retry</Button>}>Check your connection and try again.</InlineAlert> : null}
          {!requests.isPending && !requests.isError && visible.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--vms-line-strong)] px-5 py-10 text-center">
              <p className="text-sm font-semibold">{search ? "No requests match your search" : filter === "all" ? "No guest requests yet" : `No ${humanize(filter).toLocaleLowerCase()} requests`}</p>
              <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">{search ? "Try another guest name, room, or request." : "New requests from in-house guests will appear here."}</p>
            </div>
          ) : null}
          {visible.map((request) => (
            <RequestCard
              key={request.id}
              request={request}
              canUpdate={access.allowed("update")}
              busy={update.isPending && update.variables?.id === request.id}
              onAction={(body) => update.mutate({ id: request.id, body })}
            />
          ))}
        </div>
      </section>
    </HospitalityAdminPage>
  );
}

function SummaryCard({ label, value, detail, tone }: { label: string; value: number; detail: string; tone: "warning" | "info" | "success" | "neutral" }) {
  const marker = tone === "warning" ? "bg-[var(--vms-warning)]" : tone === "info" ? "bg-[var(--vms-info)]" : tone === "success" ? "bg-[var(--vms-success)]" : "bg-[var(--vms-ink-muted)]";
  return (
    <div className="rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4">
      <div className="flex items-center gap-2 text-xs font-semibold text-[var(--vms-ink-muted)]"><span aria-hidden className={`h-2 w-2 rounded-full ${marker}`} />{label}</div>
      <p className="mt-3 text-2xl font-semibold tabular-nums text-[var(--vms-ink)]">{value}</p>
      <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">{detail}</p>
    </div>
  );
}

function RequestCard({ request, canUpdate, busy, onAction }: { request: GuestServiceRequest; canUpdate: boolean; busy: boolean; onAction: (body: Parameters<typeof hospitalityApi.serviceRequests.act>[1]) => void }) {
  const [details, setDetails] = useState("");
  const [amount, setAmount] = useState("");
  const tone = request.status === "accepted" || request.status === "fulfilled" ? "border-[color-mix(in_srgb,var(--vms-success)_25%,transparent)] bg-[var(--vms-success-subtle)] text-[var(--vms-success)]" : request.status === "requested" ? "border-[color-mix(in_srgb,var(--vms-warning)_30%,transparent)] bg-[var(--vms-warning-subtle)] text-[var(--vms-warning)]" : request.status === "declined" || request.status === "cancelled" ? "border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] text-[var(--vms-ink-muted)]" : "border-[color-mix(in_srgb,var(--vms-info)_25%,transparent)] bg-[var(--vms-surface-subtle)] text-[var(--vms-info)]";

  return (
    <article className="min-w-0 rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--vms-ink-muted)]">
            <Link href={`/admin/hospitality/guests/${request.party_id}`} className="font-semibold text-[var(--vms-action)] hover:underline">{request.guest_name || "Guest profile"}<ArrowUpRight aria-hidden className="ml-1 inline h-3 w-3" /></Link>
            <span aria-hidden>·</span><span>{request.place_name || "Hospitality room"}</span>
            <span aria-hidden>·</span><span>{formatDateTime(request.created_at)}</span>
          </div>
          <h3 className="mt-2 break-words text-sm font-semibold leading-6 text-[var(--vms-ink)]">{request.request_text}</h3>
          <Link href={`/admin/hospitality/billing/${request.hospitality_stay_id}`} className="mt-2 inline-flex min-h-8 items-center gap-1 text-xs font-semibold text-[var(--vms-action)] hover:underline">Open stay folio<ArrowUpRight aria-hidden className="h-3.5 w-3.5" /></Link>
        </div>
        <span className={`inline-flex min-h-7 shrink-0 items-center rounded-full border px-2.5 text-xs font-semibold ${tone}`}>{humanize(request.status)}</span>
      </div>

      {request.status === "requested" ? (canUpdate ? (
        <form className="mt-4 grid gap-2 border-t border-[var(--vms-line)] pt-4 sm:grid-cols-[minmax(0,1fr)_10rem_auto_auto]" onSubmit={(event) => { event.preventDefault(); onAction({ action: "quote", quote_description: details.trim(), quoted_amount: amount }); }}>
          <label className="sr-only" htmlFor={`quote-details-${request.id}`}>Quoted service details</label>
          <input id={`quote-details-${request.id}`} required maxLength={255} value={details} onChange={(event) => setDetails(event.target.value)} placeholder="Describe the service" className="min-h-10 min-w-0 rounded-lg border border-[var(--vms-line-strong)] px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]" />
          <label className="sr-only" htmlFor={`quote-amount-${request.id}`}>Quoted amount</label>
          <input id={`quote-amount-${request.id}`} required min="0" step="0.01" type="number" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="Amount" className="min-h-10 min-w-0 rounded-lg border border-[var(--vms-line-strong)] px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]" />
          <Button type="submit" size="sm" isLoading={busy}>Send quote</Button>
          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => onAction({ action: "decline" })}>Decline</Button>
        </form>
      ) : <p className="mt-4 border-t border-[var(--vms-line)] pt-3 text-xs text-[var(--vms-ink-muted)]">You can view requests, but a hospitality update grant is required to quote or decline.</p>) : null}

      {request.status === "quoted" ? <div className="mt-4 flex gap-2 border-t border-[var(--vms-line)] pt-4 text-sm"><Clock3 aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vms-info)]" /><p><span className="font-semibold">Quote sent:</span> {request.quote_description} · {formatMoneyWithCode(request.quoted_amount, request.currency || "NGN")}<span className="block text-xs text-[var(--vms-ink-muted)]">Waiting for guest approval.</span></p></div> : null}
      {request.status === "accepted" ? <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--vms-line)] pt-4"><p className="min-w-0 flex-1 text-sm"><span className="font-semibold">Guest accepted:</span> {request.quote_description} · {formatMoneyWithCode(request.quoted_amount, request.currency || "NGN")}<span className="block text-xs text-[var(--vms-ink-muted)]">Mark complete after delivering the service. The amount will be recorded on this stay.</span></p>{canUpdate ? <Button size="sm" disabled={busy} isLoading={busy} onClick={() => onAction({ action: "fulfill" })}><Check aria-hidden className="h-4 w-4" />Mark fulfilled</Button> : <span className="text-xs text-[var(--vms-ink-muted)]">Hospitality update grant required</span>}</div> : null}
      {request.status === "fulfilled" ? <p className="mt-3 flex items-center gap-2 border-t border-[var(--vms-line)] pt-3 text-xs text-[var(--vms-success)]"><Check aria-hidden className="h-4 w-4" />Fulfilled and ready on the stay folio.</p> : null}
      {request.status === "declined" || request.status === "cancelled" ? <p className="mt-3 flex items-center gap-2 border-t border-[var(--vms-line)] pt-3 text-xs text-[var(--vms-ink-muted)]"><CircleAlert aria-hidden className="h-4 w-4" />This request is closed.</p> : null}
    </article>
  );
}
