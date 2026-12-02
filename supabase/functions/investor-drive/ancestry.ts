/**
 * Is `id` (or one of its ancestors, up to 8 levels) in `targets`?
 * true = yes, false = no, null = the folder service could not answer, which is neither.
 */
export async function isWithin(
  id: string,
  targets: Set<string>,
  root: string,
  parentsOf: (id: string) => Promise<string[] | null>,
): Promise<boolean | null> {
  let frontier = [id];
  let unknown = false;
  for (let depth = 0; depth < 8 && frontier.length; depth++) {
    if (frontier.some((f) => targets.has(f))) return true;
    const lists = await Promise.all(frontier.filter((f) => f !== root).map(parentsOf));
    if (lists.some((l) => l === null)) unknown = true;
    frontier = lists.flatMap((l) => l ?? []);
  }
  return unknown ? null : false;
}
