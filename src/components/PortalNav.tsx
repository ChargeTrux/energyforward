import { useQuery } from "@tanstack/react-query";
import { ACCESS_REFRESH_MS, accessRevision } from "@/lib/portal-access-policy";
import { Link, useLocation } from "react-router-dom";
import { inPortal, portalKindOf, portalLabel, type PortalKind } from "@/lib/portal-kind";
import { supabase } from "@/integrations/supabase/client";
import { usePortalUser as useAuth } from "@/components/admin/UserPreviewBoundary";
import { exitUserPreview, isUserPreview } from "@/lib/admin-preview";

export type DirectLink = { slug: string; item_type: string; item_name: string; expires_at: string | null };

export type PortalAccess = {
  admin: boolean;
  investor: boolean;
  customer: boolean;
  videos: boolean;
  project: boolean;
  documents: boolean;
  links: DirectLink[];
  ready?: boolean;
  revision?: string;
};

const NONE: PortalAccess = { admin: false, investor: false, customer: false, videos: false, project: false, documents: false, links: [] };

/** Active direct (share) links granted to this person; read-only lookup, safe in admin preview. */
export async function fetchDirectLinks(userId: string | null): Promise<DirectLink[]> {
  // Omit _target for the signed-in person: a GET request would send the text "null", which is not a valid id.
  const args = userId ? { _target: userId } : {};
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase.rpc as any)("my_direct_links", args, { get: true });
  if (error) throw error;
  return ((data ?? []) as DirectLink[]).map((l) => ({ ...l, item_name: niceLinkName(l.item_name) }));
}

/** Where a section tab should go when the person only has direct links of that kind. */
export function sectionLinkTarget(links: DirectLink[], kind: "project" | "video" | "document", portal: PortalKind = "investor"): string | null {
  const mine = links.filter((l) => l.item_type === kind);
  if (!mine.length) return null;
  return mine.length === 1 ? `/share/${mine[0].slug}` : `/${portal}/welcome#shared`;
}

export function niceLinkName(name: string) {
  return name.replace(/^\s*\d+[\s._-]*/, "").replace(/\.(html?|pdf|mp4|mov|xlsx?|docx?)$/i, "").trim() || name;
}

/** What sections this person may see. Only sections they were granted are shown. */
export function usePortalAccess() {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ["portal-access", user?.id, isUserPreview],
    enabled: Boolean(user),
    staleTime: 0,
    refetchInterval: ACCESS_REFRESH_MS,
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: "always",
    retry: 1,
    queryFn: async (): Promise<PortalAccess> => {
      if (!user) return NONE;
      const [{ data: r, error: re }, { data: d, error: de }, { data: v, error: ve }, { data: pp, error: pe }, { data: items, error: ie }, { data: profile, error: profileError }, links] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", user.id),
      supabase.from("investor_profile_access").select("profile_id").eq("user_id", user.id),
      supabase.from("investor_video_access").select("file_id").eq("user_id", user.id),
      supabase.from("project_page_access").select("file_id").eq("user_id", user.id),
      supabase.from("investor_document_access").select("profile_id,item_id,is_folder").eq("user_id", user.id),
      supabase.from("profiles").select("is_active").eq("user_id", user.id).maybeSingle(),
      fetchDirectLinks(isUserPreview ? user.id : null),
    ]);
      if (re || de || ve || pe || ie || profileError) throw new Error("Could not verify current access");
      if (!profile?.is_active) return { ...NONE, ready: true, revision: "inactive" };
      const roles = new Set((r ?? []).map((x) => x.role as string));
      const admin = roles.has("admin");
      return {
        admin,
        investor: admin || roles.has("investor"),
        customer: admin || roles.has("customer"),
        videos: admin || roles.has("video") || (v ?? []).length > 0,
        project: admin || roles.has("project") || (pp ?? []).length > 0,
        documents: admin || (d ?? []).length > 0,
        links,
        ready: true,
        revision: accessRevision([r ?? [], d ?? [], v ?? [], pp ?? [], items ?? [], links]),
      };
    },
  });
  if (!user) return NONE;
  // A failed re-check keeps the last verified access; only a successful answer can change it.
  if (query.isError) return query.data ?? { ...NONE, ready: true, revision: "unverified" };
  return query.data ?? NONE;
}

type Current = "home" | "videos" | "project" | "documents" | "shared";
const pearl = "var(--ef-pearl)";
const amber = "var(--ef-amber)";
const link = { color: pearl, opacity: 0.75, textDecoration: "none" };

export function PortalNav({ current, singleRow = false }: { current: Current; singleRow?: boolean }) {
  const a = usePortalAccess();
  const portal = portalKindOf(useLocation().pathname);
  const other: PortalKind = portal === "investor" ? "customer" : "investor";
  // A section tab shows when the section is granted, or when a direct link of that kind exists.
  const item = (key: Current, to: string, label: string, show: boolean, kind: "project" | "video" | "document") => {
    const target = show ? inPortal(portal, to) : sectionLinkTarget(a.links, kind, portal);
    if (!target) return null;
    return key === current
      ? <span key={key} style={{ color: amber }}>{label}</span>
      : <Link key={key} to={target} style={link}>{label}</Link>;
  };
  return (
    <nav style={{ display: "flex", gap: singleRow ? 20 : 28, fontFamily: singleRow ? "Arial, Helvetica, sans-serif" : "'JetBrains Mono', ui-monospace, monospace", fontSize: singleRow ? 12 : 11, letterSpacing: singleRow ? 0 : "0.18em", textTransform: "uppercase", alignItems: "center", flexWrap: singleRow ? "nowrap" : "wrap", justifyContent: singleRow ? "center" : "flex-end", marginLeft: "auto", width: singleRow ? "max-content" : undefined }}>
      {a[portal] || !(a.project || a.videos || a.documents || a.links.length)
        ? <a href="/?public=1" style={link}>Home</a>
        : current === "home" ? <span style={{ color: amber }}>Home</span> : <Link to={`/${portal}/welcome`} style={link}>Home</Link>}
      {a[portal] && <Link to={`/${portal}`} style={link}>{portalLabel(portal)} portal</Link>}
      {a[other] && <Link to={`/${other}`} style={link}>{portalLabel(other)} portal</Link>}
      {item("project", "/investor/project", "Project 3D Demo", a.project, "project")}
      {item("videos", "/investor/videos", "Videos", a.videos, "video")}
      {item("documents", "/investor/documents", "Documents (Data Room)", a.documents, "document")}
      {a.admin && <Link to="/admin" style={link}>Admin</Link>}
      {isUserPreview ? <a href="/admin" style={link} onClick={(e) => { e.preventDefault(); exitUserPreview(); }}>Exit preview</a> : <Link to="/signout" style={link}>Sign out</Link>}
    </nav>
  );
}

/** Full-screen notice for signed-in people who lack access to a section. */
export function NoAccessScreen() {
  const name = portalLabel(portalKindOf(useLocation().pathname)).toLowerCase();
  return (
    <div style={{ minHeight: "100vh", background: "var(--ef-teal)", color: pearl, fontFamily: "'General Sans', Arial, sans-serif", display: "flex", flexDirection: "column" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "20px clamp(16px,4vw,56px)", borderBottom: "1px solid rgba(238,234,226,0.12)" }}>
        <a href="/?public=1" style={{ fontFamily: "'Cabinet Grotesk', Arial, sans-serif", fontWeight: 500, fontSize: 18, color: pearl, textDecoration: "none" }}>energyforward<span style={{ color: amber }}>.</span></a>
        <nav style={{ display: "flex", gap: 28, fontFamily: "'JetBrains Mono', monospace", fontSize: 11, letterSpacing: "0.18em", textTransform: "uppercase" }}>
          <a href="/?public=1" style={link}>Home</a>
          <Link to="/signout" style={link}>Sign out</Link>
        </nav>
      </header>
      <main style={{ flex: 1, display: "grid", placeItems: "center", padding: 24 }}>
        <div style={{ maxWidth: 560, textAlign: "center", border: `1px solid ${amber}`, borderRadius: 12, padding: "32px 28px" }}>
          <div style={{ color: amber, fontFamily: "'JetBrains Mono', monospace", fontSize: 11, letterSpacing: "0.18em", textTransform: "uppercase", marginBottom: 12 }}>Access needed</div>
          <p style={{ fontSize: 18, lineHeight: 1.5, margin: 0 }}>
            You're not authorized to access the {name} portal or {name} materials. Please reach out to the EnergyForward team to update your access.
          </p>
        </div>
      </main>
    </div>
  );
}
