import { describe, expect, test } from "bun:test";
import { isWithin } from "../../supabase/functions/investor-drive/ancestry";

const tree: Record<string, string[]> = { file: ["granted"], granted: ["root"], other: ["elsewhere"], elsewhere: [] };
const parents = async (id: string) => tree[id] ?? [];

describe("document folder check", () => {
  test("a file inside a granted folder is allowed", async () => {
    expect(await isWithin("file", new Set(["granted"]), "root", parents)).toBe(true);
  });
  test("a file outside the granted folder is refused", async () => {
    expect(await isWithin("other", new Set(["granted"]), "root", parents)).toBe(false);
  });
  test("a folder service failure is neither allowed nor refused", async () => {
    expect(await isWithin("file", new Set(["granted"]), "root", async () => null)).toBe(null);
  });
});
