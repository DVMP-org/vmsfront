import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiClient } from "@/lib/api-client";

import { maintenanceApi } from "./api";

vi.mock("@/lib/api-client", () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

describe("maintenance API", () => {
  beforeEach(() => vi.clearAllMocks());

  it("uploads evidence as multipart form data", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({
      data: { id: "attachment-1", file_name: "leak.png" },
    });
    const file = new File(["png"], "leak.png", { type: "image/png" });

    await maintenanceApi.uploadAttachment("request-1", file, "photo");

    const [url, body, config] = vi.mocked(apiClient.post).mock.calls[0];
    expect(url).toBe("/admin/maintenance/request-1/attachments");
    expect(body).toBeInstanceOf(FormData);
    expect((body as FormData).get("file")).toBe(file);
    expect((body as FormData).get("kind")).toBe("photo");
    // Without this header axios serializes the form as JSON and the server
    // rejects the request with "Field required: body.file".
    expect(config).toMatchObject({
      headers: { "Content-Type": "multipart/form-data" },
    });
  });

  it("reads an attachment preview through the same request", async () => {
    const preview = new Blob(["webp"], { type: "image/webp" });
    vi.mocked(apiClient.get).mockResolvedValue(preview);

    await expect(
      maintenanceApi.attachmentThumbnail("request-1", "attachment-1"),
    ).resolves.toBe(preview);

    expect(apiClient.get).toHaveBeenCalledWith(
      "/admin/maintenance/request-1/attachments/attachment-1/thumbnail",
      { responseType: "blob" },
    );
  });

  it("reads an attachment as a blob", async () => {
    const blob = new Blob(["png"], { type: "image/png" });
    vi.mocked(apiClient.get).mockResolvedValue(blob);

    await expect(
      maintenanceApi.attachmentBlob("request-1", "attachment-1"),
    ).resolves.toBe(blob);

    expect(apiClient.get).toHaveBeenCalledWith(
      "/admin/maintenance/request-1/attachments/attachment-1",
      { responseType: "blob" },
    );
  });
});
