import type { LucideIcon } from "lucide-react";

interface AdminKpiCardProps {
  icon: LucideIcon;
  label: string;
  value: string | number;
  unit?: string;
}

export function AdminKpiCard({ icon: Icon, label, value, unit }: AdminKpiCardProps) {
  return (
    <div className="rounded-xl border border-[#E0E0E0] bg-white p-5">
      <div className="size-9 rounded-lg bg-[#BDE5D3] flex items-center justify-center">
        <Icon className="size-5 text-[#1C2F3C]" strokeWidth={1.75} />
      </div>
      <div className="mt-3 flex items-baseline gap-1">
        <span className="text-[22px] font-semibold text-[#1C2F3C] leading-none">
          {value}
        </span>
        {unit && (
          <span className="text-[12px] text-[#828282]">{unit}</span>
        )}
      </div>
      <p className="mt-1 text-[12px] text-[#828282]">{label}</p>
    </div>
  );
}
