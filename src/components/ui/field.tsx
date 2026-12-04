export const fieldControlClass =
  'min-h-11 w-full rounded-xl border border-black/15 bg-white py-2.5 text-sm text-ink placeholder:text-[#5B645D] transition-colors hover:border-pine/45 focus:border-pine focus:outline-2 focus:outline-offset-1 focus:outline-pine/70 disabled:cursor-not-allowed disabled:bg-canvas/70 disabled:opacity-65';

export const fieldErrorBorderClass =
  'border-red-600/70 hover:border-red-600 focus:border-red-700 focus:outline-red-600/50';

export function getFieldControlClass({
  error = false,
  hasLeftIcon = false,
  hasRightSlot = false,
  className = '',
}: {
  error?: boolean;
  hasLeftIcon?: boolean;
  hasRightSlot?: boolean;
  className?: string;
} = {}) {
  const padding = `${hasLeftIcon ? 'pl-10' : 'pl-4'} ${hasRightSlot ? 'pr-11' : 'pr-4'}`;
  return [fieldControlClass, padding, error ? fieldErrorBorderClass : '', className].filter(Boolean).join(' ');
}
