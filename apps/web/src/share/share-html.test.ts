import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("Share shell", () => {
  it("declares a strict CSP and no-referrer policy in the share shell", () => {
    const html = readFileSync("apps/web/share.html", "utf8");
    expect(html).toContain('http-equiv="Content-Security-Policy"');
    expect(html).toContain("default-src 'self'");
    expect(html).toContain("script-src 'self'");
    expect(html).not.toContain("cdn.");
    expect(html).toContain('name="referrer" content="no-referrer"');
    expect(html).toContain("noindex");
  });
});
