export interface EmailLayoutParams {
  title: string;
  previewText?: string;
  bodyHtml: string;
  footerLegal?: string;
  logoUrl: string;
}

export function renderEmailLayout({
  title,
  previewText,
  bodyHtml,
  footerLegal,
  logoUrl,
}: EmailLayoutParams): string {
  const preview = previewText ?? "";

  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="x-apple-disable-message-reformatting" />
    <title>${escapeHtml(title)}</title>
    <style>
      body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
      table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
      img { -ms-interpolation-mode: bicubic; border: 0; outline: none; text-decoration: none; }
      body { margin: 0 !important; padding: 0 !important; width: 100% !important; background: #F8F9FA; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #333333; }
      a { color: #1C2F3C; }
      .btn:hover { background: #7BC1A2 !important; }
    </style>
  </head>
  <body style="margin:0;padding:0;background:#F8F9FA;">
    <div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">${escapeHtml(preview)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F8F9FA;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#FFFFFF;border:0.5px solid #E0E0E0;border-radius:12px;overflow:hidden;">
            <tr>
              <td style="background:#1C2F3C;padding:24px 32px;text-align:left;">
                <img src="${logoUrl}" alt="GUSTOS" height="32" style="display:block;height:32px;" />
              </td>
            </tr>
            <tr>
              <td style="padding:40px 32px;font-family:'Inter',sans-serif;font-size:15px;line-height:1.6;color:#333333;">
                ${bodyHtml}
              </td>
            </tr>
            <tr>
              <td style="padding:24px 32px;border-top:0.5px solid #E0E0E0;background:#F8F9FA;font-family:'Inter',sans-serif;font-size:12px;color:#828282;line-height:1.5;">
                ${footerLegal ?? "GUSTOS — Plataforma de prevención del desperdicio alimentario en comedores escolares. Proyecto financiado por la Unión Europea."}
              </td>
            </tr>
          </table>
          <p style="font-family:'Inter',sans-serif;font-size:11px;color:#BDBDBD;margin:16px 0 0;">© ${new Date().getFullYear()} GUSTOS</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function primaryButton(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr><td style="background:#8CD1B2;border-radius:8px;">
    <a class="btn" href="${href}" style="display:inline-block;padding:12px 28px;background:#8CD1B2;color:#1C2F3C;font-weight:600;font-size:14px;text-decoration:none;border-radius:8px;font-family:'Inter',sans-serif;">${escapeHtml(label)}</a>
  </td></tr></table>`;
}
