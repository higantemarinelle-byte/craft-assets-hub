// Client-safe validation for project submission (used by placeOrder).
import { z } from "zod";
import { isPendingProjectPath } from "@/lib/project-uploads";

export const MAX_PROJECT_ITEMS = 50;
export const MAX_NOTES_LENGTH = 2000;

const notes = z.string().max(MAX_NOTES_LENGTH).optional();

const attachmentSchema = z.object({
  name: z.string().max(255),
  size: z.number().nonnegative(),
  type: z.string().max(150),
  storage_path: z
    .string()
    .max(300)
    .refine(isPendingProjectPath, { message: "Invalid file path" })
    .optional(),
});

const itemSchema = z.object({
  productId: z.string().uuid(),
  variantId: z.string().uuid(),
  quantity: z.number().int().positive(),
});

export const placeOrderSchema = z.object({
  email: z.string().trim().email().max(255),
  fullName: z.string().trim().min(1).max(200),
  /** Honeypot — real customers never see or fill this. */
  website: z.string().max(500).optional(),
  project: z.object({
    phone: z.string().min(1).max(60),
    contactMethod: z.string().min(1).max(60),
    delivery: z.string().min(1).max(60),
    completionDate: z.string().max(40).optional(),
    notes,
    projectName: z.string().max(200).optional(),
    businessName: z.string().max(200).optional(),
    generalNotes: notes,
    reference: z.string().max(200).optional(),
    itemDetails: z
      .array(
        z.object({
          variantId: z.string().max(64),
          notes,
          artwork: attachmentSchema.optional(),
          reference: attachmentSchema.optional(),
        }),
      )
      .max(MAX_PROJECT_ITEMS)
      .optional(),
  }),
  items: z.array(itemSchema).min(1).max(MAX_PROJECT_ITEMS),
});

export type PlaceOrderInput = z.input<typeof placeOrderSchema>;
