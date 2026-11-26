import { describe, expect, it } from "vitest";

import { ATTACHMENT_MAX_BYTES, kindLabel, validateAttachmentFile } from "./lib";

const file = (type: string, size: number, name = "evidence"): File =>
  ({ type, size, name }) as File;

describe("maintenance evidence upload rules", () => {
  it("accepts the types the server stores", () => {
    expect(validateAttachmentFile(file("image/png", 1024))).toBeNull();
    expect(validateAttachmentFile(file("image/jpeg", 1024))).toBeNull();
    expect(validateAttachmentFile(file("image/webp", 1024))).toBeNull();
    expect(validateAttachmentFile(file("application/pdf", 1024))).toBeNull();
  });

  it("rejects a type the server would refuse", () => {
    expect(validateAttachmentFile(file("image/gif", 1024))).toMatch(/PNG/);
    expect(
      validateAttachmentFile(file("application/zip", 1024)),
    ).toMatch(/PDF/);
  });

  it("rejects a file over the server limit", () => {
    expect(
      validateAttachmentFile(file("image/png", ATTACHMENT_MAX_BYTES + 1)),
    ).toMatch(/10 MB/);
  });

  it("rejects an empty file", () => {
    expect(validateAttachmentFile(file("image/png", 0))).toMatch(/empty/);
  });
});

describe("maintenance evidence labels", () => {
  it("names the stored kinds", () => {
    expect(kindLabel("completion_evidence")).toBe("Completion evidence");
    expect(kindLabel("unexpected_kind")).toBe("unexpected kind");
  });
});
