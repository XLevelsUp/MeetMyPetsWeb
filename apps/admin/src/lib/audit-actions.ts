/**
 * The canonical list of auditable actions.
 *
 * Deliberately its own module rather than living in `lib/audit.ts`: that file
 * is `server-only`, but the filter dropdown is a client component and needs
 * this list. Keeping one source means the writer and the filter can never
 * drift apart.
 *
 * Dot-namespaced as `<target>.<verb>`. Adding one here requires a matching
 * label in `copy.audit.actionLabels`.
 */
export const AUDIT_ACTIONS = [
  "account.suspend",
  "account.ban",
  "account.restore",
  "pet.flag",
  "pet.unflag",
  "report.review",
  "report.action",
  "report.dismiss",
  "certificate.approve",
  "certificate.reject",
  "species.create",
  "species.update",
  "breed.create",
  "breed.update",
  "trust.restore",
  "trust.ban",
  "business.trust_restore",
  "business.trust_ban",
  "blog.create",
  "blog.update",
  "blog.publish",
  "blog.unpublish",
  "blog.delete",
  "blog_category.create",
  "fundraiser.create",
  "fundraiser.update",
  "fundraiser.publish",
  "fundraiser.end",
  "fundraiser.delete",
  "ai_decision.approve",
  "ai_decision.reject",
  // Written by the backend's chat.team_admin_* functions, not by this panel (seen on Staging 2026-11-24).
  "team_message.send",
  "team_message.schedule",
  // Written by the backend's admin-decrypt and certificate-file functions before anything is unlocked.
  "decrypt_data",
  "open_certificate_file",
  "mfa.reset",
] as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[number];
