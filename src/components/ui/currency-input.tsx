"use client";

import { useCallback, useRef, type ChangeEvent, type InputHTMLAttributes } from "react";

export function formatCurrencyInputDisplay(raw: number | string | null | undefined): string {
  if (raw === null || raw === undefined || raw === "") return "";
  const digits = String(raw).replace(/[^0-9]/g, "");
  if (!digits) return "";
  const num = Number(digits);
  if (!Number.isFinite(num)) return "";
  return num.toLocaleString("en-US");
}

export function parseCurrencyInputDigits(formatted: string): string {
  return formatted.replace(/[^0-9]/g, "");
}

export interface CurrencyInputProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "value" | "onChange"
> {
  value: number | string;
  onValueChange: (cleanNumericString: string, numericValue: number) => void;
  suffix?: string;
}

export function CurrencyInput({
  value,
  onValueChange,
  suffix = "đ",
  className = "",
  ...rest
}: CurrencyInputProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const formatted = formatCurrencyInputDisplay(value);

  const handleChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const el = e.target;
      const rawVal = el.value;
      const cursor = el.selectionStart ?? rawVal.length;
      const digitsBeforeCursor = rawVal.slice(0, cursor).replace(/[^0-9]/g, "").length;

      const cleanDigits = parseCurrencyInputDigits(rawVal);
      const numericValue = cleanDigits ? Number(cleanDigits) : 0;
      const nextFormatted = formatCurrencyInputDisplay(cleanDigits);

      onValueChange(cleanDigits, numericValue);

      requestAnimationFrame(() => {
        const node = inputRef.current;
        if (!node || document.activeElement !== node) return;
        let seen = 0;
        let targetPos = nextFormatted.length;
        for (let i = 0; i < nextFormatted.length; i++) {
          if (/[0-9]/.test(nextFormatted[i]!)) {
            seen++;
          }
          if (seen >= digitsBeforeCursor) {
            targetPos = digitsBeforeCursor === 0 ? 0 : i + 1;
            break;
          }
        }
        try {
          node.setSelectionRange(targetPos, targetPos);
        } catch {
          // ignore selection issues on unsupported browsers
        }
      });
    },
    [onValueChange],
  );

  return (
    <div className="relative flex items-center">
      <input
        {...rest}
        ref={inputRef}
        type="text"
        inputMode="numeric"
        value={formatted}
        onChange={handleChange}
        className={`rounded-none tabular-nums ${suffix ? "pr-9" : ""} ${className}`}
      />
      {suffix ? (
        <span className="pointer-events-none absolute right-3 text-xs text-muted-foreground">
          {suffix}
        </span>
      ) : null}
    </div>
  );
}
