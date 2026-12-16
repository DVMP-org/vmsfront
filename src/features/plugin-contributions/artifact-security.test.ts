import { describe, expect, it } from "vitest";
import { artifactEndpoint, makeCspDocument, sha256Hex } from "./artifact-security";

describe("plugin artifact sandbox policy", () => {
  it("hashes the exact inline script and blocks external capabilities", async () => {
    const source = 'document.body.textContent = "safe"';
    const html = `<html><head></head><body><script type="module">${source}</script></body></html>`;
    const document = await makeCspDocument(html, await sha256Hex(html));
    const scriptHash = await sha256Hex(source);
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(source));
    const cspHash = btoa(String.fromCharCode(...new Uint8Array(digest)));
    expect(scriptHash).toMatch(/^[a-f0-9]{64}$/);
    expect(document).toContain(`script-src 'sha256-${cspHash}'`);
    for (const directive of ["default-src 'none'", "connect-src 'none'", "frame-src 'none'", "object-src 'none'", "form-action 'none'", "base-uri 'none'"]) {
      expect(document).toContain(directive);
    }
    expect(document).toContain('name="referrer" content="no-referrer"');
  });

  it("rejects external scripts and builds artifact endpoints from trusted identifiers", async () => {
    await expect(makeCspDocument('<script src="https://evil.test/plugin.js"></script>', "hash"))
      .rejects.toThrow("self-contained inline HTML");
    expect(artifactEndpoint("site/unsafe", "plugin", "widget.key", "1.0.0"))
      .toBe("/sites/site%2Funsafe/plugins/plugin/artifacts/widget.key/versions/1.0.0");
  });
});
