export type CookieConsent = {
  necessary: true;
  analytics: boolean;
  marketing: boolean;
  savedAt: string;
};

const COOKIE_NAME = "gustos_consent";
const MAX_AGE_DAYS = 365;
const EVENT_NAME = "gustos-consent-change";

export function getConsent(): CookieConsent | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${COOKIE_NAME}=`));
  if (!match) return null;
  try {
    const value = decodeURIComponent(match.split("=")[1]);
    const parsed = JSON.parse(value) as CookieConsent;
    if (typeof parsed.analytics !== "boolean") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setConsent(
  consent: Omit<CookieConsent, "necessary" | "savedAt">
): CookieConsent {
  const payload: CookieConsent = {
    necessary: true,
    analytics: Boolean(consent.analytics),
    marketing: Boolean(consent.marketing),
    savedAt: new Date().toISOString(),
  };

  if (typeof document !== "undefined") {
    const value = encodeURIComponent(JSON.stringify(payload));
    const expires = new Date(
      Date.now() + MAX_AGE_DAYS * 24 * 60 * 60 * 1000
    ).toUTCString();
    document.cookie = `${COOKIE_NAME}=${value}; expires=${expires}; path=/; SameSite=Lax`;

    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: payload }));
  }

  return payload;
}

export function openCookiePreferences() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("gustos-open-cookie-preferences"));
}
