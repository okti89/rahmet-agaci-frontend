import * as Popover from '@radix-ui/react-popover';
import { format, isValid, parse, startOfToday } from 'date-fns';
import { tr as dateFnsTr } from 'date-fns/locale/tr';
import { Calendar, Clock, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DayPicker } from 'react-day-picker';
import { tr as dayPickerTr } from 'react-day-picker/locale/tr';
import { getFieldControlClass } from './field';

export interface DateTimePickerProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  disablePast?: boolean;
  error?: boolean;
  className?: string;
}

const HOURS = Array.from({ length: 24 }, (_, idx) => String(idx).padStart(2, '0'));
const MINUTES = ['00', '15', '30', '45'];
const QUICK_TIMES = ['12:00', '13:30', '17:00', '20:00'];

function parseLocalDateTime(value: string) {
  if (!value) return { date: undefined as Date | undefined, hour: '13', minute: '00' };
  const [datePart, timePart = '13:00'] = value.split('T');
  const parsedDate = parse(datePart, 'yyyy-MM-dd', new Date());
  const [rawHour = '13', rawMinute = '00'] = timePart.split(':');
  return {
    date: isValid(parsedDate) ? parsedDate : undefined,
    hour: rawHour.padStart(2, '0').slice(0, 2),
    minute: rawMinute.padStart(2, '0').slice(0, 2),
  };
}

function buildValue(date: Date, hour: string, minute: string) {
  return `${format(date, 'yyyy-MM-dd')}T${hour}:${minute}`;
}

export interface DatePickerProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  disablePast?: boolean;
  error?: boolean;
  className?: string;
}

export function DatePicker({
  id,
  value,
  onChange,
  placeholder = 'Tarih seçin',
  disabled = false,
  disablePast = true,
  error = false,
  className = '',
}: DatePickerProps) {
  const [open, setOpen] = useState(false);

  const selectedDate = useMemo(() => {
    if (!value) return undefined;
    const parsedDate = parse(value, 'yyyy-MM-dd', new Date());
    return isValid(parsedDate) ? parsedDate : undefined;
  }, [value]);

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
          className="z-50 max-h-[82dvh] w-[min(calc(100vw-2rem),340px)] overflow-y-auto rounded-[24px] border border-black/10 bg-white p-4 text-ink shadow-[0_20px_50px_rgba(14,21,14,0.14)]"
        >
          <div className="flex justify-center">
            <DayPicker
              mode="single"
              locale={dayPickerTr}
              weekStartsOn={1}
              selected={selectedDate}
              defaultMonth={selectedDate ?? startOfToday()}
              onSelect={(day) => {
                if (!day) return;
                onChange(format(day, 'yyyy-MM-dd'));
                setOpen(false);
              }}
              disabled={disablePast ? { before: startOfToday() } : undefined}
              className="rahmet-day-picker"
            />
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-black/8 pt-3">
            <button
              type="button"
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
              className="cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold text-[#4A534C] transition-colors hover:bg-canvas hover:text-ink"
            >
              Temizle
            </button>
            <button
              type="button"
              onClick={() => {
                onChange(format(startOfToday(), 'yyyy-MM-dd'));
                setOpen(false);
              }}
              className="cursor-pointer rounded-full bg-pine px-4 py-1.5 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C]"
            >
              Bugün
            </button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export interface TimePickerProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  error?: boolean;
  className?: string;
}

export function TimePicker({
  id,
  value,
  onChange,
  placeholder = 'Saat seçin',
  disabled = false,
  error = false,
  className = '',
}: TimePickerProps) {
  const [open, setOpen] = useState(false);

  const [selectedHour, selectedMinute] = useMemo(() => {
    if (!value || !value.includes(':')) return ['13', '00'];
    const [h = '13', m = '00'] = value.split(':');
    return [h.padStart(2, '0').slice(0, 2), m.padStart(2, '0').slice(0, 2)];
  }, [value]);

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
              <Clock className="size-4 shrink-0 text-pine" aria-hidden="true" />
              <span className={`truncate tabular-nums ${value ? 'font-medium text-ink' : 'text-[#5B645D]'}`}>
                {value || placeholder}
              </span>
            </span>
          </button>
        </Popover.Trigger>

        {value && !disabled && (
          <button
            type="button"
            aria-label="Saati temizle"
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
          className="z-50 max-h-[82dvh] w-[min(calc(100vw-2rem),260px)] overflow-y-auto rounded-[24px] border border-black/10 bg-white p-4 text-ink shadow-[0_20px_50px_rgba(14,21,14,0.14)]"
        >
          <div className="flex items-center gap-1.5 text-xs font-bold text-pine">
            <Clock className="size-3.5" aria-hidden="true" />
            <span>Saat Seçimi</span>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-center text-[11px] font-semibold text-[#4A534C]">
            <span>Saat</span>
            <span>Dakika</span>
          </div>

          <div className="mt-1.5 grid grid-cols-2 gap-1.5">
            <div className="flex max-h-40 flex-col gap-1 overflow-y-auto pr-1">
              {HOURS.map((hour) => {
                const active = value ? selectedHour === hour : hour === '13';
                return (
                  <button
                    key={hour}
                    type="button"
                    onClick={() => onChange(`${hour}:${selectedMinute}`)}
                    className={`cursor-pointer rounded-lg py-1.5 text-xs font-medium tabular-nums transition-colors ${
                      active
                        ? 'bg-pine font-bold text-lime-brand'
                        : 'bg-canvas/70 text-ink hover:bg-sage-card/65 hover:text-pine'
                    }`}
                  >
                    {hour}
                  </button>
                );
              })}
            </div>

            <div className="flex max-h-40 flex-col gap-1 overflow-y-auto pr-1">
              {MINUTES.map((minute) => {
                const active = value ? selectedMinute === minute : minute === '00';
                return (
                  <button
                    key={minute}
                    type="button"
                    onClick={() => onChange(`${selectedHour}:${minute}`)}
                    className={`cursor-pointer rounded-lg py-1.5 text-xs font-medium tabular-nums transition-colors ${
                      active
                        ? 'bg-pine font-bold text-lime-brand'
                        : 'bg-canvas/70 text-ink hover:bg-sage-card/65 hover:text-pine'
                    }`}
                  >
                    {minute}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-3">
            <p className="mb-1.5 text-[11px] font-semibold text-[#4A534C]">Hızlı Seçim</p>
            <div className="grid grid-cols-2 gap-1.5">
              {QUICK_TIMES.map((preset) => {
                const active = value === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      onChange(preset);
                      setOpen(false);
                    }}
                    className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors ${
                      active
                        ? 'border-pine bg-sage-card/80 text-pine'
                        : 'border-black/10 bg-canvas text-ink hover:border-pine/45'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-3.5 flex items-center justify-between border-t border-black/8 pt-3">
            <button
              type="button"
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
              className="cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold text-[#4A534C] transition-colors hover:bg-canvas hover:text-ink"
            >
              Temizle
            </button>
            <button
              type="button"
              onClick={() => {
                if (!value) onChange(`${selectedHour}:${selectedMinute}`);
                setOpen(false);
              }}
              className="cursor-pointer rounded-full bg-pine px-5 py-1.5 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C]"
            >
              Tamam
            </button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function DateTimePicker({
  id,
  value,
  onChange,
  placeholder = 'Tarih ve saat seçin',
  disabled = false,
  disablePast = true,
  error = false,
  className = '',
}: DateTimePickerProps) {
  const [open, setOpen] = useState(false);

  const parsed = useMemo(() => parseLocalDateTime(value), [value]);

  const formattedLabel = useMemo(() => {
    if (!parsed.date) return '';
    return `${format(parsed.date, 'd MMMM yyyy', { locale: dateFnsTr })} · ${parsed.hour}:${parsed.minute}`;
  }, [parsed]);

  function handleSelectDate(day: Date | undefined) {
    if (!day) return;
    onChange(buildValue(day, parsed.hour, parsed.minute));
  }

  function handleSelectHour(hour: string) {
    const baseDate = parsed.date ?? startOfToday();
    onChange(buildValue(baseDate, hour, parsed.minute));
  }

  function handleSelectMinute(minute: string) {
    const baseDate = parsed.date ?? startOfToday();
    onChange(buildValue(baseDate, parsed.hour, minute));
  }

  function handleQuickTime(preset: string) {
    const [hour, minute] = preset.split(':');
    const baseDate = parsed.date ?? startOfToday();
    onChange(buildValue(baseDate, hour, minute));
  }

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
            aria-label="Tarih ve saati temizle"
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
          className="z-50 max-h-[82dvh] w-[min(calc(100vw-2rem),530px)] overflow-y-auto rounded-[24px] border border-black/10 bg-white p-4 text-ink shadow-[0_20px_50px_rgba(14,21,14,0.14)]"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <div className="flex justify-center sm:border-r sm:border-black/8 sm:pr-4">
              <DayPicker
                mode="single"
                locale={dayPickerTr}
                weekStartsOn={1}
                selected={parsed.date}
                defaultMonth={parsed.date ?? startOfToday()}
                onSelect={handleSelectDate}
                disabled={disablePast ? { before: startOfToday() } : undefined}
                className="rahmet-day-picker"
              />
            </div>

            <div className="flex min-w-[165px] flex-1 flex-col justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-pine">
                  <Clock className="size-3.5" aria-hidden="true" />
                  <span>Saat Seçimi</span>
                </div>

                <div className="mt-2 grid grid-cols-2 gap-1.5 text-center text-[11px] font-semibold text-[#4A534C]">
                  <span>Saat</span>
                  <span>Dakika</span>
                </div>

                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  <div className="flex max-h-32 flex-col gap-1 overflow-y-auto pr-1 sm:max-h-44">
                    {HOURS.map((hour) => {
                      const active = value ? parsed.hour === hour : hour === '13';
                      return (
                        <button
                          key={hour}
                          type="button"
                          onClick={() => handleSelectHour(hour)}
                          className={`cursor-pointer rounded-lg py-1.5 text-xs font-medium tabular-nums transition-colors ${
                            active
                              ? 'bg-pine font-bold text-lime-brand'
                              : 'bg-canvas/70 text-ink hover:bg-sage-card/65 hover:text-pine'
                          }`}
                        >
                          {hour}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex max-h-32 flex-col gap-1 overflow-y-auto pr-1 sm:max-h-44">
                    {MINUTES.map((minute) => {
                      const active = value ? parsed.minute === minute : minute === '00';
                      return (
                        <button
                          key={minute}
                          type="button"
                          onClick={() => handleSelectMinute(minute)}
                          className={`cursor-pointer rounded-lg py-1.5 text-xs font-medium tabular-nums transition-colors ${
                            active
                              ? 'bg-pine font-bold text-lime-brand'
                              : 'bg-canvas/70 text-ink hover:bg-sage-card/65 hover:text-pine'
                          }`}
                        >
                          {minute}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-[11px] font-semibold text-[#4A534C]">Hızlı Seçim</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {QUICK_TIMES.map((preset) => {
                    const active = value ? `${parsed.hour}:${parsed.minute}` === preset : false;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => handleQuickTime(preset)}
                        className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors ${
                          active
                            ? 'border-pine bg-sage-card/80 text-pine'
                            : 'border-black/10 bg-canvas text-ink hover:border-pine/45'
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-black/8 pt-3">
            <button
              type="button"
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
              className="cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold text-[#4A534C] transition-colors hover:bg-canvas hover:text-ink"
            >
              Temizle
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="cursor-pointer rounded-full bg-pine px-5 py-2 font-display text-xs font-bold text-lime-brand transition-colors hover:bg-[#00352C]"
            >
              Tamam
            </button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
