"use server";

import { z } from "zod";
import { sendEmail } from "@/lib/email";
import { createServiceClient } from "@/lib/supabase/service";

const contactSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  message: z.string().min(10),
});

export async function sendContactEmail(data: {
  name: string;
  email: string;
  message: string;
}): Promise<{ success?: true; error?: string }> {
  const parsed = contactSchema.safeParse(data);
  if (!parsed.success) {
    return { error: "invalid_data" };
  }

  const supabase = createServiceClient();
  const { data: config } = await supabase
    .from("email_config")
    .select("*")
    .single();

  if (!config) {
    return { error: "not_configured" };
  }

  // Validación básica: sin credenciales no se puede enviar
  if (
    config.provider === "smtp" &&
    (!config.smtp_host || !config.smtp_from_email || !config.smtp_password)
  ) {
    return { error: "not_configured" };
  }
  if (
    (config.provider === "resend" || config.provider === "sendgrid") &&
    (!config.service_api_key || !config.service_from_email)
  ) {
    return { error: "not_configured" };
  }

  const html = `
    <div style="font-family: Inter, sans-serif; max-width: 560px; margin: 0 auto; color: #1C2F3C;">
      <h2 style="font-size: 20px; font-weight: 600; margin-bottom: 16px;">
        Nuevo mensaje de contacto — GUSTOS
      </h2>
      <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
        <tr>
          <td style="padding: 8px 0; color: #828282; width: 80px;">Nombre</td>
          <td style="padding: 8px 0; font-weight: 500;">${parsed.data.name}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; color: #828282;">Email</td>
          <td style="padding: 8px 0;">
            <a href="mailto:${parsed.data.email}" style="color: #8CD1B2;">${parsed.data.email}</a>
          </td>
        </tr>
      </table>
      <hr style="border: none; border-top: 1px solid #E0E0E0; margin: 16px 0;" />
      <p style="font-size: 14px; line-height: 1.6; white-space: pre-wrap;">${parsed.data.message.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>
      <hr style="border: none; border-top: 1px solid #E0E0E0; margin: 16px 0;" />
      <p style="font-size: 11px; color: #BDBDBD;">Enviado desde el formulario de contacto de GUSTOS</p>
    </div>
  `;

  try {
    await sendEmail({
      to: config.contact_to_email,
      subject: `[GUSTOS] Mensaje de ${parsed.data.name}`,
      html,
      replyTo: parsed.data.email,
      config,
    });
    return { success: true };
  } catch (err) {
    console.error("[contact] Error enviando email:", err);
    return { error: "send_failed" };
  }
}
