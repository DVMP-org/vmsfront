import axios from "axios";
import { AxiosError } from "axios";
import { describe, expect, it, vi } from "vitest";

import { createApiClient, getStoredAuthToken, parseApiError } from "../src";

describe("@dvmp-org/api-client", () => {
  it("prefers the shared auth cookie over the legacy local token", () => {
    const removed: string[] = [];
    const storage = {
      getItem: (key: string) => (key === "token" ? "legacy-token" : null),
      removeItem: (key: string) => removed.push(key),
    };

    expect(
      getStoredAuthToken({
        getCookie: () => "shared-token",
        storage,
      }),
    ).toBe("shared-token");
    expect(removed).toEqual(["token"]);
  });

  it("sends tenant and selected property context on API requests", async () => {
    let requestHeaders: Record<string, unknown> = {};
    const http = axios.create();
    http.defaults.adapter = async (config) => {
      requestHeaders = config.headers.toJSON();
      return {
        data: { ok: true },
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      };
    };

    const client = createApiClient({
      axiosInstance: http,
      getToken: () => "session-token",
      getOrganizationSlug: () => "acme",
      getSiteId: () => "site-1",
    });

    await expect(client.get("/api/places")).resolves.toEqual({ ok: true });
    expect(requestHeaders).toMatchObject({
      Authorization: "Bearer session-token",
      "X-Organization": "acme",
      "X-Site": "site-1",
    });
  });

  it("does not send Site context on the base domain", async () => {
    let requestHeaders: Record<string, unknown> = {};
    const http = axios.create();
    http.defaults.adapter = async (config) => {
      requestHeaders = config.headers.toJSON();
      return {
        data: { ok: true },
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      };
    };

    const client = createApiClient({
      axiosInstance: http,
      getOrganizationSlug: () => null,
      getSiteId: () => "stale-site",
    });

    await client.get("/api/organizations");
    expect(requestHeaders).not.toHaveProperty("X-Organization");
    expect(requestHeaders).not.toHaveProperty("X-Site");
  });

  it("clears the session and preserves the current path on 401", async () => {
    const onUnauthorized = vi.fn();
    const navigate = vi.fn();
    const http = axios.create();
    http.defaults.adapter = async (config) => {
      throw new AxiosError(
        "Request failed with status code 401",
        AxiosError.ERR_BAD_REQUEST,
        config,
        undefined,
        {
          data: { detail: "expired" },
          status: 401,
          statusText: "Unauthorized",
          headers: {},
          config,
        },
      );
    };

    const client = createApiClient({
      axiosInstance: http,
      onUnauthorized,
      navigate,
      getLocation: () => ({
        href: "https://acme.enfold.to/admin/properties?view=active",
        origin: "https://acme.enfold.to",
        pathname: "/admin/properties",
        search: "?view=active",
        hash: "",
      }),
    });

    await expect(client.get("/api/properties")).rejects.toBeInstanceOf(
      AxiosError,
    );
    expect(onUnauthorized).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledWith(
      "https://acme.enfold.to/auth/login?redirect_to=%2Fadmin%2Fproperties%3Fview%3Dactive",
    );
  });

  it("reports failing statuses without treating them as a sign-out", async () => {
    const onHttpError = vi.fn();
    const onUnauthorized = vi.fn();
    const http = axios.create();
    http.defaults.adapter = async (config) => {
      throw new AxiosError(
        "Request failed with status code 403",
        AxiosError.ERR_BAD_REQUEST,
        config,
        undefined,
        {
          data: { detail: "Membership revoked" },
          status: 403,
          statusText: "Forbidden",
          headers: {},
          config,
        },
      );
    };

    const client = createApiClient({
      axiosInstance: http,
      onHttpError,
      onUnauthorized,
    });

    await expect(client.get("/user/me")).rejects.toBeInstanceOf(AxiosError);
    expect(onHttpError).toHaveBeenCalledWith(
      expect.objectContaining({ status: 403, url: "/user/me" }),
    );
    // A 403 keeps the session: the token is still valid elsewhere.
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it("preserves FastAPI details, field errors and custom errors", () => {
    const error = new AxiosError(
      "Request failed",
      "ERR_BAD_REQUEST",
      undefined,
      undefined,
      {
        data: {
          detail: [
            { loc: ["body", "email"], msg: "Enter a valid email" },
            { loc: ["query", "page"], msg: "Must be positive" },
          ],
          errors: { slug: ["Already exists"], name: "Required" },
        },
        status: 422,
        statusText: "Unprocessable Entity",
        headers: {},
        config: { headers: {} } as never,
      },
    );

    expect(parseApiError(error)).toEqual({
      message: "Request failed",
      fieldErrors: {
        email: "Enter a valid email",
        page: "Must be positive",
        slug: "Already exists",
        name: "Required",
      },
    });
  });

  it("hides runtime error messages but keeps client-authored ones", () => {
    expect(parseApiError(new TypeError("t.items is not iterable"))).toEqual({
      message: "Something went wrong. Please try again.",
      fieldErrors: {},
    });
    expect(parseApiError(new Error("Enter a valid email"))).toEqual({
      message: "Enter a valid email",
      fieldErrors: {},
    });
  });

  it("sends one idempotency key and retries a transport failure once", async () => {
    const keys: string[] = [];
    let attempt = 0;
    const http = axios.create();
    http.defaults.adapter = async (config) => {
      keys.push(String(config.headers.toJSON()["Idempotency-Key"]));
      attempt += 1;
      if (attempt === 1) {
        throw new AxiosError("socket hang up", AxiosError.ERR_NETWORK, config);
      }
      return {
        data: { reference: "pay-1" },
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      };
    };

    const client = createApiClient({ axiosInstance: http });

    await expect(
      client.postIdempotent("/charges/schedules/s1/pay"),
    ).resolves.toEqual({ reference: "pay-1" });
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBe(keys[0]);
  });

  it("does not retry a payment the server refused", async () => {
    let calls = 0;
    const http = axios.create();
    http.defaults.adapter = async (config) => {
      calls += 1;
      throw new AxiosError(
        "Insufficient funds",
        AxiosError.ERR_BAD_REQUEST,
        config,
        undefined,
        {
          data: { detail: "Insufficient funds" },
          status: 400,
          statusText: "Bad Request",
          headers: {},
          config,
        },
      );
    };

    const client = createApiClient({ axiosInstance: http });

    await expect(
      client.postIdempotent("/charges/schedules/s1/pay"),
    ).rejects.toBeInstanceOf(AxiosError);
    expect(calls).toBe(1);
  });

  it("honours a caller-supplied key so a manual retry replays", async () => {
    const keys: string[] = [];
    const http = axios.create();
    http.defaults.adapter = async (config) => {
      keys.push(String(config.headers.toJSON()["Idempotency-Key"]));
      return {
        data: { reference: "pay-2" },
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      };
    };

    const client = createApiClient({ axiosInstance: http });

    await client.postIdempotent("/charges/schedules/s1/pay", undefined, {
      idempotencyKey: "chosen-key",
    });
    expect(keys).toEqual(["chosen-key"]);
  });
});
