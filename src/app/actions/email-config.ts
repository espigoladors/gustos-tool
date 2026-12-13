"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

const emailConfigSchema = z.object({
  contact_to_email: z.string().email(),
  provider: z.enum(["smtp", "resend", "sendgrid"]),
  smtp_host: z.string().optional().nullable(),
  smtp_port: z.coerce.number().int().min(1).max(65535).optional().nullable(),
  smtp_secure: z.boolean().optional().nullable(),
  smtp_from_name: z.string().optional().nullable(),
  smtp_from_email: z.string().email().optional().nullable().or(z.literal("")),
  smtp_password: z.string().optional().nullable(),
  service_api_key: z.string().optional().nullable(),
  service_from_email: z.string().email().optional().nullable().or(z.literal("")),
  service_from_name: z.string().optional().nullable(),
});

export type EmailConfigData = z.infer<typeof emailConfigSchema>;

export async function getEmailConfig(): Promise<EmailConfigData | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("email_config").select("*").single();
  return data ?? null;
}

export async function saveEmailConfig(
  data: EmailConfigData
): Promise<{ success?: true; error?: string }> {
  const parsed = emailConfigSchema.safeParse(data);
  if (!parsed.success) {
    return { error: "invalid_data" };
  }

  const supabase = await createClient();

  // Comprueba que hay una fila existente
  const { data: existing } = await supabase
    .from("email_config")
    .select("id")
    .single();

  let error;
  if (existing) {
    ({ error } = await supabase
      .from("email_config")
      .update({ ...parsed.data, updated_at: new Date().toISOString() })
      .eq("id", existing.id));
  } else {
    ({ error } = await supabase.from("email_config").insert(parsed.data));
  }

  if (error) {
    console.error("[email-config] Error guardando:", error);
    return { error: error.message };
  }

  revalidatePath("/admin/settings");
  return { success: true };
}
