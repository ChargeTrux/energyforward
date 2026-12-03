import { assert, assertFalse } from "jsr:@std/assert@1";
import { welcomeEmail } from "../_shared/branded-emails.ts";

const base = { name: "Test", email: "t@example.com", tempPassword: "abcd-efgh-ijkl" };

Deno.test("investor-only invite lists no material sections", () => {
  const { html } = welcomeEmail({ ...base, portals: ["Investor"] });
  assertFalse(html.includes("Videos</strong>"));
  assertFalse(html.includes("Project 3D Demo</strong>"));
  assertFalse(html.includes("Documents (Data Room)"));
  assert(html.includes("Investor Portal"));
});

Deno.test("only granted sections are listed", () => {
  const { html } = welcomeEmail({ ...base, portals: ["Investor", "Video"], investorProfiles: [{ name: "Profile A" }] });
  assert(html.includes("Videos</strong>"));
  assert(html.includes("Profile A"));
  assertFalse(html.includes("Project 3D Demo</strong>"));
});

Deno.test("customer portal invitations say customer, never investor", () => {
  const tpl = welcomeEmail({ ...base, name: "", portals: ["Video", "Project 3D Demo", "Customer"], investorProfiles: [{ name: "Profile A" }] });
  assert(tpl.subject === "Your EnergyForward customer portal access is approved");
  assert(tpl.html.includes("EnergyForward customer portal"));
  assert(tpl.html.includes("Your customer access includes"));
  assert(tpl.html.includes("customer@energyforward.com"));
  assertFalse(/investor/i.test(tpl.html));
  assertFalse(/investor/i.test(tpl.from));
});

Deno.test("investor and material-only invitations keep investor wording", () => {
  for (const portals of [["Investor", "Customer"], ["Video"]]) {
    const tpl = welcomeEmail({ ...base, portals });
    assert(tpl.subject === "Your EnergyForward investor portal access is approved");
    assert(tpl.from.includes("investor@energyforward.com"));
  }
});

Deno.test("password-reset emails come from no-reply for both portals", async () => {
  const { resetEmail } = await import("../_shared/branded-emails.ts");
  for (const portals of [["investor"], ["customer"]]) {
    const tpl = resetEmail({ resetUrl: "https://energyforward.com/reset-password", portals });
    assert(tpl.from.includes("<no-reply@energyforward.com>"));
  }
  assert(resetEmail({ resetUrl: "https://energyforward.com/reset-password", portals: ["customer"] }).html.includes("Customer Portal"));
});
