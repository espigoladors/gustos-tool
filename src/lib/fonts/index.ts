import localFont from "next/font/local";

/**
 * Inter (variable, pesos 100–900, subconjunto latino) servida desde el propio
 * proyecto. Antes se cargaba con `next/font/google`, que descarga la fuente de
 * Google Fonts en cada compilación: si esa descarga fallaba, fallaba el build.
 *
 * El subconjunto latino cubre español, catalán, euskera e inglés. Un carácter
 * que no esté en él se pinta con la fuente sans-serif del sistema.
 *
 * Inter se distribuye bajo la SIL Open Font License 1.1.
 */
export const inter = localFont({
  src: "./inter-latin-variable.woff2",
  variable: "--font-inter",
  weight: "100 900",
  style: "normal",
  display: "swap",
});
