import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Square,
  Pause,
  Upload,
  Wand2,
  Globe,
  Compass,
  Zap,
  Download,
  FileSpreadsheet,
  Table,
  Trash2,
  RotateCcw,
  LayoutGrid,
  GitBranch,
  TrendingUp,
  Clock,
  Settings as SettingsIcon,
  Search,
  Plus,
  Sun,
  Moon,
  ShieldCheck,
  LogOut,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import type {
  InterruptedSessionState,
  ScrapedLead,
  ScrapeHistorySession,
  ScraperSettings,
} from './types/lead';
import {
  DEFAULT_SETTINGS,
  clearActiveLeads,
  deleteHistorySession,
  findDuplicateHistorySession,
  loadActiveLeads,
  loadHistorySessions,
  loadInterruptedSession,
  loadSettings,
  saveActiveLeads,
  saveHistorySession,
  saveInterruptedSession,
  saveSettings,
} from './lib/storage';
import {
  auth,
  ensureUserProfile,
  isSuperAdminEmail,
  saveCloudSessionSummary,
  signOutUser,
  subscribeUserProfile,
  type UserProfile,
} from './lib/firebase';
import {
  controlScrapeJob,
  enrichLeadsWebsites,
  getActiveScrapeJob,
  getScrapeJob,
  monitorExistingJob,
  parseKeywordList,
  parseUploadedKeywordText,
  runScrapeJob,
  type ScrapeProgressUpdate,
} from './lib/scraperClient';
import { copyTsvForSheets, downloadCsv, downloadExcel } from './lib/exporter';
import { AuthView } from './components/AuthView';
import { AdminPanelView } from './components/AdminPanelView';
import { DashboardView } from './components/DashboardView';
import { ResultsTable, type QuickFilter } from './components/ResultsTable';
import { LeadDetailDrawer } from './components/LeadDetailDrawer';
import { KeywordGeneratorModal } from './components/KeywordGeneratorModal';
import { SeoInsightsView } from './components/SeoInsightsView';
import { HistoryView } from './components/HistoryView';
import { SettingsView } from './components/SettingsView';

type ActiveTab = 'dashboard' | 'scraper' | 'insights' | 'history' | 'settings' | 'admin';

const TAB_TITLES: Record<ActiveTab, string> = {
  dashboard: 'Dashboard',
  scraper: 'Scraper Pipeline',
  insights: 'SEO Insights',
  history: 'History',
  settings: 'Settings',
  admin: 'Admin Panel',
};

function formatElapsed(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function App() {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [settings, setSettings] = useState<ScraperSettings>(() => ({ ...DEFAULT_SETTINGS }));
  const [keywordInput, setKeywordInput] = useState('');
  const [leads, setLeads] = useState<ScrapedLead[]>([]);
  const [sessions, setSessions] = useState<ScrapeHistorySession[]>([]);
  const [interrupted, setInterrupted] = useState<InterruptedSessionState | null>(null);

  const [globalSearch, setGlobalSearch] = useState('');
  const [tableFilter, setTableFilter] = useState<QuickFilter>('all');
  const [filterNonce, setFilterNonce] = useState(0);

  const [isScraping, setIsScraping] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [progress, setProgress] = useState<ScrapeProgressUpdate>({
    keywordIndex: 0,
    totalKeywords: 0,
    currentKeyword: '',
    gridIndex: 0,
    totalGrids: 1,
    currentPage: 0,
    message: '',
    phase: 'idle',
  });
  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'success' | 'error' } | null>(
    null
  );

  const [selectedLead, setSelectedLead] = useState<ScrapedLead | null>(null);
  const [keywordModalOpen, setKeywordModalOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const keywordInputRef = useRef<HTMLInputElement | null>(null);
  const stoppedRef = useRef(false);
  const pausedRef = useRef(false);
  const pauseResolverRef = useRef<(() => void) | null>(null);
  const activeJobIdRef = useRef<string | null>(null);
  const resumedJobIdsRef = useRef<Set<string>>(new Set());
  // Session IDs deleted in this page session. A slow history reload that
  // started before the delete must not bring the row back.
  const locallyDeletedSessionIdsRef = useRef<Set<string>>(new Set());

  const applyLoadedSessions = (loaded: ScrapeHistorySession[]) => {
    const deleted = locallyDeletedSessionIdsRef.current;
    setSessions(deleted.size ? loaded.filter((s) => !deleted.has(s.id)) : loaded);
  };

  const activeUid = firebaseUser?.uid || null;

  // Firebase Auth listener + live Firestore UserProfile subscription
  useEffect(() => {
    let unsubProfile: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }

      // Stop any running scrape and clear previous user's in-memory workspace immediately
      stoppedRef.current = true;
      pausedRef.current = false;
      pauseResolverRef.current?.();
      pauseResolverRef.current = null;
      setIsScraping(false);
      setIsPaused(false);
      setLeads([]);
      setSessions([]);
      setInterrupted(null);
      setKeywordInput('');
      setSelectedLead(null);
      activeJobIdRef.current = null;
      setAccountMenuOpen(false);
      setActiveTab('dashboard');

      setFirebaseUser(user);

      if (!user) {
        setUserProfile(null);
        setAuthLoading(false);
        setProfileLoading(false);
        return;
      }

      if (!user.emailVerified) {
        setUserProfile(null);
        setAuthLoading(false);
        setProfileLoading(false);
        return;
      }

      setAuthLoading(false);
      setProfileLoading(true);
      setAuthError(null);

      try {
        const ensured = await ensureUserProfile(user);
        setUserProfile(ensured);
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Unable to load user profile.');
      }

      unsubProfile = subscribeUserProfile(
        user.uid,
        (prof) => {
          setUserProfile(prof);
          setProfileLoading(false);
        },
        (err) => {
          setAuthError(err.message);
          setProfileLoading(false);
        }
      );
    });

    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
    };
  }, []);

  // Immediately halt active scraping if user is blocked or loses active status
  useEffect(() => {
    if (userProfile?.status !== 'active' && isScraping) {
      stoppedRef.current = true;
      pausedRef.current = false;
      pauseResolverRef.current?.();
      pauseResolverRef.current = null;
    }
    if (userProfile?.role !== 'admin' && activeTab === 'admin') {
      setActiveTab('dashboard');
    }
  }, [userProfile?.status, userProfile?.role, isScraping, activeTab]);

  // Sync theme class on <html> and persist per-user settings
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    if (activeUid && userProfile?.status === 'active') {
      saveSettings(activeUid, settings);
    }
  }, [settings, activeUid, userProfile?.status]);

  // Load isolated IndexedDB + localStorage data for the active verified user
  useEffect(() => {
    if (!activeUid || userProfile?.status !== 'active') return;
    let cancelled = false;
    setSettings(loadSettings(activeUid));
    setInterrupted(loadInterruptedSession(activeUid));
    Promise.all([loadActiveLeads(activeUid), loadHistorySessions(activeUid)]).then(
      ([loadedLeads, loadedSessions]) => {
        if (cancelled) return;
        setLeads(loadedLeads);
        applyLoadedSessions(loadedSessions);
      }
    );
    void getActiveScrapeJob().then((job) => {
      if (cancelled) return;
      if (!job) {
        const checkpoint = loadInterruptedSession(activeUid);
        if (checkpoint && /^[0-9a-f-]{36}$/i.test(checkpoint.id)) {
          void getScrapeJob(checkpoint.id).then((finishedJob) => {
            if (cancelled) return;
            if (finishedJob.status === 'completed') {
              saveInterruptedSession(activeUid, null);
              setInterrupted(null);
            } else if (finishedJob.status === 'stopped' || finishedJob.status === 'failed') {
              const settingsSnapshot = finishedJob.settings || {};
              const nextCheckpoint = {
                ...checkpoint,
                keywords: finishedJob.keywords || checkpoint.keywords,
                currentIndex: finishedJob.progress?.keywordIndex ?? checkpoint.currentIndex,
                settingsSnapshot: {
                  scrapeWebsite: settingsSnapshot.scrapeWebsite ?? checkpoint.settingsSnapshot.scrapeWebsite,
                  ultraMode: settingsSnapshot.ultraMode ?? checkpoint.settingsSnapshot.ultraMode,
                  scrapeMode: settingsSnapshot.scrapeMode ?? checkpoint.settingsSnapshot.scrapeMode,
                },
              };
              saveInterruptedSession(activeUid, nextCheckpoint);
              setInterrupted(nextCheckpoint);
            }
          }).catch(() => {});
        }
        return;
      }
      if (resumedJobIdsRef.current.has(job.id)) return;
      resumedJobIdsRef.current.add(job.id);
      activeJobIdRef.current = job.id;
      stoppedRef.current = false;
      setIsScraping(true);
      setIsPaused(job.status === 'paused');
      pausedRef.current = job.status === 'paused';
      if (job.progress) setProgress(job.progress);
      let lastProgress = job.progress;
      void monitorExistingJob(job.id, {
        onProgress: (progressUpdate) => { lastProgress = progressUpdate; setProgress(progressUpdate); },
        onLeadsUpdate: (updatedLeads, keywordIndex) => {
          if (cancelled) return;
          setLeads(updatedLeads);
          void saveActiveLeads(activeUid, updatedLeads);
          const settingsSnapshot = job.settings || {};
          const checkpoint = {
            id: job.id,
            startedAt: job.created_at ? new Date(job.created_at).getTime() : Date.now(),
            keywords: job.keywords || [],
            currentIndex: keywordIndex,
            totalLeads: updatedLeads.length,
            settingsSnapshot: {
              scrapeWebsite: settingsSnapshot.scrapeWebsite === true,
              ultraMode: settingsSnapshot.ultraMode === true,
              scrapeMode: settingsSnapshot.scrapeMode === 'deep' ? 'deep' as const : 'fast' as const,
            },
          };
          saveInterruptedSession(activeUid, checkpoint);
          setInterrupted(checkpoint);
        },
      }).then(async (result) => {
        if (cancelled) return;
        activeJobIdRef.current = null;
        setIsScraping(false);
        setIsPaused(false);
        pausedRef.current = false;
        if (result.completed) {
          saveInterruptedSession(activeUid, null);
          setInterrupted(null);
        } else {
          const checkpoint = loadInterruptedSession(activeUid);
          if (checkpoint) {
            const nextCheckpoint = { ...checkpoint, currentIndex: lastProgress?.keywordIndex ?? checkpoint.currentIndex, totalLeads: result.finalLeads.length };
            saveInterruptedSession(activeUid, nextCheckpoint);
            setInterrupted(nextCheckpoint);
          }
        }
        const [updatedLeads, updatedSessions] = await Promise.all([
          loadActiveLeads(activeUid), loadHistorySessions(activeUid),
        ]);
        if (!cancelled) { setLeads(updatedLeads); applyLoadedSessions(updatedSessions); }
      }).catch(() => {
        if (!cancelled) { activeJobIdRef.current = null; setIsScraping(false); setIsPaused(false); }
      });
    }).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeUid, userProfile?.status]);

  // Scraping timer
  useEffect(() => {
    if (!isScraping || isPaused) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isScraping, isPaused]);

  const showToast = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  };

  const stats = useMemo(() => {
    const total = leads.length;
    const emails = leads.filter((l) => !!l.email1 || !!l.email2).length;
    const phones = leads.filter((l) => !!l.phoneStandardFormat || !!l.phone).length;
    const scored = leads.filter((l) => l.localSeoScore != null);
    const avgSeo =
      scored.length > 0
        ? Math.round(scored.reduce((acc, l) => acc + (l.localSeoScore || 0), 0) / scored.length)
        : null;
    return { total, emails, phones, avgSeo };
  }, [leads]);

  const archiveLeadsToHistory = async (
    leadsToSave: ScrapedLead[],
    usedKeywords: string[],
    notePrefix = ''
  ) => {
    if (leadsToSave.length === 0 || !activeUid) return;
    const emailsFound = leadsToSave.filter((l) => !!l.email1 || !!l.email2).length;
    const phonesFound = leadsToSave.filter((l) => !!l.phoneStandardFormat || !!l.phone).length;
    const scored = leadsToSave.filter((l) => l.localSeoScore != null);
    const avgSeoScore =
      scored.length > 0
        ? Math.round(scored.reduce((s, l) => s + (l.localSeoScore || 0), 0) / scored.length)
        : null;

    const derivedKeywords =
      usedKeywords.length > 0
        ? usedKeywords
        : [...new Set(leadsToSave.map((l) => l.keyword).filter(Boolean))];

    const session: ScrapeHistorySession = {
      id: `sess-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: Date.now(),
      note: notePrefix || derivedKeywords.slice(0, 2).join(', ') || 'Scrape Session',
      keywords: derivedKeywords,
      totalLeads: leadsToSave.length,
      uniqueLeads: leadsToSave.length,
      emailsFound,
      phonesFound,
      avgSeoScore,
      leads: leadsToSave,
    };

    // The backend already auto-archives every completed scrape job. Saving the
    // same scrape again here (e.g. from Clear Results) created duplicate
    // History rows, so skip when an identical recent session already exists.
    if (findDuplicateHistorySession(sessions, session)) return;

    await saveHistorySession(activeUid, session);
    setSessions((prev) =>
      findDuplicateHistorySession(prev, session)
        ? prev
        : [session, ...prev].sort((a, b) => b.createdAt - a.createdAt),
    );
    void saveCloudSessionSummary(activeUid, session).catch(() => {});
  };

  const executeScrape = async (keywords: string[], startIndex = 0, baseLeads: ScrapedLead[] = leads) => {
    if (!activeUid || userProfile?.status !== 'active') return;
    if (keywords.length === 0) {
      showToast('Enter at least one search query (e.g. "roofing in Austin TX").', 'error');
      return;
    }

    stoppedRef.current = false;
    pausedRef.current = false;
    setIsPaused(false);
    setIsScraping(true);
    setElapsedSeconds(0);
    setInterrupted(null);
    saveInterruptedSession(activeUid, null);

    const sessionId = `run-${Date.now()}`;
    let latestLeads = [...baseLeads];

    setProgress({
      keywordIndex: startIndex,
      totalKeywords: keywords.length,
      currentKeyword: keywords[startIndex] || '',
      gridIndex: 0,
      totalGrids: 1,
      currentPage: 1,
      message: `Starting scrape for ${keywords.length} quer${keywords.length === 1 ? 'y' : 'ies'}...`,
      phase: 'maps',
    });

    let result: { completed: boolean; finalLeads: ScrapedLead[] };
    try {
      result = await runScrapeJob({
      keywords,
      startIndex,
      existingLeads: baseLeads,
      settings,
      controller: {
        isStopped: () => stoppedRef.current,
        waitIfPaused: () => {
          if (!pausedRef.current) return Promise.resolve();
          return new Promise<void>((resolve) => {
            pauseResolverRef.current = resolve;
          });
        },
      },
      onProgress: (upd) => {
        setProgress(upd);
      },
      onLeadsUpdate: (updatedLeads, kwIdx) => {
        latestLeads = updatedLeads;
        setLeads(updatedLeads);
        saveActiveLeads(activeUid, updatedLeads);
        saveInterruptedSession(activeUid, {
          id: activeJobIdRef.current || sessionId,
          startedAt: Date.now(),
          keywords,
          currentIndex: kwIdx,
          totalLeads: updatedLeads.length,
          settingsSnapshot: {
            scrapeWebsite: settings.scrapeWebsite,
            ultraMode: settings.ultraMode,
            scrapeMode: settings.scrapeMode,
          },
        });
      },
      onJobCreated: (jobId) => {
        activeJobIdRef.current = jobId;
        saveInterruptedSession(activeUid, {
          id: jobId, startedAt: Date.now(), keywords, currentIndex: startIndex, totalLeads: latestLeads.length,
          settingsSnapshot: { scrapeWebsite: settings.scrapeWebsite, ultraMode: settings.ultraMode, scrapeMode: settings.scrapeMode },
        });
      },
      });
    } catch (error) {
      activeJobIdRef.current = null;
      setIsScraping(false);
      setIsPaused(false);
      pausedRef.current = false;
      showToast(error instanceof Error ? `Scrape failed: ${error.message}` : 'Scrape failed to start.', 'error');
      return;
    }

    activeJobIdRef.current = null;
    setIsScraping(false);
    setIsPaused(false);
    pausedRef.current = false;
    pauseResolverRef.current?.();
    pauseResolverRef.current = null;

    if (result.completed) {
      saveInterruptedSession(activeUid, null);
      setInterrupted(null);
      if (result.finalLeads.length > 0) {
        await loadHistorySessions(activeUid).then(applyLoadedSessions);
        // The Railway worker updates Firestore usage statistics exactly once per completed job.
        showToast(
          `Completed scrape: ${result.finalLeads.length.toLocaleString()} unique leads ready.`,
          'success'
        );
      } else {
        showToast('Scrape finished with 0 leads found. Try broader keywords.', 'info');
      }
    } else {
      const saved = loadInterruptedSession(activeUid);
      setInterrupted(saved);
      showToast(
        `Scrape stopped. ${latestLeads.length.toLocaleString()} leads saved to PostgreSQL.`,
        'info'
      );
    }
  };

  const handleStartOrStop = () => {
    if (isScraping) {
      stoppedRef.current = true;
      pausedRef.current = false;
      setIsPaused(false);
      if (activeJobIdRef.current) void controlScrapeJob(activeJobIdRef.current, 'stop').catch(() => {});
      pauseResolverRef.current?.();
      pauseResolverRef.current = null;
      return;
    }
    const keywords = parseKeywordList(keywordInput);
    executeScrape(keywords, 0, leads);
  };

  const unscrapedWebsiteCount = useMemo(
    () => leads.filter((l) => l.website && l.website.trim().length > 0 && !l.websiteScraped).length,
    [leads]
  );

  const handleEnrichExistingWebsites = async () => {
    if (isScraping || unscrapedWebsiteCount === 0 || !activeUid) return;

    setActiveTab('scraper');
    stoppedRef.current = false;
    pausedRef.current = false;
    setIsPaused(false);
    setIsScraping(true);
    setElapsedSeconds(0);

    const copy = leads.map((l) => ({ ...l }));
    try {
      await enrichLeadsWebsites({
        leadsToEnrich: copy,
        allLeads: copy,
        keywordIndex: 0,
        totalKeywords: 1,
        currentKeyword: 'Existing Leads',
        controller: {
          isStopped: () => stoppedRef.current,
          waitIfPaused: () => {
            if (!pausedRef.current) return Promise.resolve();
            return new Promise<void>((resolve) => { pauseResolverRef.current = resolve; });
          },
        },
        onProgress: (upd) => setProgress(upd),
        onLeadsUpdate: (updated) => {
          setLeads(updated);
          saveActiveLeads(activeUid, updated);
        },
        onJobCreated: (jobId) => { activeJobIdRef.current = jobId; },
      });
    } catch (error) {
      showToast(error instanceof Error ? `Website enrichment failed: ${error.message}` : 'Website enrichment failed.', 'error');
    }

    activeJobIdRef.current = null;
    setIsScraping(false);
    setIsPaused(false);
    pausedRef.current = false;
    pauseResolverRef.current?.();
    pauseResolverRef.current = null;

    const totalEmails = copy.filter((l) => !!l.email1 || !!l.email2).length;
    showToast(
      `Website enrichment finished: ${totalEmails.toLocaleString()} leads now have email contacts.`,
      'success'
    );
  };

  const handleTogglePause = () => {
    if (!isScraping) return;
    if (isPaused) {
      if (activeJobIdRef.current) void controlScrapeJob(activeJobIdRef.current, 'resume').catch((error) => showToast(error.message, 'error'));
      pausedRef.current = false;
      setIsPaused(false);
      pauseResolverRef.current?.();
      pauseResolverRef.current = null;
    } else {
      pausedRef.current = true;
      setIsPaused(true);
      if (activeJobIdRef.current) void controlScrapeJob(activeJobIdRef.current, 'pause').catch((error) => showToast(error.message, 'error'));
    }
  };

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      const parsed = parseUploadedKeywordText(content);
      if (parsed.length === 0) {
        showToast('No valid keywords found in uploaded file.', 'error');
        return;
      }
      setKeywordInput(parsed.join(', '));
      showToast(`Loaded ${parsed.length} keywords from ${file.name}.`, 'success');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleClearResults = async () => {
    if (leads.length === 0 || !activeUid) return;
    const keywords = parseKeywordList(keywordInput);
    await archiveLeadsToHistory(leads, keywords);
    await clearActiveLeads(activeUid);
    saveInterruptedSession(activeUid, null);
    setInterrupted(null);
    setLeads([]);
    setElapsedSeconds(0);
    showToast('Results archived to History and workspace cleared.', 'info');
  };

  const handleExportCsv = () => {
    if (leads.length === 0) {
      showToast('No leads to export yet.', 'error');
      return;
    }
    const count = downloadCsv(leads, settings);
    if (count === 0) {
      showToast('All leads were excluded by your current Export Filters in Settings.', 'error');
    } else {
      showToast(`Downloaded CSV with ${count.toLocaleString()} leads.`, 'success');
    }
  };

  const handleExportExcel = async () => {
    if (leads.length === 0) {
      showToast('No leads to export yet.', 'error');
      return;
    }
    try {
      const count = await downloadExcel(leads, settings);
      if (count === 0) {
        showToast('All leads were excluded by your current Export Filters in Settings.', 'error');
      } else {
        showToast(`Downloaded Excel workbook with ${count.toLocaleString()} leads.`, 'success');
      }
    } catch {
      showToast('Unable to create the Excel workbook. Try CSV export instead.', 'error');
    }
  };

  const handleCopySheets = async () => {
    if (leads.length === 0) {
      showToast('No leads to copy yet.', 'error');
      return;
    }
    try {
      const count = await copyTsvForSheets(leads, settings);
      if (count === 0) {
        showToast('All leads were excluded by your Export Filters in Settings.', 'error');
        return;
      }
      showToast(
        `Copied ${count.toLocaleString()} leads to clipboard — paste directly into Google Sheets (Ctrl+V).`,
        'success'
      );
    } catch {
      showToast('Clipboard permission denied. Use Download CSV instead.', 'error');
    }
  };

  const progressPct = useMemo(() => {
    if (!isScraping || progress.totalKeywords === 0) return leads.length > 0 ? 100 : 0;
    const kwRatio = progress.keywordIndex / progress.totalKeywords;
    const gridRatio =
      progress.totalGrids > 0
        ? (progress.gridIndex + Math.min(progress.currentPage / 18, 0.95)) /
          progress.totalGrids /
          progress.totalKeywords
        : 0;
    return Math.min(99.5, (kwRatio + gridRatio) * 100);
  }, [isScraping, progress, leads.length]);

  const handleOpenLeadsWithFilter = (filter: QuickFilter) => {
    setTableFilter(filter);
    setFilterNonce((n) => n + 1);
    setActiveTab('scraper');
  };

  const handleNewScrapeCta = () => {
    setActiveTab('scraper');
    window.setTimeout(() => {
      keywordInputRef.current?.focus();
    }, 60);
  };

  if (authLoading || (firebaseUser?.emailVerified && profileLoading && !userProfile)) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] dark:bg-slate-950 flex flex-col items-center justify-center gap-3">
        <div className="w-9 h-9 rounded-full border-2 border-slate-200 dark:border-slate-800 border-t-[#5B3DF5] animate-spin" />
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Loading workspace...
        </div>
      </div>
    );
  }

  if (!firebaseUser || !firebaseUser.emailVerified || !userProfile || userProfile.status !== 'active') {
    return (
      <AuthView
        user={firebaseUser}
        profile={userProfile}
        externalError={authError}
        onClearExternalError={() => setAuthError(null)}
        onProfileReady={(prof) => setUserProfile(prof)}
      />
    );
  }

  const uid = firebaseUser.uid;
  const isAdmin = userProfile.role === 'admin';
  const userInitials = (userProfile.displayName || userProfile.email || 'U')
    .slice(0, 2)
    .toUpperCase();

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
    { id: 'scraper', label: 'Scraper Pipeline', icon: GitBranch, badge: isScraping ? 1 : undefined },
    { id: 'insights', label: 'SEO Insights', icon: TrendingUp },
    { id: 'history', label: 'History', icon: Clock, badge: sessions.length > 0 ? sessions.length : undefined },
    { id: 'settings', label: 'Settings', icon: SettingsIcon },
    ...(isAdmin ? [{ id: 'admin' as const, label: 'Admin Panel', icon: ShieldCheck }] : []),
  ];

  return (
    <div className="min-h-screen flex bg-[#F7F8FA] dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Left Vertical Icon Rail */}
      <aside className="sticky top-0 h-screen w-16 shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 flex flex-col items-center justify-between py-4 z-40">
        <div className="flex flex-col items-center gap-6">
          {/* Top Brand Mark */}
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="w-10 h-10 rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="ZeusScrape"
            aria-label="ZeusScrape Home"
          >
            <img
              src="/favicon.svg"
              alt="ZeusScrape"
              className="w-8 h-8 rounded-lg object-cover"
            />
          </button>

          {/* Navigation Icons */}
          <nav className="flex flex-col items-center gap-2.5" aria-label="Primary navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  title={item.label}
                  aria-label={item.label}
                  className={`relative w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                    isActive
                      ? 'bg-[#111116] dark:bg-[#5B3DF5] text-white shadow-sm'
                      : 'text-slate-400 dark:text-slate-500 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px]" />
                  {item.badge != null && item.badge > 0 && !isActive && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#5B3DF5] text-white text-[10px] font-bold flex items-center justify-center font-mono-tabular">
                      {item.badge > 99 ? '99' : item.badge}
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setKeywordModalOpen(true)}
              title="Bulk Keyword Generator"
              aria-label="Bulk Keyword Generator"
              className="w-10 h-10 rounded-full flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-[#5B3DF5] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Wand2 className="w-[18px] h-[18px]" />
            </button>
          </nav>
        </div>

        {/* Bottom Theme Toggle & User Account Menu */}
        <div className="relative flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={() =>
              setSettings((s) => ({ ...s, theme: s.theme === 'dark' ? 'light' : 'dark' }))
            }
            title={settings.theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label="Toggle color theme"
            className="w-9 h-9 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {settings.theme === 'dark' ? (
              <Sun className="w-4 h-4" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setAccountMenuOpen((o) => !o)}
            title={userProfile.email}
            aria-label="Account menu"
            className="w-9 h-9 rounded-full bg-[#1C8CE6] text-white text-xs font-semibold flex items-center justify-center shadow-xs hover:opacity-90 transition-opacity overflow-hidden"
          >
            {userProfile.photoURL ? (
              <img
                src={userProfile.photoURL}
                alt={userProfile.displayName || userProfile.email}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              userInitials
            )}
          </button>

          {accountMenuOpen && (
            <div className="absolute left-14 bottom-0 w-64 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-lg p-3.5 z-50 space-y-2.5">
              <div className="pb-2.5 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                    {userProfile.displayName || userProfile.email.split('@')[0]}
                  </span>
                  {isAdmin && (
                    <span className="px-1.5 py-0.5 rounded-md bg-[#5B3DF5]/10 text-[#5B3DF5] dark:text-indigo-300 text-[10px] font-semibold shrink-0">
                      {isSuperAdminEmail(userProfile.email) ? 'Super Admin' : 'Admin'}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {userProfile.email}
                </div>
              </div>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('admin');
                    setAccountMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#5B3DF5]" />
                  Admin Panel
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setActiveTab('settings');
                  setAccountMenuOpen(false);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <SettingsIcon className="w-3.5 h-3.5 text-slate-400" />
                Workspace Settings
              </button>

              <button
                type="button"
                onClick={() => void signOutUser()}
                className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-semibold rounded-xl text-[#C24124] dark:text-orange-300 hover:bg-[#F97352]/10"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border-b border-slate-200/80 dark:border-slate-800 px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 shrink-0">
            <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
              {TAB_TITLES[activeTab]}
            </h1>
            {isScraping && (
              <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-mono-tabular text-[#5B3DF5] font-medium">
                {progressPct.toFixed(0)}% · {stats.total.toLocaleString()} leads
              </span>
            )}
          </div>

          {/* Centered Global Search Pill */}
          <div className="hidden md:flex flex-1 max-w-md mx-4">
            <div className="relative w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => {
                  const val = e.target.value;
                  setGlobalSearch(val);
                  if (val.trim().length > 0 && activeTab === 'dashboard') {
                    setActiveTab('scraper');
                  }
                }}
                placeholder="Search leads by name, phone, email, city, or tag..."
                className="w-full pl-10 pr-4 py-2 text-xs rounded-full bg-[#F4F5F7] dark:bg-slate-950 border border-transparent focus:border-[#5B3DF5] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none transition-colors"
              />
            </div>
          </div>

          {/* Right Header Actions */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>

            <button
              type="button"
              onClick={handleNewScrapeCta}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-[#111116] dark:bg-white text-white dark:text-slate-950 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              New Scrape
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-6 space-y-5">
          {/* Toast Banner */}
          {toast && (
            <div
              role="status"
              className={`px-4 py-3 rounded-2xl border text-xs font-medium flex items-center justify-between ${
                toast.tone === 'error'
                  ? 'border-[#F97352]/40 bg-[#F97352]/10 text-[#C24124] dark:text-orange-300'
                  : toast.tone === 'success'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
              }`}
            >
              <span>{toast.text}</span>
              <button onClick={() => setToast(null)} className="ml-4 opacity-70 hover:opacity-100">
                Dismiss
              </button>
            </div>
          )}

          {/* Interrupted Session Banner */}
          {interrupted && !isScraping && (
            <div className="p-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs text-amber-800 dark:text-amber-200">
                Previous session paused at query{' '}
                <strong className="font-mono-tabular">{interrupted.currentIndex + 1}</strong> of{' '}
                <strong className="font-mono-tabular">{interrupted.keywords.length}</strong> ·{' '}
                <strong className="font-mono-tabular">{interrupted.totalLeads}</strong> leads saved.
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setKeywordInput(interrupted.keywords.join(', '));
                    setActiveTab('scraper');
                    executeScrape(interrupted.keywords, interrupted.currentIndex, leads);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl bg-amber-500 text-slate-950 hover:bg-amber-400"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Resume
                </button>
                <button
                  onClick={() => {
                    saveInterruptedSession(uid, null);
                    setInterrupted(null);
                  }}
                  className="px-3 py-1.5 text-xs font-medium rounded-xl border border-amber-500/40 text-amber-800 dark:text-amber-200 hover:bg-amber-500/10"
                >
                  Discard
                </button>
              </div>
            </div>
          )}

          {activeTab === 'dashboard' && (
            <DashboardView
              leads={leads}
              sessions={sessions}
              settings={settings}
              isScraping={isScraping}
              onNavigateTab={(tab) => setActiveTab(tab)}
              onOpenLeadsWithFilter={handleOpenLeadsWithFilter}
              onExportCsv={handleExportCsv}
              onEnrichWebsites={handleEnrichExistingWebsites}
            />
          )}

          {activeTab === 'scraper' && (
            <>
              {/* Scraper Control Surface */}
              <section className="border border-slate-200/80 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 p-5 space-y-4">
                {/* Row 1: Query Input + File Upload + Keyword Generator */}
                <div className="flex flex-col lg:flex-row gap-3">
                  <input
                    ref={keywordInputRef}
                    type="text"
                    value={keywordInput}
                    onChange={(e) => setKeywordInput(e.target.value)}
                    disabled={isScraping}
                    placeholder="Enter queries separated by commas (e.g. roofing in Austin TX, plumber in Dallas TX)"
                    spellCheck={false}
                    className="flex-1 px-4 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F5F7] dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#5B3DF5] disabled:opacity-60"
                  />

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".csv,.txt"
                      onChange={handleUploadFile}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={isScraping}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Upload Keywords
                    </button>

                    <button
                      type="button"
                      disabled={isScraping}
                      onClick={() => setKeywordModalOpen(true)}
                      className="inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <Wand2 className="w-3.5 h-3.5 text-[#5B3DF5]" />
                      Generate Keywords
                    </button>
                  </div>
                </div>

                {/* Row 2: Mode Toggles & Primary Execution Actions */}
                <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3 pt-1">
                  {/* Mode Toggles */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isScraping}
                      onClick={() =>
                        setSettings((s) => ({ ...s, scrapeWebsite: !s.scrapeWebsite }))
                      }
                      className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                        settings.scrapeWebsite
                          ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      <Globe className="w-3.5 h-3.5" />
                      Scrape Websites: {settings.scrapeWebsite ? 'On' : 'Off'}
                    </button>

                    <button
                      type="button"
                      disabled={isScraping}
                      onClick={() => setSettings((s) => ({ ...s, ultraMode: !s.ultraMode }))}
                      className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                        settings.ultraMode
                          ? 'border-[#5B3DF5]/50 bg-[#5B3DF5]/10 text-[#5B3DF5] dark:text-indigo-300'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      <Compass className="w-3.5 h-3.5" />
                      Ultra Grid (3×3): {settings.ultraMode ? 'On' : 'Off'}
                    </button>

                    <button
                      type="button"
                      disabled={isScraping}
                      onClick={() =>
                        setSettings((s) => ({
                          ...s,
                          scrapeMode: s.scrapeMode === 'fast' ? 'deep' : 'fast',
                        }))
                      }
                      className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                        settings.scrapeMode === 'deep'
                          ? 'border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      <Zap className="w-3.5 h-3.5" />
                      Mode: {settings.scrapeMode === 'fast' ? 'Fast' : 'Deep'}
                    </button>
                  </div>

                  {/* Action Controls */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleStartOrStop}
                      className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                        isScraping
                          ? 'bg-[#F97352] text-white hover:opacity-90'
                          : 'bg-[#111116] dark:bg-[#5B3DF5] text-white hover:opacity-90'
                      }`}
                    >
                      {isScraping ? (
                        <>
                          <Square className="w-3.5 h-3.5 fill-current" />
                          Stop
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current" />
                          Scrape
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={!isScraping}
                      onClick={handleTogglePause}
                      className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0"
                    >
                      <Pause className="w-3.5 h-3.5" />
                      {isPaused ? 'Resume' : 'Pause'}
                    </button>

                    {unscrapedWebsiteCount > 0 && !isScraping && (
                      <button
                        type="button"
                        onClick={handleEnrichExistingWebsites}
                        className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-xl border border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap shrink-0"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        Enrich Websites ({unscrapedWebsiteCount})
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={leads.length === 0}
                      onClick={handleExportExcel}
                      className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      Excel (.xlsx)
                    </button>

                    <button
                      type="button"
                      disabled={leads.length === 0}
                      onClick={handleCopySheets}
                      className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0"
                    >
                      <Table className="w-3.5 h-3.5" />
                      Copy for Sheets
                    </button>

                    <button
                      type="button"
                      disabled={leads.length === 0 || isScraping}
                      onClick={handleClearResults}
                      className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-[#F97352] hover:border-[#F97352]/40 disabled:opacity-40 whitespace-nowrap shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Clear
                    </button>
                  </div>
                </div>

                {/* Live Progress Bar when active */}
                {(isScraping || progress.message) && (
                  <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-700 dark:text-slate-300 font-medium truncate">
                        {isPaused ? 'Paused — click Resume to continue' : progress.message}
                      </span>
                      <span className="font-mono-tabular text-slate-500 dark:text-slate-400 shrink-0 ml-4">
                        {progressPct.toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#F4F5F7] dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#F97352] to-[#5B3DF5] transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                )}
              </section>

              {/* KPI Strip */}
              <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Queries</div>
                  <div className="mt-1.5 text-xl font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
                    {isScraping
                      ? `${Math.min(progress.keywordIndex + 1, progress.totalKeywords)} / ${progress.totalKeywords}`
                      : `${parseKeywordList(keywordInput).length}`}
                  </div>
                </div>
                <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Unique Leads</div>
                  <div className="mt-1.5 text-xl font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
                    {stats.total.toLocaleString()}
                  </div>
                </div>
                <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Emails Found</div>
                  <div className="mt-1.5 text-xl font-bold font-mono-tabular text-emerald-600 dark:text-emerald-400">
                    {stats.emails.toLocaleString()}
                  </div>
                </div>
                <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Phone Numbers</div>
                  <div className="mt-1.5 text-xl font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
                    {stats.phones.toLocaleString()}
                  </div>
                </div>
                <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Avg SEO Score</div>
                  <div className="mt-1.5 text-xl font-bold font-mono-tabular text-[#5B3DF5] dark:text-indigo-400">
                    {stats.avgSeo != null ? `${stats.avgSeo}/100` : '—'}
                  </div>
                </div>
                <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Elapsed Time</div>
                  <div className="mt-1.5 text-xl font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
                    {formatElapsed(elapsedSeconds)}
                  </div>
                </div>
              </section>

              {/* Results Table */}
              <ResultsTable
                leads={leads}
                isScraping={isScraping}
                onSelectLead={setSelectedLead}
                onRunSampleKeywords={() =>
                  setKeywordInput('roofing in Austin TX, coffee shops in Seattle WA')
                }
                externalQuickFilter={tableFilter}
                filterNonce={filterNonce}
                externalSearchQuery={globalSearch}
                onExternalSearchChange={setGlobalSearch}
              />
            </>
          )}

          {activeTab === 'insights' && (
            <SeoInsightsView
              leads={leads}
              settings={settings}
              onSelectLead={setSelectedLead}
              onNavigateToScraper={() => setActiveTab('scraper')}
            />
          )}

          {activeTab === 'history' && (
            <HistoryView
              sessions={sessions}
              settings={settings}
              onLoadSession={(session) => {
                setLeads(session.leads);
                saveActiveLeads(uid, session.leads);
                setKeywordInput(session.keywords.join(', '));
                setActiveTab('scraper');
                showToast(`Loaded ${session.uniqueLeads.toLocaleString()} leads from history.`, 'success');
              }}
              onDeleteSession={async (id) => {
                const previous = sessions;
                locallyDeletedSessionIdsRef.current.add(id);
                // Remove immediately so the click feels responsive; the slow
                // part (backend delete) runs in the background.
                setSessions((prev) => prev.filter((s) => s.id !== id));
                try {
                  await deleteHistorySession(uid, id);
                  showToast('Session deleted.', 'info');
                } catch (error) {
                  locallyDeletedSessionIdsRef.current.delete(id);
                  setSessions(previous);
                  showToast(
                    error instanceof Error ? `Could not delete session: ${error.message}` : 'Could not delete session.',
                    'error',
                  );
                }
              }}
              onUpdateNote={async (id, note) => {
                const target = sessions.find((s) => s.id === id);
                if (!target) return;
                setSessions((prev) => prev.map((s) => (s.id === id ? { ...s, note } : s)));
                await saveHistorySession(uid, { ...target, note });
              }}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView settings={settings} onChange={setSettings} />
          )}

          {activeTab === 'admin' && isAdmin && (
            <AdminPanelView
              currentUser={firebaseUser}
              currentProfile={userProfile}
              onToast={showToast}
            />
          )}
        </main>
      </div>

      {/* Modals & Drawers */}
      <LeadDetailDrawer lead={selectedLead} onClose={() => setSelectedLead(null)} />
      <KeywordGeneratorModal
        isOpen={keywordModalOpen}
        onClose={() => setKeywordModalOpen(false)}
        onInsertKeywords={(keywords) => {
          setKeywordInput(keywords.join(', '));
          setActiveTab('scraper');
          showToast(`Inserted ${keywords.length} generated keywords.`, 'success');
        }}
      />
    </div>
  );
}
