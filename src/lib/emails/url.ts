import { createAdminClient } from "@/lib/supabase/admin";

function normalizeBaseUrl(raw: string): string {
  return raw.replace(/\/$/, "").replace(/\/(es|ca|eu|en)$/, "");
}

function envFallback(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    "http://localhost:3000"
  );
}

export async function getAppBaseUrl(): Promise<string> {
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from("app_config")
      .select("base_url")
      .eq("id", 1)
      .single();
    const fromDb = data?.base_url?.trim();
    if (fromDb) return normalizeBaseUrl(fromDb);
  } catch (err) {
    console.error("[getAppBaseUrl] falling back to env", err);
  }
  return normalizeBaseUrl(envFallback());
}

export async function getEmailLogoUrl(): Promise<string> {
  return `${await getAppBaseUrl()}/logo-light.png`;
}
