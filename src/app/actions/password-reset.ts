"use server";

import { randomBytes } from "node:crypto";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { findAuthUserByEmail } from "@/lib/supabase/auth-users";
import { sendBrandedEmail } from "@/lib/emails/send";
import { renderPasswordResetEmail } from "@/lib/emails/templates/password-reset";
import { normalizeLocale } from "@/lib/emails/messages";
import { getAppBaseUrl } from "@/lib/emails/url";
import { isPasswordStrong } from "@/lib/validation/password";
import type { ActionResult } from "@/types";

const RESET_TTL_HOURS = 72;
const RESET_MAX_USES = 3;

function generateToken(): string {
  return randomBytes(32).toString("hex");
}

const requestSchema = z.object({
  email: z.string().email(),
  locale: z.string().optional(),
});

export async function requestPasswordReset(
  input: z.infer<typeof requestSchema>
): Promise<ActionResult> {
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) {
    // No revelar el motivo — mensaje genérico de éxito
    return { success: true, data: undefined };
  }

  const admin = createAdminClient();
  const locale = normalizeLocale(parsed.data.locale);

  // Buscar usuario por email
  const user = await findAuthUserByEmail(admin, parsed.data.email);

  // Respuesta genérica siempre (no revelar si existe)
  if (!user) {
    return { success: true, data: undefined };
  }

  // Obtener nombre
  const { data: profile } = await admin
    .from("profiles")
    .select("full_name, language")
    .eq("id", user.id)
    .single();

  const fullName = profile?.full_name ?? user.email ?? "usuario";
  const userLocale = normalizeLocale(profile?.language ?? locale);

  const token = generateToken();
  const expiresAt = new Date(
    Date.now() + RESET_TTL_HOURS * 60 * 60 * 1000
  ).toISOString();

  const { error: insertError } = await admin
    .from("password_reset_tokens")
    .insert({
      token,
      user_id: user.id,
      uses_remaining: RESET_MAX_USES,
      expires_at: expiresAt,
    });

  if (insertError) {
    console.error("[requestPasswordReset] insert", insertError);
    // Siempre éxito genérico
    return { success: true, data: undefined };
  }

  const resetUrl = `${await getAppBaseUrl()}/${userLocale}/reset-password/${token}`;
  const { subject, html } = await renderPasswordResetEmail({
    fullName,
    resetUrl,
    locale: userLocale,
  });

  await sendBrandedEmail({ to: parsed.data.email, subject, html });

  return { success: true, data: undefined };
}

export async function getResetTokenInfo(token: string) {
  const admin = createAdminClient();
  const { data } = await admin
    .from("password_reset_tokens")
    .select("*")
    .eq("token", token)
    .single();

  if (!data) return { valid: false as const, reason: "not_found" as const };
  if (data.used_at)
    return { valid: false as const, reason: "used" as const };
  if (new Date(data.expires_at).getTime() < Date.now())
    return { valid: false as const, reason: "expired" as const };
  if (data.uses_remaining <= 0)
    return { valid: false as const, reason: "exhausted" as const };

  const { data: profile } = await admin
    .from("profiles")
    .select("full_name")
    .eq("id", data.user_id)
    .single();

  const { data: userData } = await admin.auth.admin.getUserById(data.user_id);
  const user = userData?.user;

  return {
    valid: true as const,
    info: {
      full_name: profile?.full_name ?? "",
      email: user?.email ?? "",
    },
  };
}

const resetSchema = z.object({
  token: z.string().min(32),
  password: z.string().min(10),
  password_confirm: z.string().min(10),
});

export async function resetPassword(
  input: z.infer<typeof resetSchema>
): Promise<ActionResult<{ email: string; password: string }>> {
  const parsed = resetSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "Datos inválidos" };
  if (parsed.data.password !== parsed.data.password_confirm) {
    return { success: false, error: "Las contraseñas no coinciden" };
  }
  if (!isPasswordStrong(parsed.data.password)) {
    return { success: false, error: "La contraseña no cumple los requisitos" };
  }

  const admin = createAdminClient();
  const { data: tok } = await admin
    .from("password_reset_tokens")
    .select("*")
    .eq("token", parsed.data.token)
    .single();

  if (!tok) return { success: false, error: "Token no válido" };
  if (tok.used_at) return { success: false, error: "Token ya utilizado" };
  if (new Date(tok.expires_at).getTime() < Date.now())
    return { success: false, error: "Token expirado" };
  if (tok.uses_remaining <= 0)
    return { success: false, error: "Token sin usos disponibles" };

  const { error: updateErr } = await admin.auth.admin.updateUserById(
    tok.user_id,
    { password: parsed.data.password }
  );

  if (updateErr) {
    console.error("[resetPassword] updateUserById", updateErr);
    return {
      success: false,
      error: "No se pudo actualizar la contraseña.",
    };
  }

  await admin
    .from("password_reset_tokens")
    .update({
      used_at: new Date().toISOString(),
      uses_remaining: Math.max(0, tok.uses_remaining - 1),
    })
    .eq("token", parsed.data.token);

  const { data: users } = await admin.auth.admin.listUsers();
  const user = users?.users.find((u) => u.id === tok.user_id);

  return {
    success: true,
    data: { email: user?.email ?? "", password: parsed.data.password },
  };
}
