import type {
  InterruptedSessionState,
  ScrapedLead,
  ScrapeHistorySession,
  ScraperSettings,
} from '../types/lead';

const DB_PREFIX = 'bolt_maps_scraper_web_db';
const DB_VERSION = 1;
const STORE_LEADS = 'active_leads';
const STORE_SESSIONS = 'history_sessions';

const SETTINGS_KEY_PREFIX = 'bolt_scraper_settings_v3';
const INTERRUPTED_KEY_PREFIX = 'bolt_scraper_interrupted_v1';
const THEME_CACHE_KEY = 'bolt_scraper_theme_v1';

export const DEFAULT_SETTINGS: ScraperSettings = {
  scrapeWebsite: false,
  ultraMode: false,
  scrapeMode: 'fast',
  exactCategoryMatch: false,
  exactCategoryText: '',
  delayMs: 850,
  maxPagesPerGrid: 50,
  exportOnlyNoWebsite: false,
  exportOnlyNotClaimed: false,
  customExportFields: null,
  theme: 'light',
};

function sanitizeUserScope(userId: string): string {
  const cleaned = userId.replace(/[^a-zA-Z0-9_-]/g, '');
  return cleaned || 'default';
}

function openDatabase(userId: string): Promise<IDBDatabase> {
  const dbName = `${DB_PREFIX}_${sanitizeUserScope(userId)}`;
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(dbName, DB_VERSION);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_LEADS)) {
        db.createObjectStore(STORE_LEADS, { keyPath: '_idx', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
        db.createObjectStore(STORE_SESSIONS, { keyPath: 'id' });
      }
    };
  });
}

export async function loadActiveLeads(userId: string): Promise<ScrapedLead[]> {
  try {
    const db = await openDatabase(userId);
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_LEADS, 'readonly');
      const store = tx.objectStore(STORE_LEADS);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result || []).map((item: ScrapedLead & { _idx?: number }) => {
          const copy = { ...item };
          delete copy._idx;
          return copy;
        });
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveActiveLeads(userId: string, leads: ScrapedLead[]): Promise<void> {
  try {
    const db = await openDatabase(userId);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_LEADS, 'readwrite');
      const store = tx.objectStore(STORE_LEADS);
      store.clear();
      for (const lead of leads) {
        store.add(lead);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore storage errors silently
  }
}

export async function clearActiveLeads(userId: string): Promise<void> {
  try {
    const db = await openDatabase(userId);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_LEADS, 'readwrite');
      tx.objectStore(STORE_LEADS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function loadHistorySessions(userId: string): Promise<ScrapeHistorySession[]> {
  try {
    const db = await openDatabase(userId);
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_SESSIONS, 'readonly');
      const req = tx.objectStore(STORE_SESSIONS).getAll();
      req.onsuccess = () => {
        const list: ScrapeHistorySession[] = req.result || [];
        list.sort((a, b) => b.createdAt - a.createdAt);
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveHistorySession(
  userId: string,
  session: ScrapeHistorySession
): Promise<void> {
  try {
    const db = await openDatabase(userId);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SESSIONS, 'readwrite');
      tx.objectStore(STORE_SESSIONS).put(session);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function deleteHistorySession(userId: string, id: string): Promise<void> {
  try {
    const db = await openDatabase(userId);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SESSIONS, 'readwrite');
      tx.objectStore(STORE_SESSIONS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export function loadSettings(userId: string): ScraperSettings {
  try {
    const scopedKey = `${SETTINGS_KEY_PREFIX}_${sanitizeUserScope(userId)}`;
    const raw = localStorage.getItem(scopedKey);
    const cachedTheme = localStorage.getItem(THEME_CACHE_KEY);
    const baseTheme = cachedTheme === 'dark' ? 'dark' : 'light';
    if (!raw) return { ...DEFAULT_SETTINGS, theme: baseTheme };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(userId: string, settings: ScraperSettings): void {
  try {
    const scopedKey = `${SETTINGS_KEY_PREFIX}_${sanitizeUserScope(userId)}`;
    localStorage.setItem(scopedKey, JSON.stringify(settings));
    localStorage.setItem(THEME_CACHE_KEY, settings.theme);
  } catch {
    // ignore
  }
}

export function loadInterruptedSession(userId: string): InterruptedSessionState | null {
  try {
    const scopedKey = `${INTERRUPTED_KEY_PREFIX}_${sanitizeUserScope(userId)}`;
    const raw = localStorage.getItem(scopedKey);
    return raw ? (JSON.parse(raw) as InterruptedSessionState) : null;
  } catch {
    return null;
  }
}

export function saveInterruptedSession(
  userId: string,
  state: InterruptedSessionState | null
): void {
  try {
    const scopedKey = `${INTERRUPTED_KEY_PREFIX}_${sanitizeUserScope(userId)}`;
    if (!state) {
      localStorage.removeItem(scopedKey);
    } else {
      localStorage.setItem(scopedKey, JSON.stringify(state));
    }
  } catch {
    // ignore
  }
}
