export type TransferProgress = { received: number; percent: number | null };

/** Close only after the completed file has been handed to the browser. */
export function shouldAutoCloseDownload(phase: "downloading" | "started" | "error" | undefined): boolean {
  return phase === "started";
}

/** Percentages describe transfer into the page, not the browser's disk-save process. */
export async function readDownload(response: Response, onProgress?: (progress: TransferProgress) => void, size?: string | number): Promise<Blob> {
  const headerSize = response.headers.get("Content-Encoding") ? 0 : Number(response.headers.get("Content-Length"));
  const total = headerSize > 0 ? headerSize : Number(size);
  const knownSize = Number.isFinite(total) && total > 0;
  const report = (received: number, done = false) => onProgress?.({ received, percent: done ? 100 : knownSize ? Math.min(99, Math.floor(received / total * 100)) : null });
  report(0);
  const reader = response.body?.getReader();
  if (!reader) {
    const blob = await response.blob();
    report(blob.size, true);
    return blob;
  }
  const chunks: BlobPart[] = [];
  let received = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value as BlobPart);
      received += value.byteLength;
      report(received);
    }
  } finally {
    reader.releaseLock();
  }
  const blob = new Blob(chunks, { type: response.headers.get("Content-Type") ?? "" });
  report(received, true);
  return blob;
}