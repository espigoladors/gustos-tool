import type { InterventionColor } from "@/types";

export type ColorTokens = {
  background: string;
  foreground: string;
  border: string;
  label: string;
};

export const INTERVENTION_COLOR_TOKENS: Record<InterventionColor, ColorTokens> = {
  green:  { background: "#BDE5D3", foreground: "#1C2F3C", border: "#8CD1B2", label: "Verde" },
  yellow: { background: "#FFF5D6", foreground: "#1C2F3C", border: "#F5E3AE", label: "Amarillo" },
  blue:   { background: "#D6E4F5", foreground: "#1C2F3C", border: "#A8C5E8", label: "Azul" },
  pink:   { background: "#F5D6E0", foreground: "#1C2F3C", border: "#E8A8BC", label: "Rosa" },
  purple: { background: "#E0D6F5", foreground: "#1C2F3C", border: "#C5A8E8", label: "Morado" },
  orange: { background: "#F5DDC9", foreground: "#1C2F3C", border: "#E8BC8A", label: "Naranja" },
  teal:   { background: "#C9F0E9", foreground: "#1C2F3C", border: "#8AE0D0", label: "Turquesa" },
  gray:   { background: "#E5E7EB", foreground: "#828282", border: "#BDBDBD", label: "Gris" },
};

export const INTERVENTION_COLORS_ORDER: InterventionColor[] = [
  "green", "yellow", "blue", "pink", "purple", "orange", "teal", "gray",
];
