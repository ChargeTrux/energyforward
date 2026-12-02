import { useEffect, useRef, useState } from "react";
import { PortalDrawer } from "@/components/PortalDrawer";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { fetchPage } from "@/pages/ProjectRun";
import { loadPortalMaterials, type PortalMaterials } from "@/lib/portal-materials";
import { isPortalMaterialPath } from "@/lib/portal-material-path";
import { notifyActivity } from "@/lib/notifyActivity";
import { PlayCircle } from "lucide-react";
import { usePortalUser as useAuth } from "@/components/admin/UserPreviewBoundary";
import { isUserPreview } from "@/lib/admin-preview";
import { supabase } from "@/integrations/supabase/client";
import { usePortalAccess, PortalNav } from "@/components/PortalNav";

export function EFFrame({ src, title }: { src: string; title: string }) {
  useEffect(() => {
    document.title = title;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
    };
  }, [title]);

  return (
    <iframe
      src={src}
      title={title}
      allow="fullscreen; autoplay"
      allowFullScreen
      style={{
        position: "fixed",
        inset: isUserPreview ? "64px 0 0" : 0,
        width: "100vw",
        height: isUserPreview ? "calc(100vh - 64px)" : "100vh",
        border: 0,
        background: "var(--ef-teal)",
        zIndex: 40,
      }}
    />
  );
}

export const LandingStealth = () => <EFFrame src="/ef-assets/site/index.html" title="energyforward · in stealth" />;
export const CustomerPortal = () => <EFFrame src="/ef-assets/site/customer/index.html" title="energyforward · customer portal" />;
export const InvestorPortal = () => {
  const { user, loading } = useAuth();
  const access = usePortalAccess();
  const [destination, setDestination] = useState<"investor" | "video" | "project" | "home" | null>(null);
  const [hasProject, setHasProject] = useState(false);
  const navigate = useNavigate();
  const materials = useRef<{ key: string; load: Promise<PortalMaterials> } | null>(null);
  const userId = user?.id;
  const { ready, revision, investor, project, videos, documents } = access;

  // The page inside the frame gets its 3D tours, videos and documents only through this bridge,
  // which uses the same signed-in, permission-checked requests as the material pages.
  useEffect(() => {
    if (!userId || !ready || !investor) return;
    const key = `${userId}:${revision}`;
    const materialsNow = () => {
      if (materials.current?.key !== key) materials.current = { key, load: loadPortalMaterials({ project, videos, documents }) };
      return materials.current.load;
    };
    void materialsNow();
    const seen = new Set<string>();
    const bridge = {
      materials: materialsNow,
      tourHtml: async (id: string, name: string) => {
        const html = await fetchPage(id);
        if (!isUserPreview && !seen.has(id)) {
          seen.add(id);
          notifyActivity("project", id, name);
          void supabase.from("content_views").insert({ user_id: userId, content_type: "project", item_id: id, item_name: name });
        }
        return html;
      },
      open: (path: unknown) => { if (isPortalMaterialPath(path)) navigate(path); },
    };
    (window as unknown as { EF_PORTAL?: typeof bridge }).EF_PORTAL = bridge;
    return () => { delete (window as unknown as { EF_PORTAL?: typeof bridge }).EF_PORTAL; };
  }, [userId, ready, revision, investor, project, videos, documents, navigate]);

  useEffect(() => {
    if (loading) return;
    if (!user) { setDestination("home"); return; }
    supabase.from("user_roles").select("role").eq("user_id", user.id)
      .then(({ data }) => {
        const roles = new Set((data ?? []).map((row) => row.role as string));
        setHasProject(roles.has("admin") || roles.has("project"));
        setDestination(roles.has("admin") || roles.has("investor") ? "investor" : roles.has("video") ? "video" : roles.has("project") ? "project" : "home");
      });
  }, [user, loading]);

  if (loading || destination === null || (user && !access.ready)) return <div className="min-h-screen grid place-items-center">Loading…</div>;
  if (user && !access.investor) return <Navigate to="/investor/welcome" replace />;
  if (destination !== "investor") return <Navigate to={destination === "video" ? "/investor/videos" : destination === "project" ? "/investor/project" : user ? "/investor/welcome" : "/?login=1"} replace />;

  return <>
    <EFFrame key={access.revision} src="/ef-assets/series-a/index.html" title="EnergyForward · Investor portal" />
    <PortalDrawer />
    <div style={{ position: "fixed", bottom: 16, left: "50%", transform: "translateX(-50%)", zIndex: 90, background: "rgba(var(--ef-surface-rgb),0.92)", border: "1px solid rgba(232,177,74,0.5)", borderRadius: 999, padding: "10px 22px", boxShadow: "0 8px 24px rgba(0,0,0,0.35)", maxWidth: "calc(100vw - 24px)" }}>
      <PortalNav current="home" />
    </div>
  </>;
};
export const ContactPage = () => <EFFrame src="/ef-assets/site/contact/index.html" title="energyforward · contact" />;