import { describe, expect, it } from "vitest";
import { isEmptyEngineer, engineerStatusFor } from "@/lib/acts-adder";

describe("engineer add link", () => {
  it("refuses a completely empty engineer", () => {
    expect(isEmptyEngineer({ name: " ", services: [], projects: [] })).toBe(true);
  });
  it("saves with any single field filled (all fields optional)", () => {
    expect(isEmptyEngineer({ phone: "777123456" })).toBe(false);
    expect(isEmptyEngineer({ services: ["دعم Deye"] })).toBe(false);
    expect(isEmptyEngineer({ photo_url: "https://x.test/a.jpg" })).toBe(false);
  });
});

describe("engineer status by source", () => {
  it("dashboard additions are approved at once", () => { expect(engineerStatusFor("admin")).toBe("approved"); });
  it("join link and add link wait for review", () => {
    expect(engineerStatusFor("self")).toBe("pending");
    expect(engineerStatusFor("adder")).toBe("pending");
  });
});
