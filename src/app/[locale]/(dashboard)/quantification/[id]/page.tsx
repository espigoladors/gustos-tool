import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { redirect, Link } from "@/i18n/navigation";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getRecordDetail } from "@/app/actions/dashboard";
import { RecordDetailClient } from "@/components/quantification/RecordDetailClient";
import { listAllIngredientsForDropdowns } from "@/app/actions/ingredients";

interface Props {
  params: Promise<{ id: string; locale: string }>;
}

export default async function RecordDetailPage({ params }: Props) {
  const { id } = await params;
  const supabase = await createClient();
  const t = await getTranslations("quantification");

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect({ href: "/login", locale: "es" });
    return null;
  }

  const [record, ingredientsResult, interventionsResult] = await Promise.all([
    getRecordDetail(id),
    listAllIngredientsForDropdowns(),
    // Dynamic import to avoid circular deps — getInterventionsForQuantification
    import("@/app/actions/interventions").then((m) =>
      m.getInterventionsForQuantification(id)
    ),
  ]);
  if (!record) notFound();
  const ingredientsData = ingredientsResult.success ? ingredientsResult.data : [];
  const associatedInterventions = interventionsResult.success ? interventionsResult.data : [];

  const date = new Date(record.record_date + "T00:00:00");

  return (
    <div className="space-y-6">
      {/* Breadcrumb + back */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link
          href="/quantification/history"
          className="flex items-center gap-1.5 hover:text-[#1C2F3C] transition-colors"
        >
          <ArrowLeft className="size-4" />
          {t("detail_back")}
        </Link>
        <span>/</span>
        <span className="text-[#1C2F3C] font-medium">
          {date.toLocaleDateString("es-ES", {
            day: "2-digit",
            month: "long",
            year: "numeric",
          })}
        </span>
      </div>

      <RecordDetailClient
        record={record}
        ingredientsData={ingredientsData}
        associatedInterventions={associatedInterventions}
      />
    </div>
  );
}
