export type Locale = "es" | "ca" | "eu" | "en";

const SUPPORTED: Locale[] = ["es", "ca", "eu", "en"];

export function normalizeLocale(value: string | null | undefined): Locale {
  if (!value) return "es";
  const lower = value.toLowerCase().slice(0, 2);
  return (SUPPORTED as string[]).includes(lower) ? (lower as Locale) : "es";
}

type EmailMessages = {
  emails: {
    common: {
      footer_legal: string;
    };
    invitation: {
      subject: string;
      preview: string;
      greeting: string;
      intro: string;
      role_school: string;
      role_school_with_name: string;
      role_superadmin: string;
      cta_hint: string;
      cta: string;
      expiry_notice: string;
      ignore_notice: string;
      signature: string;
    };
    welcome: {
      subject: string;
      preview: string;
      greeting: string;
      intro: string;
      project_summary: string;
      next_steps_title: string;
      next_step_1: string;
      next_step_2: string;
      next_step_3: string;
      cta: string;
      signature: string;
    };
    password_reset: {
      subject: string;
      preview: string;
      greeting: string;
      body: string;
      cta: string;
      expiry_notice: string;
      ignore_notice: string;
      signature: string;
    };
  };
};

export async function loadEmailMessages(locale: Locale): Promise<EmailMessages> {
  try {
    const mod = (await import(`@/messages/${locale}.json`)) as {
      default: EmailMessages;
    };
    return mod.default;
  } catch {
    const fallback = (await import("@/messages/es.json")) as {
      default: EmailMessages;
    };
    return fallback.default;
  }
}
