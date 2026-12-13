import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { redirect, Link } from "@/i18n/navigation";
import { PlusCircle, CheckCircle2, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { HistoryRowActions } from "@/components/quantification/HistoryRowActions";
import { getInterventionTypesByQuantifications } from "@/app/actions/interventions";
import { INTERVENTION_COLOR_TOKENS } from "@/lib/interventions/colors";

export default async function HistoryPage() {
  const supabase = await createClient();
  const t = await getTranslations("quantification");
  const tNav = await getTranslations("nav");

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect({ href: "/login", locale: "es" });
    return null;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("school_id, role")
    .eq("id", user.id)
    .single();

  let records: Array<{
    id: string;
    record_date: string;
    shift_name: string | null;
    total_diners: number;
    status: string;
  }> = [];

  if (profile?.school_id) {
    const query =
      profile.role === "superadmin"
        ? supabase
            .from("daily_records")
            .select("id, record_date, shift_name, total_diners, status")
            .order("record_date", { ascending: false })
            .limit(100)
        : supabase
            .from("daily_records")
            .select("id, record_date, shift_name, total_diners, status")
            .eq("school_id", profile.school_id)
            .order("record_date", { ascending: false })
            .limit(100);

    const { data } = await query;
    records = data ?? [];
  }

  // Batch-fetch intervention badges
  const recordIds = records.map((r) => r.id);
  const interventionTypesResult = await getInterventionTypesByQuantifications(recordIds);
  const interventionTypesByRecord = interventionTypesResult.success
    ? interventionTypesResult.data
    : {};

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("history_title")}
        action={
          <Link href="/quantification/new" className="w-full sm:w-auto">
            <Button size="lg" variant="secondary" className="w-full sm:w-auto">
              <PlusCircle className="size-4" />
              {tNav("new_record")}
            </Button>
          </Link>
        }
      />

      {/* Empty state */}
      {records.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/30 px-6 py-16 text-center">
          <p className="text-muted-foreground">{t("history_empty")}</p>
          <Link href="/quantification/new" className="mt-4">
            <Button variant="outline">
              <PlusCircle className="size-4" />
              {tNav("new_record")}
            </Button>
          </Link>
        </div>
      ) : (
        <>
          {/* ── Mobile: lista de filas ── */}
          <div className="sm:hidden rounded-xl border border-border bg-white divide-y divide-border overflow-hidden">
            {records.map((record) => {
              const date = new Date(record.record_date + "T00:00:00");
              const formattedDate = date.toLocaleDateString("es-ES", {
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
              });
              const isDraft = record.status !== "completed";

              return (
                <div
                  key={record.id}
                  className={`flex items-center justify-between gap-3 px-4 py-3 ${
                    isDraft ? "border-l-2 border-l-gustos-warning/60 bg-gustos-yellow-light/20" : ""
                  }`}
                >
                  {/* Left: fecha + estado */}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gustos-primary">{formattedDate}</p>
                    <span className={`inline-flex items-center gap-1 text-xs font-medium mt-0.5 ${
                      isDraft ? "text-gustos-warning" : "text-gustos-success"
                    }`}>
                      {isDraft
                        ? <Clock className="size-3 shrink-0" />
                        : <CheckCircle2 className="size-3 shrink-0" />
                      }
                      {isDraft ? t("status_draft") : t("status_completed")}
                    </span>
                  </div>

                  {/* Intervention dots (mobile-only, evita solapamientos) */}
                  {(() => {
                    const badges = interventionTypesByRecord[record.id] ?? [];
                    if (!badges.length) return null;
                    const visible = badges.slice(0, 4);
                    const extra = badges.length - 4;
                    return (
                      <div className="flex items-center gap-1 shrink-0">
                        {visible.map((b, i) => {
                          const tokens = INTERVENTION_COLOR_TOKENS[b.color];
                          const archived = !b.type_active || !b.intervention_active;
                          return (
                            <span
                              key={i}
                              className="w-2 h-2 rounded-full"
                              style={{
                                backgroundColor: archived ? "#BDBDBD" : tokens.border,
                              }}
                              title={b.name_es}
                            />
                          );
                        })}
                        {extra > 0 && (
                          <span className="text-[10px] font-medium text-[#828282] ml-0.5">
                            +{extra}
                          </span>
                        )}
                      </div>
                    );
                  })()}

                  {/* Right: acciones */}
                  <div className="shrink-0">
                    <HistoryRowActions
                      record={{
                        id: record.id,
                        record_date: record.record_date,
                        shift_name: record.shift_name,
                        total_diners: record.total_diners,
                        status: record.status,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* ── Desktop: tabla completa ── */}
          <div className="hidden sm:block rounded-xl border border-border bg-white shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gustos-primary text-white">
                  <th className="px-4 py-3 text-left font-medium">{t("date")}</th>
                  <th className="px-4 py-3 text-left font-medium">{t("shift")}</th>
                  <th className="px-4 py-3 text-right font-medium">{t("total_diners_col")}</th>
                  <th className="px-4 py-3 text-left font-medium">{t("status")}</th>
                  <th className="px-4 py-3 text-left font-medium hidden lg:table-cell">{t("interventions_col")}</th>
                  <th className="px-4 py-3 text-center font-medium">{t("actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {records.map((record, i) => {
                  const date = new Date(record.record_date + "T00:00:00");
                  const formattedDate = date.toLocaleDateString("es-ES", {
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                  });
                  const isDraft = record.status !== "completed";

                  return (
                    <tr
                      key={record.id}
                      className={
                        isDraft
                          ? "border-l-2 border-l-gustos-warning/60 bg-gustos-yellow-light/30"
                          : i % 2 === 0
                            ? "bg-white"
                            : "bg-muted/20"
                      }
                    >
                      <td className="px-4 py-3 font-medium">{formattedDate}</td>
                      <td className="px-4 py-3 text-muted-foreground">{record.shift_name ?? "—"}</td>
                      <td className="px-4 py-3 text-right">{record.total_diners}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                          isDraft ? "text-gustos-warning" : "text-gustos-success"
                        }`}>
                          {isDraft
                            ? <Clock className="size-3.5 shrink-0" />
                            : <CheckCircle2 className="size-3.5 shrink-0" />
                          }
                          {isDraft ? t("status_draft") : t("status_completed")}
                        </span>
                      </td>
                      <td className="px-4 py-3 hidden lg:table-cell">
                        <div className="flex flex-wrap gap-1">
                          {(interventionTypesByRecord[record.id] ?? []).slice(0, 3).map((b, i) => {
                            const tokens = INTERVENTION_COLOR_TOKENS[b.color];
                            const archived = !b.type_active || !b.intervention_active;
                            return (
                              <span
                                key={i}
                                className="inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-medium"
                                style={{
                                  backgroundColor: archived ? "#E5E7EB" : tokens.background,
                                  color: archived ? "#828282" : tokens.foreground,
                                  border: `0.5px solid ${archived ? "#BDBDBD" : tokens.border}`,
                                }}
                              >
                                <span className="w-1.5 h-1.5 rounded-full mr-1" style={{ backgroundColor: archived ? "#BDBDBD" : tokens.border }} />
                                {b.name_es}
                              </span>
                            );
                          })}
                          {(interventionTypesByRecord[record.id] ?? []).length > 3 && (
                            <span className="inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-medium bg-[#E5E7EB] text-[#828282]">
                              +{(interventionTypesByRecord[record.id] ?? []).length - 3}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <HistoryRowActions
                          record={{
                            id: record.id,
                            record_date: record.record_date,
                            shift_name: record.shift_name,
                            total_diners: record.total_diners,
                            status: record.status,
                          }}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
