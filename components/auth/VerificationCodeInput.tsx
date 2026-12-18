"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  type ClipboardEvent,
  type KeyboardEvent,
} from "react";
import {
  VERIFICATION_CODE_LENGTH,
  formatVerificationDigitLabel,
  isCompleteVerificationCode,
  normalizeVerificationCodeDigits,
  normalizeVerificationDigitsFromPaste,
  verificationCodeDigitsFromValue,
} from "@/lib/auth/verification-code-input";

export type VerificationCodeInputLabels = {
  /** Accessible name for the digit group. */
  groupLabel: string;
  /** Template with `{n}` and `{total}`, e.g. "Digit {n} of {total}". */
  digitLabel: string;
};

export type VerificationCodeInputProps = {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  /** Fires once when the value becomes a complete 6-digit code. */
  onComplete?: (value: string) => void;
  labels: VerificationCodeInputLabels;
  disabled?: boolean;
  hasError?: boolean;
  autoFocus?: boolean;
  className?: string;
  describedBy?: string;
};

/**
 * Premium 6-digit segmented verification code input.
 * Shared across passwordless login, TOTP verify, and authenticator enrollment.
 */
export function VerificationCodeInput({
  id,
  value,
  onChange,
  onComplete,
  labels,
  disabled = false,
  hasError = false,
  autoFocus = false,
  className = "",
  describedBy,
}: VerificationCodeInputProps) {
  const reactId = useId();
  const groupId = id ?? `verification-code-${reactId}`;
  const digits = verificationCodeDigitsFromValue(value);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const completedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isCompleteVerificationCode(value)) {
      completedRef.current = null;
      return;
    }
    if (completedRef.current === value) return;
    completedRef.current = value;
    onComplete?.(value);
  }, [value, onComplete]);

  useEffect(() => {
    if (!autoFocus || disabled) return;
    inputRefs.current[0]?.focus();
  }, [autoFocus, disabled]);

  const emitDigits = useCallback(
    (nextDigits: string[]) => {
      onChange(nextDigits.join(""));
    },
    [onChange],
  );

  const updateDigit = useCallback(
    (index: number, raw: string) => {
      const cleaned = normalizeVerificationCodeDigits(raw);
      if (cleaned.length > 1) {
        // Mobile autofill / multi-char insert into one box.
        const next = normalizeVerificationDigitsFromPaste(cleaned);
        emitDigits(next);
        const focusAt = Math.min(
          Math.max(next.filter(Boolean).length, 1) - 1,
          VERIFICATION_CODE_LENGTH - 1,
        );
        requestAnimationFrame(() => inputRefs.current[focusAt]?.focus());
        return;
      }
      const digit = cleaned.slice(-1);
      const next = [...digits];
      next[index] = digit;
      emitDigits(next);
      if (digit && index < VERIFICATION_CODE_LENGTH - 1) {
        requestAnimationFrame(() => inputRefs.current[index + 1]?.focus());
      }
    },
    [digits, emitDigits],
  );

  const handlePaste = useCallback(
    (e: ClipboardEvent<HTMLInputElement>) => {
      const pasted = e.clipboardData.getData("text");
      const next = normalizeVerificationDigitsFromPaste(pasted);
      if (!next.some(Boolean)) return;
      e.preventDefault();
      emitDigits(next);
      const focusAt = Math.min(
        Math.max(next.filter(Boolean).length, 1) - 1,
        VERIFICATION_CODE_LENGTH - 1,
      );
      requestAnimationFrame(() => inputRefs.current[focusAt]?.focus());
    },
    [emitDigits],
  );

  const handleKeyDown = useCallback(
    (index: number, e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Backspace") {
        if (digits[index]) {
          const next = [...digits];
          next[index] = "";
          emitDigits(next);
          e.preventDefault();
          return;
        }
        if (index > 0) {
          e.preventDefault();
          const next = [...digits];
          next[index - 1] = "";
          emitDigits(next);
          inputRefs.current[index - 1]?.focus();
        }
        return;
      }
      if (e.key === "ArrowLeft" && index > 0) {
        e.preventDefault();
        inputRefs.current[index - 1]?.focus();
        return;
      }
      if (e.key === "ArrowRight" && index < VERIFICATION_CODE_LENGTH - 1) {
        e.preventDefault();
        inputRefs.current[index + 1]?.focus();
        return;
      }
      if (e.key === "Home") {
        e.preventDefault();
        inputRefs.current[0]?.focus();
        return;
      }
      if (e.key === "End") {
        e.preventDefault();
        inputRefs.current[VERIFICATION_CODE_LENGTH - 1]?.focus();
      }
    },
    [digits, emitDigits],
  );

  const boxBase =
    "h-12 w-10 sm:h-14 sm:w-12 rounded-xl border bg-white text-center text-lg font-semibold text-gray-900 transition outline-none disabled:cursor-not-allowed disabled:opacity-60";
  const boxIdle = "border-gray-200 focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/35";
  const boxError =
    "border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200";

  return (
    <div
      role="group"
      id={groupId}
      aria-label={labels.groupLabel}
      aria-describedby={describedBy}
      className={`flex justify-center gap-2 sm:gap-3 ${className}`.trim()}
    >
      {digits.map((digit, index) => (
        <input
          key={`${groupId}-${index}`}
          ref={(el) => {
            inputRefs.current[index] = el;
          }}
          id={index === 0 ? `${groupId}-0` : undefined}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          name={index === 0 ? "one-time-code" : undefined}
          maxLength={index === 0 ? VERIFICATION_CODE_LENGTH : 1}
          value={digit}
          disabled={disabled}
          aria-invalid={hasError || undefined}
          aria-label={formatVerificationDigitLabel(labels.digitLabel, index + 1)}
          onChange={(e) => updateDigit(index, e.target.value)}
          onPaste={handlePaste}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onFocus={(e) => e.target.select()}
          className={`${boxBase} ${hasError ? boxError : boxIdle}`}
        />
      ))}
    </div>
  );
}
