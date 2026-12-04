export type ActivityPreset = "today" | "all" | "7" | "10" | "custom";

/** Recorded durations are seconds; hide fractional precision in the audit display. */
export function formatActivityDuration(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds <= 0) return "—";
  const wholeSeconds = Math.max(1, Math.floor(seconds));
  if (wholeSeconds < 60) return `${wholeSeconds} sec`;
  const minutes = Math.floor(wholeSeconds / 60);
  const remainder = wholeSeconds % 60;
  return `${minutes} min${remainder ? ` ${remainder} sec` : ""}`;
}

export function activityInRange(timestamp: string | null | undefined, preset: ActivityPreset, from: string, to: string, now = new Date()): boolean {
  if (preset === "all") return true;
  if (!timestamp) return false;
  const time = new Date(timestamp).getTime();
  if (!Number.isFinite(time)) return false;
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const start = preset === "today" ? startOfToday.getTime()
    : preset === "7" || preset === "10" ? now.getTime() - Number(preset) * 86400000
    : from ? new Date(`${from}T00:00:00`).getTime() : null;
  const end = preset === "today" ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime()
    : preset === "custom" && to ? new Date(`${to}T00:00:00`).getTime() + 86400000 : null;
  return (start === null || time >= start) && (end === null || time < end);
}

export function userAccessStatus(user: { is_active: boolean; invite_sent_at?: string | null; is_admin?: boolean; is_investor?: boolean; is_video?: boolean; is_customer?: boolean }, lastLogin?: string, lastActivity?: string, now = new Date()) {
  if (!user.is_active) return { tone: "issue", label: "Sign-in blocked — suspended" };
  const activityTime = lastActivity ? new Date(lastActivity).getTime() : NaN;
  const age = now.getTime() - activityTime;
  if (age >= 0 && age < 5 * 60 * 1000 && (!user.invite_sent_at || activityTime >= new Date(user.invite_sent_at).getTime())) {
    return { tone: "active", label: "Recently active on website" };
  }
  if (lastLogin && (!user.invite_sent_at || new Date(lastLogin).getTime() >= new Date(user.invite_sent_at).getTime())) {
    return { tone: "success", label: "Signed in successfully" };
  }
  if (user.invite_sent_at) return { tone: "pending", label: "Invite sent — awaiting sign-in" };
  return { tone: "neutral", label: "Not invited yet" };
}

export type PortalFilter = "investor" | "customer" | "admin";

/** No box ticked shows everyone; several ticked boxes show anyone matching at least one. */
export function matchesPortalFilter(user: { is_admin?: boolean; is_investor?: boolean; is_customer?: boolean }, selected: readonly PortalFilter[]): boolean {
  if (selected.length === 0) return true;
  return selected.some((kind) => kind === "admin" ? Boolean(user.is_admin) : kind === "investor" ? Boolean(user.is_investor) : Boolean(user.is_customer));
}

const PAGE_NAMES: [RegExp, string][] = [
  [/^\/(investor|customer)\/welcome/, "Welcome page"],
  [/^\/(investor|customer)\/videos/, "Videos"],
  [/^\/(investor|customer)\/documents/, "Documents"],
  [/^\/(investor|customer)\/project/, "3D Demo"],
  [/^\/investor\/?$/, "Investor portal"],
  [/^\/customer\/?$/, "Customer portal"],
  [/^\/admin/, "Admin page"],
  [/^\/$/, "Homepage"],
];
export const pageName = (path: string): string => PAGE_NAMES.find(([pattern]) => pattern.test(path))?.[1] ?? path;

export interface PortalTimeSummary {
  user_id: string; full_name: string | null; email: string;
  visits: number; total_seconds: number; last_login: string | null;
  pages: { name: string; seconds: number }[];
}

/** Time per person and page from the audit rows (one row per sign-in and page). Longest first. */
export function summarizePortalTime(rows: readonly { key: string; user_id: string; full_name: string | null; email: string; login_at: string | null; path: string; page_seconds: number }[]): PortalTimeSummary[] {
  const byUser = new Map<string, PortalTimeSummary & { sessions: Set<string>; pageMap: Map<string, number> }>();
  for (const row of rows) {
    if (!row.login_at) continue;
    let entry = byUser.get(row.user_id);
    if (!entry) {
      entry = { user_id: row.user_id, full_name: row.full_name, email: row.email, visits: 0, total_seconds: 0, last_login: null, pages: [], sessions: new Set(), pageMap: new Map() };
      byUser.set(row.user_id, entry);
    }
    entry.sessions.add(row.login_at);
    if (!entry.last_login || row.login_at > entry.last_login) entry.last_login = row.login_at;
    if (row.page_seconds > 0) {
      const name = pageName(row.path);
      entry.pageMap.set(name, (entry.pageMap.get(name) ?? 0) + row.page_seconds);
      entry.total_seconds += row.page_seconds;
    }
  }
  return [...byUser.values()]
    .map(({ sessions, pageMap, ...rest }) => ({ ...rest, visits: sessions.size, pages: [...pageMap.entries()].map(([name, seconds]) => ({ name, seconds })).sort((a, b) => b.seconds - a.seconds) }))
    .sort((a, b) => b.total_seconds - a.total_seconds || a.email.localeCompare(b.email));
}
