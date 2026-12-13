import { renderEmailLayout, primaryButton, escapeHtml } from "../layout";
import { loadEmailMessages, type Locale } from "../messages";
import { getEmailLogoUrl } from "../url";

export interface InvitationEmailParams {
  fullName: string;
  inviteUrl: string;
  schoolName?: string | null;
  role: "school" | "superadmin";
  locale: Locale;
}

export async function renderInvitationEmail(
  params: InvitationEmailParams
): Promise<{ subject: string; html: string }> {
  const m = await loadEmailMessages(params.locale);
  const t = m.emails.invitation;

  const roleNotice =
    params.role === "superadmin"
      ? t.role_superadmin
      : params.schoolName
      ? t.role_school_with_name.replace("{school}", params.schoolName)
      : t.role_school;

  const body = `
    <p style="margin:0 0 16px;font-size:16px;">${escapeHtml(t.greeting.replace("{name}", params.fullName))}</p>
    <p style="margin:0 0 16px;">${escapeHtml(t.intro)}</p>
    <p style="margin:0 0 16px;">${escapeHtml(roleNotice)}</p>
    <p style="margin:0 0 8px;">${escapeHtml(t.cta_hint)}</p>
    ${primaryButton(params.inviteUrl, t.cta)}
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
