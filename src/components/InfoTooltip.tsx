import React from 'react';
import { HelpCircle } from 'lucide-react';

interface InfoTooltipProps {
  text: string;
  align?: 'left' | 'right' | 'center';
}

export const InfoTooltip: React.FC<InfoTooltipProps> = ({
  text,
  align = 'right',
}) => {
  const positionClass =
    align === 'left'
      ? 'left-0'
      : align === 'center'
        ? 'left-1/2 -translate-x-1/2'
        : 'right-0';

  return (
    <span className="relative inline-flex items-center group align-middle">
      <button
        type="button"
        tabIndex={0}
        aria-label={text}
        className="inline-flex items-center justify-center rounded-full text-slate-400 hover:text-blue-600 focus:text-blue-600 focus:outline-none transition-colors cursor-help"
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>
      <span
        role="tooltip"
        className={`pointer-events-none absolute top-full mt-1.5 z-50 w-60 rounded-xl bg-slate-900 px-3 py-2 text-[11px] font-normal normal-case tracking-normal leading-relaxed text-slate-100 shadow-xl opacity-0 scale-95 transition-all duration-150 group-hover:opacity-100 group-hover:scale-100 group-focus-within:opacity-100 group-focus-within:scale-100 text-left ${positionClass}`}
      >
        {text}
      </span>
    </span>
  );
};
