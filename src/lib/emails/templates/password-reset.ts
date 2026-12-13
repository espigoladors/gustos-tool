import { renderEmailLayout, primaryButton, escapeHtml } from "../layout";
import { loadEmailMessages, type Locale } from "../messages";
import { getEmailLogoUrl } from "../url";

export interface PasswordResetEmailParams {
  fullName: string;
  resetUrl: string;
  locale: Locale;
}

export async function renderPasswordResetEmail(
  params: PasswordResetEmailParams
): Promise<{ subject: string; html: string }> {
  const m = await loadEmailMessages(params.locale);
  const t = m.emails.password_reset;

  const body = `
    <p style="margin:0 0 16px;font-size:16px;">${escapeHtml(t.greeting.replace("{name}", params.fullName))}</p>
    <p style="margin:0 0 16px;">${escapeHtml(t.body)}</p>
    ${primaryButton(params.resetUrl, t.cta)}
    <p style="margin:24px 0 0;font-size:13px;color:#828282;">${escapeHtml(t.expiry_notice)}</p>
    <p style="margin:8px 0 0;font-size:13px;color:#828282;">${escapeHtml(t.ignore_notice)}</p>
    <p style="margin:24px 0 0;">${escapeHtml(t.signature)}</p>
  `;

  const html = renderEmailLayout({
    title: t.subject,
    previewText: t.preview,
    bodyHtml: body,
    footerLegal: m.emails.common.footer_legal,
    logoUrl: await getEmailLogoUrl(),
  });

  return { subject: t.subject, html };
}
