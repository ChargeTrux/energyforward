import { useEffect, useRef } from "react";
import { CircleAlert } from "lucide-react";
import { shouldAutoCloseDownload } from "@/lib/download-progress";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import "./DownloadStatus.css";

export type DownloadStatusValue = { name: string; phase: "downloading" | "started" | "error"; detail?: string; percent?: number | null };

export function DownloadStatus({ status, onClose }: { status: DownloadStatusValue | null; onClose: () => void }) {
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);
  const completed = shouldAutoCloseDownload(status?.phase);
  useEffect(() => {
    if (!completed) return;
    // Briefly show 100% before dismissing; errors remain available to read.
    const timer = window.setTimeout(() => closeRef.current(), 600);
    return () => window.clearTimeout(timer);
  }, [completed, status?.name]);
  const percent = status?.phase === "started" ? 100 : status?.percent;
  const determinate = typeof percent === "number";
  return (
    <Dialog open={status !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="download-status-popup">
        {status && <>
          {status.phase === "error" ? <CircleAlert aria-hidden className="download-status-icon h-8 w-8" /> :
            <div className="download-status-ring" role="progressbar" aria-label="Excel file download" aria-valuemin={0} aria-valuemax={100} aria-valuenow={determinate ? percent : undefined} aria-valuetext={determinate ? `${percent}%` : "Preparing file"}>
              <svg viewBox="0 0 100 100" aria-hidden className={!determinate ? "download-status-spinning" : undefined}>
                <circle className="download-status-track" cx="50" cy="50" r="42" />
                <circle className="download-status-fill" cx="50" cy="50" r="42" pathLength="100" strokeDasharray={`${determinate ? percent : 24} 100`} transform="rotate(-90 50 50)" />
              </svg>
              <span className="download-status-percent">{determinate ? `${percent}%` : "…"}</span>
            </div>}
          <DialogTitle>{status.phase === "downloading" ? "Downloading Excel…" : status.phase === "started" ? "Download started" : "Download could not start"}</DialogTitle>
          <DialogDescription>{status.name}</DialogDescription>
          <p role="status" aria-live="polite" className="download-status-detail text-sm leading-6 m-0">
            {status.detail ?? (status.phase === "downloading" ? "Preparing your file…" : "Your file has been sent to your browser for saving.")}
          </p>
        </>}
      </DialogContent>
    </Dialog>
  );
}