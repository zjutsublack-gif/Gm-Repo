import React, { useMemo, useState } from 'react';
import { X, Download, Plus } from 'lucide-react';

interface KeywordGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInsertKeywords: (keywords: string[]) => void;
}

const NICHE_PRESETS: Record<string, string[]> = {
  'Home Services': ['roofing', 'plumbing', 'hvac', 'electrician', 'landscaping'],
  'Medical & Dental': ['dentist', 'orthodontist', 'chiropractor', 'dermatologist', 'med spa'],
  'Legal & Finance': ['personal injury lawyer', 'family law attorney', 'accountant', 'CPA', 'tax advisor'],
  'Local Hospitality': ['coffee shop', 'bakery', 'italian restaurant', 'steakhouse', 'gym'],
};

const CITY_PRESETS: Record<string, string[]> = {
  'Texas Metro': ['Austin TX', 'Dallas TX', 'Houston TX', 'San Antonio TX', 'Fort Worth TX'],
  'California Metro': ['Los Angeles CA', 'San Diego CA', 'San Jose CA', 'San Francisco CA'],
  'Florida Metro': ['Miami FL', 'Orlando FL', 'Tampa FL', 'Jacksonville FL'],
  'Northeast': ['New York NY', 'Boston MA', 'Philadelphia PA', 'Newark NJ'],
};

export const KeywordGeneratorModal: React.FC<KeywordGeneratorModalProps> = ({
  isOpen,
  onClose,
  onInsertKeywords,
}) => {
  const [nichesText, setNichesText] = useState('roofing\nplumbing\nhvac');
  const [locationsText, setLocationsText] = useState('Austin TX\nDallas TX\nHouston TX');

  const generated = useMemo(() => {
    const niches = nichesText
      .split(/\r?\n|,/)
      .map((s) => s.trim())
      .filter(Boolean);
    const locations = locationsText
      .split(/\r?\n|,/)
      .map((s) => s.trim())
      .filter(Boolean);

    const out: string[] = [];
    for (const niche of niches) {
      if (locations.length === 0) {
        out.push(niche);
      } else {
        for (const loc of locations) {
          out.push(`${niche} in ${loc}`);
        }
      }
    }
    return [...new Set(out)];
  }, [nichesText, locationsText]);

  if (!isOpen) return null;

  const handleDownloadTxt = () => {
    if (generated.length === 0) return;
    const blob = new Blob([generated.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'generated-keywords.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        className="w-full max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Bulk Keyword Generator
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Combine business niches with target cities or ZIP codes into ready-to-scrape queries.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close keyword generator"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Niches Column */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Business Niches / Categories
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {Object.keys(NICHE_PRESETS).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setNichesText(NICHE_PRESETS[preset].join('\n'))}
                      className="text-[11px] font-medium text-[#5B3DF5] dark:text-indigo-400 hover:underline"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                rows={6}
                value={nichesText}
                onChange={(e) => setNichesText(e.target.value)}
                placeholder="One category per line..."
                className="w-full p-3 text-xs font-mono-tabular rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F5F7] dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#5B3DF5]"
              />
            </div>

            {/* Locations Column */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Cities, States, or ZIP Codes
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {Object.keys(CITY_PRESETS).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setLocationsText(CITY_PRESETS[preset].join('\n'))}
                      className="text-[11px] font-medium text-[#5B3DF5] dark:text-indigo-400 hover:underline"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                rows={6}
                value={locationsText}
                onChange={(e) => setLocationsText(e.target.value)}
                placeholder="One city or ZIP per line..."
                className="w-full p-3 text-xs font-mono-tabular rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F5F7] dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#5B3DF5]"
              />
            </div>
          </div>

          {/* Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Generated Queries Preview
              </span>
              <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                {generated.length} total queries
              </span>
            </div>
            <div className="max-h-36 overflow-y-auto p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F5F7] dark:bg-slate-950 text-xs font-mono-tabular text-slate-600 dark:text-slate-300">
              {generated.length === 0 ? (
                <span className="text-slate-400">Enter niches and locations above to preview combinations.</span>
              ) : (
                generated.join(', ')
              )}
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-end gap-3 bg-[#F7F8FA] dark:bg-slate-950/50">
          <button
            type="button"
            onClick={handleDownloadTxt}
            disabled={generated.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            Download .TXT
          </button>
          <button
            type="button"
            onClick={() => {
              onInsertKeywords(generated);
              onClose();
            }}
            disabled={generated.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-[#111116] dark:bg-[#5B3DF5] text-white hover:opacity-90 disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5" />
            Use in Scraper ({generated.length})
          </button>
        </div>
      </div>
    </div>
  );
};
