import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useSiteRolePermissions } from "./role-queries";
import { managersApi } from "./api";

vi.mock("./api", async () => {
  const actual = await vi.importActual<typeof import("./api")>("./api");
  return {
    ...actual,
    managersApi: {
      ...actual.managersApi,
      rolePermissions: vi.fn(),
    },
  };
});

function PermissionsProbe({
  audience,
}: {
  audience: "admin" | "employee";
}) {
  const query = useSiteRolePermissions("site-1", true, audience);
  return (
    <p data-testid="permissions">
      {query.data ? Object.keys(query.data).sort().join(",") : "loading"}
    </p>
  );
}

function mount() {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: { queries: { retry: false } },
        })
      }
    >
      <PermissionsProbe audience="admin" />
      <PermissionsProbe audience="employee" />
    </QueryClientProvider>,
  );
}

describe("useSiteRolePermissions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(managersApi.rolePermissions).mockImplementation(
      async (audience) => ({
        permissions:
          audience === "employee"
            ? { checkpoint_events: ["record"] }
            : {
                employees: ["list", "show", "create", "update"],
                roles: ["list", "update"],
              },
      }),
    );
  });

  it("loads admin and employee permission catalogs separately", async () => {
    mount();
    await waitFor(() => {
      expect(managersApi.rolePermissions).toHaveBeenCalledWith("admin");
      expect(managersApi.rolePermissions).toHaveBeenCalledWith("employee");
    });
    await waitFor(() => {
      expect(screen.getAllByTestId("permissions")[0]).toHaveTextContent(
        "employees,roles",
      );
      expect(screen.getAllByTestId("permissions")[1]).toHaveTextContent(
        "checkpoint_events",
      );
    });
  });
});
