import { useState } from "react";
import { Copy, KeyRound, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { isUserPreview } from "@/lib/admin-preview";
import { localDateTime, portalLinkStatus } from "@/lib/portal-link-expiry";

export type PortalEntryLink = { id: string; user_id: string; slug: string; emails: string[]; enabled: boolean; expires_at: string; mode: string };

export function UserPortalLinks({ links, onChanged }: { links: PortalEntryLink[]; onChanged: () => Promise<void> }) {
  const { toast } = useToast();
  const [dates, setDates] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const save = async (link: PortalEntryLink) => {
    if (isUserPreview) return;
    const value = dates[link.id];
    const expiry = value ? new Date(value) : null;
    if (!expiry || !Number.isFinite(expiry.getTime()) || expiry.getTime() <= Date.now()) {
      toast({ title: "Choose a future expiry date", variant: "destructive" }); return;
    }
    setSaving(link.id);
    try {
      const { data, error } = await supabase.from("portal_account_entries").update({ expires_at: expiry.toISOString(), updated_at: new Date().toISOString() }).eq("user_id", link.user_id).select("user_id").single();
      if (error || !data) throw new Error(error?.message ?? "The link could not be updated.");
      await onChanged();
      toast({ title: "Expiry updated — same link, no email sent" });
    } catch (error) { toast({ title: "Could not update expiry", description: (error as Error).message, variant: "destructive" }); }
    finally { setSaving(null); }
  };
  // Same link, same account: only whether the person must also type a password changes.
  const switchMode = async (link: PortalEntryLink) => {
    if (isUserPreview) return;
    const next = link.mode === "personal" ? "password" : "personal";
    if (next === "personal" && !window.confirm("Open this person's link with their email only, without a password? Anyone who knows their email address and the link could open their portal.")) return;
    setSaving(link.id);
    try {
      const { data, error } = await supabase.from("portal_account_entries").update({ mode: next, updated_at: new Date().toISOString() }).eq("user_id", link.user_id).select("user_id").single();
      if (error || !data) throw new Error(error?.message ?? "The link could not be updated.");
      await onChanged();
      toast({ title: next === "personal" ? "Link now opens with email only — same link, no email sent" : "Link now asks for email and password — same link, no email sent" });
    } catch (error) { toast({ title: "Could not change how the link opens", description: (error as Error).message, variant: "destructive" }); }
    finally { setSaving(null); }
  };
  return <section className="ef-user-section ef-section--share">
    <h3 className="ef-subsection-title">Portal link &amp; expiration</h3>
    {links.length === 0 && <p className="text-sm text-muted-foreground">No portal entry configured for this person.</p>}
    {links.map((link) => {
      const status = portalLinkStatus(link.expires_at, link.enabled);
      const url = `https://energyforward.com/enter/${link.slug}`;
      return <div key={link.id} className="border-b py-3 space-y-2">
        <p className={`text-sm font-semibold ${status.warning ? "text-destructive" : "text-foreground"}`}>{status.label} · {link.mode === "personal" ? "Email only, no password" : "Email and password"}</p>
        <p className="text-xs text-muted-foreground">Expires {new Date(link.expires_at).toLocaleString()} · This date applies only to this person.</p>
        <div className="flex flex-wrap items-end gap-2">
          <div><Label htmlFor={`expiry-${link.id}`}>Expiration date</Label><Input id={`expiry-${link.id}`} type="datetime-local" value={dates[link.id] ?? localDateTime(link.expires_at)} onChange={(e) => setDates((current) => ({ ...current, [link.id]: e.target.value }))} disabled={isUserPreview || saving === link.id} /></div>
          <Button size="sm" disabled={isUserPreview || saving === link.id || !dates[link.id]} onClick={() => void save(link)}><Save className="mr-2 h-4 w-4" />{saving === link.id ? "Saving…" : "Update expiration"}</Button>
          <Button size="sm" variant="outline" disabled={isUserPreview || saving === link.id} onClick={() => void switchMode(link)}><KeyRound className="mr-2 h-4 w-4" />{link.mode === "personal" ? "Ask for a password" : "Open without a password"}</Button>
          <Button size="sm" className="ef-copy-link" onClick={async () => { try { await navigator.clipboard.writeText(url); toast({ title: "Link copied" }); } catch { toast({ title: "Copy this link", description: url }); } }}><Copy className="mr-2 h-4 w-4" />Copy the link</Button>
        </div>
        <p className="text-xs break-all">{url}</p>
      </div>;
    })}
  </section>;
}