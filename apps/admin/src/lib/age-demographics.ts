// Age bands for the dashboard. Counts only — no birth date ever leaves the server.

export const PERSON_AGE_BUCKETS = ["under18", "18to24", "25to34", "35to44", "45to54", "55plus", "unknown"] as const;
export type PersonAgeBucket = (typeof PERSON_AGE_BUCKETS)[number];

export type AgeCount<K extends string> = { key: K; count: number };

// Whole years, birthday-aware: born 25 Nov is still 24 on 24 Nov. Null for missing, unparseable or future dates.
export function ageInYears(dob: string | null | undefined, now: Date = new Date()): number | null {
  if (!dob) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dob);
  if (!match) return null;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age -= 1;
  return age < 0 || age > 120 ? null : age;
}

export function personAgeBucket(age: number | null): PersonAgeBucket {
  if (age === null) return "unknown";
  if (age < 18) return "under18";
  if (age <= 24) return "18to24";
  if (age <= 34) return "25to34";
  if (age <= 44) return "35to44";
  if (age <= 54) return "45to54";
  return "55plus";
}

// Every bucket is returned, in order, even at zero — an age chart with missing bands misreads as a gap in the data.
export function countByBucket<K extends string>(
  buckets: readonly K[],
  dobs: (string | null)[],
  toBucket: (age: number | null) => K,
  now: Date = new Date(),
): AgeCount<K>[] {
  const counts = new Map<K, number>(buckets.map((b) => [b, 0]));
  for (const dob of dobs) {
    const key = toBucket(ageInYears(dob, now));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return buckets.map((key) => ({ key, count: counts.get(key) ?? 0 }));
}

// Encrypted data on: only a 5-year birth group (birth_year_group 1990 = born 1990–1994) and is_18_plus are readable.
export const OLDEST_GROUP_FROM_AGE = 56;

export type AgeGroupCount = { key: string; minAge: number | null; maxAge: number | null; count: number };

export type AgeGroupProfile = {
  account_id: string;
  is_18_plus: boolean | null;
  birth_year_group: number | string | null;
};

// Born g..g+4 means aged (year − g − 5) to (year − g) today; is_18_plus decides who is under 18 exactly.
export function birthGroupKey(profile: AgeGroupProfile | undefined, now: Date = new Date()): Omit<AgeGroupCount, "count"> {
  const unknown = { key: "unknown", minAge: null, maxAge: null };
  if (!profile) return unknown;
  if (profile.is_18_plus === false) return { key: "under18", minAge: null, maxAge: 17 };

  const group = profile.birth_year_group === null || profile.birth_year_group === "" ? NaN : Number(profile.birth_year_group);
  if (!Number.isInteger(group)) return unknown;
  const maxAge = now.getFullYear() - group;
  let minAge = maxAge - 5;
  if (profile.is_18_plus === true) {
    if (maxAge < 18) return unknown;
    minAge = Math.max(minAge, 18);
  } else if (maxAge < 18) {
    return { key: "under18", minAge: null, maxAge: 17 };
  }
  if (minAge < 0 || maxAge > 120) return unknown;
  if (minAge >= OLDEST_GROUP_FROM_AGE) return { key: "oldest", minAge: OLDEST_GROUP_FROM_AGE, maxAge: null };
  return { key: `${minAge}-${maxAge}`, minAge, maxAge };
}

// Under 18 first, then youngest to oldest group, then "not given"; Under 18 and Not given always show, even at zero.
export function countByBirthGroup(
  accounts: { id: string; deleted_at: string | null }[],
  profiles: AgeGroupProfile[],
  now: Date = new Date(),
): AgeGroupCount[] {
  const byAccount = new Map(profiles.map((p) => [p.account_id, p]));
  const counts = new Map<string, AgeGroupCount>([
    ["under18", { key: "under18", minAge: null, maxAge: 17, count: 0 }],
    ["unknown", { key: "unknown", minAge: null, maxAge: null, count: 0 }],
  ]);
  for (const account of accounts) {
    if (account.deleted_at) continue;
    const group = birthGroupKey(byAccount.get(account.id), now);
    const current = counts.get(group.key) ?? { ...group, count: 0 };
    current.count += 1;
    counts.set(group.key, current);
  }
  const rank = (g: AgeGroupCount) => (g.key === "under18" ? -1 : g.key === "unknown" ? 1000 : g.minAge ?? 999);
  return [...counts.values()].sort((a, b) => rank(a) - rank(b));
}

// People = every non-deleted account; one with no profile or no birth date counts as "unknown".
export function personDobs(
  accounts: { id: string; deleted_at: string | null }[],
  profiles: { account_id: string; date_of_birth: string | null }[],
): (string | null)[] {
  const byAccount = new Map(profiles.map((p) => [p.account_id, p.date_of_birth]));
  return accounts.filter((a) => !a.deleted_at).map((a) => byAccount.get(a.id) ?? null);
}
