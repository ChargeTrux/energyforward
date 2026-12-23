import { Download, FileCheck2, FileDown } from "lucide-react";

/** Browser handoff is observable; completion of saving to disk is not. */
export function DocumentDownloadCard({ name, loading = false, onDownloadAgain }: {
  name: string;
  loading?: boolean;
  onDownloadAgain?: () => void;
}) {
  const Icon = loading ? FileDown : FileCheck2;
  return (
    <section aria-label="File download" style={{ width: "100%", maxWidth: 440, margin: "auto", padding: "32px 24px", textAlign: "center", border: "1px solid var(--ef-hair)", borderRadius: 16, background: "var(--ef-teal-2)", color: "var(--ef-pearl)" }}>
      <Icon aria-hidden size={48} style={{ color: "var(--ef-amber)", margin: "0 auto 18px" }} />
      <h2 style={{ fontFamily: "'Cabinet Grotesk', Arial, sans-serif", fontSize: 24, margin: "0 0 12px", color: "var(--ef-pearl)" }}>{loading ? "Preparing your download…" : "Your file is ready for easy access"}</h2>
      <p style={{ fontSize: 14, overflowWrap: "anywhere", margin: "0 0 12px", color: "var(--ef-amber)" }}>{name}</p>
      <p role="status" style={{ fontSize: 14, lineHeight: 1.6, margin: "0 0 20px" }}>{loading ? "Please keep this page open while we prepare your file." : "The file has been sent to your browser for downloading. Check your Downloads folder to open it on your device."}</p>
      {!loading && onDownloadAgain && <button type="button" onClick={onDownloadAgain} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, background: "var(--ef-amber)", color: "var(--ef-teal)", border: "none", borderRadius: 999, padding: "12px 20px", fontWeight: 700, cursor: "pointer" }}><Download size={16} aria-hidden />Download again</button>}
    </section>
  );
}