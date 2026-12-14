import type {
  InterruptedSessionState,
  ScrapedLead,
  ScrapeHistorySession,
  ScraperSettings,
} from '../types/lead';

const DB_NAME = 'bolt_maps_scraper_web_db';
const DB_VERSION = 1;
const STORE_LEADS = 'active_leads';
const STORE_SESSIONS = 'history_sessions';

const SETTINGS_KEY = 'bolt_scraper_settings_v3';
const INTERRUPTED_KEY = 'bolt_scraper_interrupted_v1';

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

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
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

export async function loadActiveLeads(): Promise<ScrapedLead[]> {
  try {
    const db = await openDatabase();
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

export async function saveActiveLeads(leads: ScrapedLead[]): Promise<void> {
  try {
    const db = await openDatabase();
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

export async function clearActiveLeads(): Promise<void> {
  try {
    const db = await openDatabase();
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

export async function loadHistorySessions(): Promise<ScrapeHistorySession[]> {
  try {
    const db = await openDatabase();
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

export async function saveHistorySession(session: ScrapeHistorySession): Promise<void> {
  try {
    const db = await openDatabase();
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

export async function deleteHistorySession(id: string): Promise<void> {
  try {
    const db = await openDatabase();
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

export function loadSettings(): ScraperSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: ScraperSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function loadInterruptedSession(): InterruptedSessionState | null {
  try {
    const raw = localStorage.getItem(INTERRUPTED_KEY);
    return raw ? (JSON.parse(raw) as InterruptedSessionState) : null;
  } catch {
    return null;
  }
}

export function saveInterruptedSession(state: InterruptedSessionState | null): void {
  try {
    if (!state) {
      localStorage.removeItem(INTERRUPTED_KEY);
    } else {
      localStorage.setItem(INTERRUPTED_KEY, JSON.stringify(state));
    }
  } catch {
    // ignore
  }
}
