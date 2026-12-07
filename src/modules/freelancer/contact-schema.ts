import { z } from "zod";
import { clientSchema, companySchema } from "../invoices/domain";

export const companyContactId = "00000000-0000-4000-8000-000000000001";
export const contactSchema = z.discriminatedUnion("kind", [
  z.strictObject({ id: z.literal(companyContactId), kind: z.literal("company"), details: companySchema }),
  z.strictObject({ id: z.uuid().refine((id) => id.toLowerCase() !== companyContactId), kind: z.literal("client"), details: clientSchema }),
]);
export type SavedContact = z.infer<typeof contactSchema>;
