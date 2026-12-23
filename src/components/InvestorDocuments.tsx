import { notifyActivity } from "@/lib/notifyActivity";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Download } from "lucide-react";
import { documentDownloadFilename, downloadBlob, isDownloadDocument, isPdf, pdfFilename } from "@/lib/document-download";
import { checkDocumentAccess, clearDocumentCache, fetchBlob, preloadDocs } from "@/lib/document-cache";
import { supabase } from "@/integrations/supabase/client";
import { usePortalUser as useAuth } from "@/components/admin/UserPreviewBoundary";
import { isUserPreview } from "@/lib/admin-preview";
import { PortalNav, usePortalAccess } from "@/components/PortalNav";
import { useLiveRefresh } from "@/hooks/useLiveRefresh";
import { ZoomFrame } from "@/components/ZoomFrame";
import { DocsTree, type DocFile } from "@/components/DocsTree";
import { DownloadStatus, type DownloadStatusValue } from "@/components/DownloadStatus";
import { DocumentDownloadCard } from "@/components/DocumentDownloadCard";

const teal = "var(--ef-teal)";
const amber = "var(--ef-amber)";
const pearl = "var(--ef-pearl)";

/** Documents (Data Room) page: viewer full width, folders in the shared slide-out menu. */
export function InvestorDocuments() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedProfile = searchParams.get("profile") ?? undefined;
  const selectedFolder = searchParams.get("folder") ?? undefined;
  const { user } = useAuth();
  const access = usePortalAccess();
  const activeProfile = useRef<string | null>(null);
  const [preview, setPreview] = useState<{ name: string; url: string; mime: string } | null>(null);
  const [htmlDoc, setHtmlDoc] = useState<string | null>(null);
  const [activeFileId, setActiveFileId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [max, setMax] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMax(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [download, setDownload] = useState<{ blob: Blob; name: string } | null>(null);
  const [pendingDownload, setPendingDownload] = useState<string | null>(null);
  const [downloadStatus, setDownloadStatus] = useState<DownloadStatusValue | null>(null);
  const openSeq = useRef(0);
  const urlRef = useRef<string | null>(null);
  const pdfBlob = useRef<Blob | null>(null);
  const initial = useRef(new URLSearchParams(window.location.search));

  const revoke = useCallback(() => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    pdfBlob.current = null;
  }, []);

  const openFile = useCallback(async (profileId: string, f: DocFile) => {
    const run = ++openSeq.current;
    const downloadable = isDownloadDocument(f);
    const filename = downloadable ? documentDownloadFilename(f) : f.name;
    activeProfile.current = profileId;
    setActiveFileId(f.id);
    setHtmlDoc(null);
    setPreview(null);
    setDownload(null);
    setPendingDownload(downloadable ? filename : null);
    setError(null);
    setProgress(downloadable ? `Downloading ${filename}…` : null);
    setNotice(null);
    setDownloadStatus(downloadable ? { name: filename, phase: "downloading" } : null);
    revoke();
    if (user && !isUserPreview) { notifyActivity("document", f.id, f.name); void supabase.from("content_views").insert({ user_id: user.id, content_type: "document", item_id: f.id, item_name: f.name }); }
    setLoading(true);
    try {
      const blob = await fetchBlob(profileId, f, (mb, percent) => {
        if (run === openSeq.current) setProgress(`${downloadable ? "Downloading" : "Opening"} ${filename}… ${mb.toFixed(1)} MB`);
        if (downloadable && run === openSeq.current) setDownloadStatus((status) => status ? { ...status, percent, detail: `${mb.toFixed(1)} MB received` } : null);
      });
      if (run !== openSeq.current) return;
      const mime = blob.type || f.mimeType;
      if (mime.startsWith("text/html") || /\.html?$/i.test(f.name)) {
        setHtmlDoc(await blob.text());
        setPreview({ name: f.name, url: "", mime: "text/html" });
        return;
      }
      if (downloadable || isDownloadDocument({ name: f.name, mimeType: mime })) {
        const downloadName = documentDownloadFilename({ name: f.name, mimeType: mime });
        setDownload({ blob, name: downloadName });
        downloadBlob(blob, downloadName);
        setNotice(`Download started: ${downloadName}`);
        setDownloadStatus({ name: downloadName, phase: "started" });
        return;
      }
      const u = URL.createObjectURL(blob);
      urlRef.current = u;
      pdfBlob.current = isPdf({ name: f.name, mimeType: mime }) ? blob : null;
      setPreview({ name: f.name, url: u, mime });
    } catch (e) {
      if (run === openSeq.current) {
        setNotice(null);
        setError(e instanceof Error && e.message ? e.message : "Could not open this document.");
        if (downloadable) setDownloadStatus((status) => status ? { name: filename, phase: "error", detail: e instanceof Error ? e.message : "Please try again." } : null);
      }
    } finally {
      if (run === openSeq.current) { setLoading(false); setProgress(null); setPendingDownload(null); }
    }
  }, [user, revoke]);

  const clearViewer = useCallback(() => {
    ++openSeq.current;
    revoke();
    clearDocumentCache();
    setPreview(null); setHtmlDoc(null); setDownload(null); setMax(false);
    setActiveFileId(null); setLoading(false); setProgress(null); setNotice(null);
    setDownloadStatus(null);
    setPendingDownload(null);
  }, [revoke]);
  useLiveRefresh(async () => {
    if (!activeProfile.current || !activeFileId) return;
    const res = await checkDocumentAccess(activeProfile.current, activeFileId).catch(() => null);
    if (res && !res.ok && res.status < 500) { clearViewer(); setError("This document is no longer available. Your access may have changed."); }
  }, Boolean(user && activeFileId));
  const lastRevision = useRef(access.revision);
  useEffect(() => {
    // Keep portal-preloaded files on first render; a real access revision still clears everything.
    if (lastRevision.current === access.revision) return;
    lastRevision.current = access.revision;
    clearViewer();
  }, [access.revision, clearViewer]);

  useEffect(() => {
    const p = initial.current;
    const profile = p.get("profile"), file = p.get("file");
    if (profile && file) void openFile(profile, { id: file, name: p.get("name") ?? "Document", mimeType: p.get("mime") ?? "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => revoke(), [revoke]);

  const pdfOpen = Boolean(preview && preview.mime !== "text/html" && isPdf({ name: preview.name, mimeType: preview.mime }));
  const canMax = Boolean(preview && (preview.mime === "text/html" || pdfOpen));
  const downloadPdf = () => { if (preview && pdfBlob.current) downloadBlob(pdfBlob.current, pdfFilename(preview.name)); };
  const pill = { background: amber, color: teal, border: "none", borderRadius: 999, cursor: "pointer", fontWeight: 700 } as const;

  const label = { fontFamily: "'JetBrains Mono', monospace", fontSize: 11, letterSpacing: "0.12em", textTransform: "uppercase" as const };

  return (
    <div onContextMenu={(e) => e.preventDefault()} style={{ height: "100vh", background: teal, color: pearl, fontFamily: "'General Sans', Arial, sans-serif", display: "flex", flexDirection: "column" }}>
      <DownloadStatus status={downloadStatus} onClose={() => setDownloadStatus(null)} />
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "20px clamp(16px,4vw,56px)", borderBottom: "1px solid rgba(238,234,226,0.12)", flexWrap: "wrap", gap: 12 }}>
        <Link to="/" style={{ fontFamily: "'Cabinet Grotesk', Arial, sans-serif", fontWeight: 500, fontSize: 18, color: pearl, textDecoration: "none" }}>
          energyforward<span style={{ color: amber }}>.</span>
        </Link>
        <PortalNav current="documents" />
      </header>

      <div style={{ padding: "16px clamp(16px,4vw,56px)", borderBottom: "1px solid rgba(238,234,226,0.12)" }}>
        <h1 style={{ fontFamily: "'Cabinet Grotesk', Arial, sans-serif", fontWeight: 500, fontSize: 22, margin: "0 0 4px", color: pearl }}>Documents (Data Room)</h1>
        <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: pearl, opacity: 0.8 }}>The data room holds narrative documents, memos, financial models and other due diligence materials.</p>
      </div>

      <div style={{ flex: 1, minHeight: 0, display: "flex" }}>
      <aside style={{ width: "30%", minWidth: 220, borderRight: "1px solid rgba(238,234,226,0.12)", overflowY: "auto", padding: "12px 10px" }}>
        <div style={{ ...label, color: amber, fontSize: 10, padding: "0 0 8px 6px" }}>Document repository</div>
        {(selectedProfile || selectedFolder) && <Button variant="ghost" size="sm" onClick={() => setSearchParams({})}><ArrowLeft />All folders</Button>}
        <DocsTree key={`${access.revision}:${selectedProfile ?? ""}:${selectedFolder ?? ""}`} initialProfileId={selectedProfile} initialFolderId={selectedFolder} onOpenFile={openFile} activeFileId={activeFileId} onFiles={preloadDocs} />
      </aside>
      <main style={{ flex: 1, minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column" }}>
        {error && <div style={{ padding: 16, fontSize: 13, color: "#f4b5a3" }}>{error}</div>}
        {preview ? (
          <>
            <div style={{ padding: "8px 16px", ...label, color: amber, borderBottom: "1px solid rgba(238,234,226,0.12)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px 12px", flexWrap: "wrap" }}>
              <span style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", minWidth: 0, overflowWrap: "anywhere" }}>
                <span>{preview.name}</span>
              </span>
              <span style={{ display: "flex", gap: 8, flexWrap: "wrap", marginLeft: "auto" }}>
                {pdfOpen && <button type="button" onClick={downloadPdf} style={{ ...label, ...pill, padding: "6px 14px", display: "inline-flex", alignItems: "center", gap: 6 }}><Download size={13} />Download</button>}
                {canMax && <button type="button" onClick={() => setMax(true)} style={{ ...label, ...pill, padding: "6px 14px" }}>Maximize</button>}
              </span>
            </div>
            {max && canMax && (preview.mime !== "text/html" || htmlDoc !== null) && (
              <div style={{ position: "fixed", inset: 0, zIndex: 200, background: "#fff" }}>
                {pdfOpen
                  ? <iframe title={preview.name} src={`${preview.url}#toolbar=0&navpanes=0&view=FitH`} style={{ width: "100%", height: "100%", border: "none" }} />
                  : <iframe title={preview.name} srcDoc={htmlDoc ?? ""} sandbox="allow-scripts" style={{ width: "100%", height: "100%", border: "none" }} />}
                <span style={{ position: "fixed", top: 16, right: 16, zIndex: 201, display: "flex", gap: 8 }}>
                  {pdfOpen && <button type="button" onClick={downloadPdf} style={{ ...label, ...pill, padding: "10px 18px", display: "inline-flex", alignItems: "center", gap: 6, boxShadow: "0 4px 18px rgba(0,0,0,0.35)" }}><Download size={14} />Download</button>}
                  <button type="button" onClick={() => setMax(false)} style={{ ...label, ...pill, padding: "10px 18px", boxShadow: "0 4px 18px rgba(0,0,0,0.35)" }}>Exit ✕</button>
                </span>
              </div>
            )}
            <div style={{ flex: 1, minHeight: 0, background: "var(--ef-teal-3)", display: "flex", flexDirection: "column" }}>
              <ZoomFrame resetKey={preview.name}>
                {preview.mime === "text/html" && htmlDoc !== null ? (
                  <iframe title={preview.name} srcDoc={htmlDoc} sandbox="allow-scripts" style={{ width: "100%", height: "100%", border: "none", background: "#fff" }} />
                ) : preview.mime.startsWith("image/") ? (
                  <img src={preview.url} alt={preview.name} draggable={false} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                ) : preview.mime.startsWith("video/") ? (
                  <video src={preview.url} controls controlsList="nodownload noplaybackrate" disablePictureInPicture style={{ width: "100%", height: "100%", background: "#000" }} />
                ) : preview.mime.startsWith("audio/") ? (
                  <audio src={preview.url} controls controlsList="nodownload" style={{ width: "100%", marginTop: 24 }} />
                ) : (
                  <iframe title={preview.name} src={`${preview.url}#toolbar=0&navpanes=0&view=FitH`} style={{ width: "100%", height: "100%", border: "none", background: "#fff" }} />
                )}
              </ZoomFrame>
            </div>
          </>
        ) : download || (loading && pendingDownload) ? (
          <div style={{ margin: "auto", padding: 24, width: "100%" }}>
            <DocumentDownloadCard name={download?.name ?? pendingDownload ?? "Document"} loading={loading} onDownloadAgain={download ? () => downloadBlob(download.blob, download.name) : undefined} />
          </div>
        ) : (
          <div style={{ margin: "auto", textAlign: "center", maxWidth: 440, padding: 24 }}>
            <div style={{ ...label, color: amber, marginBottom: 8 }}>{loading ? (progress ?? "Opening…") : notice ?? "View only"}</div>

          </div>
        )}
        <div style={{ padding: "10px 16px", fontSize: 11, opacity: 0.6, borderTop: "1px solid rgba(238,234,226,0.12)" }}>
          Confidential — do not share. For additional access, use the Contact Us page.
        </div>
      </main>
      </div>
    </div>
  );
}
