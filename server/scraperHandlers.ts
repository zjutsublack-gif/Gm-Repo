import type { ScrapedLead, WebsiteEnrichmentResult } from '../src/types/lead.ts';

export interface ApiRequest {
  method?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  body?: any;
  headers?: Record<string, string | string[] | undefined>;
}

export interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
  setHeader?: (name: string, value: string) => void;
  end?: (chunk?: string) => void;
}

const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
};

function readBody(req: ApiRequest): Record<string, unknown> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  return {};
}

function isPrivateOrBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  const ipv4Match = lower.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (ipv4Match) {
    const [, a, b] = ipv4Match.map(Number);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return true;
    }
  }
  return false;
}

function validatePublicHttpUrl(rawUrl: string): URL | null {
  try {
    const normalized = /^https?:\/\//i.test(rawUrl.trim())
      ? rawUrl.trim()
      : `https://${rawUrl.trim()}`;
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (isPrivateOrBlockedHost(parsed.hostname)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function decodeCloudflareEmail(hex: string): string {
  try {
    let out = '';
    const key = parseInt(hex.slice(0, 2), 16);
    for (let i = 2; i < hex.length; i += 2) {
      const charCode = parseInt(hex.slice(i, i + 2), 16) ^ key;
      out += String.fromCharCode(charCode);
    }
    return out;
  } catch {
    return '';
  }
}

const EMAIL_BLACKLIST_EXT =
  /\.(png|jpe?g|gif|svg|webp|ico|css|js|woff2?|ttf|eot|mp4|mp3|pdf|zip)$/i;
const EMAIL_BLACKLIST_DOMAINS =
  /(sentry\.io|wixpress\.com|example\.com|domain\.com|email\.com|yoursite\.com|yourdomain\.com|schema\.org|w3\.org|latofonts\.com|fonts\.gstatic\.com|fontawesome\.com|wordpress\.org|w\.org)$/i;
const EMAIL_BLACKLIST_EXACT = new Set([
  'impallari@gmail.com',
  'contact@example.com',
  'user@domain.com',
  'email@example.com',
  'name@example.com',
]);

function cleanAndDedupeEmails(rawEmails: string[], siteHostname = ''): string[] {
  const validPattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of rawEmails) {
    const email = raw.trim().replace(/^['"`<]+|['"`>.,;:!?]+$/g, '').toLowerCase();
    if (!email || !validPattern.test(email)) continue;
    if (EMAIL_BLACKLIST_EXT.test(email)) continue;
    if (EMAIL_BLACKLIST_DOMAINS.test(email)) continue;
    if (EMAIL_BLACKLIST_EXACT.has(email)) continue;
    if (email.startsWith('noreply@') || email.startsWith('no-reply@')) continue;
    if (email.length > 80) continue;
    if (!seen.has(email)) {
      seen.add(email);
      result.push(email);
    }
  }

  const cleanHost = siteHostname.replace(/^www\./i, '').toLowerCase();
  if (cleanHost) {
    result.sort((a, b) => {
      const aMatch = a.endsWith(`@${cleanHost}`) || a.includes(`.${cleanHost}`) ? 0 : 1;
      const bMatch = b.endsWith(`@${cleanHost}`) || b.includes(`.${cleanHost}`) ? 0 : 1;
      return aMatch - bMatch;
    });
  }

  return result;
}

function extractDetailsFromHtml(html: string, baseUrl: URL, target: WebsiteEnrichmentResult) {
  const foundEmails: string[] = [];
  const rawMatches = html.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/gi) || [];
  foundEmails.push(...rawMatches);

  const mailtoRegex = /href=["']mailto:([^"'?]+)/gi;
  let m: RegExpExecArray | null;
  while ((m = mailtoRegex.exec(html)) !== null) {
    try {
      foundEmails.push(decodeURIComponent(m[1]).trim());
    } catch {
      foundEmails.push(m[1].trim());
    }
  }

  const attrEmailRegex = /(?:data-email|email|mail)=["']([^"']+@[^"']+)["']/gi;
  while ((m = attrEmailRegex.exec(html)) !== null) {
    foundEmails.push(m[1]);
  }

  const obfRegex =
    /[a-zA-Z0-9._%+-]+\s*(?:\[\s*at\s*\]|\(\s*at\s*\)|＠)\s*[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/gi;
  const obfMatches = html.match(obfRegex) || [];
  for (const obf of obfMatches) {
    foundEmails.push(obf.replace(/\s*(?:\[\s*at\s*\]|\(\s*at\s*\)|＠)\s*/gi, '@'));
  }

  const cfRegex = /(?:data-cfemail=["']|\/cdn-cgi\/l\/email-protection#)([a-fA-F0-9]{4,})/gi;
  while ((m = cfRegex.exec(html)) !== null) {
    const decoded = decodeCloudflareEmail(m[1]);
    if (decoded.includes('@')) foundEmails.push(decoded);
  }

  target.emails.push(...foundEmails);

  const socialMatchers: Record<keyof WebsiteEnrichmentResult['socialLinks'], RegExp> = {
    facebook:
      /(?:https?:)?\/\/(?:www\.)?(?:facebook\.com|fb\.com)\/(?!sharer|share\.php|tr\?|plugins|dialog)[a-zA-Z0-9._%/?=-]+/i,
    instagram:
      /(?:https?:)?\/\/(?:www\.)?instagram\.com\/(?!p\/|reel\/|explore\/)[a-zA-Z0-9._%/?=-]+/i,
    linkedin:
      /(?:https?:)?\/\/(?:[a-z]{2,3}\.)?linkedin\.com\/(?:company|in)\/[a-zA-Z0-9._%/?=-]+/i,
    youtube: /(?:https?:)?\/\/(?:www\.)?youtube\.com\/(?:channel|user|c|@)[a-zA-Z0-9._%-]+/i,
    tiktok: /(?:https?:)?\/\/(?:www\.)?tiktok\.com\/@[a-zA-Z0-9._%-]+/i,
    twitter: /(?:https?:)?\/\/(?:www\.)?(?:twitter\.com|x\.com)\/(?!intent|share|home)[a-zA-Z0-9_]+/i,
    yelp: /(?:https?:)?\/\/(?:www\.)?yelp\.com\/biz\/[a-zA-Z0-9._%-]+/i,
    whatsapp: /(?:https?:)?\/\/(?:wa\.me|api\.whatsapp\.com|wa\.link)\/[^\s"'<>]+/i,
    telegram: /(?:https?:)?\/\/(?:t\.me|telegram\.me)\/[a-zA-Z0-9_]+/i,
    pinterest: /(?:https?:)?\/\/(?:www\.)?pinterest\.[a-z.]+\/(?!pin\/)[a-zA-Z0-9._%-]+/i,
    snapchat: /(?:https?:)?\/\/(?:www\.)?snapchat\.com\/add\/[a-zA-Z0-9._%-]+/i,
  };

  const normalizeSocialUrl = (href: string) => (href.startsWith('//') ? `https:${href}` : href);

  const hrefRegex = /href=["']([^"']+)["']/gi;
  while ((m = hrefRegex.exec(html)) !== null) {
    const href = m[1];
    if (!href || href.startsWith('#') || href === '/') continue;
    for (const [key, pattern] of Object.entries(socialMatchers)) {
      const k = key as keyof WebsiteEnrichmentResult['socialLinks'];
      if (!target.socialLinks[k] && pattern.test(href)) {
        target.socialLinks[k] = normalizeSocialUrl(href);
      }
    }
  }

  const ldRegex = /<script\s+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  while ((m = ldRegex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(m[1]);
      const sameAs = parsed.sameAs || parsed['@graph']?.[0]?.sameAs;
      if (Array.isArray(sameAs)) {
        for (const item of sameAs) {
          if (typeof item !== 'string') continue;
          for (const [key, pattern] of Object.entries(socialMatchers)) {
            const k = key as keyof WebsiteEnrichmentResult['socialLinks'];
            if (!target.socialLinks[k] && pattern.test(item)) {
              target.socialLinks[k] = normalizeSocialUrl(item);
            }
          }
        }
      }
    } catch {
      // ignore invalid JSON-LD
    }
  }

  if (!target.facebook_pixel_id) {
    const fbq = html.match(/fbq\s*\(\s*['"]init['"],\s*['"](\d+)['"]/i);
    if (fbq) target.facebook_pixel_id = fbq[1];
  }
  if (!target.gtm_container_id) {
    const gtm = html.match(/GTM-[A-Z0-9]{4,}/i);
    if (gtm) target.gtm_container_id = gtm[0].toUpperCase();
  }

  if (!target.favicon_url) {
    const fav =
      html.match(/<link[^>]+rel=["'](?:shortcut )?icon["'][^>]+href=["']([^"']+)["']/i) ||
      html.match(/<link[^>]+href=["']([^"']+)["'][^>]+rel=["'](?:shortcut )?icon["']/i);
    if (fav?.[1]) {
      try {
        target.favicon_url = new URL(fav[1], baseUrl.href).href;
      } catch {
        target.favicon_url = fav[1];
      }
    }
  }

  if (!target.logo_url) {
    const ogImg = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i);
    const logoImg =
      html.match(/<img[^>]+(?:class|id|alt)=["'][^"']*logo[^"']*["'][^>]+src=["']([^"']+)["']/i) ||
      html.match(/<img[^>]+src=["']([^"']+)["'][^>]+(?:class|id|alt)=["'][^"']*logo[^"']*["']/i);
    const rawLogo = ogImg?.[1] || logoImg?.[1];
    if (rawLogo) {
      try {
        target.logo_url = new URL(rawLogo, baseUrl.href).href;
      } catch {
        target.logo_url = rawLogo;
      }
    }
  }
}

function discoverSubpages(html: string, baseUrl: URL): string[] {
  const candidates: string[] = [];
  const patterns = [/contact/i, /about/i, /team/i, /reach-us/i, /get-in-touch/i];
  const anchorRegex = /<a\s+(?:[^>]*?\s+)?href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = anchorRegex.exec(html)) !== null) {
    const href = m[1];
    const text = m[2] || '';
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:'))
      continue;
    if (patterns.some((p) => p.test(href) || p.test(text))) {
      try {
        const resolved = new URL(href, baseUrl.href);
        if (resolved.origin === baseUrl.origin && resolved.href !== baseUrl.href) {
          candidates.push(resolved.href);
        }
      } catch {
        // ignore invalid url
      }
    }
  }
  return [...new Set(candidates)].slice(0, 2);
}

async function fetchHtmlWithFallback(urlStr: string): Promise<string | null> {
  const tryFetch = async (targetUrl: string) => {
    const resp = await fetch(targetUrl, {
      method: 'GET',
      headers: BROWSER_HEADERS,
      signal: AbortSignal.timeout(3800),
      redirect: 'follow',
    });
    if (!resp.ok) return null;
    const contentType = (resp.headers.get('content-type') || '').toLowerCase();
    if (
      contentType &&
      !contentType.includes('text/html') &&
      !contentType.includes('application/xhtml') &&
      !contentType.includes('text/plain')
    ) {
      return null;
    }
    return await resp.text();
  };

  try {
    return await tryFetch(urlStr);
  } catch {
    if (urlStr.startsWith('https://')) {
      try {
        return await tryFetch(`http://${urlStr.slice(8)}`);
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function scrapeWebsiteDetails(rawUrl: string): Promise<WebsiteEnrichmentResult> {
  const result: WebsiteEnrichmentResult = {
    url: rawUrl,
    emails: [],
    socialLinks: {
      facebook: '',
      instagram: '',
      linkedin: '',
      youtube: '',
      tiktok: '',
      twitter: '',
      yelp: '',
      whatsapp: '',
      telegram: '',
      pinterest: '',
      snapchat: '',
    },
    favicon_url: '',
    logo_url: '',
    facebook_pixel_id: '',
    gtm_container_id: '',
  };

  const baseUrl = validatePublicHttpUrl(rawUrl);
  if (!baseUrl) return result;

  const homeHtml = await fetchHtmlWithFallback(baseUrl.href);
  if (!homeHtml) return result;

  extractDetailsFromHtml(homeHtml, baseUrl, result);

  const subpages = discoverSubpages(homeHtml, baseUrl);
  if (subpages.length > 0) {
    const subHtmls = await Promise.all(subpages.map((sub) => fetchHtmlWithFallback(sub)));
    for (const subHtml of subHtmls) {
      if (subHtml) {
        extractDetailsFromHtml(subHtml, baseUrl, result);
      }
    }
  }

  result.emails = cleanAndDedupeEmails(result.emails, baseUrl.hostname);
  return result;
}

function findMerchantDescription(node: unknown): string {
  if (!node || !Array.isArray(node)) return '';
  if (
    Array.isArray(node[1]) &&
    typeof node[1][0] === 'string' &&
    node[1][0].includes('merchantdescription')
  ) {
    if (typeof node[0] === 'string') return node[0];
    if (Array.isArray(node[0]) && typeof node[0][0] === 'string') return node[0][0];
  }
  for (const child of node) {
    const found = findMerchantDescription(child);
    if (found) return found;
  }
  return '';
}

function computeProfileCompleteness(lead: Partial<ScrapedLead>): number {
  const checks = [
    !!lead.website,
    !!lead.phone,
    !!lead.hours,
    !!lead.summary,
    !!lead.menuLink,
    (lead.reviewsCount || 0) > 0,
    !!lead.averageRating,
    !!lead.firstCategory,
    !!lead.fullAddress,
    !!lead.placeId,
    lead.claimedGoogleMyBusiness === 'Yes',
    !!lead.serviceOptions,
    !!lead.accessibility,
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

function computeLocalSeoScore(
  lead: Partial<ScrapedLead>,
  rank: number,
  maxReviews: number
): number {
  const rankScore = Math.max(0, 100 - ((rank || 1) - 1) * 5);
  const revScore = maxReviews > 0 ? Math.min(100, ((lead.reviewsCount || 0) / maxReviews) * 100) : 0;
  const ratingScore = lead.averageRating ? (parseFloat(lead.averageRating) / 5) * 100 : 0;
  const completeness = computeProfileCompleteness(lead);
  return Math.round(rankScore * 0.4 + revScore * 0.3 + ratingScore * 0.2 + completeness * 0.1);
}

function parseGoogleMapsPayload(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  json: any,
  keywordQuery: string,
  searchKeyword: string,
  searchCity: string
): ScrapedLead[] {
  const items = json?.[0]?.[1];
  if (!Array.isArray(items)) return [];

  const leads: ScrapedLead[] = [];

  for (const entry of items) {
    const d = entry?.[14];
    if (!d) continue;

    const name = (typeof d[11] === 'string' ? d[11].replace(/,/g, ' ') : '') || '';
    if (!name) continue;

    const summary = findMerchantDescription(d) || '';
    const fullAddress = (typeof d[39] === 'string' ? d[39].replace(/,/g, ' ') : '') || '';

    let phone = '';
    let phoneStandardFormat = '';
    if (d[178]?.[0]) {
      const p0 = d[178][0][0] || '';
      const p3 = d[178][0][3] || '';
      phone = p3 || p0 || '';
      const digits = phone.replace(/\D/g, '');
      if (digits.length === 10) {
        phoneStandardFormat = `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
      } else if (digits.length === 11 && digits[0] === '1') {
        phoneStandardFormat = `(${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
      } else {
        phoneStandardFormat = phone;
      }
    }

    let website = '';
    let domain = '';
    if (d[7]?.[0]) {
      website = d[7][0];
      domain = d[7][1] || '';
      if (!domain && website) {
        try {
          domain = new URL(website).hostname.replace(/^www\./, '');
        } catch {
          domain = '';
        }
      }
    }

    const allCats: string[] = Array.isArray(d[13])
      ? d[13].filter((c: unknown) => typeof c === 'string')
      : [];
    const firstCategory = allCats[0] || '';
    const secondCategory = allCats[1] || '';
    const allCategories = allCats.join(', ');

    let averageRating = '';
    let reviewsCount = 0;
    if (d[4]) {
      if (d[4][9]) reviewsCount = Number(d[4][9]) || 0;
      else if (d[4][8]) reviewsCount = Number(d[4][8]) || 0;
      else if (d[4][1]) {
        const parsed = parseInt(String(d[4][1]).replace(/,/g, ''), 10);
        if (!isNaN(parsed)) reviewsCount = parsed;
      } else if (d[4][3]?.[1]) {
        const parsed = parseInt(String(d[4][3][1]).replace(/,/g, ''), 10);
        if (!isNaN(parsed)) reviewsCount = parsed;
      }
      averageRating = d[4][7] != null ? String(d[4][7]) : '';
    }

    let streetAddress = '';
    let municipality = '';
    if (Array.isArray(d[2])) {
      const addrArr = d[2];
      if (addrArr.length === 2 || addrArr.length === 4) {
        streetAddress = String(addrArr[0] || '').replace(/,/g, ' ');
        municipality = String(addrArr[1] || '').replace(/,/g, ' ');
      } else if (addrArr.length === 3) {
        streetAddress = String(addrArr[0] || '').replace(/,/g, ' ');
        municipality = String(addrArr[2] || '').replace(/,/g, ' ');
      }
    }

    let latitude: string | number = '';
    let longitude: string | number = '';
    let coordinates = '';
    if (d[9]?.[2] != null) {
      latitude = d[9][2];
      longitude = d[9][3] ?? '';
      coordinates = longitude !== '' ? `${latitude},${longitude}` : '';
    }

    const placeId = d[78] || '';
    const gmbUrl = placeId ? `https://www.google.com/maps/place/?q=place_id:${placeId}` : '';
    const kgmid = d[89] || '';
    const googleKnowledgeUrl = kgmid ? `https://www.google.com/search?kgmid=${kgmid}` : '';
    const claimedGoogleMyBusiness = d[49] === null ? 'Yes' : 'No';
    const businessStatus = d[88]?.[0] === 'CLOSED' ? 'permanently closed' : 'open';

    const city = d[183]?.[1]?.[3] || '';
    const zip = d[183]?.[1]?.[4] || '';
    const state = d[183]?.[1]?.[5] || '';
    const country = d[183]?.[1]?.[6] || '';
    const countryCode = country;
    const timezone = d[30] || '';

    let saturday = '';
    let sunday = '';
    let monday = '';
    let tuesday = '';
    let wednesday = '';
    let thursday = '';
    let friday = '';
    const hoursParts: string[] = [];
    const rawHours = Array.isArray(d[203]?.[0])
      ? d[203][0]
      : Array.isArray(d[34]?.[1])
      ? d[34][1]
      : null;

    if (Array.isArray(rawHours)) {
      for (const row of rawHours) {
        if (!row?.[0]) continue;
        const day = String(row[0]);
        let val = '';
        if (row[3]?.[0]?.[0]) {
          val = String(row[3][0][0]).replace(/–/g, '-');
        } else if (typeof row[1] === 'string') {
          val = row[1].replace(/–/g, '-');
        } else if (Array.isArray(row[1])) {
          val = row[1].map((s: unknown) => String(s).replace(/–/g, '-')).join(' | ');
        }
        if (val) hoursParts.push(`${day}: ${val}`);
        switch (day.toLowerCase()) {
          case 'saturday': saturday = val; break;
          case 'sunday': sunday = val; break;
          case 'monday': monday = val; break;
          case 'tuesday': tuesday = val; break;
          case 'wednesday': wednesday = val; break;
          case 'thursday': thursday = val; break;
          case 'friday': friday = val; break;
        }
      }
    }
    const hours = hoursParts.join('; ');
    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const todayMap: Record<string, string> = {
      sunday,
      monday,
      tuesday,
      wednesday,
      thursday,
      friday,
      saturday,
    };
    const todaysHours = todayMap[dayNames[new Date().getDay()]] || '';
    const is24Hours = hours.toLowerCase().includes('open 24 hours') ? 'Yes' : hours ? 'No' : '';

    let menuLink = '';
    if (d[38]?.[0]) menuLink = d[38][0];
    else if (d[75]?.[0]?.[0]?.[2]?.[0]?.[1]?.[2]?.[0]) {
      menuLink = d[75][0][0][2][0][1][2][0];
    }

    const favicon = website
      ? `https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=${encodeURIComponent(website)}&size=48`
      : '';

    let cid = '';
    if (typeof d[10] === 'string') {
      try {
        const parts = d[10].split(':');
        if (parts[1]) cid = BigInt(parts[1]).toString();
      } catch {
        cid = '';
      }
    }

    let accessibility = '';
    let serviceOptions = '';
    let crowd = '';
    let amenities = '';
    let fromTheBusiness = '';
    let payments = '';
    let offerings = '';
    let parking = '';

    if (Array.isArray(d[100]?.[1])) {
      for (const attr of d[100][1]) {
        const label = attr?.[1];
        const values = attr?.[2];
        if (!label || !Array.isArray(values)) continue;
        const lower = String(label).replace(/\s+/g, '_').toLowerCase();
        const joined = values.map((v: unknown[]) => v?.[1]).filter(Boolean).join(', ');
        if (lower.includes('accessibility')) accessibility = joined;
        else if (lower.includes('service')) serviceOptions = joined;
        else if (lower.includes('crowd')) crowd = joined;
        else if (lower.includes('amenities')) amenities = joined;
        else if (lower.includes('business')) fromTheBusiness = joined;
        else if (lower.includes('payment')) payments = joined;
        else if (lower.includes('offering')) offerings = joined;
        else if (lower.includes('parking')) parking = joined;
      }
    }

    const googleFeatureId = d[10] || '';
    let cleanWebsiteUrl = '';
    let utmSource = '';
    let utmMedium = '';
    let utmCampaign = '';
    if (website) {
      try {
        const u = new URL(website);
        utmSource = u.searchParams.get('utm_source') || '';
        utmMedium = u.searchParams.get('utm_medium') || '';
        utmCampaign = u.searchParams.get('utm_campaign') || '';
        ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach((p) =>
          u.searchParams.delete(p)
        );
        cleanWebsiteUrl = u.toString();
      } catch {
        cleanWebsiteUrl = website;
      }
    }

    const photosPageUrl = placeId
      ? `https://www.google.com/maps/place/?q=place_id:${placeId}#photos`
      : '';
    const reviewUrl = placeId
      ? `https://search.google.com/local/reviews?placeid=${placeId}`
      : '';
    const internationalPhone = d[178]?.[0]?.[3] || phone;
    const phoneUri = phone ? `tel:${phone.replace(/\D/g, '')}` : '';
    const streetNumber = streetAddress ? streetAddress.match(/^\d+[\w-]*/)?.[0] || '' : '';
    const searchResultType = d[32]?.[1]?.[0] || 'Local Business';
    const googleMapsInternalId = googleFeatureId || placeId;
    const businessTypeId = firstCategory
      ? `category_${firstCategory.replace(/\s+/g, '_').toLowerCase()}`
      : 'establishment';

    const lead: ScrapedLead = {
      id: placeId || cid || `${name}-${latitude}-${longitude}`,
      keyword: keywordQuery,
      name,
      summary,
      fullAddress,
      streetAddress,
      streetNumber,
      city,
      zip,
      municipality,
      state,
      country,
      countryCode,
      language: 'en',
      locale: 'en_US',
      timezone,
      phone,
      phoneStandardFormat,
      internationalPhone,
      phoneUri,
      website,
      cleanWebsiteUrl,
      domain,
      email1: '',
      email2: '',
      facebook: '',
      instagram: '',
      linkedin: '',
      youtube: '',
      tiktok: '',
      twitter: '',
      yelp: '',
      whatsapp: '',
      telegram: '',
      pinterest: '',
      snapchat: '',
      firstCategory,
      secondCategory,
      allCategories,
      businessTypeId,
      claimedGoogleMyBusiness,
      reviewsCount,
      averageRating,
      businessStatus,
      hours,
      todaysHours,
      is24Hours,
      saturday,
      sunday,
      monday,
      tuesday,
      wednesday,
      thursday,
      friday,
      favicon_url: '',
      logo_url: '',
      facebook_pixel_id: '',
      gtm_container_id: '',
      latitude,
      longitude,
      coordinates,
      placeId,
      googleFeatureId,
      googleMapsInternalId,
      searchResultType,
      menuLink,
      gmbUrl,
      cid,
      googleKnowledgeUrl,
      kgmid,
      photosPageUrl,
      favicon,
      reviewUrl,
      utmSource,
      utmMedium,
      utmCampaign,
      accessibility,
      serviceOptions,
      crowd,
      amenities,
      fromTheBusiness,
      payments,
      offerings,
      parking: parking || amenities,
      searchRank: 0,
      localSeoScore: null,
      profileCompleteness: null,
      reviewScore: null,
      reviewGap: null,
      ratingGap: null,
      searchKeyword,
      searchCity: searchCity || city,
      searchState: state,
      searchCountry: country,
      hasWebsite: website ? 'Yes' : 'No',
      hasPhone: phone ? 'Yes' : 'No',
      hasHours: hours ? 'Yes' : 'No',
      hasSummary: summary ? 'Yes' : 'No',
      hasReviews: reviewsCount > 0 ? 'Yes' : 'No',
      hasServices: serviceOptions ? 'Yes' : 'No',
    };

    leads.push(lead);
  }

  return leads;
}

const sessionJars = new Map<string, { cookies: Map<string, string>; updatedAt: number }>();

function getOrCreateJar(
  sessionId: string,
  incomingCookies?: Record<string, string>
): Map<string, string> {
  const now = Date.now();
  for (const [id, entry] of sessionJars.entries()) {
    if (now - entry.updatedAt > 30 * 60 * 1000) {
      sessionJars.delete(id);
    }
  }
  let entry = sessionJars.get(sessionId);
  if (!entry) {
    entry = { cookies: new Map<string, string>(), updatedAt: now };
    sessionJars.set(sessionId, entry);
  } else {
    entry.updatedAt = now;
  }

  if (incomingCookies && typeof incomingCookies === 'object') {
    for (const [k, v] of Object.entries(incomingCookies)) {
      if (typeof k === 'string' && typeof v === 'string' && k.trim()) {
        entry.cookies.set(k.trim(), v);
      }
    }
  }

  return entry.cookies;
}

function updateJarFromResponse(jar: Map<string, string>, resp: Response) {
  const setCookies =
    typeof resp.headers.getSetCookie === 'function' ? resp.headers.getSetCookie() : [];
  for (const raw of setCookies) {
    const pair = raw.split(';')[0];
    const eq = pair.indexOf('=');
    if (eq > 0) {
      jar.set(pair.slice(0, eq).trim(), pair.slice(eq + 1).trim());
    }
  }
}

function formatCookieHeader(jar: Map<string, string>): string {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
}

function serializeJar(jar: Map<string, string>): Record<string, string> {
  return Object.fromEntries(jar.entries());
}

export function handleHealth(_req: ApiRequest, res: ApiResponse) {
  return res.status(200).json({ ok: true, timestamp: Date.now() });
}

export async function handleGeocode(req: ApiRequest, res: ApiResponse) {
  if (req.method === 'OPTIONS') return res.status(204).end?.();
  if (req.method && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = readBody(req);
  const location = typeof body.location === 'string' ? body.location.trim() : '';
  if (!location) {
    return res.status(400).json({ error: 'Location string is required.' });
  }

  const isUsZip = /^\d{5}(?:-\d{4})?$/.test(location);
  const looksLikePostal = /[0-9]/.test(location) && location.length <= 16 && !location.includes(',');
  const endpoints: string[] = [];

  if (looksLikePostal) {
    endpoints.push(
      `https://nominatim.openstreetmap.org/search?postalcode=${encodeURIComponent(location)}&format=json&limit=1`
    );
  }
  if (isUsZip) {
    endpoints.push(
      `https://nominatim.openstreetmap.org/search?postalcode=${encodeURIComponent(location)}&countrycodes=us&format=json&limit=1`
    );
  }
  endpoints.push(
    `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(location)}&format=json&limit=1`
  );

  try {
    for (const endpoint of endpoints) {
      const resp = await fetch(endpoint, {
        headers: {
          'User-Agent': 'BoltMapsScraperWeb/1.0',
          Referer: 'https://www.google.com/',
        },
        signal: AbortSignal.timeout(7000),
      });
      if (!resp.ok) continue;
      const data = await resp.json();
      if (Array.isArray(data) && data.length > 0 && Array.isArray(data[0].boundingbox)) {
        const [south, north, west, east] = data[0].boundingbox.map(Number);
        const latStep = (north - south) / 3;
        const lngStep = (east - west) / 3;
        const grid: Array<{ lat: number; lng: number }> = [];
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 3; c++) {
            grid.push({
              lat: Number((south + (r + 0.5) * latStep).toFixed(6)),
              lng: Number((west + (c + 0.5) * lngStep).toFixed(6)),
            });
          }
        }
        return res.status(200).json({
          success: true,
          displayName: data[0].display_name || location,
          center: {
            lat: Number(((south + north) / 2).toFixed(6)),
            lng: Number(((west + east) / 2).toFixed(6)),
          },
          boundingBox: [south, north, west, east],
          grid,
        });
      }
    }
    return res.status(200).json({ success: false, grid: [] });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Geocoding failed',
      grid: [],
    });
  }
}

export async function handleScrapeMaps(req: ApiRequest, res: ApiResponse) {
  if (req.method === 'OPTIONS') return res.status(204).end?.();
  if (req.method && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = readBody(req);
  const searchTerm = typeof body.searchTerm === 'string' ? body.searchTerm.trim() : '';
  const geoLocation = typeof body.geoLocation === 'string' ? body.geoLocation.trim() : '';
  const sessionId =
    typeof body.sessionId === 'string' && body.sessionId.trim()
      ? body.sessionId.trim()
      : 'default';
  const incomingCookies =
    body.cookies && typeof body.cookies === 'object'
      ? (body.cookies as Record<string, string>)
      : undefined;
  const offset = Number(body.offset) || 0;
  const lat = typeof body.lat === 'number' ? body.lat : 30.2543755;
  const lng = typeof body.lng === 'number' ? body.lng : -97.83812;
  const span = typeof body.span === 'number' ? body.span : 25000;

  if (!searchTerm) {
    return res.status(400).json({ error: 'searchTerm is required.' });
  }

  const jar = getOrCreateJar(sessionId, incomingCookies);
  if (jar.size === 0) {
    try {
      const warmup = await fetch('https://www.google.com/', {
        headers: BROWSER_HEADERS,
        signal: AbortSignal.timeout(5000),
      });
      updateJarFromResponse(jar, warmup);
    } catch {
      // continue even if warmup fails
    }
  }

  const combinedQuery = geoLocation ? `${searchTerm} in ${geoLocation}` : searchTerm;
  const nearParam = geoLocation ? `&near=${encodeURIComponent(geoLocation)}` : '';
  const mapUrl =
    `https://www.google.com/search?tbm=map&authuser=0&hl=en&gl=us` +
    `&pb=!4m8!1m3!1d${span}!2d${lng}!3d${lat}!3m2!1i1024!2i768!4f13.1!7i20!8i${offset}!10b1` +
    `&q=${encodeURIComponent(combinedQuery)}${nearParam}`;

  try {
    let rawText = '';
    let lastStatus = 0;

    for (let attempt = 0; attempt < 3; attempt++) {
      const cookieStr = formatCookieHeader(jar);
      const resp = await fetch(mapUrl, {
        headers: {
          ...BROWSER_HEADERS,
          Accept: '*/*',
          Referer: 'https://www.google.com/',
          ...(cookieStr ? { Cookie: cookieStr } : {}),
        },
        signal: AbortSignal.timeout(8000),
      });

      updateJarFromResponse(jar, resp);
      lastStatus = resp.status;

      if (resp.status === 429 || resp.url.includes('/sorry/')) {
        return res.status(429).json({
          success: false,
          captchaRequired: true,
          error: 'Google rate-limit or CAPTCHA challenge triggered. Pause briefly and retry.',
          leads: [],
          cookies: serializeJar(jar),
        });
      }

      rawText = await resp.text();

      if (
        rawText.includes('sorry/index') ||
        rawText.includes('unusual traffic') ||
        rawText.includes('solve this captcha')
      ) {
        return res.status(429).json({
          success: false,
          captchaRequired: true,
          error: 'Google unusual traffic check triggered. Wait a moment before continuing.',
          leads: [],
          cookies: serializeJar(jar),
        });
      }

      if (resp.ok && (rawText.startsWith(")]}'") || rawText.startsWith('['))) {
        break;
      }

      if (resp.status === 400) {
        jar.clear();
        try {
          const rewarm = await fetch('https://www.google.com/', {
            headers: BROWSER_HEADERS,
            signal: AbortSignal.timeout(5000),
          });
          updateJarFromResponse(jar, rewarm);
        } catch {
          // ignore warmup retry failure
        }
      }

      await new Promise((resolve) => setTimeout(resolve, 650 * (attempt + 1)));
    }

    if (!rawText || (!rawText.startsWith(")]}'") && !rawText.startsWith('['))) {
      return res.status(lastStatus >= 400 ? lastStatus : 502).json({
        success: false,
        error: `Unexpected Google Maps response (HTTP ${lastStatus || 502})`,
        leads: [],
        cookies: serializeJar(jar),
      });
    }

    const cleaned = rawText.startsWith(")]}'") ? rawText.slice(4) : rawText;
    const parsed = JSON.parse(cleaned);
    const rawLeads = parseGoogleMapsPayload(parsed, combinedQuery, searchTerm, geoLocation);

    const maxReviews = Math.max(...rawLeads.map((l) => l.reviewsCount || 0), 1);
    const avgRating =
      rawLeads.reduce((acc, l) => acc + (parseFloat(l.averageRating) || 0), 0) /
      (rawLeads.length || 1);
    const avgReviews =
      rawLeads.reduce((acc, l) => acc + (l.reviewsCount || 0), 0) / (rawLeads.length || 1);

    const leads = rawLeads.map((lead, idx) => {
      const rank = offset + idx + 1;
      return {
        ...lead,
        searchRank: rank,
        profileCompleteness: computeProfileCompleteness(lead),
        reviewScore: Math.min(100, Math.round((lead.reviewsCount / maxReviews) * 100)),
        localSeoScore: computeLocalSeoScore(lead, rank, maxReviews),
        reviewGap: Math.round(avgReviews - (lead.reviewsCount || 0)),
        ratingGap: parseFloat((avgRating - (parseFloat(lead.averageRating) || 0)).toFixed(1)),
      };
    });

    return res.status(200).json({
      success: true,
      leads,
      cookies: serializeJar(jar),
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Failed to query Google Maps',
      leads: [],
      cookies: serializeJar(jar),
    });
  }
}

export async function handlePlaceDetails(req: ApiRequest, res: ApiResponse) {
  if (req.method === 'OPTIONS') return res.status(204).end?.();
  if (req.method && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = readBody(req);
  const placeId = typeof body.placeId === 'string' ? body.placeId.trim() : '';
  if (!placeId) {
    return res.status(400).json({ error: 'placeId is required.' });
  }

  try {
    const placeUrl = `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(placeId)}&hl=en`;
    const resp = await fetch(placeUrl, {
      headers: BROWSER_HEADERS,
      signal: AbortSignal.timeout(7000),
    });
    if (!resp.ok) {
      return res.status(200).json({ success: false, details: {} });
    }
    const html = await resp.text();
    const ogDesc = html.match(
      /<meta\s+(?:property|name)=["']og:description["']\s+content=["']([^"']+)["']/i
    );
    const metaDesc = html.match(/<meta\s+name=["']description["']\s+content=["']([^"']+)["']/i);
    return res.status(200).json({
      success: true,
      details: {
        extraSummary: ogDesc?.[1] || metaDesc?.[1] || '',
      },
    });
  } catch {
    return res.status(200).json({ success: false, details: {} });
  }
}

export async function handleScrapeWebsite(req: ApiRequest, res: ApiResponse) {
  if (req.method === 'OPTIONS') return res.status(204).end?.();
  if (req.method && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = readBody(req);
  const url = typeof body.url === 'string' ? body.url.trim() : '';
  if (!url) {
    return res.status(400).json({ error: 'url is required.' });
  }
  const details = await scrapeWebsiteDetails(url);
  return res.status(200).json({ success: true, details });
}

export async function handleScrapeWebsiteBatch(req: ApiRequest, res: ApiResponse) {
  if (req.method === 'OPTIONS') return res.status(204).end?.();
  if (req.method && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = readBody(req);
  const urls: string[] = Array.isArray(body.urls)
    ? body.urls
        .filter((u: unknown): u is string => typeof u === 'string' && u.trim().length > 0)
        .slice(0, 25)
    : [];
  if (urls.length === 0) {
    return res.status(200).json({ success: true, results: [] });
  }

  const results: WebsiteEnrichmentResult[] = new Array(urls.length);
  const concurrency = 5;
  let cursor = 0;

  async function worker() {
    while (cursor < urls.length) {
      const index = cursor++;
      results[index] = await scrapeWebsiteDetails(urls[index]);
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, urls.length) }, () => worker()));
  return res.status(200).json({ success: true, results });
}
