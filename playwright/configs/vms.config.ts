// Tenant subdomains need a base domain that shares cookies between the apex and
// each tenant. `localhost` cannot (Chrome rejects Domain=localhost), so the
// local suite runs on lvh.me, which resolves to 127.0.0.1.
const baseDomain = process.env.VMS_BASE_DOMAIN || "lvh.me";
const configuredBaseURL = process.env.VMS_BASE_URL;
const configuredPort = configuredBaseURL
  ? new URL(configuredBaseURL).port
  : undefined;
const webPort = process.env.E2E_WEB_PORT || configuredPort || "3106";
const webBaseURL = configuredBaseURL || `http://${baseDomain}:${webPort}`;

export const vmsConfig = {
  apiOrigin: process.env.API_BASE_URL || "https://enfoldapi.to",
  webBaseURL,
  webPort,
  baseDomain,
  mode: process.env.E2E_MODE === "live" ? "live" : "fixture",
  adminEmail: process.env.ADMIN_E2E_EMAIL || "admin@admin.com",
  adminPassword: process.env.ADMIN_E2E_PASSWORD || "password",
  adminFirstName: process.env.ADMIN_E2E_FIRST_NAME || "Ada",
  adminLastName: process.env.ADMIN_E2E_LAST_NAME || "Okafor",
  memberEmail: process.env.MEMBER_E2E_EMAIL || "member@example.com",
  memberPassword: process.env.MEMBER_E2E_PASSWORD || "password",
  occupantEmail: process.env.OCCUPANT_E2E_EMAIL || "occupant@example.com",
  occupantPassword: process.env.OCCUPANT_E2E_PASSWORD || "password",
  organizationName: process.env.E2E_ORGANIZATION_NAME || "Harbour Operations",
  organizationSlug: process.env.E2E_ORGANIZATION_SLUG || "harbour",
  siteName: process.env.E2E_SITE_NAME || "Harbour Court",
  tenantURL(slug: string) {
    const tenant = new URL(webBaseURL);
    tenant.hostname = `${slug}.${baseDomain}`;
    tenant.pathname = "";
    tenant.search = "";
    tenant.hash = "";
    return tenant.origin;
  },
};
