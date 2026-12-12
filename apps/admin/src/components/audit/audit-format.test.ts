import { describe, expect, it } from "vitest";

import { actionLabel, actionTone, actorName, actorRoleLabel, isTeamAction } from "@/components/audit/audit-format";

describe("unlocking private data in the audit log", () => {
  it("labels the backend's two unlock actions and gives them their own colour", () => {
    expect(actionLabel("open_certificate_file")).toBe("Certificate document opened");
    expect(actionLabel("decrypt_data")).toBe("Private data unlocked");
    expect(actionTone("open_certificate_file")).toBe("sensitive");
    expect(actionTone("decrypt_data")).toBe("sensitive");
    expect(actionLabel("mfa.reset")).toBe("Two-step login reset");
  });

  it("names backend jobs as the system rather than a blank admin", () => {
    expect(actorName({ actorEmail: "", actorRole: "service" })).toBe("System (automatic)");
    expect(actorName({ actorEmail: "mod@x.dev", actorRole: "moderator" })).toBe("mod@x.dev");
    expect(actorName({ actorEmail: "", actorRole: "moderator" })).toBe("Unknown");
    expect(actorRoleLabel("super_admin")).toBe("Super admin");
    expect(actorRoleLabel("future_role")).toBe("future_role");
  });
});

describe("Team message rows in the audit log", () => {
  it("labels and colours the two actions seen on Staging", () => {
    expect(actionLabel("team_message.send")).toBe("Team message sent");
    expect(actionTone("team_message.send")).toBe("message");
    expect(actionLabel("team_message.schedule")).toBe("Team message scheduled");
    expect(actionTone("team_message.schedule")).toBe("message");
  });

  it("colours newer backend verbs by effect, keeping the existing key's meaning", () => {
    expect(actionTone("team_message.delete")).toBe("restrict");
    expect(actionTone("team_message.cancel")).toBe("caution");
    expect(actionTone("welcome.stop")).toBe("caution");
    expect(actionTone("team_message.edit")).toBe("content");
    expect(actionTone("welcome.set")).toBe("message");
    expect(actionLabel("team_message.cancel")).toBe("Team message cancelled");
    expect(actionLabel("welcome.set")).toBe("Welcome message saved");
  });

  it("leaves everything else alone", () => {
    expect(isTeamAction("blog.delete")).toBe(false);
    expect(actionTone("blog.delete")).toBe("restrict");
    expect(actionTone("something.new")).toBe("neutral");
    expect(actionLabel("something.new")).toBe("something.new");
    expect(actionLabel("team_message.teleport")).toBe("team_message.teleport");
  });
});
