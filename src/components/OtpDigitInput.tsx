import React, { useRef, useEffect } from 'react';

interface OtpDigitInputProps {
  value: string;
  onChange: (nextCode: string) => void;
  onComplete?: (fullCode: string) => void;
  disabled?: boolean;
  hasError?: boolean;
  autoFocus?: boolean;
}

export const OtpDigitInput: React.FC<OtpDigitInputProps> = ({
  value,
  onChange,
  onComplete,
  disabled = false,
  hasError = false,
  autoFocus = true,
}) => {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || '');

  useEffect(() => {
    if (autoFocus && !disabled) {
      const timer = window.setTimeout(() => {
        inputRefs.current[0]?.focus();
      }, 40);
      return () => window.clearTimeout(timer);
    }
  }, [autoFocus, disabled]);

  const updateAt = (nextDigits: string[]) => {
    const joined = nextDigits.join('').slice(0, 6);
    onChange(joined);
    if (/^\d{6}$/.test(joined) && onComplete) {
      onComplete(joined);
    }
  };

  const handleChange = (idx: number, raw: string) => {
    if (disabled) return;
    const onlyDigits = raw.replace(/[^\d]/g, '');

    if (!onlyDigits) {
      const next = [...digits];
      next[idx] = '';
      updateAt(next);
      return;
    }

    if (onlyDigits.length > 1) {
      // Handles mobile SMS autofill or multi-character input
      const next = [...digits];
      for (let i = 0; i < onlyDigits.length && idx + i < 6; i++) {
        next[idx + i] = onlyDigits[i];
      }
      updateAt(next);
      const focusIdx = Math.min(5, idx + onlyDigits.length);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...digits];
    next[idx] = onlyDigits[0];
    updateAt(next);

    if (idx < 5) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;
    if (e.key === 'Backspace') {
      if (!digits[idx] && idx > 0) {
        e.preventDefault();
        const next = [...digits];
        next[idx - 1] = '';
        updateAt(next);
        inputRefs.current[idx - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      e.preventDefault();
      inputRefs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowRight' && idx < 5) {
      e.preventDefault();
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    if (disabled) return;
    const pasted = e.clipboardData.getData('text').replace(/[^\d]/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = Array.from({ length: 6 }, (_, i) => pasted[i] || '');
    updateAt(next);
    const focusIdx = Math.min(5, Math.max(0, pasted.length - 1));
    inputRefs.current[focusIdx]?.focus();
  };

  return (
    <div
      className="flex items-center justify-center gap-1.5 sm:gap-2.5 max-w-full"
      role="group"
      aria-label="6-digit OTP input"
    >
      {digits.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputRefs.current[idx] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={idx === 0 ? 'one-time-code' : 'off'}
          maxLength={6}
          disabled={disabled}
          aria-label={`OTP digit ${idx + 1}`}
          value={digit}
          onChange={(e) => handleChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={handlePaste}
          onFocus={(e) => e.currentTarget.select()}
          className={`w-10 h-12 sm:w-12 sm:h-14 rounded-xl border-2 text-center text-lg sm:text-2xl font-black transition-all bg-tm-bg text-tm-text focus:outline-none disabled:opacity-60 ${
            hasError
              ? 'border-red-500 ring-2 ring-red-500/20'
              : digit
              ? 'border-tm-accent bg-tm-surface shadow-sm'
              : 'border-tm-border focus:border-tm-accent focus:ring-2 focus:ring-tm-accent/20'
          }`}
        />
      ))}
    </div>
  );
};
