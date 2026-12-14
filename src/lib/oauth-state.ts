import { createCookieUtilities } from "@dvmp-org/api-client";

const OAUTH_STATE_TTL_DAYS = 10 / (60 * 24);

const oauthStateCookies = createCookieUtilities({
  baseDomain: process.env.NEXT_PUBLIC_OAUTH_COOKIE_DOMAIN,
});

function stateCookieName(provider: string): string {
  return `vms-oauth-state-${provider}`;
}

export function storeOAuthState(provider: string, state: string): boolean {
  const name = stateCookieName(provider);
  const value = encodeURIComponent(state);
  oauthStateCookies.setCookie(name, value, OAUTH_STATE_TTL_DAYS);
  return oauthStateCookies.getCookie(name) === value;
}

export function consumeOAuthState(provider: string): string | null {
  const name = stateCookieName(provider);
  const value = oauthStateCookies.getCookie(name);
  oauthStateCookies.deleteCookie(name);
  if (!value) return null;

  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}
