// Audit record of emails the portal sends. Never stores passwords or one-time codes,
// and a failed write never blocks or fails the email itself.
const SECRET_PARAMS = ["token_hash", "token", "code", "access_token", "refresh_token"];

export const auditableLink = (url: string): string => {
  try {
    const parsed = new URL(url);
    for (const key of SECRET_PARAMS) parsed.searchParams.delete(key);
    parsed.hash = "";
    return parsed.toString();
  } catch {
    return "";
  }
};

export type SentEmailKind = "invitation" | "welcome" | "reset";

// deno-lint-ignore no-explicit-any
export async function recordSentEmail(admin: any, row: {
  userId?: string | null; email: string; kind: SentEmailKind; subject?: string; sender?: string; link: string; sentBy?: string | null;
}): Promise<void> {
  try {
    const { error } = await admin.from("sent_emails").insert({
      user_id: row.userId ?? null,
      email: row.email.trim().toLowerCase(),
      kind: row.kind,
      subject: row.subject ?? null,
      sender: row.sender ?? null,
      link: auditableLink(row.link),
      sent_by: row.sentBy ?? null,
    });
    if (error) console.error("Could not record sent email:", error.message);
  } catch (e) {
    console.error("Could not record sent email:", (e as Error).message);
  }
}
