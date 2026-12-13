"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { sendEmail } from "@/lib/email";

const schema = z.object({
  to: z.string().email(),
});

export async function sendTestEmail(
  data: { to: string }
): Promise<{ success?: true; error?: string }> {
  const parsed = schema.safeParse(data);
  if (!parsed.success) return { error: "invalid_email" };

  const supabase = await createClient();
  const { data: config } = await supabase
    .from("email_config")
    .select("*")
    .single();

  if (!config) return { error: "not_configured" };

  if (
    config.provider === "smtp" &&
    (!config.smtp_host || !config.smtp_from_email || !config.smtp_password)
  ) {
    return { error: "missing_smtp_credentials" };
  }
  if (
    (config.provider === "resend" || config.provider === "sendgrid") &&
    (!config.service_api_key || !config.service_from_email)
  ) {
    return { error: "missing_service_credentials" };
  }

  const html = `
    <div style="font-family: Inter, sans-serif; max-width: 480px; margin: 0 auto; color: #1C2F3C;">
      <div style="background: #1C2F3C; padding: 24px 32px; border-radius: 12px 12px 0 0;">
        <h1 style="color: #8CD1B2; font-size: 20px; font-weight: 700; margin: 0;">GUSTOS</h1>
      </div>
      <div style="background: #F8F9FA; padding: 32px; border-radius: 0 0 12px 12px; border: 1px solid #E0E0E0; border-top: none;">
        <h2 style="font-size: 16px; font-weight: 600; margin: 0 0 12px;">Email de prueba</h2>
        <p style="font-size: 14px; color: #4F4F4F; line-height: 1.6; margin: 0 0 16px;">
          Si recibes este mensaje, la configuración de email de GUSTOS funciona correctamente.
        </p>
        <table style="font-size: 12px; color: #828282; border-collapse: collapse;">
          <tr>
            <td style="padding: 4px 12px 4px 0;">Proveedor</td>
            <td style="padding: 4px 0; font-weight: 500; color: #1C2F3C;">${config.provider.toUpperCase()}</td>
          </tr>
          <tr>
            <td style="padding: 4px 12px 4px 0;">Destinatario</td>
            <td style="padding: 4px 0; font-weight: 500; color: #1C2F3C;">${parsed.data.to}</td>
          </tr>
        </table>
      </div>
    </div>
  `;

  try {
    await sendEmail({
      to: parsed.data.to,
      subject: "[GUSTOS] Email de prueba — configuración correcta",
      html,
      config,
    });
    return { success: true };
  } catch (err) {
    console.error("[test-email] Error:", err);
    return { error: String(err instanceof Error ? err.message : err) };
  }
}
