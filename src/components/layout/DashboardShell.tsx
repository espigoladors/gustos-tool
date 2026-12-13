"use client";

import { useRouter } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/client";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";
import { MobileNav } from "./MobileNav";

interface DashboardShellProps {
  children: React.ReactNode;
  role: "superadmin" | "school";
  schoolName?: string;
  userName?: string;
}

export function DashboardShell({
  children,
  role,
  schoolName,
  userName,
}: DashboardShellProps) {
  const router = useRouter();

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      <Sidebar role={role} userName={userName} onLogout={handleLogout} />

      <div className="lg:pl-52 flex flex-col min-h-screen">
        <Header
          role={role}
          schoolName={schoolName}
          userName={userName}
          onLogout={handleLogout}
        />

        <main className="flex-1 p-4 lg:p-8 min-w-0 overflow-x-hidden">{children}</main>

        <MobileNav role={role} onLogout={handleLogout} />
      </div>
    </div>
  );
}
