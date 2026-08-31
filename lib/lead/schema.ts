import { z } from "zod";

export const LEAD_STATUSES = [
  "new",
  "contacted",
  "in progress",
  "delivered",
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_KINDS = ["manual_review", "free_audit"] as const;

export type LeadKind = (typeof LEAD_KINDS)[number];

const optionalString = (max: number) =>
  z.string().trim().max(max).optional().or(z.literal(""));

export const leadSchema = z.object({
  name: z.string().trim().min(1, "Your name is required").max(120),
  email: z.string().trim().email("Enter a valid email").max(200),
  phone: optionalString(40),
  website: optionalString(2048),
  message: optionalString(2000),
  auditId: optionalString(32),
});

export type LeadInput = z.infer<typeof leadSchema>;

export interface LeadRecord {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  siteUrl: string | null;
  message: string | null;
  auditId: string | null;
  status: LeadStatus;
  notes: string | null;
  kind: LeadKind;
  createdAt: string;
  updatedAt: string;
}
