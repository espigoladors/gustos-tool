import { getTranslations } from "next-intl/server";
import { LegalPageShell, LegalSection } from "@/components/legal/LegalPageShell";
import { CookiePreferencesButton } from "@/components/cookies/CookiePreferencesButton";

export default async function CookiesPage() {
  const t = await getTranslations("legal.cookies");

  return (
    <LegalPageShell title={t("title")} intro={t("intro")}>
      <LegalSection title={t("section_what_title")}>
        <p>{t("section_what_body")}</p>
      </LegalSection>

      <LegalSection title={t("section_categories_title")}>
        <div className="space-y-4">
          <div>
            <h3 className="font-semibold text-[#1C2F3C] mb-1">
              {t("section_category_necessary_title")}
            </h3>
            <p>{t("section_category_necessary_body")}</p>
          </div>
          <div>
            <h3 className="font-semibold text-[#1C2F3C] mb-1">
              {t("section_category_analytics_title")}
            </h3>
            <p>{t("section_category_analytics_body")}</p>
          </div>
          <div>
            <h3 className="font-semibold text-[#1C2F3C] mb-1">
              {t("section_category_marketing_title")}
            </h3>
            <p>{t("section_category_marketing_body")}</p>
          </div>
        </div>
      </LegalSection>

      <LegalSection title={t("section_manage_title")}>
        <p className="mb-4">{t("section_manage_body")}</p>
        <CookiePreferencesButton label={t("manage_button")} />
      </LegalSection>
    </LegalPageShell>
  );
}
