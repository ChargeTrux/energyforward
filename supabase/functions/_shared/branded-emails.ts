// Shared branded email templates for Energy Forward Investor Portal.
// All transactional emails go out through Resend from no-reply@energyforward.com.

export const EF_FROM = "Energy Forward Investor Portal <investor@energyforward.com>";
export const EF_REPLY_TO = "investor@energyforward.com";
/** Password-reset emails for both portals come from the no-reply address. */
export const EF_NOREPLY_FROM = "Energy Forward <no-reply@energyforward.com>";
export const EF_CUSTOMER_FROM = "Energy Forward Customer Portal <customer@energyforward.com>";
export const EF_CUSTOMER_REPLY_TO = "customer@energyforward.com";
export const EF_LOGO_URL = "https://energyforward.com/favicon.png";
export const EF_SITE_URL = "https://energyforward.com";
export const EF_PORTAL_URL = "https://energyforward.com/?login=1";
export const EF_ADMIN_URL = "https://energyforward-launchpad.lovable.app/customer";

/**
 * Pick the correct sender identity + footer contact email for a recipient
 * based on which portals they have access to.
 *   - Customer portal without Investor portal → customer@energyforward.com
 *   - Investor portal, or materials alone     → investor@energyforward.com
 */
export function brandingForPortals(portals?: string[] | null): {
  from: string;
  replyTo: string;
  contactEmail: string;
  relationsLabel: string;
  /** Word used for the recipient and their portal throughout the email. */
  audience: "Customer" | "Investor";
} {
  // Customer portal people get customer wording even when they also hold videos, 3D pages or documents;
  // anyone with the Investor portal, or with materials alone, keeps investor wording.
  const list = (portals ?? []).map((p) => String(p).toLowerCase());
  if (list.includes("customer") && !list.includes("investor")) {
    return {
      // The sending domain is verified as a whole, so the customer address sends like the investor one.
      from: EF_CUSTOMER_FROM,
      replyTo: EF_CUSTOMER_REPLY_TO,
      contactEmail: EF_CUSTOMER_REPLY_TO,
      relationsLabel: "Customer Relations",
      audience: "Customer",
    };
  }
  return {
    from: EF_FROM,
    replyTo: EF_REPLY_TO,
    contactEmail: EF_REPLY_TO,
    relationsLabel: "Investor Relations",
    audience: "Investor",
  };
}

// EnergyForward stealth palette
const NAVY = "#0b1220";          // page background
const SURFACE = "#111a2e";       // card surface
const PEARL = "#f4f1ea";         // primary text on dark
const TEAL = "#5fb4a2";          // CTA / links
const AMBER = "#f5a524";         // brand accent dot
const TEXT = "#dfe6f1";          // body text on dark
const MUTED = "#8a99b3";         // muted text on dark
const BORDER = "#1f2a44";        // dark border
const LIGHT = "#0b1220";         // outer wrapper bg (kept dark)

function escapeHtml(s: string): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function shell(opts: {
  preheader: string;
  heading: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  securityNote?: string;
  contactEmail?: string;
  relationsLabel?: string;
  signInUrl?: string;
}): string {
  const { preheader, heading, bodyHtml, ctaLabel, ctaUrl, securityNote } = opts;
  const contactEmail = opts.contactEmail || EF_REPLY_TO;
  const relationsLabel = opts.relationsLabel || "Investor Relations";
  const cta = ctaLabel && ctaUrl
    ? `<table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin:32px auto;">
         <tr><td align="center" bgcolor="${TEAL}" style="border-radius:6px;">
           <a href="${ctaUrl}" target="_blank" style="display:inline-block;padding:14px 30px;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:${NAVY};text-decoration:none;border-radius:6px;background-color:${TEAL};box-shadow:0 6px 20px rgba(95,180,162,0.25);">${ctaLabel}</a>
         </td></tr>
       </table>`
    : "";
  const security = securityNote
    ? `<p style="margin:24px 0 0;padding:14px 16px;background:#0d1730;border-left:3px solid ${AMBER};border-radius:4px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;color:${MUTED};">${securityNote}</p>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="x-apple-disable-message-reformatting" />
  <title>${escapeHtml(heading)}</title>
</head>
<body style="margin:0;padding:0;background:${LIGHT};font-family:Arial,Helvetica,sans-serif;color:${TEXT};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:${LIGHT};padding:32px 12px;">
    <tr><td align="center">
      <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;width:100%;background:${SURFACE};border-radius:12px;border:1px solid ${BORDER};box-shadow:0 10px 40px rgba(0,0,0,0.45);overflow:hidden;">
        <tr><td align="center" style="padding:36px 32px 18px;background:${SURFACE};">
          <div style="font-family:Arial,Helvetica,sans-serif;font-size:26px;font-weight:800;letter-spacing:-0.5px;color:${PEARL};">energyforward<span style="color:${AMBER};">.</span></div>
          <div style="margin-top:10px;font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:3px;color:${TEAL};text-transform:uppercase;font-weight:700;">Operating in Stealth</div>
        </td></tr>
        <tr><td style="padding:0 32px;"><div style="height:1px;background:${BORDER};"></div></td></tr>
        <tr><td style="padding:28px 32px 8px;background:${SURFACE};">
          <h1 style="margin:0 0 16px;font-family:Arial,Helvetica,sans-serif;font-size:22px;line-height:1.3;color:${PEARL};font-weight:700;">${escapeHtml(heading)}</h1>
          <div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.65;color:${TEXT};">${bodyHtml}</div>
          ${cta}
          ${security}
        </td></tr>
        <tr><td style="padding:24px 32px 8px;"><div style="height:1px;background:${BORDER};"></div></td></tr>
        <tr><td align="center" style="padding:22px 32px 30px;background:${SURFACE};">
          <div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;font-weight:800;color:${PEARL};">energyforward<span style="color:${AMBER};">.</span></div>
          <div style="font-family:Arial,Helvetica,sans-serif;font-size:11px;color:${MUTED};margin:6px 0 12px;letter-spacing:2px;text-transform:uppercase;">${escapeHtml(relationsLabel)}</div>
          <div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.7;color:${MUTED};">
            <a href="${EF_SITE_URL}" style="color:${TEAL};text-decoration:none;">energyforward.com</a> &nbsp;·&nbsp;
            <a href="${escapeHtml(opts.signInUrl || EF_PORTAL_URL)}" style="color:${TEAL};text-decoration:none;">Sign in</a> &nbsp;·&nbsp;
            <a href="mailto:${contactEmail}" style="color:${TEAL};text-decoration:none;">${contactEmail}</a>
          </div>
          <div style="margin-top:16px;font-family:Arial,Helvetica,sans-serif;font-size:11px;color:${MUTED};line-height:1.6;">
            This email was sent securely by Energy Forward.<br/>
            Energy Forward will never ask for your password by email.<br/>
            &copy; 2026 Energy Forward. All rights reserved.
          </div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export function accessRequestEmail(args: { name: string; requestDate?: string }) {
  const name = escapeHtml(args.name || "Investor");
  const date = escapeHtml(
    args.requestDate ||
      new Date().toLocaleString("en-US", { dateStyle: "long", timeStyle: "short" }),
  );
  const body = `
    <p style="margin:0 0 14px;">Dear ${name},</p>
    <p style="margin:0 0 14px;">Thank you for your interest in the <strong>Energy Forward Investor Portal</strong>.</p>
    <p style="margin:0 0 14px;">Our team is currently reviewing your access request and validating the submitted information. We are working to provide you with secure access to investor resources and updates.</p>
    <p style="margin:0 0 14px;">Our team will contact you accordingly once the review process is completed.</p>
    <p style="margin:18px 0 0;font-size:13px;color:${MUTED};">Request received: ${date}</p>
  `;
  return {
    subject: "Your Investor Access Request Is Under Review",
    html: shell({
      preheader: "Your investor access request has been received and is under review.",
      heading: "Your access request is under review",
      bodyHtml: body,
      ctaLabel: "Visit Energy Forward",
      ctaUrl: EF_SITE_URL,
    }),
  };
}

export type InvestorProfileInfo = {
  name: string;
  description?: string | null;
  drive_url?: string | null;
};

export function investorProfilesHtml(profiles?: InvestorProfileInfo[] | null, audience = "investor"): string {
  if (!profiles || profiles.length === 0) return "";
  const rows = profiles
    .map((p) => {
      const link = `<div style="margin-top:6px;color:${MUTED};font-size:12px;">Viewable in the ${audience} portal under “Documents”.</div>`;

      return `<tr><td style="padding:12px 16px;border-top:1px solid ${BORDER};font-family:Arial,Helvetica,sans-serif;">
        <div style="color:${PEARL};font-weight:700;font-size:14px;">${escapeHtml(p.name)}</div>
        ${p.description ? `<div style="color:${TEXT};font-size:13px;margin-top:3px;">${escapeHtml(p.description)}</div>` : ""}
        ${link}
      </td></tr>`;
    })
    .join("");
  return `
    <p style="margin:18px 0 8px;">Your ${audience} access includes the following document ${profiles.length > 1 ? "profiles" : "profile"}:</p>
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin:6px 0 4px;border:1px solid ${BORDER};border-radius:8px;background:#0d1730;">
      ${rows}
    </table>
  `;
}

export function welcomeEmail(args: {
  name: string;
  email: string;
  tempPassword: string;
  loginUrl?: string;
  portals?: string[];
  investorProfiles?: InvestorProfileInfo[] | null;
  /** Admin chose a lasting password: no forced change on first sign-in. */
  permanentPassword?: boolean;
  /** Customized level uses the listed email and personal entry link only. */
  emailOnly?: boolean;
}) {
  const email = escapeHtml(args.email);
  const pwd = escapeHtml(args.tempPassword);
  const baseLogin = args.loginUrl || "https://energyforward.com/";
  const sep = baseLogin.includes("?") ? "&" : "?";
  const loginUrl = args.emailOnly || /[?&]login=1/.test(baseLogin)
    ? baseLogin
    : `${baseLogin}${sep}login=1&email=${encodeURIComponent(args.email)}`;
  const portals = (args.portals && args.portals.length > 0) ? args.portals : ["Investor"];
  const branding = brandingForPortals(portals);
  const audience = branding.audience.toLowerCase();
  const name = escapeHtml(args.name || branding.audience);
  const portalsHtml = portals
    .map(
      (p) =>
        `<span style="display:inline-block;margin:0 6px 6px 0;padding:5px 12px;border:1px solid ${TEAL};color:${TEAL};border-radius:999px;font-size:12px;font-weight:600;letter-spacing:0.5px;text-transform:uppercase;">${escapeHtml(p)}${p.toLowerCase().includes("portal") ? "" : " Portal"}</span>`,
    )
    .join("");
  const portalSentence =
    portals.length === 1
      ? `the <strong style="color:${PEARL};">${escapeHtml(portals[0])} Portal</strong>`
      : `the <strong style="color:${PEARL};">${escapeHtml(portals.slice(0, -1).join(", "))} and ${escapeHtml(portals[portals.length - 1])} Portals</strong>`;
  const contactUrl = "https://energyforward.com/contact";
  const lower = portals.map((p) => p.toLowerCase());
  const folders = (args.investorProfiles ?? []).map((p) => p.name).filter(Boolean);
  const items: { title: string; text: string }[] = [];
  if (lower.some((p) => p.includes("project"))) items.push({ title: "Project 3D Demo", text: "A 3D animated simulation of one 24-hour period of the EnergyForward loop, following energy from the solar project through the EnergyHub and EnergyPort to the customer's vehicles. A guided tour walks you through the full day in a few minutes, so you can see how the whole system fits together before reading anything else." });
  if (lower.some((p) => p.includes("video"))) items.push({ title: "Videos", text: `Short video overviews of the EnergyForward business, from the introduction of the company through each part of the model. These are built to bring a new reader, whether ${audience === "customer" ? "a customer or a member of a customer's team" : "an investor or a member of an investor's team"}, up to speed on EnergyForward quickly. They make the written materials in the data room easier to work through.` });
  if (folders.length) items.push({ title: "Documents (Data Room)", text: `You have been granted access to the following folder(s): <strong style="color:${PEARL};">${folders.map(escapeHtml).join(", ")}</strong>. The data room holds narrative documents, memos, financial models and other due diligence materials.` });
  const itemsHtml = items.length
    ? `<p style="margin:0 0 8px;"><strong style="color:${PEARL};">Your ${audience} access includes:</strong></p>
      ${items.map((it, i) => `<p style="margin:0 0 14px;"><strong style="color:${AMBER};">${i + 1}. ${it.title}</strong><br/>${it.title === "Documents (Data Room)" ? it.text : escapeHtml(it.text)}</p>`).join("")}
      ${items.length > 1 ? `<p style="margin:0 0 14px;"><strong style="color:${PEARL};">Suggested viewing order</strong><br/>We suggest working through your materials in the order they are listed above. Each item builds on the one before it and makes the next easier to understand.</p>` : ""}`
    : `<div style="margin:6px 0 16px;">${portalsHtml}</div>`;
  void portalSentence;
  const body = `
    <p style="margin:0 0 14px;">Dear ${name},</p>
    <p style="margin:0 0 14px;">Welcome to EnergyForward. Your access request has been reviewed and approved. You are now authorized to access the following through the EnergyForward ${audience} portal.</p>
    ${itemsHtml}
    <p style="margin:0 0 10px;"><strong style="color:${PEARL};">Signing in</strong><br/>${args.emailOnly ? "Open your personal portal link below and type the email address shown here. No password is needed, and you will not be asked to set one. This link expires in two weeks." : args.permanentPassword ? "Use the credentials below to sign in. You can change your password at any time with “Forgot password” on the sign-in screen." : "Use the credentials below to sign in for the first time. On your first sign-in you will be prompted to set a new password of your own; the temporary password below is for that first sign-in only."} Once you are logged in, you will see only the materials you have been granted.</p>
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin:6px 0 4px;border:1px solid ${BORDER};border-radius:8px;background:#0d1730;">
      <tr><td style="padding:14px 16px;font-family:Arial,Helvetica,sans-serif;font-size:13px;">
        <div style="color:${MUTED};text-transform:uppercase;letter-spacing:1px;font-size:11px;font-weight:700;">Email</div>
        <div style="color:${PEARL};font-weight:600;font-size:14px;margin-top:2px;font-family:Consolas,Menlo,monospace;">${email}</div>
        ${args.emailOnly ? "" : `<div style="height:1px;background:${BORDER};margin:12px 0;"></div>
        <div style="color:${MUTED};text-transform:uppercase;letter-spacing:1px;font-size:11px;font-weight:700;">${args.permanentPassword ? "Password" : "Temporary Password"}</div>
        <div style="color:${AMBER};font-family:Consolas,Menlo,monospace;font-weight:700;font-size:15px;margin-top:2px;letter-spacing:0.5px;">${pwd}</div>`}
      </td></tr>
    </table>
    <div style="margin:22px 0 0;padding:14px 16px;background:#2a1410;border-left:3px solid #e85d3a;border-radius:4px;">
      <div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;font-weight:700;color:#f4b5a3;letter-spacing:1px;text-transform:uppercase;margin-bottom:6px;">Confidential — Do Not Share</div>
      <p style="margin:0 0 8px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;color:${TEXT};">
        Your credentials are personal, non-transferable, and strictly confidential. Sharing your ${args.emailOnly ? "personal link" : "login or password"}, or any portal content with another person is <strong style="color:#f4b5a3;">prohibited</strong> and may result in immediate revocation of access.
      </p>
      <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;color:${TEXT};">
        Need access for a colleague or additional team member? Please direct them to submit a request through our <a href="${contactUrl}" style="color:${TEAL};text-decoration:none;font-weight:600;">Contact Us</a> page so we can review and authorize them individually.
      </p>
    </div>
  `;
  return {
    subject: `Your EnergyForward ${audience} portal access is approved`,
    html: shell({
      preheader: "Your EnergyForward access has been approved.",
      heading: "Your EnergyForward access is approved",
      bodyHtml: body,
      ctaLabel: "Sign in to EnergyForward",
      ctaUrl: loginUrl,
      signInUrl: loginUrl,
      contactEmail: branding.contactEmail,
      relationsLabel: branding.relationsLabel,
      securityNote:
        (args.emailOnly ? "Keep your personal portal link confidential. " : args.permanentPassword ? "Keep your credentials confidential. " : "For your security, please change your password immediately after your first sign-in. Keep your credentials confidential. ") + "If you need assistance, contact <a href=\"mailto:" +
        branding.contactEmail +
        "\" style=\"color:" +
        TEAL +
        ";\">" +
        branding.contactEmail +
        "</a>.",
    }),
    from: branding.from,
    replyTo: branding.replyTo,
  };
}

export function resetEmail(args: {
  name?: string;
  resetUrl: string;
  expirationMinutes?: number;
  portals?: string[];
  investorProfiles?: InvestorProfileInfo[] | null;
}) {
  const minutes = args.expirationMinutes ?? 60;
  const branding = brandingForPortals(args.portals);
  const name = escapeHtml(args.name || branding.audience);
  const body = `
    <p style="margin:0 0 14px;">Dear ${name},</p>
    <p style="margin:0 0 14px;">We received a request to reset the password for your Energy Forward ${branding.audience} Portal account. Click the button below to set a new password.</p>
    <p style="margin:0 0 14px;color:${MUTED};font-size:13px;">This link will expire in approximately ${minutes} minutes for your security.</p>
    ${investorProfilesHtml(args.investorProfiles, branding.audience.toLowerCase())}
  `;
  return {
    subject: "Reset Your Energy Forward Password",
    html: shell({
      preheader: `Reset your Energy Forward ${branding.audience} Portal password.`,
      heading: "Reset your password",
      bodyHtml: body,
      ctaLabel: "Reset Password",
      ctaUrl: args.resetUrl,
      contactEmail: branding.contactEmail,
      relationsLabel: branding.relationsLabel,
      securityNote:
        "If you did not request this password reset, you may safely ignore this email \u2014 your password will remain unchanged. Energy Forward will never ask for your password by email.",
    }),
    from: EF_NOREPLY_FROM,
    replyTo: branding.replyTo,
  };
}

export async function sendBrandedEmail(
  resendApiKey: string,
  args: { to: string | string[]; subject: string; html: string; replyTo?: string; from?: string },
): Promise<{ ok: boolean; id?: string; error?: string }> {
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${resendApiKey}`,
      },
      body: JSON.stringify({
        from: args.from ?? EF_FROM,
        to: Array.isArray(args.to) ? args.to : [args.to],
        subject: args.subject,
        html: args.html,
        reply_to: args.replyTo ?? EF_REPLY_TO,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: `Resend ${res.status}: ${JSON.stringify(data)}` };
    }
    return { ok: true, id: (data as { id?: string }).id };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}