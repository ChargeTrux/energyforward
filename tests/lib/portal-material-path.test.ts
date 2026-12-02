import { test, expect } from "bun:test";
import { isPortalMaterialPath } from "../../src/lib/portal-material-path";

test("the Investor portal page may open only the protected material pages", () => {
  expect(isPortalMaterialPath("/investor/videos?video=abc")).toBe(true);
  expect(isPortalMaterialPath("/investor/documents?profile=p&file=f")).toBe(true);
  expect(isPortalMaterialPath("/investor/project")).toBe(true);
});

test("outside addresses, Drive links and other pages are refused", () => {
  expect(isPortalMaterialPath("https://drive.google.com/file/d/x")).toBe(false);
  expect(isPortalMaterialPath("//evil.example/investor/videos")).toBe(false);
  expect(isPortalMaterialPath("/admin")).toBe(false);
  expect(isPortalMaterialPath("/investor/videos#x")).toBe(false);
});
