/** Only portal material pages may be opened from inside the Investor portal page. */
export function isPortalMaterialPath(path: unknown): path is string {
  return typeof path === "string" && /^\/investor\/(project|videos|documents)(\?[^#]*)?$/.test(path);
}
