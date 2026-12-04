import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown } from 'lucide-react';
import { getFieldControlClass } from './field';

const EMPTY_SENTINEL = '__rahmet_empty__';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface FormSelectProps {
  id?: string;
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  emptyOptionLabel?: string;
  disabled?: boolean;
  error?: boolean;
  ariaLabel?: string;
  className?: string;
}

function encodeValue(val: string) {
  return val === '' ? EMPTY_SENTINEL : val;
}

function decodeValue(val: string) {
  return val === EMPTY_SENTINEL ? '' : val;
}

export function FormSelect({
  id,
  value,
  onValueChange,
  options,
  placeholder = 'Seçin...',
  emptyOptionLabel,
  disabled = false,
  error = false,
  ariaLabel,
  className = '',
}: FormSelectProps) {
  const hasValue = Boolean(value);

  return (
    <SelectPrimitive.Root
      value={value ? encodeValue(value) : ''}
      onValueChange={(next) => onValueChange(decodeValue(next))}
      disabled={disabled}
    >
      <SelectPrimitive.Trigger
        id={id}
        aria-label={ariaLabel}
        className={getFieldControlClass({
          error,
          className: `flex cursor-pointer items-center justify-between gap-2 text-left data-[placeholder]:text-[#5B645D] ${
            hasValue ? 'font-medium text-ink' : ''
          } ${className}`,
        })}
      >
        <SelectPrimitive.Value placeholder={placeholder} />
        <SelectPrimitive.Icon asChild>
          <ChevronDown className="size-4 shrink-0 text-[#4A534C]" aria-hidden="true" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>

      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={6}
          className="z-50 max-h-72 w-[var(--radix-select-trigger-width)] overflow-hidden rounded-2xl border border-black/10 bg-white p-1.5 text-ink shadow-[0_18px_40px_rgba(14,21,14,0.12)]"
        >
          <SelectPrimitive.Viewport className="max-h-68 overflow-y-auto p-0.5">
            {emptyOptionLabel && (
              <SelectPrimitive.Item
                value={EMPTY_SENTINEL}
                className="relative flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl py-2 pr-8 pl-3 text-sm text-[#4A534C] outline-none transition-colors select-none data-[highlighted]:bg-sage-card/65 data-[highlighted]:text-pine"
              >
                <SelectPrimitive.ItemText>{emptyOptionLabel}</SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator className="absolute right-2.5 flex items-center text-pine">
                  <Check className="size-4" aria-hidden="true" />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            )}

            {options.map((option) => (
              <SelectPrimitive.Item
                key={option.value}
                value={encodeValue(option.value)}
                disabled={option.disabled}
                className="relative flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl py-2 pr-8 pl-3 text-sm text-ink outline-none transition-colors select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-45 data-[highlighted]:bg-sage-card/65 data-[highlighted]:text-pine data-[state=checked]:font-semibold data-[state=checked]:text-pine"
              >
                <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator className="absolute right-2.5 flex items-center text-pine">
                  <Check className="size-4" aria-hidden="true" />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
