"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/types";

const appConfigSchema = z.object({
  base_url: z
    .string()
    .trim()
    .url("URL inválida")
    .or(z.literal(""))
    .optional()
    .nullable(),
});

export type AppConfigData = z.infer<typeof appConfigSchema>;

export async function getAppConfig(): Promise<AppConfigData | null> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("app_config")
    .select("base_url")
    .eq("id", 1)
    .single();
  return data ?? null;
}

export async function saveAppConfig(
  data: AppConfigData
): Promise<ActionResult> {
  const parsed = appConfigSchema.safeParse(data);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "No autenticado" };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "superadmin") {
    return { success: false, error: "Sólo superadministradores" };
  }

  const admin = createAdminClient();
  const base_url = (parsed.data.base_url ?? "").trim() || null;

  const { error } = await admin
    .from("app_config")
    .update({
      base_url,
      updated_at: new Date().toISOString(),
      updated_by: user.id,
    })
    .eq("id", 1);

  if (error) {
    console.error("[saveAppConfig]", error);
    return { success: false, error: "No se pudo guardar la configuración." };
  }

  revalidatePath("/admin/settings");
  return { success: true, data: undefined };
}
