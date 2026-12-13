"use client";

import { useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { Link } from "@/i18n/navigation";
import {
  LayoutDashboard,
  PlusCircle,
  History,
  FileText,
  Settings,
  School,
  Users,
  Carrot,
  Library,
  Lightbulb,
  CalendarRange,
  CircleHelp,
  LogOut,
} from "lucide-react";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
};

const schoolNavItems: NavItem[] = [
  { href: "/dashboard", labelKey: "dashboard", icon: LayoutDashboard },
  { href: "/quantification/new", labelKey: "new_record", icon: PlusCircle },
  { href: "/quantification/history", labelKey: "history", icon: History },
  { href: "/dashboard/interventions", labelKey: "interventions", icon: Lightbulb },
  { href: "/reports", labelKey: "reports", icon: FileText },
  { href: "/dashboard/help", labelKey: "help", icon: CircleHelp },
];

const adminNavItems: NavItem[] = [
  { href: "/admin", labelKey: "admin_dashboard", icon: LayoutDashboard },
  { href: "/admin/schools", labelKey: "schools", icon: School },
  { href: "/admin/periods", labelKey: "periods", icon: CalendarRange },
  { href: "/admin/users", labelKey: "users", icon: Users },
  { href: "/admin/intervention-types", labelKey: "interventionTypes", icon: Lightbulb },
  { href: "/admin/ingredients", labelKey: "ingredients", icon: Carrot },
  { href: "/admin/library", labelKey: "library", icon: Library },
  { href: "/admin/settings", labelKey: "admin_settings", icon: Settings },
  { href: "/admin/help", labelKey: "help", icon: CircleHelp },
];

interface SidebarProps {
  role: "superadmin" | "school";
  userName?: string;
  onLogout?: () => void;
}

export function Sidebar({ role, userName, onLogout }: SidebarProps) {
  const t = useTranslations("nav");
  const pathname = usePathname();

  const navItems = role === "superadmin" ? adminNavItems : schoolNavItems;

  const initials = userName
    ? userName.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : "U";

  return (
    <aside className="hidden lg:flex lg:w-52 lg:flex-col lg:fixed lg:inset-y-0 bg-[#1C2F3C]">
      <div className="flex flex-col h-full">
        {/* Logo */}
        <div className="px-5 xl:px-6 py-5 xl:py-6">
          <Link href={role === "superadmin" ? "/admin" : "/dashboard"} className="flex items-center">
            <img
              src="/logo-light.png"
              alt="GUSTOS"
              className="h-11 xl:h-12 2xl:h-[52px] w-auto"
            />
          </Link>
        </div>

        {/* Separator */}
        <div className="h-px bg-white/[0.08]" />

        {/* Navigation */}
        <nav
          className="flex-1 px-2 py-3 space-y-0.5 overflow-y-auto"
          aria-label="Navegación principal"
        >
          {navItems.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href !== "/dashboard" &&
                item.href !== "/admin" &&
                pathname.startsWith(item.href));

            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-[10px] px-4 py-[10px] rounded-lg text-[13px] transition-colors duration-150 border-l-2",
                  isActive
                    ? "bg-[rgba(141,209,178,0.12)] text-[#8CD1B2] font-medium border-[#8CD1B2]"
                    : "text-white/65 font-normal hover:bg-white/[0.06] hover:text-white border-transparent"
                )}
              >
                <Icon
                  className={cn(
                    "size-4 shrink-0 transition-colors duration-150",
                    isActive ? "text-[#8CD1B2]" : "text-white/50"
                  )}
                />
                {t(item.labelKey)}
              </Link>
            );
          })}
        </nav>

        {/* Separator */}
        <div className="h-px bg-white/[0.08]" />

        {/* Bottom section */}
        <div className="px-2 py-3 space-y-1">
          <button
            onClick={onLogout}
            className="flex items-center gap-[10px] w-full px-4 py-[10px] rounded-lg group transition-colors duration-150 hover:bg-white/[0.06]"
          >
            {/* Avatar con iniciales */}
            <span className="size-7 rounded-full bg-[#365B73] flex items-center justify-center text-[#8CD1B2] text-[12px] font-medium shrink-0">
              {initials}
            </span>
            <span className="text-[13px] text-white/50 group-hover:text-[#EB5757] transition-colors duration-150">
              {t("logout")}
            </span>
            <LogOut className="size-3.5 ml-auto text-white/30 group-hover:text-[#EB5757] transition-colors duration-150" />
          </button>
        </div>
      </div>
    </aside>
  );
}
