import nodemailer from "nodemailer";

export interface EmailConfig {
  provider: "smtp" | "resend" | "sendgrid";
  contact_to_email: string;
  smtp_host?: string | null;
  smtp_port?: number | null;
  smtp_secure?: boolean | null;
  smtp_from_name?: string | null;
  smtp_from_email?: string | null;
  smtp_password?: string | null;
  service_api_key?: string | null;
  service_from_email?: string | null;
  service_from_name?: string | null;
}

interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
  config: EmailConfig;
}

export async function sendEmail({
  to,
  subject,
  html,
  replyTo,
  config,
}: SendEmailOptions): Promise<void> {
  if (config.provider === "smtp") {
    const transporter = nodemailer.createTransport({
      host: config.smtp_host!,
      port: config.smtp_port ?? 587,
      secure: config.smtp_secure ?? false,
      auth: {
        user: config.smtp_from_email!,
        pass: config.smtp_password!,
      },
    });

    await transporter.sendMail({
      from: `"${config.smtp_from_name ?? "GUSTOS"}" <${config.smtp_from_email}>`,
      to,
      subject,
      html,
      replyTo,
    });
    return;
  }

  if (config.provider === "resend") {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.service_api_key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: `${config.service_from_name ?? "GUSTOS"} <${config.service_from_email}>`,
        to: [to],
        subject,
        html,
        reply_to: replyTo,
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(`Resend error: ${JSON.stringify(err)}`);
    }
    return;
  }

  if (config.provider === "sendgrid") {
    const res = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.service_api_key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: {
          email: config.service_from_email,
          name: config.service_from_name ?? "GUSTOS",
        },
        personalizations: [{ to: [{ email: to }] }],
        subject,
        content: [{ type: "text/html", value: html }],
        ...(replyTo ? { reply_to: { email: replyTo } } : {}),
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(`SendGrid error: ${JSON.stringify(err)}`);
    }
    return;
  }

  throw new Error(`Unknown email provider: ${config.provider}`);
}
