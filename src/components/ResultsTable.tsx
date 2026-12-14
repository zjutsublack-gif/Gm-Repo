import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import type { ScrapedLead } from '../types/lead';
import { ALL_COLUMNS, VIEW_PRESET_LABELS, type ColumnGroup } from '../lib/columns';

export type QuickFilter = 'all' | 'has_email' | 'no_website' | 'unclaimed' | 'low_seo';

interface ResultsTableProps {
  leads: ScrapedLead[];
  isScraping: boolean;
  onSelectLead: (lead: ScrapedLead) => void;
  onRunSampleKeywords: () => void;
  externalQuickFilter?: QuickFilter;
  filterNonce?: number;
  externalSearchQuery?: string;
  onExternalSearchChange?: (query: string) => void;
}

export const ResultsTable: React.FC<ResultsTableProps> = ({
  leads,
  isScraping,
  onSelectLead,
  onRunSampleKeywords,
  externalQuickFilter,
  filterNonce,
  externalSearchQuery,
  onExternalSearchChange,
}) => {
  const [columnGroup, setColumnGroup] = useState<ColumnGroup | 'all'>('core');
  const [internalSearchQuery, setInternalSearchQuery] = useState('');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');
  const [sortKey, setSortKey] = useState<keyof ScrapedLead | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);

  const searchQuery =
    externalSearchQuery !== undefined ? externalSearchQuery : internalSearchQuery;

  const setSearchQuery = (val: string) => {
    if (onExternalSearchChange) {
      onExternalSearchChange(val);
    } else {
      setInternalSearchQuery(val);
    }
  };

  useEffect(() => {
    if (externalQuickFilter) {
      setQuickFilter(externalQuickFilter);
      setPage(1);
    }
  }, [externalQuickFilter, filterNonce]);

  const visibleColumns = useMemo(() => {
    if (columnGroup === 'all') return ALL_COLUMNS;
    const base = ALL_COLUMNS.filter((c) => c.group === columnGroup);
    if (columnGroup !== 'core') {
      const nameCol = ALL_COLUMNS.find((c) => c.key === 'name')!;
      return [nameCol, ...base];
    }
    return base;
  }, [columnGroup]);

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leads.filter((lead) => {
      if (quickFilter === 'has_email' && !lead.email1 && !lead.email2) return false;
      if (quickFilter === 'no_website' && lead.website && lead.website.trim() !== '') return false;
      if (quickFilter === 'unclaimed' && lead.claimedGoogleMyBusiness === 'Yes') return false;
      if (quickFilter === 'low_seo' && (lead.localSeoScore == null || lead.localSeoScore >= 60)) {
        return false;
      }

      if (!q) return true;
      return (
        lead.name.toLowerCase().includes(q) ||
        lead.keyword.toLowerCase().includes(q) ||
        lead.firstCategory.toLowerCase().includes(q) ||
        lead.city.toLowerCase().includes(q) ||
        lead.fullAddress.toLowerCase().includes(q) ||
        lead.email1.toLowerCase().includes(q) ||
        lead.email2.toLowerCase().includes(q) ||
        lead.phoneStandardFormat.toLowerCase().includes(q)
      );
    });
  }, [leads, searchQuery, quickFilter]);

  const sortedLeads = useMemo(() => {
    if (!sortKey) return filteredLeads;
    const copy = [...filteredLeads];
    copy.sort((a, b) => {
      const va = a[sortKey];
      const vb = b[sortKey];
      const na = typeof va === 'number' ? va : parseFloat(String(va ?? ''));
      const nb = typeof vb === 'number' ? vb : parseFloat(String(vb ?? ''));
      if (!isNaN(na) && !isNaN(nb)) {
        return sortDir === 'asc' ? na - nb : nb - na;
      }
      const sa = String(va ?? '').toLowerCase();
      const sb = String(vb ?? '').toLowerCase();
      return sortDir === 'asc' ? sa.localeCompare(sb) : sb.localeCompare(sa);
    });
    return copy;
  }, [filteredLeads, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedLeads.length / perPage));
  const safePage = Math.min(page, totalPages);
  const pageSlice = sortedLeads.slice((safePage - 1) * perPage, safePage * perPage);

  const handleSort = (key: keyof ScrapedLead) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
    setPage(1);
  };

  if (leads.length === 0) {
    return (
      <div className="border border-slate-200/80 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 py-16 px-6 text-center">
        <div className="max-w-md mx-auto">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {isScraping ? 'Collecting business listings from Google Maps...' : 'No leads scraped yet'}
          </h3>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            {isScraping
              ? 'Results will stream into this table automatically as pages finish.'
              : 'Enter comma-separated queries like "roofing in Austin TX, coffee shops in Seattle WA" above and click Scrape.'}
          </p>
          {!isScraping && (
            <button
              onClick={onRunSampleKeywords}
              className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <Sparkles className="w-4 h-4 text-[#5B3DF5]" />
              Load Example Queries
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="border border-slate-200/80 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 overflow-hidden">
      {/* Table Toolbar */}
      <div className="p-3.5 border-b border-slate-200/80 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Column Group Tabs */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F4F5F7] dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800">
            {(Object.keys(VIEW_PRESET_LABELS) as Array<ColumnGroup | 'all'>).map((grp) => (
              <button
                key={grp}
                onClick={() => setColumnGroup(grp)}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  columnGroup === grp
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {VIEW_PRESET_LABELS[grp]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Filters */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F4F5F7] dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800">
            {(
              [
                ['all', 'All'],
                ['has_email', 'Has Email'],
                ['no_website', 'No Website'],
                ['unclaimed', 'Unclaimed'],
                ['low_seo', 'SEO < 60'],
              ] as Array<[QuickFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => {
                  setQuickFilter(key);
                  setPage(1);
                }}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  quickFilter === key
                    ? 'bg-[#111116] dark:bg-[#5B3DF5] text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Search Filter */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Filter results..."
              className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F5F7] dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#5B3DF5] w-48"
            />
          </div>
        </div>
      </div>

      {/* Data Grid */}
      <div className="overflow-x-auto max-h-[560px]">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="sticky top-0 z-10 bg-[#F7F8FA] dark:bg-slate-950 border-b border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-400">
            <tr>
              <th className="py-2.5 px-3 font-medium w-10 text-right font-mono-tabular">#</th>
              {visibleColumns.map((col) => (
                <th
                  key={String(col.key)}
                  onClick={() => handleSort(col.key)}
                  className={`py-2.5 px-3 font-medium whitespace-nowrap cursor-pointer select-none hover:text-slate-900 dark:hover:text-slate-100 ${
                    col.numeric ? 'text-right' : 'text-left'
                  }`}
                >
                  <span className="inline-flex items-center gap-1">
                    {col.label}
                    <ArrowUpDown className="w-3 h-3 opacity-40" />
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
            {pageSlice.map((lead, idx) => {
              const rowNum = (safePage - 1) * perPage + idx + 1;
              return (
                <tr
                  key={lead.id || `${lead.name}-${rowNum}`}
                  onClick={() => onSelectLead(lead)}
                  className="h-10 hover:bg-[#F7F8FA] dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                >
                  <td className="py-2 px-3 text-right font-mono-tabular text-slate-400">
                    {rowNum}
                  </td>
                  {visibleColumns.map((col) => {
                    const raw = lead[col.key];
                    const str = raw == null || raw === '' ? '—' : String(raw);

                    if (col.key === 'name') {
                      return (
                        <td
                          key={String(col.key)}
                          className="py-2 px-3 font-semibold text-slate-900 dark:text-slate-100 max-w-[220px] truncate"
                          title={str}
                        >
                          {str}
                        </td>
                      );
                    }

                    if (col.key === 'localSeoScore' && lead.localSeoScore != null) {
                      const score = lead.localSeoScore;
                      const tone =
                        score >= 75
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : score >= 50
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-[#F97352]';
                      return (
                        <td
                          key={String(col.key)}
                          className={`py-2 px-3 text-right font-mono-tabular font-semibold ${tone}`}
                        >
                          {score}
                        </td>
                      );
                    }

                    if (col.isEmail && str !== '—') {
                      return (
                        <td
                          key={String(col.key)}
                          className="py-2 px-3 max-w-[190px] truncate font-mono-tabular"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <a
                            href={`mailto:${str}`}
                            className="text-emerald-600 dark:text-emerald-400 hover:underline"
                          >
                            {str}
                          </a>
                        </td>
                      );
                    }

                    if (col.isLink && str !== '—') {
                      return (
                        <td
                          key={String(col.key)}
                          className="py-2 px-3 max-w-[190px] truncate"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <a
                            href={str}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#5B3DF5] dark:text-indigo-400 hover:underline max-w-full"
                          >
                            <span className="truncate">{str.replace(/^https?:\/\/(www\.)?/, '')}</span>
                            <ExternalLink className="w-3 h-3 shrink-0 opacity-70" />
                          </a>
                        </td>
                      );
                    }

                    return (
                      <td
                        key={String(col.key)}
                        className={`py-2 px-3 max-w-[210px] truncate text-slate-600 dark:text-slate-300 ${
                          col.numeric ? 'text-right font-mono-tabular' : ''
                        }`}
                        title={str}
                      >
                        {str}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="px-4 py-3 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
        <div className="font-mono-tabular">
          Showing {sortedLeads.length === 0 ? 0 : (safePage - 1) * perPage + 1}–
          {Math.min(safePage * perPage, sortedLeads.length)} of {sortedLeads.length.toLocaleString()} leads
        </div>

        <div className="flex items-center gap-3">
          <select
            value={perPage}
            onChange={(e) => {
              setPerPage(Number(e.target.value));
              setPage(1);
            }}
            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 text-xs"
            aria-label="Rows per page"
          >
            <option value={10}>10 / page</option>
            <option value={25}>25 / page</option>
            <option value={50}>50 / page</option>
            <option value={100}>100 / page</option>
          </select>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 font-mono-tabular">
              {safePage} / {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Next page"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
