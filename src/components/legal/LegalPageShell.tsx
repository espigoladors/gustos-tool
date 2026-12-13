import { getTranslations } from "next-intl/server";
import { ArrowLeft } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { Footer } from "@/components/layout/Footer";

interface LegalPageShellProps {
  title: string;
  intro?: string;
  children: React.ReactNode;
}

export async function LegalPageShell({
  title,
  intro,
  children,
}: LegalPageShellProps) {
  const t = await getTranslations("legal");

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <PublicHeader />
      <main className="flex-1 px-4 sm:px-8 md:px-16 py-16">
        <div className="max-w-3xl mx-auto">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[13px] text-[#828282] hover:text-[#1C2F3C] transition-colors duration-150 mb-8"
          >
            <ArrowLeft className="size-4" />
            {t("back_home")}
          </Link>
          <h1 className="text-[40px] md:text-[48px] font-semibold text-[#1C2F3C] leading-[1.1] mb-4">
            {title}
          </h1>
          {intro && (
            <p className="text-[16px] text-[#4F4F4F] leading-[1.6] mb-10">
              {intro}
            </p>
          )}
          <div className="legal-content space-y-8">{children}</div>
          <div className="mt-16 pt-8 border-t border-[#E0E0E0]">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-[13px] text-[#8CD1B2] hover:underline transition-colors duration-150"
            >
              <ArrowLeft className="size-4" />
              {t("back_home")}
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

interface LegalSectionProps {
  title: string;
  children: React.ReactNode;
}

export function LegalSection({ title, children }: LegalSectionProps) {
  return (
    <section>
      <h2 className="text-[20px] font-semibold text-[#1C2F3C] leading-[1.3] mb-3">
        {title}
      </h2>
      <div className="text-[15px] text-[#333333] leading-[1.6]">
        {children}
      </div>
    </section>
  );
}
