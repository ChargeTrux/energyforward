import type { PortalKind } from "./portal-kind";

/** Navigation only; material access remains independently checked by the portal. */
export function portalHomePath(hasPortal: boolean, kind: PortalKind = "investor"): string {
  return hasPortal ? `/${kind}` : `/${kind}/welcome`;
}

type PortalRoles = { investor: boolean; customer: boolean };

/** Where the welcome page of one portal sends a person instead of showing itself, if anywhere. */
export function welcomeRedirect(kind: PortalKind, access: PortalRoles, hash: string): string | null {
  // Multiple direct links still need their read-only listing on the welcome page.
  const listing = hash === "#shared";
  if (access[kind]) return listing ? null : `/${kind}`;
  const other: PortalKind = kind === "investor" ? "customer" : "investor";
  // A person who only has the other portal belongs there; material-only people use the Investor welcome page.
  if (access[other]) return listing ? `/${other}/welcome#shared` : `/${other}`;
  return kind === "customer" ? `/investor/welcome${listing ? "#shared" : ""}` : null;
}

/**
 * Sign-in destination from a person's roles; null when they hold no portal role.
 * `videoLink` is the video address they were opening, when sign-in started from one.
 */
export function signedInDestination(roles: Set<string>, videoLink: string | null): string | null {
  if (roles.has("admin")) return "/admin";
  if (roles.has("investor")) return "/investor";
  if (roles.has("video") && videoLink) return videoLink;
  if (roles.has("customer")) return "/customer";
  if (roles.has("project") || roles.has("video")) return "/investor/welcome";
  return null;
}
