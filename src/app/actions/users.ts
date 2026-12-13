"use server";

import { revalidatePath } from "next/cache";
import { getLocale } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createInvitation } from "@/app/actions/invitations";
import { z } from "zod";
import type { ActionResult } from "@/types";

const inviteUserSchema = z.object({
  email: z.string().email(),
  full_name: z.string().min(1),
  school_id: z.string().uuid(),
});

const updateUserSchema = z.object({
  id: z.string().uuid(),
  full_name: z.string().min(1),
  school_id: z.string().uuid(),
});

export type InviteUserInput = z.infer<typeof inviteUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;

export async function inviteUser(
  input: InviteUserInput
): Promise<ActionResult> {
  const parsed = inviteUserSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const locale = await getLocale();

  const result = await createInvitation({
    email: parsed.data.email,
    fullName: parsed.data.full_name,
    role: "school",
    schoolId: parsed.data.school_id,
    locale,
    invitedBy: auth.user?.id ?? null,
  });

  if (!result.success) return result;

  revalidatePath("/admin/users");
  return { success: true, data: undefined };
}

export async function updateUserProfile(
  input: UpdateUserInput
): Promise<ActionResult> {
  const parsed = updateUserSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.full_name,
      school_id: parsed.data.school_id,
    })
    .eq("id", parsed.data.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/admin/users");
  return { success: true, data: undefined };
}

export async function deleteUser(id: string): Promise<ActionResult> {
  if (!id) return { success: false, error: "ID requerido" };

  const admin = createAdminClient();

  const { error } = await admin.auth.admin.deleteUser(id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/admin/users");
  revalidatePath("/admin/settings");
  return { success: true, data: undefined };
}

// ── Admin (superadmin) actions ───────────────────────────────────────────────

const inviteAdminSchema = z.object({
  email: z.string().email(),
  full_name: z.string().min(1),
});

const updateAdminSchema = z.object({
  id: z.string().uuid(),
  full_name: z.string().min(1),
});

export type InviteAdminInput = z.infer<typeof inviteAdminSchema>;
export type UpdateAdminInput = z.infer<typeof updateAdminSchema>;

export async function inviteAdmin(
  input: InviteAdminInput
): Promise<ActionResult> {
  const parsed = inviteAdminSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const locale = await getLocale();

  const result = await createInvitation({
    email: parsed.data.email,
    fullName: parsed.data.full_name,
    role: "superadmin",
    schoolId: null,
    locale,
    invitedBy: auth.user?.id ?? null,
  });

  if (!result.success) return result;

  revalidatePath("/admin/settings");
  return { success: true, data: undefined };
}

export async function updateAdminProfile(
  input: UpdateAdminInput
): Promise<ActionResult> {
  const parsed = updateAdminSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();

  const { error } = await supabase
    .from("profiles")
    .update({ full_name: parsed.data.full_name })
    .eq("id", parsed.data.id)
    .eq("role", "superadmin");

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/admin/settings");
  return { success: true, data: undefined };
}

export async function deleteAdmin(id: string): Promise<ActionResult> {
  if (!id) return { success: false, error: "ID requerido" };

  const admin = createAdminClient();

  const { error } = await admin.auth.admin.deleteUser(id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/admin/settings");
  return { success: true, data: undefined };
}
