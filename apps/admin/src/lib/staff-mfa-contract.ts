import { z } from "zod";

import { ADMIN_ROLES } from "@/lib/roles";

// Settings → Two-step login: staff accounts and their authenticator devices (no secrets, only ids, names and dates).

export const MAX_MFA_DEVICES = 2;

export const staffDeviceSchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
  addedAt: z.string(),
});
export type StaffDevice = z.infer<typeof staffDeviceSchema>;

export const staffMemberSchema = z.object({
  userId: z.string(),
  email: z.string().nullable(),
  role: z.enum(ADMIN_ROLES),
  lastSignInAt: z.string().nullable(),
  devices: z.array(staffDeviceSchema),
});
export type StaffMember = z.infer<typeof staffMemberSchema>;

export const staffMfaResponseSchema = z.object({
  required: z.boolean(),
  staff: z.array(staffMemberSchema),
});
export type StaffMfaResponse = z.infer<typeof staffMfaResponseSchema>;

export const resetMfaResponseSchema = z.object({ removed: z.number().int().min(0) });
