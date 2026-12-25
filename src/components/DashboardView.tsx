import React, { useMemo, useState } from 'react';
import { ChevronRight, MoreHorizontal, ArrowUpRight } from 'lucide-react';
import type { ScrapedLead, ScrapeHistorySession, ScraperSettings } from '../types/lead';
import type { QuickFilter } from './ResultsTable';
import { ExportMenu } from './ExportMenu';

interface DashboardViewProps {
  leads: ScrapedLead[];
  sessions: ScrapeHistorySession[];
  settings: ScraperSettings;
  isScraping: boolean;
  onNavigateTab: (tab: 'dashboard' | 'scraper' | 'insights' | 'history' | 'settings') => void;
  onOpenLeadsWithFilter: (filter: QuickFilter) => void;
  onExportCsv: () => void;
  onExportExcel?: () => void;
  onSendToPulseFlow?: () => void;
  sendingToPulseFlow?: boolean;
  onEnrichWebsites: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  leads,
  sessions,
  settings,
  isScraping,
  onNavigateTab,
  onOpenLeadsWithFilter,
  onExportCsv,
  onExportExcel,
  onSendToPulseFlow,
  sendingToPulseFlow = false,
  onEnrichWebsites,
}) => {
  const [focusedStage, setFocusedStage] = useState<'emails' | 'websites' | 'phones' | 'all'>('emails');

  const metrics = useMemo(() => {
    const total = leads.length;
    const withPhone = leads.filter((l) => !!l.phoneStandardFormat || !!l.phone).length;
    const withWebsite = leads.filter((l) => !!l.website && l.website.trim() !== '').length;
    const noWebsite = total - withWebsite;
    const withEmail = leads.filter((l) => !!l.email1 || !!l.email2).length;
    const unclaimed = leads.filter((l) => l.claimedGoogleMyBusiness !== 'Yes').length;
    const withSocial = leads.filter(
      (l) => !!l.facebook || !!l.instagram || !!l.linkedin || !!l.twitter
    ).length;

    const scored = leads.filter((l) => l.localSeoScore != null);
    const avgSeo =
      scored.length > 0
        ? Math.round(scored.reduce((s, l) => s + (l.localSeoScore || 0), 0) / scored.length)
        : 0;

    const emailRate = withWebsite > 0 ? (withEmail / withWebsite) * 100 : 0;

    // Group by search keyword or city for horizontal market bars
    const marketCounts = new Map<string, number>();
    for (const l of leads) {
      const label = l.keyword || l.searchCity || l.city || 'General Search';
      marketCounts.set(label, (marketCounts.get(label) || 0) + 1);
    }
    const topMarkets = [...marketCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);

    return {
      total,
      withPhone,
      withWebsite,
      noWebsite,
      withEmail,
      unclaimed,
      withSocial,
      avgSeo,
      emailRate,
      topMarkets,
    };
  }, [leads]);

  // Semi-circle gauge arc math (radius = 86, circumference = PI * 86 = 270.18)
  const gaugeRadius = 86;
  const gaugeArcLength = Math.PI * gaugeRadius;
  const gaugeFill = Math.min(100, Math.max(0, metrics.emailRate));
  const gaugeDashOffset = gaugeArcLength * (1 - gaugeFill / 100);

  // Donut chart proportions
  const donutTotal = Math.max(1, metrics.total);
  const noWebsitePct = (metrics.noWebsite / donutTotal) * 100;
  const hasWebsiteNoEmailPct = (Math.max(0, metrics.withWebsite - metrics.withEmail) / donutTotal) * 100;
  const emailPct = (metrics.withEmail / donutTotal) * 100;

  const donutCirc = 2 * Math.PI * 38;
  const seg1 = (noWebsitePct / 100) * donutCirc;
  const seg2 = (hasWebsiteNoEmailPct / 100) * donutCirc;
  const seg3 = (emailPct / 100) * donutCirc;

  const stages: Array<{
    id: 'emails' | 'websites' | 'phones' | 'all';
    label: string;
    value: number;
    filter: QuickFilter;
    hint: string;
  }> = [
    {
      id: 'emails',
      label: 'Emails Found',
      value: metrics.withEmail,
      filter: 'has_email',
      hint: `${metrics.withSocial} social links extracted`,
    },
    {
      id: 'websites',
      label: 'With Website',
      value: metrics.withWebsite,
      filter: 'all',
      hint: `${metrics.noWebsite} missing website`,
    },
    {
      id: 'phones',
      label: 'With Phone',
      value: metrics.withPhone,
      filter: 'all',
      hint: `${metrics.total > 0 ? Math.round((metrics.withPhone / metrics.total) * 100) : 0}% phone coverage`,
    },
    {
      id: 'all',
      label: 'Total Leads',
      value: metrics.total,
      filter: 'all',
      hint: `${sessions.length} saved sessions`,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Row 1: Hero Dark Funnel Card (2 cols) + Dark Conversion Gauge Card (1 col) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Lead Pipeline Funnel Card */}
        <div
          className="lg:col-span-2 relative rounded-2xl p-6 text-white overflow-hidden min-h-[295px] flex flex-col justify-between border border-white/10"
          style={{
            background:
              'radial-gradient(110% 110% at 90% 15%, rgba(91, 61, 245, 0.55) 0%, rgba(28, 24, 56, 0.92) 45%, #111116 100%)',
          }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold tracking-tight text-white">Lead Pipeline</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('scraper')}
              className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors"
              aria-label="Open scraper table"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>
          </div>

          {/* Flowing Gradient Funnel SVG Backdrop */}
          <div className="relative my-4 flex-1 flex items-center">
            <svg
              viewBox="0 0 800 130"
              preserveAspectRatio="none"
              className="w-full h-28 pointer-events-none select-none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="funnelFlowGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#F97352" />
                  <stop offset="32%" stopColor="#D9468F" />
                  <stop offset="68%" stopColor="#7C3AED" />
                  <stop offset="100%" stopColor="#4F46E5" />
                </linearGradient>
              </defs>
              <path
                d="M 0 58 C 180 54, 340 24, 520 18 L 800 8 L 800 122 L 520 112 C 340 106, 180 76, 0 72 Z"
                fill="url(#funnelFlowGrad)"
                opacity="0.92"
              />
              <path
                d="M 0 60 C 190 57, 350 32, 540 28 L 800 22 L 800 108 L 540 102 C 350 98, 190 73, 0 70 Z"
                fill="url(#funnelFlowGrad)"
                opacity="0.45"
              />
            </svg>

            {/* 4 Interactive Stage Columns */}
            <div className="absolute inset-0 grid grid-cols-4 gap-3 items-stretch">
              {stages.map((st) => {
                const isFocused = focusedStage === st.id;
                if (isFocused) {
                  return (
                    <div
                      key={st.id}
                      className="bg-white text-slate-900 rounded-2xl p-4 shadow-xl flex flex-col justify-between transition-transform"
                    >
                      <div>
                        <div className="text-xs font-medium text-slate-500">{st.label}</div>
                        <div className="mt-1 text-2xl font-bold font-mono-tabular text-slate-900">
                          {st.value.toLocaleString()}
                        </div>
                        <div className="mt-1 text-[11px] text-slate-400 truncate">{st.hint}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenLeadsWithFilter(st.filter)}
                        className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-slate-900 hover:text-[#5B3DF5] transition-colors"
                      >
                        <span>Insight</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                }

                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setFocusedStage(st.id)}
                    className="text-left px-3 py-4 rounded-xl hover:bg-white/5 transition-colors flex flex-col justify-start border-l border-white/10 first:border-l-0"
                  >
                    <span className="text-xs text-white/70 font-medium">{st.label}</span>
                    <span className="mt-1 text-2xl font-bold font-mono-tabular text-white">
                      {st.value.toLocaleString()}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Enrichment / Conversion Semi-Circle Gauge Card */}
        <div
          className="rounded-2xl p-6 text-white flex flex-col justify-between min-h-[295px] border border-white/10"
          style={{
            background:
              'radial-gradient(120% 100% at 15% 10%, rgba(168, 85, 70, 0.25) 0%, #16151B 50%, #111116 100%)',
          }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold tracking-tight text-white">Enrichment Rate</h2>
            <span className="text-xs font-mono-tabular text-white/60">
              {metrics.withEmail}/{metrics.withWebsite}
            </span>
          </div>

          <div className="relative flex flex-col items-center justify-center my-2">
            <svg viewBox="0 0 220 125" className="w-56 h-32">
              <defs>
                <linearGradient id="gaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#10B981" />
                  <stop offset="100%" stopColor="#5B3DF5" />
                </linearGradient>
              </defs>
              {/* Track */}
              <path
                d="M 24 110 A 86 86 0 0 1 196 110"
                fill="none"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="22"
                strokeLinecap="butt"
              />
              {/* Value Arc */}
              {gaugeFill > 0 && (
                <path
                  d="M 24 110 A 86 86 0 0 1 196 110"
                  fill="none"
                  stroke="url(#gaugeGrad)"
                  strokeWidth="22"
                  strokeDasharray={gaugeArcLength}
                  strokeDashoffset={gaugeDashOffset}
                  strokeLinecap="butt"
                />
              )}
            </svg>
            <div className="absolute bottom-2 text-center">
              <div className="text-3xl font-bold font-mono-tabular text-white">
                {metrics.emailRate.toFixed(2)}%
              </div>
              <div className="text-xs text-emerald-400 font-medium mt-0.5">
                email capture rate
              </div>
            </div>
          </div>

          <div className="flex items-end justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-white">
                {metrics.withEmail > 0
                  ? 'Website contacts extracted'
                  : metrics.withWebsite > 0
                  ? 'Ready for website enrichment'
                  : 'Ready for first scrape'}
              </div>
              <div className="text-xs text-white/50 mt-0.5 font-mono-tabular">
                {metrics.withWebsite.toLocaleString()} websites across {Math.max(1, metrics.topMarkets.length)} queries
              </div>
            </div>
            {metrics.withWebsite > metrics.withEmail && !isScraping && (
              <button
                type="button"
                onClick={onEnrichWebsites}
                className="px-2.5 py-1.5 text-[11px] font-semibold rounded-lg bg-white text-slate-900 hover:bg-white/90 shrink-0"
              >
                Enrich Now
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Row 2: 3 Clean White KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Unique Leads Ready
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('scraper')}
              className="text-xs font-medium text-[#5B3DF5] hover:underline"
            >
              View table
            </button>
          </div>
          <div className="mt-3 text-3xl font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
            {metrics.total.toLocaleString()}
          </div>
          <div className="mt-3 text-xs flex items-center gap-1.5 font-mono-tabular">
            <span className="text-emerald-600 dark:text-emerald-400 font-medium">
              {metrics.noWebsite.toLocaleString()} No Website
            </span>
            <span className="text-slate-300 dark:text-slate-600">·</span>
            <span className="text-slate-500 dark:text-slate-400">
              {metrics.withWebsite.toLocaleString()} with site
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Phone & Email Contacts
            </span>
            <button
              type="button"
              onClick={() => onOpenLeadsWithFilter('has_email')}
              className="text-xs font-medium text-[#5B3DF5] hover:underline"
            >
              Filter emails
            </button>
          </div>
          <div className="mt-3 text-3xl font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
            {metrics.withPhone.toLocaleString()}
          </div>
          <div className="mt-3 text-xs flex items-center gap-1.5 font-mono-tabular">
            <span className="text-slate-800 dark:text-slate-200 font-medium">
              {metrics.withEmail.toLocaleString()} emails found
            </span>
            <span className="text-slate-300 dark:text-slate-600">·</span>
            <span className="text-slate-500 dark:text-slate-400">
              {metrics.withSocial.toLocaleString()} socials
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              SEO Outreach Prospects
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('insights')}
              className="text-xs font-medium text-[#5B3DF5] hover:underline"
            >
              Open insights
            </button>
          </div>
          <div className="mt-3 text-3xl font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
            {metrics.unclaimed.toLocaleString()}
          </div>
          <div className="mt-3 text-xs flex items-center gap-1.5 font-mono-tabular">
            <span className="text-[#5B3DF5] font-medium">
              {metrics.unclaimed.toLocaleString()} unclaimed
            </span>
            <span className="text-slate-300 dark:text-slate-600">·</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-medium">
              Avg SEO {metrics.avgSeo}/100
            </span>
          </div>
        </div>
      </div>

      {/* Row 3: Lead Categories Donut + Markets Breakdown + Dark Engine Status Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Donut Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Lead Categories
            </h3>
            {onSendToPulseFlow ? (
              <ExportMenu
                compact
                label="Export"
                onExportCsv={onExportCsv}
                onExportExcel={onExportExcel}
                onSendToPulseFlow={onSendToPulseFlow}
                sending={sendingToPulseFlow}
              />
            ) : (
              <button
                type="button"
                onClick={onExportCsv}
                className="text-xs font-medium text-[#5B3DF5] hover:underline"
              >
                + Export CSV
              </button>
            )}
          </div>

          <div className="mt-4 flex items-center gap-6">
            <svg viewBox="0 0 100 100" className="w-28 h-28 shrink-0 -rotate-90">
              <circle
                cx="50"
                cy="50"
                r="38"
                fill="none"
                stroke="#E2E8F0"
                className="dark:stroke-slate-800"
                strokeWidth="12"
              />
              {metrics.total > 0 && (
                <>
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="none"
                    stroke="#F97352"
                    strokeWidth="12"
                    strokeDasharray={`${seg1} ${donutCirc}`}
                    strokeDashoffset={0}
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="none"
                    stroke="#5B3DF5"
                    strokeWidth="12"
                    strokeDasharray={`${seg2} ${donutCirc}`}
                    strokeDashoffset={-seg1}
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="none"
                    stroke="#10B981"
                    strokeWidth="12"
                    strokeDasharray={`${seg3} ${donutCirc}`}
                    strokeDashoffset={-(seg1 + seg2)}
                  />
                </>
              )}
            </svg>

            <div className="flex-1 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <span className="w-2 h-2 rounded-full bg-[#F97352]" />
                  No Website
                </span>
                <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                  {metrics.noWebsite.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <span className="w-2 h-2 rounded-full bg-[#5B3DF5]" />
                  Has Website
                </span>
                <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                  {metrics.withWebsite.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <span className="w-2 h-2 rounded-full bg-[#10B981]" />
                  Email Verified
                </span>
                <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                  {metrics.withEmail.toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Markets & Queries Progress Bars */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Queries & Markets
            </h3>
            <span className="text-xs font-mono-tabular text-slate-400">
              {metrics.total.toLocaleString()} leads
            </span>
          </div>

          <div className="mt-4 space-y-3.5">
            {metrics.topMarkets.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">
                Run a scrape to see lead breakdown across target queries and cities.
              </p>
            ) : (
              metrics.topMarkets.map(([label, count], idx) => {
                const pct = Math.round((count / donutTotal) * 100);
                const barColor =
                  idx === 0 ? 'bg-emerald-500' : idx === 1 ? 'bg-[#5B3DF5]' : 'bg-[#F97352]';
                return (
                  <div key={label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-300 truncate max-w-[200px]">
                        {label}
                      </span>
                      <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                        {count.toLocaleString()}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${barColor}`}
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Dark Indigo Engine Card */}
        <div
          className="rounded-2xl p-5 text-white flex flex-col justify-between border border-white/10"
          style={{
            background:
              'radial-gradient(115% 115% at 88% 12%, rgba(91, 61, 245, 0.65) 0%, rgba(36, 26, 82, 0.94) 55%, #121218 100%)',
          }}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Scraper Configuration</h3>
            <button
              type="button"
              onClick={() => onNavigateTab('settings')}
              className="inline-flex items-center gap-1 text-xs font-medium text-white/80 hover:text-white"
            >
              Manage
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="my-4">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold font-mono-tabular text-white">
                {settings.maxPagesPerGrid}
              </span>
              <span className="text-xs text-white/70">max pages per query</span>
            </div>
            <p className="mt-2 text-xs text-white/60 font-mono-tabular">
              Mode: {settings.scrapeMode === 'fast' ? 'Fast' : 'Deep'} · Website Scrape:{' '}
              {settings.scrapeWebsite ? 'On' : 'Off'} · Ultra Grid:{' '}
              {settings.ultraMode ? 'On' : 'Off'}
            </p>
          </div>

          <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs">
            <span className="text-white/60 font-mono-tabular">
              {sessions.length} archived sessions
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('scraper')}
              className="text-white font-semibold hover:underline"
            >
              Open Workspace →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
