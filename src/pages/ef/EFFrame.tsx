import { useEffect, useRef } from "react";
import { PortalDrawer } from "@/components/PortalDrawer";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { fetchPage } from "@/pages/ProjectRun";
import { loadPortalMaterials, type PortalMaterials } from "@/lib/portal-materials";
import { isPortalMaterialPath } from "@/lib/portal-material-path";
import { inPortal, portalLabel, type PortalKind } from "@/lib/portal-kind";
import { notifyActivity } from "@/lib/notifyActivity";
import { PlayCircle } from "lucide-react";
import { usePortalUser as useAuth } from "@/components/admin/UserPreviewBoundary";
import { isUserPreview } from "@/lib/admin-preview";
import { supabase } from "@/integrations/supabase/client";
import { usePortalAccess, PortalNav } from "@/components/PortalNav";
import "./InvestorPortalMenu.css";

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
const PORTAL_PAGE = "/ef-assets/series-a";
const PORTAL_PAGE_FILES = [
  `${PORTAL_PAGE}/index.html`,
  `${PORTAL_PAGE}/css/site.css?v=18`,
  `${PORTAL_PAGE}/css/viz.css?v=16`,
  `${PORTAL_PAGE}/js/data.js?v=18`,
  `${PORTAL_PAGE}/js/app.js?v=21`,
  `${PORTAL_PAGE}/assets/img/film-la-night-highway.webp`,
];

/** The Investor and Customer portals show the same story page; each opens only for people given that portal. */
const StoryPortal = ({ kind }: { kind: PortalKind }) => {
  const { user, loading } = useAuth();
  const access = usePortalAccess();
  const navigate = useNavigate();
  const materials = useRef<{ key: string; load: Promise<PortalMaterials> } | null>(null);
  const userId = user?.id;
  const { ready, revision, project, videos, documents } = access;
  const allowed = access[kind];

  // The page inside the frame gets its 3D tours, videos and documents only through this bridge,
  // which uses the same signed-in, permission-checked requests as the material pages.
  useEffect(() => {
    if (!userId || !ready || !allowed) return;
    const key = `${userId}:${revision}`;
    const materialsNow = () => {
      if (materials.current?.key !== key) materials.current = { key, load: loadPortalMaterials({ project, videos, documents }) };
      return materials.current.load;
    };
    void materialsNow();
    const seen = new Set<string>();
    const bridge = {
      access: { project, videos, documents },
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
      // The page writes its links for the Investor portal; they open the same page in this portal.
      open: (path: unknown) => { if (isPortalMaterialPath(path)) navigate(inPortal(kind, path)); },
    };
    (window as unknown as { EF_PORTAL?: typeof bridge }).EF_PORTAL = bridge;
    window.dispatchEvent(new Event("ef-portal-ready"));
    return () => { delete (window as unknown as { EF_PORTAL?: typeof bridge }).EF_PORTAL; };
  }, [userId, ready, revision, allowed, kind, project, videos, documents, navigate]);

  // Fetch the page's own files while sign-in and access are still being checked, so the frame opens from the browser cache.
  useEffect(() => {
    const links = PORTAL_PAGE_FILES.map((href) => {
      const link = document.createElement("link");
      const path = href.split("?")[0];
      link.rel = path.endsWith(".html") ? "prefetch" : "preload";
      if (path.endsWith(".css")) link.as = "style";
      else if (path.endsWith(".js")) link.as = "script";
      else if (/\.(webp|png|jpe?g)$/.test(path)) link.as = "image";
      link.href = href;
      document.head.appendChild(link);
      return link;
    });
    return () => links.forEach((link) => link.remove());
  }, []);

  if (loading || (user && !access.ready)) return <div className="min-h-screen grid place-items-center">Loading…</div>;
  if (!user) return <Navigate to="/?login=1" replace />;
  if (!allowed) return <Navigate to="/investor/welcome" replace />;

  return <>
    <EFFrame key={access.revision} src="/ef-assets/series-a/index.html" title={`EnergyForward · ${portalLabel(kind)} portal`} />
    <PortalDrawer />
    <div className="investor-bottom-menu">
      <PortalNav current="home" singleRow />
    </div>
  </>;
};
export const InvestorPortal = () => <StoryPortal kind="investor" />;
export const CustomerPortal = () => <StoryPortal kind="customer" />;
export const ContactPage = () => <EFFrame src="/ef-assets/site/contact/index.html" title="energyforward · contact" />;