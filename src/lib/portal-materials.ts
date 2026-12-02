import { supabase } from "@/integrations/supabase/client";
import { previewUrl } from "@/lib/admin-preview";
import { preloadDocs } from "@/lib/document-cache";

/** Protected materials shown inside the Investor portal page; loaded only through the authenticated functions. */
type PortalDocument = { id: string; name: string; mimeType: string; children?: PortalDocument[] };
export type PortalMaterials = {
  tours: { id: string; name: string; description: string }[];
  videos: { id: string; name: string; description: string }[];
  rooms: { id: string; name: string; description: string; files: PortalDocument[] }[];
};

const base = `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1`;

async function call(fn: string, qs: string, init?: RequestInit) {
  const { data } = await supabase.auth.getSession();
  const send = () => fetch(previewUrl(`${base}/${fn}${qs}`), {
    ...init,
    headers: {
      ...(init?.headers ?? {}),
      Authorization: `Bearer ${data.session?.access_token ?? ""}`,
      apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string,
    },
  });
  let res = await send();
  // A busy shared folder answers 5xx: try once more before leaving a section empty.
  if (res.status >= 500) { await new Promise((r) => setTimeout(r, 900)); res = await send(); }
  return res.ok ? res.json().catch(() => ({})) : {};
}

const text = (v: unknown) => (typeof v === "string" ? v : "");
type Row = Record<string, unknown>;
const items = (rows: unknown) => (Array.isArray(rows) ? (rows as Row[]) : []).map((r) => ({ id: text(r.id), name: text(r.name), description: text(r.description) })).filter((r) => r.id);

/** Lists exactly what this person was given in each section; a section without access stays empty. */
export async function loadPortalMaterials(access: { project: boolean; videos: boolean; documents: boolean }): Promise<PortalMaterials> {
  const none = Promise.resolve({} as Row);
  const [pages, videos, profiles] = await Promise.all([
    access.project ? call("project-pages", "?action=mine").catch(() => ({})) : none,
    access.videos ? call("investor-videos", "?action=mine").catch(() => ({})) : none,
    access.documents
      ? call("investor-drive", "", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "profiles" }) }).catch(() => ({}))
      : none,
  ]);
  const rooms = await Promise.all(items((profiles as Row).profiles).map(async (p) => {
    const body = await call("investor-drive", `?${new URLSearchParams({ action: "list", profile_id: p.id })}`).catch(() => ({}));
    const files: PortalDocument[] = (Array.isArray((body as Row).files) ? ((body as Row).files as Row[]) : [])
      .map((f) => ({ id: text(f.id), name: text(f.name), mimeType: text(f.mimeType) })).filter((f) => f.id);
    await Promise.all(files.filter((f) => f.mimeType === "application/vnd.google-apps.folder").map(async (folder) => {
      const children = await call("investor-drive", `?${new URLSearchParams({ action: "list", profile_id: p.id, folder_id: folder.id })}`).catch(() => ({}));
      folder.children = (Array.isArray((children as Row).files) ? ((children as Row).files as Row[]) : [])
        .map((f) => ({ id: text(f.id), name: text(f.name), mimeType: text(f.mimeType) })).filter((f) => f.id);
    }));
    return { ...p, files };
  }));
  const materials = { tours: items((pages as Row).pages), videos: items((videos as Row).videos), rooms };
  // The story is already visible while these small spreadsheets prepare in the background.
  preloadDocs(rooms.flatMap((room) => [
    ...room.files.filter((f) => f.mimeType !== "application/vnd.google-apps.folder"),
    ...room.files.flatMap((f) => f.children ?? []),
  ].map((f) => ({ ...f, profileId: room.id }))), { spreadsheetsOnly: true, limit: 8 });
  return materials;
}
