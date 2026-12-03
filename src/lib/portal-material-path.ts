/** Only portal material pages may be opened from inside the Investor or Customer portal page. */
export function isPortalMaterialPath(path: unknown): path is string {
  return typeof path === "string" && /^\/(investor|customer)\/(project|videos|documents)(\?[^#]*)?$/.test(path);
}
