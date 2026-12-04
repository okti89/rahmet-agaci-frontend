import * as Popover from '@radix-ui/react-popover';
import { format, isValid, parse, startOfToday } from 'date-fns';
import { tr as dateFnsTr } from 'date-fns/locale/tr';
import { Calendar, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DayPicker } from 'react-day-picker';
import { tr as dayPickerTr } from 'react-day-picker/locale/tr';
import { getFieldControlClass } from './field';

export interface DatePickerProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  startYear?: number;
  endYear?: number;
  error?: boolean;
  className?: string;
}

function parseIsoDate(value: string) {
  if (!value) return undefined;
  const parsed = parse(value, 'yyyy-MM-dd', new Date());
  return isValid(parsed) ? parsed : undefined;
}

export function DatePicker({
  id,
  value,
  onChange,
  placeholder = 'Tarih seçin',
  disabled = false,
  startYear = 1900,
  endYear = new Date().getFullYear(),
  error = false,
  className = '',
}: DatePickerProps) {
  const [open, setOpen] = useState(false);

  const selectedDate = useMemo(() => parseIsoDate(value), [value]);
  const formattedLabel = useMemo(() => {
    if (!selectedDate) return '';
    return format(selectedDate, 'd MMMM yyyy', { locale: dateFnsTr });
  }, [selectedDate]);

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <div className="relative">
        <Popover.Trigger asChild>
          <button
            id={id}
            type="button"
            disabled={disabled}
            className={getFieldControlClass({
              error,
              hasRightSlot: Boolean(value && !disabled),
              className: `flex cursor-pointer items-center justify-between gap-2 text-left ${className}`,
            })}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <Calendar className="size-4 shrink-0 text-pine" aria-hidden="true" />
              <span className={`truncate ${formattedLabel ? 'font-medium text-ink' : 'text-[#5B645D]'}`}>
                {formattedLabel || placeholder}
              </span>
            </span>
          </button>
        </Popover.Trigger>

        {value && !disabled && (
          <button
            type="button"
            aria-label="Tarihi temizle"
            onClick={() => onChange('')}
            className="absolute top-1/2 right-2.5 flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[#4A534C] transition-colors hover:bg-sage-card/65 hover:text-pine focus-visible:outline-2 focus-visible:outline-pine"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          collisionPadding={16}
          className="z-50 max-h-[82dvh] w-[min(calc(100vw-2rem),336px)] overflow-y-auto rounded-[24px] border border-black/10 bg-white p-4 text-ink shadow-[0_20px_50px_rgba(14,21,14,0.14)]"
        >
          <DayPicker
            mode="single"
            locale={dayPickerTr}
            weekStartsOn={1}
            captionLayout="dropdown"
            startMonth={new Date(startYear, 0)}
            endMonth={new Date(endYear, 11)}
            selected={selectedDate}
            defaultMonth={selectedDate ?? startOfToday()}
            disabled={{ after: startOfToday() }}
            onSelect={(day) => {
              if (!day) return;
              onChange(format(day, 'yyyy-MM-dd'));
              setOpen(false);
            }}
            className="rahmet-day-picker"
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
