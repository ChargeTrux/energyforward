import { supabase } from "@/integrations/supabase/client";
import { previewUrl } from "@/lib/admin-preview";
import { documentsToPreload } from "@/lib/document-download";
import { readDownload } from "@/lib/download-progress";

const FN_URL = `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/investor-drive`;

export type CachedDoc = { profileId: string; id: string; name: string; mimeType: string; size?: string | number };

// Memory only: sign-out/reload removes every downloaded file. Cached reopens still check access on the server.
const blobCache = new Map<string, Blob>();
const inflight = new Map<string, Promise<Blob>>();
type ProgressListener = (mb: number, percent: number | null) => void;
const progressListeners = new Map<string, Set<ProgressListener>>();
const currentProgress = new Map<string, { mb: number; percent: number | null }>();
let sessionPromise: Promise<string> | null = null;

function accessToken() {
  // Concurrent listings/preloads share one local session lookup instead of each awaiting their own.
  if (!sessionPromise) {
    sessionPromise = supabase.auth.getSession()
      .then(({ data }) => data.session?.access_token ?? "")
      .finally(() => { sessionPromise = null; });
  }
  return sessionPromise;
}

async function callFn(path: string) {
  const token = await accessToken();
  return fetch(previewUrl(`${FN_URL}${path}`), {
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string,
    },
  });
}

export function checkDocumentAccess(profileId: string, fileId: string) {
  return callFn(`?${new URLSearchParams({ action: "file", mode: "check", profile_id: profileId, file_id: fileId })}`);
}

export function clearDocumentCache() {
  blobCache.clear();
}

export function fetchBlob(profileId: string, f: { id: string; name: string; mimeType: string; size?: string | number }, onProgress?: ProgressListener): Promise<Blob> {
  const hit = blobCache.get(f.id);
  if (hit) return checkDocumentAccess(profileId, f.id).then((res) => {
    if (!res.ok) { blobCache.delete(f.id); throw new Error("This document is no longer available."); }
    onProgress?.(hit.size / 1048576, 100);
    return hit;
  });
  if (onProgress) {
    const listeners = progressListeners.get(f.id) ?? new Set<ProgressListener>();
    listeners.add(onProgress);
    progressListeners.set(f.id, listeners);
    const progress = currentProgress.get(f.id);
    if (progress) onProgress(progress.mb, progress.percent);
  }
  const running = inflight.get(f.id);
  if (running) return running;
  const p = (async () => {
    const qs = new URLSearchParams({ action: "file", profile_id: profileId, file_id: f.id, mime: f.mimeType });
    const res = await callFn(`?${qs}`);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error ?? "Could not open this document.");
    }
    const blob = await readDownload(res, ({ received, percent }) => {
      const mb = received / 1048576;
      currentProgress.set(f.id, { mb, percent });
      progressListeners.get(f.id)?.forEach(listener => listener(mb, percent));
    }, f.size);
    if (blob.size < 15 * 1048576) {
      blobCache.set(f.id, blob);
      if (blobCache.size > 24) blobCache.delete(blobCache.keys().next().value as string);
    }
    return blob;
  })().finally(() => { inflight.delete(f.id); progressListeners.delete(f.id); currentProgress.delete(f.id); });
  inflight.set(f.id, p);
  return p;
}

/** Start small files in the background; Excel files go first so their first click can save immediately. */
export function preloadDocs(items: CachedDoc[], options: { spreadsheetsOnly?: boolean; limit?: number } = {}) {
  const queue = documentsToPreload(items, options).filter((f) => !blobCache.has(f.id) && !inflight.has(f.id));
  let i = 0;
  const next = (): Promise<void> | undefined => {
    const f = queue[i++];
    if (!f) return;
    return fetchBlob(f.profileId, f)
      .then(() => undefined)
      .catch(() => undefined)
      .then(() => next());
  };
  for (let k = 0; k < 3; k++) void next();
}
