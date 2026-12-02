import { Download, Loader2, CircleAlert } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import "./DownloadStatus.css";

export type DownloadStatusValue = { name: string; phase: "downloading" | "started" | "error"; detail?: string };

export function DownloadStatus({ status, onClose }: { status: DownloadStatusValue | null; onClose: () => void }) {
  return (
    <Dialog open={status !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="download-status-popup">
        {status && <>
          {status.phase === "downloading" ? <Loader2 aria-hidden className="download-status-icon h-8 w-8 motion-safe:animate-spin" />
            : status.phase === "error" ? <CircleAlert aria-hidden className="download-status-icon h-8 w-8" />
            : <Download aria-hidden className="download-status-icon h-8 w-8" />}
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