import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, FileSpreadsheet, Loader2, Send } from 'lucide-react';

export interface ExportMenuProps {
  /** Download a CSV file with the current leads. */
  onExportCsv: () => void;
  /** Download an Excel workbook (optional extra item). */
  onExportExcel?: () => void;
  /** Send the current leads to Pulse Flow (the sender platform). */
  onSendToPulseFlow: () => void;
  /** True while a send to Pulse Flow is in flight. */
  sending?: boolean;
  /** Disable the whole menu (e.g. no leads yet). */
  disabled?: boolean;
  /** Button label. */
  label?: string;
  /** Compact styling for tight toolbars (history rows). */
  compact?: boolean;
}

/**
 * Export dropdown: Export CSV / Export Excel / Send to Pulse Flow.
 * Closes on outside click or Escape. The "Send" item shows a spinner while
 * the import is running.
 */
export function ExportMenu({
  onExportCsv,
  onExportExcel,
  onSendToPulseFlow,
  sending = false,
  disabled = false,
  label = 'Export',
  compact = false,
}: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const closeAndRun = (action: () => void) => {
    setOpen(false);
    action();
  };

  const buttonClass = compact
    ? 'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40'
    : 'inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-40';

  const itemClass =
    'flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50';

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={buttonClass}
      >
        {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
        {sending ? 'Sending…' : label}
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-1.5 w-56 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-1 shadow-xl"
        >
          <button
            type="button"
            role="menuitem"
            className={itemClass}
            onClick={() => closeAndRun(onExportCsv)}
          >
            <Download className="w-4 h-4 shrink-0 text-slate-400" />
            Export CSV
          </button>
          {onExportExcel && (
            <button
              type="button"
              role="menuitem"
              className={itemClass}
              onClick={() => closeAndRun(onExportExcel)}
            >
              <FileSpreadsheet className="w-4 h-4 shrink-0 text-slate-400" />
              Export Excel (.xlsx)
            </button>
          )}
          <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
          <button
            type="button"
            role="menuitem"
            disabled={sending}
            className={itemClass}
            onClick={() => closeAndRun(onSendToPulseFlow)}
          >
            {sending ? (
              <Loader2 className="w-4 h-4 shrink-0 animate-spin text-[#5B3DF5]" />
            ) : (
              <Send className="w-4 h-4 shrink-0 text-[#5B3DF5]" />
            )}
            Send to Pulse Flow
            <span className="ml-auto text-[10px] font-normal text-slate-400">Sender</span>
          </button>
        </div>
      )}
    </div>
  );
}
