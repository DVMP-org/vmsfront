"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { HospitalityAdminPage } from "@/features/hospitality/HospitalityAdminPage";
import { hospitalityApi } from "@/features/hospitality/api";
import { useHospitalityAccess } from "@/features/hospitality/use-hospitality-access";
import type { ServiceRequest } from "@/features/hospitality/contracts";

const FILTERS = ["all", "requested", "assigned", "acknowledged", "quoted", "accepted", "fulfilled", "declined"];

export default function HospitalityServiceRequestsPage() {
  const access = useHospitalityAccess();
  const client = useQueryClient();
  const [filter, setFilter] = useState("all");
  const requests = useQuery({
    queryKey: ["service-requests", access.contextKey, filter],
    queryFn: () => hospitalityApi.serviceRequests.list(filter),
    enabled: !!access.organization?.id && access.allowed("service_requests.list") && access.profile.data?.modules.includes("service_requests"),
  });
  const assign = useMutation({
    mutationFn: ({ id, staffId }: { id: string; staffId: string }) => hospitalityApi.serviceRequests.assign(id, staffId),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: ["service-requests", access.contextKey] }); },
  });
  const act = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Parameters<typeof hospitalityApi.serviceRequests.act>[1] }) => hospitalityApi.serviceRequests.act(id, body),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: ["service-requests", access.contextKey] }); },
  });
  const administrators = access.profile.data?.management?.administrators ?? [];
  const actorId = access.profile.data?.management?.site_admin_id ?? null;

  return <HospitalityAdminPage access={access} permission="service_requests.list" title="Guest service requests" description="Assign each request to a staff member. They acknowledge it, open the stay folio, and quote or fulfil the service.">
    {!access.profile.data?.modules.includes("service_requests") ? <p className="rounded-xl border border-[var(--vms-line)] p-5 text-sm">Enable the Service requests module for this Site to use this queue.</p> : null}
    <div className="mb-4 flex flex-wrap gap-2">{FILTERS.map((status) => <button key={status} type="button" onClick={() => setFilter(status)} aria-pressed={filter === status} className={`min-h-10 rounded-full border px-3 text-xs font-semibold capitalize ${filter === status ? "border-[var(--vms-action)] bg-[var(--vms-action-subtle)]" : "border-[var(--vms-line)]"}`}>{status}</button>)}</div>
    {requests.isPending ? <p className="p-6 text-sm">Loading guest requests…</p> : requests.isError ? <p role="alert" className="p-6 text-sm text-[var(--vms-danger)]">Guest requests could not be loaded.</p> : !requests.data?.length ? <div className="rounded-xl border border-[var(--vms-line)] p-8 text-center text-sm text-[var(--vms-ink-muted)]">No requests in this view.</div> : <div className="grid gap-3">{requests.data.map((request) => <RequestCard key={request.id} request={request} actorId={actorId} administrators={administrators} canAssign={access.allowed("service_requests.assign")} busy={assign.isPending || act.isPending} onAssign={(staffId) => assign.mutate({ id: request.id, staffId })} onAction={(body) => act.mutate({ id: request.id, body })} />)}</div>}
  </HospitalityAdminPage>;
}

function RequestCard({ request, actorId, administrators, canAssign, busy, onAssign, onAction }: {
  request: ServiceRequest;
  actorId: string | null;
  administrators: { site_admin_id: string; display_name: string }[];
  canAssign: boolean;
  busy: boolean;
  onAssign: (staffId: string) => void;
  onAction: (body: Parameters<typeof hospitalityApi.serviceRequests.act>[1]) => void;
}) {
  const [details, setDetails] = useState("");
  const [amount, setAmount] = useState("");
  const [showFolio, setShowFolio] = useState(false);
  const assignedToMe = !!actorId && request.assigned_to_site_admin_id === actorId;
  const folio = useQuery({ queryKey: ["service-request-folio", request.id], queryFn: () => hospitalityApi.serviceRequests.folio(request.id), enabled: showFolio && assignedToMe });
  const assigneeName = administrators.find((person) => person.site_admin_id === request.assigned_to_site_admin_id)?.display_name;

  return <article className="rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4">
    <div className="flex flex-wrap justify-between gap-3"><div><p className="text-xs text-[var(--vms-ink-muted)]">{request.requester_name || "Guest"} · {request.place_name || "Room"}</p><h2 className="mt-1 font-semibold">{request.description}</h2></div><span className="h-fit rounded-full bg-[var(--vms-surface-subtle)] px-3 py-1 text-xs capitalize">{request.status}</span></div>

    {canAssign && ["requested", "assigned"].includes(request.status) ? <label className="mt-4 flex max-w-lg flex-wrap items-center gap-2 text-sm">Assign staff<select aria-label={`Assign staff to ${request.title}`} value={request.assigned_to_site_admin_id ?? ""} disabled={busy} onChange={(event) => { if (event.target.value) onAssign(event.target.value); }} className="min-h-10 min-w-56 rounded-lg border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] px-3"> <option value="" disabled>Select a staff member</option>{administrators.map((person) => <option key={person.site_admin_id} value={person.site_admin_id}>{person.display_name}</option>)}</select></label> : request.assigned_to_site_admin_id ? <p className="mt-3 text-xs text-[var(--vms-ink-muted)]">Assigned to {assigneeName || "site staff"}</p> : null}

    {request.status === "assigned" && assignedToMe ? <div className="mt-4"><Button size="sm" disabled={busy} onClick={() => onAction({ action: "acknowledge" })}>Acknowledge request</Button></div> : null}
    {request.status === "acknowledged" && assignedToMe ? <form className="mt-4 grid gap-2 sm:grid-cols-[1fr_10rem_auto]" onSubmit={(event) => { event.preventDefault(); onAction({ action: "quote", quote_description: details, quoted_amount: amount }); }}><label className="sr-only" htmlFor={`quote-details-${request.id}`}>Quoted service details</label><input id={`quote-details-${request.id}`} required maxLength={255} value={details} onChange={(event) => setDetails(event.target.value)} placeholder="Service details" className="min-h-10 rounded-lg border border-[var(--vms-line-strong)] px-3 text-sm"/><label className="sr-only" htmlFor={`quote-amount-${request.id}`}>Quoted amount</label><input id={`quote-amount-${request.id}`} required min="0" step="0.01" type="number" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="Amount" className="min-h-10 rounded-lg border border-[var(--vms-line-strong)] px-3 text-sm"/><Button type="submit" size="sm" disabled={busy}>Send quote</Button></form> : null}
    {request.status === "quoted" ? <p className="mt-3 text-sm">Quote sent: {request.quote_description} · {request.currency} {request.quoted_amount}. Waiting for guest approval.</p> : null}
    {request.status === "accepted" ? <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm"><span>Guest accepted: {request.quote_description} · {request.currency} {request.quoted_amount}</span>{assignedToMe ? <Button size="sm" disabled={busy} onClick={() => onAction({ action: "fulfill" })}>Mark fulfilled</Button> : null}</div> : null}
    {assignedToMe ? <div className="mt-3"><Button size="sm" variant="outline" onClick={() => setShowFolio((value) => !value)}>{showFolio ? "Close stay folio" : "Open stay folio"}</Button>{showFolio ? <div className="mt-3 rounded-lg bg-[var(--vms-surface-subtle)] p-3">{folio.isPending ? <p className="text-sm">Opening stay folio…</p> : folio.isError ? <p role="alert" className="text-sm text-[var(--vms-danger)]">Could not open the stay folio.</p> : folio.data ? <><p className="text-sm font-semibold">{folio.data.currency} {folio.data.balance} due · folio {folio.data.status}</p><ul className="mt-2 divide-y divide-[var(--vms-line)]">{folio.data.lines.map((line) => <li key={line.id} className="py-1.5 text-xs">{line.description} · {line.currency} {line.amount}</li>)}</ul></> : null}</div> : null}</div> : null}
  </article>;
}
