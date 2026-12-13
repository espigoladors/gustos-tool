"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { usePathname, Link } from "@/i18n/navigation";
import {
  LayoutDashboard,
  PlusCircle,
  History,
  FileText,
  School,
  Users,
  Library,
  Carrot,
  Lightbulb,
  CalendarRange,
  Settings,
  CircleHelp,
  MoreHorizontal,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";

interface MobileNavProps {
  role: "superadmin" | "school";
  onLogout?: () => void;
}

type NavItem = {
  href: string;
  labelKey: string;
  shortKey: string | null;
  icon: React.ComponentType<{ className?: string }>;
};

const schoolPrimaryItems: readonly NavItem[] = [
  { href: "/dashboard",                 labelKey: "dashboard",     shortKey: "dashboard_short",  icon: LayoutDashboard },
  { href: "/quantification/new",        labelKey: "new_record",    shortKey: "new_record_short", icon: PlusCircle },
  { href: "/quantification/history",    labelKey: "history",       shortKey: null,               icon: History },
  { href: "/dashboard/interventions",   labelKey: "interventions", shortKey: null,               icon: Lightbulb },
  { href: "/reports",                   labelKey: "reports",       shortKey: null,               icon: FileText },
  { href: "/dashboard/help",            labelKey: "help",          shortKey: null,               icon: CircleHelp },
];

const adminPrimaryItems: readonly NavItem[] = [
  { href: "/admin",                      labelKey: "admin",             shortKey: "admin_short",   icon: LayoutDashboard },
  { href: "/admin/schools",              labelKey: "schools",           shortKey: null,            icon: School },
  { href: "/admin/periods",              labelKey: "periods",           shortKey: null,            icon: CalendarRange },
  { href: "/admin/users",                labelKey: "users",             shortKey: null,            icon: Users },
  { href: "/admin/intervention-types",   labelKey: "interventionTypes", shortKey: "interventions", icon: Lightbulb },
  { href: "/admin/ingredients",          labelKey: "ingredients",       shortKey: null,            icon: Carrot },
  { href: "/admin/library",              labelKey: "library",           shortKey: null,            icon: Library },
  { href: "/admin/settings",             labelKey: "admin_settings",    shortKey: null,            icon: Settings },
  { href: "/admin/help",                 labelKey: "help",              shortKey: null,            icon: CircleHelp },
];

const MAX_VISIBLE = 5;

export function MobileNav({ role }: MobileNavProps) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);

  const allItems = role === "superadmin" ? adminPrimaryItems : schoolPrimaryItems;
  const homeHref = role === "superadmin" ? "/admin" : "/dashboard";

  const needsMore = allItems.length > MAX_VISIBLE;
  const visibleItems = needsMore ? allItems.slice(0, MAX_VISIBLE - 1) : allItems;
  const overflowItems = needsMore ? allItems.slice(MAX_VISIBLE - 1) : [];

  const isItemActive = (href: string) =>
    pathname === href || (href !== homeHref && pathname.startsWith(href));

  const moreActive = overflowItems.some((item) => isItemActive(item.href));

  return (
    <>
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-border"
        aria-label="Navegación principal móvil"
      >
        <div className="flex items-center justify-around h-16">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const isActive = isItemActive(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 flex-1 h-full text-[11px] font-medium transition-colors px-1",
                  isActive ? "text-primary" : "text-muted-foreground"
                )}
              >
                <Icon className="size-5" aria-hidden="true" />
                <span className="truncate max-w-full">
                  {t((item.shortKey ?? item.labelKey) as Parameters<typeof t>[0])}
                </span>
              </Link>
            );
          })}

          {needsMore && (
            <Popover open={moreOpen} onOpenChange={setMoreOpen}>
              <PopoverTrigger
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 flex-1 h-full text-[11px] font-medium transition-colors px-1 outline-none",
                  moreActive ? "text-primary" : "text-muted-foreground"
                )}
                aria-label={t("more")}
              >
                <MoreHorizontal className="size-5" aria-hidden="true" />
                <span className="truncate max-w-full">{t("more")}</span>
              </PopoverTrigger>
              <PopoverContent
                side="top"
                align="end"
                sideOffset={8}
                className="w-56 p-1"
              >
                {overflowItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = isItemActive(item.href);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMoreOpen(false)}
                      className={cn(
                        "flex items-center gap-2.5 px-3 py-2.5 rounded-md text-[13px] font-medium transition-colors",
                        isActive
                          ? "bg-[rgba(141,209,178,0.12)] text-primary"
                          : "text-foreground hover:bg-muted"
                      )}
                    >
                      <Icon
                        className={cn(
                          "size-4 shrink-0",
                          isActive ? "text-primary" : "text-muted-foreground"
                        )}
                      />
                      <span className="truncate">
                        {t((item.shortKey ?? item.labelKey) as Parameters<typeof t>[0])}
                      </span>
                    </Link>
                  );
                })}
              </PopoverContent>
            </Popover>
          )}
        </div>
      </nav>

      {/* Spacer to prevent content from being hidden behind bottom nav */}
      <div className="lg:hidden h-16" />
    </>
  );
}
