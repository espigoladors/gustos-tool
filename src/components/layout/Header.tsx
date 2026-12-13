"use client";

import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from "@/components/ui/dropdown-menu";
import { LogOut, Globe, Settings, Check, BookOpen } from "lucide-react";

const localeLabels: Record<string, string> = {
  es: "Español",
  ca: "Català",
  eu: "Euskara",
  en: "English",
};

interface HeaderProps {
  schoolName?: string;
  userName?: string;
  role: "superadmin" | "school";
  onLogout?: () => void;
}

const breadcrumbMap: Record<string, string> = {
  "/dashboard": "nav.dashboard",
  "/quantification/new": "nav.new_record",
  "/quantification/history": "nav.history",
  "/reports": "nav.reports",
  "/settings": "nav.settings",
  "/resources": "nav.resources",
  "/admin": "nav.admin_dashboard",
  "/admin/schools": "nav.schools",
  "/admin/users": "nav.users",
  "/admin/settings": "nav.admin_settings",
};

export function Header({ schoolName, userName, role, onLogout }: HeaderProps) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();

  const breadcrumbs = buildBreadcrumbs(pathname);
  const initials = userName
    ? userName.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : "U";

  const displayName = role === "superadmin" ? t("nav.admin") : schoolName;
  const isSuperadmin = role === "superadmin";
  const settingsHref = isSuperadmin ? "/admin/settings" : "/settings";
  const settingsLabel = isSuperadmin ? t("nav.admin_settings") : t("nav.settings");

  function handleSettingsNav() {
    router.push(settingsHref);
  }

  function handleResourcesNav() {
    router.push("/resources");
  }

  function handleLocaleChange(newLocale: string) {
    router.replace(pathname, { locale: newLocale as "es" | "ca" | "eu" | "en" });
  }

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between h-[52px] px-4 lg:px-6 bg-white border-b border-[#E0E0E0]">
      {/* Left: name + breadcrumb */}
      <div className="flex items-center gap-1.5 min-w-0 text-[13px]">
        <span className="font-medium text-[#1C2F3C] truncate">{displayName}</span>
        {breadcrumbs.length > 0 && (
          <nav className="flex items-center gap-1 text-[#828282]" aria-label="Ruta actual">
            {breadcrumbs.map((crumb, i) => (
              <span key={crumb.path} className="flex items-center gap-1">
                <span className="text-[#BDBDBD]">›</span>
                {i === breadcrumbs.length - 1 ? (
                  <span className="text-[#828282]">{t(crumb.labelKey as Parameters<typeof t>[0])}</span>
                ) : (
                  <Link
                    href={crumb.path}
                    className="hidden sm:inline hover:text-[#1C2F3C] transition-colors duration-150"
                  >
                    {t(crumb.labelKey as Parameters<typeof t>[0])}
                  </Link>
                )}
              </span>
            ))}
          </nav>
        )}
      </div>

      {/* Right: avatar dropdown (includes language + logout) */}
      <div className="flex items-center">
        <DropdownMenu>
          <DropdownMenuTrigger
            className="cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[#8CD1B2] rounded-full"
            aria-label={userName || "Menu"}
          >
            <span className="size-8 rounded-full bg-[#1C2F3C] flex items-center justify-center text-[#8CD1B2] text-[12px] font-medium">
              {initials}
            </span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={8} className="min-w-[220px]">
            {/* User info */}
            <div className="px-3 py-2">
              <p className="text-[13px] font-semibold text-[#1C2F3C] leading-snug truncate max-w-[196px]">
                {userName}
              </p>
              {schoolName && role === "school" && (
                <p className="text-[11px] text-[#828282] mt-0.5 truncate max-w-[196px]">
                  {schoolName}
                </p>
              )}
            </div>

            <DropdownMenuSeparator />

            {/* Settings + Recursos — solo para escuela (superadmin lo tiene en sidebar/Más) */}
            {!isSuperadmin && (
              <>
                <DropdownMenuItem
                  onClick={handleSettingsNav}
                  className="text-[13px] gap-2 cursor-pointer"
                >
                  <Settings className="size-3.5 shrink-0 text-[#828282]" />
                  <span>{settingsLabel}</span>
                </DropdownMenuItem>

                <DropdownMenuItem
                  onClick={handleResourcesNav}
                  className="text-[13px] gap-2 cursor-pointer"
                >
                  <BookOpen className="size-3.5 shrink-0 text-[#828282]" />
                  <span>{t("nav.resources")}</span>
                </DropdownMenuItem>

                <DropdownMenuSeparator />
              </>
            )}

            {/* Language sub-menu — solo para superadmin; la escuela lo gestiona en Ajustes de perfil */}
            {isSuperadmin && (
              <>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className="text-[13px] gap-2 cursor-pointer">
                    <Globe className="size-3.5 shrink-0 text-[#828282]" />
                    <span className="flex-1">{t("nav.language")}</span>
                    <span className="text-[11px] font-semibold text-[#828282] uppercase mr-1">
                      {locale}
                    </span>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="min-w-[140px]">
                    {routing.locales.map((loc) => (
                      <DropdownMenuItem
                        key={loc}
                        onClick={() => handleLocaleChange(loc)}
                        className="text-[13px] gap-2 cursor-pointer"
                      >
                        {locale === loc && (
                          <Check className="size-3.5 shrink-0 text-[#8CD1B2]" />
                        )}
                        <span className={locale === loc ? "font-semibold ml-0" : "ml-5"}>
                          {localeLabels[loc]}
                        </span>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuSeparator />
              </>
            )}


            {/* Logout */}
            <DropdownMenuItem
              onClick={onLogout}
              variant="destructive"
              className="text-[13px] gap-2 cursor-pointer"
            >
              <LogOut className="size-3.5 shrink-0" />
              <span className="whitespace-nowrap">{t("auth.logout")}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

// Root paths that only appear in breadcrumb when exact match
const exactOnlyPaths = new Set(["/dashboard"]);

function buildBreadcrumbs(pathname: string) {
  const crumbs: { path: string; labelKey: string }[] = [];

  for (const [path, labelKey] of Object.entries(breadcrumbMap)) {
    const isExact = pathname === path;
    const isParent = !exactOnlyPaths.has(path) && pathname.startsWith(path + "/");
    if (isExact || isParent) {
      crumbs.push({ path, labelKey });
    }
  }

  crumbs.sort((a, b) => a.path.length - b.path.length);
  return crumbs;
}
