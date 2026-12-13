import { getTranslations } from "next-intl/server";
import { LegalPageShell, LegalSection } from "@/components/legal/LegalPageShell";

export default async function PrivacyPolicyPage() {
  const t = await getTranslations("legal.privacy");

  return (
    <LegalPageShell title={t("title")} intro={t("intro")}>
      <LegalSection title={t("section_controller_title")}>
        <p>{t("section_controller_body")}</p>
      </LegalSection>
      <LegalSection title={t("section_data_title")}>
        <p>{t("section_data_body")}</p>
      </LegalSection>
      <LegalSection title={t("section_purpose_title")}>
        <p>{t("section_purpose_body")}</p>
      </LegalSection>
      <LegalSection title={t("section_legal_title")}>
        <p>{t("section_legal_body")}</p>
      </LegalSection>
      <LegalSection title={t("section_retention_title")}>
        <p>{t("section_retention_body")}</p>
      </LegalSection>
      <LegalSection title={t("section_recipients_title")}>
        <p>{t("section_recipients_body")}</p>
      </LegalSection>
      <LegalSection title={t("section_rights_title")}>
        <p>{t("section_rights_body")}</p>
      </LegalSection>
      <LegalSection title={t("section_contact_title")}>
        <p>{t("section_contact_body")}</p>
      </LegalSection>
    </LegalPageShell>
  );
}
