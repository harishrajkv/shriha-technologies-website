import { z } from "zod";

export const publicQuoteEnquirySchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().max(254).pipe(z.email()),
  organisation: z.string().trim().max(160),
  service: z.enum([
    "",
    "IT consulting",
    "Software development",
    "Cloud solutions",
    "Cybersecurity",
    "Data & analytics",
    "Managed IT projects",
    "Something else",
  ]),
  details: z.string().trim().min(10).max(5000),
});
