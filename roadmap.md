# Roadmap

- [x] Show a persistent download confirmation for Excel and Word files in Documents and direct shared links, with the file name, Downloads-folder guidance and Download again; preserve PDF viewing and existing access/URLs. Fourteen rule tests and eight sample desktop/phone shared-link checks passed; real signed-in Documents check unavailable, preview only.

- [x] Admin additions only (existing links, sign-in and emails untouched): Show only Investor / Customer / Admin tick boxes; per-person record of invitation, welcome and reset emails with their link (reset codes and passwords never saved); time on portal per person and page in the audit. Rule tests pass and email services redeployed; not checked on screen with a signed-in admin, no emails sent; preview only.

- [x] Customer portal mirrors the Investor portal: same story page, menu and material pages under /customer, opened only by people given Customer portal; admin tick boxes for one person and in bulk; customer-worded invitation and reset emails from the customer address. Eleven routing/email tests and sample computer checks passed; real sign-in and email delivery unverified with external authentication; preview only.
- [ ] Confirm customer@energyforward.com delivers (blocked: no emails are sent during testing).

- [x] Restore Investor homepage material tabs for admins and granted investors, including late access checks and slow catalogs; server authorization unchanged. Ten tests and sample computer/phone material navigation passed; real-account verification unavailable with external authentication, preview only.

- [x] PDFs still open in the portal viewer, with yellow Download and Maximize buttons in the top bar and in the maximized view; other viewed materials stay view-only. Sample-tested on computer and phone; preview only.

- [x] Automatically close the Excel download pop-up after briefly showing 100% at browser handoff; keep incomplete transfers and errors open. Preview only.

- [x] Make the Excel download notification compact with centered text and a smaller circle retaining the percentage in its center; preview only.

- [x] Add circular Excel transfer progress with real percentages when file size is known, indeterminate preparation otherwise, and 100% at browser handoff; automatic downloads preserved. Eight tests and sample download checks passed on computer and phone; real-account verification unavailable, preview only.

- [x] Show a centered Excel download-status pop-up immediately, with preparation/received bytes, browser handoff, errors and a close control; preserve automatic downloads and PDF viewing. Preview only; real-account verification remains unavailable.

- [x] Investor access opens the main /investor page after sign-in, including entry through /investor/welcome; material-only people retain /investor/welcome and investors retain access to their direct-link listing. Routing regression checks added; preview only.

- [x] Show only the four requested Investor animations and repair Data room folder navigation, preserving each person's access. Six regression tests and sample-material computer/phone checks passed; distinct folder requests verified. Real signed-in checks unavailable with external authentication; preview only.
- [x] Investor portal page: 3D tours, videos and data room now come only from the protected shared folders per person's grants; no open-in-new-tab or public tour files linked. Checked with a real shared-folder tour and sample lists; signed-in check unavailable; preview only.
- [x] Keep the two uploaded tour copies stored; no Google Drive links are exposed in the Investor portal.

- [x] Restore the light-blue/white admin view, constrain sections to 1120px and remove spaced-out lettering while preserving distinct section colors and access. Sample layouts and input/selection interactions passed on iPhone and two computer sizes with no overflow; preview only, real signed-in admin checks unavailable with external authentication.

- [x] Match admin neutral background and typography to the main website’s dark-blue theme while preserving section-opening tile colors; sample computer/iPhone layouts and input/selection interactions checked without overflow, access unchanged. Preview only; real signed-in admin checks unavailable with external authentication.

- [x] Change admin neutral surfaces from mint-green to light blue and reduce tabs and typography; computer/iPhone sample layouts checked without overflow, with phone-size writing fields and touch targets retained. Signed-in admin check unavailable with external authentication; preview only, access unchanged.

- [x] Apply the Investor blue theme to sign-in, Customer portal, contact/reset/entry/share pages and material viewers; preserve admin colors and access behavior. Desktop/phone homepage-to-Investor and Customer sign-in flows plus contact/reset/entry checks passed; 16 regression tests passed; preview only, no emails sent or accounts changed.

- [x] Replace the Investor portal pitch page with the uploaded Series A page (story, images, both 3D tours); in-page Drive data room and owner review tools removed, Documents stay on the portal page. Static page checked on screen; signed-in view unverified; publication pending.

- [x] Use one generic portal URL with per-account credentials/expiry; remove orphaned portal recipients and fully clean permanent account deletion. Nine sample-data tests and simulated desktop/phone credential checks passed; services deployed, no real emails sent or real accounts deleted.

- [x] Restore public homepage section tabs without changing portal menus; desktop/phone checks verified section scrolling, active tabs and return to Home, with no page overflow. Preview only.

- [x] Use energyforward.com for admin reset links, require email-service acceptance and show failures; expose per-user portal links with two-day expiry warnings and editable dates preserving the URL; check existing accounts before single/bulk creation and report updates separately. Eighteen tests and isolated desktop/phone expiry, copying, reset-feedback and invitation checks passed; admin-users and portal-entry deployed. No real emails sent or accounts changed; actual inbox delivery remains unverified and frontend publication pending.

- [x] Show Copy the link only after successful no-invite creation in both invitation forms; hide it after invitation-email creation. Isolated single/bulk browser flows passed with all requests intercepted; no actual emails or accounts created; frontend publication pending.

- [x] Gate single/bulk credentials and creation on selected access; add simple custom-password guidance, live length validation and show/hide control. Twelve access/credential/email tests and isolated desktop/phone form checks passed; no accounts created or emails sent. Frontend publication pending; actual inbox delivery remains unverified.

- [x] Match single/bulk customized-level welcome emails to email-only credentials, omit passwords, and use personal portal entry links; admin-users deployed, seven credential/template/handler tests passed with intercepted emails and sample accounts only. Actual inbox delivery remains unverified with external authentication.

- [x] Match single/bulk invitation actions: left aligned, send-invite first, no-invite second, separate orange copy-link button after successful no-email creation. Isolated browser flow and 12 regression tests passed; no real accounts or emails used; preview only.

- [x] Match single/bulk invitation forms: remove Access type, rename Access level, move custom password into three exclusive credential choices. Eleven tests and isolated desktop/phone form checks passed; no emails sent. Real-account sign-in remains unverified with external Supabase; publication pending.

- [x] Add reusable portal-link copying and existing-account-only email-code sign-in; keep invitation optional and show code in the existing auth email template. Simulated code request/rejection checks and 14 regression tests passed; frontend publication pending.
- [x] Distinguish Remove access (accounts remain) from permanent Delete selected users; add two-person deletion, failure retention, self-protection and immediate feedback; stop server deletion on cleanup failures.
- [ ] Verify real email-code delivery and selected-user deletion (blocked: externally managed Supabase authenticated checks/settings are unavailable; no emails sent or real users deleted during testing).

- [x] Fix bulk Remove access without material selections: one admin-checked transaction clears all selected accounts' role/material/page grants and disables direct links; red removal controls, clarified Apply label and progress/error feedback. Fifteen tests passed and build clean; no real accounts changed. Frontend publication pending.
- [ ] Verify bulk removal with real selected users (blocked: external Supabase authenticated checks unavailable; simulated sign-in did not reach admin).

- [x] Preserve materials when Investor portal is unticked; refresh grants/viewers every five seconds and on focus; keep existing URLs. Twelve tests and simulated signed-in menu checks passed without sending emails; read-only document/share checks deployed. Frontend publication pending.
- [ ] Verify live revocation with real signed-in document/video/HTML viewers (blocked: external Supabase authenticated checks unavailable).

- [x] Align admin notification controls, number and distinguish expanded user sections, rename existing-user management, and remove only the duplicate standalone sharing section; sample-data notification alignment/disabled-state and sharing checks passed, 7 regression tests passed. Real-account checks remain unavailable with external authentication; publication pending.

- [x] Distinguish admin field titles, editable fields, and checked/unchecked/disabled selections without changing access behavior; sample-data desktop/mobile interaction checks and 7 regression tests passed. Real-account checks remain blocked by external authentication; publication pending.

- [x] Reorder per-person direct-link sharing above existing links and improve admin section/tab readability without changing access; sample-data desktop/mobile checks and 7 regression tests passed, build clean. Real-account checks remain unavailable with external authentication; publication pending.

- [x] Clear the stale blocking newsletter-read finding after live policy verification and a fresh scan confirmed admin-only reads and no error-level findings; no user file, folder, or portal permissions changed.
- [x] Diagnose admin preview rejection on the live website: it still serves the old portal-only page allowlist; redeploy admin-aware preview services and request publication of the pending frontend update (3 policy tests passed).
- [x] Confirm the new admin-preview update reaches energyforward.com after deployment: live bundle index-Bm2CutXs.js includes the Admin page button and server-verified is_admin page gate; real-account checks remain blocked by external authentication.
- [x] Include the complete read-only admin page for a server-validated target admin; 3 policy tests and 5 authorization tests passed, and simulated browser checks confirmed all sections, ordinary-user denial, and no writes/emails. Real-account testing remains blocked by external authentication.
- [x] Check publication blockers and request publication of pending View as user changes for all admins (scheduled for energyforward.com; fresh scan has no critical findings, and newsletter SELECT is confirmed admin-only).
- [x] Confirm energyforward.com serves the published View as user code (live website assets checked after publishing).
- [ ] Exercise View as user with a real admin account (blocked: authenticated checks unavailable for external Supabase).
- [x] Add View as user for every admin with an isolated, read-only preview and Exit preview.
- [x] Enforce target-user material grants on the server and suppress preview activity/emails.
- [x] Run preview authorization tests (5 passed), signed-out denial and Exit preview browser checks (no activity writes; build clean).
- [ ] Verify real signed-in target portal, documents, videos, and 3D preview (blocked: authenticated checks unavailable for external Supabase).

- [x] Restrict newsletter email visibility to admins and verify access rules (SQL checks passed; rescan removed the email-read exposure).
- [x] Request publishing of the admin share-link changes (scheduled for energyforward.com; completion not yet verified).

- [x] Make password and personal share links directly visible to all admins; show loading errors rather than an empty list (both admin role checks and existing link visibility verified; build clean).
- [ ] Verify shared-link controls while signed in as the second admin (blocked: authenticated end-to-end checks unavailable for external Supabase).

- [ ] Use energyforward.com for all legacy outgoing portal, invitation, and reset links; domain connection is confirmed repaired on 2026-11-05, but older email flows still require separate review. The new copied portal link uses energyforward.com.

- [x] Reduce protected video startup round trips without changing quality or text or sending emails; mocked range/access tests passed, deployed preflight caching and signed-out rejection verified. Real signed-in playback remains blocked by external authentication (see below).

- [x] Collapse users by default with individual/all controls and persistent status lights; show recent recorded activity in blue without sending emails (status checks passed; build clean).

- [x] Add Today and individual-user audit filters, accurate invite events, user status lights, and visible Access manager scrolling.
- [x] Verify date/status helpers and signed-out protection without sending any emails.
- [ ] Verify the authenticated admin layout with real users (blocked: external sign-in cannot be injected into the preview).

- [x] Refine the active video title and description presentation.
- [x] Add automatic same-name text/Word descriptions with admin manual fallback editing.
- [x] Improve protected video startup and seeking performance.
- [x] Disable autoplay; when a video ends, select the next authorized video without playing it.
- [ ] Verify authenticated admin editing and playback (blocked: this external sign-in cannot be injected into the preview).
- [x] Verify signed-out protection, clean rendering, compilation, and manual-only playback configuration.
- [x] Make invitation selections the exact investor/video portal access granted to the user.
- [x] Route video-only users to the dedicated video page after sign-in and password setup.
- [x] Keep the investor portal primary when both access types are selected, with a visible video link.
- [x] Verify the investor/video routing and access boundaries.

- [x] Invite with admin-chosen password (no forced change)
- [x] Password-protected single-item share links (no sign-in)
- [x] Per-user activity email alerts to admin-chosen address (sign-in once, each material open)
- [x] Share links: optional expiration date

- [ ] Unify share links into Access manager: list personal-link recipients, three-way access type (portal / password link / personal link), convert in place, no emails on access changes, link options in the add-user section (plan approved 2026-10-31).
- [ ] Guarantee no existing access breaks: additive-only DB change (nullable share_links.user_id), no permission/policy changes, existing links keep working.
- [x] Unify share links into Access manager: personal-link recipients listed as "Link access", per-user direct-link block with convert (personal↔password, same URL), invite-to-portal for link recipients, "Share a direct link" tab in Add users, no emails on create/convert (build OK, 7 tests passed).
- [x] Keep existing access intact: additive-only DB change (nullable share_links.user_id), no policy/permission changes.
- [ ] Publish so the unified Access manager reaches energyforward.com.
- [ ] Verify link recipients and convert flow while signed in as admin (blocked: authenticated checks unavailable for external Supabase).
- [x] Remove user now also deletes their direct links (by account or recipient email); deleting a link alone stays link-only; confirm text updated.
- [x] Merged direct-link option into Add users → Invite one person (Portal access / Direct link radio, item picker, personal/password choice); removed the separate link tab.
- [x] Added "Has direct links" filter to the Access manager status filter.
- [x] Fixed invisible "Suspend access" button (outline variant fought the orange rule; now ghost + orange, verified computed style).
- [x] Suspending a user now turns off their direct share links (by account or recipient email); restore does not re-enable them.
- [x] 3C Documents tree: folders collapsed by default, bold folder rows with tinted background and "folder" tag, larger bordered expand arrows, indent guides.
- [x] Show the Investor story before shared-folder requests finish; preload small Excel files and automatically download Excel on the first click with immediate progress, including direct shared links and admin user preview, while PDFs stay in the viewer. Twelve tests passed; desktop/touch browser checks downloaded valid Excel files and rendered the story in 0.34 seconds with materials unresolved. Real-account verification remains unavailable; preview only.
