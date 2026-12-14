import type { ScrapedLead, ScraperSettings, WebsiteEnrichmentResult } from '../types/lead';

export function parseKeywordEntry(raw: string): { searchTerm: string; geoLocation: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/\s+in\s+/i);
  if (match && match.index !== undefined) {
    const searchTerm = trimmed.slice(0, match.index).trim();
    const geoLocation = trimmed.slice(match.index + match[0].length).trim();
    if (searchTerm && geoLocation) {
      return { searchTerm, geoLocation };
    }
  }
  return { searchTerm: trimmed, geoLocation: '' };
}

export function parseKeywordList(input: string): string[] {
  return input
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parseUploadedKeywordText(content: string): string[] {
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const keywords: string[] = [];
  for (const line of lines) {
    if (line.includes(',')) {
      const parts = line
        .split(',')
        .map((p) => p.replace(/^["']|["']$/g, '').trim())
        .filter(Boolean);
      keywords.push(...parts);
    } else {
      keywords.push(line.replace(/^["']|["']$/g, '').trim());
    }
  }
  // Skip header if user uploaded CSV with "keyword" column header
  if (keywords.length > 1 && /^(keywords?|query|search)$/i.test(keywords[0])) {
    keywords.shift();
  }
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

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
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
}): Promise<void> {
  const {
    leadsToEnrich,
    allLeads,
    keywordIndex,
    totalKeywords,
    currentKeyword,
    controller,
    onProgress,
    onLeadsUpdate,
  } = params;

  const queue = leadsToEnrich.filter(
    (l) => l.website && l.website.trim().length > 0 && !l.websiteScraped
  );
  if (queue.length === 0) return;

  const batchSize = 4;
  const batches: ScrapedLead[][] = [];
  for (let i = 0; i < queue.length; i += batchSize) {
    batches.push(queue.slice(i, i + batchSize));
  }

  let completedCount = 0;
  let batchCursor = 0;
  const maxConcurrentBatches = 3;

  async function batchWorker() {
    while (batchCursor < batches.length) {
      await controller.waitIfPaused();
      if (controller.isStopped()) break;

      const batchIndex = batchCursor++;
      const batch = batches[batchIndex];

      onProgress({
        keywordIndex,
        totalKeywords,
        currentKeyword,
        gridIndex: 0,
        totalGrids: 1,
        currentPage: 1,
        message: `Scanning Home, Contact Us & About Us pages (${Math.min(completedCount + batch.length, queue.length)}/${queue.length})...`,
        phase: 'websites',
      });

      try {
        const wResp = await fetch('/api/scrape/website-batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ urls: batch.map((b) => b.website) }),
        });
        if (wResp.ok) {
          const wData = await wResp.json();
          if (wData.success && Array.isArray(wData.results)) {
            wData.results.forEach((res: WebsiteEnrichmentResult, idx: number) => {
              const target = batch[idx];
              if (!target || !res) return;
              target.websiteScraped = true;
              const emails = Array.isArray(res.emails) ? res.emails.filter(Boolean) : [];
              target.email1 = emails[0] || target.email1 || '';
              target.email2 = emails[1] || (emails[0] && target.email2 !== emails[0] ? target.email2 : '') || '';
              target.facebook = res.socialLinks?.facebook || target.facebook || '';
              target.instagram = res.socialLinks?.instagram || target.instagram || '';
              target.linkedin = res.socialLinks?.linkedin || target.linkedin || '';
              target.youtube = res.socialLinks?.youtube || target.youtube || '';
              target.tiktok = res.socialLinks?.tiktok || target.tiktok || '';
              target.twitter = res.socialLinks?.twitter || target.twitter || '';
              target.yelp = res.socialLinks?.yelp || target.yelp || '';
              target.whatsapp = res.socialLinks?.whatsapp || target.whatsapp || '';
              target.telegram = res.socialLinks?.telegram || target.telegram || '';
              target.pinterest = res.socialLinks?.pinterest || target.pinterest || '';
              target.snapchat = res.socialLinks?.snapchat || target.snapchat || '';
              target.favicon_url = res.favicon_url || target.favicon_url || '';
              target.logo_url = res.logo_url || target.logo_url || '';
              target.facebook_pixel_id = res.facebook_pixel_id || target.facebook_pixel_id || '';
              target.gtm_container_id = res.gtm_container_id || target.gtm_container_id || '';
            });
            onLeadsUpdate([...allLeads], keywordIndex);
          }
        }
      } catch {
        // continue on batch failure
      } finally {
        completedCount += batch.length;
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(maxConcurrentBatches, batches.length) }, () => batchWorker())
  );
}

export async function runScrapeJob(params: {
  keywords: string[];
  startIndex: number;
  existingLeads: ScrapedLead[];
  settings: ScraperSettings;
  controller: ScrapeController;
  onProgress: (progress: ScrapeProgressUpdate) => void;
  onLeadsUpdate: (leads: ScrapedLead[], keywordIndex: number) => void;
}): Promise<{ completed: boolean; finalLeads: ScrapedLead[] }> {
  const { keywords, startIndex, existingLeads, settings, controller, onProgress, onLeadsUpdate } = params;

  const seenMap = new Map<string, ScrapedLead>();
  for (const lead of existingLeads) {
    seenMap.set(getLeadUniqueKey(lead), lead);
  }
  const collected = [...existingLeads];
  const sessionId = `scrape-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  let sessionCookies: Record<string, string> = {};

  for (let kIdx = startIndex; kIdx < keywords.length; kIdx++) {
    await controller.waitIfPaused();
    if (controller.isStopped()) {
      return { completed: false, finalLeads: collected };
    }

    const rawKeyword = keywords[kIdx];
    const parsed = parseKeywordEntry(rawKeyword);
    if (!parsed) continue;

    // Resolve Ultra Mode 3x3 grid if enabled and geoLocation present
    let grids: Array<{ lat?: number; lng?: number; label: string }> = [
      { label: 'Standard Search' },
    ];

    if (settings.ultraMode && parsed.geoLocation) {
      onProgress({
        keywordIndex: kIdx,
        totalKeywords: keywords.length,
        currentKeyword: rawKeyword,
        gridIndex: 0,
        totalGrids: 1,
        currentPage: 0,
        message: `Resolving "${parsed.geoLocation}" area for Ultra Mode 3x3 grid...`,
        phase: 'maps',
      });

      try {
        const geoResp = await fetch('/api/scrape/geocode', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ location: parsed.geoLocation }),
        });
        const geoData = await geoResp.json();
        if (geoData.success && Array.isArray(geoData.grid) && geoData.grid.length > 0) {
          grids = [
            { label: 'City Overview' },
            ...geoData.grid.map((pt: { lat: number; lng: number }, idx: number) => ({
              lat: pt.lat,
              lng: pt.lng,
              label: `Sub-region ${idx + 1}/9`,
            })),
          ];
        }
      } catch {
        // fallback to standard search
      }
    }

    const matchedForKeyword: ScrapedLead[] = [];

    for (let gIdx = 0; gIdx < grids.length; gIdx++) {
      await controller.waitIfPaused();
      if (controller.isStopped()) {
        return { completed: false, finalLeads: collected };
      }

      const grid = grids[gIdx];
      let offset = 0;
      let page = 1;
      let consecutiveEmpty = 0;

      while (page <= settings.maxPagesPerGrid) {
        await controller.waitIfPaused();
        if (controller.isStopped()) {
          return { completed: false, finalLeads: collected };
        }

        onProgress({
          keywordIndex: kIdx,
          totalKeywords: keywords.length,
          currentKeyword: rawKeyword,
          gridIndex: gIdx,
          totalGrids: grids.length,
          currentPage: page,
          message: `Scanning ${grid.label} · Page ${page} for "${rawKeyword}"`,
          phase: 'maps',
        });

        try {
          const resp = await fetch('/api/scrape/maps', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              searchTerm: parsed.searchTerm,
              geoLocation: parsed.geoLocation,
              sessionId,
              cookies: sessionCookies,
              offset,
              lat: grid.lat,
              lng: grid.lng,
            }),
          });

          if (resp.status === 429) {
            onProgress({
              keywordIndex: kIdx,
              totalKeywords: keywords.length,
              currentKeyword: rawKeyword,
              gridIndex: gIdx,
              totalGrids: grids.length,
              currentPage: page,
              message: 'Google rate limit detected. Waiting 6s before continuing...',
              phase: 'warning',
            });
            await sleep(6000);
            consecutiveEmpty++;
            if (consecutiveEmpty >= 2) break;
            continue;
          }

          if (!resp.ok) {
            consecutiveEmpty++;
            if (consecutiveEmpty >= 2) break;
            await sleep(1200);
            continue;
          }

          const data = await resp.json();
          if (data.sessionCookies && typeof data.sessionCookies === 'object') {
            sessionCookies = data.sessionCookies;
          }
          const pageLeads: ScrapedLead[] = Array.isArray(data.leads) ? data.leads : [];

          if (pageLeads.length === 0) {
            break;
          }

          let addedThisPage = 0;
          for (const lead of pageLeads) {
            if (settings.exactCategoryMatch && settings.exactCategoryText.trim()) {
              const targetCat = settings.exactCategoryText.trim().toLowerCase();
              const catMatch =
                lead.firstCategory.toLowerCase().includes(targetCat) ||
                lead.secondCategory.toLowerCase().includes(targetCat) ||
                lead.allCategories.toLowerCase().includes(targetCat);
              if (!catMatch) continue;
            }

            const key = getLeadUniqueKey(lead);
            const existing = seenMap.get(key);
            if (!existing) {
              seenMap.set(key, lead);
              collected.push(lead);
              matchedForKeyword.push(lead);
              addedThisPage++;
            } else if (!existing.websiteScraped) {
              matchedForKeyword.push(existing);
            }
          }

          if (addedThisPage > 0) {
            consecutiveEmpty = 0;
            onLeadsUpdate([...collected], kIdx);
          } else {
            consecutiveEmpty++;
            if (consecutiveEmpty >= 2) break;
          }

          offset += 20;
          page++;
          if (!settings.scrapeWebsite && settings.delayMs > 0) {
            await sleep(settings.delayMs + Math.random() * 250);
          }
        } catch {
          consecutiveEmpty++;
          if (consecutiveEmpty >= 2) break;
          await sleep(1500);
        }
      }
    }

    // Deep Mode enrichment for leads found in this keyword
    if (settings.scrapeMode === 'deep' && matchedForKeyword.length > 0 && !controller.isStopped()) {
      onProgress({
        keywordIndex: kIdx,
        totalKeywords: keywords.length,
        currentKeyword: rawKeyword,
        gridIndex: grids.length - 1,
        totalGrids: grids.length,
        currentPage: 1,
        message: `Deep Mode: Enriching ${Math.min(matchedForKeyword.length, 30)} place cards...`,
        phase: 'deep',
      });

      const slice = matchedForKeyword.filter((l) => l.placeId && !l.summary).slice(0, 30);
      for (const lead of slice) {
        await controller.waitIfPaused();
        if (controller.isStopped()) break;
        try {
          const dResp = await fetch('/api/scrape/place-details', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ placeId: lead.placeId }),
          });
          const dData = await dResp.json();
          if (dData.success && dData.details?.extraSummary) {
            lead.summary = dData.details.extraSummary;
            lead.hasSummary = 'Yes';
          }
        } catch {
          // ignore per-card error
        }
      }
      onLeadsUpdate([...collected], kIdx);
    }

    // Website enrichment (emails, social links, pixels, logos)
    if (settings.scrapeWebsite && matchedForKeyword.length > 0 && !controller.isStopped()) {
      await enrichLeadsWebsites({
        leadsToEnrich: matchedForKeyword,
        allLeads: collected,
        keywordIndex: kIdx,
        totalKeywords: keywords.length,
        currentKeyword: rawKeyword,
        controller,
        onProgress,
        onLeadsUpdate,
      });
    }
  }

  return { completed: true, finalLeads: collected };
}
