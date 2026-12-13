import { z } from "zod";

export const createSchoolSchema = z.object({
  name: z.string().min(1, "validation.required"),
  postal_code: z.string().length(5, "validation.postal_code_length").regex(/^\d{5}$/, "validation.postal_code_format"),
  autonomous_community: z.string().min(1, "validation.required"),
  province: z.string().min(1, "validation.required"),
  city: z.string().min(1, "validation.required"),
  kitchen_type: z.enum(["in_situ", "transported"]),
  language: z.enum(["es", "ca", "eu", "en"]).default("es"),
  default_student_diners: z.number().int().min(0, "validation.min_zero"),
  default_adult_diners: z.number().int().min(0, "validation.min_zero"),
});

export type CreateSchoolInput = z.infer<typeof createSchoolSchema>;

export const updateSchoolSchema = createSchoolSchema.partial().extend({
  id: z.string().uuid(),
});

export type UpdateSchoolInput = z.infer<typeof updateSchoolSchema>;

export const inviteUserSchema = z.object({
  school_id: z.string().uuid(),
  email: z.string().email("validation.invalid_email"),
  full_name: z.string().min(1, "validation.required"),
});

export type InviteUserInput = z.infer<typeof inviteUserSchema>;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export const createPeriodSchema = z
  .object({
    schoolId: z.string().uuid(),
    periodType: z.enum(["before", "during", "after"]),
    startDate: z.string().regex(ISO_DATE, "validation.required"),
    endDate: z.string().regex(ISO_DATE, "validation.required"),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: "validation.period_end_before_start",
    path: ["endDate"],
  });

export type CreatePeriodInput = z.infer<typeof createPeriodSchema>;

export const updatePeriodSchema = z
  .object({
    id: z.string().uuid(),
    schoolId: z.string().uuid(),
    periodType: z.enum(["before", "during", "after"]),
    startDate: z.string().regex(ISO_DATE, "validation.required"),
    endDate: z.string().regex(ISO_DATE, "validation.required"),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: "validation.period_end_before_start",
    path: ["endDate"],
  });

export type UpdatePeriodInput = z.infer<typeof updatePeriodSchema>;

export const periodTemplateSchema = z
  .object({
    schoolYear: z.string().regex(/^\d{4}-\d{4}$/, "validation.required"),
    periodType: z.enum(["before", "during", "after"]),
    startDate: z.string().regex(ISO_DATE, "validation.required"),
    endDate: z.string().regex(ISO_DATE, "validation.required"),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: "validation.period_end_before_start",
    path: ["endDate"],
  });

export type PeriodTemplateInput = z.infer<typeof periodTemplateSchema>;
