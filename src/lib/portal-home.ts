/** Navigation only; material access remains independently checked by the portal. */
export function portalHomePath(investor: boolean): "/investor" | "/investor/welcome" {
  return investor ? "/investor" : "/investor/welcome";
}

export function welcomeRedirect(investor: boolean, hash: string): string | null {
  // Multiple direct links still need their read-only listing on the welcome page.
  return investor && hash !== "#shared" ? portalHomePath(true) : null;
}