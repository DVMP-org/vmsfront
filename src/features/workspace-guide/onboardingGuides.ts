import { guidePathname, type PageGuideSpec } from "./pageGuides";

export const ORGANIZATION_ONBOARDING_GUIDES: PageGuideSpec[] = [
  {
    id: "organization",
    module: "organization_onboarding",
    title: "Create organization",
    paths: ["/organizations/create"],
    steps: [
      {
        key: "progress",
        title: "Follow three setup steps",
        description:
          "The rail tracks organization details, your plan and the first Site. You stay on the organization details step until the draft is created.",
        target: "onboarding:progress",
      },
      {
        key: "details",
        title: "Name the organization and workspace URL",
        description:
          "The name appears in the workspace switcher. The URL becomes your team's sign-in address, and the draft is saved in this browser until you continue.",
        target: "onboarding:organization-form",
      },
      {
        key: "continue",
        title: "Continue to plan",
        description:
          "Creating the organization opens the plan step. You can pick capabilities and billing there before adding the first Site.",
        target: "onboarding:organization-submit",
      },
    ],
  },
  {
    id: "plan",
    module: "organization_onboarding",
    title: "Choose a plan",
    paths: ["/plans"],
    steps: [
      {
        key: "progress",
        title: "Pick the organization-wide plan",
        description:
          "The plan controls the capabilities available to every Site in this organization. Billing details appear only when the selected plan needs payment.",
        target: "onboarding:progress",
      },
      {
        key: "plans",
        title: "Compare plans and billing cycle",
        description:
          "Choose monthly or yearly billing, compare the available plans and select the one that fits. You can change it later from organization settings.",
        target: "onboarding:plan",
      },
      {
        key: "activate",
        title: "Activate to unlock the first Site",
        description:
          "Activating the plan completes the subscription step. Free plans continue immediately; paid plans open the secure payment page.",
        target: "onboarding:plan-activate",
      },
    ],
  },
  {
    id: "first-site",
    module: "organization_onboarding",
    title: "First Site",
    paths: ["/setup/first-site"],
    steps: [
      {
        key: "progress",
        title: "Finish with the first Site",
        description:
          "This is the last onboarding step. The Site owns buildings, units, rooms, people and operations for this organization.",
        target: "onboarding:progress",
      },
      {
        key: "identity",
        title: "Name and locate the Site",
        description:
          "Give the Site the name operators recognise and add its address. These details appear in the workspace switcher and every operational record.",
        target: "onboarding:first-site-identity",
      },
      {
        key: "operating-type",
        title: "Choose the operating type",
        description:
          "The operating type sets the workspaces, defaults and access rules the Site owns. Pick the closest fit for the way this portfolio runs.",
        target: "onboarding:first-site-operating-type",
      },
      {
        key: "administrator",
        title: "Add the first Site administrator",
        description:
          "Enter the email for the first person who can manage this Site. We create or reuse that person, grant management authority and email onboarding instructions.",
        target: "onboarding:first-site-admin",
      },
      {
        key: "create",
        title: "Create the Site",
        description:
          "Review the Site details, then create the Site. We provision the management workspace and email onboarding instructions to that administrator.",
        target: "onboarding:first-site-submit",
      },
    ],
  },
];

const ONBOARDING_GUIDE_BY_PATH = new Map<string, PageGuideSpec>();
for (const guide of ORGANIZATION_ONBOARDING_GUIDES) {
  for (const path of guide.paths) {
    ONBOARDING_GUIDE_BY_PATH.set(guidePathname(path), guide);
  }
}

export function onboardingGuideForPath(
  href: string | null | undefined,
): PageGuideSpec | null {
  const path = guidePathname(href);
  if (!path) return null;
  return ONBOARDING_GUIDE_BY_PATH.get(path) ?? null;
}
