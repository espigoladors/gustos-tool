import { getTranslations } from "next-intl/server";
import { LayoutDashboard } from "lucide-react";
import {
  getAdminDashboardStats,
  getAdminPeriodComparison,
} from "@/app/actions/admin-dashboard";
import { getInterventionTypeUsageStats } from "@/app/actions/intervention-types";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";
import { AdminPeriodComparisonSection } from "@/components/admin/AdminPeriodComparisonSection";
import { InterventionTypesUsageWidget } from "@/components/admin/InterventionTypesUsageWidget";

export default async function AdminPage() {
  const t = await getTranslations("admin");
  const [stats, usageResult, periodComparison] = await Promise.all([
    getAdminDashboardStats(),
    getInterventionTypeUsageStats(),
    getAdminPeriodComparison(),
  ]);
  const usageStats = usageResult.success ? usageResult.data : [];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <LayoutDashboard className="size-5 text-[#1C2F3C]" />
        <h1 className="page-title">
          {t("dashboard_title")}
        </h1>
      </div>

      <AdminDashboardClient stats={stats} />

      <AdminPeriodComparisonSection initial={periodComparison} />

      <InterventionTypesUsageWidget stats={usageStats} />
    </div>
  );
}
