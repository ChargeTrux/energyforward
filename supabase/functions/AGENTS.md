# Account and portal link rules

- Single/bulk invitations check normalized emails across all auth pages before creation; access-only updates preserve existing passwords, because repeat imports must not recreate accounts or invalidate sign-in.
- Portal entry expiry uses one shared fourteen-day helper; admin expiry edits preserve the slug, because copied links must keep working with current permissions.
- Use one generic portal URL with account-keyed credentials and expiry; never insert link rows on copy, because repeated copying must not multiply entries.
- Permanent deletion runs transactional record/link-membership cleanup before auth deletion, preserving other recipients; report failures so recreated emails never regain old history.- In `investor-drive`, a Drive failure (anything but 404) answers 503 and is never treated as a denial; only a confirmed "outside the grant" answers 403, because the portal closes open documents on 4xx and a busy Drive must not look like revoked access.
- Email wording and sender follow `brandingForPortals`: Customer portal without Investor portal means customer wording and address; anyone else keeps investor wording, because customers must never read investor text.
- Password-reset emails for both portals send from `EF_NOREPLY_FROM` while replies still go to the portal inbox, because the user wants one no-reply sender for resets.

- Every invitation, welcome and reset email is logged through `recordSentEmail` (`_shared/sent-email-log.ts`) after the provider accepts it; the log strips one-time tokens, never holds passwords, never blocks sending, and is deleted with the account, because admins audit what was sent without gaining credentials.
