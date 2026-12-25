import type { ScrapedLead, ScraperSettings } from '../types/lead';
import { apiRequest } from './apiClient';

export function parseKeywordEntry(raw: string): { searchTerm: string; geoLocation: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/\s+in\s+/i);
  if (match && match.index !== undefined) {
    const searchTerm = trimmed.slice(0, match.index).trim();
    const geoLocation = trimmed.slice(match.index + match[0].length).trim();
    if (searchTerm && geoLocation) return { searchTerm, geoLocation };
  }
  return { searchTerm: trimmed, geoLocation: '' };
}

export function parseKeywordList(input: string): string[] {
  return input.split(/[\n,]+/).map((value) => value.trim()).filter(Boolean);
}

export function parseUploadedKeywordText(content: string): string[] {
  const lines = content.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const keywords: string[] = [];
  for (const line of lines) {
    if (line.includes(',')) {
      keywords.push(...line.split(',').map((part) => part.replace(/^["']|["']$/g, '').trim()).filter(Boolean));
    } else keywords.push(line.replace(/^["']|["']$/g, '').trim());
  }
  if (keywords.length > 1 && /^(keywords?|query|search)$/i.test(keywords[0])) keywords.shift();
  return [...new Set(keywords)];
}

export function getLeadUniqueKey(lead: ScrapedLead): string {
  if (lead.placeId) return `pid:${lead.placeId}`;
  if (lead.cid) return `cid:${lead.cid}`;
  return `geo:${lead.name}|${lead.fullAddress}|${lead.phone}|${lead.latitude}|${lead.longitude}`;
}

export interface ScrapeProgressUpdate {
  keywordIndex: number;
  totalKeywords: number;
  currentKeyword: string;
  gridIndex: number;
  totalGrids: number;
  currentPage: number;
  message: string;
  phase: 'maps' | 'deep' | 'websites' | 'idle' | 'warning';
}
export interface ScrapeController {
  isStopped: () => boolean;
  waitIfPaused: () => Promise<void>;
}
interface BackendJob {
  id: string;
  status: 'queued' | 'running' | 'paused' | 'completed' | 'stopped' | 'failed';
  progress: ScrapeProgressUpdate;
  error?: string | null;
  keywords?: string[];
  settings?: Partial<ScraperSettings>;
  created_at?: string;
}

export async function controlScrapeJob(jobId: string, action: 'pause' | 'resume' | 'stop') {
  return apiRequest<{ ok: boolean; action: string }>(`/api/jobs/${encodeURIComponent(jobId)}/control`, {
    method: 'POST', body: JSON.stringify({ action }),
  });
}

export async function getActiveScrapeJob() {
  const response = await apiRequest<{ job: BackendJob | null }>('/api/jobs/active');
  return response.job;
}
export async function getScrapeJob(jobId: string) {
  const response = await apiRequest<{ job: BackendJob }>(`/api/jobs/${encodeURIComponent(jobId)}`);
  return response.job;
}

async function fetchLeads(): Promise<ScrapedLead[]> {
  const response = await apiRequest<{ leads: ScrapedLead[] }>('/api/data/leads');
  return Array.isArray(response.leads) ? response.leads : [];
}

async function watchJob(jobId: string, options: {
  controller?: ScrapeController;
  onProgress: (progress: ScrapeProgressUpdate) => void;
  onLeadsUpdate: (leads: ScrapedLead[], keywordIndex: number) => void;
}): Promise<{ completed: boolean; finalLeads: ScrapedLead[] }> {
  let lastLeadsRefresh = 0;
  let stopSent = false;
  let latestLeads: ScrapedLead[] = [];
  while (true) {
    if (options.controller?.isStopped() && !stopSent) {
      stopSent = true;
      try { await controlScrapeJob(jobId, 'stop'); } catch { /* next poll reports terminal state */ }
    }
    const response = await apiRequest<{ job: BackendJob }>(`/api/jobs/${encodeURIComponent(jobId)}`);
    const job = response.job;
    if (job.progress) options.onProgress(job.progress);
    const now = Date.now();
    if (now - lastLeadsRefresh >= 4000 || ['completed', 'stopped', 'failed'].includes(job.status)) {
      latestLeads = await fetchLeads();
      options.onLeadsUpdate(latestLeads, job.progress?.keywordIndex || 0);
      lastLeadsRefresh = now;
    }
    if (job.status === 'completed') return { completed: true, finalLeads: latestLeads };
    if (job.status === 'stopped') return { completed: false, finalLeads: latestLeads };
    if (job.status === 'failed') throw new Error(job.error || 'The Railway scrape job failed.');
    await new Promise((resolve) => window.setTimeout(resolve, 1500));
  }
}

export async function runScrapeJob(params: {
  keywords: string[];
  startIndex: number;
  existingLeads: ScrapedLead[];
  settings: ScraperSettings;
  controller: ScrapeController;
  onProgress: (progress: ScrapeProgressUpdate) => void;
  onLeadsUpdate: (leads: ScrapedLead[], keywordIndex: number) => void;
  onJobCreated?: (jobId: string) => void;
}): Promise<{ completed: boolean; finalLeads: ScrapedLead[] }> {
  const response = await apiRequest<{ job: BackendJob }>('/api/jobs', {
    method: 'POST',
    body: JSON.stringify({ keywords: params.keywords, startIndex: params.startIndex, initialLeads: params.existingLeads, settings: params.settings }),
  });
  params.onJobCreated?.(response.job.id);
  return watchJob(response.job.id, params);
}

export async function enrichLeadsWebsites(params: {
  leadsToEnrich: ScrapedLead[];
  allLeads: ScrapedLead[];
  keywordIndex: number;
  totalKeywords: number;
  currentKeyword: string;
  controller: ScrapeController;
  onProgress: (progress: ScrapeProgressUpdate) => void;
  onLeadsUpdate: (leads: ScrapedLead[], keywordIndex: number) => void;
  onJobCreated?: (jobId: string) => void;
}): Promise<void> {
  const response = await apiRequest<{ job: BackendJob }>('/api/jobs', {
    method: 'POST',
    body: JSON.stringify({ mode: 'enrich', keywords: ['Existing Leads'], initialLeads: params.allLeads }),
  });
  params.onJobCreated?.(response.job.id);
  const result = await watchJob(response.job.id, params);
  if (!result.completed) throw new Error('Website enrichment was stopped before completion.');
}

export async function monitorExistingJob(jobId: string, options: {
  onProgress: (progress: ScrapeProgressUpdate) => void;
  onLeadsUpdate: (leads: ScrapedLead[], keywordIndex: number) => void;
}) {
  return watchJob(jobId, options);
}
