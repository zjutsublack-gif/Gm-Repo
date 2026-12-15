import React, { useMemo } from 'react';
import { Download } from 'lucide-react';
import type { ScrapedLead, ScraperSettings } from '../types/lead';
import { downloadCsv } from '../lib/exporter';

interface SeoInsightsViewProps {
  leads: ScrapedLead[];
  settings: ScraperSettings;
  onSelectLead: (lead: ScrapedLead) => void;
  onNavigateToScraper: () => void;
}

export const SeoInsightsView: React.FC<SeoInsightsViewProps> = ({
  leads,
  settings,
  onSelectLead,
  onNavigateToScraper,
}) => {
  const analytics = useMemo(() => {
    if (leads.length === 0) return null;

    const total = leads.length;
    const withWebsite = leads.filter((l) => !!l.website).length;
    const withoutWebsite = total - withWebsite;
    const claimed = leads.filter((l) => l.claimedGoogleMyBusiness === 'Yes').length;
    const unclaimed = total - claimed;
    const withEmail = leads.filter((l) => !!l.email1 || !!l.email2).length;
    const withPixelOrGtm = leads.filter((l) => !!l.facebook_pixel_id || !!l.gtm_container_id).length;

    const scored = leads.filter((l) => l.localSeoScore != null);
    const avgSeo =
      scored.length > 0
        ? Math.round(scored.reduce((s, l) => s + (l.localSeoScore || 0), 0) / scored.length)
        : 0;

    const completenessArr = leads.filter((l) => l.profileCompleteness != null);
    const avgCompleteness =
      completenessArr.length > 0
        ? Math.round(
            completenessArr.reduce((s, l) => s + (l.profileCompleteness || 0), 0) /
              completenessArr.length
          )
        : 0;

    const buckets = [
      { label: '80–100 · Strong', count: scored.filter((l) => (l.localSeoScore || 0) >= 80).length, color: 'bg-emerald-500' },
      { label: '60–79 · Moderate', count: scored.filter((l) => (l.localSeoScore || 0) >= 60 && (l.localSeoScore || 0) < 80).length, color: 'bg-[#5B3DF5]' },
      { label: '40–59 · Needs Work', count: scored.filter((l) => (l.localSeoScore || 0) >= 40 && (l.localSeoScore || 0) < 60).length, color: 'bg-amber-500' },
      { label: '0–39 · High Opportunity', count: scored.filter((l) => (l.localSeoScore || 0) < 40).length, color: 'bg-[#F97352]' },
    ];

    // High-opportunity prospects for agency outreach: missing website, unclaimed GMB, or low SEO score
    const opportunities = leads
      .filter((l) => !l.website || l.claimedGoogleMyBusiness !== 'Yes' || (l.localSeoScore ?? 100) < 55)
      .sort((a, b) => (a.localSeoScore ?? 0) - (b.localSeoScore ?? 0))
      .slice(0, 50);

    return {
      total,
      withWebsite,
      withoutWebsite,
      claimed,
      unclaimed,
      withEmail,
      withPixelOrGtm,
      avgSeo,
      avgCompleteness,
      buckets,
      opportunities,
    };
  }, [leads]);

  if (!analytics) {
    return (
      <div className="border border-slate-200/80 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 py-16 px-6 text-center">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          No SEO audit data available yet
        </h3>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          Run a Google Maps scrape first to calculate Local SEO scores, profile completeness, and agency outreach opportunities.
        </p>
        <button
          onClick={onNavigateToScraper}
          className="mt-5 px-4 py-2 text-sm font-semibold rounded-xl bg-[#111116] dark:bg-[#5B3DF5] text-white hover:opacity-90 transition-opacity"
        >
          Go to Scraper
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Hero Summary Strip */}
      <div
        className="rounded-2xl p-6 text-white border border-white/10 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-5"
        style={{
          background:
            'radial-gradient(110% 110% at 90% 15%, rgba(91, 61, 245, 0.55) 0%, rgba(28, 24, 56, 0.92) 45%, #111116 100%)',
        }}
      >
        {[
          { label: 'Avg SEO Score', value: `${analytics.avgSeo} / 100`, tone: 'text-white' },
          { label: 'Avg Completeness', value: `${analytics.avgCompleteness}%`, tone: 'text-emerald-400' },
          {
            label: 'Missing Website',
            value: `${analytics.withoutWebsite} (${Math.round((analytics.withoutWebsite / analytics.total) * 100)}%)`,
            tone: 'text-[#F97352]',
          },
          {
            label: 'Unclaimed GMB',
            value: `${analytics.unclaimed} (${Math.round((analytics.unclaimed / analytics.total) * 100)}%)`,
            tone: 'text-white',
          },
          { label: 'Emails Extracted', value: analytics.withEmail.toLocaleString(), tone: 'text-emerald-400' },
          { label: 'Pixel / GTM Found', value: analytics.withPixelOrGtm.toLocaleString(), tone: 'text-white' },
        ].map((metric) => (
          <div key={metric.label}>
            <div className="text-xs text-white/60">{metric.label}</div>
            <div className={`mt-1.5 text-xl font-bold font-mono-tabular ${metric.tone}`}>
              {metric.value}
            </div>
          </div>
        ))}
      </div>

      {/* Distribution Bars */}
      <div className="border border-slate-200/80 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Local SEO Score Distribution
          </h3>
          <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
            {analytics.total.toLocaleString()} evaluated listings
          </span>
        </div>

        <div className="space-y-3">
          {analytics.buckets.map((bucket) => {
            const pct = analytics.total > 0 ? Math.round((bucket.count / analytics.total) * 100) : 0;
            return (
              <div key={bucket.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">{bucket.label}</span>
                  <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                    {bucket.count.toLocaleString()} ({pct}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#F4F5F7] dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${bucket.color}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* High Opportunity Prospects Table */}
      <div className="border border-slate-200/80 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 overflow-hidden">
        <div className="p-4 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Top Agency Outreach Opportunities
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Listings without a website, unclaimed Google Business Profiles, or SEO score under 55.
            </p>
          </div>
          <button
            onClick={() =>
              downloadCsv(
                analytics.opportunities,
                { ...settings, exportOnlyNoWebsite: false, exportOnlyNotClaimed: false },
                `zeusscrape-seo-opportunities-${new Date().toISOString().slice(0, 10)}.csv`
              )
            }
            disabled={analytics.opportunities.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            Export Opportunities CSV
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#F7F8FA] dark:bg-slate-950 border-b border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-400">
              <tr>
                <th className="py-2.5 px-4 font-medium">Business</th>
                <th className="py-2.5 px-4 font-medium">Category · City</th>
                <th className="py-2.5 px-4 font-medium text-right">SEO Score</th>
                <th className="py-2.5 px-4 font-medium text-right">Reviews</th>
                <th className="py-2.5 px-4 font-medium">Gap Signals</th>
                <th className="py-2.5 px-4 font-medium">Phone</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
              {analytics.opportunities.map((lead) => {
                const signals: string[] = [];
                if (!lead.website) signals.push('No Website');
                if (lead.claimedGoogleMyBusiness !== 'Yes') signals.push('Unclaimed GMB');
                if ((lead.reviewGap ?? 0) > 10) signals.push(`-${lead.reviewGap} reviews vs avg`);
                if (signals.length === 0) signals.push('Low SEO Score');

                return (
                  <tr
                    key={lead.id || lead.name}
                    onClick={() => onSelectLead(lead)}
                    className="h-10 hover:bg-[#F7F8FA] dark:hover:bg-slate-800/50 cursor-pointer"
                  >
                    <td className="py-2 px-4 font-semibold text-slate-900 dark:text-slate-100 max-w-[220px] truncate">
                      {lead.name}
                    </td>
                    <td className="py-2 px-4 text-slate-600 dark:text-slate-400 max-w-[220px] truncate">
                      {[lead.firstCategory, lead.city].filter(Boolean).join(' · ') || '—'}
                    </td>
                    <td className="py-2 px-4 text-right font-mono-tabular font-semibold text-[#F97352]">
                      {lead.localSeoScore ?? '—'}
                    </td>
                    <td className="py-2 px-4 text-right font-mono-tabular text-slate-600 dark:text-slate-300">
                      {lead.reviewsCount.toLocaleString()}
                    </td>
                    <td className="py-2 px-4 text-slate-700 dark:text-slate-300">
                      {signals.join(' · ')}
                    </td>
                    <td className="py-2 px-4 font-mono-tabular text-slate-600 dark:text-slate-300">
                      {lead.phoneStandardFormat || '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
