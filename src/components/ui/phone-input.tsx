import { Phone } from 'lucide-react';
import { type FocusEvent } from 'react';
import { formatTurkishPhone, TURKISH_PHONE_FORMATTED_LENGTH } from '../../lib/phone';
import { getFieldControlClass } from './field';

export interface PhoneInputProps {
  id: string;
  name?: string;
  value: string;
  onChange: (formatted: string) => void;
  error?: boolean;
  disabled?: boolean;
  required?: boolean;
  autoComplete?: string;
  placeholder?: string;
  className?: string;
  withIcon?: boolean;
}

export function PhoneInput({
  id,
  name,
  value,
  onChange,
  error = false,
  disabled = false,
  required = false,
  autoComplete = 'tel',
  placeholder = '05XX XXX XX XX',
  className = '',
  withIcon = false,
}: PhoneInputProps) {
  function handleFocus() {
    if (!disabled && !value.trim()) {
      onChange('0');
    }
  }

  function handleBlur(event: FocusEvent<HTMLInputElement>) {
    const current = event.currentTarget.value.trim();
    if (!required && current === '0') {
      onChange('');
    }
  }

  const input = (
    <input
      id={id}
      name={name}
      type="tel"
      inputMode="numeric"
      autoComplete={autoComplete}
      disabled={disabled}
      required={required}
      minLength={TURKISH_PHONE_FORMATTED_LENGTH}
      maxLength={TURKISH_PHONE_FORMATTED_LENGTH}
      pattern="0[0-9]{3} [0-9]{3} [0-9]{2} [0-9]{2}"
      title="Başında 0 olacak şekilde 11 haneli telefon numarası girin (Örn. 0532 123 45 67)"
      value={value}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onChange={(e) => {
        const nextRaw = e.target.value;
        if (!nextRaw.trim()) {
          onChange('');
          return;
        }
        onChange(formatTurkishPhone(nextRaw));
      }}
      placeholder={placeholder}
      className={getFieldControlClass({ error, hasLeftIcon: withIcon, className: `tabular-nums ${className}` })}
    />
  );

  if (!withIcon) return input;

  return (
    <div className="relative">
      <Phone className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#4A534C]" aria-hidden="true" />
      {input}
    </div>
  );
}
