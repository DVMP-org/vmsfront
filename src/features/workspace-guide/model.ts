import { contextualAdminLinks, type AdminRoute } from "@/config/admin-routes";
import {
  workspacePermissions,
  type ContextCatalog,
  type UseCase,
  type WorkspaceContext,
} from "@/features/context/api";
import type { SiteModuleList } from "@/features/modules/api";
import {
  capabilitiesFor,
  moduleLabel,
} from "@/features/organization-onboarding/lib";
import type { OrganizationActivation } from "@/features/organization-workspace/api";
import { activationStep } from "@/features/organization-workspace/lib";
import { hasPermissionGrant } from "@/lib/permissions";

import type { SiteActivation } from "./api";
import { domainPlaybook } from "./domainPlaybooks";
import { pageGuideForPath } from "./pageGuides";

export type WorkspaceGuideKind = "organization" | "site";

export interface GuideCapability {
  key: string;
  label: string;
  description: string | null;
  /** Destination the user may open; null when no permitted page exists for it. */
  href: string | null;
  /** Heading the capability is shown under, in domain navigation order. */
  group: string;
}

export interface GuideStep {
  key: string;
  label: string;
  description: string;
  complete: boolean;
  count: number;
  firstAt: string | null;
  action: { label: string; href: string } | null;
}

export interface GuideOperation {
  key: string;
  label: string;
  description: string;
  href: string;
}

export interface WorkspaceGuide {
  workspace: { kind: WorkspaceGuideKind; id: string; label: string };
  domain: UseCase | null;
  capabilities: GuideCapability[];
  /** Modules the domain supports that the Site has switched off. */
  availableCapabilities: GuideCapability[];
  steps: GuideStep[];
  completed: number;
  total: number;
  nextStep: string | null;
  /** Short domain playbook explanation shown at the top of the setup step. */
  playbookSummary?: string | null;
  /** Module-gated daily operations that follow the first-value checklist. */
  operations?: GuideOperation[];
}

interface SiteActivationCopy {
  label: string;
  description: string;
  /** Module whose navigation entry is the step's destination. */
  module?: string;
}

/**
 * Sentences for the server's Site milestone keys. This is the only place a
 * Site step is described, so the guided UI and its tests cannot drift from
 * the contract.
 */
export const SITE_ACTIVATION_STEPS: Record<string, SiteActivationCopy> = {
  place: {
    label: "Add your first Place",
    description:
      "Places are the buildings, units and rooms operations run against inside a Site.",
    module: "properties",
  },
  person: {
    label: "Connect your first person",
    description:
      "Add a resident, tenant, owner, guest or staff member and link them to a Place.",
    module: "people",
  },
  access: {
    label: "Set up visitor access",
    description:
      "Send a visitor invitation or open a gate so the access path works end to end.",
    module: "access_control",
  },
  billing: {
    label: "Raise your first charge",
    description:
      "Create a charge and assign it to a Place so balances start from real amounts.",
    module: "billing",
  },
  maintenance: {
    label: "Log your first maintenance request",
    description:
      "Track a request from report to completion so the work is visible to the people who reported it.",
    module: "maintenance",
  },
};

function siteActivationCopy(key: string): SiteActivationCopy {
  const known = SITE_ACTIVATION_STEPS[key];
  if (known) return known;
  return { label: key.replace(/[_-]+/g, " "), description: "" };
}

/**
 * Links the signed-in manager may actually open. Mirrors the Site sidebar:
 * module gate via `contextualAdminLinks`, then Site permission and
 * `managementOnly` checks.
 */
function permittedAdminLinks(
  context: WorkspaceContext,
  modules: readonly string[],
): AdminRoute[] {
  const isAdministrator = !!context.management?.is_administrator;
  const permissions = workspacePermissions(context);
  return contextualAdminLinks(
    modules,
    context.module_groups,
    context.effective_use_case ?? undefined,
  ).filter((link) => {
    if (link.managementOnly && !isAdministrator) return false;
    if (!link.permission) return true;
    return hasPermissionGrant(permissions, link.permission);
  });
}

function groupLabelFor(context: WorkspaceContext, module: string): string {
  return (
    context.module_groups.find((group) => group.modules.includes(module))
      ?.label ?? "More"
  );
}

export function buildSiteGuide({
  context,
  activation,
  siteModules,
}: {
  context: WorkspaceContext;
  activation: SiteActivation;
  siteModules?: SiteModuleList | null;
}): WorkspaceGuide {
  const enabledKeys = context.module_details
    ? context.module_details.map((detail) => detail.key)
    : context.modules;
  const links = permittedAdminLinks(context, context.modules);
  const permissions = workspacePermissions(context);
  const isAdministrator = !!context.management?.is_administrator;
  const linkAllowed = (link: AdminRoute) => {
    if (link.managementOnly && !isAdministrator) return false;
    if (!link.permission) return true;
    return hasPermissionGrant(permissions, link.permission);
  };
  const candidateLinks = links.flatMap((link) => [
    link,
    ...(link.children ?? []).filter(linkAllowed),
  ]);
  const firstLinkByModule = new Map<string, AdminRoute>();
  const createLinkByModule = new Map<string, AdminRoute>();
  const linkOrder = new Map<string, number>();
  links.forEach((link, index) => {
    if (!link.module || firstLinkByModule.has(link.module)) return;
    firstLinkByModule.set(link.module, link);
    linkOrder.set(link.module, index);
  });
  for (const link of candidateLinks) {
    if (!link.module || createLinkByModule.has(link.module)) continue;
    const guide = pageGuideForPath(link.href, {
      useCase: context.effective_use_case,
      modules: context.modules,
    });
    if (guide?.steps.some((step) => step.key === "create")) {
      createLinkByModule.set(link.module, link);
    }
  }

  const capabilities = (context.module_details ?? []).map((detail) => {
    const link = firstLinkByModule.get(detail.key);
    return {
      key: detail.key,
      label: detail.label,
      description: detail.description,
      href: link?.href ?? null,
      group: link?.group ?? groupLabelFor(context, detail.key),
      order: linkOrder.get(detail.key) ?? Number.MAX_SAFE_INTEGER,
    };
  });
  capabilities.sort((left, right) => left.order - right.order);
  const enabledCapabilities: GuideCapability[] = capabilities.map(
    ({ order: _order, ...capability }) => capability,
  );

  const availableCapabilities: GuideCapability[] = (
    siteModules?.modules ?? []
  )
    .filter((module) => module.supported && !module.enabled)
    .map((module) => ({
      key: module.key,
      label: module.label,
      description: module.description,
      href: null,
      group: groupLabelFor(context, module.key),
    }));

  const siteLabel =
    context.management?.selected_site?.name ??
    context.management?.authoritative_site?.name ??
    "This Site";

  const enabled = new Set(enabledKeys);
  const playbook = domainPlaybook(context.effective_use_case);
  const milestoneByKey = new Map(
    activation.milestones.map((milestone) => [milestone.key, milestone]),
  );
  const steps: GuideStep[] = [];

  if (playbook) {
    const covered = new Set<string>();
    for (const step of playbook.setup) {
      if (!enabled.has(step.module)) continue;
      covered.add(step.milestone);
      const milestone = milestoneByKey.get(step.milestone);
      const link =
        createLinkByModule.get(step.module) ??
        firstLinkByModule.get(step.module);
      steps.push({
        key: step.milestone,
        label: step.label,
        description: step.description,
        complete: milestone?.complete ?? false,
        count: milestone?.count ?? 0,
        firstAt: milestone?.first_at ?? null,
        action: link ? { label: link.label, href: link.href } : null,
      });
    }
    for (const milestone of activation.milestones) {
      if (covered.has(milestone.key)) continue;
      const copy = siteActivationCopy(milestone.key);
      const link = copy.module
        ? (createLinkByModule.get(copy.module) ??
          firstLinkByModule.get(copy.module))
        : undefined;
      steps.push({
        key: milestone.key,
        label: copy.label,
        description: copy.description,
        complete: milestone.complete,
        count: milestone.count,
        firstAt: milestone.first_at,
        action: link ? { label: link.label, href: link.href } : null,
      });
    }
  } else {
    for (const milestone of activation.milestones) {
      const copy = siteActivationCopy(milestone.key);
      const link = copy.module
        ? (createLinkByModule.get(copy.module) ??
          firstLinkByModule.get(copy.module))
        : undefined;
      steps.push({
        key: milestone.key,
        label: copy.label,
        description: copy.description,
        complete: milestone.complete,
        count: milestone.count,
        firstAt: milestone.first_at,
        action: link ? { label: link.label, href: link.href } : null,
      });
    }
  }

  const operations: GuideOperation[] = [];
  if (playbook) {
    for (const operation of playbook.operations) {
      if (!enabled.has(operation.module)) continue;
      const link =
        createLinkByModule.get(operation.module) ??
        firstLinkByModule.get(operation.module);
      if (!link) continue;
      operations.push({
        key: operation.key,
        label: operation.label,
        description: operation.description,
        href: link.href,
      });
    }
  }

  return {
    workspace: {
      kind: "site",
      id: activation.site_id,
      label: siteLabel,
    },
    domain: context.effective_use_case,
    capabilities: enabledCapabilities,
    availableCapabilities,
    steps,
    completed: steps.filter((step) => step.complete).length,
    total: steps.length,
    nextStep: steps.find((step) => !step.complete)?.key ?? null,
    playbookSummary: playbook?.summary ?? null,
    operations,
  };
}

export function buildOrganizationGuide({
  organization,
  activation,
  catalog,
  sites,
}: {
  organization: { id: string; name: string; slug: string };
  activation: OrganizationActivation;
  catalog?: ContextCatalog | null;
  sites?: ReadonlyArray<{ use_case: UseCase }> | null;
}): WorkspaceGuide {
  const domains = Array.from(
    new Set((sites ?? []).map((site) => site.use_case)),
  );
  const seenModules = new Set<string>();
  const capabilities: GuideCapability[] = [];
  for (const useCase of domains) {
    for (const group of capabilitiesFor(useCase, catalog)) {
      for (const moduleKey of group.modules) {
        if (seenModules.has(moduleKey)) continue;
        seenModules.add(moduleKey);
        capabilities.push({
          key: moduleKey,
          label: moduleLabel(moduleKey),
          description: null,
          href: null,
          group: group.label,
        });
      }
    }
  }

  const steps: GuideStep[] = activation.milestones.map((milestone) => {
    const copy = activationStep(milestone.key);
    return {
      key: milestone.key,
      label: copy.label,
      description: copy.description,
      complete: milestone.complete,
      count: milestone.count,
      firstAt: milestone.first_at,
      action: copy.action,
    };
  });

  return {
    workspace: {
      kind: "organization",
      id: organization.slug,
      label: organization.name,
    },
    domain: domains.length === 1 ? domains[0] : null,
    capabilities,
    availableCapabilities: [],
    steps,
    completed: activation.completed,
    total: activation.total,
    nextStep:
      activation.next_step ??
      activation.milestones.find((milestone) => !milestone.complete)?.key ??
      null,
  };
}

/** Capability groups in first-appearance order, ready for rendering. */
export function groupCapabilities(
  capabilities: readonly GuideCapability[],
): Array<{ key: string; label: string; capabilities: GuideCapability[] }> {
  const groups = new Map<
    string,
    { key: string; label: string; capabilities: GuideCapability[] }
  >();
  for (const capability of capabilities) {
    const existing = groups.get(capability.group);
    if (existing) {
      existing.capabilities.push(capability);
      continue;
    }
    groups.set(capability.group, {
      key: capability.group.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      label: capability.group,
      capabilities: [capability],
    });
  }
  return Array.from(groups.values());
}
