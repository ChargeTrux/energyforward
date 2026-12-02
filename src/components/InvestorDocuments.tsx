import { notifyActivity } from "@/lib/notifyActivity";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { usePortalUser as useAuth } from "@/components/admin/UserPreviewBoundary";
import { isUserPreview, previewUrl } from "@/lib/admin-preview";
import { PortalNav, usePortalAccess } from "@/components/PortalNav";
import { useLiveRefresh } from "@/hooks/useLiveRefresh";
import { ZoomFrame } from "@/components/ZoomFrame";
import { DocsTree, type DocFile } from "@/components/DocsTree";

const teal = "var(--ef-teal)";
const amber = "var(--ef-amber)";
const pearl = "var(--ef-pearl)";
const FN_URL = `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/investor-drive`;
// Files already opened this visit reopen instantly (kept in memory only, cleared on sign-out/reload).
const blobCache = new Map<string, Blob>();
// In-flight downloads, shared between background preloading and clicks (no duplicate requests).
const inflight = new Map<string, Promise<Blob>>();
const isSheetFile = (f: { name: string; mimeType: string }) =>
  /spreadsheet|ms-excel|text\/csv/i.test(f.mimeType) || /\.(xlsx|xlsm|xls|csv)$/i.test(f.name);

function fetchBlob(profileId: string, f: { id: string; name: string; mimeType: string }, onProgress?: (mb: number) => void): Promise<Blob> {
  const hit = blobCache.get(f.id);
  if (hit) return callFn(`?${new URLSearchParams({ action: "file", mode: "check", profile_id: profileId, file_id: f.id })}`).then((res) => {
    if (!res.ok) { blobCache.delete(f.id); throw new Error("This document is no longer available."); }
    return hit;
  });
  const running = inflight.get(f.id);
  if (running) return running;
  const p = (async () => {
    const qs = new URLSearchParams({ action: "file", profile_id: profileId, file_id: f.id, mime: f.mimeType });
    const res = await callFn(`?${qs}`);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error ?? "Could not open this document.");
    }
    const type = res.headers.get("Content-Type") ?? "";
    const reader = res.body?.getReader();
    let blob: Blob;
    if (reader) {
      const chunks: Uint8Array[] = [];
      let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        got += value.length;
        onProgress?.(got / 1048576);
      }
      blob = new Blob(chunks as BlobPart[], { type });
    } else blob = await res.blob();
    if (blob.size < 15 * 1048576) {
      blobCache.set(f.id, blob);
      if (blobCache.size > 24) blobCache.delete(blobCache.keys().next().value as string);
    }
    return blob;
  })().finally(() => inflight.delete(f.id));
  inflight.set(f.id, p);
  return p;
}

/** Quietly download small documents and spreadsheets ahead of time so clicking them opens instantly. */
export function preloadDocs(items: { profileId: string; id: string; name: string; mimeType: string; size?: string | number }[]) {
  const files = items.filter((f) => f.mimeType !== "application/vnd.google-apps.folder");
  if (files.some(isSheetFile)) sheetWorker();
  const queue = files
    .filter((f) => isSheetFile(f) || /pdf|html|google-apps\.(document|presentation)/i.test(f.mimeType) || /\.(pdf|html?)$/i.test(f.name))
    .filter((f) => !f.size || Number(f.size) <= 8 * 1048576)
    .filter((f) => !blobCache.has(f.id) && !inflight.has(f.id))
    .slice(0, 20);
  let i = 0;
  const next = (): Promise<void> | undefined => {
    const f = queue[i++];
    if (!f) return;
    return fetchBlob(f.profileId, f)
      .then((blob) => {
        // Spreadsheets are also read ahead, one at a time, so a click shows them straight away.
        if (isSheetFile(f)) backgroundParse = backgroundParse.then(() => readSheet(f.id, blob)).then(() => undefined, () => undefined);
      })
      .catch(() => undefined)
      .then(() => next());
  };
  for (let k = 0; k < 3; k++) void next();
}

async function callFn(path: string) {
  const { data } = await supabase.auth.getSession();
  return fetch(previewUrl(`${FN_URL}${path}`), {
    headers: {
      Authorization: `Bearer ${data.session?.access_token ?? ""}`,
      apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string,
    },
  });
}

type SheetResult = {
  sheets: { name: string; html: string; truncated: boolean; totalRows: number; totalCols: number }[];
  maxRows: number;
  maxCols: number;
};

const UNREADABLE = "This spreadsheet could not be read. Try saving it again as .xlsx.";
// Spreadsheets already read this visit (memory only); cleared with the document cache when access changes.
const sheetCache = new Map<string, SheetResult>();
const sheetReading = new Map<string, Promise<SheetResult>>();
let backgroundParse: Promise<void> = Promise.resolve();
let worker: Worker | null = null;
let jobId = 0;
const jobs = new Map<number, { resolve: (r: SheetResult) => void; reject: (e: Error) => void; timer: number }>();

function dropWorker(message: string) {
  worker?.terminate();
  worker = null;
  for (const job of jobs.values()) { window.clearTimeout(job.timer); job.reject(new Error(message)); }
  jobs.clear();
}

/** The spreadsheet reader starts once and stays ready, instead of starting again for every file. */
function sheetWorker() {
  if (worker) return worker;
  const w = new Worker(new URL("../workers/xlsxPreview.worker.ts", import.meta.url), { type: "module" });
  w.onmessage = (e) => {
    const job = jobs.get(e.data?.id);
    if (!job) return;
    jobs.delete(e.data.id);
    window.clearTimeout(job.timer);
    if (e.data.ok) job.resolve(e.data as SheetResult);
    else job.reject(new Error(UNREADABLE));
  };
  w.onerror = () => dropWorker(UNREADABLE);
  w.postMessage(null);
  worker = w;
  return w;
}

/** Parse spreadsheets off the main thread with a hard timeout so the page never freezes. */
function parseSpreadsheet(buf: ArrayBuffer): Promise<SheetResult> {
  return new Promise((resolve, reject) => {
    const id = ++jobId;
    const timer = window.setTimeout(() => {
      if (jobs.has(id)) dropWorker("This spreadsheet is too large to preview. Please ask us for a PDF version or a smaller extract.");
    }, 90_000);
    jobs.set(id, { resolve, reject, timer });
    sheetWorker().postMessage({ id, buf }, [buf]);
  });
}

/** Reads a spreadsheet once per visit; a second request for the same file shares the first result. */
function readSheet(fileId: string, blob: Blob): Promise<SheetResult> {
  const done = sheetCache.get(fileId);
  if (done) return Promise.resolve(done);
  const running = sheetReading.get(fileId);
  if (running) return running;
  const p = blob.arrayBuffer().then(parseSpreadsheet).then((r) => {
    sheetCache.set(fileId, r);
    if (sheetCache.size > 8) sheetCache.delete(sheetCache.keys().next().value as string);
    return r;
  }).finally(() => sheetReading.delete(fileId));
  sheetReading.set(fileId, p);
  return p;
}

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
  const [sheets, setSheets] = useState<SheetResult | null>(null);
  const [sheetIdx, setSheetIdx] = useState(0);
  const openSeq = useRef(0);
  const urlRef = useRef<string | null>(null);
  const initial = useRef(new URLSearchParams(window.location.search));

  const revoke = useCallback(() => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
  }, []);

  const openFile = useCallback(async (profileId: string, f: DocFile) => {
    const run = ++openSeq.current;
    activeProfile.current = profileId;
    setActiveFileId(f.id);
    setHtmlDoc(null);
    setPreview(null);
    setSheets(null);
    setError(null);
    setProgress(null);
    setNotice(null);
    revoke();
    if (user && !isUserPreview) { notifyActivity("document", f.id, f.name); void supabase.from("content_views").insert({ user_id: user.id, content_type: "document", item_id: f.id, item_name: f.name }); }
    setLoading(true);
    try {
      const blob = await fetchBlob(profileId, f, (mb) => {
        if (run === openSeq.current) setProgress(`Downloading… ${mb.toFixed(1)} MB`);
      });
      if (run !== openSeq.current) return;
      const mime = blob.type || f.mimeType;
      if (mime.startsWith("text/html") || /\.html?$/i.test(f.name)) {
        setHtmlDoc(await blob.text());
        setPreview({ name: f.name, url: "", mime: "text/html" });
        return;
      }
      if (/spreadsheet|ms-excel|text\/csv/i.test(mime + " " + f.mimeType) || /\.(xlsx|xlsm|xls|csv)$/i.test(f.name)) {
        // Excel files open read-only in the viewer; nothing is saved to the computer.
        if (run === openSeq.current) setProgress("Opening spreadsheet…");
        const parsed = await readSheet(f.id, blob);
        if (run !== openSeq.current) return;
        setSheetIdx(0);
        setSheets(parsed);
        setPreview({ name: f.name, url: "", mime: "text/html" });
        return;
      }
      const u = URL.createObjectURL(blob);
      urlRef.current = u;
      setPreview({ name: f.name, url: u, mime });
    } catch (e) {
      if (run === openSeq.current) setError(e instanceof Error && e.message ? e.message : "Could not open this document.");
    } finally {
      if (run === openSeq.current) { setLoading(false); setProgress(null); }
    }
  }, [user, revoke]);

  const clearViewer = useCallback(() => {
    ++openSeq.current;
    revoke();
    blobCache.clear();
    sheetCache.clear();
    setPreview(null); setHtmlDoc(null); setSheets(null); setMax(false);
    setActiveFileId(null); setLoading(false); setProgress(null);
  }, [revoke]);
  useLiveRefresh(async () => {
    if (!activeProfile.current || !activeFileId) return;
    const res = await callFn(`?${new URLSearchParams({ action: "file", mode: "check", profile_id: activeProfile.current, file_id: activeFileId })}`).catch(() => null);
    if (res && !res.ok && res.status < 500) { clearViewer(); setError("This document is no longer available. Your access may have changed."); }
  }, Boolean(user && activeFileId));
  useEffect(() => { clearViewer(); }, [access.revision, clearViewer]);

  useEffect(() => {
    if (!sheets) return;
    const s = sheets.sheets[sheetIdx];
    if (!s) return;
    const note = s.truncated
      ? `<p class="note">Showing the first ${Math.min(s.totalRows, sheets.maxRows).toLocaleString()} of ${s.totalRows.toLocaleString()} rows${s.totalCols > sheets.maxCols ? ` and ${sheets.maxCols} of ${s.totalCols} columns` : ""}. Contact us for the complete file.</p>`
      : "";
    setHtmlDoc(`<!doctype html><html><head><meta charset="utf-8"><style>
      body{font-family:Arial,sans-serif;margin:16px;color:#111}.note{font-size:12px;color:#7a5a12;background:#fff6dd;padding:6px 10px;border-radius:6px;display:inline-block}
      table{border-collapse:collapse;font-size:12px}td,th{border:1px solid #ccc;padding:4px 8px;white-space:nowrap}
      tr:first-child td{background:#f3f3f3;font-weight:bold}</style></head><body>${note}${s.html}</body></html>`);
  }, [sheets, sheetIdx]);

  useEffect(() => {
    const p = initial.current;
    const profile = p.get("profile"), file = p.get("file");
    if (profile && file) void openFile(profile, { id: file, name: p.get("name") ?? "Document", mimeType: p.get("mime") ?? "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => revoke(), [revoke]);

  const label = { fontFamily: "'JetBrains Mono', monospace", fontSize: 11, letterSpacing: "0.12em", textTransform: "uppercase" as const };

  return (
    <div onContextMenu={(e) => e.preventDefault()} style={{ height: "100vh", background: teal, color: pearl, fontFamily: "'General Sans', Arial, sans-serif", display: "flex", flexDirection: "column" }}>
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
            <div style={{ padding: "8px 16px", ...label, color: amber, borderBottom: "1px solid rgba(238,234,226,0.12)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <span style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", minWidth: 0 }}>
                <span>{preview.name}</span>
                {sheets && sheets.sheets.length > 1 && sheets.sheets.map((s, i) => (
                  <button key={s.name + i} type="button" onClick={() => setSheetIdx(i)}
                    style={{ ...label, fontSize: 10, background: i === sheetIdx ? amber : "transparent", color: i === sheetIdx ? teal : pearl, border: `1px solid ${amber}`, borderRadius: 999, padding: "3px 10px", cursor: "pointer" }}>
                    {s.name}
                  </button>
                ))}
              </span>
              {preview.mime === "text/html" && (
                <button type="button" onClick={() => setMax(true)} style={{ ...label, background: amber, color: teal, border: "none", borderRadius: 999, padding: "6px 14px", cursor: "pointer", fontWeight: 700 }}>Maximize</button>
              )}
            </div>
            {max && preview.mime === "text/html" && htmlDoc !== null && (
              <div style={{ position: "fixed", inset: 0, zIndex: 200, background: "#fff" }}>
                <iframe title={preview.name} srcDoc={htmlDoc} sandbox="allow-scripts" style={{ width: "100%", height: "100%", border: "none" }} />
                <button type="button" onClick={() => setMax(false)} style={{ ...label, position: "fixed", top: 16, right: 16, zIndex: 201, background: amber, color: teal, border: "none", borderRadius: 999, padding: "10px 18px", cursor: "pointer", fontWeight: 700, boxShadow: "0 4px 18px rgba(0,0,0,0.35)" }}>Exit ✕</button>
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
        ) : (
          <div style={{ margin: "auto", textAlign: "center", maxWidth: 440, padding: 24 }}>
            <div style={{ ...label, color: amber, marginBottom: 8 }}>{loading ? (progress ?? "Opening…") : notice ?? "View only"}</div>
            <div style={{ fontSize: 14, opacity: 0.75, lineHeight: 1.6 }}>
              Choose a document from the folders on the left to view it here. Documents are streamed to your session only —
              they cannot be shared, forwarded or downloaded.
            </div>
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
