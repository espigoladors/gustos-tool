import { getLocale, getTranslations } from "next-intl/server";
import { getHelpDocumentFiles } from "@/app/actions/help";
import { HelpGuideCard } from "@/components/help/HelpGuideCard";
import { PageHeader } from "@/components/ui/page-header";

export default async function SchoolHelpPage() {
  const [t, locale, files] = await Promise.all([
    getTranslations("help"),
    getLocale(),
    getHelpDocumentFiles("gustos-tools"),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <HelpGuideCard files={files} uiLocale={locale} />
    </div>
  );
}
