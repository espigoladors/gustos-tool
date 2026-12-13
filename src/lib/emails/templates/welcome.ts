import { renderEmailLayout, primaryButton, escapeHtml } from "../layout";
import { loadEmailMessages, type Locale } from "../messages";
import { getEmailLogoUrl } from "../url";

export interface WelcomeEmailParams {
  fullName: string;
  dashboardUrl: string;
  locale: Locale;
}

export async function renderWelcomeEmail(
  params: WelcomeEmailParams
): Promise<{ subject: string; html: string }> {
  const m = await loadEmailMessages(params.locale);
  const t = m.emails.welcome;

  const body = `
    <p style="margin:0 0 16px;font-size:16px;">${escapeHtml(t.greeting.replace("{name}", params.fullName))}</p>
    <p style="margin:0 0 16px;">${escapeHtml(t.intro)}</p>
    <p style="margin:0 0 16px;">${escapeHtml(t.project_summary)}</p>
    <p style="margin:0 0 8px;font-weight:600;">${escapeHtml(t.next_steps_title)}</p>
    <ul style="margin:0 0 16px 20px;padding:0;">
      <li style="margin-bottom:6px;">${escapeHtml(t.next_step_1)}</li>
      <li style="margin-bottom:6px;">${escapeHtml(t.next_step_2)}</li>
      <li style="margin-bottom:6px;">${escapeHtml(t.next_step_3)}</li>
    </ul>
    ${primaryButton(params.dashboardUrl, t.cta)}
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
