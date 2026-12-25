import type {
  InterruptedSessionState,
  ScrapedLead,
  ScrapeHistorySession,
  ScraperSettings,
} from '../types/lead';
import { apiRequest } from './apiClient';

const DB_PREFIX = 'bolt_maps_scraper_web_db';
const DB_VERSION = 1;
const STORE_LEADS = 'active_leads';
const STORE_SESSIONS = 'history_sessions';
const SETTINGS_KEY_PREFIX = 'bolt_scraper_settings_v3';
const INTERRUPTED_KEY_PREFIX = 'bolt_scraper_interrupted_v1';
const DELETED_SESSIONS_KEY_PREFIX = 'bolt_scraper_deleted_sessions_v1';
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
      if (!db.objectStoreNames.contains(STORE_LEADS)) db.createObjectStore(STORE_LEADS, { keyPath: '_idx', autoIncrement: true });
      if (!db.objectStoreNames.contains(STORE_SESSIONS)) db.createObjectStore(STORE_SESSIONS, { keyPath: 'id' });
    };
  });
}

async function loadLocalLeads(userId: string): Promise<ScrapedLead[]> {
  try {
    const db = await openDatabase(userId);
    return await new Promise((resolve, reject) => {
      const req = db.transaction(STORE_LEADS, 'readonly').objectStore(STORE_LEADS).getAll();
      req.onsuccess = () => resolve((req.result || []).map((item: ScrapedLead & { _idx?: number }) => {
        const copy = { ...item }; delete copy._idx; return copy;
      }));
      req.onerror = () => reject(req.error);
    });
  } catch { return []; }
}

async function saveLocalLeads(userId: string, leads: ScrapedLead[]): Promise<void> {
  try {
    const db = await openDatabase(userId);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_LEADS, 'readwrite');
      const store = tx.objectStore(STORE_LEADS);
      store.clear();
      for (const lead of leads) store.add(lead);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch { /* PostgreSQL is canonical; local cache failure is non-fatal. */ }
}

async function loadLocalSessions(userId: string): Promise<ScrapeHistorySession[]> {
  try {
    const db = await openDatabase(userId);
    return await new Promise((resolve, reject) => {
      const req = db.transaction(STORE_SESSIONS, 'readonly').objectStore(STORE_SESSIONS).getAll();
      req.onsuccess = () => {
        const sessions: ScrapeHistorySession[] = req.result || [];
        sessions.sort((a, b) => b.createdAt - a.createdAt);
        resolve(sessions);
      };
      req.onerror = () => reject(req.error);
    });
  } catch { return []; }
}

async function saveLocalSession(userId: string, session: ScrapeHistorySession): Promise<void> {
  try {
    const db = await openDatabase(userId);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SESSIONS, 'readwrite');
      tx.objectStore(STORE_SESSIONS).put(session);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch { /* local cache only */ }
}

// IDs the user deleted. Kept in localStorage so a deleted session can never be
// resurrected by the IndexedDB -> backend re-upload in loadHistorySessions().
function loadDeletedSessionIds(userId: string): Set<string> {
  try {
    const raw = localStorage.getItem(`${DELETED_SESSIONS_KEY_PREFIX}_${sanitizeUserScope(userId)}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []);
  } catch { return new Set(); }
}

function saveDeletedSessionIds(userId: string, ids: Set<string>): void {
  try {
    localStorage.setItem(`${DELETED_SESSIONS_KEY_PREFIX}_${sanitizeUserScope(userId)}`, JSON.stringify([...ids]));
  } catch { /* tombstones are best-effort cache hygiene */ }
}

function rememberDeletedSession(userId: string, id: string): void {
  const ids = loadDeletedSessionIds(userId);
  ids.add(id);
  saveDeletedSessionIds(userId, ids);
}

function forgetDeletedSession(userId: string, id: string): void {
  const ids = loadDeletedSessionIds(userId);
  if (!ids.delete(id)) return;
  saveDeletedSessionIds(userId, ids);
}

// Two sessions with the same keywords, lead count and created within a short
// window are the same scrape saved twice (backend auto-archive + Clear button).
export function findDuplicateHistorySession(
  sessions: ScrapeHistorySession[],
  candidate: Pick<ScrapeHistorySession, 'keywords' | 'uniqueLeads' | 'createdAt'>,
): ScrapeHistorySession | undefined {
  const normalizedKeywords = (keywords: string[]) =>
    [...new Set(keywords.map((keyword) => keyword.trim().toLowerCase()).filter(Boolean))].sort().join('|');
  const candidateKey = normalizedKeywords(candidate.keywords);
  if (!candidateKey) return undefined;
  return sessions.find((session) =>
    session.id !== (candidate as { id?: string }).id
    && session.uniqueLeads === candidate.uniqueLeads
    && Math.abs(session.createdAt - candidate.createdAt) <= 10 * 60 * 1000
    && normalizedKeywords(session.keywords || []) === candidateKey,
  );
}

export async function loadActiveLeads(userId: string): Promise<ScrapedLead[]> {
  try {
    const response = await apiRequest<{ leads: ScrapedLead[] }>('/api/data/leads');
    const remote = Array.isArray(response.leads) ? response.leads : [];
    const legacy = await loadLocalLeads(userId);
    const merged = new Map<string, ScrapedLead>();
    const keyFor = (lead: ScrapedLead) => lead.placeId ? `pid:${lead.placeId}` : lead.cid ? `cid:${lead.cid}` : `geo:${lead.name}|${lead.fullAddress}|${lead.phone}|${lead.latitude}|${lead.longitude}`;
    for (const lead of remote) merged.set(keyFor(lead), lead);
    for (const lead of legacy) {
      const key = keyFor(lead);
      if (!merged.has(key)) merged.set(key, lead);
    }
    const all = [...merged.values()];
    if (all.length !== remote.length) {
      await apiRequest('/api/data/leads', { method: 'PUT', body: JSON.stringify({ leads: all }) });
    }
    await saveLocalLeads(userId, all);
    return all;
  } catch {
    return loadLocalLeads(userId);
  }
}

export async function saveActiveLeads(userId: string, leads: ScrapedLead[]): Promise<void> {
  await saveLocalLeads(userId, leads);
  try { await apiRequest('/api/data/leads', { method: 'PUT', body: JSON.stringify({ leads }) }); }
  catch { /* keep local cache; a job start will report backend/configuration errors. */ }
}

export async function clearActiveLeads(userId: string): Promise<void> {
  try { await apiRequest('/api/data/leads', { method: 'DELETE' }); } catch { /* best effort */ }
  await saveLocalLeads(userId, []);
}

export async function loadHistorySessions(userId: string): Promise<ScrapeHistorySession[]> {
  try {
    const response = await apiRequest<{ sessions: ScrapeHistorySession[] }>('/api/data/sessions');
    const deletedIds = loadDeletedSessionIds(userId);
    const remote = (Array.isArray(response.sessions) ? response.sessions : [])
      .filter((session) => !deletedIds.has(session.id));
    const legacy = await loadLocalSessions(userId);
    const byId = new Map(remote.map((session) => [session.id, session]));
    // One-time legacy migration only: upload a local session the server has
    // never seen, unless it was deleted or duplicates a server session from
    // the same scrape (backend auto-archive + Clear button used to save twice).
    for (const session of legacy) {
      if (deletedIds.has(session.id) || byId.has(session.id)) continue;
      if (findDuplicateHistorySession([...byId.values()], session)) continue;
      byId.set(session.id, session);
      try {
        await apiRequest(`/api/data/sessions/${encodeURIComponent(session.id)}`, {
          method: 'PUT', body: JSON.stringify({ session }),
        });
      } catch { /* keep the local copy; it will retry on the next load */ }
    }
    const all = [...byId.values()].sort((a, b) => b.createdAt - a.createdAt);
    for (const session of remote) await saveLocalSession(userId, session);
    return all;
  } catch {
    return loadLocalSessions(userId);
  }
}

export async function saveHistorySession(userId: string, session: ScrapeHistorySession): Promise<void> {
  forgetDeletedSession(userId, session.id);
  await saveLocalSession(userId, session);
  try {
    await apiRequest(`/api/data/sessions/${encodeURIComponent(session.id)}`, {
      method: 'PUT', body: JSON.stringify({ session }),
    });
  } catch { /* local cache preserved */ }
}

export async function deleteHistorySession(userId: string, id: string): Promise<void> {
  // Tombstone first, locally and in IndexedDB, so no in-flight reload can
  // resurrect this session while the backend delete is still running.
  rememberDeletedSession(userId, id);
  try {
    const db = await openDatabase(userId);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SESSIONS, 'readwrite');
      tx.objectStore(STORE_SESSIONS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch { /* local cache cleanup */ }
  try {
    await apiRequest(`/api/data/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch (error) {
    // Backend delete failed: drop the tombstone so the session can sync again.
    forgetDeletedSession(userId, id);
    throw error;
  }
}

export function loadSettings(userId: string): ScraperSettings {
  try {
    const raw = localStorage.getItem(`${SETTINGS_KEY_PREFIX}_${sanitizeUserScope(userId)}`);
    const cachedTheme = localStorage.getItem(THEME_CACHE_KEY);
    const baseTheme = cachedTheme === 'dark' ? 'dark' : 'light';
    if (!raw) return { ...DEFAULT_SETTINGS, theme: baseTheme };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch { return { ...DEFAULT_SETTINGS }; }
}
export function saveSettings(userId: string, settings: ScraperSettings): void {
  try {
    localStorage.setItem(`${SETTINGS_KEY_PREFIX}_${sanitizeUserScope(userId)}`, JSON.stringify(settings));
    localStorage.setItem(THEME_CACHE_KEY, settings.theme);
  } catch { /* browser settings are optional */ }
}
export function loadInterruptedSession(userId: string): InterruptedSessionState | null {
  try {
    const raw = localStorage.getItem(`${INTERRUPTED_KEY_PREFIX}_${sanitizeUserScope(userId)}`);
    return raw ? JSON.parse(raw) as InterruptedSessionState : null;
  } catch { return null; }
}
export function saveInterruptedSession(userId: string, state: InterruptedSessionState | null): void {
  try {
    const key = `${INTERRUPTED_KEY_PREFIX}_${sanitizeUserScope(userId)}`;
    if (state) localStorage.setItem(key, JSON.stringify(state)); else localStorage.removeItem(key);
  } catch { /* browser checkpoint is optional; Railway job state is durable. */ }
}
