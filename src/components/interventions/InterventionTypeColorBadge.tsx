import { INTERVENTION_COLOR_TOKENS } from "@/lib/interventions/colors";
import type { InterventionColor } from "@/types";

type Props = {
  color: InterventionColor;
  label: string;
  size?: "sm" | "md";
  archived?: boolean;
};

export function InterventionTypeColorBadge({ color, label, size = "md", archived }: Props) {
  const tokens = archived ? INTERVENTION_COLOR_TOKENS.gray : INTERVENTION_COLOR_TOKENS[color];
  const padding = size === "sm" ? "px-2 py-0.5" : "px-2.5 py-1";
  const fontSize = size === "sm" ? "text-[10px]" : "text-xs";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full ${padding} ${fontSize} font-medium`}
      style={{
        backgroundColor: tokens.background,
        color: tokens.foreground,
        border: `0.5px solid ${tokens.border}`,
      }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full"
        style={{ backgroundColor: tokens.border }}
        aria-hidden
      />
      {label}
    </span>
  );
}
