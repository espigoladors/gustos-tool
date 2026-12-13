"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { formatNumberEu, parseDecimalEu } from "@/lib/utils/format-numbers";

type NumericInputProps = Omit<
  React.ComponentProps<"input">,
  "value" | "onChange" | "type" | "inputMode"
> & {
  value: number | null | undefined;
  onChange: (value: number) => void;
  decimals?: number;
  min?: number;
};

/**
 * Input controlado para cantidades decimales en formato europeo.
 * Acepta tanto coma como punto como separador decimal mientras se escribe;
 * en blur formatea como `1.234,56`. Valor expuesto siempre como `number` (NaN → 0).
 */
export function NumericInput({
  value,
  onChange,
  decimals = 3,
  min = 0,
  onBlur,
  onFocus,
  ...rest
}: NumericInputProps) {
  const [draft, setDraft] = React.useState<string>(() =>
    value === null || value === undefined || value === 0 || Number.isNaN(value)
      ? ""
      : formatNumberEu(value, decimals),
  );
  const focusedRef = React.useRef(false);

  React.useEffect(() => {
    if (focusedRef.current) return;
    if (value === null || value === undefined || Number.isNaN(value) || value === 0) {
      setDraft("");
      return;
    }
    setDraft(formatNumberEu(value, decimals));
  }, [value, decimals]);

  return (
    <Input
      {...rest}
      type="text"
      inputMode="decimal"
      value={draft}
      onFocus={(e) => {
        focusedRef.current = true;
        if (value !== null && value !== undefined && value !== 0 && !Number.isNaN(value)) {
          setDraft(String(value).replace(".", ","));
        } else {
          setDraft("");
        }
        onFocus?.(e);
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        const parsed = parseDecimalEu(raw);
        if (Number.isNaN(parsed)) {
          onChange(0);
          return;
        }
        if (min !== undefined && parsed < min) {
          onChange(min);
          return;
        }
        onChange(parsed);
      }}
      onBlur={(e) => {
        focusedRef.current = false;
        const parsed = parseDecimalEu(draft);
        if (Number.isNaN(parsed) || draft.trim() === "") {
          setDraft("");
          onChange(0);
        } else {
          const final = min !== undefined && parsed < min ? min : parsed;
          setDraft(formatNumberEu(final, decimals));
          onChange(final);
        }
        onBlur?.(e);
      }}
    />
  );
}
