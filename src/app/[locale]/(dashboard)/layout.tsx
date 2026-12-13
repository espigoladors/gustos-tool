import { createClient } from "@/lib/supabase/server";
import { redirect } from "@/i18n/navigation";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { LocaleRedirect } from "@/components/layout/LocaleRedirect";
import { DeployWatcher } from "@/components/DeployWatcher";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect({ href: "/login", locale: "es" });
    return null;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name, school_id, language")
    .eq("id", user.id)
    .single();

  if (profile?.role === "superadmin") {
    redirect({ href: "/admin", locale: "es" });
    return null;
  }

  let schoolName: string | undefined;
  if (profile?.school_id) {
    const { data: school } = await supabase
      .from("schools")
      .select("name")
      .eq("id", profile.school_id)
      .single();
    schoolName = school?.name ?? undefined;
  }

  const preferredLocale = profile?.language ?? "es";

  return (
    <>
      <LocaleRedirect targetLocale={preferredLocale} />
      <DeployWatcher />
      <DashboardShell
        role="school"
        schoolName={schoolName}
        userName={profile?.full_name ?? user.email ?? undefined}
      >
        {children}
      </DashboardShell>
    </>
  );
}
