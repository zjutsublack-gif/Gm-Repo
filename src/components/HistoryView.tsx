import React, { useMemo, useState } from 'react';
import { Trash2, Loader2, Upload, Search } from 'lucide-react';
import type { ScrapeHistorySession, ScraperSettings } from '../types/lead';
import { downloadCsv, downloadExcel, sendLeadsToPulseFlow } from '../lib/exporter';
import { ExportMenu } from './ExportMenu';

interface HistoryViewProps {
  sessions: ScrapeHistorySession[];
  settings: ScraperSettings;
  onLoadSession: (session: ScrapeHistorySession) => void;
  onDeleteSession: (id: string) => Promise<void> | void;
  onUpdateNote: (id: string, note: string) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  sessions,
  settings,
  onLoadSession,
  onDeleteSession,
  onUpdateNote,
}) => {
  const [searchNote, setSearchNote] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [sendingSessionId, setSendingSessionId] = useState<string | null>(null);

  const handleSendSession = async (session: ScrapeHistorySession) => {
    if (sendingSessionId) return;
    setSendingSessionId(session.id);
    try {
      const result = await sendLeadsToPulseFlow(
        session.leads,
        settings,
        `ZeusScrape ${new Date(session.createdAt).toISOString().slice(0, 10)}`,
      );
      window.alert(
        `Sent ${result.imported.toLocaleString()} leads to Pulse Flow as "${result.listName}"` +
          (result.excludedDuplicates > 0 ? ` (${result.excludedDuplicates.toLocaleString()} duplicates skipped).` : '.'),
      );
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Could not send leads to Pulse Flow.');
    } finally {
      setSendingSessionId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (deletingId) return;
    setDeletingId(id);
    try {
      await onDeleteSession(id);
    } finally {
      setDeletingId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = searchNote.trim().toLowerCase();
    const fromMs = dateFrom ? new Date(dateFrom).setHours(0, 0, 0, 0) : null;
    const toMs = dateTo ? new Date(dateTo).setHours(23, 59, 59, 999) : null;

    return sessions.filter((s) => {
      if (fromMs !== null && s.createdAt < fromMs) return false;
      if (toMs !== null && s.createdAt > toMs) return false;
      if (!q) return true;
      return (
        s.note.toLowerCase().includes(q) ||
        s.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [sessions, searchNote, dateFrom, dateTo]);

  return (
    <div className="space-y-5">
      {/* Filter Controls */}
      <div className="p-4 border border-slate-200/80 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 flex flex-wrap items-end gap-4">
        <div className="flex-1 min-w-[220px] space-y-1">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Search by note or keyword
          </label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchNote}
              onChange={(e) => setSearchNote(e.target.value)}
              placeholder="e.g. Austin roofing..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F5F7] dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#5B3DF5]"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">From</label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="block px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F5F7] dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#5B3DF5]"
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">To</label>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="block px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F5F7] dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#5B3DF5]"
          />
        </div>

        {(searchNote || dateFrom || dateTo) && (
          <button
            onClick={() => {
              setSearchNote('');
              setDateFrom('');
              setDateTo('');
            }}
            className="px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Clear Filters
          </button>
        )}
      </div>

      {/* History List */}
      {filtered.length === 0 ? (
        <div className="border border-slate-200/80 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 py-16 px-6 text-center">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            No saved scraping sessions
          </h3>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Completed scrapes and cleared sessions are saved to PostgreSQL so you can reopen or re-export them from another device.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-200/70 dark:divide-slate-800 border border-slate-200/80 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 overflow-hidden">
          {filtered.map((session) => (
            <div
              key={session.id}
              className="p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 hover:bg-[#F7F8FA] dark:hover:bg-slate-800/30 transition-colors"
            >
              <div className="space-y-1 min-w-0">
                {editingId === session.id ? (
                  <form
                    className="flex items-center gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      onUpdateNote(session.id, noteDraft);
                      setEditingId(null);
                    }}
                  >
                    <input
                      type="text"
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      className="px-2.5 py-1 text-xs rounded-lg border border-[#5B3DF5] bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 w-64 focus:outline-none"
                      autoFocus
                    />
                    <button
                      type="submit"
                      className="px-2.5 py-1 text-xs font-medium rounded-lg bg-[#111116] dark:bg-[#5B3DF5] text-white"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="px-2 py-1 text-xs text-slate-500"
                    >
                      Cancel
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center gap-3">
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {session.note || session.keywords.slice(0, 3).join(', ') || 'Untitled Session'}
                    </h4>
                    <button
                      onClick={() => {
                        setEditingId(session.id);
                        setNoteDraft(session.note);
                      }}
                      className="text-xs text-slate-400 hover:text-[#5B3DF5]"
                    >
                      Rename
                    </button>
                  </div>
                )}

                <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono-tabular">
                  <span>{new Date(session.createdAt).toLocaleString()}</span>
                  <span aria-hidden="true">·</span>
                  <span>{session.uniqueLeads.toLocaleString()} leads</span>
                  <span aria-hidden="true">·</span>
                  <span>{session.emailsFound.toLocaleString()} emails</span>
                  <span aria-hidden="true">·</span>
                  <span>{session.phonesFound.toLocaleString()} phones</span>
                  {session.avgSeoScore != null && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Avg SEO {session.avgSeoScore}</span>
                    </>
                  )}
                </div>

                <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-2xl">
                  Queries: {session.keywords.join(', ')}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  onClick={() => onLoadSession(session)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-[#111116] dark:bg-white text-white dark:text-slate-900 hover:opacity-90"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Load
                </button>
                <ExportMenu
                  compact
                  label="Export"
                  sending={sendingSessionId === session.id}
                  onExportCsv={() =>
                    downloadCsv(
                      session.leads,
                      settings,
                      `zeusscrape-session-${new Date(session.createdAt).toISOString().slice(0, 10)}.csv`
                    )
                  }
                  onExportExcel={() => {
                    void downloadExcel(
                      session.leads,
                      settings,
                      `zeusscrape-session-${new Date(session.createdAt).toISOString().slice(0, 10)}.xlsx`
                    ).catch(() => window.alert('Unable to create the Excel workbook. Try CSV export instead.'));
                  }}
                  onSendToPulseFlow={() => void handleSendSession(session)}
                />
                <button
                  onClick={() => void handleDelete(session.id)}
                  disabled={deletingId === session.id}
                  className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-400 hover:text-[#F97352] hover:border-[#F97352]/40 disabled:opacity-60 disabled:cursor-wait"
                  aria-label={deletingId === session.id ? 'Deleting session…' : 'Delete session'}
                  aria-busy={deletingId === session.id}
                >
                  {deletingId === session.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F97352]" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
