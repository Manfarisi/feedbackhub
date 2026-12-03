import { describe, expect, it } from "vitest";
import {
  buildFrameAncestors,
  isOriginAllowed,
  parseOrigin,
} from "@/lib/origins";

describe("parseOrigin", () => {
  it("menormalkan origin yang valid", () => {
    expect(parseOrigin("https://Example.com")).toBe("https://example.com");
    expect(parseOrigin("https://example.com/")).toBe("https://example.com");
    expect(parseOrigin("  https://app.example.com:8443  ")).toBe(
      "https://app.example.com:8443"
    );
  });

  it("mengizinkan http hanya untuk localhost", () => {
    expect(parseOrigin("http://localhost:3000")).toBe("http://localhost:3000");
    expect(parseOrigin("http://127.0.0.1:5173")).toBe("http://127.0.0.1:5173");
    expect(parseOrigin("http://example.com")).toBeNull();
  });

  it("menolak path, query, hash, kredensial, wildcard, dan skema lain", () => {
    expect(parseOrigin("https://example.com/path")).toBeNull();
    expect(parseOrigin("https://example.com/?a=1")).toBeNull();
    expect(parseOrigin("https://example.com/#top")).toBeNull();
    expect(parseOrigin("https://user:pw@example.com")).toBeNull();
    expect(parseOrigin("https://*.example.com")).toBeNull();
    expect(parseOrigin("ftp://example.com")).toBeNull();
    expect(parseOrigin("javascript:alert(1)")).toBeNull();
  });

  it("menolak input kosong, terlalu panjang, atau bukan URL", () => {
    expect(parseOrigin("")).toBeNull();
    expect(parseOrigin("   ")).toBeNull();
    expect(parseOrigin("not a url")).toBeNull();
    expect(parseOrigin(`https://${"a".repeat(300)}.com`)).toBeNull();
  });
});

describe("isOriginAllowed", () => {
  const app = "https://app.feedbackhub.dev";
  const allowed = ["https://customer.com", "http://localhost:3000"];

  it("mengizinkan origin terdaftar dan origin aplikasi sendiri", () => {
    expect(isOriginAllowed("https://customer.com", allowed, app)).toBe(true);
    expect(isOriginAllowed("http://localhost:3000", allowed, app)).toBe(true);
    expect(isOriginAllowed(app, allowed, app)).toBe(true);
  });

  it("menolak origin yang tidak terdaftar", () => {
    expect(isOriginAllowed("https://evil.com", allowed, app)).toBe(false);
    // subdomain dan skema berbeda bukan origin yang sama
    expect(isOriginAllowed("https://sub.customer.com", allowed, app)).toBe(false);
    expect(isOriginAllowed("http://customer.com", allowed, app)).toBe(false);
    expect(isOriginAllowed("https://customer.com:8443", allowed, app)).toBe(false);
  });

  it("menolak origin kosong atau 'null'", () => {
    expect(isOriginAllowed(null, allowed, app)).toBe(false);
    expect(isOriginAllowed(undefined, allowed, app)).toBe(false);
    expect(isOriginAllowed("", allowed, app)).toBe(false);
    expect(isOriginAllowed("null", allowed, app)).toBe(false);
  });

  it("daftar kosong hanya mengizinkan origin aplikasi", () => {
    expect(isOriginAllowed("https://customer.com", [], app)).toBe(false);
    expect(isOriginAllowed(app, [], app)).toBe(true);
  });
});

describe("buildFrameAncestors", () => {
  it("selalu menyertakan 'self'", () => {
    expect(buildFrameAncestors([])).toBe("'self'");
  });

  it("menambahkan origin yang diizinkan", () => {
    expect(
      buildFrameAncestors(["https://customer.com", "http://localhost:3000"])
    ).toBe("'self' https://customer.com http://localhost:3000");
  });

  it("membuang nilai berbahaya yang mencoba menyisipkan direktif CSP", () => {
    const result = buildFrameAncestors([
      "https://ok.com",
      "https://x.com; script-src *",
      "*",
      "https://ok.com/path",
    ]);
    expect(result).toBe("'self' https://ok.com");
  });
});