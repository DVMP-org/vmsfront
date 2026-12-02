"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ExternalLink, Image as ImageIcon, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Drawer } from "@/components/ui/Drawer";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Input } from "@/components/ui/Input";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { parseApiError } from "@/lib/error-utils";
import { useAppStore } from "@/store/app-store";
import { useWorkspaceContext } from "@/features/context/use-workspace-context";
import { AttachmentManager } from "@/features/files/components/AttachmentManager";
import { attachmentUrl } from "@/features/files/api";
import { useAttachments } from "@/features/files/queries";
import {
    useHospitalityPublicPage,
    useUpdateHospitalityPublicPage,
} from "../queries";
import type { HospitalityPublicPage } from "../api";

const SECTIONS: Array<{ key: string; label: string; hint: string }> = [
    { key: "description", label: "Description", hint: "A short introduction." },
    { key: "gallery", label: "Gallery", hint: "Public photos of the property." },
    { key: "rooms", label: "Rooms", hint: "Bookable room categories." },
    { key: "amenities", label: "Amenities", hint: "What each category includes." },
    { key: "contact", label: "Contact", hint: "Phone, email and address." },
];

type Draft = {
    description: string;
    contact_email: string;
    contact_phone: string;
    contact_address: string;
    primary_color: string;
    secondary_color: string;
    sections: string[];
    is_published: boolean;
};

const EMPTY: Draft = {
    description: "",
    contact_email: "",
    contact_phone: "",
    contact_address: "",
    primary_color: "#213928",
    secondary_color: "#64748b",
    sections: SECTIONS.map((section) => section.key),
    is_published: true,
};

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

function toDraft(page: HospitalityPublicPage): Draft {
    return {
        description: page.description ?? "",
        contact_email: page.contact_email ?? "",
        contact_phone: page.contact_phone ?? "",
        contact_address: page.contact_address ?? "",
        primary_color: page.primary_color,
        secondary_color: page.secondary_color,
        sections: page.sections,
        is_published: page.is_published,
    };
}

function draftsMatch(first: Draft, second: Draft): boolean {
    return first.description === second.description &&
        first.contact_email === second.contact_email &&
        first.contact_phone === second.contact_phone &&
        first.contact_address === second.contact_address &&
        first.primary_color === second.primary_color &&
        first.secondary_color === second.secondary_color &&
        first.is_published === second.is_published &&
        first.sections.length === second.sections.length &&
        first.sections.every((section, index) => section === second.sections[index]);
}

/**
 * The booking page, configured as a form.
 *
 * Deliberately structured: a hotel turns supported sections on or off, writes
 * its copy and chooses images. There is no drag-and-drop canvas and no HTML
 * field, so nothing saved here can become arbitrary markup on the booking page.
 */
export function BookingPageSettings({
    isOpen = true,
    onClose = () => {},
}: {
    isOpen?: boolean;
    onClose?: () => void;
} = {}) {
    const [footer, setFooter] = useState<ReactNode>(null);
    return (
        <Drawer
            isOpen={isOpen}
            onClose={onClose}
            title="Booking page"
            description="The images, copy, contact details and sections guests see when they book direct."
            className="max-w-6xl"
            footer={footer}
        >
            <BookingPageSettingsForm onFooterChange={setFooter} />
        </Drawer>
    );
}

function BookingPageSettingsForm({
    onFooterChange,
}: {
    onFooterChange: (footer: ReactNode) => void;
}) {
    const selectedSite = useAppStore((state) => state.selectedSite);
    const siteId = selectedSite?.id ?? "";
    const workspace = useWorkspaceContext();
    const siteSlug = workspace.data?.site_slug ?? null;
    const query = useHospitalityPublicPage(siteId);
    const update = useUpdateHospitalityPublicPage(siteId);
    const [draft, setDraft] = useState<Draft>(EMPTY);
    const [saved, setSaved] = useState<Draft | null>(null);
    const [loadedSiteId, setLoadedSiteId] = useState<string | null>(null);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const seenPage = useRef<HospitalityPublicPage | null>(null);
    const gallery = useAttachments("site", selectedSite?.id, "gallery");
    const cover = useAttachments("site", selectedSite?.id, "cover");
    const logo = useAttachments("site", selectedSite?.id, "logo");

    useEffect(() => {
        if (!query.data || query.data === seenPage.current) return;
        seenPage.current = query.data;
        if (loadedSiteId !== query.data.site_id || !saved || draftsMatch(draft, saved)) {
            const next = toDraft(query.data);
            setDraft(next);
            setSaved(next);
            setLoadedSiteId(query.data.site_id);
            setErrors({});
        }
    }, [query.data, loadedSiteId, saved, draft]);

    const dirty = saved !== null && !draftsMatch(draft, saved);

    useEffect(() => {
        if (!selectedSite?.id || loadedSiteId !== siteId || !query.data) {
            onFooterChange(null);
            return;
        }
        onFooterChange(
            <div className="flex flex-wrap items-center justify-between gap-3">
                {siteSlug ? (
                    <Link
                        href={`/book/${siteSlug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline"
                    >
                        <ExternalLink aria-hidden="true" className="size-4" />
                        Open booking page
                    </Link>
                ) : (
                    <span className="text-xs text-[var(--vms-ink-muted)]">
                        Booking link unavailable
                    </span>
                )}
                {dirty ? (
                    <Button
                        type="submit"
                        form="booking-page-settings-form"
                        isLoading={update.isPending}
                        disabled={!dirty || update.isPending}
                    >
                        <Save aria-hidden="true" className="size-4" />
                        Save booking page
                    </Button>
                ) : null}
            </div>,
        );
        return () => onFooterChange(null);
    }, [dirty, loadedSiteId, onFooterChange, query.data, selectedSite?.id, siteId, siteSlug, update.isPending]);

    function applySaved(page: HospitalityPublicPage) {
        const next = toDraft(page);
        seenPage.current = page;
        setDraft(next);
        setSaved(next);
        setLoadedSiteId(page.site_id);
        setErrors({});
    }

    function validate(): boolean {
        const next: Record<string, string> = {};
        const email = draft.contact_email.trim();
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            next.contact_email = "Enter a valid contact email address.";
        }
        if (!HEX_COLOR.test(draft.primary_color)) {
            next.primary_color = "Use a six-digit colour such as #213928.";
        }
        if (!HEX_COLOR.test(draft.secondary_color)) {
            next.secondary_color = "Use a six-digit colour such as #64748B.";
        }
        setErrors(next);
        return Object.keys(next).length === 0;
    }

    function save() {
        if (!dirty || !validate()) return;
        update.mutate(
            {
                description: draft.description.trim(),
                contact_email: draft.contact_email.trim(),
                contact_phone: draft.contact_phone.trim(),
                contact_address: draft.contact_address.trim(),
                primary_color: draft.primary_color,
                secondary_color: draft.secondary_color,
                sections: draft.sections,
                is_published: draft.is_published,
            },
            {
                onSuccess: (page) => {
                    applySaved(page);
                    toast.success("Booking page saved.");
                },
            },
        );
    }

    function resetOrganizationBranding() {
        if (dirty || update.isPending) return;
        update.mutate(
            { primary_color: "", secondary_color: "" },
            {
                onSuccess: (page) => {
                    applySaved(page);
                    toast.success("Using organization branding.");
                },
            },
        );
    }

    if (!selectedSite?.id) {
        return (
            <InlineAlert tone="warning" title="Select a Site">
                Booking page branding belongs to one hospitality Site.
            </InlineAlert>
        );
    }

    if (query.isPending) {
        return <p role="status">Loading booking page settings…</p>;
    }

    if (query.isError && !query.data) {
        return (
            <InlineAlert tone="danger" title="Booking page settings could not load">
                <p>{parseApiError(query.error).message}</p>
                <Button type="button" variant="outline" onClick={() => void query.refetch()}>
                    <RotateCcw aria-hidden="true" className="size-4" /> Retry
                </Button>
            </InlineAlert>
        );
    }

    if (!query.data || loadedSiteId !== siteId) {
        return <p role="status">Loading booking page settings…</p>;
    }

    const coverUrl = attachmentUrl(
        cover.data?.find((row) => row.is_primary)?.url ?? cover.data?.[0]?.url,
    );
    const logoUrl = attachmentUrl(
        logo.data?.find((row) => row.is_primary)?.url ??
        logo.data?.[0]?.url ??
        query.data?.logo_url,
    );
    const galleryUrls = (gallery.data ?? [])
        .slice(0, 4)
        .map((row) => attachmentUrl(row.thumbnail_url))
        .filter(Boolean) as string[];

    return (
        <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0 space-y-5">
            <form
                id="booking-page-settings-form"
                className="space-y-5"
                onSubmit={(event) => {
                    event.preventDefault();
                    save();
                }}
            >
                {query.isError ? (
                    <InlineAlert tone="warning" title="The latest settings could not load">
                        Your saved settings are still available. Retry the refresh before relying on this preview.
                        <Button type="button" variant="outline" onClick={() => void query.refetch()}>
                            <RotateCcw aria-hidden="true" className="size-4" /> Retry
                        </Button>
                    </InlineAlert>
                ) : null}
                <section className="rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5">
                    <h2 className="text-base font-semibold">Page details</h2>
                    <div className="mt-4 space-y-4">
                        <Field id="booking-page-description" label="Short description" description={`${draft.description.length}/2000 characters`}>
                            {(control) => <textarea
                                {...control}
                                className={`${fieldControlClassName} min-h-24`}
                                maxLength={2000}
                                value={draft.description}
                                onChange={(event) =>
                                    setDraft((current) => ({
                                        ...current,
                                        description: event.target.value,
                                    }))
                                }
                                placeholder="A quiet harbour hotel with twelve rooms and a rooftop bar."
                            />}
                        </Field>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Input
                                label="Contact email"
                                type="email"
                                inputMode="email"
                                autoComplete="email"
                                maxLength={255}
                                error={errors.contact_email}
                                value={draft.contact_email}
                                onChange={(event) => {
                                    setErrors((current) => ({ ...current, contact_email: "" }));
                                    setDraft((current) => ({
                                        ...current,
                                        contact_email: event.target.value,
                                    }));
                                }}
                            />
                            <Input
                                label="Contact phone"
                                type="tel"
                                inputMode="tel"
                                autoComplete="tel"
                                maxLength={50}
                                value={draft.contact_phone}
                                onChange={(event) =>
                                    setDraft((current) => ({
                                        ...current,
                                        contact_phone: event.target.value,
                                    }))
                                }
                            />
                        </div>
                        <Input
                            label="Contact address"
                            autoComplete="street-address"
                            maxLength={255}
                            value={draft.contact_address}
                            onChange={(event) =>
                                setDraft((current) => ({
                                    ...current,
                                    contact_address: event.target.value,
                                }))
                            }
                        />
                    </div>
                </section>

                <section className="rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                            <h2 className="text-base font-semibold">Brand colours</h2>
                            <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                                Empty colours inherit the organization&apos;s active branding
                                theme. Choose a colour to override it for this Site only.
                            </p>
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={resetOrganizationBranding}
                            disabled={dirty || update.isPending}
                            title={dirty ? "Save or discard changes before changing branding" : undefined}
                        >
                            Use organization branding
                        </Button>
                    </div>
                    {dirty ? <p className="mt-2 text-xs text-[var(--vms-ink-muted)]">Save or discard changes before using organization branding.</p> : null}
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                        <ColorField
                            label="Primary"
                            value={draft.primary_color}
                            error={errors.primary_color}
                            onChange={(primary_color) => {
                                setErrors((current) => ({ ...current, primary_color: "" }));
                                setDraft((current) => ({ ...current, primary_color }));
                            }}
                        />
                        <ColorField
                            label="Secondary"
                            value={draft.secondary_color}
                            error={errors.secondary_color}
                            onChange={(secondary_color) => {
                                setErrors((current) => ({ ...current, secondary_color: "" }));
                                setDraft((current) => ({ ...current, secondary_color }));
                            }}
                        />
                    </div>
                </section>

                <section className="rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5">
                    <h2 className="text-base font-semibold">Sections</h2>
                    <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                        Only these sections appear on the booking page.
                    </p>
                    <div className="mt-3 space-y-2">
                        {SECTIONS.map((section) => (
                            <Checkbox
                                key={section.key}
                                checked={draft.sections.includes(section.key)}
                                onChange={(event) =>
                                    setDraft((current) => ({
                                        ...current,
                                        sections: event.target.checked
                                            ? [...current.sections, section.key]
                                            : current.sections.filter((key) => key !== section.key),
                                    }))
                                }
                                label={
                                    <span>
                                        <strong className="block text-sm">{section.label}</strong>
                                        <span className="text-xs text-[var(--vms-ink-muted)]">
                                            {section.hint}
                                        </span>
                                    </span>
                                }
                            />
                        ))}
                    </div>
                    <div className="mt-4 border-t border-[var(--vms-line)] pt-4">
                        <Checkbox
                            checked={draft.is_published}
                            onChange={(event) =>
                                setDraft((current) => ({
                                    ...current,
                                    is_published: event.target.checked,
                                }))
                            }
                            label="Published"
                        />
                    </div>
                </section>

                {update.isError ? (
                    <InlineAlert tone="danger" title="That did not save">
                        {parseApiError(update.error).message}
                    </InlineAlert>
                ) : null}
            </form>

                <section className="space-y-5 rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5">
                    <div>
                        <h2 className="text-base font-semibold">Images</h2>
                        <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                            Only images uploaded here are marked public. Private documents and
                            staff files never appear on the booking page.
                        </p>
                    </div>
                    <AttachmentManager
                        entityType="site"
                        entityId={selectedSite.id}
                        category="logo"
                        variant="single"
                        isPublic
                        allowCrop
                        allowSiteMediaPicker
                        aspect="wide"
                        title="Logo"
                        description="Shown in the page header."
                    />
                    <AttachmentManager
                        entityType="site"
                        entityId={selectedSite.id}
                        category="cover"
                        variant="single"
                        isPublic
                        allowCrop
                        allowSiteMediaPicker
                        aspect="wide"
                        title="Cover image"
                        description="The banner behind the property name."
                    />
                    <AttachmentManager
                        entityType="site"
                        entityId={selectedSite.id}
                        category="gallery"
                        variant="gallery"
                        isPublic
                        allowSiteMediaPicker
                        title="Property gallery"
                        description="Photos shown in the gallery section."
                    />
                </section>

            </div>

            <aside className="min-w-0 space-y-4 lg:sticky lg:top-5 lg:self-start">
                <h2 className="text-sm font-semibold">Page preview</h2>
                <div className="overflow-hidden rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] shadow-sm">
                    <div
                        className="relative flex h-36 items-end p-4 text-white"
                        style={{
                            backgroundColor: HEX_COLOR.test(draft.primary_color)
                                ? draft.primary_color
                                : saved?.primary_color,
                            backgroundImage: coverUrl ? `url(${coverUrl})` : undefined,
                            backgroundSize: "cover",
                            backgroundPosition: "center",
                        }}
                    >
                        <div className="absolute inset-0 bg-black/25" aria-hidden="true" />
                        <div className="relative flex items-center gap-3">
                            {logoUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element -- signed API content
                                <img
                                    src={logoUrl}
                                    alt=""
                                    className="size-10 rounded-lg bg-white/90 object-contain p-1"
                                />
                            ) : null}
                            <p className="text-lg font-semibold">{selectedSite.name}</p>
                        </div>
                    </div>
                    <div className="space-y-3 p-4">
                        {draft.sections.includes("description") ? (
                            <p className="text-sm text-[var(--vms-ink-muted)]">
                                {draft.description || "Your description appears here."}
                            </p>
                        ) : null}
                        {draft.sections.includes("gallery") ? (
                            galleryUrls.length ? (
                                <div className="grid grid-cols-2 gap-2">
                                    {galleryUrls.map((url) => (
                                        // eslint-disable-next-line @next/next/no-img-element -- signed API content
                                        <img
                                            key={url}
                                            src={url}
                                            alt=""
                                            className="aspect-square w-full rounded-lg object-cover"
                                        />
                                    ))}
                                </div>
                            ) : (
                                <p className="flex items-center gap-2 rounded-lg border border-dashed border-[var(--vms-line)] px-3 py-4 text-xs text-[var(--vms-ink-muted)]">
                                    <ImageIcon aria-hidden="true" className="size-4" />
                                    Add gallery images to see them here.
                                </p>
                            )
                        ) : null}
                        {draft.sections.includes("contact") ? (
                            <p className="text-xs text-[var(--vms-ink-muted)]">
                                {[draft.contact_phone, draft.contact_email]
                                    .filter(Boolean)
                                    .join(" · ") || "Contact details appear here."}
                            </p>
                        ) : null}
                        <span
                            className="inline-block rounded-full px-3 py-1 text-xs font-semibold text-white"
                            style={{
                                backgroundColor: HEX_COLOR.test(draft.secondary_color)
                                    ? draft.secondary_color
                                    : saved?.secondary_color,
                            }}
                        >
                            Book a stay
                        </span>
                    </div>
                </div>
            </aside>
        </div>
    );
}

function ColorField({
    label,
    value,
    error,
    onChange,
}: {
    label: string;
    value: string;
    error?: string;
    onChange: (value: string) => void;
}) {
    const id = `booking-page-${label.toLowerCase()}-color`;
    const swatchValue = HEX_COLOR.test(value)
        ? value
        : label === "Primary" ? EMPTY.primary_color : EMPTY.secondary_color;
    return (
        <div className="space-y-1.5">
            <label htmlFor={id} className="block text-[13px] font-semibold leading-[18px] text-[var(--vms-ink)]">{label} colour</label>
            <span className="flex items-center gap-2">
                <input
                    type="color"
                    value={swatchValue}
                    onChange={(event) => onChange(event.target.value)}
                    className="size-11 cursor-pointer rounded-lg border border-[var(--vms-line)] bg-transparent p-1"
                    aria-label={`Choose ${label.toLowerCase()} colour`}
                />
                <input
                    id={id}
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    className={`${fieldControlClassName} font-mono uppercase`}
                    maxLength={7}
                    aria-invalid={Boolean(error) || undefined}
                    aria-describedby={error ? `${id}-error` : undefined}
                />
            </span>
            {error ? <p id={`${id}-error`} role="alert" className="text-xs font-medium text-[var(--vms-danger)]">{error}</p> : null}
        </div>
    );
}
