"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { HospitalityAdminPage } from "@/features/hospitality/HospitalityAdminPage";
import { hospitalityApi } from "@/features/hospitality/api";
import { useHospitalityAccess } from "@/features/hospitality/use-hospitality-access";
import type { GuestServiceRequest } from "@/features/hospitality/contracts";

export default function HospitalityServiceRequestsPage() {
  const access = useHospitalityAccess();
  const client = useQueryClient();
  const [filter, setFilter] = useState("all");
  const requests = useQuery({ queryKey: ["hospitality-service-requests", access.contextKey, filter], queryFn: () => hospitalityApi.serviceRequests.list(filter), enabled: !!access.organization?.id && access.allowed("list") });
  const update = useMutation({ mutationFn: ({ id, body }: { id: string; body: Parameters<typeof hospitalityApi.serviceRequests.act>[1] }) => hospitalityApi.serviceRequests.act(id, body), onSuccess: async () => { await client.invalidateQueries({ queryKey: ["hospitality-service-requests", access.contextKey] }); } });
  return <HospitalityAdminPage access={access} title="Guest service requests" description="Quote guest requests, wait for their approval, then record fulfilment on the stay folio.">
    <div className="mb-4 flex flex-wrap gap-2">{["all", "requested", "quoted", "accepted", "fulfilled", "declined"].map((status) => <button key={status} type="button" onClick={() => setFilter(status)} aria-pressed={filter === status} className={`min-h-10 rounded-full border px-3 text-xs font-semibold capitalize ${filter === status ? "border-[var(--vms-action)] bg-[var(--vms-action-subtle)]" : "border-[var(--vms-line)]"}`}>{status}</button>)}</div>
    {requests.isPending ? <p className="p-6 text-sm">Loading guest requests…</p> : requests.isError ? <p role="alert" className="p-6 text-sm text-[var(--vms-danger)]">Guest requests could not be loaded.</p> : !requests.data?.length ? <div className="rounded-xl border border-[var(--vms-line)] p-8 text-center text-sm text-[var(--vms-ink-muted)]">No requests in this view.</div> : <div className="grid gap-3">{requests.data.map((request) => <RequestCard key={request.id} request={request} busy={update.isPending} onAction={(body) => update.mutate({ id: request.id, body })} />)}</div>}
  </HospitalityAdminPage>;
}

function RequestCard({ request, busy, onAction }: { request: GuestServiceRequest; busy: boolean; onAction: (body: Parameters<typeof hospitalityApi.serviceRequests.act>[1]) => void }) {
  const [details, setDetails] = useState("");
  const [amount, setAmount] = useState("");
  return <article className="rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4">
    <div className="flex flex-wrap justify-between gap-3"><div><p className="text-xs text-[var(--vms-ink-muted)]">{request.guest_name || "Guest"} · {request.place_name || "Place"}</p><h2 className="mt-1 font-semibold">{request.request_text}</h2></div><span className="h-fit rounded-full bg-[var(--vms-surface-subtle)] px-3 py-1 text-xs capitalize">{request.status}</span></div>
    {request.status === "requested" ? <form className="mt-4 grid gap-2 sm:grid-cols-[1fr_10rem_auto]" onSubmit={(event) => { event.preventDefault(); onAction({ action: "quote", quote_description: details, quoted_amount: amount }); }}><label className="sr-only" htmlFor={`quote-details-${request.id}`}>Quoted service details</label><input id={`quote-details-${request.id}`} required maxLength={255} value={details} onChange={(event) => setDetails(event.target.value)} placeholder="Service details" className="min-h-10 rounded-lg border border-[var(--vms-line-strong)] px-3 text-sm"/><label className="sr-only" htmlFor={`quote-amount-${request.id}`}>Quoted amount</label><input id={`quote-amount-${request.id}`} required min="0" step="0.01" type="number" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="Amount" className="min-h-10 rounded-lg border border-[var(--vms-line-strong)] px-3 text-sm"/><Button type="submit" size="sm" disabled={busy}>Send quote</Button><Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => onAction({ action: "decline" })}>Decline</Button></form> : null}
    {request.status === "quoted" ? <p className="mt-3 text-sm">Quote sent: {request.quote_description} · {request.currency} {request.quoted_amount}. Waiting for guest approval.</p> : null}
    {request.status === "accepted" ? <div className="mt-3 flex items-center justify-between gap-3 text-sm"><span>Guest accepted: {request.quote_description} · {request.currency} {request.quoted_amount}</span><Button size="sm" disabled={busy} onClick={() => onAction({ action: "fulfill" })}>Mark fulfilled</Button></div> : null}
  </article>;
}
