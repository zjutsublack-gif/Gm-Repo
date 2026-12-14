export interface ScrapedLead {
  id?: string;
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

export type ScrapeMode = 'fast' | 'deep';

export interface ScraperSettings {
  scrapeWebsite: boolean;
  ultraMode: boolean;
  scrapeMode: ScrapeMode;
  exactCategoryMatch: boolean;
  exactCategoryText: string;
  delayMs: number;
  maxPagesPerGrid: number;
  exportOnlyNoWebsite: boolean;
  exportOnlyNotClaimed: boolean;
  customExportFields: string[] | null;
  theme: 'dark' | 'light';
}

export interface ScrapeHistorySession {
  id: string;
  createdAt: number;
  note: string;
  keywords: string[];
  totalLeads: number;
  uniqueLeads: number;
  emailsFound: number;
  phonesFound: number;
  avgSeoScore: number | null;
  leads: ScrapedLead[];
}

export interface InterruptedSessionState {
  id: string;
  startedAt: number;
  keywords: string[];
  currentIndex: number;
  totalLeads: number;
  settingsSnapshot: {
    scrapeWebsite: boolean;
    ultraMode: boolean;
    scrapeMode: ScrapeMode;
  };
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
