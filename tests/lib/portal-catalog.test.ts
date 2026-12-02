import { test, expect } from "bun:test";
import "../../public/ef-assets/series-a/js/portal-catalog.js";

type File = { id: string; name: string; mimeType: string; children?: File[] };
const catalog = (globalThis as unknown as { EFPortalCatalog: {
  selectTours: (pages: { id: string; name: string; description?: string }[]) => { id: string; pageId: string; title: string; description: string }[];
  roomSections: (rooms: { id: string; name: string; files: File[] }[]) => { profileId: string; folderId?: string; files: File[] }[];
  folderPath: (profile: string, folder?: string) => string;
} }).EFPortalCatalog;

test("Investor animations include only network, 50 semi, 100 bus and rideshare/AV, once each", () => {
  const names = ["EnergyForward network", "Live Operations 50 Semi Fleet Example", "100 bus fleet", "Rideshare and AV depot", "200 semi fleet", "50 bus fleet", "Solar construction", "50 semi fleet duplicate"];
  const tours = catalog.selectTours(names.map((name, i) => ({ id: String(i), name })));
  expect(tours.map((t) => t.id)).toEqual(["network", "semi-fleet", "bus-fleet", "rideshare-av"]);
  expect(tours).toHaveLength(4);
  expect(tours.some((t) => ["4", "5", "6"].includes(t.pageId))).toBe(false);
});

test("missing authorized tours are not replaced by unrelated tours", () => {
  expect(catalog.selectTours([{ id: "200", name: "200 semi fleet" }, { id: "100", name: "100 bus fleet" }]).map((t) => t.pageId)).toEqual(["100"]);
});

test("selected tours retain their material metadata, including complete descriptions", () => {
  const pages = ["EnergyForward network", "Live Operations 50 Semi Fleet Example", "100 bus fleet", "Rideshare and AV depot"].map((name, i) => ({
    id: `material-${i}`, name, description: `Material ${i}\n${"Details from the configured material. ".repeat(10)}`,
  }));
  expect(catalog.selectTours(pages).map(({ pageId, title, description }) => ({ id: pageId, name: title, description }))).toEqual(pages);
  const updated = { ...pages[1], description: "Updated material details" };
  expect(catalog.selectTours([updated])[0]?.description).toBe(updated.description);
  expect(catalog.selectTours([{ id: "blank", name: "EnergyForward network" }])[0]?.description).toBe("");
});

test("all three root folders become distinct Data room sections with their own destinations", () => {
  const folders = ["01 Overview and key metrics", "02 Financials", "03 Legal"].map((name, i) => ({ id: `folder-${i + 1}`, name, mimeType: "application/vnd.google-apps.folder", children: [{ id: `file-${i + 1}`, name: "Read.pdf", mimeType: "application/pdf" }] }));
  const sections = catalog.roomSections([{ id: "profile", name: "Documents(Data Room)", files: folders }]);
  expect(sections.map((s) => s.folderId)).toEqual(["folder-1", "folder-2", "folder-3"]);
  expect(sections.map((s) => catalog.folderPath(s.profileId, s.folderId))).toEqual([
    "/investor/documents?profile=profile&folder=folder-1", "/investor/documents?profile=profile&folder=folder-2", "/investor/documents?profile=profile&folder=folder-3",
  ]);
  expect(sections.map((s) => s.files[0]?.id)).toEqual(["file-1", "file-2", "file-3"]);
});

test("an empty granted folder stays visible and unopened folders keep their own path", () => {
  const sections = catalog.roomSections([{ id: "p", name: "Room", files: [{ id: "empty", name: "Empty", mimeType: "application/vnd.google-apps.folder" }] }]);
  expect(sections).toHaveLength(1);
  expect(catalog.folderPath(sections[0].profileId, sections[0].folderId)).toBe("/investor/documents?profile=p&folder=empty");
});