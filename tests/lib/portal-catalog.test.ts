import { test, expect } from "bun:test";
import "../../public/ef-assets/series-a/js/portal-catalog.js";

type File = { id: string; name: string; mimeType: string; children?: File[] };
const catalog = (globalThis as unknown as { EFPortalCatalog: {
  selectTours: (pages: { id: string; name: string; description?: string }[]) => { id: string; pageId: string; title: string; description: string }[];
  roomSections: (rooms: { id: string; name: string; files: File[] }[]) => { profileId: string; folderId?: string; files: File[] }[];
  folderPath: (profile: string, folder?: string) => string;
  visibleAreas: (access?: { project: boolean; videos: boolean; documents: boolean }) => string[];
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

test("admin material access shows all three sections even before catalogs arrive", () => {
  expect(catalog.visibleAreas({ project: true, videos: true, documents: true })).toEqual(["story", "animations", "videos", "dataroom"]);
});

test("investors see only their enabled material sections", () => {
  expect(catalog.visibleAreas({ project: false, videos: true, documents: false })).toEqual(["story", "videos"]);
  expect(catalog.visibleAreas({ project: true, videos: false, documents: true })).toEqual(["story", "animations", "dataroom"]);
});

test("a standalone page has no material sections without verified portal access", () => {
  expect(catalog.visibleAreas()).toEqual(["story"]);
});

test("selected tours show the investor page's own titles and short descriptions, not the material's wording", () => {
  const pages = ["EnergyForward network", "Live Operations 50 Semi Fleet Example", "100 bus fleet", "Rideshare and AV depot"].map((name, i) => ({
    id: `material-${i}`, name, description: "Long material details. ".repeat(10),
  }));
  const tours = catalog.selectTours(pages);
  expect(tours.map((t) => t.pageId)).toEqual(pages.map((p) => p.id));
  expect(tours.map((t) => t.title)).toEqual(["The EnergyForward network", "50-semi fleet", "100-bus fleet", "Rideshare and AV depot"]);
  expect(tours.map((t) => t.description)).toEqual([
    "One day across the whole loop: EnergyHubs, EnergyTrux, EnergyPorts and the fleets they serve.",
    "A 50-truck port fleet charged in its own yard from an off-grid EnergyHub.",
    "A 100-bus transit yard charged overnight on delivered renewable power.",
    "A rideshare and autonomous vehicle depot charged in its charging windows.",
  ]);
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