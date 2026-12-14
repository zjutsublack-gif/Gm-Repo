export interface ScrapedLead {
  id: string;
  keyword: string;
  name: string;
  summary: string;
  fullAddress: string;
  streetAddress: string;
  streetNumber: string;
  city: string;
  zip: string;
  municipality: string;
  state: string;
  country: string;
  countryCode: string;
  language: string;
  locale: string;
  timezone: string;
  phone: string;
  phoneStandardFormat: string;
  internationalPhone: string;
  phoneUri: string;
  website: string;
  cleanWebsiteUrl: string;
  domain: string;
  email1: string;
  email2: string;
  facebook: string;
  instagram: string;
  linkedin: string;
  youtube: string;
  tiktok: string;
  twitter: string;
  yelp: string;
  whatsapp: string;
  telegram: string;
  pinterest: string;
  snapchat: string;
  firstCategory: string;
  secondCategory: string;
  allCategories: string;
  businessTypeId: string;
  claimedGoogleMyBusiness: string;
  reviewsCount: number;
  averageRating: string;
  businessStatus: string;
  hours: string;
  todaysHours: string;
  is24Hours: string;
  saturday: string;
  sunday: string;
  monday: string;
  tuesday: string;
  wednesday: string;
  thursday: string;
  friday: string;
  favicon_url: string;
  logo_url: string;
  facebook_pixel_id: string;
  gtm_container_id: string;
  latitude: string | number;
  longitude: string | number;
  coordinates: string;
  placeId: string;
  googleFeatureId: string;
  googleMapsInternalId: string;
  searchResultType: string;
  menuLink: string;
  gmbUrl: string;
  cid: string;
  googleKnowledgeUrl: string;
  kgmid: string;
  photosPageUrl: string;
  favicon: string;
  reviewUrl: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  accessibility: string;
  serviceOptions: string;
  crowd: string;
  amenities: string;
  fromTheBusiness: string;
  payments: string;
  offerings: string;
  parking: string;
  searchRank: number;
  localSeoScore: number | null;
  profileCompleteness: number | null;
  reviewScore: number | null;
  reviewGap: number | null;
  ratingGap: number | null;
  searchKeyword: string;
  searchCity: string;
  searchState: string;
  searchCountry: string;
  hasWebsite: string;
  hasPhone: string;
  hasHours: string;
  hasSummary: string;
  hasReviews: string;
  hasServices: string;
  websiteScraped?: boolean;
}

export interface WebsiteEnrichmentResult {
  url: string;
  emails: string[];
  socialLinks: {
    facebook: string;
    instagram: string;
    linkedin: string;
    youtube: string;
    tiktok: string;
    twitter: string;
    yelp: string;
    whatsapp: string;
    telegram: string;
    pinterest: string;
    snapchat: string;
  };
  favicon_url: string;
  logo_url: string;
  facebook_pixel_id: string;
  gtm_container_id: string;
}

const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
};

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

const EMAIL_BLACKLIST_EXT = /\.(png|jpe?g|gif|svg|webp|ico|css|js|woff2?|ttf|eot|mp4|mp3|pdf|zip)$/i;
const EMAIL_BLACKLIST_DOMAINS =
  /(sentry\.io|wixpress\.com|example\.com|domain\.com|email\.com|yoursite\.com|yourdomain\.com|schema\.org|w3\.org|latofonts\.com|fonts\.gstatic\.com|fontawesome\.com|wordpress\.org|w\.org)$/i;
const EMAIL_BLACKLIST_EXACT = new Set([
  'impallari@gmail.com',
  'contact@example.com',
  'user@domain.com',
  'email@example.com',
  'name@example.com',
]);

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&commat;/gi, '@')
    .replace(/&period;/gi, '.')
    .replace(/\\u0040/gi, '@')
    .replace(/%40/gi, '@');
}

function cleanAndDedupeEmails(rawEmails: string[], siteHostname = ''): string[] {
  const validPattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of rawEmails) {
    const email = raw.trim().replace(/^['"`<]+|['"`>.,;:!?]+$/g, '').toLowerCase();
    if (!email || !validPattern.test(email)) continue;
    const tld = email.split('.').pop() || '';
    if (/^\d+$/.test(tld)) continue; // filter package versions like pkg@1.2.3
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
  const decodedHtml = decodeHtmlEntities(html);

  // Raw email pattern across raw & decoded HTML
  const rawMatches = decodedHtml.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/gi) || [];
  foundEmails.push(...rawMatches);

  // mailto: links (quoted or unquoted)
  const mailtoRegex = /mailto:([^\s"'<>?&#]+)/gi;
  let m: RegExpExecArray | null;
  while ((m = mailtoRegex.exec(decodedHtml)) !== null) {
    try {
      foundEmails.push(decodeURIComponent(m[1]).trim());
    } catch {
      foundEmails.push(m[1].trim());
    }
  }

  // data-email / email attrs
  const attrEmailRegex = /(?:data-email|email|mail)=["']([^"']+@[^"']+)["']/gi;
  while ((m = attrEmailRegex.exec(decodedHtml)) !== null) {
    foundEmails.push(m[1]);
  }

  // [at] / (at) / {at} + optional [dot] obfuscation
  const obfRegex =
    /[a-zA-Z0-9._%+-]+\s*(?:\[\s*at\s*\]|\(\s*at\s*\)|\{\s*at\s*\}|＠)\s*[a-zA-Z0-9.-]+(?:\s*(?:\[\s*dot\s*\]|\(\s*dot\s*\))\s*[a-zA-Z]{2,}|\.[a-zA-Z]{2,})/gi;
  const obfMatches = decodedHtml.match(obfRegex) || [];
  for (const obf of obfMatches) {
    foundEmails.push(
      obf
        .replace(/\s*(?:\[\s*at\s*\]|\(\s*at\s*\)|\{\s*at\s*\}|＠)\s*/gi, '@')
        .replace(/\s*(?:\[\s*dot\s*\]|\(\s*dot\s*\))\s*/gi, '.')
    );
  }

  // Cloudflare email protection
  const cfRegex = /(?:data-cfemail=["']|\/cdn-cgi\/l\/email-protection#)([a-fA-F0-9]{4,})/gi;
  while ((m = cfRegex.exec(html)) !== null) {
    const decoded = decodeCloudflareEmail(m[1]);
    if (decoded.includes('@')) foundEmails.push(decoded);
  }

  target.emails.push(...foundEmails);

  const socialMatchers: Record<keyof WebsiteEnrichmentResult['socialLinks'], RegExp> = {
    facebook: /(?:https?:)?\/\/(?:www\.)?(?:facebook\.com|fb\.com)\/(?!sharer|share\.php|tr\?|plugins|dialog)[a-zA-Z0-9._%/?=-]+/i,
    instagram: /(?:https?:)?\/\/(?:www\.)?instagram\.com\/(?!p\/|reel\/|explore\/)[a-zA-Z0-9._%/?=-]+/i,
    linkedin: /(?:https?:)?\/\/(?:[a-z]{2,3}\.)?linkedin\.com\/(?:company|in)\/[a-zA-Z0-9._%/?=-]+/i,
    youtube: /(?:https?:)?\/\/(?:www\.)?youtube\.com\/(?:channel|user|c|@)[a-zA-Z0-9._%-]+/i,
    tiktok: /(?:https?:)?\/\/(?:www\.)?tiktok\.com\/@[a-zA-Z0-9._%-]+/i,
    twitter: /(?:https?:)?\/\/(?:www\.)?(?:twitter\.com|x\.com)\/(?!intent|share|home)[a-zA-Z0-9_]+/i,
    yelp: /(?:https?:)?\/\/(?:www\.)?yelp\.com\/biz\/[a-zA-Z0-9._%-]+/i,
    whatsapp: /(?:https?:)?\/\/(?:wa\.me|api\.whatsapp\.com|wa\.link)\/[^\s"'<>]+/i,
    telegram: /(?:https?:)?\/\/(?:t\.me|telegram\.me)\/[a-zA-Z0-9_]+/i,
    pinterest: /(?:https?:)?\/\/(?:www\.)?pinterest\.[a-z.]+\/(?!pin\/)[a-zA-Z0-9._%-]+/i,
    snapchat: /(?:https?:)?\/\/(?:www\.)?snapchat\.com\/add\/[a-zA-Z0-9._%-]+/i,
  };

  const normalizeSocialUrl = (href: string) =>
    href.startsWith('//') ? `https:${href}` : href;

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
      const candidates = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed['@graph'])
        ? [parsed, ...parsed['@graph']]
        : [parsed];
      for (const item of candidates) {
        if (typeof item?.email === 'string') {
          target.emails.push(item.email.replace(/^mailto:/i, ''));
        }
        const sameAs = item?.sameAs;
        if (Array.isArray(sameAs)) {
          for (const s of sameAs) {
            if (typeof s !== 'string') continue;
            for (const [key, pattern] of Object.entries(socialMatchers)) {
              const k = key as keyof WebsiteEnrichmentResult['socialLinks'];
              if (!target.socialLinks[k] && pattern.test(s)) {
                target.socialLinks[k] = normalizeSocialUrl(s);
              }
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
  const baseRootHost = baseUrl.hostname.replace(/^www\./i, '').toLowerCase();
  const baseCleanPath = baseUrl.pathname.replace(/\/+$/, '') || '/';

  const contactLinks: string[] = [];
  const aboutLinks: string[] = [];
  const seenUrls = new Set<string>();

  const contactPattern = /contact|get-in-touch|reach-us|enquir|inquir/i;
  const aboutPattern = /about|who-we-are|our-firm|our-company|team|staff|attorney|lawyer/i;

  const anchorRegex = /<a\s+(?:[^>]*?\s+)?href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = anchorRegex.exec(html)) !== null) {
    const href = m[1].trim();
    const text = (m[2] || '').replace(/<[^>]+>/g, ' ').trim();
    if (
      !href ||
      href.startsWith('#') ||
      href.startsWith('mailto:') ||
      href.startsWith('tel:') ||
      href.startsWith('javascript:')
    ) {
      continue;
    }

    try {
      const resolved = new URL(href, baseUrl.href);
      if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') continue;
      const resolvedRootHost = resolved.hostname.replace(/^www\./i, '').toLowerCase();
      if (resolvedRootHost !== baseRootHost) continue;

      const resolvedPath = resolved.pathname.replace(/\/+$/, '') || '/';
      if (resolvedPath === baseCleanPath) continue;
      if (/\.(pdf|jpg|jpeg|png|gif|svg|webp|zip|css|js)$/i.test(resolvedPath)) continue;

      const normalizedHref = `${resolved.origin}${resolvedPath}${resolved.search}`;
      if (seenUrls.has(normalizedHref)) continue;

      if (contactPattern.test(href) || contactPattern.test(text)) {
        seenUrls.add(normalizedHref);
        contactLinks.push(resolved.href);
      } else if (aboutPattern.test(href) || aboutPattern.test(text)) {
        seenUrls.add(normalizedHref);
        aboutLinks.push(resolved.href);
      }
    } catch {
      // ignore invalid url
    }
  }

  const chosen: string[] = [];
  // Always prioritize contact us + about us links from the page
  for (const c of contactLinks.slice(0, 2)) chosen.push(c);
  for (const a of aboutLinks.slice(0, 2)) chosen.push(a);

  // Add standard fallback paths if not already covered by discovered links
  const fallbacks = ['/contact-us', '/contact', '/about-us', '/about'];
  for (const path of fallbacks) {
    if (chosen.length >= 4) break;
    const candidate = `${baseUrl.origin}${path}`;
    const alreadyHasSimilar = chosen.some((u) => {
      try {
        return new URL(u).pathname.replace(/\/+$/, '') === path;
      } catch {
        return false;
      }
    });
    if (!alreadyHasSimilar) {
      chosen.push(candidate);
    }
  }

  return chosen.slice(0, 4);
}

async function fetchHtmlWithFallback(
  urlStr: string,
  timeoutMs = 4500
): Promise<{ html: string; finalUrl: URL } | null> {
  const tryFetch = async (targetUrl: string) => {
    const resp = await fetch(targetUrl, {
      method: 'GET',
      headers: BROWSER_HEADERS,
      signal: AbortSignal.timeout(timeoutMs),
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
    const html = await resp.text();
    let finalUrl: URL;
    try {
      finalUrl = new URL(resp.url || targetUrl);
    } catch {
      finalUrl = new URL(targetUrl);
    }
    return { html, finalUrl };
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

  const initialUrl = validatePublicHttpUrl(rawUrl);
  if (!initialUrl) return result;

  // 1. Fetch Homepage first
  const homeResp = await fetchHtmlWithFallback(initialUrl.href, 4500);
  if (!homeResp) return result;

  const activeBaseUrl = homeResp.finalUrl;
  extractDetailsFromHtml(homeResp.html, activeBaseUrl, result);

  // 2. Discover Contact Us / About Us links + fallback paths and fetch ALL in parallel
  const subpages = discoverSubpages(homeResp.html, activeBaseUrl);
  if (subpages.length > 0) {
    const subResults = await Promise.all(
      subpages.map((subUrl) => fetchHtmlWithFallback(subUrl, 4500))
    );
    for (const sub of subResults) {
      if (sub?.html) {
        extractDetailsFromHtml(sub.html, sub.finalUrl || activeBaseUrl, result);
      }
    }
  }

  result.emails = cleanAndDedupeEmails(result.emails, activeBaseUrl.hostname);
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

function computeLocalSeoScore(lead: Partial<ScrapedLead>, rank: number, maxReviews: number): number {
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

    const allCats: string[] = Array.isArray(d[13]) ? d[13].filter((c: unknown) => typeof c === 'string') : [];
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
    const todayMap: Record<string, string> = { sunday, monday, tuesday, wednesday, thursday, friday, saturday };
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

function getOrCreateJar(sessionId: string, clientCookies?: Record<string, string>): Map<string, string> {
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

  if (clientCookies && typeof clientCookies === 'object') {
    for (const [k, v] of Object.entries(clientCookies)) {
      if (typeof v === 'string' && !entry.cookies.has(k)) {
        entry.cookies.set(k, v);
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

function jarToRecord(jar: Map<string, string>): Record<string, string> {
  return Object.fromEntries(jar.entries());
}

export async function handleGeocode(rawLocation: unknown): Promise<{ status: number; body: unknown }> {
  const location = typeof rawLocation === 'string' ? rawLocation.trim() : '';
  if (!location) {
    return { status: 400, body: { error: 'Location string is required.' } };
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
        return {
          status: 200,
          body: {
            success: true,
            displayName: data[0].display_name || location,
            center: {
              lat: Number(((south + north) / 2).toFixed(6)),
              lng: Number(((west + east) / 2).toFixed(6)),
            },
            boundingBox: [south, north, west, east],
            grid,
          },
        };
      }
    }
    return { status: 200, body: { success: false, grid: [] } };
  } catch (err) {
    return {
      status: 500,
      body: {
        success: false,
        error: err instanceof Error ? err.message : 'Geocoding failed',
        grid: [],
      },
    };
  }
}

export async function handleScrapeMaps(payload: {
  searchTerm?: unknown;
  geoLocation?: unknown;
  sessionId?: unknown;
  cookies?: unknown;
  offset?: unknown;
  lat?: unknown;
  lng?: unknown;
  span?: unknown;
}): Promise<{ status: number; body: unknown }> {
  const searchTerm = typeof payload?.searchTerm === 'string' ? payload.searchTerm.trim() : '';
  const geoLocation = typeof payload?.geoLocation === 'string' ? payload.geoLocation.trim() : '';
  const sessionId =
    typeof payload?.sessionId === 'string' && payload.sessionId.trim()
      ? payload.sessionId.trim()
      : 'default';
  const clientCookies =
    payload?.cookies && typeof payload.cookies === 'object' && !Array.isArray(payload.cookies)
      ? (payload.cookies as Record<string, string>)
      : undefined;
  const offset = Number(payload?.offset) || 0;
  const lat = typeof payload?.lat === 'number' ? payload.lat : 30.2543755;
  const lng = typeof payload?.lng === 'number' ? payload.lng : -97.83812;
  const span = typeof payload?.span === 'number' ? payload.span : 25000;

  if (!searchTerm) {
    return { status: 400, body: { error: 'searchTerm is required.' } };
  }

  const jar = getOrCreateJar(sessionId, clientCookies);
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
        signal: AbortSignal.timeout(9000),
      });

      updateJarFromResponse(jar, resp);
      lastStatus = resp.status;

      if (resp.status === 429 || resp.url.includes('/sorry/')) {
        return {
          status: 429,
          body: {
            success: false,
            captchaRequired: true,
            error: 'Google rate-limit or CAPTCHA challenge triggered. Pause briefly and retry.',
            leads: [],
            sessionCookies: jarToRecord(jar),
          },
        };
      }

      rawText = await resp.text();

      if (
        rawText.includes('sorry/index') ||
        rawText.includes('unusual traffic') ||
        rawText.includes('solve this captcha')
      ) {
        return {
          status: 429,
          body: {
            success: false,
            captchaRequired: true,
            error: 'Google unusual traffic check triggered. Wait a moment before continuing.',
            leads: [],
            sessionCookies: jarToRecord(jar),
          },
        };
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

      await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
    }

    if (!rawText || (!rawText.startsWith(")]}'") && !rawText.startsWith('['))) {
      return {
        status: lastStatus >= 400 ? lastStatus : 502,
        body: {
          success: false,
          error: `Unexpected Google Maps response (HTTP ${lastStatus || 502})`,
          leads: [],
          sessionCookies: jarToRecord(jar),
        },
      };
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

    return {
      status: 200,
      body: {
        success: true,
        leads,
        sessionCookies: jarToRecord(jar),
      },
    };
  } catch (err) {
    return {
      status: 500,
      body: {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to query Google Maps',
        leads: [],
        sessionCookies: jarToRecord(jar),
      },
    };
  }
}

export async function handlePlaceDetails(rawPlaceId: unknown): Promise<{ status: number; body: unknown }> {
  const placeId = typeof rawPlaceId === 'string' ? rawPlaceId.trim() : '';
  if (!placeId) {
    return { status: 400, body: { error: 'placeId is required.' } };
  }

  try {
    const placeUrl = `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(placeId)}&hl=en`;
    const resp = await fetch(placeUrl, {
      headers: BROWSER_HEADERS,
      signal: AbortSignal.timeout(8000),
    });
    if (!resp.ok) {
      return { status: 200, body: { success: false, details: {} } };
    }
    const html = await resp.text();
    const ogDesc = html.match(/<meta\s+(?:property|name)=["']og:description["']\s+content=["']([^"']+)["']/i);
    const metaDesc = html.match(/<meta\s+name=["']description["']\s+content=["']([^"']+)["']/i);
    return {
      status: 200,
      body: {
        success: true,
        details: {
          extraSummary: ogDesc?.[1] || metaDesc?.[1] || '',
        },
      },
    };
  } catch {
    return { status: 200, body: { success: false, details: {} } };
  }
}

export async function handleScrapeWebsite(rawUrl: unknown): Promise<{ status: number; body: unknown }> {
  const url = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!url) {
    return { status: 400, body: { error: 'url is required.' } };
  }
  const details = await scrapeWebsiteDetails(url);
  return { status: 200, body: { success: true, details } };
}

export async function handleScrapeWebsiteBatch(rawUrls: unknown): Promise<{ status: number; body: unknown }> {
  const urls: string[] = Array.isArray(rawUrls)
    ? rawUrls.filter((u: unknown): u is string => typeof u === 'string' && u.trim().length > 0).slice(0, 25)
    : [];
  if (urls.length === 0) {
    return { status: 200, body: { success: true, results: [] } };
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
  return { status: 200, body: { success: true, results } };
}
