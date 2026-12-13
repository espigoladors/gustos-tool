// Formatea números usando la convención española (coma decimal, punto de miles)
export function formatNumberReport(n: number, decimals = 1): string {
  return new Intl.NumberFormat("es-ES", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n);
}
