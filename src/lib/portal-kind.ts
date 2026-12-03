/** The Investor and Customer portals are the same pages under two addresses; only names and links differ. */
export type PortalKind = "investor" | "customer";

export function portalKindOf(pathname: string): PortalKind {
  return pathname === "/customer" || pathname.startsWith("/customer/") ? "customer" : "investor";
}

export function portalLabel(kind: PortalKind) {
  return kind === "customer" ? "Customer" : "Investor";
}

/** Rewrites a portal address (written for either portal) to the same page in the given portal. */
export function inPortal(kind: PortalKind, path: string) {
  return path.replace(/^\/(investor|customer)(?=$|[/?#])/, `/${kind}`);
}
