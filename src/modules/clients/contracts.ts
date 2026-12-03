import { z } from "zod";
import { clientSchema, type Invoice } from "../invoices/domain";

const identity = { id: z.uuid(), revision: z.number().int().positive().max(2_147_483_647) };

export const clientChange = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("create"), details: clientSchema }),
  z.strictObject({ action: z.literal("update"), ...identity, details: clientSchema }),
  z.strictObject({ action: z.literal("set_archived"), ...identity, archived: z.boolean() }),
]);

export type ClientChange = z.infer<typeof clientChange>;
export type ClientDetails = Invoice["client"];
export type ClientRecord = ClientDetails & { id: string; revision: number; archived: boolean };
