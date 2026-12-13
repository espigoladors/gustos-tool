"use server";

import { randomBytes } from "node:crypto";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { findAuthUserByEmail } from "@/lib/supabase/auth-users";
import { sendBrandedEmail } from "@/lib/emails/send";
import { renderInvitationEmail } from "@/lib/emails/templates/invitation";
import { renderWelcomeEmail } from "@/lib/emails/templates/welcome";
import { normalizeLocale } from "@/lib/emails/messages";
import { getAppBaseUrl } from "@/lib/emails/url";
import { isPasswordStrong } from "@/lib/validation/password";
import type { ActionResult } from "@/types";

const INVITE_TTL_HOURS = 72;
const INVITE_MAX_USES = 3;

function generateToken(): string {
  return randomBytes(32).toString("hex");
}

export interface CreateInvitationInput {
  email: string;
  fullName: string;
  role: "school" | "superadmin";
  schoolId?: string | null;
  locale?: string;
  invitedBy?: string | null;
}

export async function createInvitation(
  input: CreateInvitationInput
): Promise<ActionResult> {
  const locale = normalizeLocale(input.locale);
  const admin = createAdminClient();

  // Verificar que no exista ya un usuario con ese email
  // (profiles no guarda el email: se comprueba contra auth.users)
  const already = await findAuthUserByEmail(admin, input.email);
  if (already) {
    return { success: false, error: "Ya existe un usuario con este email." };
  }

  const token = generateToken();
  const expiresAt = new Date(
    Date.now() + INVITE_TTL_HOURS * 60 * 60 * 1000
  ).toISOString();

  const { error: insertError } = await admin.from("invitation_tokens").insert({
    token,
    email: input.email.toLowerCase().trim(),
    full_name: input.fullName.trim(),
    role: input.role,
    school_id: input.schoolId ?? null,
    locale,
    uses_remaining: INVITE_MAX_USES,
    expires_at: expiresAt,
    invited_by: input.invitedBy ?? null,
  });

  if (insertError) {
    console.error("[createInvitation] insert error", insertError);
    return { success: false, error: "No se pudo crear la invitación." };
  }

  // Obtener nombre de escuela para el email
  let schoolName: string | null = null;
  if (input.schoolId) {
    const { data: school } = await admin
      .from("schools")
      .select("name")
      .eq("id", input.schoolId)
      .single();
    schoolName = school?.name ?? null;
  }

  const inviteUrl = `${await getAppBaseUrl()}/${locale}/accept-invite/${token}`;
  const { subject, html } = await renderInvitationEmail({
    fullName: input.fullName,
    inviteUrl,
    role: input.role,
    schoolName,
    locale,
  });

  const sendResult = await sendBrandedEmail({
    to: input.email,
    subject,
    html,
  });

  if (!sendResult.success) {
    // Intentar borrar el token si no pudimos enviar
    await admin.from("invitation_tokens").delete().eq("token", token);
    return { success: false, error: sendResult.error };
  }

  return { success: true, data: undefined };
}

// --------- Resend ---------

export async function resendInvitation(
  invitationId: string
): Promise<ActionResult> {
  const admin = createAdminClient();

  const { data: tok } = await admin
    .from("invitation_tokens")
    .select("*")
    .eq("id", invitationId)
    .single();

  if (!tok) return { success: false, error: "Invitación no encontrada" };
  if (tok.accepted_at)
    return { success: false, error: "La invitación ya fue aceptada" };

  const newToken = generateToken();
  const newExpiresAt = new Date(
    Date.now() + INVITE_TTL_HOURS * 60 * 60 * 1000
  ).toISOString();

  const { error: updateErr } = await admin
    .from("invitation_tokens")
    .update({
      token: newToken,
      expires_at: newExpiresAt,
      uses_remaining: INVITE_MAX_USES,
    })
    .eq("id", invitationId);

  if (updateErr) {
    console.error("[resendInvitation] update", updateErr);
    return { success: false, error: "No se pudo regenerar el token." };
  }

  let schoolName: string | null = null;
  if (tok.school_id) {
    const { data: school } = await admin
      .from("schools")
      .select("name")
      .eq("id", tok.school_id)
      .single();
    schoolName = school?.name ?? null;
  }

  const locale = normalizeLocale(tok.locale);
  const inviteUrl = `${await getAppBaseUrl()}/${locale}/accept-invite/${newToken}`;
  const { subject, html } = await renderInvitationEmail({
    fullName: tok.full_name,
    inviteUrl,
    role: tok.role as "school" | "superadmin",
    schoolName,
    locale,
  });

  const sendResult = await sendBrandedEmail({
    to: tok.email,
    subject,
    html,
  });

  if (!sendResult.success) {
    return { success: false, error: sendResult.error };
  }

  return { success: true, data: undefined };
}

// --------- Lookups ---------

export async function getInvitationByToken(token: string) {
  const admin = createAdminClient();
  const { data } = await admin
    .from("invitation_tokens")
    .select("*")
    .eq("token", token)
    .single();

  if (!data) return { valid: false as const, reason: "not_found" as const };
  if (data.accepted_at)
    return { valid: false as const, reason: "used" as const };
  if (new Date(data.expires_at).getTime() < Date.now())
    return { valid: false as const, reason: "expired" as const };
  if (data.uses_remaining <= 0)
    return { valid: false as const, reason: "exhausted" as const };

  return {
    valid: true as const,
    invitation: {
      email: data.email as string,
      full_name: data.full_name as string,
      role: data.role as "school" | "superadmin",
      school_id: data.school_id as string | null,
      locale: data.locale as "es" | "ca" | "eu" | "en",
    },
  };
}

// --------- Accept ---------

const acceptSchema = z.object({
  token: z.string().min(32),
  password: z.string().min(10),
  password_confirm: z.string().min(10),
  accept_privacy: z.literal(true),
  accept_terms: z.literal(true),
  marketing_opt_in: z.boolean().optional().default(false),
});

export type AcceptInvitationInput = z.infer<typeof acceptSchema>;

export async function acceptInvitation(
  input: AcceptInvitationInput
): Promise<
  ActionResult<{ email: string; password: string; redirectTo: string }>
> {
  const parsed = acceptSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Datos inválidos" };
  }
  if (parsed.data.password !== parsed.data.password_confirm) {
    return { success: false, error: "Las contraseñas no coinciden" };
  }
  if (!isPasswordStrong(parsed.data.password)) {
    return { success: false, error: "La contraseña no cumple los requisitos" };
  }

  const admin = createAdminClient();

  // Descontar un uso y leer atómicamente
  const { data: token } = await admin
    .from("invitation_tokens")
    .select("*")
    .eq("token", parsed.data.token)
    .single();

  if (!token) return { success: false, error: "Invitación no encontrada" };
  if (token.accepted_at)
    return { success: false, error: "La invitación ya fue utilizada" };
  if (new Date(token.expires_at).getTime() < Date.now())
    return { success: false, error: "La invitación ha expirado" };
  if (token.uses_remaining <= 0)
    return { success: false, error: "La invitación ya no tiene usos" };

  // Crear usuario en auth.users con email confirmado
  const { data: created, error: createErr } =
    await admin.auth.admin.createUser({
      email: token.email,
      password: parsed.data.password,
      email_confirm: true,
      user_metadata: {
        full_name: token.full_name,
        role: token.role,
        school_id: token.school_id,
      },
    });

  if (createErr || !created.user) {
    console.error("[acceptInvitation] createUser", createErr);
    return {
      success: false,
      error: createErr?.message ?? "No se pudo crear el usuario.",
    };
  }

  // Crear/actualizar perfil (no hay trigger automático en este proyecto)
  const nowIso = new Date().toISOString();
  const { error: profileErr } = await admin.from("profiles").upsert({
    id: created.user.id,
    role: token.role,
    school_id: token.school_id,
    full_name: token.full_name,
    language: token.locale,
    accepted_terms: true,
    accepted_terms_at: nowIso,
    accepted_privacy_at: nowIso,
    marketing_opt_in: parsed.data.marketing_opt_in ?? false,
  });

  if (profileErr) {
    console.error("[acceptInvitation] profile upsert", profileErr);
    // Rollback user
    await admin.auth.admin.deleteUser(created.user.id);
    return { success: false, error: "No se pudo crear el perfil." };
  }

  // Marcar invitación como aceptada
  await admin
    .from("invitation_tokens")
    .update({
      accepted_at: nowIso,
      uses_remaining: Math.max(0, token.uses_remaining - 1),
    })
    .eq("token", parsed.data.token);

  // Enviar email de bienvenida solo a usuarios de centro (no superadmin).
  if (token.role !== "superadmin") {
    const locale = token.locale as "es" | "ca" | "eu" | "en";
    const dashboardUrl = `${await getAppBaseUrl()}/${locale}/dashboard`;
    try {
      const { subject, html } = await renderWelcomeEmail({
        fullName: token.full_name,
        dashboardUrl,
        locale,
      });
      await sendBrandedEmail({ to: token.email, subject, html });
    } catch (err) {
      console.error("[acceptInvitation] welcome email", err);
    }
  }

  return {
    success: true,
    data: {
      email: token.email,
      password: parsed.data.password,
      redirectTo: token.role === "superadmin" ? "/admin" : "/dashboard",
    },
  };
}
