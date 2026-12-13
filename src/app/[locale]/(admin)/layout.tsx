import { createClient } from "@/lib/supabase/server";
import { redirect } from "@/i18n/navigation";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { DeployWatcher } from "@/components/DeployWatcher";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect({ href: "/admin-login", locale: "es" });
    return null;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "superadmin") {
    redirect({ href: "/admin-login", locale: "es" });
    return null;
  }

  return (
    <>
      <DeployWatcher />
      <DashboardShell
        role="superadmin"
        userName={profile.full_name ?? user.email ?? "Admin"}
      >
        {children}
      </DashboardShell>
    </>
  );
}
