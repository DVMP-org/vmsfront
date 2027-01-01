"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, KeyRound, Mail, Plus, ShieldCheck } from "lucide-react";

import { PlacePicker } from "@/components/sites/PlacePicker";
import { Badge } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Modal } from "@/components/ui/Modal";
import { useSiteAccess } from "@/features/context/use-site-access";
import { parseApiError } from "@/lib/error-utils";
import { humanize } from "@/lib/strings";
import { useAppStore } from "@/store/app-store";
import { AccessCredentialDialog } from "@/features/access-credentials/AccessCredentialDialog";
import { type AddPlacePersonInput, peopleApi, type PlacePerson } from "./api";
import "./people-directory.css";

const OCCUPANCY_ROLES = {
  residential: ["resident", "owner", "tenant"],
  commercial: ["employee", "member", "tenant"],
  hospitality: ["guest"],
  mixed_use: ["resident", "owner", "tenant", "employee", "member", "guest"],
} as const;

export default function PeopleWorkspace() {
  const organization = useAppStore((state) => state.organization);
  const selectedSite = useAppStore((state) => state.selectedSite);
  const queryClient = useQueryClient();
  const access = useSiteAccess();
  const profile = access.workspace;
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [credentialPerson, setCredentialPerson] = useState<PlacePerson | null>(
    null,
  );
  const [notice, setNotice] = useState("");
  const contextKey = access.contextKey;
  const siteId = selectedSite?.id || null;
  const people = useQuery({
    queryKey: ["site-people", contextKey, siteId],
    queryFn: () => peopleApi.get(siteId!),
    enabled: !!siteId,
    retry: false,
  });
  const canManage =
    access.allowed("parties.create") &&
    access.allowed("place_relationships.create");
  const roles =
    OCCUPANCY_ROLES[
      (people.data?.effective_use_case ||
        "mixed_use") as keyof typeof OCCUPANCY_ROLES
    ];
  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (people.data?.people ?? []).filter((person) => {
      const matchesSearch = [
        person.party.display_name,
        person.party.email || "",
        person.place.name,
      ]
        .join(" ")
        .toLowerCase()
        .includes(term);
      return matchesSearch && (!role || person.role === role);
    });
  }, [people.data?.people, role, search]);
  const columns: Column<PlacePerson>[] = [
    {
      key: "person",
      header: "Person",
      sortable: true,
      minWidth: 230,
      accessor: (person) => (
        <span className="flex items-center gap-3">
          <Avatar
            name={person.party.display_name}
            src={person.party.avatar_url}
            size="sm"
          />
          <span>
            <strong className="block">{person.party.display_name}</strong>
            <span className="block text-xs text-[var(--vms-ink-muted)]">
              {person.party.email || "No email"}
            </span>
          </span>
        </span>
      ),
    },
    {
      key: "role",
      header: "Party role",
      sortable: true,
      minWidth: 130,
      accessor: (person) => (
        <Badge variant="default">{humanize(person.role)}</Badge>
      ),
    },
    {
      key: "place",
      header: "Place",
      minWidth: 180,
      accessor: (person) => (
        <span>
          <strong className="block text-sm">{person.place.name}</strong>
          <span className="block text-xs text-[var(--vms-ink-muted)]">
            {humanize(person.place.kind)}
          </span>
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      minWidth: 110,
      accessor: (person) => (
        <Badge variant={person.party.is_active ? "success" : "neutral"}>
          {person.party.is_active ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      mobileHide: true,
      minWidth: 205,
      accessor: (person) => (
        <span className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setCredentialPerson(person)}
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            Credential
          </Button>
          {canManage ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                void peopleApi
                  .remove(siteId!, "occupancy", person.assignment_id)
                  .then(async () => {
                    setNotice("Party relationship ended.");
                    await queryClient.invalidateQueries({
                      queryKey: ["site-people", contextKey, siteId],
                    });
                  });
              }}
            >
              Remove
            </Button>
          ) : null}
        </span>
      ),
    },
  ];
  return (
    <main className="mx-auto w-full max-w-[1360px] space-y-5 pb-10 text-[var(--vms-ink)]">
      <PageHeader
        eyebrow={`${organization?.name || "Organization"} / ${selectedSite?.name || "Select a Site"}`}
        title="People"
        description="Every person here is a Party attached to a non-Site Place in the selected Site. Site managers are administered separately and may also hold a Place relationship."
        primaryAction={
          canManage ? (
            <Button onClick={() => setAddOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add party
            </Button>
          ) : undefined
        }
      />

      {notice ? (
        <InlineAlert tone="success" title="People updated">
          <CheckCircle2 className="mr-1 inline h-4 w-4" aria-hidden="true" />
          {notice}
        </InlineAlert>
      ) : null}
      {!siteId ? (
        <InlineAlert tone="warning" title="Select a Site workspace">
          People are listed in the context of one Site.
        </InlineAlert>
      ) : people.isError && !people.data ? (
        <InlineAlert
          tone="danger"
          title="People could not be loaded"
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={() => people.refetch()}
            >
              Retry
            </Button>
          }
        >
          {parseApiError(people.error).message}
        </InlineAlert>
      ) : (
        <section className="space-y-3">
          <DataTable
            data={rows}
            columns={columns}
            tableLabel="Site Parties"
            searchable
            initialSearch={search}
            onSearchChange={setSearch}
            isLoading={people.isPending}
            isFetching={people.isFetching}
            errorMessage={
              people.isError ? parseApiError(people.error).message : null
            }
            isStale={people.isError && Boolean(people.data)}
            onRetry={() => void people.refetch()}
            emptyMessage={
              canManage
                ? "No people are attached to Places in this Site yet. Use Add party to create the first relationship."
                : "No people are attached to Places in this Site yet. Ask a Site manager to add a party."
            }
            mobileSummary={(person) => (
              <span className="flex items-center gap-3">
                <Avatar
                  name={person.party.display_name}
                  src={person.party.avatar_url}
                  size="sm"
                />
                <span>
                  <strong className="block">{person.party.display_name}</strong>
                  <span className="text-xs text-[var(--vms-ink-muted)]">
                    {humanize(person.role)} at {person.place.name}
                  </span>
                </span>
              </span>
            )}
          />
        </section>
      )}
      <AddPartyModal
        open={addOpen}
        siteId={siteId}
        roles={roles}
        onClose={() => setAddOpen(false)}
        onSaved={async (message) => {
          setAddOpen(false);
          setNotice(message);
          await queryClient.invalidateQueries({
            queryKey: ["site-people", contextKey, siteId],
          });
        }}
      />
      <AccessCredentialDialog
        person={credentialPerson}
        siteId={siteId}
        onClose={() => setCredentialPerson(null)}
      />
    </main>
  );
}

function AddPartyModal({
  open,
  siteId,
  roles,
  onClose,
  onSaved,
}: {
  open: boolean;
  siteId: string | null;
  roles: readonly string[];
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}) {
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");
  const [place, setPlace] = useState<{ id: string; name: string } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const mutation = useMutation({
    mutationFn: () => {
      const body: AddPlacePersonInput = {
        display_name: displayName.trim(),
        email: email.trim(),
        place_id: place!.id,
        ...(role ? { role } : {}),
      };
      return peopleApi.add(siteId!, body);
    },
    onSuccess: () =>
      onSaved("Party attached to the selected Place and onboarding prepared."),
  });
  const parsedError = mutation.isError ? parseApiError(mutation.error) : null;
  const serverFieldErrors = parsedError?.fieldErrors ?? {};
  const knownFields = ["display_name", "email", "place_id", "role"];
  const hasUnmappedError = Object.keys(serverFieldErrors).some(
    (field) => !knownFields.includes(field),
  );
  const formError =
    parsedError &&
    (Object.keys(serverFieldErrors).length === 0 || hasUnmappedError)
      ? parsedError.message
      : null;
  const fieldError = (field: string) =>
    errors[field] || serverFieldErrors[field];
  function clearFieldError(...fields: string[]) {
    setErrors((current) => {
      if (!fields.some((field) => current[field])) return current;
      const next = { ...current };
      fields.forEach((field) => delete next[field]);
      return next;
    });
    if (mutation.isError) mutation.reset();
  }
  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title="Add a Party to a Place"
      description="This creates a person membership at one non-Site Place."
      size="lg"
    >
      <form
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          const nextErrors: Record<string, string> = {};
          if (!displayName.trim()) {
            nextErrors.display_name = "Enter the party's full name.";
          }
          if (!email.trim()) {
            nextErrors.email = "Enter an email address.";
          } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
            nextErrors.email = "Enter a valid email address.";
          }
          if (!place) nextErrors.place_id = "Choose a Place in this Site.";
          setErrors(nextErrors);
          if (Object.keys(nextErrors).length) return;
          if (mutation.isError) mutation.reset();
          mutation.mutate();
        }}
        className="space-y-4"
      >
        <Field
          id="person-name"
          label="Full name"
          required
          error={fieldError("display_name")}
        >
          {(control) => (
            <input
              {...control}
              className={fieldControlClassName}
              value={displayName}
              onChange={(event) => {
                setDisplayName(event.target.value);
                clearFieldError("display_name");
              }}
              autoComplete="name"
              required
            />
          )}
        </Field>
        <Field
          id="person-email"
          label="Email address"
          required
          error={fieldError("email")}
        >
          {(control) => (
            <input
              {...control}
              className={fieldControlClassName}
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                clearFieldError("email");
              }}
              required
            />
          )}
        </Field>
        <Field
          id="person-place"
          label="Place"
          required
          error={fieldError("place_id")}
        >
          {() => (
            <PlacePicker
              siteId={siteId!}
              label="Choose a Place in this Site"
              value={place}
              onChange={(value) => {
                setPlace(value);
                clearFieldError("place_id");
              }}
            />
          )}
        </Field>
        <Field
          id="person-role"
          label="Party role"
          error={fieldError("role")}
        >
          {(control) => (
            <select
              {...control}
              className={fieldControlClassName}
              value={role}
              onChange={(event) => {
                setRole(event.target.value);
                clearFieldError("role");
              }}
            >
              <option value="">Use the Place default</option>
              {roles.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          )}
        </Field>
        {formError ? (
          <InlineAlert
            tone="danger"
            title="Party could not be added"
            onDismiss={() => mutation.reset()}
          >
            {formError}
          </InlineAlert>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={mutation.isPending}
          >
            <Mail className="h-4 w-4" aria-hidden="true" />
            {mutation.isPending ? "Adding…" : "Add and invite"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
