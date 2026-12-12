import { actionLabel, actionTone, actorName, targetTypeLabel } from "@/components/audit/audit-format";
import { copy } from "@/config/admin";
import type { AuditEntry } from "@/lib/audit-contract";
import type { CsvColumn } from "@/lib/csv";
import type { ReportSummary } from "@/lib/reports-contract";
import type { BreedSummary, SpeciesSummary } from "@/lib/taxonomy-contract";
import type { TrustQueueEntry } from "@/lib/trust-contract";
import type { CertificateSummary } from "@/lib/verifications-contract";
import type { AccountSummary, PetSummary } from "@/lib/users-contract";

/**
 * What an export contains, kept beside the tables that offer it.
 *
 * Ids are included so a row can be traced back to the panel; the counts are
 * blank unless that metric was the active sort, which is the same honesty the
 * table shows rather than writing a zero nobody computed.
 */
export const PET_CSV_COLUMNS: readonly CsvColumn<PetSummary>[] = [
  { header: "Pet ID", value: (p) => p.id },
  { header: "Name", value: (p) => p.name },
  { header: "Species", value: (p) => p.species },
  { header: "Breed", value: (p) => p.breed },
  { header: "Status", value: (p) => p.status },
  { header: "Trust score", value: (p) => p.trustScore },
  { header: "Followers", value: (p) => p.followers },
  { header: "Likes", value: (p) => p.likes },
  { header: "Matches", value: (p) => p.matches },
  { header: "Restriction", value: (p) => p.restriction?.kind ?? "" },
  { header: "Owner account ID", value: (p) => p.ownerAccountId },
  { header: "Added", value: (p) => p.createdAt },
];

export const ACCOUNT_CSV_COLUMNS: readonly CsvColumn<AccountSummary>[] = [
  { header: "Account ID", value: (a) => a.id },
  { header: "Name", value: (a) => a.displayName },
  { header: "Email", value: (a) => a.email },
  { header: "Phone", value: (a) => a.phone },
  { header: "Status", value: (a) => a.status },
  { header: "Pets", value: (a) => a.petCount },
  { header: "Restriction", value: (a) => a.restriction?.kind ?? "" },
  { header: "Last login", value: (a) => a.lastLoginAt },
  { header: "Joined", value: (a) => a.createdAt },
];

// Encrypted data on: phones are locked, so the export has no Phone column (backend request).
export const LOCKED_ACCOUNT_CSV_COLUMNS: readonly CsvColumn<AccountSummary>[] = ACCOUNT_CSV_COLUMNS.filter(
  (column) => column.header !== "Phone",
);

export const CERTIFICATE_CSV_COLUMNS: readonly CsvColumn<CertificateSummary>[] = [
  { header: "Certificate ID", value: (r) => r.id },
  { header: "Pet ID", value: (r) => r.petId },
  { header: "Pet Name", value: (r) => r.petName ?? "" },
  { header: "Owner Account ID", value: (r) => r.ownerAccountId ?? "" },
  { header: "Owner Email", value: (r) => r.ownerEmail ?? "" },
  { header: "Type", value: (r) => r.certificateType },
  { header: "Status", value: (r) => r.status },
  { header: "Certificate No.", value: (r) => r.claims.certificateNumber ?? "" },
  { header: "Issued By", value: (r) => r.claims.issuedBy ?? "" },
  { header: "Issued At", value: (r) => r.claims.issuedAt ?? "" },
  { header: "Expires At", value: (r) => r.claims.expiresAt ?? "" },
  { header: "Veterinarian", value: (r) => r.claims.veterinarian ?? "" },
  { header: "Clinic", value: (r) => r.claims.clinicName ?? "" },
  { header: "Has Document", value: (r) => (r.hasDocument ? "yes" : "no") },
  { header: "Submitted", value: (r) => r.createdAt ?? "" },
  { header: "Reviewed At", value: (r) => r.reviewedAt ?? "" },
  { header: "Remarks", value: (r) => r.remarks ?? "" },
];

// Encrypted data on: the typed details are locked, so the export leaves those columns out (backend request).
const LOCKED_CERTIFICATE_HEADERS = new Set(["Certificate No.", "Issued By", "Veterinarian", "Clinic"]);
export const LOCKED_CERTIFICATE_CSV_COLUMNS: readonly CsvColumn<CertificateSummary>[] = CERTIFICATE_CSV_COLUMNS.filter(
  (column) => !LOCKED_CERTIFICATE_HEADERS.has(column.header),
);

export const REPORT_CSV_COLUMNS: readonly CsvColumn<ReportSummary>[] = [
  { header: "Report ID", value: (r) => r.id },
  { header: "Reported Pet ID", value: (r) => r.reportedPetId },
  { header: "Reported Pet Name", value: (r) => r.reportedPetName ?? "" },
  { header: "Owner Account ID", value: (r) => r.reportedOwnerAccountId ?? "" },
  { header: "Owner Email", value: (r) => r.reportedOwnerEmail ?? "" },
  { header: "Reporter Pet ID", value: (r) => r.reporterPetId },
  { header: "Reporter Pet Name", value: (r) => r.reporterPetName ?? "" },
  { header: "Reason", value: (r) => r.reason },
  { header: "Scope", value: (r) => r.scope },
  { header: "Status", value: (r) => r.status },
  { header: "Trust Score", value: (r) => r.trust.score ?? "" },
  { header: "Trust Status", value: (r) => r.trust.status ?? "" },
  { header: "Reports Against Pet", value: (r) => r.reportsAgainstPet },
  { header: "Details", value: (r) => r.details ?? "" },
  { header: "Post ID", value: (r) => r.post?.id ?? "" },
  { header: "Post Caption", value: (r) => r.post?.caption ?? "" },
  { header: "Media URL", value: (r) => r.media?.url ?? "" },
  { header: "Submitted", value: (r) => r.createdAt },
];

export const TRUST_CSV_COLUMNS: readonly CsvColumn<TrustQueueEntry>[] = [
  { header: "Pet ID", value: (e) => e.petId },
  { header: "Pet Name", value: (e) => e.petName ?? "" },
  { header: "Owner Account ID", value: (e) => e.ownerAccountId ?? "" },
  { header: "Owner Email", value: (e) => e.ownerEmail ?? "" },
  { header: "Trust Score", value: (e) => e.score },
  { header: "Trust Status", value: (e) => e.status },
  { header: "Review Due", value: (e) => e.reviewDueAt ?? "" },
  { header: "Review Overdue", value: (e) => (e.reviewOverdue ? "yes" : "no") },
  { header: "Ban Started", value: (e) => e.banStartedAt ?? "" },
  { header: "Reports Count", value: (e) => e.reportCount },
  { header: "Warning Acknowledged", value: (e) => (e.warningAcknowledged ? "yes" : "no") },
];

// Full audit trail: raw ids and codes beside the readable labels, and metadata as JSON so nothing is lost.
export const AUDIT_CSV_COLUMNS: readonly CsvColumn<AuditEntry>[] = [
  { header: "When (UTC)", value: (e) => e.createdAt },
  { header: "Actor email", value: (e) => actorName(e) },
  { header: "Actor role", value: (e) => e.actorRole },
  { header: "Actor ID", value: (e) => e.actorId },
  { header: "Action", value: (e) => actionLabel(e.action) },
  { header: "Action code", value: (e) => e.action },
  { header: "Colour group", value: (e) => copy.audit.tones[actionTone(e.action)] },
  { header: "Target type", value: (e) => targetTypeLabel(e.targetType) },
  { header: "Target ID", value: (e) => e.targetId },
  { header: "Reason", value: (e) => e.reason },
  { header: "Details (JSON)", value: (e) => (Object.keys(e.metadata).length ? JSON.stringify(e.metadata) : "") },
];

const taxonomyStatus = (status: string) => (copy.settings.statusLabels as Record<string, string>)[status] ?? status;

// Settings → Species. Counts are what the table shows: breeds under it and ACTIVE pets using it.
export const SPECIES_CSV_COLUMNS: readonly CsvColumn<SpeciesSummary>[] = [
  { header: "Species ID", value: (s) => s.id },
  { header: "Species", value: (s) => s.name },
  { header: "Description", value: (s) => s.description },
  { header: "Status", value: (s) => taxonomyStatus(s.status) },
  { header: "Breeds", value: (s) => s.breedCount },
  { header: "Active pets", value: (s) => s.activePetCount },
  { header: "Added", value: (s) => s.createdAt },
  { header: "Last updated", value: (s) => s.updatedAt },
];

// Settings → Breeds.
export const BREED_CSV_COLUMNS: readonly CsvColumn<BreedSummary>[] = [
  { header: "Breed ID", value: (b) => b.id },
  { header: "Breed", value: (b) => b.name },
  { header: "Species", value: (b) => b.speciesName },
  { header: "Species ID", value: (b) => b.speciesId },
  { header: "Description", value: (b) => b.description },
  { header: "Status", value: (b) => taxonomyStatus(b.status) },
  { header: "Active pets", value: (b) => b.activePetCount },
  { header: "Added", value: (b) => b.createdAt },
];
