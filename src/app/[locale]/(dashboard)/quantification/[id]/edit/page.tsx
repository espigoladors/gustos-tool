import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { redirect } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { getRecordDetail } from "@/app/actions/dashboard";
import { mapRecordToFormData } from "@/lib/utils/record-to-form-data";
import { QuantificationWizard } from "@/components/forms/QuantificationWizard";
import { listAllIngredientsForDropdowns } from "@/app/actions/ingredients";

type Props = {
  params: Promise<{ locale: string; id: string }>;
};

export async function generateMetadata() {
  const t = await getTranslations("quantification");
  return { title: t("edit_title") };
}

export default async function EditQuantificationPage({ params }: Props) {
  const { locale, id } = await params;
  const t = await getTranslations("quantification");
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect({ href: "/login", locale });
    return null;
  }

  const [record, ingredientsResult] = await Promise.all([
    getRecordDetail(id),
    listAllIngredientsForDropdowns(),
  ]);
  if (!record) notFound();

  const ingredientsData = ingredientsResult.success ? ingredientsResult.data : [];
  const initialData = mapRecordToFormData(record, ingredientsData);
  const existingPhotos = record.photos.map((p) => ({
    storage_path: p.storage_path,
    url: p.url,
    file_name: p.file_name,
  }));

  return (
    <div className="space-y-6">
      <h1 className="page-title">
        {t("edit_title")}
      </h1>
      <QuantificationWizard
        schoolId={record.school_id}
        periodId={record.period_id}
        recordId={record.id}
        initialData={initialData}
        existingPhotos={existingPhotos}
        ingredientsData={ingredientsData}
      />
    </div>
  );
}
