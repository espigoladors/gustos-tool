"use client";

import { openCookiePreferences } from "@/lib/cookies/consent";

interface CookiePreferencesButtonProps {
  label: string;
}

export function CookiePreferencesButton({
  label,
}: CookiePreferencesButtonProps) {
  return (
    <button
      type="button"
      onClick={openCookiePreferences}
      className="inline-flex items-center gap-2 bg-[#1C2F3C] hover:bg-[#365B73] text-white text-[13px] font-semibold rounded-lg px-4 py-2 transition-colors"
    >
      {label}
    </button>
  );
}
