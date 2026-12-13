"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Settings, X } from "lucide-react";
import { getConsent, setConsent } from "@/lib/cookies/consent";

export function CookieBanner() {
  const t = useTranslations("cookies.banner");
  const [visible, setVisible] = useState(false);
  const [showPrefs, setShowPrefs] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);

  useEffect(() => {
    if (!getConsent()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setVisible(true);
    }
    const openHandler = () => {
      const existing = getConsent();
      if (existing) {
        setAnalytics(existing.analytics);
        setMarketing(existing.marketing);
      }
      setVisible(true);
      setShowPrefs(true);
    };
    window.addEventListener(
      "gustos-open-cookie-preferences",
      openHandler as EventListener
    );
    return () =>
      window.removeEventListener(
        "gustos-open-cookie-preferences",
        openHandler as EventListener
      );
  }, []);

  if (!visible) return null;

  const close = () => {
    setVisible(false);
    setShowPrefs(false);
  };

  const acceptAll = () => {
    setConsent({ analytics: true, marketing: true });
    close();
  };

  const rejectOptional = () => {
    setConsent({ analytics: false, marketing: false });
    close();
  };

  const save = () => {
    setConsent({ analytics, marketing });
    close();
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-[60] px-4 pb-4 sm:px-6 sm:pb-6 pointer-events-none">
      <div className="mx-auto max-w-3xl bg-[#1C2F3C] text-white rounded-[12px] border border-white/10 shadow-[0_10px_40px_rgba(0,0,0,0.25)] pointer-events-auto overflow-hidden">
        {!showPrefs ? (
          <div className="p-5 md:p-6">
            <div className="flex items-start gap-3">
              <div className="flex-1">
                <h2 className="text-[15px] font-semibold mb-1">{t("title")}</h2>
                <p className="text-[13px] leading-relaxed text-white/70">
                  {t("message")}{" "}
                  <Link
                    href="/cookies"
                    className="text-[#8CD1B2] underline-offset-2 hover:underline"
                  >
                    {t("more_info")}
                  </Link>
                </p>
              </div>
              <button
                type="button"
                onClick={rejectOptional}
                aria-label={t("reject_all")}
                className="text-white/50 hover:text-white/90 transition-colors"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={acceptAll}
                className="bg-[#8CD1B2] hover:bg-[#7BC1A2] text-[#1C2F3C] text-[13px] font-semibold rounded-lg px-4 py-2 transition-colors"
              >
                {t("accept_all")}
              </button>
              <button
                type="button"
                onClick={rejectOptional}
                className="bg-transparent border border-white/25 hover:border-white/50 text-white text-[13px] font-medium rounded-lg px-4 py-2 transition-colors"
              >
                {t("reject_all")}
              </button>
              <button
                type="button"
                onClick={() => setShowPrefs(true)}
                className="bg-transparent border border-white/25 hover:border-white/50 text-white text-[13px] font-medium rounded-lg px-4 py-2 transition-colors flex items-center gap-1.5"
              >
                <Settings className="size-3.5" />
                {t("manage")}
              </button>
            </div>
          </div>
        ) : (
          <div className="p-5 md:p-6">
            <div className="flex items-start justify-between gap-3 mb-4">
              <h2 className="text-[15px] font-semibold">{t("manage")}</h2>
              <button
                type="button"
                onClick={close}
                aria-label="close"
                className="text-white/50 hover:text-white/90 transition-colors"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="space-y-3">
              <PreferenceRow
                title={t("category_necessary")}
                description={t("category_necessary_desc")}
                checked
                disabled
              />
              <PreferenceRow
                title={t("category_analytics")}
                description={t("category_analytics_desc")}
                checked={analytics}
                onChange={setAnalytics}
              />
              <PreferenceRow
                title={t("category_marketing")}
                description={t("category_marketing_desc")}
                checked={marketing}
                onChange={setMarketing}
              />
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={save}
                className="bg-[#8CD1B2] hover:bg-[#7BC1A2] text-[#1C2F3C] text-[13px] font-semibold rounded-lg px-4 py-2 transition-colors"
              >
                {t("save_preferences")}
              </button>
              <button
                type="button"
                onClick={acceptAll}
                className="bg-transparent border border-white/25 hover:border-white/50 text-white text-[13px] font-medium rounded-lg px-4 py-2 transition-colors"
              >
                {t("accept_all")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function PreferenceRow({
  title,
  description,
  checked,
  disabled,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange?: (v: boolean) => void;
}) {
  return (
    <label
      className={`flex items-start gap-3 p-3 rounded-lg border border-white/10 ${
        disabled ? "opacity-80" : "cursor-pointer hover:border-white/25"
      } transition-colors`}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange?.(e.target.checked)}
        className="mt-0.5 size-4 rounded border-white/30 accent-[#8CD1B2]"
      />
      <div className="flex-1">
        <p className="text-[13px] font-semibold text-white">{title}</p>
        <p className="text-[12px] text-white/60 leading-relaxed">
          {description}
        </p>
      </div>
    </label>
  );
}
