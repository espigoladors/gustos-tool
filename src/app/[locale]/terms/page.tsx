import { getTranslations } from "next-intl/server";
import { LegalPageShell, LegalSection } from "@/components/legal/LegalPageShell";

export default async function TermsPage() {
  const t = await getTranslations("legal.terms");

  return (
    <LegalPageShell title={t("title")} intro={t("intro")}>
      <LegalSection title={t("section_object_title")}>
        <p>{t("section_object_body")}</p>
      </LegalSection>
      <LegalSection title={t("section_use_title")}>
        <p>{t("section_use_body")}</p>
      </LegalSection>
      <LegalSection title={t("section_ip_title")}>
        <p>{t("section_ip_body")}</p>
      </LegalSection>
      <LegalSection title={t("section_liability_title")}>
        <p>{t("section_liability_body")}</p>
      </LegalSection>
      <LegalSection title={t("section_law_title")}>
        <p>{t("section_law_body")}</p>
      </LegalSection>
    </LegalPageShell>
  );
}
