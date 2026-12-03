import { describe, expect, it } from "vitest";
import {
  assertCan,
  can,
  canInviteRole,
  canRemoveMember,
} from "@/server/permissions";
import { ForbiddenError } from "@/server/error";

describe("can", () => {
  it("owner punya semua permission", () => {
    expect(can("owner", "members:invite")).toBe(true);
    expect(can("owner", "members:remove")).toBe(true);
    expect(can("owner", "members:update_role")).toBe(true);
    expect(can("owner", "workspace:update")).toBe(true);
  });

  it("admin tidak boleh mengubah role anggota", () => {
    expect(can("admin", "members:invite")).toBe(true);
    expect(can("admin", "members:remove")).toBe(true);
    expect(can("admin", "members:update_role")).toBe(false);
  });

  it("member tidak punya permission apa pun", () => {
    expect(can("member", "members:invite")).toBe(false);
    expect(can("member", "members:remove")).toBe(false);
    expect(can("member", "members:update_role")).toBe(false);
    expect(can("member", "workspace:update")).toBe(false);
  });
});

describe("assertCan", () => {
  it("melempar ForbiddenError kalau tidak punya permission", () => {
    expect(() => assertCan("member", "members:invite")).toThrow(ForbiddenError);
  });

  it("tidak melempar kalau punya permission", () => {
    expect(() => assertCan("admin", "members:invite")).not.toThrow();
  });
});

describe("canInviteRole", () => {
  it("tidak ada yang boleh mengundang sebagai owner", () => {
    expect(canInviteRole("owner", "owner")).toBe(false);
    expect(canInviteRole("admin", "owner")).toBe(false);
  });

  it("hanya owner yang boleh mengundang admin", () => {
    expect(canInviteRole("owner", "admin")).toBe(true);
    expect(canInviteRole("admin", "admin")).toBe(false);
    expect(canInviteRole("member", "admin")).toBe(false);
  });

  it("owner dan admin boleh mengundang member, member tidak", () => {
    expect(canInviteRole("owner", "member")).toBe(true);
    expect(canInviteRole("admin", "member")).toBe(true);
    expect(canInviteRole("member", "member")).toBe(false);
  });
});

describe("canRemoveMember", () => {
  it("owner tidak bisa dihapus siapa pun", () => {
    expect(canRemoveMember("owner", "owner")).toBe(false);
    expect(canRemoveMember("admin", "owner")).toBe(false);
    expect(canRemoveMember("member", "owner")).toBe(false);
  });

  it("owner boleh menghapus admin dan member", () => {
    expect(canRemoveMember("owner", "admin")).toBe(true);
    expect(canRemoveMember("owner", "member")).toBe(true);
  });

  it("admin hanya boleh menghapus member", () => {
    expect(canRemoveMember("admin", "member")).toBe(true);
    expect(canRemoveMember("admin", "admin")).toBe(false);
  });

  it("member tidak boleh menghapus siapa pun", () => {
    expect(canRemoveMember("member", "member")).toBe(false);
    expect(canRemoveMember("member", "admin")).toBe(false);
  });
});