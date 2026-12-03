import { z } from "zod";
import { parseEmail } from "../auth/validation";

export const membershipChange = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("grant"), email: z.string().trim().refine((email) => parseEmail(email) !== null) }),
  z.strictObject({ action: z.literal("set_access"), memberId: z.uuid(), active: z.boolean() }),
]);

export type MembershipChange = z.infer<typeof membershipChange>;
export type AgencyMember = { id: string; email: string | null; role: "owner" | "billing"; active: boolean };
