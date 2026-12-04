import { ActivityAlertToggle, callShareLink, KIND_LABEL, type Kind, type LinkRow } from "@/components/admin/ShareLinksPanel";
import { UserShareLinks } from "@/components/admin/UserShareLinks";
import { UserPortalLinks, type PortalEntryLink } from "@/components/admin/UserPortalLinks";
import { portalLinkStatus } from "@/lib/portal-link-expiry";
import { ActivityMap } from "@/components/admin/ActivityMap";
import type React from "react";
import { type ComponentProps, useEffect, useMemo, useRef, useState } from "react";
import { activityInRange, matchesPortalFilter, summarizePortalTime, userAccessStatus, type ActivityPreset, type PortalFilter } from "@/lib/admin-activity";
import { investorRoleChange, materialRoles } from "@/lib/portal-access-policy";
import { deleteSelectedAccounts, removeSelectedAccess } from "@/lib/bulk-access";
import { PORTAL_SIGN_IN_URL } from "@/lib/portal-sign-in";
import { customPasswordFeedback, hasInviteAccess, inviteCredentialOptions, portalCredentialMode, type InviteCredential } from "@/lib/invite-credentials";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { usePortalUser as useAuth } from "@/components/admin/UserPreviewBoundary";
import { exitUserPreview, isUserPreview } from "@/lib/admin-preview";
import "./AdminDashboard.css";
import { ProfileItemPicker } from "@/components/admin/ProfileItemPicker";
import { DriveSelectTree, type Selection } from "@/components/admin/DriveSelectTree";

let namesSynced = false;
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Users,
  ChevronDown,
  FolderOpen,
  Activity,
  UserPlus,
  ShieldCheck,
  MoreHorizontal,
  Copy,
  Search,
  CalendarDays,
  Pencil,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  LogOut,
  Mail,
  ExternalLink,
  Eye,
  Download,
  Loader2,
} from "lucide-react";

function Collapse({ title, children, nested = false, defaultOpen = false, tone = "access" }: { title: React.ReactNode; children: React.ReactNode; nested?: boolean; defaultOpen?: boolean; tone?: "access" | "invite" | "share" | "materials" | "people" | "activity" }) {
  return (
    <details open={defaultOpen} className={`ef-collapse ef-section--${tone} group rounded-lg border bg-card text-card-foreground ${nested ? "ef-collapse--nested" : "mb-5 shadow-sm"}`}>
      <summary className={`cursor-pointer list-none flex items-center justify-between gap-3 ${nested ? "px-4 py-3 text-base" : "p-6 text-xl"} font-semibold`}>
        <span className="flex items-center gap-2 flex-wrap">{title}</span>
        <ChevronDown className="w-5 h-5 shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      {children}
    </details>
  );
}

interface ProfileRow {
  user_id: string;
  full_name: string | null;
  email: string;
  is_active: boolean;
  created_at: string;
  invite_sent_at?: string | null;
  is_admin?: boolean;
  is_investor?: boolean;
  is_customer?: boolean;
  is_video?: boolean;
  is_project?: boolean;
}

interface SignupRow {
  id: string;
  name: string;
  email: string;
  created_at: string;
  service_type: string | null;
}

interface ContactSubmissionRow {
  id: string;
  full_name: string;
  role_position: string | null;
  phone: string | null;
  email: string;
  company: string | null;
  interest: "customer" | "investor" | "both" | "other";
  message: string | null;
  status: "new" | "contacted" | "granted" | "dismissed" | "invited" | "resolved";
  created_at: string;
}

interface PageViewRow {
  user_id: string;
  session_id: string | null;
  path: string;
  duration_seconds: number | null;
}

interface ActivityRow {
  key: string;
  user_id: string;
  full_name: string | null;
  email: string;
  role: string;
  login_at: string | null;
  logout_at: string | null;
  duration_seconds: number | null;
  path: string;
  page_seconds: number;
  invite_status?: "invite_sent" | "not_invited" | "logged_in";
  invite_sent_at?: string | null;
}

type PortalRole = "admin" | "investor" | "customer" | "video" | "project";
type BadgeVariant = ComponentProps<typeof Badge>["variant"];
type SortDir = "asc" | "desc";
type UserSortKey = "name" | "email" | "role" | "status" | "signed_up";
type ActivitySortKey =
  | "name"
  | "email"
  | "role"
  | "login"
  | "logout"
  | "duration"
  | "path"
  | "page";

type UserListRow = {
  key: string;
  source: "account" | "signup";
  user_id?: string;
  full_name: string | null;
  email: string;
  created_at: string;
  is_active?: boolean;
  is_admin?: boolean;
  is_investor?: boolean;
  is_customer?: boolean;
  is_video?: boolean;
};

const getRoleLabel = (
  user: Pick<ProfileRow, "is_admin" | "is_investor" | "is_customer" | "is_video">,
): string => {
  if (user.is_admin) return "Admin";
  const parts: string[] = [];
  if (user.is_investor) parts.push("Investor");
  if (user.is_video) parts.push("Video");
  if (user.is_customer) parts.push("Customer");
  if (parts.length) return parts.join(" + ");
  return "No portal access";
};

type InvestorProfile = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  drive_url: string | null;
  sort_order: number;
};

type InvestorAccessRow = { user_id: string; profile_id: string };
type VideoCatalogItem = {
  id: string;
  name: string;
  description: string;
  descriptionSource: "document" | "manual" | "none";
};


export default function AdminDashboard() {
  const { isAdmin, loading, user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [shareLinks, setShareLinks] = useState<LinkRow[]>([]);
  const [portalLinks, setPortalLinks] = useState<PortalEntryLink[]>([]);
  const [portalLinksError, setPortalLinksError] = useState(false);
  const loadPortalLinks = async () => {
    const all: PortalEntryLink[] = [];
    for (let start = 0; ; start += 1000) {
      const { data, error } = await supabase.from("portal_account_entries").select("user_id,enabled,expires_at,mode").order("created_at", { ascending: false }).range(start, start + 999);
      if (error) { setPortalLinksError(true); return; }
      all.push(...(data ?? []).map((entry) => ({ ...entry, id: entry.user_id, slug: "portal", emails: [] })));
      if ((data ?? []).length < 1000) break;
    }
    setPortalLinks(all); setPortalLinksError(false);
  };
  const [signups, setSignups] = useState<SignupRow[]>([]);
  const [activity, setActivity] = useState<ActivityRow[]>([]);
  const [contacts, setContacts] = useState<ContactSubmissionRow[]>([]);
  const [viewContact, setViewContact] = useState<ContactSubmissionRow | null>(null);
  const [recentLoginCount, setRecentLoginCount] = useState(0);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [linkKind, setLinkKind] = useState<Kind>("video");
  const [linkProjectIds, setLinkProjectIds] = useState<string[]>([]);
  const [linkVideoIds, setLinkVideoIds] = useState<string[]>([]);
  const [linkDocSel, setLinkDocSel] = useState<Record<string, Selection>>({});
  const [linkPersonal, setLinkPersonal] = useState(true);
  // Invite form: per-folder document picks (empty = whole folder).
  const [inviteDocItems, setInviteDocItems] = useState<Record<string, Selection>>({});
  const [linkPassword, setLinkPassword] = useState("");
  const [credentialType, setCredentialType] = useState<InviteCredential>("password");
  const useOwnPassword = credentialType === "custom";
  const [ownPassword, setOwnPassword] = useState("");
  const [showOwnPassword, setShowOwnPassword] = useState(false);
  const [inviteInvestor, setInviteInvestor] = useState(false);
  const [inviteCustomer, setInviteCustomer] = useState(false);
  const [inviteVideo, setInviteVideo] = useState(false);
  const [inviteProject, setInviteProject] = useState(false);
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>([]);
  const [projectCatalog, setProjectCatalog] = useState<{ id: string; name: string }[]>([]);
  const [projectCatalogMsg, setProjectCatalogMsg] = useState("Loading pages…");
  const [projectAccess, setProjectAccess] = useState<{ user_id: string; file_id: string }[]>([]);
  const [inviteAdmin, setInviteAdmin] = useState(false);
  const [importRows, setImportRows] = useState<{ full_name: string; email: string }[]>([]);
  const [importFileName, setImportFileName] = useState("");
  const [importOpts, setImportOpts] = useState({ investor: false, project: false, video: false, signIn: "code" as "code" | "welcome" | "none" });
  const [importResults, setImportResults] = useState<
    { email: string; ok: boolean; message: string }[] | null
  >(null);
  const [investorProfiles, setInvestorProfiles] = useState<InvestorProfile[]>([]);
  const [investorAccess, setInvestorAccess] = useState<InvestorAccessRow[]>([]);
  const [selectedProfileIds, setSelectedProfileIds] = useState<string[]>([]);
  const [videoCatalog, setVideoCatalog] = useState<VideoCatalogItem[]>([]);
  const [videoCatalogMsg, setVideoCatalogMsg] = useState("Loading videos…");
  const [optimizingVideoId, setOptimizingVideoId] = useState<string | null>(null);
  const [videoAccess, setVideoAccess] = useState<{ user_id: string; file_id: string }[]>([]);
  const [selectedVideoIds, setSelectedVideoIds] = useState<string[]>([]);
  const [videoDescriptionDrafts, setVideoDescriptionDrafts] = useState<Record<string, string>>({});
  const [savingVideoId, setSavingVideoId] = useState<string | null>(null);
  const [projectDescriptionDrafts, setProjectDescriptionDrafts] = useState<Record<string, string>>({});
  const [savingProjectId, setSavingProjectId] = useState<string | null>(null);
  const [profileDrafts, setProfileDrafts] = useState<
    Record<string, { name: string; description: string; drive_url: string }>
  >({});
  const [busy, setBusy] = useState(false);
  const [deletingUsers, setDeletingUsers] = useState(false);
  const deletingUsersRef = useRef(false);
  // Both password credential choices use the same password-checked portal entry.
  const portalSignIn = portalCredentialMode(credentialType);
  const accessSelected = hasInviteAccess([inviteAdmin, inviteInvestor, inviteCustomer, inviteVideo, inviteProject], [selectedProfileIds, selectedVideoIds, selectedProjectIds]);
  const passwordFeedback = customPasswordFeedback(ownPassword);
  const canCreateInvite = accessSelected && (!useOwnPassword || passwordFeedback.valid);
  const [createdEmails, setCreatedEmails] = useState<string[]>([]);
  const copySignInLink = async (emails: string[]) => {
    if (!emails.length) return copyPortalLink();
    if (isUserPreview) { toast({ title: "Read-only preview", description: "Exit preview to make changes." }); return; }
    const { data, error } = await supabase.functions.invoke("portal-entry", { body: { action: "create", emails, mode: portalSignIn } });
    if (error || !data?.slug) { toast({ title: "Could not create the link", description: (data as { error?: string })?.error ?? error?.message, variant: "destructive" }); return; }
    const url = `https://energyforward.com/enter/${data.slug}`;
    await loadPortalLinks();
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: portalSignIn === "personal" ? "Personal portal link copied — no email sent" : "Portal link (with password) copied — no email sent", description: `Works for ${emails.length} ${emails.length === 1 ? "person" : "people"}${portalSignIn === "personal" ? " by typing their email" : " with their email and password"}. Expires in 2 weeks.` });
    } catch { toast({ title: "Copy this link", description: url }); }
  };
  const copyPortalLink = async () => {
    try {
      await navigator.clipboard.writeText(PORTAL_SIGN_IN_URL);
      toast({ title: "Portal link copied — no email sent", description: "They sign in with an email code and see their currently assigned materials." });
    } catch { toast({ title: "Could not copy link", description: PORTAL_SIGN_IN_URL, variant: "destructive" }); }
  };
  const [accessSearch, setAccessSearch] = useState("");
  const [portalFilter, setPortalFilter] = useState<PortalFilter[]>([]);
  const [sentEmails, setSentEmails] = useState<{ id: string; user_id: string | null; email: string; kind: string; subject: string | null; sender: string | null; link: string | null; sent_at: string }[]>([]);
  const loadSentEmails = async () => {
    const { data, error } = await supabase.from("sent_emails").select("id,user_id,email,kind,subject,sender,link,sent_at").order("sent_at", { ascending: false }).limit(1000);
    if (!error) setSentEmails(data ?? []);
  };
  const [accessStatusFilter, setAccessStatusFilter] = useState<"all" | "active" | "success" | "pending" | "neutral" | "issue" | "links">("all");
  const [accessSort, setAccessSort] = useState<"name" | "activity" | "status" | "added">("activity");
  const accessListRef = useRef<HTMLDivElement>(null);
  const [expandedUsers, setExpandedUsers] = useState<Set<string>>(new Set());
  const [recentActivity, setRecentActivity] = useState<Map<string, string>>(new Map());
  const [activityNow, setActivityNow] = useState(new Date());

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    const refresh = async () => {
      const now = new Date();
      const since = new Date(now.getTime() - 5 * 60 * 1000).toISOString();
      const [{ data: sessions, error: sessionError }, { data: views, error: viewError }] = await Promise.all([
        supabase.from("login_sessions").select("id, user_id, login_at, logout_at").is("logout_at", null),
        supabase.from("page_views").select("user_id, session_id, entered_at").gte("entered_at", since),
      ]);
      if (cancelled) return;
      setActivityNow(now);
      if (sessionError || viewError) { setRecentActivity(new Map()); return; }
      const openSessions = new Set((sessions ?? []).map((s) => s.id));
      const latest = new Map<string, string>();
      const record = (id: string, time: string) => {
        if (time >= since && time > (latest.get(id) ?? "")) latest.set(id, time);
      };
      (sessions ?? []).forEach((s) => record(s.user_id, s.login_at));
      (views ?? []).forEach((v) => {
        if (v.session_id && openSessions.has(v.session_id)) record(v.user_id, v.entered_at);
      });
      setRecentActivity(latest);
    };
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, 30000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [isAdmin]);
  const [tempCred, setTempCred] = useState<{ email: string; password: string } | null>(null);
  const [pendingAdminUser, setPendingAdminUser] = useState<UserListRow | null>(null);
  const [confirmAdminInvite, setConfirmAdminInvite] = useState(false);
  const [activityPreset, setActivityPreset] = useState<ActivityPreset>("7");
  const [activityUser, setActivityUser] = useState("all");
  const [activityType, setActivityType] = useState<"logins" | "content" | "video" | "document" | "project">("logins");
  const [contentViews, setContentViews] = useState<{ id: string; user_id: string; content_type: string; item_id: string; item_name: string; viewed_at: string; duration_seconds: number | null }[]>([]);
  useEffect(() => {
    if (!isAdmin) return;
    supabase.from("content_views").select("*").order("viewed_at", { ascending: false }).limit(1000)
      .then(({ data }) => setContentViews(data ?? []));
  }, [isAdmin, activityType]);
  const [activitySearch, setActivitySearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [editNameUser, setEditNameUser] = useState<UserListRow | null>(null);
  const [editNameValue, setEditNameValue] = useState("");
  const [pendingDeleteSignup, setPendingDeleteSignup] = useState<UserListRow | null>(null);
  const [userSort, setUserSort] = useState<{ key: UserSortKey; dir: SortDir }>({
    key: "name",
    dir: "asc",
  });
  const [activitySort, setActivitySort] = useState<{ key: ActivitySortKey; dir: SortDir }>({
    key: "login",
    dir: "desc",
  });

  useEffect(() => {
    if (!loading && !isAdmin) navigate("/");
  }, [loading, isAdmin, navigate]);

  useEffect(() => {
    const prevBg = document.body.style.backgroundColor;
    const prevColor = document.body.style.color;
    document.body.style.backgroundColor = "#0b1220";
    document.body.style.color = "#dfe6f1";
    return () => {
      document.body.style.backgroundColor = prevBg;
      document.body.style.color = prevColor;
    };
  }, []);

  const load = async () => {
    void loadPortalLinks();
    void loadSentEmails();
    if (!namesSynced && !isUserPreview) {
      namesSynced = true;
      // Pull current Drive folder names into the portal, then refresh.
      void supabase.functions.invoke("investor-drive", { body: { action: "sync_names" } })
        .then(({ data }) => { if (data?.ok) void load(); });
    }
    const [
      { data: profs },
      { data: roles },
      { data: sess },
      { data: views },
      { data: signupRows },
      { data: contactRows },
      { data: invProfileRows },
      { data: invAccessRows },
      { data: shareLinkRows },
      { count: loginTotal },
    ] =
      await Promise.all([
        supabase.from("profiles").select("*").order("created_at", { ascending: false }),
        supabase.from("user_roles").select("user_id, role"),
        supabase
          .from("login_sessions")
          .select("*")
          .order("login_at", { ascending: false })
          .limit(1000),
        supabase.from("page_views").select("user_id, session_id, path, duration_seconds").order("entered_at", { ascending: false }),
        supabase.from("email_signups").select("id, name, email, created_at, service_type").order("created_at", { ascending: false }),
        supabase.from("contact_submissions").select("*").order("created_at", { ascending: false }),
        supabase.from("investor_profiles").select("*").order("sort_order"),
        supabase.from("investor_profile_access").select("user_id, profile_id"),
        supabase.from("share_links").select("id,slug,item_type,item_name,active,expires_at,created_at,no_password,recipient_first_name,recipient_last_name,recipient_email,email_sent_at,user_id").order("created_at", { ascending: false }),
        supabase.from("login_sessions").select("id", { count: "exact", head: true }),
      ]);

    const invProfiles = (invProfileRows ?? []) as InvestorProfile[];
    setInvestorProfiles(invProfiles);
    setInvestorAccess((invAccessRows ?? []) as InvestorAccessRow[]);
    setShareLinks((shareLinkRows ?? []) as LinkRow[]);
    setProfileDrafts(
      Object.fromEntries(
        invProfiles.map((p) => [
          p.id,
          { name: p.name, description: p.description ?? "", drive_url: p.drive_url ?? "" },
        ]),
      ),
    );

    const adminSet = new Set(
      (roles ?? []).filter((r) => r.role === "admin").map((r) => r.user_id),
    );
    const investorSet = new Set(
      (roles ?? []).filter((r) => r.role === "investor").map((r) => r.user_id),
    );
    const customerSet = new Set(
      (roles ?? []).filter((r) => r.role === "customer").map((r) => r.user_id),
    );
    const videoSet = new Set(
      (roles ?? []).filter((r) => r.role === "video").map((r) => r.user_id),
    );
    const projectSet = new Set(
      (roles ?? []).filter((r) => (r.role as string) === "project").map((r) => r.user_id),
    );
    const enrichedProfiles = (profs ?? []).map((p) => ({
      ...(p as ProfileRow),
      is_admin: adminSet.has(p.user_id),
      is_investor: investorSet.has(p.user_id),
      is_customer: customerSet.has(p.user_id),
      is_video: videoSet.has(p.user_id),
      is_project: projectSet.has(p.user_id),
    }));
    const profileMap = new Map(enrichedProfiles.map((p) => [p.user_id, p]));

    setProfiles(enrichedProfiles);
    setSignups((signupRows ?? []) as SignupRow[]);
    setContacts((contactRows ?? []) as ContactSubmissionRow[]);
    setRecentLoginCount(loginTotal ?? (sess ?? []).length);

    const viewsBySession = new Map<string, PageViewRow[]>();
    (views ?? []).forEach((v) => {
      if (!v.session_id) return;
      const arr = viewsBySession.get(v.session_id) ?? [];
      arr.push(v as PageViewRow);
      viewsBySession.set(v.session_id, arr);
    });

    const rows: ActivityRow[] = [];
    const loggedInUserIds = new Set<string>();
    (sess ?? []).forEach((s) => {
      loggedInUserIds.add(s.user_id);
      const prof = profileMap.get(s.user_id);
      const role = prof ? getRoleLabel(prof) : "No portal role";
      const sessionViews = viewsBySession.get(s.id) ?? [];
      if (sessionViews.length === 0) {
        rows.push({
          key: s.id,
          user_id: s.user_id,
          full_name: prof?.full_name ?? null,
          email: prof?.email ?? "—",
          role,
          login_at: s.login_at,
          logout_at: s.logout_at,
          duration_seconds: s.duration_seconds,
          path: "—",
          page_seconds: 0,
          invite_status: "logged_in",
        });
      } else {
        const byPath = new Map<string, number>();
        sessionViews.forEach((v) =>
          byPath.set(v.path, (byPath.get(v.path) ?? 0) + (v.duration_seconds ?? 0)),
        );
        Array.from(byPath.entries())
          .sort((a, b) => b[1] - a[1])
          .forEach(([path, secs]) => {
            rows.push({
              key: `${s.id}-${path}`,
              user_id: s.user_id,
              full_name: prof?.full_name ?? null,
              email: prof?.email ?? "—",
              role,
              login_at: s.login_at,
              logout_at: s.logout_at,
              duration_seconds: s.duration_seconds,
              path,
              page_seconds: secs,
              invite_status: "logged_in",
            });
          });
      }
    });
    // Keep the actual latest invitation visible even after a successful login.
    enrichedProfiles.forEach((p) => {
      if (!p.invite_sent_at && loggedInUserIds.has(p.user_id)) return;
      rows.push({
        key: `invite-${p.user_id}`,
        user_id: p.user_id,
        full_name: p.full_name,
        email: p.email,
        role: getRoleLabel(p),
        login_at: null,
        logout_at: null,
        duration_seconds: null,
        path: "—",
        page_seconds: 0,
        invite_status: p.invite_sent_at ? "invite_sent" : "not_invited",
        invite_sent_at: p.invite_sent_at ?? null,
      });
    });
    setActivity(rows);
  };

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin]);

  const userRows = useMemo<UserListRow[]>(() => {
    const accountEmails = new Set(profiles.map((p) => p.email.toLowerCase()));
    const accountRows: UserListRow[] = profiles.map((p) => ({
      key: `account-${p.user_id}`,
      source: "account",
      user_id: p.user_id,
      full_name: p.full_name,
      email: p.email,
      created_at: p.created_at,
      is_active: p.is_active,
      is_admin: p.is_admin,
      is_investor: p.is_investor,
      is_customer: p.is_customer,
      is_video: p.is_video,
    }));
    const signupRows: UserListRow[] = signups
      .filter((s) => !accountEmails.has(s.email.toLowerCase()))
      .map((s) => ({
        key: `signup-${s.id}`,
        source: "signup",
        full_name: s.name,
        email: s.email,
        created_at: s.created_at,
        is_admin: false,
        is_investor: false,
        is_video: false,
      }));
    return [...accountRows, ...signupRows];
  }, [profiles, signups]);

  const sortedUserRows = useMemo(() => {
    const rows = [...userRows];
    const { key, dir } = userSort;
    const mult = dir === "asc" ? 1 : -1;
    const roleRank = (r: UserListRow) =>
      r.is_admin ? 0 : r.is_investor ? 1 : r.is_video ? 2 : 3;
    const statusRank = (r: UserListRow) =>
      r.source === "signup" ? 2 : r.is_active ? 0 : 1;
    rows.sort((a, b) => {
      let av: string | number = "";
      let bv: string | number = "";
      if (key === "name") {
        av = (a.full_name ?? "").toLowerCase();
        bv = (b.full_name ?? "").toLowerCase();
      } else if (key === "email") {
        av = a.email.toLowerCase();
        bv = b.email.toLowerCase();
      } else if (key === "role") {
        av = roleRank(a);
        bv = roleRank(b);
      } else if (key === "status") {
        av = statusRank(a);
        bv = statusRank(b);
      } else if (key === "signed_up") {
        av = a.created_at ? new Date(a.created_at).getTime() : 0;
        bv = b.created_at ? new Date(b.created_at).getTime() : 0;
      }
      if (av < bv) return -1 * mult;
      if (av > bv) return 1 * mult;
      return 0;
    });
    return rows;
  }, [userRows, userSort]);

  const lastLogins = useMemo(() => {
    const result = new Map<string, string>();
    activity.forEach((row) => {
      if (row.login_at && (!result.has(row.user_id) || row.login_at > (result.get(row.user_id) ?? ""))) result.set(row.user_id, row.login_at);
    });
    return result;
  }, [activity]);

  const accessStatuses = useMemo(() => {
    const map = new Map<string, ReturnType<typeof userAccessStatus>>();
    profiles.forEach((u) => map.set(u.user_id, userAccessStatus(u, lastLogins.get(u.user_id), recentActivity.get(u.user_id), activityNow)));
    return map;
  }, [profiles, lastLogins, recentActivity, activityNow]);

  const visibleAccessProfiles = useMemo(() => {
    const search = accessSearch.trim().toLowerCase();
    const statusRank: Record<string, number> = { active: 0, success: 1, pending: 2, neutral: 3, issue: 4 };
    const rows = profiles
      .filter((u) => `${u.full_name ?? ""} ${u.email}`.toLowerCase().includes(search))
      .filter((u) => matchesPortalFilter(u, portalFilter))
      .filter((u) => accessStatusFilter === "all"
        || (accessStatusFilter === "links"
          ? shareLinks.some((l) => l.user_id === u.user_id || (l.recipient_email ?? "").toLowerCase() === u.email.toLowerCase())
          : accessStatuses.get(u.user_id)?.tone === accessStatusFilter));
    rows.sort((a, b) => {
      const byName = (a.full_name ?? "").localeCompare(b.full_name ?? "") || a.email.localeCompare(b.email);
      if (accessSort === "activity") {
        const latest = (id: string) => Math.max(
          new Date(lastLogins.get(id) ?? 0).getTime(),
          new Date(recentActivity.get(id) ?? 0).getTime(),
        );
        return latest(b.user_id) - latest(a.user_id) || byName;
      }
      if (accessSort === "status") {
        return (statusRank[accessStatuses.get(a.user_id)?.tone ?? "neutral"] - statusRank[accessStatuses.get(b.user_id)?.tone ?? "neutral"]) || byName;
      }
      if (accessSort === "added") {
        return new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime() || byName;
      }
      return byName;
    });
    return rows;
  }, [profiles, shareLinks, accessSearch, portalFilter, accessStatusFilter, accessStatuses, accessSort, lastLogins, recentActivity]);

  // Direct links that belong to a portal user (by account or by recipient email).
  const linksForUser = (userId: string, email: string) =>
    shareLinks.filter((l) => l.user_id === userId || (l.recipient_email ?? "").toLowerCase() === email.toLowerCase());

  // People who only have a personal link (no portal account) — shown in the Investor & user manager.
  const linkRecipients = useMemo(() => {
    if (accessStatusFilter !== "all" && accessStatusFilter !== "links") return [];
    if (portalFilter.length) return []; // link-only people hold no portal
    const accountEmails = new Set(profiles.map((p) => p.email.toLowerCase()));
    const byEmail = new Map<string, LinkRow[]>();
    for (const l of shareLinks) {
      if (!l.no_password || !l.recipient_email) continue;
      const em = l.recipient_email.toLowerCase();
      if (accountEmails.has(em)) continue;
      byEmail.set(em, [...(byEmail.get(em) ?? []), l]);
    }
    const search = accessSearch.trim().toLowerCase();
    return [...byEmail.entries()]
      .map(([em, ls]) => ({
        email: em,
        links: ls,
        name: [ls[0].recipient_first_name, ls[0].recipient_last_name].filter(Boolean).join(" "),
      }))
      .filter((r) => `${r.name} ${r.email}`.toLowerCase().includes(search))
      .sort((a, b) => a.name.localeCompare(b.name) || a.email.localeCompare(b.email));
  }, [shareLinks, profiles, accessSearch, accessStatusFilter, portalFilter]);

  const filteredActivity = useMemo(() => {
    const search = activitySearch.trim().toLowerCase();
    return activity.filter((row) => {
      if (activityUser !== "all" && row.user_id !== activityUser) return false;
      if (!activityInRange(row.login_at ?? row.invite_sent_at, activityPreset, fromDate, toDate)) return false;
      if (!search) return true;
      return [row.full_name ?? "", row.email, row.role, row.path]
        .join(" ")
        .toLowerCase()
        .includes(search);
    });
  }, [activity, activityPreset, activityUser, activitySearch, fromDate, toDate]);

  const portalTime = useMemo(() => summarizePortalTime(filteredActivity), [filteredActivity]);

  const filteredContentViews = useMemo(() => {
    const search = activitySearch.trim().toLowerCase();
    return contentViews.filter((v) => {
      if (activityType === "video" || activityType === "document" || activityType === "project") { if (v.content_type !== activityType) return false; }
      if (activityUser !== "all" && v.user_id !== activityUser) return false;
      if (!activityInRange(v.viewed_at, activityPreset, fromDate, toDate)) return false;
      if (!search) return true;
      const p = profiles.find((x) => x.user_id === v.user_id);
      return [p?.full_name ?? "", p?.email ?? "", v.item_name].join(" ").toLowerCase().includes(search);
    });
  }, [contentViews, activityType, activityUser, activityPreset, activitySearch, fromDate, toDate, profiles]);

  const exportReport = () => {
    const csvCell = (v: string | number | null | undefined) => {
      const s = v === null || v === undefined ? "" : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const fmt = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString() : "");
    const loginsByUser = new Map<string, { count: number; last: string }>();
    activity.forEach((row) => {
      if (!row.login_at) return;
      const cur = loginsByUser.get(row.user_id) ?? { count: 0, last: "" };
      cur.count += 1;
      if (row.login_at > cur.last) cur.last = row.login_at;
      loginsByUser.set(row.user_id, cur);
    });
    const viewsByUser = new Map<string, { videos: Map<string, { count: number; last: string }>; docs: Map<string, { count: number; last: string }>; proj: Map<string, { count: number; last: string }> }>();
    contentViews.forEach((v) => {
      const cur = viewsByUser.get(v.user_id) ?? { videos: new Map(), docs: new Map(), proj: new Map() };
      const bucket = v.content_type === "video" ? cur.videos : v.content_type === "document" ? cur.docs : v.content_type === "project" ? cur.proj : null;
      if (bucket) {
        const item = bucket.get(v.item_name) ?? { count: 0, last: "" };
        item.count += 1;
        if (v.viewed_at > item.last) item.last = v.viewed_at;
        bucket.set(v.item_name, item);
      }
      viewsByUser.set(v.user_id, cur);
    });
    const header = ["Name", "Email", "Portals", "Status", "Invite sent", "Sign-ins", "Last sign-in", "Videos watched", "Video views", "Last video watched", "Documents opened", "Document views", "Last document opened", "Project Run pages opened"];
    const lines = [header.join(",")];
    [...profiles]
      .sort((a, b) => (a.full_name || a.email).localeCompare(b.full_name || b.email))
      .forEach((p) => {
        const portals = [p.is_admin && "Admin", p.is_investor && "Investor portal", p.is_customer && "Customer portal", p.is_video && "Video portal", p.is_project && "Project Run"].filter(Boolean).join(" + ") || "None";
        const status = !p.is_active ? "Suspended" : p.invite_sent_at ? "Invite sent" : "Not invited";
        const logins = loginsByUser.get(p.user_id);
        const views = viewsByUser.get(p.user_id);
        const videoNames = views ? [...views.videos.keys()].join(" | ") : "";
        const videoViews = views ? [...views.videos.values()].reduce((n, x) => n + x.count, 0) : 0;
        const lastVideo = views ? [...views.videos.values()].reduce((m, x) => (x.last > m ? x.last : m), "") : "";
        const docNames = views ? [...views.docs.keys()].join(" | ") : "";
        const docViews = views ? [...views.docs.values()].reduce((n, x) => n + x.count, 0) : 0;
        const lastDoc = views ? [...views.docs.values()].reduce((m, x) => (x.last > m ? x.last : m), "") : "";
        lines.push([
          csvCell(p.full_name ?? ""), csvCell(p.email), csvCell(portals), csvCell(status),
          csvCell(fmt(p.invite_sent_at)), logins?.count ?? 0, csvCell(fmt(logins?.last)),
          csvCell(videoNames), videoViews, csvCell(fmt(lastVideo)),
          csvCell(docNames), docViews, csvCell(fmt(lastDoc)),
          csvCell(views ? [...views.proj.keys()].join(" | ") : ""),
        ].join(","));
      });
    const blob = new Blob([`﻿${lines.join("\n")}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `user-activity-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "Report downloaded", description: `${profiles.length} users exported to CSV.` });
  };

  const sortedActivity = useMemo(() => {
    const rows = [...filteredActivity];
    const { key, dir } = activitySort;
    const mult = dir === "asc" ? 1 : -1;
    rows.sort((a, b) => {
      let av: string | number = "";
      let bv: string | number = "";
      if (key === "name") {
        av = (a.full_name ?? "").toLowerCase();
        bv = (b.full_name ?? "").toLowerCase();
      } else if (key === "email") {
        av = a.email.toLowerCase();
        bv = b.email.toLowerCase();
      } else if (key === "role") {
        av = a.role;
        bv = b.role;
      } else if (key === "login") {
        av = new Date(a.login_at ?? a.invite_sent_at ?? 0).getTime();
        bv = new Date(b.login_at ?? b.invite_sent_at ?? 0).getTime();
      } else if (key === "logout") {
        av = a.logout_at ? new Date(a.logout_at).getTime() : 0;
        bv = b.logout_at ? new Date(b.logout_at).getTime() : 0;
      } else if (key === "duration") {
        av = a.duration_seconds ?? 0;
        bv = b.duration_seconds ?? 0;
      } else if (key === "path") {
        av = a.path;
        bv = b.path;
      } else if (key === "page") {
        av = a.page_seconds;
        bv = b.page_seconds;
      }
      if (av < bv) return -1 * mult;
      if (av > bv) return 1 * mult;
      return 0;
    });
    return rows;
  }, [filteredActivity, activitySort]);

  const [selectedInvitees, setSelectedInvitees] = useState<string[]>([]);
  const callAdmin = async (action: string, payload: Record<string, unknown>) => {
    if (isUserPreview) { toast({ title: "Read-only preview", description: "Exit preview to make changes." }); return null; }
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("admin-users", {
      body: { action, ...payload },
    });
    setBusy(false);
    // On a non-2xx response, read the function's real error message from the
    // response body instead of showing the generic "non-2xx status code".
    let message = (data as { error?: string } | null)?.error ?? null;
    if (!message && error) {
      const ctx = (error as { context?: Response }).context;
      if (ctx) {
        try {
          const body = await ctx.clone().json();
          message = (body as { error?: string }).error ?? null;
        } catch { /* ignore */ }
      }
      if (!message) message = error.message;
    }
    if (error || message) {
      toast({
        title: "Action failed",
        description: message ?? "Unknown error",
        variant: "destructive",
      });
      return null;
    }
    if (action !== "send_reset") toast({ title: "Done" });
    // Refresh every access list so ticks under each heading match what was just saved.
    await Promise.all([load(), loadVideos(), loadProject()]);
    return data;
  };

  // Reset-password emails take a few seconds; give instant feedback and block
  // repeat clicks so one press never sends two emails.
  const [resetPending, setResetPending] = useState<string | null>(null);
  const sendReset = async (email: string) => {
    if (resetPending) return;
    setResetPending(email);
    toast({ title: "Sending reset email…", description: email });
    try {
      const result = await callAdmin("send_reset", { email });
      if (result?.email_sent) toast({ title: "Reset email accepted for delivery", description: `Sent to ${email}. Ask them to check their inbox and spam folder.` });
    } finally {
      setResetPending(null);
    }
  };

  const createInvite = async (
    rolesArr: PortalRole[],
    email = inviteEmail,
    fullName = inviteName,
    sendEmail = true,
    quiet = false,
  ): Promise<boolean> => {
    if (!email) return false;
    if (!quiet) setCreatedEmails([]);
    if (!accessSelected) {
      toast({ title: "Select access first", description: "Choose at least one access level in Section 1.", variant: "destructive" });
      return false;
    }
    if (useOwnPassword && !passwordFeedback.valid) {
      toast({ title: "Check your password", description: "Use 8–72 characters. A few unrelated words are easy to remember.", variant: "destructive" });
      return false;
    }
    // Picking videos / 3D pages grants that section; investor portal stays independent.
    rolesArr = materialRoles(rolesArr, selectedVideoIds, selectedProjectIds) as PortalRole[];
    const data = (await callAdmin("invite", {
      send_email: sendEmail,
      email,
      full_name: fullName,
      ...inviteCredentialOptions(credentialType, ownPassword),
      roles: rolesArr,
      app_origin: window.location.origin,
      replace_access: true,
      investor_profile_ids: selectedProfileIds,
      // Per-file/folder picks refine a ticked folder; empty = whole folder.
      investor_document_items: selectedProfileIds.flatMap((pid) =>
        [...(inviteDocItems[pid] ?? new Map())].map(([id, p]) => ({ profile_id: pid, item_id: id, item_name: p.name, is_folder: p.isFolder })),
      ),
      // A ticked heading means everything under it, even if the list loaded late.
      investor_video_ids: rolesArr.includes("video") ? (selectedVideoIds.length ? selectedVideoIds : videoCatalog.map((v) => v.id)) : [],
      project_page_ids: rolesArr.includes("project") ? (selectedProjectIds.length ? selectedProjectIds : projectCatalog.map((pg) => pg.id)) : [],
    })) as { temp_password?: string; already_existed?: boolean; email_sent?: boolean } | null;
    lastInviteExisted.current = data?.already_existed === true;
    if (data && quiet) return true;
    if (data) {
      setCreatedEmails(sendEmail ? [] : [email.trim().toLowerCase()]);
      const list = rolesArr.length ? rolesArr.join(", ") : "no portal";
      toast(sendEmail
        ? { title: "Welcome email sent", description: `${data.already_existed ? "Existing account updated and invited" : "Invited"} ${email} (${list}).` }
        : { title: data.already_existed ? "Existing account updated — not recreated" : "User created — no email sent", description: `${email} (${list}). No email sent. Copy the portal link when ready.` });
      setInviteEmail("");
      setInviteName("");

      setInviteInvestor(false);
      setInviteCustomer(false);
      setInviteVideo(false);
      setInviteProject(false);
      setSelectedProjectIds([]);
      setInviteAdmin(false);
      setSelectedProfileIds([]);
      setInviteDocItems({});
      setSelectedVideoIds([]);
    }
    return !!data;
  };

  const downloadImportTemplate = () => {
    const csv =
      "first_name,last_name,email\nJane,Doe,jane@example.com\nJohn,Smith,john@example.com\n";
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "user-import-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const parseImportFile = async (file: File) => {
    const text = await file.text();
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) return;
    const splitLine = (line: string) => {
      // Minimal CSV split with quote support
      const out: string[] = [];
      let cur = "";
      let inQ = false;
      for (const ch of line) {
        if (ch === '"') inQ = !inQ;
        else if (ch === "," && !inQ) { out.push(cur.trim()); cur = ""; }
        else cur += ch;
      }
      out.push(cur.trim());
      return out;
    };
    const header = splitLine(lines[0]).map((h) => h.toLowerCase());
    const hasHeader = header.includes("email");
    const emailIdx = hasHeader ? header.indexOf("email") : 2;
    const firstIdx = hasHeader ? header.indexOf("first_name") : 0;
    const lastIdx = hasHeader ? header.indexOf("last_name") : 1;
    const rows: { full_name: string; email: string }[] = [];
    for (const line of lines.slice(hasHeader ? 1 : 0)) {
      const cols = splitLine(line);
      const email = cols[emailIdx] ?? "";
      if (!email) continue;
      const full_name = [cols[firstIdx], cols[lastIdx]].filter(Boolean).join(" ").trim();
      rows.push({ full_name, email });
    }
    setImportRows(rows);
    setImportResults(null);
    setImportFileName(file.name);
    if (rows.length === 0) {
      toast({ title: "No rows found", description: "The file needs an email column.", variant: "destructive" });
    }
  };

  const runBulkImport = async () => {
    if (importRows.length === 0) return;
    if (isUserPreview) { toast({ title: "Read-only preview", description: "Exit preview to make changes." }); return; }
    const data = (await callAdmin("bulk_import", { people: importRows, email_code_only: importOpts.signIn !== "welcome" || portalSignIn === "personal" })) as {
      imported?: number;
      total?: number;
      results?: { email: string; ok: boolean; message: string; user_id?: string }[];
    } | null;
    if (!data) return;
    setImportResults(data.results ?? []);
    const ids = (data.results ?? []).filter((r) => r.ok && r.user_id).map((r) => r.user_id as string);
    for (const uid of ids) {
      if (importOpts.investor) await callAdmin("set_investor", { user_id: uid, make_investor: true });
      if (importOpts.project && projectCatalog.length) {
        await supabase.from("project_page_access").upsert(projectCatalog.map((p) => ({ user_id: uid, file_id: p.id })), { onConflict: "user_id,file_id" });
      }
      if (importOpts.video && videoCatalog.length) {
        await supabase.from("investor_video_access").upsert(videoCatalog.map((v) => ({ user_id: uid, file_id: v.id })), { onConflict: "user_id,file_id" });
      }
    }
    let note = "No emails were sent.";
    if (importOpts.signIn === "welcome" && ids.length) {
      await callAdmin("send_welcome", { user_ids: ids, app_origin: window.location.origin });
      note = "Welcome emails with temporary passwords were sent.";
    } else if (importOpts.signIn === "code" && ids.length) {
      await copyPortalLink();
      note = "The portal sign-in link was copied — paste it to everyone. They sign in with their email and a code.";
    }
    await Promise.all([load(), loadVideos(), loadProject()]);
    toast({ title: "Import finished", description: `${data.imported ?? 0} of ${data.total ?? importRows.length} people added. ${note}` });
  };

  // Create a direct link from the Add users form. Never emails unless send=true.
  // Documents allow multiple ticked files — one link is created per file.
  const linkDocPicks = investorProfiles.flatMap((p) =>
    [...(linkDocSel[p.id] ?? new Map())].map(([id, picked]) => ({ id, name: picked.name, profileId: p.id })),
  );
  const inviteEmailState = inviteEmail;
  const inviteNameState = inviteName;
  const allLinkPicks: { kind: Kind; id: string; name: string; profileId?: string }[] = [
    ...projectCatalog.filter((p) => linkProjectIds.includes(p.id)).map((p) => ({ kind: "project" as Kind, id: p.id, name: p.name })),
    ...videoCatalog.filter((v) => linkVideoIds.includes(v.id)).map((v) => ({ kind: "video" as Kind, id: v.id, name: v.name })),
    ...linkDocPicks.map((d) => ({ kind: "document" as Kind, ...d })),
  ];
  const createLinkFromInvite = async (send: boolean, who?: { email: string; name: string; collect?: string[] }): Promise<boolean> => {
    const inviteEmail = who ? who.email : inviteEmailState;
    const inviteName = who ? who.name : inviteNameState;
    const quiet = !!who;
    if (!inviteEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inviteEmail.trim())) {
      toast({ title: "Enter a valid email address", variant: "destructive" });
      return false;
    }
    const picks = allLinkPicks;
    if (!picks.length) { toast({ title: "Pick a file, video or 3D page first", variant: "destructive" }); return false; }
    const first = (inviteName.trim().split(" ")[0] ?? "").trim();
    const last = inviteName.trim().split(" ").slice(1).join(" ");
    if (linkPersonal && !first) { toast({ title: "Enter at least a first name", variant: "destructive" }); return false; }
    if (!linkPersonal && linkPassword.trim().length < 6) { toast({ title: "Password needs at least 6 characters", variant: "destructive" }); return false; }
    try {
      const created: { id: string; slug: string }[] = [];
      for (const p of picks) {
        const r = await callShareLink("create", linkPersonal
          ? { item_type: p.kind, item_id: p.id, item_name: p.name, profile_id: p.profileId, no_password: true, first_name: first, last_name: last, email: inviteEmail.trim() }
          : { item_type: p.kind, item_id: p.id, item_name: p.name, profile_id: p.profileId, password: linkPassword.trim() });
        created.push(r);
      }
      const urls = created.map((r) => `https://energyforward.com/share/${r.slug}`);
      if (!quiet) void navigator.clipboard.writeText(urls.join("\n"));
      if (quiet) {
        who?.collect?.push(...urls.map((u) => `${inviteEmail.trim()}: ${u}`));
        if (send && linkPersonal) for (const r of created) await callShareLink("send_email", { id: r.id });
        return true;
      }
      if (send && linkPersonal) {
        let sent = 0;
        for (const r of created) {
          try { await callShareLink("send_email", { id: r.id }); sent++; }
          catch (e) { toast({ title: "One email failed", description: (e as Error).message, variant: "destructive" }); }
        }
        toast({ title: `Sent ${sent} of ${created.length} email${created.length > 1 ? "s" : ""}`, description: `To ${inviteEmail.trim()} — one email per link.` });
      } else {
        toast({ title: `${created.length} link${created.length > 1 ? "s" : ""} copied — no email sent`, description: "Paste into your own email when you're ready (one link per line)." });
      }
      setInviteEmail(""); setInviteName(""); setLinkProjectIds([]); setLinkVideoIds([]); setLinkDocSel({}); setLinkPassword("");
      await load();
      return true;
    } catch (e) {
      if (quiet) throw e;
      toast({ title: "Could not create link", description: (e as Error).message, variant: "destructive" });
      return false;
    }
  };

  // Bulk import with exactly the same choices as "Invite one person".
  const bulkImportRunning = useRef(false);
  const lastInviteExisted = useRef(false);
  const [bulkStatus, setBulkStatus] = useState<{ done: number; total: number; current: string } | null>(null);
  const [bulkDoneAction, setBulkDoneAction] = useState<string | null>(null);
  const runBulkSame = async (action: "account" | "invite" | "link" | "link_send") => {
    if (!importRows.length || bulkImportRunning.current) return;
    if (!canCreateInvite) return;
    if (isUserPreview) { toast({ title: "Read-only preview", description: "Exit preview to make changes." }); return; }
    if (inviteAdmin && !window.confirm(`Give full admin access to all ${importRows.length} people?`)) return;
    bulkImportRunning.current = true;
    setBulkDoneAction(null);
    setBulkStatus({ done: 0, total: importRows.length, current: "" });
    toast({ title: `Working on ${importRows.length} people…` });
    const results: { email: string; ok: boolean; message: string }[] = [];
    const links: string[] = [];
    const roles: PortalRole[] = [];
    if (inviteAdmin) roles.push("admin");
    if (inviteInvestor) roles.push("investor");
    if (inviteCustomer) roles.push("customer");
    if (inviteVideo) roles.push("video");
    if (inviteProject) roles.push("project");
    try {
      const seen = new Set<string>();
      for (const row of importRows) {
        const normalized = row.email.trim().toLowerCase();
        if (seen.has(normalized)) { results.push({ email: row.email, ok: false, message: "Duplicate in list — skipped" }); continue; }
        seen.add(normalized);
        const name = row.full_name || row.email.split("@")[0];
        setBulkStatus({ done: results.length, total: importRows.length, current: row.email });
        try {
          const ok = action === "link" || action === "link_send"
            ? await createLinkFromInvite(action === "link_send", { email: row.email, name, collect: links })
            : await createInvite([...roles], row.email, row.full_name, action === "invite", true);
          results.push({ email: row.email, ok, message: ok ? `${lastInviteExisted.current ? "Existing account updated" : "Created"} — ${action === "invite" || action === "link_send" ? "email sent" : "no email sent"}` : "Failed" });
        } catch (e) { results.push({ email: row.email, ok: false, message: (e as Error).message }); }
      }
      setImportResults(results);
      if (links.length) await navigator.clipboard.writeText(links.join("\n")).catch(() => undefined);
      await Promise.all([load(), loadVideos(), loadProject()]);
      const okCount = results.filter((r) => r.ok).length;
      setBulkDoneAction(action);
      toast({ title: "Import finished", description: `${okCount} of ${results.length} people done.${links.length ? " All links copied (email: link, one per line)." : ""}` });
    } finally { bulkImportRunning.current = false; setBulkStatus(null); }
  };

  const renderAccessSections = () => (
    <>
            <div className="md:col-span-12 ef-access-permissions text-sm">
              <h3 className="ef-subsection-title">1 · Access level</h3>
              <div className="flex flex-wrap gap-6 pb-3 mb-3 border-b">
                <label className="flex items-center gap-2 font-semibold">
                  <input type="checkbox" checked={inviteAdmin} onChange={(e) => setInviteAdmin(e.target.checked)} />
                  Full admin access
                </label>
                <label className="flex items-center gap-2 font-semibold">
                  <input type="checkbox" checked={inviteInvestor} onChange={(e) => setInviteInvestor(e.target.checked)} />
                  Investor portal <span className="font-normal text-xs text-muted-foreground">(portal pages only)</span>
                </label>
                <label className="flex items-center gap-2 font-semibold">
                  <input type="checkbox" checked={inviteCustomer} onChange={(e) => setInviteCustomer(e.target.checked)} />
                  Customer portal <span className="font-normal text-xs text-muted-foreground">(portal pages only)</span>
                </label>
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                <fieldset className="ef-permission-group ef-section--invite">
                  <legend className="ef-subsection-title">1A · Project 3D Demo</legend>
                  <label className={`flex items-center gap-2 text-xs font-semibold uppercase mb-1 `}>
                    <input type="checkbox" checked={inviteProject} onChange={(e) => { setInviteProject(e.target.checked); setSelectedProjectIds(e.target.checked ? projectCatalog.map((pg) => pg.id) : []); }} />
                    Project 3D Demo
                  </label>
                  {projectCatalog.length === 0 && <span className="text-muted-foreground">{projectCatalogMsg}</span>}
                  {projectCatalog.map((pg) => (
                    <label key={pg.id} className={`flex items-center gap-2 ml-5 ${!inviteProject ? "opacity-50 cursor-not-allowed" : ""}`} title={!inviteProject ? "Enable Project 3D Demo first" : undefined}>
                      <input
                        type="checkbox"
                        disabled={!inviteProject}
                        checked={selectedProjectIds.includes(pg.id)}
                        onChange={(e) => {
                          const on = e.target.checked;
                          setSelectedProjectIds((prev) => on ? [...prev, pg.id] : prev.filter((id) => id !== pg.id));
                        }}
                      />
                      <span className="min-w-0 break-words">{pg.name}</span>
                    </label>
                  ))}
                </fieldset>
                <fieldset className="ef-permission-group ef-section--materials">
                  <legend className="ef-subsection-title">1B · Videos</legend>
                  <label className={`flex items-center gap-2 text-xs font-semibold uppercase mb-1 `}>
                    <input type="checkbox" checked={inviteVideo} onChange={(e) => { setInviteVideo(e.target.checked); setSelectedVideoIds(e.target.checked ? videoCatalog.map((v) => v.id) : []); }} />
                    Videos
                  </label>
                  {videoCatalog.length === 0 && <span className="text-muted-foreground">{videoCatalogMsg}</span>}
                  {videoCatalog.map((v) => (
                    <label key={v.id} className={`flex items-center gap-2 ml-5 ${!inviteVideo ? "opacity-50 cursor-not-allowed" : ""}`} title={!inviteVideo ? "Enable Videos first" : undefined}>
                      <input
                        type="checkbox"
                        disabled={!inviteVideo}
                        checked={selectedVideoIds.includes(v.id)}
                        onChange={(e) => {
                          const on = e.target.checked;
                          setSelectedVideoIds((prev) => on ? [...prev, v.id] : prev.filter((id) => id !== v.id));
                        }}
                      />
                      <span className="min-w-0 break-words">{v.name.replace(/\.[^.]+$/, "")}</span>
                    </label>
                  ))}
                </fieldset>
                <fieldset className="ef-permission-group ef-section--people">
                  <legend className="ef-subsection-title">1C · Documents</legend>
                  {investorProfiles.length === 0 && <span className="text-muted-foreground">No document folder set up</span>}
                  {investorProfiles.map((p) => {
                    const on = selectedProfileIds.includes(p.id);
                    const sel = inviteDocItems[p.id] ?? new Map();
                    return (
                    <div key={p.id}>
                      <label className={`flex items-center gap-2 text-xs font-semibold uppercase mb-1 `}>
                        <input
                          type="checkbox"
                          checked={on}
                          onChange={(e) => {
                            setSelectedProfileIds((prev) => e.target.checked ? [...prev, p.id] : prev.filter((id) => id !== p.id));
                            if (!e.target.checked) setInviteDocItems((s) => ({ ...s, [p.id]: new Map() }));
                          }}
                        />
                        Documents (Data Room){on && !sel.size ? " — whole folder" : ""}
                      </label>
                      <div className="ml-5 rounded border p-2 max-h-72 overflow-y-auto">
                        <p className="text-xs text-muted-foreground mb-1">Ticking a folder ticks everything inside it; untick single files to leave them out. Nothing ticked = the whole folder.</p>
                        <DriveSelectTree
                          profileId={p.id}
                          selection={on ? sel : new Map()}
                          onChange={(next) => setInviteDocItems((s) => ({ ...s, [p.id]: next }))}
                          disabled={!on}
                          disabledHint="Tick Documents (Data Room) first"
                        />
                      </div>
                    </div>
                    );
                  })}
                </fieldset>
              </div>
            </div>
            {accessSelected && <fieldset className="md:col-span-12 ef-form-group ef-section--invite text-sm">
              <legend className="ef-subsection-title">2B · Credential type</legend>
              <div className="flex flex-col gap-4">
                <label className="flex items-start gap-2 font-semibold">
                  <input type="radio" name="portal-sign-in" className="mt-1" checked={credentialType === "personal"} onChange={() => setCredentialType("personal")} />
                  <span>Customized level <span className="font-normal text-xs text-muted-foreground">(no password — they only type their email; expires in 2 weeks)</span></span>
                </label>
                <label className="flex items-start gap-2 font-semibold">
                  <input type="radio" name="portal-sign-in" className="mt-1" checked={credentialType === "password"} onChange={() => setCredentialType("password")} />
                  <span>Email and password credential <span className="font-normal text-xs text-muted-foreground">(link with password — welcome email includes their email and temporary password; they set their own at first sign-in)</span></span>
                </label>
                <label className="flex items-start gap-2 font-semibold">
                  <input type="radio" name="portal-sign-in" className="mt-1" checked={credentialType === "custom"} onChange={() => setCredentialType("custom")} />
                  <span>Use a customized password</span>
                </label>
                {useOwnPassword && (
                  <div className="max-w-sm ml-5 space-y-2">
                    <Label htmlFor="invite-custom-password">Customized password</Label>
                    <div className="flex items-center gap-2">
                      <Input id="invite-custom-password" type={showOwnPassword ? "text" : "password"} value={ownPassword} onChange={(e) => setOwnPassword(e.target.value)} placeholder="At least 8 characters" autoComplete="new-password" aria-invalid={ownPassword.length > 0 && !passwordFeedback.valid} aria-describedby="invite-password-guidance invite-password-feedback" />
                      <Button type="button" variant="outline" size="icon" aria-label={showOwnPassword ? "Hide password" : "Show password"} title={showOwnPassword ? "Hide password" : "Show password"} aria-pressed={showOwnPassword} onClick={() => setShowOwnPassword((shown) => !shown)}><Eye className="h-4 w-4" /></Button>
                    </div>
                    <p id="invite-password-guidance" className="text-xs text-muted-foreground">Use 8–72 characters. Try a few unrelated words you can remember; avoid names or email addresses. No special-symbol combination is required.</p>
                    <p id="invite-password-feedback" aria-live="polite" className={`text-xs font-semibold ${ownPassword.length > 0 && !passwordFeedback.valid ? "text-destructive" : "text-muted-foreground"}`}>{passwordFeedback.length} characters · {passwordFeedback.remaining > 0 ? `${passwordFeedback.remaining} more needed (minimum 8)` : passwordFeedback.length > 72 ? "Too long (maximum 72)" : "Length requirement met"}</p>
                    <p className="text-xs text-muted-foreground">The welcome invite includes their email and this password only when you send it. They won't be asked to change it. Without an invite email, share the password yourself.</p>
                  </div>
                )}
              </div>
            </fieldset>}

    </>
  );

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail) return;
    if (inviteAdmin) {
      setConfirmAdminInvite(true);
      return;
    }
    const rolesArr: PortalRole[] = [];
    if (inviteInvestor) rolesArr.push("investor");
    if (inviteCustomer) rolesArr.push("customer");
    if (inviteVideo) rolesArr.push("video");
    if (inviteProject) rolesArr.push("project");
    await createInvite(rolesArr);
  };

  const handleSignupInvite = async (row: UserListRow) => {
    const data = (await callAdmin("invite", {
      email: row.email,
      full_name: row.full_name ?? "",
      role: "investor",
    })) as { temp_password?: string } | null;
    if (data) {
      toast({
        title: "Welcome email sent",
        description: `An invitation email has been sent to ${row.email}.`,
      });
    }
  };

  const handleSetPassword = async (user_id: string, email: string) => {
    const password = window.prompt(`Enter new password for ${email} (min 8 chars):`);
    if (!password) return;
    if (password.length < 8) {
      toast({
        title: "Password too short",
        description: "Min 8 characters",
        variant: "destructive",
      });
      return;
    }
    await callAdmin("set_password", { user_id, password });
  };

  const handleDelete = async (user_id: string, email: string) => {
    if (deletingUsersRef.current) return;
    if (!window.confirm(`Permanently delete ${email}? This removes their account, all portal access, and any direct links made for them. This cannot be undone.`)) return;
    await deleteUsers([user_id]);
  };

  const deleteUsers = async (ids: string[]) => {
    if (deletingUsersRef.current || isUserPreview) return;
    deletingUsersRef.current = true;
    setDeletingUsers(true);
    toast({ title: "Deleting selected users…" });
    try {
      const result = await deleteSelectedAccounts(ids, user?.id, async (id) => await callAdmin("delete_user", { user_id: id }) as { ok?: boolean } | null);
      setSelectedInvitees(result.failed);
      await Promise.all([load(), loadPortalLinks()]);
      toast({ title: result.failed.length ? `${result.deleted.length} deleted; ${result.failed.length} failed` : `${result.deleted.length} ${result.deleted.length === 1 ? "user deleted" : "users deleted"}`, description: result.failed.length ? "Failed accounts remain selected. Check the error and retry." : "Accounts, links, activity and portal-entry records were permanently removed. No emails sent.", variant: result.failed.length ? "destructive" : "default" });
    } catch (error) { toast({ title: "Deletion failed", description: error instanceof Error ? error.message : "Please try again.", variant: "destructive" }); }
    finally { deletingUsersRef.current = false; setDeletingUsers(false); }
  };

  const openEditName = (row: UserListRow) => {
    setEditNameUser(row);
    setEditNameValue(row.full_name ?? "");
  };

  const submitEditName = async () => {
    if (!editNameUser?.user_id) return;
    await callAdmin("update_name", {
      user_id: editNameUser.user_id,
      full_name: editNameValue,
    });
    setEditNameUser(null);
  };

  const handleDeleteSignup = async (row: UserListRow) => {
    await callAdmin("delete_signup", { email: row.email });
    setPendingDeleteSignup(null);
  };

  const saveInvestorProfile = async (p: InvestorProfile) => {
    const draft = profileDrafts[p.id];
    if (!draft) return;
    const { error } = await supabase
      .from("investor_profiles")
      .update({
        name: draft.name.trim() || p.name,
        description: draft.description.trim() || null,
        drive_url: draft.drive_url.trim() || null,
      })
      .eq("id", p.id);
    if (error) {
      toast({ title: "Save failed", description: error.message, variant: "destructive" });
      return;
    }
    const newName = draft.name.trim();
    if (newName && newName !== p.name && draft.drive_url.trim()) {
      const { data: rn, error: rnErr } = await supabase.functions.invoke("investor-drive", {
        body: { action: "rename_folder", profile_id: p.id },
      });
      if (rnErr || !rn?.ok) {
        let details = rnErr?.message ?? "";
        try { details = await (rnErr as { context?: Response })?.context?.text?.() ?? details; } catch { /* ignore */ }
        toast({ title: "Saved, but Drive folder not renamed", description: details || "Google Drive refused the rename.", variant: "destructive" });
        await load();
        return;
      }
      toast({ title: "Profile saved", description: `${newName} updated here and in Google Drive.` });
      await load();
      return;
    }
    toast({ title: "Profile saved", description: `${draft.name} updated.` });
    await load();
  };

  const toggleUserProfileAccess = async (
    userId: string,
    profileId: string,
    grant: boolean,
  ) => {
    const { error } = grant
      ? await supabase
          .from("investor_profile_access")
          .upsert({ user_id: userId, profile_id: profileId }, { onConflict: "user_id,profile_id" })
      : await supabase
          .from("investor_profile_access")
          .delete()
          .eq("user_id", userId)
          .eq("profile_id", profileId)
          .then(async (r) => {
            await supabase.from("investor_document_access").delete().eq("user_id", userId).eq("profile_id", profileId);
            return r;
          });
    if (error) {
      toast({ title: "Update failed", description: error.message, variant: "destructive" });
      return;
    }
    await load();
  };

  const loadVideos = async () => {
    const catalogUrl = `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/investor-videos?action=catalog`;
    const fetchCatalog = async (token: string) =>
      fetch(catalogUrl, {
        headers: {
          Authorization: `Bearer ${token}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string,
        },
      });
    const { data: s } = await supabase.auth.getSession();
    let res = await fetchCatalog(s.session?.access_token ?? "");
    if (res.status === 401) {
      // Token may be stale — force a refresh and retry once.
      const { data: refreshed } = await supabase.auth.refreshSession();
      if (refreshed.session) res = await fetchCatalog(refreshed.session.access_token);
    }
    const { data: acc } = await supabase.from("investor_video_access").select("user_id, file_id");
    const body = await res.json().catch(() => ({}));
    if (res.ok) {
      const videos = (body.videos ?? []) as VideoCatalogItem[];
      setVideoCatalog(videos);
      setVideoDescriptionDrafts(Object.fromEntries(videos.map((video) => [video.id, video.description ?? ""])));
      setVideoCatalogMsg((body.videos ?? []).length ? "" : "No videos in the folder yet.");
    } else setVideoCatalogMsg(body.error ?? "Could not load videos.");
    setVideoAccess((acc ?? []) as { user_id: string; file_id: string }[]);
  };

  useEffect(() => {
    if (isAdmin) loadVideos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  const loadProject = async () => {
    const url = `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/project-pages?action=catalog`;
    const go = (t: string) => fetch(url, { headers: { Authorization: `Bearer ${t}`, apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string } });
    const { data: s } = await supabase.auth.getSession();
    let res = await go(s.session?.access_token ?? "");
    if (res.status === 401) {
      const { data: r } = await supabase.auth.refreshSession();
      if (r.session) res = await go(r.session.access_token);
    }
    const body = await res.json().catch(() => ({}));
    if (res.ok) {
      setProjectCatalog(body.pages ?? []);
      setProjectDescriptionDrafts(Object.fromEntries((body.pages ?? []).map((pg: { id: string; description?: string }) => [pg.id, pg.description ?? ""])));
      setProjectCatalogMsg((body.pages ?? []).length ? "" : "No HTML pages in the Project Run folder yet.");
    } else setProjectCatalogMsg(body.error ?? "Could not load Project Run pages.");
    const { data: acc } = await supabase.from("project_page_access").select("user_id, file_id");
    setProjectAccess((acc ?? []) as { user_id: string; file_id: string }[]);
  };

  useEffect(() => {
    if (isAdmin) loadProject();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  const toggleProjectAccess = async (userId: string, fileId: string, grant: boolean) => {
    const { error } = grant
      ? await supabase.from("project_page_access").upsert({ user_id: userId, file_id: fileId }, { onConflict: "user_id,file_id" })
      : await supabase.from("project_page_access").delete().eq("user_id", userId).eq("file_id", fileId);
    if (error) {
      toast({ title: "Update failed", description: error.message, variant: "destructive" });
      return;
    }
    await loadProject();
  };

  const toggleVideoAccess = async (userId: string, fileId: string, grant: boolean) => {
    const { error } = grant
      ? await supabase
          .from("investor_video_access")
          .upsert({ user_id: userId, file_id: fileId }, { onConflict: "user_id,file_id" })
      : await supabase.from("investor_video_access").delete().eq("user_id", userId).eq("file_id", fileId);
    if (error) {
      toast({ title: "Update failed", description: error.message, variant: "destructive" });
      return;
    }
    await loadVideos();
  };

  const [bulkMode, setBulkMode] = useState<"add" | "remove" | "delete">("add");
  const [bulkApplying, setBulkApplying] = useState(false);
  const bulkApplyingRef = useRef(false);
  const emptyBulk = { investor: false, customer: false, project: false, projectPages: [] as string[], video: false, videos: [] as string[], docs: [] as string[] };
  const [bulk, setBulk] = useState(emptyBulk);
  const [bulkDocItems, setBulkDocItems] = useState<Record<string, Selection>>({});
  const applyBulkAccess = async () => {
    if (bulkApplyingRef.current || busy) return;
    if (isUserPreview) { toast({ title: "Read-only preview", description: "Exit preview to make changes." }); return; }
    const ids = selectedInvitees;
    const add = bulkMode === "add";
    if (bulkMode === "delete") {
      if (!window.confirm(`Permanently delete ${ids.length} selected ${ids.length === 1 ? "user" : "users"}? Their account, email, access and direct links are removed everywhere. This cannot be undone. No emails will be sent.`)) return;
      await deleteUsers(ids);
      return;
    }
    if (!add) {
      if (!window.confirm(`Remove ALL access from ${ids.length} selected ${ids.length === 1 ? "user" : "users"}? Portal, admin, videos, documents, folders and Project 3D Demo access will be removed and their direct links permanently deleted. Account history remains. No emails will be sent.`)) return;
      bulkApplyingRef.current = true;
      setBulkApplying(true);
      try {
        const count = await removeSelectedAccess(ids, user?.id, (userIds) => supabase.rpc("remove_selected_user_access", { _user_ids: userIds }));
        await Promise.all([load(), loadVideos(), loadProject()]);
        setBulk(emptyBulk);
        setBulkDocItems({});
        setSelectedInvitees([]);
        toast({ title: `All access removed for ${count} ${count === 1 ? "user" : "users"}`, description: "Their direct links were deleted. No emails were sent." });
      } catch (error) {
        toast({ title: "Access removal failed", description: error instanceof Error ? error.message : "Please try again.", variant: "destructive" });
      } finally {
        bulkApplyingRef.current = false;
        setBulkApplying(false);
      }
      return;
    }
    const nothing = !bulk.investor && !bulk.customer && !bulk.project && !bulk.video && !bulk.docs.length;
    if (nothing) { toast({ title: "Tick at least one thing to change" }); return; }
    if (!window.confirm(`${add ? "Give" : "Remove"} the ticked access ${add ? "to" : "from"} ${ids.length} people? No emails will be sent.`)) return;
    for (const uid of ids) {
      if (bulk.investor) await callAdmin("set_investor", { user_id: uid, make_investor: add });
      if (bulk.customer) await callAdmin("set_customer", { user_id: uid, make_customer: add });
      if (bulk.project) {
        if (add) {
          await callAdmin("set_project", { user_id: uid, make_project: true });
          if (bulk.projectPages.length) await supabase.from("project_page_access").upsert(bulk.projectPages.map((f) => ({ user_id: uid, file_id: f })), { onConflict: "user_id,file_id" });
        } else if (bulk.projectPages.length) {
          await supabase.from("project_page_access").delete().eq("user_id", uid).in("file_id", bulk.projectPages);
        } else {
          await callAdmin("set_project", { user_id: uid, make_project: false });
          await supabase.from("project_page_access").delete().eq("user_id", uid);
        }
      }
      if (bulk.video) {
        if (add) {
          await callAdmin("set_video", { user_id: uid, make_video: true });
          if (bulk.videos.length) await supabase.from("investor_video_access").upsert(bulk.videos.map((f) => ({ user_id: uid, file_id: f })), { onConflict: "user_id,file_id" });
        } else if (bulk.videos.length) {
          await supabase.from("investor_video_access").delete().eq("user_id", uid).in("file_id", bulk.videos);
        } else {
          await callAdmin("set_video", { user_id: uid, make_video: false });
          await supabase.from("investor_video_access").delete().eq("user_id", uid);
        }
      }
      for (const pid of bulk.docs) {
        const items = [...(bulkDocItems[pid] ?? new Map())];
        if (add) {
          await supabase.from("investor_profile_access").upsert({ user_id: uid, profile_id: pid }, { onConflict: "user_id,profile_id" });
          if (items.length)
            await supabase.from("investor_document_access").upsert(
              items.map(([id, p]) => ({ user_id: uid, profile_id: pid, item_id: id, item_name: p.name, is_folder: p.isFolder })),
              { onConflict: "user_id,profile_id,item_id" },
            );
        } else if (items.length) {
          await supabase.from("investor_document_access").delete().eq("user_id", uid).eq("profile_id", pid).in("item_id", items.map(([id]) => id));
        } else {
          await supabase.from("investor_document_access").delete().eq("user_id", uid).eq("profile_id", pid);
          await supabase.from("investor_profile_access").delete().eq("user_id", uid).eq("profile_id", pid);
        }
      }
    }
    await Promise.all([load(), loadVideos(), loadProject()]);
    setBulk(emptyBulk);
    setBulkDocItems({});
    toast({ title: `Access updated for ${ids.length} people` });
  };

  const copyVideoLink = async (fileId: string) => {
    const url = `${window.location.origin}/investor/videos?video=${encodeURIComponent(fileId)}&login=1`;
    await navigator.clipboard.writeText(url);
    toast({ title: "Video link copied", description: "The recipient must sign in and have access to this video." });
  };

  const optimizeVideo = async (video: VideoCatalogItem) => {
    setOptimizingVideoId(video.id);
    const { data: sessionData } = await supabase.auth.getSession();
    const res = await fetch(
      `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/investor-videos?action=optimize&file_id=${encodeURIComponent(video.id)}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${sessionData.session?.access_token ?? ""}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string,
        },
      },
    );
    const body = await res.json().catch(() => ({}));
    setOptimizingVideoId(null);
    if (!res.ok) {
      toast({ title: "Could not optimize", description: body.error ?? "Please try again.", variant: "destructive" });
      return;
    }
    toast({
      title: body.already ? "Already optimized" : "Video optimized",
      description: body.already ? `${video.name} already starts playing fast.` : `${video.name} will now start playing much faster.`,
    });
  };

  const saveProjectDescription = async (pg: { id: string; name: string }) => {
    setSavingProjectId(pg.id);
    const { data: sessionData } = await supabase.auth.getSession();
    const res = await fetch(
      `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/project-pages?action=save-description&file_id=${encodeURIComponent(pg.id)}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${sessionData.session?.access_token ?? ""}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ description: projectDescriptionDrafts[pg.id] ?? "" }),
      },
    );
    const body = await res.json().catch(() => ({}));
    setSavingProjectId(null);
    if (!res.ok) {
      toast({ title: "Description not saved", description: body.error ?? "Please try again.", variant: "destructive" });
      return;
    }
    toast({ title: "Description saved", description: `Updated ${pg.name}.` });
  };

  const saveVideoDescription = async (video: VideoCatalogItem) => {
    setSavingVideoId(video.id);
    const { data: sessionData } = await supabase.auth.getSession();
    const res = await fetch(
      `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/investor-videos?action=save-description&file_id=${encodeURIComponent(video.id)}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${sessionData.session?.access_token ?? ""}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ description: videoDescriptionDrafts[video.id] ?? "" }),
      },
    );
    const body = await res.json().catch(() => ({}));
    setSavingVideoId(null);
    if (!res.ok) {
      toast({ title: "Description not saved", description: body.error ?? "Please try again.", variant: "destructive" });
      return;
    }
    toast({ title: "Description saved", description: video.descriptionSource === "document" ? "The matching document still takes priority." : `Updated ${video.name}.` });
    await loadVideos();
  };


  const inviteFromContact = async (
    row: ContactSubmissionRow,
    rolesArr: PortalRole[],
    profileIds: string[] = [],
  ) => {
    const data = (await callAdmin("invite", {
      email: row.email,
      full_name: row.full_name,
      roles: rolesArr,
      investor_profile_ids: profileIds,
    })) as { temp_password?: string } | null;
    if (data) {
      await supabase
        .from("contact_submissions")
        .update({ status: "invited" })
        .eq("id", row.id);
      toast({
        title: "Invite sent",
        description: `${row.email} invited (${rolesArr.join(", ") || "no portal"}). Status will update to resolved once they sign in.`,
      });
      await load();
    }
  };

  const updateContactStatus = async (
    row: ContactSubmissionRow,
    status: ContactSubmissionRow["status"],
  ) => {
    const { error } = await supabase
      .from("contact_submissions")
      .update({ status })
      .eq("id", row.id);
    if (error) {
      toast({ title: "Update failed", description: error.message, variant: "destructive" });
      return;
    }
    await load();
  };

  const deleteContact = async (row: ContactSubmissionRow) => {
    if (!window.confirm(`Delete inquiry from ${row.email}? This cannot be undone.`)) return;
    const { error } = await supabase.from("contact_submissions").delete().eq("id", row.id);
    if (error) {
      toast({ title: "Delete failed", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Inquiry deleted" });
    await load();
  };

  const formatDuration = (s: number | null | undefined) => {
    if (!s) return "—";
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}m ${sec}s`;
  };

  const formatCompact = (iso: string | null | undefined) => {
    if (!iso) return "—";
    const d = new Date(iso);
    return d.toLocaleString(undefined, {
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  };

  const toggleUserSort = (key: UserSortKey) =>
    setUserSort((p) =>
      p.key === key ? { key, dir: p.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" },
    );
  const toggleActivitySort = (key: ActivitySortKey) =>
    setActivitySort((p) =>
      p.key === key ? { key, dir: p.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" },
    );

  const SortIcon = ({ active, dir }: { active: boolean; dir: SortDir }) => {
    if (!active) return <ArrowUpDown className="w-3.5 h-3.5 opacity-40" />;
    return dir === "asc" ? (
      <ArrowUp className="w-3.5 h-3.5" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5" />
    );
  };

  const copyCred = async () => {
    if (!tempCred) return;
    await navigator.clipboard.writeText(
      `Email: ${tempCred.email}\nTemporary password: ${tempCred.password}`,
    );
    toast({ title: "Copied to clipboard" });
  };

  if (loading) return <div className="p-12 text-center">Loading…</div>;
  if (!isAdmin) return null;

  return (
    <div className="ef-admin">
      <div className="ef-topbar">
        <div className="ef-brand">energyforward<span className="dot">.</span></div>
        <nav aria-label="Portal navigation">
          <a
            onClick={() => navigate("/customer")}
            style={{ color: "rgba(238,234,226,0.78)", cursor: "pointer" }}
            onMouseEnter={(e) => (e.currentTarget.style.color = "#E8B14A")}
            onMouseLeave={(e) => (e.currentTarget.style.color = "rgba(238,234,226,0.78)")}
          >
            customer portal
          </a>
          <a
            onClick={() => navigate("/investor")}
            style={{ color: "rgba(238,234,226,0.78)", cursor: "pointer" }}
            onMouseEnter={(e) => (e.currentTarget.style.color = "#E8B14A")}
            onMouseLeave={(e) => (e.currentTarget.style.color = "rgba(238,234,226,0.78)")}
          >
            investor portal
          </a>
          <a
            onClick={() => navigate("/")}
            style={{ color: "rgba(238,234,226,0.78)", cursor: "pointer" }}
            onMouseEnter={(e) => (e.currentTarget.style.color = "#E8B14A")}
            onMouseLeave={(e) => (e.currentTarget.style.color = "rgba(238,234,226,0.78)")}
          >
            home
          </a>
        </nav>
        <div className="flex items-center gap-4">
          <div className="ef-status"><span className="ef-pulse" /> Admin Console · Operating in Stealth</div>
          <Button
            variant="outline"
            size="sm"
            className="ef-ghost-btn"
            onClick={() => navigate("/")}
          >
            <ExternalLink className="w-3.5 h-3.5 mr-1" /> View Site
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="ef-ghost-btn"
            onClick={async () => {
              if (isUserPreview) { exitUserPreview(); return; }
              await supabase.auth.signOut();
              navigate("/");
            }}
          >
            <LogOut className="w-3.5 h-3.5 mr-1" /> {isUserPreview ? "Exit preview" : "Sign Out"}
          </Button>
        </div>
      </div>
    <main className="container mx-auto px-4 py-6">
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <span className="ef-rule" />
          <span className="ef-stat-label">Control</span>
        </div>
        <h1 className="text-4xl md:text-5xl font-bold tracking-tight">Admin Dashboard</h1>
        <p className="mt-2" style={{color:"var(--ef-muted)"}}>Manage admins, investor portal &amp; customer portal access, website signups, and activity.</p>
      </div>

      <div className="grid md:grid-cols-3 gap-4 mb-8">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Users className="w-4 h-4" /> Total Contacts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{userRows.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" /> Admins
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{profiles.filter((p) => p.is_admin).length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Activity className="w-4 h-4" /> Logins Tracked
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{recentLoginCount}</p>
          </CardContent>
        </Card>
      </div>

      <div className="ef-panel-controls">
        <Button size="sm" variant="outline" className="ef-ghost-btn" onClick={() => document.querySelectorAll<HTMLDetailsElement>("details.ef-collapse:not(.ef-collapse--nested)").forEach((d) => { d.open = true; })}>Expand all sections</Button>
        <Button size="sm" variant="outline" className="ef-ghost-btn" onClick={() => document.querySelectorAll<HTMLDetailsElement>("details.ef-collapse").forEach((d) => { d.open = false; })}>Collapse all sections</Button>
      </div>

      <Collapse title={<>
            <Users className="w-5 h-5" /> Investor & user manager{" "}
            <span className="text-sm font-normal text-muted-foreground">
              — who can see which portals, folders, videos and Project Run pages
            </span>
      </>}>
        <CardContent className="ef-access-manager">
          <div className="ef-access-toolbar">
          <Input
            aria-label="Search investor and user manager"
            placeholder="Search by name or email…"
            value={accessSearch}
            onChange={(e) => setAccessSearch(e.target.value)}
            className="max-w-sm"
          />
          <Select value={accessStatusFilter} onValueChange={(v) => setAccessStatusFilter(v as typeof accessStatusFilter)}>
            <SelectTrigger className="w-[190px]" aria-label="Filter users by status">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="active">Recently active</SelectItem>
              <SelectItem value="success">Signed in</SelectItem>
              <SelectItem value="pending">Invite pending</SelectItem>
              <SelectItem value="neutral">Not invited</SelectItem>
              <SelectItem value="issue">Blocked / needs access</SelectItem>
              <SelectItem value="links">Has direct links</SelectItem>
            </SelectContent>
          </Select>
          <Select value={accessSort} onValueChange={(v) => setAccessSort(v as typeof accessSort)}>
            <SelectTrigger className="w-[210px]" aria-label="Sort users">
              <SelectValue placeholder="Sort: Name" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name">Sort: Name (A–Z)</SelectItem>
              <SelectItem value="activity">Sort: Recently active first</SelectItem>
              <SelectItem value="status">Sort: Status</SelectItem>
              <SelectItem value="added">Sort: Newest sign-up</SelectItem>
            </SelectContent>
          </Select>
          <fieldset className="flex flex-wrap items-center gap-3 text-sm" aria-label="Show only">
            <span className="font-semibold">Show only:</span>
            {([["investor", "Investor"], ["customer", "Customer"], ["admin", "Admin"]] as [PortalFilter, string][]).map(([kind, label]) => (
              <label key={kind} className="flex items-center gap-1.5 cursor-pointer select-none">
                <input type="checkbox" checked={portalFilter.includes(kind)} onChange={(e) => setPortalFilter((current) => e.target.checked ? [...current, kind] : current.filter((k) => k !== kind))} />
                {label}
              </label>
            ))}
          </fieldset>
          <span className="text-sm text-muted-foreground">{visibleAccessProfiles.length} users</span>
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <Button size="sm" variant="outline" className="ef-ghost-btn" onClick={() => setExpandedUsers((current) => new Set([...current, ...visibleAccessProfiles.map((u) => u.user_id)]))}>Expand all</Button>
            <Button size="sm" variant="outline" className="ef-ghost-btn" onClick={() => setExpandedUsers(new Set())}>Collapse all</Button>
          </div>
          </div>
          <div className="ef-status-legend" aria-label="User status legend">
            <span className="ef-user-status ef-user-status--active" title="Recorded sign-in or page visit within the last five minutes"><i aria-hidden="true" />Recently active</span>
            <span className="ef-user-status ef-user-status--success"><i aria-hidden="true" />Signed in</span>
            <span className="ef-user-status ef-user-status--pending"><i aria-hidden="true" />Invite pending</span>
            <span className="ef-user-status ef-user-status--neutral"><i aria-hidden="true" />Not invited</span>
            <span className="ef-user-status ef-user-status--issue"><i aria-hidden="true" />Access blocked / needed</span>
          </div>
          <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={visibleAccessProfiles.length > 0 && visibleAccessProfiles.every((u) => selectedInvitees.includes(u.user_id))}
                ref={(el) => { if (el) el.indeterminate = selectedInvitees.length > 0 && !visibleAccessProfiles.every((u) => selectedInvitees.includes(u.user_id)); }}
                onChange={(e) => setSelectedInvitees(e.target.checked ? visibleAccessProfiles.map((u) => u.user_id) : [])}
              />
              Select all users
            </label>
            {selectedInvitees.length > 0 && (
              <Button size="sm" variant="outline" onClick={() => setSelectedInvitees([])}>Clear selection</Button>
            )}
            <span className="text-muted-foreground">{selectedInvitees.length} selected</span>
            <Button
              size="sm"
              disabled={!selectedInvitees.length || busy}
              onClick={async () => {
                if (!window.confirm(`Send first-time invites to ${selectedInvitees.length} people? Each gets a new temporary password.`)) return;
                const res = await callAdmin("send_welcome", { user_ids: selectedInvitees, app_origin: window.location.origin });
                if (res) {
                  const r = res as { sent: number; total: number };
                  toast({ title: `Invites sent: ${r.sent} of ${r.total}` });
                  setSelectedInvitees([]);
                }
              }}
            >
              Send invite to selected
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!selectedInvitees.length || busy}
              onClick={async () => {
                if (!window.confirm(`Send reset-password links to ${selectedInvitees.length} people?`)) return;
                for (const id of selectedInvitees) {
                  const p = profiles.find((x) => x.user_id === id);
                  if (p) await callAdmin("send_reset", { email: p.email });
                }
                setSelectedInvitees([]);
              }}
            >
              Send reset link to selected
            </Button>
            <Button size="sm" variant="outline" disabled={busy || deletingUsers} onClick={() => void copyPortalLink()}><Copy className="w-4 h-4 mr-2" />Copy portal sign-in link</Button>
            <Button size="sm" variant="destructive" disabled={!selectedInvitees.length || busy || deletingUsers || bulkApplying} onClick={() => {
              if (!window.confirm(`Permanently delete ${selectedInvitees.length} selected users and their accounts, access and direct links? Unlike Remove access, this removes them from the user list and cannot be undone. No emails will be sent.`)) return;
              void deleteUsers(selectedInvitees);
            }}>{deletingUsers ? "Deleting users…" : "Delete selected users"}</Button>
          </div>
          <div ref={accessListRef} className="ef-access-list space-y-1.5" tabIndex={0} role="region" aria-label="User access list">
            {visibleAccessProfiles.map((u) => {
                 const status = accessStatuses.get(u.user_id) ?? userAccessStatus(u, lastLogins.get(u.user_id), recentActivity.get(u.user_id), activityNow);
                 const expanded = expandedUsers.has(u.user_id);
                const folders = investorProfiles.filter((p) =>
                  investorAccess.some((a) => a.user_id === u.user_id && a.profile_id === p.id),
                );
                const vids = videoCatalog.filter((v) =>
                  videoAccess.some((a) => a.user_id === u.user_id && a.file_id === v.id),
                );
                const projPages = projectCatalog.filter((pg) =>
                  projectAccess.some((a) => a.user_id === u.user_id && a.file_id === pg.id),
                );
                const userLinks = linksForUser(u.user_id, u.email);
                const userPortalLinks = portalLinks.filter((link) => link.user_id === u.user_id);
                const expiryWarnings = userPortalLinks.map((link) => portalLinkStatus(link.expires_at, link.enabled)).filter((status) => status.warning);
                return (
                  <div key={u.user_id} className={`ef-access-user ef-access-user--${status.tone}`}>
                    <div className="ef-access-summary">
                      <input type="checkbox" aria-label={`Select ${u.full_name || u.email}`} checked={selectedInvitees.includes(u.user_id)} onChange={(e) => setSelectedInvitees((current) => e.target.checked ? [...current, u.user_id] : current.filter((id) => id !== u.user_id))} />
                      <Button variant="ghost" className="ef-access-toggle" aria-expanded={expanded} aria-controls={`access-${u.user_id}`} onClick={() => setExpandedUsers((current) => {
                        const next = new Set(current);
                        if (next.has(u.user_id)) next.delete(u.user_id); else next.add(u.user_id);
                        return next;
                      })}>
                        <span className="ef-access-identity">
                          <span className="block font-semibold">{u.full_name || "—"}</span>
                          <span className="block text-xs text-muted-foreground">{u.email}</span>
                          <span className="block mt-1 text-xs text-muted-foreground">{getRoleLabel(u)} · {folders.length} folders · {vids.length} videos{u.is_project ? ` · Project Run (${projPages.length})` : ""}{userLinks.length > 0 ? ` · ${userLinks.length} direct link${userLinks.length > 1 ? "s" : ""}` : ""}</span>
                          {expiryWarnings.map((warning, index) => <span key={index} className="block text-xs font-semibold text-destructive">{warning.label}</span>)}
                        </span>
                        <span className="ef-access-indicator">
                          <span className={`ef-user-status ef-user-status--${status.tone}`} title={status.tone === "active" ? `Activity recorded: ${formatCompact(recentActivity.get(u.user_id) ?? "")} (within five minutes)` : lastLogins.get(u.user_id) ? `Last successful sign-in: ${formatCompact(lastLogins.get(u.user_id) ?? "")}` : status.label}><i aria-hidden="true" />{status.label}</span>
                          <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`} />
                        </span>
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => window.open(`/investor/welcome?view_as=${encodeURIComponent(u.user_id)}`, "_blank", "noopener")}>
                        <Eye className="mr-2 h-4 w-4" />View as user
                      </Button>
                    </div>
                    <div id={`access-${u.user_id}`} hidden={!expanded}>
                    {portalLinksError ? <p role="alert" className="text-destructive p-3">Could not load portal links. <Button variant="outline" size="sm" onClick={() => void loadPortalLinks()}>Retry</Button></p> : <UserPortalLinks links={userPortalLinks} onChanged={loadPortalLinks} />}
                    <section className="ef-user-section ef-section--activity text-sm">
                      <h3 className="ef-subsection-title">Emails sent to this person</h3>
                      {(() => {
                        const mine = sentEmails.filter((m) => m.user_id === u.user_id || m.email === u.email.toLowerCase());
                        if (!mine.length) return <p className="text-muted-foreground">No emails recorded yet. Emails sent from now on are listed here with the link they contained.</p>;
                        return (
                          <ul className="space-y-2">
                            {mine.map((m) => (
                              <li key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                <span className="font-semibold">{m.kind === "reset" ? "Password reset" : m.kind === "welcome" ? "Welcome invite" : "Invitation"}</span>
                                <span className="text-muted-foreground">{formatCompact(m.sent_at)}{m.sender ? ` · from ${m.sender.replace(/^.*<|>$/g, "")}` : ""}</span>
                                {m.link && <a href={m.link} target="_blank" rel="noopener noreferrer" className="underline break-all">{m.link}</a>}
                                {m.link && <Button size="sm" variant="outline" onClick={() => { void navigator.clipboard.writeText(m.link ?? ""); toast({ title: "Link copied" }); }}><Copy className="w-4 h-4 mr-2" />Copy</Button>}
                                {m.kind === "reset" && <span className="text-xs text-muted-foreground">The one-time code in a reset link is not saved, so this opens the reset page without it.</span>}
                              </li>
                            ))}
                          </ul>
                        );
                      })()}
                    </section>
                    <section className="ef-user-section ef-section--activity">
                      <h3 className="ef-subsection-title">1 · Admin notifications</h3>
                      <ActivityAlertToggle userId={u.user_id} />
                    </section>
                    <section className="ef-user-section ef-section--people">
                    <h3 className="ef-subsection-title">2 · Account management</h3>
                    <div className="ef-account-actions flex flex-wrap items-center gap-2">
                      {u.is_active === false && (
                        <span className="ef-badge ef-badge--off">Suspended</span>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        className="ef-action-btn ef-action-btn--lg"
                        onClick={async () => {
                          const name = window.prompt("Update full name", u.full_name || "");
                          if (name === null) return;
                          if (name.trim() !== (u.full_name || "")) await callAdmin("update_name", { user_id: u.user_id, full_name: name.trim() });
                        }}
                      >
                        Update full name
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="ef-action-btn ef-action-btn--lg"
                        onClick={async () => {
                          const email = window.prompt("Update email address", u.email || "");
                          if (email === null) return;
                          if (email.trim().toLowerCase() !== (u.email || "").toLowerCase()) await callAdmin("update_email", { user_id: u.user_id, email: email.trim() });
                        }}
                      >
                        Update email
                      </Button>
                      <Button
                        size="sm"
                        className="ef-action-btn--lg"
                        onClick={() => {
                          if (!window.confirm(`Send the welcome invite to ${u.email}? A new temporary password will be emailed.`)) return;
                          callAdmin("send_welcome", { user_ids: [u.user_id], app_origin: window.location.origin });
                        }}
                      >
                        Send welcome invite with temporary password
                      </Button>
                      <Button size="sm" className="ef-action-btn--lg" disabled={resetPending === u.email} onClick={() => void sendReset(u.email)}>
                        {resetPending === u.email ? "Sending…" : "Send reset password link"}
                      </Button>
                      <Button
                        size="sm"
                        variant={u.is_active === false ? "outline" : "destructive"}
                        onClick={() => {
                          const suspend = u.is_active !== false;
                          if (suspend && !window.confirm(`Suspend ${u.email}? They won't be able to sign in until you restore access. Their direct share links will also be turned off (you can turn them back on individually later).`)) return;
                          callAdmin("set_active", { user_id: u.user_id, is_active: !suspend });
                        }}
                      >
                        {u.is_active === false ? "Restore access" : "Suspend access"}
                      </Button>
                      <Button size="sm" variant="outline" disabled={busy || deletingUsers} onClick={() => void copyPortalLink()}><Copy className="w-4 h-4 mr-2" />Copy portal sign-in link</Button>
                      <Button size="sm" variant="destructive" disabled={busy || deletingUsers || u.user_id === user?.id} onClick={() => handleDelete(u.user_id, u.email)}>
                        {deletingUsers ? "Deleting…" : "Permanently delete user"}
                      </Button>
                    </div>
                    </section>
                    <section className="ef-user-section ef-section--access ef-access-permissions text-sm">
                      <h3 className="ef-subsection-title">3 · Portal &amp; material access</h3>
                      <div className="flex flex-wrap gap-6 pb-3 mb-3 border-b">
                        <label className="flex items-center gap-2 font-semibold">
                          <input
                            type="checkbox"
                            checked={Boolean(u.is_admin)}
                            disabled={u.user_id === user?.id}
                            title={u.user_id === user?.id ? "You can't remove your own admin access" : undefined}
                            onChange={(e) => {
                              const on = e.target.checked;
                              const msg = on
                                ? `Give ${u.email} full admin access? They will be able to do everything you can: invite, remove and manage all users, access, videos and reports.`
                                : `Remove full admin access from ${u.email}?`;
                              if (!window.confirm(msg)) return;
                              callAdmin("set_role", { user_id: u.user_id, make_admin: on });
                            }}
                          />
                          Full admin access
                        </label>
                        <label className="flex items-center gap-2 font-semibold">
                          <input
                            type="checkbox"
                            checked={Boolean(u.is_investor)}
                            onChange={async (e) => {
                              const on = e.target.checked;
                              const { action, ...change } = investorRoleChange(u.user_id, on);
                              await callAdmin(action, change);
                            }}
                          />
                          Investor portal <span className="font-normal text-xs text-muted-foreground">(portal pages only)</span>
                        </label>
                        <label className="flex items-center gap-2 font-semibold">
                          <input
                            type="checkbox"
                            checked={Boolean(u.is_customer)}
                            onChange={async (e) => {
                              await callAdmin("set_customer", { user_id: u.user_id, make_customer: e.target.checked });
                            }}
                          />
                          Customer portal <span className="font-normal text-xs text-muted-foreground">(portal pages only)</span>
                        </label>
                      </div>
                      <p className="text-xs text-muted-foreground -mt-2 mb-3">
                        Tick <strong>Investor portal</strong> or <strong>Customer portal</strong> only if this person should see that portal's pages and menu on top of the materials below.
                        Leave it unticked if they should only open the specific materials you tick in 3A–3C.
                      </p>
                      <div className="grid gap-4 md:grid-cols-3">
                      <fieldset className="ef-permission-group ef-section--invite">
                        <legend className="ef-subsection-title">3A · Project 3D Demo</legend>
                        <label className={`flex items-center gap-2 text-xs font-semibold uppercase mb-1 `}>
                          <input type="checkbox" checked={Boolean(u.is_project)} onChange={async (e) => { await callAdmin("set_project", { user_id: u.user_id, make_project: e.target.checked }); if (e.target.checked && projectCatalog.length) await supabase.from("project_page_access").upsert(projectCatalog.map((pg) => ({ user_id: u.user_id, file_id: pg.id })), { onConflict: "user_id,file_id" }); await loadProject(); }} />
                          Project 3D Demo
                        </label>
                        {projectCatalog.length === 0 && <span className="text-muted-foreground">{projectCatalogMsg}</span>}
                        {projectCatalog.map((pg) => (
                          <label key={pg.id} className={`flex items-center gap-2 ml-5 ${!u.is_project ? "opacity-50 cursor-not-allowed" : ""}`} title={!u.is_project ? "Enable Project 3D Demo first" : undefined}>
                            <input
                              type="checkbox"
                              disabled={!u.is_project}
                              checked={Boolean(u.is_project) && projPages.some((x) => x.id === pg.id)}
                              onChange={async (e) => {
                                await toggleProjectAccess(u.user_id, pg.id, e.target.checked);
                              }}
                            />
                            <span className="min-w-0 break-words">{pg.name}</span>
                          </label>
                        ))}
                      </fieldset>
                      <fieldset className="ef-permission-group ef-section--materials">
                        <legend className="ef-subsection-title">3B · Videos</legend>
                        <label className={`flex items-center gap-2 text-xs font-semibold uppercase mb-1 `}>
                          <input type="checkbox" checked={Boolean(u.is_video)} onChange={async (e) => { await callAdmin("set_video", { user_id: u.user_id, make_video: e.target.checked }); if (e.target.checked && videoCatalog.length) await supabase.from("investor_video_access").upsert(videoCatalog.map((v) => ({ user_id: u.user_id, file_id: v.id })), { onConflict: "user_id,file_id" }); await loadVideos(); }} />
                          Videos
                        </label>
                        {videoCatalog.length === 0 && <span className="text-muted-foreground">{videoCatalogMsg}</span>}
                        {videoCatalog.map((v) => (
                          <label key={v.id} className={`flex items-center gap-2 ml-5 ${!u.is_video ? "opacity-50 cursor-not-allowed" : ""}`} title={!u.is_video ? "Enable Videos first" : undefined}>
                            <input
                              type="checkbox"
                              disabled={!u.is_video}
                              checked={Boolean(u.is_video) && vids.some((x) => x.id === v.id)}
                              onChange={async (e) => {
                                await toggleVideoAccess(u.user_id, v.id, e.target.checked);
                              }}
                            />
                            <span className="min-w-0 break-words">{v.name.replace(/\.[^.]+$/, "")}</span>
                          </label>
                        ))}
                      </fieldset>
                      <fieldset className="ef-permission-group ef-section--people">
                        <legend className="ef-subsection-title">3C · Documents</legend>
                        {investorProfiles.length === 0 && <span className="text-muted-foreground">No document folder set up</span>}
                        {investorProfiles.map((p) => (
                          <div key={p.id}>
                            <label className={`flex items-center gap-2 text-xs font-semibold uppercase mb-1 `}>
                              <input
                                type="checkbox"
                                checked={folders.some((f) => f.id === p.id)}
                                onChange={(e) => toggleUserProfileAccess(u.user_id, p.id, e.target.checked)}
                              />
                              Documents (Data Room)
                            </label>
                            {p.drive_url && (
                              <ProfileItemPicker
                                userId={u.user_id}
                                profileId={p.id}
                                hasProfile={folders.some((f) => f.id === p.id)}
                                onProfileGranted={load}
                              />
                            )}
                          </div>
                        ))}
                      </fieldset>
                      </div>
                    </section>
                    <div className="mt-3">
                      <UserShareLinks
                        videos={videoCatalog}
                        pages={projectCatalog}
                        links={userLinks}
                        userId={u.user_id}
                        firstName={(u.full_name ?? "").split(" ")[0] ?? ""}
                        lastName={(u.full_name ?? "").split(" ").slice(1).join(" ")}
                        email={u.email}
                        profiles={investorProfiles}
                        onChanged={load}
                      />
                    </div>
                    </div>
                  </div>
                );
              })}
            {linkRecipients.map((r) => (
              <div key={`link-${r.email}`} className="ef-access-user ef-access-user--neutral">
                <div className="ef-access-summary">
                  <span className="ef-access-identity">
                    <span className="block font-semibold">{r.name || "—"}</span>
                    <span className="block text-xs text-muted-foreground">{r.email}</span>
                    <span className="block mt-1 text-xs text-muted-foreground">Link access — no portal account · {r.links.length} direct link{r.links.length > 1 ? "s" : ""}</span>
                  </span>
                  <span className="ef-access-indicator">
                    <span className="ef-user-status ef-user-status--neutral" title="This person opens shared links without signing in"><i aria-hidden="true" />Link access</span>
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    onClick={async () => {
                      if (!window.confirm(`Create a portal account for ${r.email} and send the welcome email? Their existing link keeps working.`)) return;
                      const data = (await callAdmin("invite", { email: r.email, full_name: r.name, roles: [], app_origin: window.location.origin })) as { temp_password?: string } | null;
                      if (data) {
                        toast({ title: "Welcome email sent", description: `Invited ${r.email}. Assign portal access in their row above.` });
                        await load();
                      }
                    }}
                  >
                    Invite to portal
                  </Button>
                </div>
                <div className="mt-3">
                  <UserShareLinks
                    videos={videoCatalog}
                    pages={projectCatalog}
                    links={r.links}
                    firstName={r.links[0]?.recipient_first_name ?? ""}
                    lastName={r.links[0]?.recipient_last_name ?? ""}
                    email={r.email}
                    profiles={investorProfiles}
                    onChanged={load}
                  />
                </div>
              </div>
            ))}
            {visibleAccessProfiles.length === 0 && linkRecipients.length === 0 && <p className="py-8 text-center text-muted-foreground">No users match your search or filters.</p>}
          </div>
          {selectedInvitees.length > 0 && (
            <div className={`ef-bulk-access mt-4 mb-4 rounded border p-3 text-sm ${bulkMode !== "add" ? "ef-bulk-access--remove" : ""}`} aria-busy={bulkApplying}>
              <div className="flex flex-wrap items-center gap-3 mb-2">
                <strong>Change access for {selectedInvitees.length} selected</strong>
                <fieldset className="flex flex-wrap gap-3" disabled={bulkApplying || busy}>
                  <legend className="sr-only">Access change</legend>
                  <label className="flex items-center gap-1"><input name="bulk-access-mode" type="radio" checked={bulkMode === "add"} onChange={() => setBulkMode("add")} /> Give access</label>
                  <label className="ef-removal-choice flex items-center gap-1"><input name="bulk-access-mode" type="radio" checked={bulkMode === "remove"} onChange={() => setBulkMode("remove")} /> Remove access only (keep account)</label>
                  <label className="ef-removal-choice flex items-center gap-1"><input name="bulk-access-mode" type="radio" checked={bulkMode === "delete"} onChange={() => setBulkMode("delete")} /> Remove user completely (delete account)</label>
                </fieldset>
                <span className="text-xs text-muted-foreground">{bulkMode === "delete" ? "The account, email, all access and direct links are permanently deleted, so they disappear everywhere. No emails are sent." : bulkMode === "remove" ? "All portal, admin and material access will be removed, and their direct links deleted, so they leave the list unless they still have an account. Account history remains. No emails are sent." : "Only what you tick here changes; everything else each person has stays the same. No emails are sent."}</span>
              </div>
              {bulkMode === "add" && <>
              <label className="flex items-center gap-2 font-semibold mb-2">
                <input type="checkbox" checked={bulk.investor} onChange={(e) => setBulk((b) => ({ ...b, investor: e.target.checked }))} /> Investor portal
              </label>
              <label className="flex items-center gap-2 font-semibold mb-2">
                <input type="checkbox" checked={bulk.customer} onChange={(e) => setBulk((b) => ({ ...b, customer: e.target.checked }))} /> Customer portal
              </label>
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label className="flex items-center gap-2 text-xs font-semibold uppercase mb-1">
                    <input type="checkbox" checked={bulk.project} onChange={(e) => setBulk((b) => ({ ...b, project: e.target.checked, projectPages: e.target.checked ? projectCatalog.map((p) => p.id) : [] }))} /> Project 3D Demo
                  </label>
                  {projectCatalog.map((pg) => (
                    <label key={pg.id} className={`flex items-center gap-2 ml-5 ${!bulk.project ? "opacity-50" : ""}`}>
                      <input type="checkbox" disabled={!bulk.project} checked={bulk.projectPages.includes(pg.id)} onChange={(e) => setBulk((b) => ({ ...b, projectPages: e.target.checked ? [...b.projectPages, pg.id] : b.projectPages.filter((x) => x !== pg.id) }))} />
                      <span className="min-w-0 break-words">{pg.name}</span>
                    </label>
                  ))}
                </div>
                <div>
                  <label className="flex items-center gap-2 text-xs font-semibold uppercase mb-1">
                    <input type="checkbox" checked={bulk.video} onChange={(e) => setBulk((b) => ({ ...b, video: e.target.checked, videos: e.target.checked ? videoCatalog.map((v) => v.id) : [] }))} /> Videos
                  </label>
                  {videoCatalog.map((v) => (
                    <label key={v.id} className={`flex items-center gap-2 ml-5 ${!bulk.video ? "opacity-50" : ""}`}>
                      <input type="checkbox" disabled={!bulk.video} checked={bulk.videos.includes(v.id)} onChange={(e) => setBulk((b) => ({ ...b, videos: e.target.checked ? [...b.videos, v.id] : b.videos.filter((x) => x !== v.id) }))} />
                      <span className="min-w-0 break-words">{v.name.replace(/\.[^.]+$/, "")}</span>
                    </label>
                  ))}
                </div>
                <div>
                  {investorProfiles.map((p) => {
                    const on = bulk.docs.includes(p.id);
                    const sel = bulkDocItems[p.id] ?? new Map();
                    return (
                      <div key={p.id}>
                        <label className="flex items-center gap-2 text-xs font-semibold uppercase mb-1">
                          <input type="checkbox" checked={on} onChange={(e) => {
                            setBulk((b) => ({ ...b, docs: e.target.checked ? [...b.docs, p.id] : b.docs.filter((x) => x !== p.id) }));
                            if (!e.target.checked) setBulkDocItems((s) => ({ ...s, [p.id]: new Map() }));
                          }} />
                          Documents (Data Room){on && !sel.size ? " — whole folder" : ""}
                        </label>
                        <div className="ml-5 rounded border p-2 max-h-72 overflow-y-auto">
                          <p className="text-xs text-muted-foreground mb-1">Ticking a folder ticks everything inside it; untick single files to leave them out. Nothing ticked = the whole folder.</p>
                          <DriveSelectTree
                            profileId={p.id}
                            selection={on ? sel : new Map()}
                            onChange={(next) => setBulkDocItems((s) => ({ ...s, [p.id]: next }))}
                            disabled={!on}
                            disabledHint="Tick Documents (Data Room) first"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              </>}
              <Button size="sm" variant={bulkMode !== "add" ? "destructive" : "default"} className="mt-3 h-auto min-h-10 whitespace-normal" disabled={busy || bulkApplying} onClick={applyBulkAccess}>{bulkApplying ? "Removing access…" : deletingUsers ? "Deleting users…" : `Apply the change to the selected ${selectedInvitees.length === 1 ? "user" : "users"}`}</Button>
              {bulkApplying && <p role="status" className="mt-2">Removing all access for {selectedInvitees.length} selected users…</p>}
            </div>
          )}
        </CardContent>
      </Collapse>

<Collapse tone="invite" title={<>
            <UserPlus className="w-5 h-5" /> Add users
</>}>
        <Tabs defaultValue="invite" className="px-6 pt-1">
          <TabsList>
            <TabsTrigger value="invite">Invite one person</TabsTrigger>
            <TabsTrigger value="import">Import a list</TabsTrigger>
          </TabsList>
        <TabsContent value="invite">
        <CardContent className="px-0">
          <form
            onSubmit={handleInvite}
            className="grid md:grid-cols-12 gap-x-5 gap-y-5 items-end"
          >
            <div className="md:col-span-5">
              <Label htmlFor="iname">Full Name</Label>
              <Input
                id="iname"
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder="Jane Doe"
              />
            </div>
            <div className="md:col-span-7">
              <Label htmlFor="iemail">Email</Label>
              <Input
                id="iemail"
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="user@example.com"
              />
              {profiles.some((profile) => profile.email.trim().toLowerCase() === inviteEmail.trim().toLowerCase()) && <p className="mt-2 text-sm font-semibold text-foreground">This account already exists. Its access will be updated; no duplicate account will be created.</p>}
            </div>
            {renderAccessSections()}
            <div className="ef-invite-actions md:col-span-12 flex flex-wrap justify-start gap-2">
              <Button type="submit" disabled={busy || !canCreateInvite} className="ef-cta">
                Create and send the invite email
              </Button>
              <Button
                type="button"
                disabled={busy || !inviteEmail || !canCreateInvite}
                className="ef-cta"
                onClick={() => {
                  if (inviteAdmin && !window.confirm(`Create ${inviteEmail} with full admin access? No email will be sent.`)) return;
                  const r: PortalRole[] = [];
                  if (inviteAdmin) r.push("admin");
                  if (inviteInvestor) r.push("investor");
                  if (inviteCustomer) r.push("customer");
                  if (inviteVideo) r.push("video");
                  if (inviteProject) r.push("project");
                  const em = inviteEmail.trim().toLowerCase();
                  void createInvite(r, inviteEmail, inviteName, false).then((ok) => setCreatedEmails(ok ? [em] : []));
                }}
              >
                Create account (no invite email)
              </Button>
              {createdEmails.length === 1 && (
                <Button type="button" disabled={busy} className="ef-copy-link" onClick={() => void copySignInLink(createdEmails)}><Copy className="w-4 h-4 mr-2" />Copy the link</Button>
              )}
            </div>
          </form>
          <p className="text-xs text-muted-foreground mt-3">
            Create account (no invite email) sends no email. Create and send the invite email sends the welcome invite.
          </p>
        </CardContent>
        </TabsContent>
        <TabsContent value="import">
        <CardContent className="space-y-4 px-0">
          <p className="text-sm text-muted-foreground">
            Upload a list of people to create their accounts all at once, then choose below what
            everyone gets and how they sign in.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="outline" onClick={downloadImportTemplate}>
              Download template (CSV)
            </Button>
            <Input
              type="file"
              accept=".csv,text/csv"
              className="max-w-xs"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) parseImportFile(f);
              }}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            The template has three columns: <code>first_name</code>, <code>last_name</code>,{" "}
            <code>email</code>. Fill in one person per row and save it as a CSV file (in Excel or
            Google Sheets: File → Download → CSV).
          </p>
          {importRows.length > 0 && (
            <div className="space-y-3">
              <p className="text-sm">
                <strong>{importRows.length}</strong> people found in <em>{importFileName}</em>:
              </p>
              <div className="max-h-64 overflow-auto rounded border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      {!importResults && <TableHead>Account status</TableHead>}
                      {importResults && <TableHead>Result</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {importRows.map((r) => {
                      const res = importResults?.find(
                        (x) => x.email.toLowerCase() === r.email.toLowerCase(),
                      );
                      return (
                        <TableRow key={r.email}>
                          <TableCell>{r.full_name || "—"}</TableCell>
                          <TableCell>{r.email}</TableCell>
                          {!importResults && <TableCell>{profiles.some((profile) => profile.email.trim().toLowerCase() === r.email.trim().toLowerCase()) ? "Existing account — will update, not recreate" : "New account"}</TableCell>}
                          {importResults && (
                            <TableCell>
                              {res ? (
                                <Badge variant={res.ok ? "secondary" : "destructive"}>
                                  {res.message}
                                </Badge>
                              ) : (
                                "—"
                              )}
                            </TableCell>
                          )}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <div className="grid md:grid-cols-12 gap-x-5 gap-y-5 items-end">
                <h3 className="md:col-span-12 ef-subsection-title">Apply to everyone in this list — same choices as Invite one person</h3>
                {renderAccessSections()}
              </div>
              {bulkStatus && (
                <div role="status" aria-live="polite" className="rounded-md border-2 border-primary bg-primary/10 p-3 text-sm font-semibold">
                  <div className="flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" />Working… {bulkStatus.done} of {bulkStatus.total} done{bulkStatus.current ? ` — now: ${bulkStatus.current}` : ""}</div>
                  <div className="mt-2 h-2 w-full rounded bg-muted overflow-hidden"><div className="h-full bg-primary transition-all" style={{ width: `${(bulkStatus.done / Math.max(1, bulkStatus.total)) * 100}%` }} /></div>
                </div>
              )}
              {!bulkStatus && bulkDoneAction && importResults && importResults.length > 0 && (
                <div role="status" className="rounded-md border-2 border-primary bg-primary/10 p-3 text-sm font-semibold">
                  Finished: {importResults.filter((r) => r.ok).length} of {importResults.length} done.
                </div>
              )}
              <div className="ef-invite-actions flex flex-wrap gap-2 justify-start">
                  <>
                    <Button type="button" disabled={busy || !!bulkStatus || !canCreateInvite} className="ef-cta" onClick={() => void runBulkSame("invite")}>Create {importRows.length} {importRows.length === 1 ? "account" : "accounts"} (send the invite email)</Button>
                    <Button type="button" disabled={busy || !!bulkStatus || !canCreateInvite} className="ef-cta" onClick={() => void runBulkSame("account")}>Create {importRows.length} {importRows.length === 1 ? "account" : "accounts"} (no invite email)</Button>
                    {bulkDoneAction === "account" && !bulkStatus && importResults?.some((r) => r.ok) && (
                      <Button type="button" disabled={busy} className="ef-copy-link" onClick={() => void copySignInLink((importResults ?? []).filter((r) => r.ok).map((r) => r.email.trim().toLowerCase()))}><Copy className="w-4 h-4 mr-2" />Copy the link</Button>
                    )}
                  </>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setImportRows([]);
                    setImportResults(null);
                    setImportFileName("");
                  }}
                >
                  Clear
                </Button>
              </div>
            </div>
          )}
        </CardContent>
        </TabsContent>
        </Tabs>
      </Collapse>

<Collapse tone="materials" title={<><FolderOpen className="w-5 h-5" /> Material config</>}><div className="px-6 pb-6 space-y-4"><Collapse nested title={<>Documents — profile folders
</>}>
        <CardContent>
          <div className="space-y-4">
            {investorProfiles.map((p) => {
              const draft = profileDrafts[p.id] ?? {
                name: p.name,
                description: p.description ?? "",
                drive_url: p.drive_url ?? "",
              };
              const holders = investorAccess
                .filter((a) => a.profile_id === p.id)
                .map((a) => profiles.find((pr) => pr.user_id === a.user_id))
                .filter(Boolean);
              return (
                <div key={p.id} className="rounded-lg border border-border p-4">
                  <div className="grid gap-3 md:grid-cols-12">
                    <div className="md:col-span-3">
                      <Label htmlFor={`profile-name-${p.id}`}>Profile name</Label>
                      <Input
                        id={`profile-name-${p.id}`}
                        value={draft.name}
                        onChange={(e) =>
                          setProfileDrafts((d) => ({ ...d, [p.id]: { ...draft, name: e.target.value } }))
                        }
                      />
                    </div>
                    <div className="md:col-span-4">
                      <Label htmlFor={`profile-description-${p.id}`}>Description</Label>
                      <Input
                        id={`profile-description-${p.id}`}
                        value={draft.description}
                        onChange={(e) =>
                          setProfileDrafts((d) => ({ ...d, [p.id]: { ...draft, description: e.target.value } }))
                        }
                      />
                    </div>
                    <div className="md:col-span-4">
                      <Label htmlFor={`profile-folder-${p.id}`}>Shared folder link (Google Drive)</Label>
                      <Input
                        id={`profile-folder-${p.id}`}
                        value={draft.drive_url}
                        placeholder="https://drive.google.com/drive/folders/..."
                        onChange={(e) =>
                          setProfileDrafts((d) => ({ ...d, [p.id]: { ...draft, drive_url: e.target.value } }))
                        }
                      />
                    </div>
                    <div className="md:col-span-1 flex items-end">
                      <Button type="button" onClick={() => saveInvestorProfile(p)} disabled={busy}>
                        Save
                      </Button>
                    </div>
                  </div>
                  <div className="mt-3 text-sm">
                    <span className="text-muted-foreground">Has access ({holders.length}): </span>
                    {holders.length === 0 ? (
                      <span className="text-muted-foreground">nobody yet</span>
                    ) : (
                      holders.map((h) => (
                        <span key={h!.user_id} className="mr-2">
                          {h!.full_name || h!.email}
                          <button
                            type="button"
                            className="ml-1 text-muted-foreground hover:text-destructive"
                            title="Remove access"
                            onClick={() => toggleUserProfileAccess(h!.user_id, p.id, false)}
                          >
                            ×
                          </button>
                        </span>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 overflow-x-auto">
            <h4 className="font-semibold mb-2">Who has access to what</h4>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-muted-foreground">
                  <th className="py-2 pr-4">Investor</th>
                  {investorProfiles.map((p) => (
                    <th key={p.id} className="py-2 pr-4">{p.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {profiles
                  .filter((p) => p.is_investor)
                  .map((u) => (
                    <tr key={u.user_id} className="border-t border-border">
                      <td className="py-2 pr-4">
                        {u.full_name || "—"}
                        <div className="text-xs text-muted-foreground">{u.email}</div>
                      </td>
                      {investorProfiles.map((p) => {
                        const on = investorAccess.some(
                          (a) => a.user_id === u.user_id && a.profile_id === p.id,
                        );
                        return (
                          <td key={p.id} className="py-2 pr-4">
                            <input
                              type="checkbox"
                              checked={on}
                              onChange={(e) =>
                                toggleUserProfileAccess(u.user_id, p.id, e.target.checked)
                              }
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
              </tbody>
            </table>
            {profiles.filter((p) => p.is_investor).length === 0 && (
              <p className="text-sm text-muted-foreground">No investor accounts yet.</p>
            )}
          </div>
        </CardContent>
      </Collapse>

<Collapse nested title={<>Videos — descriptions &amp; links
</>}>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-3">
            Edit each video's description or copy a secure direct link. Who can watch which video is managed in the Investor & user manager above. Recipients must sign in before viewing.
          </p>
          {videoCatalog.length === 0 ? (
            <p className="text-sm text-muted-foreground">{videoCatalogMsg}</p>
          ) : (
            <div className="ef-video-description-grid">
              {videoCatalog.map((video) => (
                <div key={video.id} className="ef-video-description-editor">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold">{video.name}</h3>
                      <p className="text-xs text-muted-foreground mt-1">
                        {video.descriptionSource === "document" ? "Automatically using the matching folder document" : video.descriptionSource === "manual" ? "Manual description" : "No description yet"}
                      </p>
                    </div>
                    <Button type="button" variant="ghost" size="sm" onClick={() => copyVideoLink(video.id)} aria-label={`Copy direct link for ${video.name}`}>
                      <Copy className="w-4 h-4" />
                    </Button>
                  </div>
                  <Label htmlFor={`video-description-${video.id}`} className="mt-4">Video description</Label>
                  <Textarea
                    id={`video-description-${video.id}`}
                    value={videoDescriptionDrafts[video.id] ?? ""}
                    onChange={(event) => setVideoDescriptionDrafts((current) => ({ ...current, [video.id]: event.target.value }))}
                    disabled={video.descriptionSource === "document"}
                    placeholder="Enter a concise description for this video"
                    className="min-h-[108px] resize-y"
                    maxLength={12000}
                  />
                  <div className="ef-video-description-actions mt-3">
                    <Button type="button" size="sm" variant="outline" disabled={optimizingVideoId === video.id} onClick={() => optimizeVideo(video)}>
                      {optimizingVideoId === video.id ? "Optimizing… (keep this page open)" : "Optimize for fast playback"}
                    </Button>
                    <Button type="button" size="sm" className="ef-cta" disabled={video.descriptionSource === "document" || savingVideoId === video.id} onClick={() => saveVideoDescription(video)}>
                      {savingVideoId === video.id ? "Saving…" : "Save description"}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Collapse>
<Collapse nested title={<>Project 3D Demo — descriptions</>}>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-3">
            HTML files in the "Project Run" Google Drive folder. Start a file name with a number (e.g. "1 - Overview.html") to set the order; the number isn't shown. Choose who can open each page in the Investor & user manager.
          </p>
          {projectCatalog.length === 0 ? (
            <p className="text-sm text-muted-foreground">{projectCatalogMsg}</p>
          ) : (
            <div className="ef-video-description-grid">
              {projectCatalog.map((pg) => (
                <div key={pg.id} className="ef-video-description-editor">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-sm font-semibold">{pg.name}</h3>
                    <span className="text-xs text-muted-foreground">{projectAccess.filter((a) => a.file_id === pg.id).length} people</span>
                  </div>
                  <Label htmlFor={`project-description-${pg.id}`} className="mt-4">3D demo description</Label>
                  <Textarea
                    id={`project-description-${pg.id}`}
                    value={projectDescriptionDrafts[pg.id] ?? ""}
                    onChange={(event) => setProjectDescriptionDrafts((current) => ({ ...current, [pg.id]: event.target.value }))}
                    placeholder="Paste the text shown above this 3D demo"
                    className="min-h-[108px] resize-y"
                    maxLength={12000}
                  />
                  <div className="ef-video-description-actions mt-3">
                    <Button type="button" size="sm" className="ef-cta" disabled={savingProjectId === pg.id} onClick={() => saveProjectDescription(pg)}>
                      {savingProjectId === pg.id ? "Saving…" : "Save description"}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Collapse></div></Collapse>


<Collapse tone="people" title={<><Users className="w-5 h-5" /> People &amp; Inquiries</>}><div className="px-6 pb-6 space-y-4"><p className="text-sm text-muted-foreground"><strong>Users &amp; Website Signups</strong> are accounts and newsletter sign-ups ("Stay Connected"). <strong>Contact Inquiries</strong> are messages sent through the Contact Us form — invite someone from there to turn them into a user.</p><Collapse nested title={<>
            Users & Website Signups{" "}
            <span className="text-sm font-normal text-muted-foreground">
              ({userRows.length} total · scroll to see more)
            </span>
</>}>
        <CardContent>
          <div className="rounded-md border overflow-hidden">
            <div className="max-h-[32rem] overflow-auto always-scrollbar">
              <Table>
            <TableHeader className="sticky top-0 z-20 bg-card [&_th]:bg-card [&_th]:shadow-[inset_0_-1px_0_hsl(var(--border))]">
              <TableRow>
                <TableHead className="min-w-[220px]">
                  <button type="button" onClick={() => toggleUserSort("name")} className="flex items-center gap-1 hover:text-foreground">
                    Name <SortIcon active={userSort.key === "name"} dir={userSort.dir} />
                  </button>
                </TableHead>
                <TableHead className="min-w-[260px]">
                  <button type="button" onClick={() => toggleUserSort("email")} className="flex items-center gap-1 hover:text-foreground">
                    Email <SortIcon active={userSort.key === "email"} dir={userSort.dir} />
                  </button>
                </TableHead>
                <TableHead>
                  <button type="button" onClick={() => toggleUserSort("role")} className="flex items-center gap-1 hover:text-foreground">
                    Role <SortIcon active={userSort.key === "role"} dir={userSort.dir} />
                  </button>
                </TableHead>
                <TableHead>
                  <button type="button" onClick={() => toggleUserSort("status")} className="flex items-center gap-1 hover:text-foreground">
                    Status <SortIcon active={userSort.key === "status"} dir={userSort.dir} />
                  </button>
                </TableHead>
                <TableHead>
                  <button type="button" onClick={() => toggleUserSort("signed_up")} className="flex items-center gap-1 hover:text-foreground">
                    Signed up <SortIcon active={userSort.key === "signed_up"} dir={userSort.dir} />
                  </button>
                </TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedUserRows.map((row) => {
                const role = getRoleLabel(row);
                void role;
                return (
                  <TableRow key={row.key}>
                    <TableCell className="font-medium whitespace-nowrap">
                      {row.full_name || "—"}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{row.email}</TableCell>
                    <TableCell>
                      <div className="flex gap-1 flex-wrap">
                        {row.is_admin && <span className="ef-badge ef-badge--admin">Admin</span>}
                        {row.is_investor && <span className="ef-badge ef-badge--investor">Investor</span>}
                        {row.is_video && <span className="ef-badge ef-badge--investor">Video</span>}
                        {row.is_customer && <span className="ef-badge ef-badge--customer">Customer</span>}
                        {!row.is_admin && !row.is_investor && !row.is_video && !row.is_customer && (
                          <span className="ef-badge ef-badge--none">No portal</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {row.source === "signup" ? (
                        <span className="ef-badge ef-badge--signup">Website signup</span>
                      ) : (
                        <span className={`ef-badge ${row.is_active ? "ef-badge--active" : "ef-badge--off"}`}>
                          {row.is_active ? "Active" : "Disabled"}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                      {row.created_at
                        ? new Date(row.created_at).toLocaleDateString(undefined, {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          })
                        : "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button size="sm" variant="outline" disabled={busy} aria-label={`Actions for ${row.email}`}>
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52 bg-background">
                          {row.source === "signup" ? (
                            <>
                              <DropdownMenuLabel>Website signup</DropdownMenuLabel>
                              <DropdownMenuItem onClick={() => handleSignupInvite(row)}>
                                Invite as Investor
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                className="text-destructive"
                                onClick={() => setPendingDeleteSignup(row)}
                              >
                                Remove Signup
                              </DropdownMenuItem>
                            </>
                          ) : (
                            <>
                              <DropdownMenuLabel>Roles</DropdownMenuLabel>
                              <DropdownMenuItem onClick={() => openEditName(row)}>
                                <Pencil className="w-3.5 h-3.5 mr-2" /> Edit Name
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() =>
                                  row.is_admin
                                    ? callAdmin("set_role", {
                                        user_id: row.user_id,
                                        make_admin: false,
                                      })
                                    : setPendingAdminUser(row)
                                }
                              >
                                {row.is_admin ? "Remove Admin" : "Make Admin"}
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() =>
                                  callAdmin("set_investor", {
                                    user_id: row.user_id,
                                    make_investor: !row.is_investor,
                                  })
                                }
                              >
                                {row.is_investor ? "Remove Investor" : "Make Investor"}
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() =>
                                  callAdmin("set_customer", {
                                    user_id: row.user_id,
                                    make_customer: !row.is_customer,
                                  })
                                }
                              >
                                {row.is_customer ? "Remove Customer" : "Make Customer"}
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => callAdmin("set_video", { user_id: row.user_id, make_video: !row.is_video })}
                              >
                                {row.is_video ? "Remove Video Portal" : "Add Video Portal"}
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuLabel>Account</DropdownMenuLabel>
                              <DropdownMenuItem
                                onClick={() =>
                                  callAdmin("set_active", {
                                    user_id: row.user_id,
                                    is_active: !row.is_active,
                                  })
                                }
                              >
                                {row.is_active ? "Deactivate" : "Activate"}
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                disabled={resetPending === row.email}
                                onClick={() => void sendReset(row.email)}
                              >
                                {resetPending === row.email ? "Sending…" : "Reset Password"}
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                className="text-destructive"
                                onClick={() => row.user_id && handleDelete(row.user_id, row.email)}
                              >
                                Delete User
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
              </Table>
            </div>
          </div>
        </CardContent>
      </Collapse>

<Collapse nested title={<>
            <Mail className="w-5 h-5" /> Contact Inquiries{" "}
            <span className="text-sm font-normal text-muted-foreground">
              ({contacts.filter((c) => c.status !== "resolved").length} open ·{" "}
              {contacts.filter((c) => c.status === "new").length} new)
            </span>
</>}>
        <CardContent>
          <div className="rounded-md border overflow-hidden">
            <div className="max-h-[28rem] overflow-auto always-scrollbar">
              <Table>
                <TableHeader className="sticky top-0 z-20 bg-card [&_th]:bg-card [&_th]:shadow-[inset_0_-1px_0_hsl(var(--border))]">
                  <TableRow>
                    <TableHead className="min-w-[180px]">Name</TableHead>
                    <TableHead className="min-w-[220px]">Email</TableHead>
                    <TableHead>Company</TableHead>
                    <TableHead>Interest</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {contacts.filter((c) => c.status !== "resolved").map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="whitespace-nowrap">
                        <div className="font-medium">{c.full_name}</div>
                        {c.role_position && (
                          <div className="text-xs" style={{ color: "var(--ef-muted)" }}>
                            {c.role_position}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <div>{c.email}</div>
                        {c.phone && (
                          <div className="text-xs" style={{ color: "var(--ef-muted)" }}>
                            {c.phone}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{c.company || "—"}</TableCell>
                      <TableCell>
                        <span
                          className={
                            "ef-badge " +
                            (c.interest === "investor"
                              ? "ef-badge--investor"
                              : c.interest === "customer"
                              ? "ef-badge--customer"
                              : c.interest === "both"
                              ? "ef-badge--admin"
                              : "ef-badge--none")
                          }
                        >
                           {c.interest === "investor" ? "investor" : c.interest}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span
                          className={
                            "ef-badge " +
                            (c.status === "invited" || c.status === "granted"
                              ? "ef-badge--investor"
                              : c.status === "resolved"
                              ? "ef-badge--active"
                              : c.status === "dismissed"
                              ? "ef-badge--off"
                              : c.status === "contacted"
                              ? "ef-badge--investor"
                              : "ef-badge--signup")
                          }
                        >
                          {c.status === "invited" || c.status === "granted"
                            ? "invite sent"
                            : c.status}
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm" style={{ color: "var(--ef-muted)" }}>
                        {new Date(c.created_at).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button size="sm" variant="outline" disabled={busy}>
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-56 bg-background">
                            <DropdownMenuLabel>Review</DropdownMenuLabel>
                            <DropdownMenuItem onClick={() => setViewContact(c)}>
                              View details
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuLabel>Grant access</DropdownMenuLabel>
                            <DropdownMenuItem onClick={() => inviteFromContact(c, ["customer"])}>
                              Invite as Customer
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => inviteFromContact(c, ["investor"])}>
                              Invite as Investor
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => inviteFromContact(c, ["customer", "investor"])}
                            >
                              Invite as Both
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuLabel>Status</DropdownMenuLabel>
                            <DropdownMenuItem onClick={() => updateContactStatus(c, "resolved")}>
                              Mark resolved
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-destructive"
                              onClick={() => deleteContact(c)}
                            >
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                  {contacts.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                        No contact inquiries yet.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </CardContent>
      </Collapse></div></Collapse>

<Collapse tone="activity" title={<>
            <Activity className="w-5 h-5" /> Login Activity & Time Spent
</>}>
        <CardContent className="space-y-4">
          <Collapse nested title={<>Activity map (where people opened content)</>}>
            <div className="px-1 pb-2"><ActivityMap /></div>
          </Collapse>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">Download a spreadsheet of every user: invite status, sign-ins, videos watched and documents opened.</p>
            <Button type="button" variant="outline" onClick={exportReport} className="gap-2">
              <Download className="h-4 w-4" /> Export report (CSV)
            </Button>
          </div>
          <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-[minmax(200px,1fr)_minmax(200px,1fr)_170px_150px_150px] items-end">
            <div>
              <Label htmlFor="activity-search" className="flex items-center gap-2">
                <Search className="h-4 w-4" /> Search user, email, role, or page
              </Label>
              <Input
                id="activity-search"
                value={activitySearch}
                onChange={(e) => setActivitySearch(e.target.value)}
                placeholder="Search activity"
              />
            </div>
            <div>
              <Label htmlFor="activity-user">User</Label>
              <Select value={activityUser} onValueChange={setActivityUser}>
                <SelectTrigger id="activity-user"><SelectValue placeholder="All users" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All users</SelectItem>
                  {[...profiles].sort((a, b) => (a.full_name || a.email).localeCompare(b.full_name || b.email)).map((p) => <SelectItem key={p.user_id} value={p.user_id}>{p.full_name || p.email} · {p.email}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="activity-range" className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4" /> Date Range
              </Label>
              <Select value={activityPreset} onValueChange={(v) => setActivityPreset(v as ActivityPreset)}>
                <SelectTrigger id="activity-range">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="today">Today</SelectItem>
                  <SelectItem value="7">Last 7 days</SelectItem>
                  <SelectItem value="10">Last 10 days</SelectItem>
                  <SelectItem value="all">All time</SelectItem>
                  <SelectItem value="custom">Custom range</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="from-date">From</Label>
              <Input
                id="from-date"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                disabled={activityPreset !== "custom"}
              />
            </div>
            <div>
              <Label htmlFor="to-date">To</Label>
              <Input
                id="to-date"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                disabled={activityPreset !== "custom"}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div className="w-64">
              <Label htmlFor="activity-type">Activity type</Label>
              <Select value={activityType} onValueChange={(v) => setActivityType(v as typeof activityType)}>
                <SelectTrigger id="activity-type"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="logins">Logins & pages</SelectItem>
                  <SelectItem value="content">Videos & documents</SelectItem>
                  <SelectItem value="video">Videos watched</SelectItem>
                  <SelectItem value="document">Documents opened</SelectItem>
                  <SelectItem value="project">Project Run pages opened</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {activityType !== "logins" && (
            <div className="rounded-md border overflow-hidden">
              <div className="max-h-[34rem] overflow-y-auto always-scrollbar">
                <Table className="w-full">
                  <TableHeader className="sticky top-0 z-20 bg-card [&_th]:bg-card">
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Video / document</TableHead>
                      <TableHead>When</TableHead>
                      <TableHead className="text-right">Watched</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredContentViews.map((v) => {
                      const p = profiles.find((x) => x.user_id === v.user_id);
                      return (
                        <TableRow key={v.id}>
                          <TableCell className="truncate">{p?.full_name || "—"}</TableCell>
                          <TableCell className="truncate">{p?.email ?? "—"}</TableCell>
                          <TableCell><span className={"ef-badge " + (v.content_type === "video" ? "ef-badge--investor" : "ef-badge--admin")}>{v.content_type === "video" ? "Video" : v.content_type === "project" ? "Project Run" : "Document"}</span></TableCell>
                          <TableCell className="truncate" title={v.item_name}>{v.item_name || "—"}</TableCell>
                          <TableCell className="whitespace-nowrap text-sm">{formatCompact(v.viewed_at)}</TableCell>
                          <TableCell className="text-right whitespace-nowrap">{v.content_type === "video" ? (v.duration_seconds ? formatDuration(v.duration_seconds) : "Started") : "—"}</TableCell>
                        </TableRow>
                      );
                    })}
                    {filteredContentViews.length === 0 && (
                      <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">No video or document views match the selected filters.</TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {activityType === "logins" && (
            <div className="rounded-md border overflow-hidden">
              <h3 className="px-4 py-2 text-sm font-semibold">Time on portal per person</h3>
              <div className="max-h-[18rem] overflow-y-auto always-scrollbar">
                <Table className="w-full">
                  <TableHeader className="sticky top-0 z-20 bg-card [&_th]:bg-card">
                    <TableRow>
                      <TableHead>Person</TableHead>
                      <TableHead>Sign-ins</TableHead>
                      <TableHead>Last sign-in</TableHead>
                      <TableHead>Total time</TableHead>
                      <TableHead>Time on each page</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {portalTime.map((p) => (
                      <TableRow key={p.user_id}>
                        <TableCell><span className="block font-semibold">{p.full_name || "—"}</span><span className="block text-xs text-muted-foreground">{p.email}</span></TableCell>
                        <TableCell>{p.visits}</TableCell>
                        <TableCell className="whitespace-nowrap">{formatCompact(p.last_login)}</TableCell>
                        <TableCell className="whitespace-nowrap font-semibold">{formatDuration(p.total_seconds)}</TableCell>
                        <TableCell className="text-sm">{p.pages.length ? p.pages.map((pg) => `${pg.name}: ${formatDuration(pg.seconds)}`).join(" · ") : "—"}</TableCell>
                      </TableRow>
                    ))}
                    {portalTime.length === 0 && (
                      <TableRow><TableCell colSpan={5} className="py-6 text-center text-muted-foreground">No sign-ins match the selected filters.</TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          <div className={"rounded-md border overflow-hidden" + (activityType !== "logins" ? " hidden" : "")}>
            <div className="max-h-[34rem] overflow-y-auto always-scrollbar">
              <Table className="w-full table-fixed">
                <TableHeader className="sticky top-0 z-20 bg-card [&_th]:bg-card [&_th]:shadow-[inset_0_-1px_0_hsl(var(--border))]">
                  <TableRow>
                    <TableHead className="w-[12%]">
                      <button type="button" onClick={() => toggleActivitySort("name")} className="flex items-center gap-1 hover:text-foreground">
                        Name <SortIcon active={activitySort.key === "name"} dir={activitySort.dir} />
                      </button>
                    </TableHead>
                    <TableHead className="w-[18%]">
                      <button type="button" onClick={() => toggleActivitySort("email")} className="flex items-center gap-1 hover:text-foreground">
                        Email <SortIcon active={activitySort.key === "email"} dir={activitySort.dir} />
                      </button>
                    </TableHead>
                    <TableHead className="w-[9%]">
                      <button type="button" onClick={() => toggleActivitySort("role")} className="flex items-center gap-1 hover:text-foreground">
                        Role <SortIcon active={activitySort.key === "role"} dir={activitySort.dir} />
                      </button>
                    </TableHead>
                    <TableHead className="w-[12%]">
                      <button type="button" onClick={() => toggleActivitySort("login")} className="flex items-center gap-1 hover:text-foreground">
                        Login / Invite <SortIcon active={activitySort.key === "login"} dir={activitySort.dir} />
                      </button>
                    </TableHead>
                    <TableHead className="w-[12%]">
                      <button type="button" onClick={() => toggleActivitySort("logout")} className="flex items-center gap-1 hover:text-foreground">
                        Logout / Status <SortIcon active={activitySort.key === "logout"} dir={activitySort.dir} />
                      </button>
                    </TableHead>
                    <TableHead className="w-[10%]">
                      <button type="button" onClick={() => toggleActivitySort("duration")} className="flex items-center gap-1 hover:text-foreground">
                        Duration <SortIcon active={activitySort.key === "duration"} dir={activitySort.dir} />
                      </button>
                    </TableHead>
                    <TableHead className="w-[17%]">
                      <button type="button" onClick={() => toggleActivitySort("path")} className="flex items-center gap-1 hover:text-foreground">
                        Page <SortIcon active={activitySort.key === "path"} dir={activitySort.dir} />
                      </button>
                    </TableHead>
                    <TableHead className="w-[10%] text-right">
                      <button type="button" onClick={() => toggleActivitySort("page")} className="flex items-center gap-1 ml-auto hover:text-foreground">
                        Time on Page <SortIcon active={activitySort.key === "page"} dir={activitySort.dir} />
                      </button>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedActivity.map((r) => (
                    <TableRow key={r.key}>
                      <TableCell className="truncate">{r.full_name || "—"}</TableCell>
                      <TableCell className="truncate" title={r.email}>{r.email}</TableCell>
                      <TableCell>
                        <span
                          className={
                            "ef-badge " +
                            (r.role.includes("Admin")
                              ? "ef-badge--admin"
                              : r.role.includes("Investor") || r.role.includes("Customer")
                              ? "ef-badge--investor"
                              : "ef-badge--none")
                          }
                        >
                          {r.role}
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm">
                        {r.login_at ? formatCompact(r.login_at) : r.invite_sent_at ? formatCompact(r.invite_sent_at) : "—"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm">
                        {r.invite_status === "not_invited" ? (
                          <span className="ef-user-status ef-user-status--neutral"><i aria-hidden="true" />Not invited yet</span>
                        ) : r.invite_status === "invite_sent" ? (
                          <span className="ef-user-status ef-user-status--pending"><i aria-hidden="true" />Invite sent</span>
                        ) : r.logout_at ? (
                          formatCompact(r.logout_at)
                        ) : (
                          <span className="ef-badge ef-badge--active">Active</span>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{formatDuration(r.duration_seconds)}</TableCell>
                      <TableCell className="truncate" title={r.path}>
                        <code className="text-xs">{r.path}</code>
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        {r.page_seconds ? formatDuration(r.page_seconds) : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                  {sortedActivity.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                        No activity matches the selected filters.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </CardContent>
      </Collapse>

      <AlertDialog open={!!pendingAdminUser} onOpenChange={(open) => !open && setPendingAdminUser(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure you want to make them admin?</AlertDialogTitle>
            <AlertDialogDescription>
              Admins can manage users, roles, reset emails, and view all portal activity. Only grant this to trusted team members.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (!pendingAdminUser?.user_id) return;
                await callAdmin("set_role", {
                  user_id: pendingAdminUser.user_id,
                  make_admin: true,
                });
                setPendingAdminUser(null);
              }}
            >
              Make Admin
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmAdminInvite} onOpenChange={setConfirmAdminInvite}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure you want to invite an admin?</AlertDialogTitle>
            <AlertDialogDescription>
              This will create a new admin account with full dashboard access.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                setConfirmAdminInvite(false);
                const rolesArr: PortalRole[] = ["admin"];
                if (inviteInvestor) rolesArr.push("investor");
                if (inviteCustomer) rolesArr.push("customer");
                await createInvite(rolesArr);
              }}
            >
              Invite Admin
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={!!tempCred} onOpenChange={(o) => !o && setTempCred(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>User created — share these credentials</DialogTitle>
            <DialogDescription>
              The user must change this password on first sign-in. This password
              will not be shown again.
            </DialogDescription>
          </DialogHeader>
          {tempCred && (
            <div className="space-y-2">
              <div>
                <Label className="text-xs">Email</Label>
                <Input readOnly value={tempCred.email} />
              </div>
              <div>
                <Label className="text-xs">Temporary Password</Label>
                <Input readOnly value={tempCred.password} />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={copyCred}>
              <Copy className="w-4 h-4 mr-1" /> Copy
            </Button>
            <Button onClick={() => setTempCred(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!editNameUser}
        onOpenChange={(o) => {
          if (!o) setEditNameUser(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Full Name</DialogTitle>
            <DialogDescription>
              Update the user's full name. This is shown across the portal.
            </DialogDescription>
          </DialogHeader>
          {editNameUser && (
            <div className="space-y-3">
              <div>
                <Label className="text-xs">Email</Label>
                <Input readOnly value={editNameUser.email} />
              </div>
              <div>
                <Label className="text-xs" htmlFor="edit-name-input">Full Name</Label>
                <Input
                  id="edit-name-input"
                  value={editNameValue}
                  onChange={(e) => setEditNameValue(e.target.value)}
                  placeholder="Jane Doe"
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditNameUser(null)}>
              Cancel
            </Button>
            <Button onClick={submitEditName} disabled={busy}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!pendingDeleteSignup}
        onOpenChange={(o) => !o && setPendingDeleteSignup(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this website signup?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove{" "}
              <strong>{pendingDeleteSignup?.email}</strong> from the website
              signup list. This cannot be undone. (It does not affect any portal
              account that may already exist for this email.)
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => pendingDeleteSignup && handleDeleteSignup(pendingDeleteSignup)}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={!!viewContact} onOpenChange={(o) => !o && setViewContact(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Contact inquiry</DialogTitle>
            <DialogDescription>
              Submitted{" "}
              {viewContact &&
                new Date(viewContact.created_at).toLocaleString()}
            </DialogDescription>
          </DialogHeader>
          {viewContact && (
            <div className="space-y-3 text-sm">
              <div><strong>Name:</strong> {viewContact.full_name}</div>
              {viewContact.role_position && (
                <div><strong>Role:</strong> {viewContact.role_position}</div>
              )}
              <div><strong>Email:</strong> {viewContact.email}</div>
              {viewContact.phone && <div><strong>Phone:</strong> {viewContact.phone}</div>}
              {viewContact.company && <div><strong>Company:</strong> {viewContact.company}</div>}
              <div><strong>Interest:</strong> {viewContact.interest}</div>
              {viewContact.message && (
                <div>
                  <strong>Message:</strong>
                  <p className="mt-1 whitespace-pre-wrap" style={{ color: "var(--ef-muted)" }}>
                    {viewContact.message}
                  </p>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewContact(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
    </div>
  );
}
