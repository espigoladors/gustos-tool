"use client";

import { useTranslations } from "next-intl";
import { Check, Circle } from "lucide-react";
import { checkPassword } from "@/lib/validation/password";

interface PasswordStrengthProps {
  value: string;
}

export function PasswordStrength({ value }: PasswordStrengthProps) {
  const t = useTranslations("onboarding");
  const checks = checkPassword(value);

  const items: Array<{ key: keyof typeof checks; label: string }> = [
    { key: "length", label: t("req_length") },
    { key: "letter", label: t("req_letter") },
    { key: "number", label: t("req_number") },
    { key: "symbol", label: t("req_symbol") },
  ];

  return (
    <div className="mt-2">
      <p className="text-[12px] text-[#828282] mb-1.5">
        {t("requirements_title")}
      </p>
      <ul className="space-y-1">
        {items.map(({ key, label }) => {
          const ok = checks[key];
          return (
            <li
              key={key}
              className={`flex items-center gap-2 text-[12px] transition-colors duration-150 ${
                ok ? "text-[#8CD1B2]" : "text-[#828282]"
              }`}
            >
              {ok ? (
                <Check className="size-3.5" strokeWidth={2.5} />
              ) : (
                <Circle className="size-3.5" strokeWidth={1.5} />
              )}
              <span>{label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
