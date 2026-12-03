import { expect, test } from "bun:test";
import { portalHomePath, signedInDestination, welcomeRedirect } from "../../src/lib/portal-home";
import { inPortal, portalKindOf } from "../../src/lib/portal-kind";
import { isPortalMaterialPath } from "../../src/lib/portal-material-path";

const none = { investor: false, customer: false };
const investor = { investor: true, customer: false };
const customer = { investor: false, customer: true };

test("Investor portal access makes the main Investor portal the sign-in destination", () => {
  expect(portalHomePath(true)).toBe("/investor");
  expect(welcomeRedirect("investor", investor, "")).toBe("/investor");
});

test("Without Investor portal access the material welcome URL stays the destination", () => {
  expect(portalHomePath(false)).toBe("/investor/welcome");
  expect(welcomeRedirect("investor", none, "")).toBeNull();
});

test("The direct-link listing remains reachable for investors", () => {
  expect(welcomeRedirect("investor", investor, "#shared")).toBeNull();
});

test("Customer portal access works the same way under the customer address", () => {
  expect(welcomeRedirect("customer", customer, "")).toBe("/customer");
  expect(welcomeRedirect("customer", customer, "#shared")).toBeNull();
  // A customer arriving through the investor welcome address is sent to the Customer portal.
  expect(welcomeRedirect("investor", customer, "")).toBe("/customer");
  expect(welcomeRedirect("investor", customer, "#shared")).toBe("/customer/welcome#shared");
});

test("People without Customer portal access never stay on the customer welcome page", () => {
  expect(welcomeRedirect("customer", investor, "")).toBe("/investor");
  expect(welcomeRedirect("customer", none, "")).toBe("/investor/welcome");
});

test("Sign-in sends customers to the Customer portal and investors to the Investor portal", () => {
  expect(signedInDestination(new Set(["customer"]), null)).toBe("/customer");
  expect(signedInDestination(new Set(["customer", "video", "project"]), null)).toBe("/customer");
  expect(signedInDestination(new Set(["investor", "customer"]), null)).toBe("/investor");
  expect(signedInDestination(new Set(["admin", "customer"]), null)).toBe("/admin");
  expect(signedInDestination(new Set(["video"]), null)).toBe("/investor/welcome");
  expect(signedInDestination(new Set(["video", "customer"]), "/investor/videos?video=1")).toBe("/investor/videos?video=1");
  expect(signedInDestination(new Set(), null)).toBeNull();
});

test("Customer portal pages mirror the investor addresses", () => {
  expect(portalKindOf("/customer/videos")).toBe("customer");
  expect(portalKindOf("/customers")).toBe("investor");
  expect(inPortal("customer", "/investor/documents?profile=a")).toBe("/customer/documents?profile=a");
  expect(inPortal("investor", "/customer")).toBe("/investor");
  expect(isPortalMaterialPath("/customer/project")).toBe(true);
  expect(isPortalMaterialPath("/admin")).toBe(false);
});
