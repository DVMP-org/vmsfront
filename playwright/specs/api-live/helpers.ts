import { randomUUID } from "node:crypto";
import { expect, type APIResponse, type Page } from "@playwright/test";

export type LiveUser = {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  token: string;
};

export type LiveOrganization = {
  id: string;
  slug: string;
  name: string;
  needs_first_site: boolean;
};

export type LiveSite = {
  id: string;
  name: string;
  organization_id: string;
  use_case: string;
};

export type LivePlace = {
  id: string;
  name: string;
  site_id: string;
  kind: string;
  is_active: boolean;
};

export function uniqueSuffix(): string {
  return randomUUID().replace(/-/g, "").slice(0, 12);
}

export function makeIdentity() {
  const suffix = uniqueSuffix();
  const emailDomain = process.env.E2E_API_EMAIL_DOMAIN || "example.test";
  const namePrefix = process.env.E2E_API_NAME_PREFIX || "E2E";
  return {
    suffix,
    firstName: process.env.ADMIN_E2E_FIRST_NAME || "E2E",
    lastName: `${process.env.ADMIN_E2E_LAST_NAME || "Operator"} ${suffix.slice(0, 4)}`,
    email: `${namePrefix.toLowerCase()}.${suffix}@${emailDomain}`,
    password: process.env.E2E_API_PASSWORD || "E2E-Local-Only-123!",
  };
}

export function makeOrganizationIdentity(suffix = uniqueSuffix()) {
  const name = process.env.E2E_ORGANIZATION_NAME || "E2E Operations";
  const slugPrefix = (process.env.E2E_ORGANIZATION_SLUG || "e2e")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return {
    name: `${name} ${suffix.slice(0, 6)}`,
    slug: `${slugPrefix}-${suffix}`,
  };
}

export async function expectApiData<T>(
  response: APIResponse,
  expectedStatus: number,
): Promise<T> {
  const responseText = await response.text();
  let envelope: { success?: boolean; status_code?: number; data?: T };
  try {
    envelope = JSON.parse(responseText) as typeof envelope;
  } catch {
    envelope = {};
  }

  expect(
    response.status(),
    `${response.url()} returned ${response.status()}: ${responseText}`,
  ).toBe(expectedStatus);
  expect(envelope.success, responseText).toBe(true);
  expect(envelope.status_code, responseText).toBe(expectedStatus);
  expect(envelope.data, responseText).toBeDefined();
  return envelope.data as T;
}

export function authHeaders(user: LiveUser, organizationSlug?: string) {
  return {
    Authorization: `Bearer ${user.token}`,
    ...(organizationSlug ? { "X-Organization": organizationSlug } : {}),
  };
}

export async function captureApiState(
  page: Page,
  title: string,
  detail: string,
) {
  await page.setContent(`<!doctype html>
    <html lang="en"><head><meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Live API scenario</title>
    <style>
      * { box-sizing: border-box; }
      body { margin: 0; padding: 40px; background: #f4f6f8; color: #172033; font: 16px/1.5 system-ui, sans-serif; }
      main { max-width: 820px; margin: 0 auto; padding: 32px; border: 1px solid #d9e0e8; border-radius: 12px; background: white; }
      p { color: #516074; white-space: pre-wrap; overflow-wrap: anywhere; }
      .label { color: #526276; font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
    </style></head><body><main>
      <p class="label">Real API response evidence</p>
      <h1>${escapeHtml(title)}</h1>
      <p>${escapeHtml(detail)}</p>
    </main></body></html>`);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
