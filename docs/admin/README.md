# MeetMyPets Admin Panel — Master Plan & Alignment Doc

> **Audience: every human or AI agent working on `apps/admin`.** Read this
> before touching admin code. Companion docs: [schema-notes.md](schema-notes.md)
> (verified database reality — updated per introspection pass),
> [app-team-handoff.md](app-team-handoff.md) (**what the mobile-app/FastAPI team
> needs to know and do** — shared auth, shared tables, open asks), and the root
> [AGENTS.md](../../AGENTS.md) (Next.js 16 warning + repo layout).

## 1. Purpose

`admin.meetmypets.app` is the **operational command center** for MeetMyPets
moderators and founders. MeetMyPets is a multi-species pet ecosystem (verified
playdates, breeding matches, community, local pet businesses) whose core
differentiator is **trust** — vaccination verification, KYC, human moderation.
The admin panel is where that trust is operated: reviewing verifications,
moderating users/pets/content, managing the business directory, and tracking
platform growth.

It **shares the production Supabase project (`owfrnkafevdfzduuqnic`) with the
mobile app**: same Postgres, same Supabase Auth user pool. The mobile app /
FastAPI backend owns the domain schemas (`identity`, `pets`, `matching`,
`chat`, `social`); the admin panel is a read-mostly consumer with a
deliberately narrow, service-key-granted surface (see schema-notes).

## 2. Architecture

```
┌─────────────────────── this repo (npm workspaces) ──────────────────────┐
│ apps/marketing → meetmypets.app        Node runtime, pages ISR/static   │
│ apps/admin     → admin.meetmypets.app  Next 16 server-rendered, :3001   │
└─────────────────────────────────────────────────────────────────────────┘
                     │ @supabase/ssr (cookies)  │ service-key (server-only)
                     ▼                          ▼
     Supabase Auth (shared user pool)   Postgres domain schemas
     roles in app_metadata.role         identity / pets / matching / chat / social
                     ▲
     Mobile app + future FastAPI backend (api.meetmypets.app) — same project
```

Key decisions (made in the approved Phase 1 plan; do not silently reverse):

- **No FastAPI yet.** The PRD describes FastAPI endpoints, but no such backend
  exists in this repo. The admin app queries Supabase directly from Next.js
  Route Handlers / server code. The typed contract in
  `apps/admin/src/lib/api-contract.ts` is written so the backend can later be
  swapped to FastAPI by re-implementing the same payload shapes — nothing
  outside that file knows response schemas.
- **Two-layer RBAC** (Next 16 auth guidance):
  - `apps/admin/src/proxy.ts` — *optimistic* JWT check (`getClaims()`, ES256
    verified locally), session-cookie refresh, redirect/401 before paint.
    NOT the security boundary (claims can be stale until token refresh).
  - `apps/admin/src/lib/dal.ts` — *authoritative* `verifySession()` /
    `requireRole()` via server-verified `auth.getUser()`. Every gated layout
    and API route calls it.
- **Roles**: `super_admin` | `moderator` | `support` | `observer` (view only: see
  `*_VIEW_ROLES` and `isViewOnly` in `lib/roles.ts`), stored in Supabase
  `app_metadata.role` (never `user_metadata` — user-editable). Note the
  FastAPI side has a *second* role system (`identity.accounts.is_platform_admin
  /_moderator`) that is currently disconnected; merging them is an open
  backend-team decision.
- **Schema isolation rule**: only TWO files may know database table/column
  names — `lib/dal.ts` (role storage) and `lib/analytics.ts` (+ future
  feature adapters following the same pattern). When the schema shifts, those
  files change and nothing else does.
- **Design tokens are deliberately duplicated** between
  `apps/marketing/src/app/globals.css` and `apps/admin/src/app/globals.css`
  (no shared package yet; cross-referenced header comments). Token edits must
  be mirrored by hand.
- **Keep `apps/marketing` crawl-first.** It is no longer a static export (the
  Instagram proxy and the blog revalidation endpoint are Route Handlers), but
  public pages stay prerendered/ISR — no cookies, no per-request rendering of
  indexable pages. Admin features still belong in `apps/admin`.

Stack: Next 16.2 (Turbopack, `proxy.ts` not `middleware.ts`, async
`cookies()`/`params`, `unstable_retry` in error.tsx), React 19, Tailwind v4
(CSS-first), shadcn **base-nova** style on Base UI (`render` prop, not
`asChild`), React Query v5, Recharts 3 via the shadcn chart wrapper, zod 4,
sonner, next-themes. Read `node_modules/next/dist/docs/` before writing
Next-facing code — training-data conventions are stale (see AGENTS.md).

⚠️ **Base UI is not Radix, and the differences throw at runtime.** Most shadcn
snippets online are written against Radix; pasting them here compiles and then
crashes on interaction. Known traps:

- **Composition is `render={<X/>}`, never `asChild`.**
- **`DropdownMenuLabel` must be inside `DropdownMenuGroup`.** It is Base UI's
  `Menu.GroupLabel`, which calls `useMenuGroupRootContext()` at render and
  throws `"MenuGroupContext is missing"` without a group ancestor. Radix's
  equivalent works standalone. This shipped once and crashed every page from the
  header account menu — guarded now by `components/ui/dropdown-menu.test.ts`.
- **Menu content is portalled and not `keepMounted`**, so composition mistakes
  inside a menu do not surface until something opens it. A page that renders
  fine is not evidence its menus work.
- `Select`'s `onValueChange` hands back `string | null`, not `string`.
- **Wide tables scroll sideways from a bar pinned to the bottom of the screen**
  (drawn handle, ◀ ▶ buttons, edge shadows), built into `components/ui/table.tsx`.
  Wrap a table in `overflow-clip rounded-lg border`, never `overflow-x-auto`:
  a second scroll container stops the bar from pinning to the screen.
- **No browser pop-ups.** Never call `window.confirm`, `window.prompt` or
  `window.alert`, and don't add your own `beforeunload`. Use the app modal in
  `components/providers/dialog-provider.tsx`: `useConfirm()`, `usePrompt()`,
  and `useUnsavedChanges(dirty)` for screens holding unsaved work (in-app links
  then open the app's "Leave without saving?" modal). The one exception is
  reload/close-tab: browsers only allow their own box there, and the provider
  adds it for you.
- **Never put `render={<button type="submit">}` on a `DropdownMenuItem`.** Base
  UI logs a `nativeButton` console error, and the obvious fix — adding
  `nativeButton` — makes Base UI force `type="button"`, so the surrounding
  `<form>` silently stops submitting. That is how the header's Sign out would
  have broken (verified 2026-11-24). Call the Server Action from `onClick`
  instead; see `components/layout/sign-out-item.tsx`.

The general rule: if a primitive is named `XGroupY` or `XItem`, assume Base UI
requires the matching parent and check `node_modules/@base-ui/react/**` rather
than trusting a Radix example.

**Role gating — one source, two consumers.** The per-feature allowlists in
`lib/roles.ts` drive *both* the route's `requireRole(...)` and the sidebar's
visibility (`adminNav[].roles` → `navForRole(role)`), so what a role can see and
what it can open cannot drift. Changing access is a one-line edit there.

- **`requireRole` in `lib/dal.ts` is the boundary. Hiding is UX.** A hidden nav
  item still redirects if the URL is typed, and every API route still 403s.
  Never treat a hidden control as protection.
- **Components must never compare role literals** — ask `canAct(role, action)`
  or an allowlist. A component once used `role === "…" || role === "…"` in place
  of `USER_ACTION_ROLES.flag`; it agreed by coincidence and would have drifted
  silently. Enforced by `components/role-literals.test.ts`.
- `enabled: false` and `roles` are different gates: "coming in a later phase"
  (greyed, visible) versus "not yours" (hidden). Don't collapse them.

**Error boundaries:** a segment's `error.tsx` wraps that segment's *children*,
not its own `layout.tsx`. Anything thrown by the sidebar, header or a provider
escapes `(dashboard)/error.tsx` — `app/global-error.tsx` is the floor beneath
it, and is deliberately dependency-free (its own `<html>`, inline styles, no
imports) because whatever broke may be one of the things it would otherwise
import.

## 3. Roadmap (from the product PRD)

### Phase 1 — Foundation, RBAC, Analytics ✅ SHIPPED (branch `Control-Panel`)

Monorepo conversion; admin app scaffold; Supabase auth + two-layer RBAC;
layout shell (collapsible sidebar with the full IA, header with breadcrumbs /
search stub / role badge / theme toggle / profile menu); analytics dashboard
(6 metric cards with WoW trends, species breakdown, 30-day acquisition +
swipe-volume charts, skeletons, error boundaries, 60s auto-refetch).
Verified end-to-end: anonymous → redirect/401, `support` → 403,
`moderator` → data.

### Phase 2 — User & Content Moderation (IN PROGRESS)

- ✅ **User search & management table** — shipped (`8a05409`). Paginated and
  filterable, account detail route, suspend / ban / restore / flag with
  mandatory reasons. "Reset verification" and "force logout" were **dropped**:
  the latter is impossible server-side (`auth.admin.signOut` needs the target's
  own JWT). See `schema-notes.md`.
- ✅ **`/users` sorting, filtering, trust visibility and URL state** — shipped
  2026-08-16. Sorts on both tabs (`aria-sort`, not a decorative caret), account
  filters for email-verified / has-phone / has-pets / joined range, pet filters
  for species and trust band, a trust column that reuses `trustStatusFor` and
  links a pet in trouble to `/trust`, an explicit **View** action per user row,
  and the whole view mirrored into the URL so it survives a reload and a
  back-navigation.
  Two constraints worth carrying forward:
  - **`petCount` and `restriction` are not columns.** Anything sorted or
    filtered on them must be resolved to an id list BEFORE the page query.
    Reordering the fetched page sorts within the page only and lies across a
    page boundary; `listAccounts` has a dedicated path for this.
  - **Filters were chosen from the data, not the column list.**
    `last_activity_at` (null 41/41) and `phone_verified` (false 41/41) are
    deliberately not offered — see handoff §3.6c.
- ✅ **Audit logging** — shipped (`21d4211`). `public.admin_audit_logs` exists
  and `/audit` reads it.
- **Content & report moderation queue** — reads the app team's existing
  **`matching.pet_reports`** (13 live rows). The earlier plan to create
  `public.admin_reports` is withdrawn; see `reports-schema-proposal.md`, kept
  only as a superseded record.
- **Pet profile review**: universal attributes + dynamic `species_attributes`
  payload; approve / flag / delete with mandatory reason. Pet media lives in
  Supabase Storage (`pet-images` / `pet-videos`), **not** R2.
- UX: keyboard-first tables, confirmation dialogs with reason input,
  optimistic dismissals.

### Phase 3 — Verification Review Queues

- ✅ **Certificate queue** — shipped. `/verifications` over
  `pets.pet_certificates`, covering all three types (`vaccination`, `health`,
  `license`), not vaccination alone. Split-pane, zoom/pan document viewer for
  images and PDFs, `A`/`R` shortcuts, queue progression, approve/reject with a
  structured rejection reason and a mandatory audited reason.
- **No OCR exists in this system.** The original roadmap promised an
  "OCR-extract vs original" diff with confidence scores. Verified 2026-08-15:
  there are no extraction columns, no confidence scores and no OCR output table
  anywhere in the database. The fields shown are what the **owner typed at
  upload**, so the screen is a transcription check and says so. If an OCR
  pipeline lands later, this pane is where its output would go.
- **Documents are in Supabase Storage, not R2** (corrected 2026-08-15). The
  private `pet-certificates` bucket has existed since 2026-07-08 and
  `pets.pet_certificates.file_path` is populated; the panel's existing service
  client signs them. The earlier "R2 presigned URLs" line in this roadmap was
  never verified and produced a wrong ask to the app team — it is retracted.
- ⚠️ **Approving awards +500 trust** via the backend's
  `trust_on_certificate_verified` trigger, and the panel cannot reverse it.
  The confirmation says so in words.
- ❌ **KYC / government-ID queue — not buildable yet.**
  `identity.account_verifications` is empty, has **no document path column**
  (only a SHA-256 hash and a document type), and **no ID-number field to
  redact** — so there is nothing to display and nothing to mask. Digio appears
  nowhere in the database or this repo. Blocked on the backend team; tracked in
  the handoff.
- **Notifications are backend work.** The panel writes the status and the audit
  row; Celery/notification dispatch lives in a repo that does not exist here.

### Phase 3.5 — Settings & Taxonomy ✅ SHIPPED

- `/settings` manages `pets.species` and `pets.breeds` — add, rename, retire.
  Super-admin only. First panel surface that writes a backend-owned domain
  table, and the first that creates an admin-authored row.
- ⚠️ **No staging step**: the mobile app reads this taxonomy live from
  PostgREST, so an edit changes pet creation immediately.
- **Nothing is deletable** — `pets.pets` references both tables with NOT NULL,
  NO ACTION foreign keys, and breeds reference species the same way, so not
  even a zero-pet species can be dropped. Retirement is `status`.
- **Attribute schemas are not built**, and the tab says why: pet attributes are
  fixed columns and species-specific rules are compiled into the Flutter app
  (`pet_blood_group_catalog.dart`). Making it real is a mobile-app change —
  see `attribute-schema-proposal.md`.
- Deferred: CSV bulk breed import (no upload/parsing precedent in the panel,
  and 34 breeds don't warrant it yet).

### Blog CMS ✅ BUILT (2026-10-08, migration pending apply)

`/blogs` — create, edit (TipTap rich text stored as sanitised JSON), draft,
publish, unpublish, soft-delete, image upload to `blog-images`, SEO fields,
one-hour preview links. Writes revalidate the marketing site's ISR cache and
sitemap; a failed refresh is reported, never hidden. Gated by `BLOG_ROLES`
(super_admin, moderator). Runbook: `docs/deployment.md` → Blog CMS.

### Team Messages ✅ BUILT (2026-11-24, backend on Staging only)

`/team-messages` — history with Scheduled / Sent / Failed / Cancelled / Deleted
tabs (who sent it, audience, reach, read count, a red banner while anything has
failed), and `/team-messages/new` — compose, pick one of 8 audiences (everyone,
animal types, one pet, chosen pets, people without a pet, chosen people,
country/state/city from real profile spellings, or a Leaflet/OpenStreetMap
point + radius), see a live "this will reach N" preview, then send now or
schedule (12-hour AM/PM picker, always sent with a time zone). Edit text or
time, delete for everyone, or cancel a scheduled message — each with a
mandatory 10+ character reason (stricter than the backend, which makes it
optional; sending keeps it optional). Gated by `TEAM_MESSAGE_ROLES`
(super_admin, moderator). Calls the backend's `chat.team_admin_*` RPCs, which
write their own audit rows — see schema-notes → Team messages.

- **Not on Production yet**: the panel says so instead of erroring.
- **Every failure is a sentence**, never a status code
  (`lib/team-messages-client.ts`), and only network/5xx failures retry.
- **Unverified as a signed-in user** in this repo: send/edit/delete need a
  human pass on Staging; the role checks are in `e2e/auth-rbac.spec.ts` and run
  wherever `E2E_*` credentials are set.

### Phase 4 — Business Directory & Monetization

- ✅ **Business Directory** — built 2026-12-15. `/businesses` and
  `/businesses/[id]` over the backend's `business` schema (Spots registrations,
  **Staging only** — Production shows "not set up on this database yet").
  Adapter `lib/businesses.ts`, gated by `BUSINESS_ROLES` (super_admin,
  moderator). Sidebar now has headings: Users & Pets / Business / Website &
  Outreach. Content Reports and Copywriting are still placeholders.
  List has count boxes (`/businesses/counts`). Detail adds Suspend / Lift
  suspension (same `set_status` RPC as Verification), a link into the review
  queue, owner account link, locked legal owner name, missing-documents
  warning and `review_log` history, all reused from the Verification pane.
- ✅ **PetSpots VIP places** — built 2026-12-17. Public
  `/api/public/business-count` returns `{ claimed, cap }` (submitted, not closed
  businesses; drafts never count) for the "first 1,000 businesses get VIP
  access" line. PetSpots reads it server-side via `BUSINESS_COUNT_ENDPOINT`.
- ✅ **PetSpots per environment** — built 2026-12-18. "Open page" and the CSV
  "Page" column use `NEXT_PUBLIC_PETSPOTS_URL` (Staging: stg-spots, Production:
  spots); unset hides the link so Staging never opens live pages. PetSpots
  itself uses `NEXT_PUBLIC_SITE_URL`; only the live address is listed in search.
- ✅ **Not finished registrations** — built 2026-12-17. PetSpots saves a draft
  as soon as the account step is done (email, phone, encrypted owner name), so
  `/businesses?status=draft` lists who started, how to reach them and the step
  they stopped at. Until the owner picks an address the draft has a
  placeholder slug (`draft-` + 12 hex), hidden by `publicSlug()`.
- ✅ **Business Verification** — built 2026-12-15. `/business-verifications`:
  counts (waiting, waiting 3+ days, changes needed, verified, suspended), queue
  oldest-first by `submitted_at`, review pane with required documents (backend
  §4 rules), document open (`business-document` Edge Function, reason-gated),
  owner-name unlock (`admin-decrypt`), accept/reject documents
  (`review_document`) and verify / ask for changes / suspend / lift
  (`set_status`). Adapter `lib/business-review.ts`; `p_actor_id` always comes
  from the verified session. The RPCs audit and push; the panel writes no audit
  rows itself. Verify stays disabled until every required document is accepted
  and none is pending.
  Added later: change requests (`review_change_request`, before → after,
  new owner name via the same audited unlock), business profile in the pane,
  tick-list quick reasons in every reason dialog, duplicate GST/phone/email warning, owner-account warning
  (deleted / restricted / not active), "Resubmitted" badge with the last
  reason, and category / state / needs-licence filters.
  ⚠️ Known limit (deferred): the "Needs a licence" and "Change requests"
  filters pass an id list in the URL (`idFilter` in `lib/business-review.ts`)
  and fail at roughly 200–400 matches. Fix before that: filter with embedded
  inner joins (`business_categories!inner`, `change_requests!inner`).
- ✅ **Moderator phone unlock** — built 2026-12-16. Moderators get "Show
  phone number" on a user page (`PHONE_UNLOCK_ROLES`); DOB and location stay
  super admin only. The backend allows it on Staging only so far; elsewhere a
  moderator gets its 403 as "You don't have access to this". Reason is a dropdown (report / verifying /
  user asked / Other); links from Content Reports, AI Reports and Trust add
  `?ref=kind:id`, which is appended to the audited reason
  (`lib/phone-unlock.ts`). The number lives only in component state.
- ✅ **Dashboard → Business tab** — built 2026-12-15. `/?view=business`, tabs
  "Pet app | Business". One read-only endpoint
  `/api/v1/admin/analytics/businesses` (`lib/business-dashboard.ts`):
  clickable counts, needs-attention queue head, registration funnel, average
  review time (last 90 days), registered/verified per week (last 12 weeks, no
  range filter), by category, and the Pet app's India map (state → district
  drill-down, `buildLocationBreakdown` fed by business pin / typed state).
  No audit-log feed on the dashboard (product decision).
  Production returns `available: false` and the tab shows a calm notice.
  Staff actions must go through the backend's `business.*` RPCs, which write
  their own audit rows — never update the tables directly.

- **Directory CRUD**: vets/groomers/trainers/stores/photographers; license
  document review; status toggles (Active / Pending / Suspended / Featured).
- **Sponsored placements**: `featured_until` timestamps + `featured_rank`
  weights; Razorpay webhook reconciliation; per-business analytics (views,
  CTR, leads). PostGIS city/region filtering.
- ⚠️ **No `business_listings` / `sponsored_placements` tables exist yet.**

## 4. Where things are

| Thing | Location |
|---|---|
| Admin app | `apps/admin/` (dev: `npm run dev:admin` → :3001) |
| All user-facing copy + nav model | `apps/admin/src/config/admin.ts` (house rule: never hardcode copy in components; new phases flip `enabled` on their nav entry) |
| API contract (zod + types) | `apps/admin/src/lib/api-contract.ts` |
| RBAC boundary | `apps/admin/src/lib/dal.ts` (+ `src/proxy.ts` optimistic layer) |
| Schema-aware queries | `apps/admin/src/lib/analytics.ts` — the pattern for future feature adapters |
| Supabase client factories | `apps/admin/src/lib/supabase/{client,server,admin}.ts` (`admin.ts` is `server-only`, secret key, narrow grants) |
| Team messages | `apps/admin/src/lib/team-messages*.ts`, `team-schedule.ts`, `components/team-messages/`, `app/api/v1/admin/team-messages/` (backend RPCs: schema-notes → Team messages) |
| Verified DB reality, security findings, test users | `docs/admin/schema-notes.md` |
| Pending SQL | `supabase/migrations/` (timeseries fn — needs rewrite to verified tables before applying) |
| Env | `apps/admin/.env.local` (gitignored; template `.env.example`) |
| Original Phase 1 implementation plan | `~/.claude/plans/objective-build-the-misty-flurry.md` (outside repo; superseded by this doc + schema-notes for ongoing reference) |

## 5. Working rules for agents

1. **Read `docs/admin/schema-notes.md` before any DB-touching work** — it is
   the verified source of truth (schemas, grants, security posture) and gets
   updated by introspection passes, not guesses.
2. **Respect the two-file schema-isolation rule** (§2). New features add
   their own adapter following `analytics.ts`'s shape: discriminated-union
   results, never throw, service-key reads stay within the granted surface.
3. **Aggregates only in analytics payloads — no PII ever.** Moderation
   features that must show PII gate it behind `requireRole` and never cache it.
4. **All admin API routes**: `requireRole(...)` first, 401/403 JSON via the
   `ApiError` shape, `force-dynamic`.
5. **Destructive admin actions** (Phase 2+): mandatory reason, confirmation
   dialog, audit-log write. No exceptions.
6. **Verify before claiming done**: `npm run typecheck && npm run lint` from
   the repo root; `npm run build:admin`; for auth-path changes, re-run the
   three-way RBAC check (anonymous / support / moderator) against a dev
   server.
7. **The marketing app must not regress**: if a change touches shared root
   config, rebuild `apps/marketing` and confirm output is unchanged.
8. **Database access from sessions is read-only by default.** Writes (grants,
   migrations, user changes) happen only with explicit human sign-off, and
   schema changes ship as files in `supabase/migrations/`.

## 6. Current blockers / asks (keep in sync with schema-notes)

- 🚨 **P0 security (STILL OPEN, backend team)**: RLS is disabled with zero
  policies on all 8 `identity` tables, so any signed-in user can read and
  write every other user's PII through PostgREST. The `anon` half was fixed
  2026-08-06 (`20260806000002`); the `authenticated` half needs owner-scoped
  policies only the mobile team can write. Re-confirmed unremediated
  2026-08-15. Details + advisor links in schema-notes §Security.
- **KYC queue is blocked on schema**: `identity.account_verifications` needs
  rows, a document pointer, and (if IDs are to be masked) a field holding the
  number. None exist today.
- **Status vocabulary conflict**: `pets.pet_certificates` uses `approved`
  (per its trigger, no CHECK constraint); the agreed vocabulary for
  `identity.account_verifications` is `pending`/`verified`/`rejected`. Pick one
  word and constrain both.
- **Badge rule undefined**: nothing updates `pets.pet_verification_levels`, so
  an approval moves trust but not the pet's badge.
- **`pets.pet_certificates` is readable by every signed-in user**
  (`USING (true)`) — backend-owned, see schema-notes §Security.
- `matching.pet_reports` has no home for **account-level or chat-message**
  reports — pets and posts only.
- **Two dead columns on `identity.accounts`** — `last_activity_at` (null for
  all 41) and `phone_verified` (false for all 41). Neither blocks anything;
  we've asked the app team to say whether they'll be populated or dropped, so
  a filter can be built on them or the column removed (handoff §3.6c).
- **`/users` was never verified in an authenticated browser.** The sorting,
  the page-boundary behaviour of the computed `pet_count` sort, and the URL
  round-trip are covered by unit tests, live PostgREST probes and an e2e spec,
  but no one has clicked through them as super_admin.
- Hosting: the marketing deploy's Root Directory must be repointed to
  `apps/marketing` (it still says the repo root, so production has been failing
  since the monorepo conversion), and the `apps/admin` project on
  `admin.meetmypets.app` does not exist yet. Settings and env vars for both are
  in [`docs/deployment.md`](../deployment.md).

Resolved: ~~`pet_likes` grant~~ (`20260806000001`), ~~audit-log table~~
(`20260806000003`), ~~reports table~~ (adopted `matching.pet_reports`,
2026-08-15), ~~timeseries migration~~ (`20260805000000`), ~~role-system
decision~~ (agreed on `app_metadata.role`; app team drops their booleans).
