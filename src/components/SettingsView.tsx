import React from 'react';
import { Sun, Moon, RotateCcw } from 'lucide-react';
import type { ScraperSettings } from '../types/lead';
import { ALL_COLUMNS } from '../lib/columns';
import { DEFAULT_SETTINGS } from '../lib/storage';

interface SettingsViewProps {
  settings: ScraperSettings;
  onChange: (next: ScraperSettings) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ settings, onChange }) => {
  const selectedFields = settings.customExportFields;

  const toggleField = (key: string) => {
    const allKeys = ALL_COLUMNS.map((c) => String(c.key));
    const current = selectedFields && selectedFields.length > 0 ? selectedFields : allKeys;
    const exists = current.includes(key);
    const next = exists ? current.filter((k) => k !== key) : [...current, key];
    onChange({ ...settings, customExportFields: next });
  };

  return (
    <div className="space-y-5 max-w-4xl">
      {/* Scraping Behavior */}
      <section className="border border-slate-200/80 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 p-6 space-y-5">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Scraping Engine Configuration
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Control crawl depth, rate-limit pacing, and category filtering.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Page Delay (ms)
            </label>
            <input
              type="number"
              min={300}
              max={10000}
              step={100}
              value={settings.delayMs}
              onChange={(e) =>
                onChange({ ...settings, delayMs: Math.max(300, Number(e.target.value) || 900) })
              }
              className="w-full px-3 py-2 text-xs font-mono-tabular rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F5F7] dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#5B3DF5]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Max Pages per Grid Cell
            </label>
            <input
              type="number"
              min={1}
              max={100}
              value={settings.maxPagesPerGrid}
              onChange={(e) =>
                onChange({
                  ...settings,
                  maxPagesPerGrid: Math.min(100, Math.max(1, Number(e.target.value) || 50)),
                })
              }
              className="w-full px-3 py-2 text-xs font-mono-tabular rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F5F7] dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#5B3DF5]"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-3">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.exactCategoryMatch}
              onChange={(e) => onChange({ ...settings, exactCategoryMatch: e.target.checked })}
              className="rounded border-slate-300 dark:border-slate-700 accent-[#5B3DF5]"
            />
            <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
              Filter results by category keyword
            </span>
          </label>

          {settings.exactCategoryMatch && (
            <input
              type="text"
              value={settings.exactCategoryText}
              onChange={(e) => onChange({ ...settings, exactCategoryText: e.target.value })}
              placeholder="e.g. Roofing contractor"
              className="w-full max-w-md px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F5F7] dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#5B3DF5]"
            />
          )}
        </div>
      </section>

      {/* Appearance */}
      <section className="border border-slate-200/80 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 p-6 flex items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Appearance</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Switch between crisp light canvas and dark workspace.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F4F5F7] dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800">
          <button
            type="button"
            onClick={() => onChange({ ...settings, theme: 'light' })}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
              settings.theme === 'light'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            Light
          </button>
          <button
            type="button"
            onClick={() => onChange({ ...settings, theme: 'dark' })}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
              settings.theme === 'dark'
                ? 'bg-[#111116] text-slate-100'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            Dark
          </button>
        </div>
      </section>

      {/* Export Filters & Custom Columns */}
      <section className="border border-slate-200/80 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Export Filters & Columns
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Customize which rows and fields are included in CSV, Excel, and Sheets exports.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onChange({
                ...settings,
                exportOnlyNoWebsite: false,
                exportOnlyNotClaimed: false,
                customExportFields: null,
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Export Defaults
          </button>
        </div>

        <div className="flex flex-wrap gap-6">
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.exportOnlyNoWebsite}
              onChange={(e) => onChange({ ...settings, exportOnlyNoWebsite: e.target.checked })}
              className="rounded border-slate-300 dark:border-slate-700 accent-[#5B3DF5]"
            />
            <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
              Export only businesses without a website
            </span>
          </label>

          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.exportOnlyNotClaimed}
              onChange={(e) => onChange({ ...settings, exportOnlyNotClaimed: e.target.checked })}
              className="rounded border-slate-300 dark:border-slate-700 accent-[#5B3DF5]"
            />
            <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
              Export only unclaimed GMB listings
            </span>
          </label>
        </div>

        <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Exported Columns ({selectedFields ? selectedFields.length : ALL_COLUMNS.length} / {ALL_COLUMNS.length})
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onChange({ ...settings, customExportFields: null })}
                className="text-[#5B3DF5] dark:text-indigo-400 hover:underline font-medium"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...settings,
                    customExportFields: [
                      'name',
                      'firstCategory',
                      'phoneStandardFormat',
                      'email1',
                      'website',
                      'fullAddress',
                      'averageRating',
                      'reviewsCount',
                      'localSeoScore',
                    ],
                  })
                }
                className="text-slate-600 dark:text-slate-400 hover:underline"
              >
                Essential Only
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-64 overflow-y-auto p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-[#F7F8FA] dark:bg-slate-950">
            {ALL_COLUMNS.map((col) => {
              const checked = !selectedFields || selectedFields.includes(String(col.key));
              return (
                <label
                  key={String(col.key)}
                  className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer truncate"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleField(String(col.key))}
                    className="rounded border-slate-300 dark:border-slate-700 accent-[#5B3DF5] shrink-0"
                  />
                  <span className="truncate">{col.label}</span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={() => onChange({ ...DEFAULT_SETTINGS, theme: settings.theme })}
            className="text-xs text-slate-500 hover:text-[#5B3DF5]"
          >
            Restore all default settings
          </button>
        </div>
      </section>
    </div>
  );
};
