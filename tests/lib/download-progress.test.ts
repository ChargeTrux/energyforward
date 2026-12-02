import { describe, expect, test } from "bun:test";
import { readDownload, shouldAutoCloseDownload, type TransferProgress } from "../../src/lib/download-progress";

function response(headers: Record<string, string> = {}) {
  return new Response(new ReadableStream({ start(controller) {
    controller.enqueue(new Uint8Array(25));
    controller.enqueue(new Uint8Array(75));
    controller.close();
  } }), { headers });
}

describe("Excel transfer progress", () => {
  test("auto-closes after completion but keeps loading and errors open", () => {
    expect(shouldAutoCloseDownload("started")).toBe(true);
    expect(shouldAutoCloseDownload("downloading")).toBe(false);
    expect(shouldAutoCloseDownload("error")).toBe(false);
    expect(shouldAutoCloseDownload(undefined)).toBe(false);
  });
  test("reports real percentages and completes at 100", async () => {
    const updates: TransferProgress[] = [];
    const blob = await readDownload(response({ "Content-Length": "100" }), p => updates.push(p));
    expect(updates.map(p => p.percent)).toEqual([0, 25, 99, 100]);
    expect(blob.size).toBe(100);
  });
  test("uses material size when the response has no length", async () => {
    const updates: TransferProgress[] = [];
    await readDownload(response(), p => updates.push(p), "100");
    expect(updates[1].percent).toBe(25);
  });
  test("unknown sizes stay indeterminate instead of inventing a percentage", async () => {
    const updates: TransferProgress[] = [];
    await readDownload(response(), p => updates.push(p));
    expect(updates.map(p => p.percent)).toEqual([null, null, null, 100]);
  });
  test("failed transfers never report completion", async () => {
    const updates: TransferProgress[] = [];
    const broken = new Response(new ReadableStream({ pull(controller) { controller.error(new Error("Interrupted")); } }));
    await expect(readDownload(broken, p => updates.push(p))).rejects.toThrow("Interrupted");
    expect(updates.some(p => p.percent === 100)).toBe(false);
  });
});