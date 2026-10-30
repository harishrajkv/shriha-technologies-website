import { z } from "zod";

export const registrationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.email().max(254),
  password: z.string().min(12).max(128),
  role: z.enum(["client", "freelancer"]),
  organizationName: z.string().trim().max(160).optional(),
});
