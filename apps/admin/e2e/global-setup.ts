import { chromium, type FullConfig } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { totp } from "../src/test/totp";

/**
 * Signs in each seeded admin role once and saves its storageState for the
 * specs to reuse. Fails loudly if credentials are absent — the e2e CI job is
 * gated on the secrets being present, so a missing var means misconfiguration,
 * not a reason to silently skip.
 */

const authDir = path.join(path.dirname(fileURLToPath(import.meta.url)), ".auth");

export const STORAGE_STATE = {
  moderator: path.join(authDir, "moderator.json"),
  support: path.join(authDir, "support.json"),
} as const;

async function signIn(
  baseURL: string,
  email: string,
  password: string,
  storagePath: string,
  totpSecret: string | undefined,
) {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ baseURL });
    const page = await context.newPage();
    await page.goto("/login");
    await page.fill("#email", email);
    await page.fill("#password", password);
    const landed = (pathname: string) => pathname === "/" || pathname.startsWith("/login/mfa");
    await Promise.all([
      page.waitForURL((url) => landed(new URL(url).pathname), { timeout: 30_000 }),
      page.click('button[type="submit"]'),
    ]);

    // Two-step login on: type the current code from the account's authenticator setup key (a CI secret).
    const path = new URL(page.url()).pathname;
    if (path.startsWith("/login/mfa/setup")) {
      throw new Error(`${email} has no authenticator set up. Enrol it once and store its setup key as a CI secret.`);
    }
    if (path === "/login/mfa") {
      if (!totpSecret) throw new Error(`Two-step login is on but no TOTP secret is set for ${email}.`);
      await page.fill("#mfa-code", totp(totpSecret));
      await Promise.all([
        page.waitForURL((url) => new URL(url).pathname === "/", { timeout: 30_000 }),
        page.click('button[type="submit"]'),
      ]);
    }
    await context.storageState({ path: storagePath });
  } finally {
    await browser.close();
  }
}

export default async function globalSetup(config: FullConfig) {
  const baseURL = config.projects[0]?.use?.baseURL ?? "http://localhost:3001";
  mkdirSync(authDir, { recursive: true });

  const roles = [
    {
      key: "moderator",
      email: process.env.E2E_MODERATOR_EMAIL,
      password: process.env.E2E_MODERATOR_PASSWORD,
      totpSecret: process.env.E2E_MODERATOR_TOTP_SECRET,
    },
    {
      key: "support",
      email: process.env.E2E_SUPPORT_EMAIL,
      password: process.env.E2E_SUPPORT_PASSWORD,
      totpSecret: process.env.E2E_SUPPORT_TOTP_SECRET,
    },
  ] as const;

  for (const role of roles) {
    if (!role.email || !role.password) {
      throw new Error(
        `Missing E2E credentials for ${role.key}: set E2E_${role.key.toUpperCase()}_EMAIL and _PASSWORD.`,
      );
    }
    await signIn(baseURL, role.email, role.password, STORAGE_STATE[role.key], role.totpSecret);
  }
}
