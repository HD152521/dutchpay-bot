"use client";

import { useLayoutEffect, useRef, type InputHTMLAttributes } from "react";
import { formatNumber, parseDigits } from "@/lib/format";

interface AmountInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> {
  value: number;
  onValueChange: (value: number) => void;
  /** 0을 빈 칸으로 보여줄지 */
  emptyWhenZero?: boolean;
  suffix?: string;
  inputClassName?: string;
}

/** 숫자만 입력받고 천 단위 쉼표를 넣어주는 금액 입력칸 (커서 위치 유지) */
export function AmountInput({
  value,
  onValueChange,
  emptyWhenZero = true,
  suffix = "원",
  className = "",
  inputClassName = "",
  ...rest
}: AmountInputProps) {
  const innerRef = useRef<HTMLInputElement | null>(null);
  const caretDigits = useRef<number | null>(null);
  const display = value === 0 && emptyWhenZero ? "" : formatNumber(value);

  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el || caretDigits.current === null || document.activeElement !== el) return;
    let digitsSeen = 0;
    let pos = 0;
    const target = caretDigits.current;
    while (pos < display.length && digitsSeen < target) {
      if (/\d/.test(display[pos])) digitsSeen++;
      pos++;
    }
    el.setSelectionRange(pos, pos);
    caretDigits.current = null;
  }, [display]);

  return (
    <div className={`relative flex items-center ${className}`}>
      <input
        {...rest}
        ref={innerRef}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        enterKeyHint={rest.enterKeyHint ?? "done"}
        value={display}
        onChange={(e) => {
          const el = e.target;
          const caret = el.selectionStart ?? el.value.length;
          const before = el.value.slice(0, caret).replace(/\D/g, "").replace(/^0+/, "");
          caretDigits.current = before.length;
          onValueChange(parseDigits(el.value));
        }}
        className={`tabular w-full outline-none ${suffix ? "pr-8" : ""} ${inputClassName}`}
      />
      {suffix && (
        <span className="pointer-events-none absolute right-0 text-sub" aria-hidden>
          {suffix}
        </span>
      )}
    </div>
  );
}
