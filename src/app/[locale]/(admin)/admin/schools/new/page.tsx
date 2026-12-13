import { getTranslations } from "next-intl/server";
import { SchoolForm } from "../school-form";

export default async function NewSchoolPage() {
  const t = await getTranslations("admin");

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold text-foreground">{t("new_school")}</h1>
      <SchoolForm />
    </div>
  );
}
