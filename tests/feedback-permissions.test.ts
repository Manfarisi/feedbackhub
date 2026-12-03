import { can, canModifyContent } from "@/server/permissions";
import { describe, expect, it } from "vitest";

describe("permission feedback", () => {
  it("semua role boleh membuat, vote, dan berkomentar", () => {
    for (const role of ["owner", "admin", "member"] as const) {
      expect(can(role, "feedback:create")).toBe(true);
      expect(can(role, "feedback:vote")).toBe(true);
      expect(can(role, "feedback:comment")).toBe(true);
    }
  });

  it("hanya owner dan admin yang boleh moderasi", () => {
    expect(can("owner", "feedback:moderate")).toBe(true);
    expect(can("admin", "feedback:moderate")).toBe(true);
    expect(can("member", "feedback:moderate")).toBe(false);
  });

  it("canModifyContent: penulis sendiri atau moderator", () => {
    expect(canModifyContent("member", true)).toBe(true);
    expect(canModifyContent("member", false)).toBe(false);
    expect(canModifyContent("admin", false)).toBe(true);
    expect(canModifyContent("owner", false)).toBe(true);
  });
});