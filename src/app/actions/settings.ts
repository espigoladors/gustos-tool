"use server";

import { createClient } from "@/lib/supabase/server";

export async function updateProfileName(
  fullName: string
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { error } = await supabase
    .from("profiles")
    .update({ full_name: fullName.trim() })
    .eq("id", user.id);

  return error ? { error: error.message } : {};
}

export async function updatePassword(
  newPassword: string
): Promise<{ error?: string }> {
  const supabase = await createClient();

  const { error } = await supabase.auth.updateUser({ password: newPassword });

  return error ? { error: error.message } : {};
}

export async function updateLanguage(
  language: string
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { error } = await supabase
    .from("profiles")
    .update({ language })
    .eq("id", user.id);

  return error ? { error: error.message } : {};
}
