import { getLocale, getTranslations } from "next-intl/server";
import { CircleHelp } from "lucide-react";
import { getHelpDocumentFiles } from "@/app/actions/help";
import { HelpFilesManager } from "@/components/admin/help/HelpFilesManager";

export default async function AdminHelpPage() {
  const [t, locale, files] = await Promise.all([
    getTranslations("help"),
    getLocale(),
    getHelpDocumentFiles("gustos-tools"),
  ]);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <div className="flex items-center gap-3">
          <CircleHelp className="size-5 text-[#1C2F3C]" />
          <h1 className="page-title">{t("title")}</h1>
        </div>
        <p className="text-[14px] text-[#828282]">{t("subtitle")}</p>
      </div>

      <HelpFilesManager slug="gustos-tools" files={files} uiLocale={locale} />
    </div>
  );
}
