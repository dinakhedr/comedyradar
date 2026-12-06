import { describe, expect, it } from "vitest";
import { deleteIds, MAX_DELETE, showsReturn, withMsg } from "./admin-delete";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

describe("deleteIds", () => {
  it("reads a comma list and a form list, drops bad and repeated ids", () => {
    expect(deleteIds(`${A},nope,${B.toUpperCase()},${A}`)).toEqual([A, B]);
    expect(deleteIds([A, "", B])).toEqual([A, B]);
    expect(deleteIds(undefined)).toEqual([]);
  });
  it("keeps at most MAX_DELETE ids", () => {
    const many = Array.from({ length: MAX_DELETE + 5 }, (_, i) => `${String(i).padStart(8, "0")}-1111-4111-8111-111111111111`);
    expect(deleteIds(many.join(","))).toHaveLength(MAX_DELETE);
  });
});

describe("showsReturn", () => {
  it("only goes back to the admin Shows and tours list", () => {
    expect(showsReturn("/admin/shows?tab=tours&q=x")).toBe("/admin/shows?tab=tours&q=x");
    expect(showsReturn("https://evil.example")).toBe("/admin/shows");
    expect(showsReturn("//evil.example/admin/shows")).toBe("/admin/shows");
    expect(showsReturn("/admin/shows/delete?ids=x")).toBe("/admin/shows");
    expect(showsReturn("")).toBe("/admin/shows");
  });
});

describe("withMsg", () => {
  it("adds the message and drops the picked show", () => {
    expect(withMsg("/admin/shows?tab=tours&s=abc", "deleted")).toBe("/admin/shows?tab=tours&msg=deleted");
    expect(withMsg("/admin/venues", "venue_deleted", "#x")).toBe("/admin/venues?msg=venue_deleted#x");
  });
});
