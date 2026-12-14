import React from 'react';
import { X, ExternalLink, Mail, Phone, Globe, MapPin, Star, Clock, ShieldCheck } from 'lucide-react';
import type { ScrapedLead } from '../types/lead';

interface LeadDetailDrawerProps {
  lead: ScrapedLead | null;
  onClose: () => void;
}

export const LeadDetailDrawer: React.FC<LeadDetailDrawerProps> = ({ lead, onClose }) => {
  if (!lead) return null;

  const socials = [
    { label: 'Facebook', url: lead.facebook },
    { label: 'Instagram', url: lead.instagram },
    { label: 'LinkedIn', url: lead.linkedin },
    { label: 'YouTube', url: lead.youtube },
    { label: 'TikTok', url: lead.tiktok },
    { label: 'Twitter / X', url: lead.twitter },
    { label: 'Yelp', url: lead.yelp },
    { label: 'WhatsApp', url: lead.whatsapp },
    { label: 'Telegram', url: lead.telegram },
    { label: 'Pinterest', url: lead.pinterest },
    { label: 'Snapchat', url: lead.snapchat },
  ].filter((s) => s.url);

  const days = [
    { name: 'Monday', value: lead.monday },
    { name: 'Tuesday', value: lead.tuesday },
    { name: 'Wednesday', value: lead.wednesday },
    { name: 'Thursday', value: lead.thursday },
    { name: 'Friday', value: lead.friday },
    { name: 'Saturday', value: lead.saturday },
    { name: 'Sunday', value: lead.sunday },
  ].filter((d) => d.value);

  const attributes = [
    { label: 'Service Options', value: lead.serviceOptions },
    { label: 'Accessibility', value: lead.accessibility },
    { label: 'Amenities', value: lead.amenities },
    { label: 'Offerings', value: lead.offerings },
    { label: 'Payments', value: lead.payments },
    { label: 'Crowd', value: lead.crowd },
    { label: 'From Business', value: lead.fromTheBusiness },
  ].filter((a) => a.value);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[1px]" onClick={onClose}>
      <aside
        className="w-full max-w-xl h-full overflow-y-auto bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 p-6 flex flex-col gap-6"
        onClick={(e) => e.stopPropagation()}
        aria-label="Lead Details"
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200/80 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 leading-snug">
              {lead.name}
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{lead.firstCategory || 'Business'}</span>
              {lead.averageRating && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-mono-tabular text-slate-700 dark:text-slate-300">
                    <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                    {lead.averageRating} ({lead.reviewsCount.toLocaleString()})
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>{lead.claimedGoogleMyBusiness === 'Yes' ? 'Claimed GMB' : 'Unclaimed GMB'}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Close detail drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Local SEO Audit Metrics */}
        <section>
          <h3 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 mb-3">
            Local SEO Audit
          </h3>
          <div className="grid grid-cols-4 gap-4 py-3.5 px-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-[#F7F8FA] dark:bg-slate-950/60">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">SEO Score</div>
              <div className="mt-1 text-lg font-bold font-mono-tabular text-[#5B3DF5] dark:text-indigo-400">
                {lead.localSeoScore ?? '—'}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Profile</div>
              <div className="mt-1 text-lg font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
                {lead.profileCompleteness != null ? `${lead.profileCompleteness}%` : '—'}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Rank</div>
              <div className="mt-1 text-lg font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
                #{lead.searchRank || '—'}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Review Gap</div>
              <div className="mt-1 text-lg font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
                {lead.reviewGap != null ? (lead.reviewGap > 0 ? `+${lead.reviewGap}` : lead.reviewGap) : '—'}
              </div>
            </div>
          </div>
        </section>

        {/* Contact & Location */}
        <section className="space-y-3">
          <h3 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
            Contact & Location
          </h3>
          <div className="space-y-2.5 text-sm">
            {lead.fullAddress && (
              <div className="flex items-start gap-3 text-slate-700 dark:text-slate-300">
                <MapPin className="w-4 h-4 mt-0.5 shrink-0 text-slate-400" />
                <span>{lead.fullAddress}</span>
              </div>
            )}
            {lead.phoneStandardFormat && (
              <div className="flex items-center gap-3">
                <Phone className="w-4 h-4 shrink-0 text-slate-400" />
                <a
                  href={lead.phoneUri || `tel:${lead.phoneStandardFormat}`}
                  className="font-mono-tabular text-slate-900 dark:text-slate-100 hover:text-[#5B3DF5]"
                >
                  {lead.phoneStandardFormat}
                </a>
              </div>
            )}
            {lead.website && (
              <div className="flex items-center gap-3 min-w-0">
                <Globe className="w-4 h-4 shrink-0 text-slate-400" />
                <a
                  href={lead.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="truncate text-[#5B3DF5] dark:text-indigo-400 hover:underline inline-flex items-center gap-1.5"
                >
                  <span className="truncate">{lead.cleanWebsiteUrl || lead.website}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
              </div>
            )}
            {(lead.email1 || lead.email2) && (
              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 mt-0.5 shrink-0 text-slate-400" />
                <div className="flex flex-col gap-1">
                  {lead.email1 && (
                    <a
                      href={`mailto:${lead.email1}`}
                      className="font-mono-tabular text-emerald-600 dark:text-emerald-400 hover:underline"
                    >
                      {lead.email1}
                    </a>
                  )}
                  {lead.email2 && (
                    <a
                      href={`mailto:${lead.email2}`}
                      className="font-mono-tabular text-emerald-600 dark:text-emerald-400 hover:underline"
                    >
                      {lead.email2}
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Summary */}
        {lead.summary && (
          <section className="space-y-2">
            <h3 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
              Business Summary
            </h3>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {lead.summary}
            </p>
          </section>
        )}

        {/* Socials & Tracking */}
        {(socials.length > 0 || lead.facebook_pixel_id || lead.gtm_container_id) && (
          <section className="space-y-3">
            <h3 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
              Social Profiles & Marketing Tags
            </h3>
            {socials.length > 0 && (
              <div className="flex flex-wrap gap-3 text-sm">
                {socials.map((s) => (
                  <a
                    key={s.label}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300 hover:text-[#5B3DF5] underline underline-offset-2"
                  >
                    {s.label}
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ))}
              </div>
            )}
            {(lead.facebook_pixel_id || lead.gtm_container_id) && (
              <div className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400 flex flex-wrap gap-4">
                {lead.facebook_pixel_id && <span>FB Pixel: {lead.facebook_pixel_id}</span>}
                {lead.gtm_container_id && <span>GTM: {lead.gtm_container_id}</span>}
              </div>
            )}
          </section>
        )}

        {/* Hours */}
        {days.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              Opening Hours
            </h3>
            <div className="divide-y divide-slate-200/80 dark:divide-slate-800 border border-slate-200/80 dark:border-slate-800 rounded-xl text-xs">
              {days.map((d) => (
                <div key={d.name} className="flex justify-between px-3 py-2">
                  <span className="font-medium text-slate-700 dark:text-slate-300">{d.name}</span>
                  <span className="font-mono-tabular text-slate-500 dark:text-slate-400">{d.value}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* GMB Attributes */}
        {attributes.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              Business Attributes
            </h3>
            <div className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
              {attributes.map((a) => (
                <div key={a.label}>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{a.label}: </span>
                  <span>{a.value}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Google IDs & Links */}
        <section className="pt-4 border-t border-slate-200/80 dark:border-slate-800 space-y-2 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono-tabular">
            {lead.placeId && <span>Place ID: {lead.placeId}</span>}
            {lead.cid && <span>CID: {lead.cid}</span>}
            {lead.coordinates && <span>Coords: {lead.coordinates}</span>}
          </div>
          <div className="flex flex-wrap gap-4 pt-1">
            {lead.gmbUrl && (
              <a
                href={lead.gmbUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#5B3DF5] dark:text-indigo-400 hover:underline inline-flex items-center gap-1 font-medium"
              >
                Open in Google Maps <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {lead.reviewUrl && (
              <a
                href={lead.reviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#5B3DF5] dark:text-indigo-400 hover:underline inline-flex items-center gap-1 font-medium"
              >
                Google Reviews <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </section>
      </aside>
    </div>
  );
};
