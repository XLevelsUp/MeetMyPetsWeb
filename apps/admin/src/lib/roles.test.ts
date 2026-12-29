import { describe, expect, it } from "vitest";

import { adminNav, navForRole } from "@/config/admin";
import * as roles from "@/lib/roles";
import {
  BLOG_ROLES,
  ADMIN_ROLES,
  TEAM_MESSAGE_ROLES,
  USER_ACTION_ROLES,
  canAct,
  isViewOnly,
  type AdminRole,
  type UserAction,
} from "@/lib/roles";

const ACTIONS = Object.keys(USER_ACTION_ROLES) as UserAction[];

describe("canAct", () => {
  /**
   * The assertion the old hardcoded helper would have failed.
   *
   * `pets-table.tsx` used to decide with `role === "super_admin" || role ===
   * "moderator"` instead of reading USER_ACTION_ROLES. That happened to agree
   * with `flag`/`unflag` — and would have silently disagreed the moment either
   * allowlist changed, since nothing tied the two together.
   */
  it("agrees with USER_ACTION_ROLES for every role and action", () => {
    for (const role of ADMIN_ROLES) {
      for (const action of ACTIONS) {
        expect(canAct(role, action), `${role} × ${action}`).toBe(
          USER_ACTION_ROLES[action].includes(role),
        );
      }
    }
  });

  it("keeps reversal narrower than the action it reverses", () => {
    // A moderator can suspend but not un-ban — deliberate, and worth pinning
    // because it is the kind of asymmetry a well-meaning refactor flattens.
    expect(canAct("moderator", "suspend")).toBe(true);
    expect(canAct("moderator", "restore")).toBe(false);
    expect(canAct("moderator", "ban")).toBe(false);
    expect(canAct("super_admin", "restore")).toBe(true);
  });

  it("gives support no moderation powers at all", () => {
    for (const action of ACTIONS) {
      expect(canAct("support", action), action).toBe(false);
    }
  });
});

describe("observer", () => {
  it("has no moderation action and is the only view-only role", () => {
    for (const action of ACTIONS) expect(canAct("observer", action), action).toBe(false);
    expect(ADMIN_ROLES.filter(isViewOnly)).toEqual(["observer"]);
  });

  it("is in the view lists and in no other list", () => {
    const lists = Object.entries(roles).filter(([name, value]) => name.endsWith("_ROLES") && name !== "ADMIN_ROLES" && Array.isArray(value));
    for (const [name, value] of lists) {
      expect((value as AdminRole[]).includes("observer"), name).toBe(name.endsWith("_VIEW_ROLES"));
    }
    expect(lists.length).toBeGreaterThan(15);
  });
});

describe("navForRole", () => {
  const labels = (role: AdminRole) =>
    navForRole(role)
      .filter((item) => item.enabled)
      .map((item) => item.label);

  it("shows support only the one surface it can actually open", () => {
    // The whole point of this change: support used to be offered six links
    // that redirected straight back to /users.
    expect(labels("support")).toEqual(["Users & Pets"]);
  });

  it("keeps support out of the blog CMS", () => {
    expect(BLOG_ROLES).not.toContain("support");
    expect(labels("support")).not.toContain("Blogs");
  });

  it("keeps support out of Team messages, matching the backend's not_allowed", () => {
    expect(TEAM_MESSAGE_ROLES).toEqual(["super_admin", "moderator"]);
    expect(navForRole("support").map((item) => item.label)).not.toContain("Team Messages");
  });

  it("shows a moderator everything except Settings", () => {
    expect(labels("moderator")).toEqual([
      "Dashboard",
      "Users & Pets",
      "Verifications",
      "Content Reports",
      "AI Reports",
      "Trust Review",
      "Business Directory",
      "Business Verification",
      "Business Content Reports",
      "Business Trust Review",
      "Business Copywriting",
      "Blogs",
      "Fundraisers",
      "Team Messages",
      "Audit Logs",
    ]);
    expect(labels("moderator")).not.toContain("Settings");
  });

  it("shows an observer what a moderator sees, minus Team Messages and Audit Logs", () => {
    expect(labels("observer")).toEqual(labels("moderator").filter((label) => !["Team Messages", "Audit Logs"].includes(label)));
  });

  it("shows a super_admin every enabled entry", () => {
    const allEnabled = adminNav.filter((item) => item.enabled).map((item) => item.label);
    expect(labels("super_admin")).toEqual(allEnabled);
  });

  it("gives every nav item a non-empty allowlist", () => {
    // A missing or empty `roles` would hide the entry from everybody, which
    // looks identical to "the feature was removed".
    for (const item of adminNav) {
      expect(item.roles.length, item.label).toBeGreaterThan(0);
    }
  });

  it("leaves no enabled entry that nobody can see", () => {
    const orphans = adminNav
      .filter((item) => item.enabled)
      .filter((item) => !ADMIN_ROLES.some((role) => (item.roles as readonly AdminRole[]).includes(role)))
      .map((item) => item.label);
    expect(orphans).toEqual([]);
  });

  it("keeps each heading's entries together, so no heading shows twice", () => {
    const groups = adminNav.map((item) => item.group).filter((group) => group !== null);
    const runs = groups.filter((group, i) => group !== groups[i - 1]);
    expect(new Set(runs).size).toBe(runs.length);
  });

  it("does not narrow the shared adminNav array", () => {
    // breadcrumbs.tsx resolves labels from the full list; filtering in place
    // would blank the breadcrumb on pages the viewer legitimately has open.
    const before = adminNav.length;
    navForRole("support");
    expect(adminNav.length).toBe(before);
  });
});
