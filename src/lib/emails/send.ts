import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail, type EmailConfig } from "@/lib/email";

async function loadEmailConfig(): Promise<EmailConfig | null> {
  const admin = createAdminClient();
  const { data } = await admin.from("email_config").select("*").single();
  return (data as EmailConfig | null) ?? null;
}

export async function sendBrandedEmail(opts: {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
}): Promise<{ success: true } | { success: false; error: string }> {
  const config = await loadEmailConfig();
  if (!config) {
    return {
      success: false,
      error:
        "Email no configurado. Un superadmin debe configurar el proveedor en Ajustes → Emails.",
    };
  }

  try {
    await sendEmail({
      to: opts.to,
      subject: opts.subject,
      html: opts.html,
      replyTo: opts.replyTo,
      config,
    });
    return { success: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error enviando email";
    console.error("[sendBrandedEmail]", msg);
    return { success: false, error: msg };
  }
}
