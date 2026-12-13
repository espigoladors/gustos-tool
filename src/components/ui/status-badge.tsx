import { cn } from "@/lib/utils";

type StatusBadgeVariant =
  | "pending"    // yellow — invitation pendiente
  | "completed"  // green success — registro completado
  | "draft"      // warning amber — borrador
  | "tag"        // green light — etiqueta neutra (escuela, tipo cocina, etc.)
  | "inactive";  // gray — inactivo

interface StatusBadgeProps {
  variant?: StatusBadgeVariant;
  children: React.ReactNode;
  className?: string;
}

const variantStyles: Record<StatusBadgeVariant, string> = {
  pending:   "bg-gustos-yellow-light border border-gustos-yellow text-gustos-primary",
  completed: "bg-gustos-success/10 text-gustos-success",
  draft:     "bg-gustos-warning/15 text-gustos-warning",
  tag:       "bg-gustos-green-light text-gustos-primary",
  inactive:  "bg-gustos-gray-200 text-gustos-gray-500",
};

export function StatusBadge({
  variant = "tag",
  children,
  className,
}: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium leading-tight whitespace-nowrap",
        variantStyles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
