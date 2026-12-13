import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { CheckCircle2, Clock, AlertCircle } from "lucide-react";

type TodayStatus = "completed" | "draft" | "none";

interface TodayStatusBannerProps {
  status: TodayStatus;
  draftId?: string;
}

export async function TodayStatusBanner({
  status,
  draftId,
}: TodayStatusBannerProps) {
  const t = await getTranslations("dashboard");

  if (status === "completed") {
    return (
      <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-lg bg-[#F0FAF5] border border-[#27AE60]/25 text-[#1a7a42]">
        <CheckCircle2 className="size-4 shrink-0 text-[#27AE60]" />
        <span className="text-[13px] font-medium">{t("today_completed")}</span>
      </div>
    );
  }

  if (status === "draft") {
    const href = draftId
      ? `/quantification/${draftId}/edit`
      : "/quantification/new";
    return (
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg bg-[#FFFBEB] border border-[#E2B93B]/35 text-[#92670a]">
        <div className="flex items-center gap-2.5">
          <AlertCircle className="size-4 shrink-0 text-[#E2B93B]" />
          <span className="text-[13px] font-medium">{t("today_draft")}</span>
        </div>
        <Link
          href={href}
          className="text-[12px] font-semibold text-[#1C2F3C] bg-[#F5E3AE] hover:bg-[#E2B93B]/30 px-3 py-1 rounded-md transition-colors duration-150 whitespace-nowrap"
        >
          {t("today_cta_draft")}
        </Link>
      </div>
    );
  }

  // status === "none"
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg bg-[#FFFBEB] border border-[#E2B93B]/35 text-[#92670a]">
      <div className="flex items-center gap-2.5">
        <Clock className="size-4 shrink-0 text-[#E2B93B]" />
        <span className="text-[13px] font-medium">{t("today_none")}</span>
      </div>
      <Link
        href="/quantification/new"
        className="text-[12px] font-semibold text-[#1C2F3C] bg-[#F5E3AE] hover:bg-[#E2B93B]/30 px-3 py-1 rounded-md transition-colors duration-150 whitespace-nowrap"
      >
        {t("today_cta")}
      </Link>
    </div>
  );
}
