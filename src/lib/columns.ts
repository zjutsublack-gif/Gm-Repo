import type { ScrapedLead } from '../types/lead';

export type ColumnGroup = 'core' | 'contact' | 'seo' | 'hours' | 'meta';

export interface ColumnDef {
  key: keyof ScrapedLead;
  label: string;
  group: ColumnGroup;
  numeric?: boolean;
  isLink?: boolean;
  isEmail?: boolean;
}

export const ALL_COLUMNS: ColumnDef[] = [
  // Core
  { key: 'keyword', label: 'Keyword', group: 'core' },
  { key: 'name', label: 'Name', group: 'core' },
  { key: 'firstCategory', label: 'Category', group: 'core' },
  { key: 'averageRating', label: 'Rating', group: 'core', numeric: true },
  { key: 'reviewsCount', label: 'Reviews', group: 'core', numeric: true },
  { key: 'phoneStandardFormat', label: 'Phone', group: 'core', numeric: true },
  { key: 'website', label: 'Website', group: 'core', isLink: true },
  { key: 'email1', label: 'Email 1', group: 'core', isEmail: true },
  { key: 'fullAddress', label: 'Full Address', group: 'core' },
  { key: 'city', label: 'City', group: 'core' },
  { key: 'state', label: 'State', group: 'core' },
  { key: 'claimedGoogleMyBusiness', label: 'Claimed', group: 'core' },
  { key: 'localSeoScore', label: 'Local SEO Score', group: 'core', numeric: true },

  // Contact & Socials
  { key: 'phone', label: 'Raw Phone', group: 'contact', numeric: true },
  { key: 'internationalPhone', label: 'International Phone', group: 'contact', numeric: true },
  { key: 'phoneUri', label: 'Phone URI', group: 'contact' },
  { key: 'cleanWebsiteUrl', label: 'Clean Website URL', group: 'contact', isLink: true },
  { key: 'domain', label: 'Domain', group: 'contact' },
  { key: 'email2', label: 'Email 2', group: 'contact', isEmail: true },
  { key: 'facebook', label: 'Facebook', group: 'contact', isLink: true },
  { key: 'instagram', label: 'Instagram', group: 'contact', isLink: true },
  { key: 'linkedin', label: 'LinkedIn', group: 'contact', isLink: true },
  { key: 'youtube', label: 'YouTube', group: 'contact', isLink: true },
  { key: 'tiktok', label: 'TikTok', group: 'contact', isLink: true },
  { key: 'twitter', label: 'Twitter / X', group: 'contact', isLink: true },
  { key: 'yelp', label: 'Yelp', group: 'contact', isLink: true },
  { key: 'whatsapp', label: 'WhatsApp', group: 'contact', isLink: true },
  { key: 'telegram', label: 'Telegram', group: 'contact', isLink: true },
  { key: 'pinterest', label: 'Pinterest', group: 'contact', isLink: true },
  { key: 'snapchat', label: 'Snapchat', group: 'contact', isLink: true },
  { key: 'facebook_pixel_id', label: 'Facebook Pixel ID', group: 'contact', numeric: true },
  { key: 'gtm_container_id', label: 'GTM Container ID', group: 'contact', numeric: true },
  { key: 'favicon_url', label: 'Favicon URL', group: 'contact', isLink: true },
  { key: 'logo_url', label: 'Logo URL', group: 'contact', isLink: true },

  // SEO & Audit
  { key: 'searchRank', label: 'Search Rank', group: 'seo', numeric: true },
  { key: 'profileCompleteness', label: 'Profile Completeness %', group: 'seo', numeric: true },
  { key: 'reviewScore', label: 'Review Score', group: 'seo', numeric: true },
  { key: 'reviewGap', label: 'Review Gap', group: 'seo', numeric: true },
  { key: 'ratingGap', label: 'Rating Gap', group: 'seo', numeric: true },
  { key: 'secondCategory', label: 'Second Category', group: 'seo' },
  { key: 'allCategories', label: 'All Categories', group: 'seo' },
  { key: 'businessStatus', label: 'Business Status', group: 'seo' },
  { key: 'summary', label: 'Summary', group: 'seo' },
  { key: 'hasWebsite', label: 'Has Website', group: 'seo' },
  { key: 'hasPhone', label: 'Has Phone', group: 'seo' },
  { key: 'hasHours', label: 'Has Hours', group: 'seo' },
  { key: 'hasSummary', label: 'Has Summary', group: 'seo' },
  { key: 'hasReviews', label: 'Has Reviews', group: 'seo' },
  { key: 'hasServices', label: 'Has Services', group: 'seo' },

  // Hours & Features
  { key: 'hours', label: 'Hours', group: 'hours' },
  { key: 'todaysHours', label: "Today's Hours", group: 'hours' },
  { key: 'is24Hours', label: '24 Hours', group: 'hours' },
  { key: 'monday', label: 'Monday', group: 'hours' },
  { key: 'tuesday', label: 'Tuesday', group: 'hours' },
  { key: 'wednesday', label: 'Wednesday', group: 'hours' },
  { key: 'thursday', label: 'Thursday', group: 'hours' },
  { key: 'friday', label: 'Friday', group: 'hours' },
  { key: 'saturday', label: 'Saturday', group: 'hours' },
  { key: 'sunday', label: 'Sunday', group: 'hours' },
  { key: 'accessibility', label: 'Accessibility', group: 'hours' },
  { key: 'serviceOptions', label: 'Service Options', group: 'hours' },
  { key: 'crowd', label: 'Crowd', group: 'hours' },
  { key: 'amenities', label: 'Amenities', group: 'hours' },
  { key: 'fromTheBusiness', label: 'From Business', group: 'hours' },
  { key: 'payments', label: 'Payments', group: 'hours' },
  { key: 'offerings', label: 'Offerings', group: 'hours' },
  { key: 'parking', label: 'Parking', group: 'hours' },

  // Location & Google IDs
  { key: 'streetAddress', label: 'Street Address', group: 'meta' },
  { key: 'streetNumber', label: 'Street Number', group: 'meta', numeric: true },
  { key: 'zip', label: 'Zip', group: 'meta', numeric: true },
  { key: 'municipality', label: 'Municipality', group: 'meta' },
  { key: 'country', label: 'Country', group: 'meta' },
  { key: 'countryCode', label: 'Country Code', group: 'meta' },
  { key: 'timezone', label: 'Timezone', group: 'meta' },
  { key: 'latitude', label: 'Latitude', group: 'meta', numeric: true },
  { key: 'longitude', label: 'Longitude', group: 'meta', numeric: true },
  { key: 'coordinates', label: 'Coordinates', group: 'meta', numeric: true },
  { key: 'placeId', label: 'Place ID', group: 'meta' },
  { key: 'googleFeatureId', label: 'Google Feature ID', group: 'meta' },
  { key: 'googleMapsInternalId', label: 'Google Internal ID', group: 'meta' },
  { key: 'cid', label: 'CID', group: 'meta', numeric: true },
  { key: 'kgmid', label: 'KGMID', group: 'meta' },
  { key: 'gmbUrl', label: 'GMB URL', group: 'meta', isLink: true },
  { key: 'googleKnowledgeUrl', label: 'Google Knowledge URL', group: 'meta', isLink: true },
  { key: 'photosPageUrl', label: 'Photos Page URL', group: 'meta', isLink: true },
  { key: 'reviewUrl', label: 'Review URL', group: 'meta', isLink: true },
  { key: 'menuLink', label: 'Menu Link', group: 'meta', isLink: true },
  { key: 'favicon', label: 'Google Favicon', group: 'meta', isLink: true },
  { key: 'utmSource', label: 'UTM Source', group: 'meta' },
  { key: 'utmMedium', label: 'UTM Medium', group: 'meta' },
  { key: 'utmCampaign', label: 'UTM Campaign', group: 'meta' },
  { key: 'searchKeyword', label: 'Search Keyword', group: 'meta' },
  { key: 'searchCity', label: 'Search City', group: 'meta' },
  { key: 'searchState', label: 'Search State', group: 'meta' },
  { key: 'searchCountry', label: 'Search Country', group: 'meta' },
  { key: 'searchResultType', label: 'Result Type', group: 'meta' },
  { key: 'businessTypeId', label: 'Business Type ID', group: 'meta' },
  { key: 'language', label: 'Language', group: 'meta' },
  { key: 'locale', label: 'Locale', group: 'meta' },
];

export const CORE_DEFAULT_KEYS: Array<keyof ScrapedLead> = ALL_COLUMNS.filter(
  (c) => c.group === 'core'
).map((c) => c.key);

export const VIEW_PRESET_LABELS: Record<ColumnGroup | 'all', string> = {
  core: 'Core Leads',
  contact: 'Contact & Socials',
  seo: 'SEO & Audit',
  hours: 'Hours & Features',
  meta: 'Location & IDs',
  all: 'All Fields (90+)',
};
