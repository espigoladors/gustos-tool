import { getTranslations, getLocale } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "@/i18n/navigation";
import { listLibraryDocuments } from "@/app/actions/library";
import { ResourcesClient } from "@/components/resources/ResourcesClient";
import type { LibraryLocale } from "@/types";

export async function generateMetadata() {
  const t = await getTranslations("resources");
  return { title: t("title") };
}

export default async function ResourcesPage() {
  const supabase = await createClient();
  const locale = await getLocale();
  const t = await getTranslations("resources");

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect({ href: "/login", locale });
    return null;
  }

  const result = await listLibraryDocuments();
  const documents = result.success ? result.data : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">{t("title")}</h1>
        <p className="mt-1 text-[13px] text-[#828282]">{t("subtitle")}</p>
      </div>
      <ResourcesClient
        documents={documents}
        userLocale={locale as LibraryLocale}
      />
    </div>
  );
}
