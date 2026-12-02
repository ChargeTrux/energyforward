import { expect, test } from "bun:test";
import { portalHomePath, welcomeRedirect } from "../../src/lib/portal-home";

test("Investor portal access makes the main Investor portal the sign-in destination", () => {
  expect(portalHomePath(true)).toBe("/investor");
  expect(welcomeRedirect(true, "")).toBe("/investor");
});

test("Without Investor portal access the material welcome URL stays the destination", () => {
  expect(portalHomePath(false)).toBe("/investor/welcome");
  expect(welcomeRedirect(false, "")).toBeNull();
});

test("The direct-link listing remains reachable for investors", () => {
  expect(welcomeRedirect(true, "#shared")).toBeNull();
});