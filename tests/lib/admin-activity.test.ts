import { test, expect } from "bun:test";
import { formatActivityDuration, userAccessStatus } from "../../src/lib/admin-activity";

test("usage of at least one minute starts with minutes without fractional seconds", () => {
  expect(formatActivityDuration(60)).toBe("1 min");
  expect(formatActivityDuration(125.987)).toBe("2 min 5 sec");
  expect(formatActivityDuration(3600)).toBe("60 min");
});

test("usage below one minute shows only whole seconds", () => {
  expect(formatActivityDuration(59.987)).toBe("59 sec");
  expect(formatActivityDuration(12.345)).toBe("12 sec");
  expect(formatActivityDuration(0.5)).toBe("1 sec");
});

test("missing or invalid usage stays unavailable", () => {
  for (const seconds of [null, undefined, 0, -1, NaN, Infinity]) {
    expect(formatActivityDuration(seconds)).toBe("—");
  }
});

const now = new Date("2026-10-30T01:21:00Z");
const noPortal = {
  is_active: true,
  is_admin: false,
  is_investor: false,
  is_video: false,
  is_customer: false,
  invite_sent_at: "2026-10-29T12:00:00Z",
};

test("successful sign-in remains green without portal access", () => {
  expect(userAccessStatus(noPortal, "2026-10-29T13:00:00Z", undefined, now).tone).toBe("success");
});

test("recent recorded activity remains blue without portal access", () => {
  expect(userAccessStatus(noPortal, "2026-10-29T13:00:00Z", "2026-10-30T01:20:00Z", now).tone).toBe("active");
});

test("missing portal access alone is not a sign-in problem", () => {
  expect(userAccessStatus(noPortal, undefined, undefined, now).tone).toBe("pending");
  expect(userAccessStatus({ ...noPortal, invite_sent_at: null }, undefined, undefined, now).tone).toBe("neutral");
});

test("suspension still blocks sign-in regardless of recorded activity", () => {
  expect(userAccessStatus({ ...noPortal, is_active: false }, "2026-10-29T13:00:00Z", "2026-10-30T01:20:00Z", now).tone).toBe("issue");
});

import { matchesPortalFilter, summarizePortalTime } from "../../src/lib/admin-activity";

test("no ticked box shows everyone; ticked boxes show anyone matching at least one", () => {
  const investor = { is_investor: true }, customer = { is_customer: true }, admin = { is_admin: true }, none = {};
  expect([investor, customer, admin, none].every((u) => matchesPortalFilter(u, []))).toBe(true);
  expect(matchesPortalFilter(investor, ["investor"])).toBe(true);
  expect(matchesPortalFilter(customer, ["investor"])).toBe(false);
  expect(matchesPortalFilter(customer, ["investor", "customer"])).toBe(true);
  expect(matchesPortalFilter(admin, ["investor", "customer"])).toBe(false);
  expect(matchesPortalFilter(admin, ["admin"])).toBe(true);
  expect(matchesPortalFilter(none, ["admin"])).toBe(false);
});

test("time on portal adds up per person and page across sign-ins", () => {
  const base = { user_id: "u1", full_name: "Ann", email: "ann@example.com" };
  const summary = summarizePortalTime([
    { ...base, key: "a", login_at: "2026-12-01T10:00:00Z", path: "/investor", page_seconds: 120 },
    { ...base, key: "b", login_at: "2026-12-01T10:00:00Z", path: "/investor/videos", page_seconds: 300 },
    { ...base, key: "c", login_at: "2026-12-02T10:00:00Z", path: "/investor", page_seconds: 60 },
    { ...base, key: "d", login_at: null, path: "—", page_seconds: 0 },
    { user_id: "u2", full_name: "Bob", email: "bob@example.com", key: "e", login_at: "2026-12-02T09:00:00Z", path: "—", page_seconds: 0 },
  ]);
  expect(summary[0]).toMatchObject({ email: "ann@example.com", visits: 2, total_seconds: 480, last_login: "2026-12-02T10:00:00Z" });
  expect(summary[0].pages).toEqual([{ name: "Videos", seconds: 300 }, { name: "Investor portal", seconds: 180 }]);
  expect(summary[1]).toMatchObject({ email: "bob@example.com", visits: 1, total_seconds: 0, pages: [] });
});
