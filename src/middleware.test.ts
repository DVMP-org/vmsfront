import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { middleware } from "./middleware";

describe("organization routing", () => {
  it("does not redirect the authenticated organizations index to itself", () => {
    const request = new NextRequest("https://enfold.to/organizations/", {
      headers: {
        host: "enfold.to",
        cookie: "auth-token=valid-token",
      },
    });

    const response = middleware(request);

    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("allows the organizations index to resolve initial auth on the client", () => {
    const request = new NextRequest("https://enfold.to/organizations/", {
      headers: { host: "enfold.to" },
    });

    const response = middleware(request);

    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("keeps first-Site setup inside an authenticated tenant context", () => {
    const request = new NextRequest(
      "https://harbour.enfold.to/setup/first-site/",
      {
        headers: {
          host: "harbour.enfold.to",
          cookie: "auth-token=valid-token",
        },
      },
    );

    const response = middleware(request);

    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("does not redirect the retired admin first-place query into setup", () => {
    const request = new NextRequest(
      "https://harbour.enfold.to/admin/properties/new/?setup=first-place",
      {
        headers: {
          host: "harbour.enfold.to",
          cookie: "auth-token=valid-token",
        },
      },
    );

    const response = middleware(request);

    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("does not redirect the old first-place setup URL to first-site", () => {
    const request = new NextRequest(
      "https://harbour.enfold.to/setup/first-place",
      {
        headers: {
          host: "harbour.enfold.to",
          cookie: "auth-token=valid-token",
        },
      },
    );

    const response = middleware(request);

    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("sends an authenticated subdomain root to the workspace lobby", () => {
    const request = new NextRequest("https://harbour.enfold.to/", {
      headers: {
        host: "harbour.enfold.to",
        cookie: "auth-token=valid-token",
      },
    });

    const response = middleware(request);

    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-rewrite")).toBe(
      "https://harbour.enfold.to/lobby/",
    );
  });

  it("sends anonymous subdomain root visitors to login with the lobby as their destination", () => {
    const request = new NextRequest("https://harbour.enfold.to/", {
      headers: { host: "harbour.enfold.to" },
    });

    const response = middleware(request);
    const location = new URL(response.headers.get("location") || "");

    expect(location.pathname).toBe("/auth/login");
    expect(location.searchParams.get("redirect_to")).toBe("/");
  });

  it("keeps the base-domain root on the public landing page", () => {
    const request = new NextRequest("https://enfold.to/", {
      headers: {
        host: "enfold.to",
        cookie: "auth-token=valid-token",
      },
    });

    const response = middleware(request);
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("serves the base-domain landing page to anonymous visitors", () => {
    const request = new NextRequest("https://enfold.to/", {
      headers: { host: "enfold.to" },
    });

    const response = middleware(request);

    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("keeps localhost development on the public landing page", () => {
    const request = new NextRequest("http://localhost:3000/", {
      headers: {
        host: "localhost:3000",
        cookie: "auth-token=valid-token",
      },
    });

    const response = middleware(request);
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("ignores a forwarded internal port on the public base domain", () => {
    const request = new NextRequest("https://enfold.to/", {
      headers: {
        host: "enfold.to",
        "x-forwarded-proto": "https",
        "x-forwarded-host": "enfold.to",
        "x-forwarded-port": "3000",
        cookie: "auth-token=valid-token",
      },
    });

    const response = middleware(request);
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("redirects a tenant host to the public base domain without the proxy port", () => {
    const request = new NextRequest(
      "https://harbour.enfold.to/organizations",
      {
        headers: {
          host: "harbour.enfold.to",
          "x-forwarded-proto": "https",
          "x-forwarded-host": "harbour.enfold.to",
          "x-forwarded-port": "3000",
          cookie: "auth-token=valid-token",
        },
      },
    );

    const response = middleware(request);
    const location = new URL(response.headers.get("location") || "");

    expect(location.host).toBe("enfold.to");
    expect(location.pathname).toBe("/organizations");
  });

  it("redirects tenant registration to the base domain", () => {
    const request = new NextRequest(
      "https://harbour.enfold.to/auth/register?source=invite",
      { headers: { host: "harbour.enfold.to" } },
    );

    const response = middleware(request);
    const location = new URL(response.headers.get("location") || "");

    expect(location.origin).toBe("https://enfold.to");
    expect(location.pathname).toBe("/auth/register");
    expect(location.searchParams.get("source")).toBe("invite");
  });

  it("renders the onboarding magic link for an already-authenticated user", () => {
    const request = new NextRequest(
      "https://enfold.to/auth/onboarding?token=invitation",
      {
        headers: {
          host: "enfold.to",
          cookie: "auth-token=valid-token",
        },
      },
    );

    const response = middleware(request);

    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("keeps the onboarding magic link on the dashboard host", () => {
    const request = new NextRequest(
      "https://dashboard.enfold.to/auth/onboarding?token=invitation",
      {
        headers: {
          host: "dashboard.enfold.to",
          cookie: "auth-token=valid-token",
        },
      },
    );

    const response = middleware(request);

    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("keeps the onboarding magic link on a tenant host", () => {
    const request = new NextRequest(
      "https://cctx.enfold.to/auth/onboarding?token=invitation",
      {
        headers: { host: "cctx.enfold.to" },
      },
    );

    const response = middleware(request);

    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("allows login on a tenant domain", () => {
    const request = new NextRequest("https://harbour.enfold.to/auth/login", {
      headers: { host: "harbour.enfold.to" },
    });

    const response = middleware(request);

    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("allows the canonical trailing-slash login on a tenant domain", () => {
    const request = new NextRequest("https://harbour.enfold.to/auth/login/", {
      headers: { host: "harbour.enfold.to" },
    });

    const response = middleware(request);

    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("redirects a tenant landing alias to the base-domain homepage", () => {
    const request = new NextRequest("https://harbour.enfold.to/landing", {
      headers: { host: "harbour.enfold.to" },
    });

    const response = middleware(request);
    const location = new URL(response.headers.get("location") || "");

    expect(location.origin).toBe("https://enfold.to");
    expect(location.pathname).toBe("/");
  });

  it("preserves the local port when authenticated auth routes leave the base domain", () => {
    const request = new NextRequest("http://lvh.me:3116/auth/login", {
      headers: {
        host: "lvh.me:3116",
        cookie: "auth-token=valid-token",
      },
    });

    const response = middleware(request);
    const location = new URL(response.headers.get("location") || "");

    expect(location.port).toBe("3116");
    expect(location.pathname).toBe("/organizations");
  });
});
