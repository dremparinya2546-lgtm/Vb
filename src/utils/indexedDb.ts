import {
  AppSettings,
  BackupPayload,
  FacultyDirectoryState,
  JerseyPlayer,
  MatchRecord,
} from '../types/volleyball';
import {
  createDefaultAppSettings,
  createInitialDirectoryState,
  LEGACY_DIRECTORY_STORAGE_KEY,
  LEGACY_STORAGE_KEY,
  sanitizeMatchRecord,
} from './volleyballLogic';

const DB_NAME = 'ubu_volleyball_db';
const DB_VERSION = 1;
const STORE_MATCHES = 'matches';
const STORE_META = 'meta';

const META_KEY_DIRECTORY = 'faculty_directory';
const META_KEY_SETTINGS = 'app_settings';
const META_KEY_ACTIVE_MATCH_ID = 'active_match_id';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not supported in this browser'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_MATCHES)) {
        const matchStore = db.createObjectStore(STORE_MATCHES, { keyPath: 'id' });
        matchStore.createIndex('updatedAt', 'updatedAt', { unique: false });
        matchStore.createIndex('status', 'status', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

async function getMeta<T>(db: IDBDatabase, key: string): Promise<T | null> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readonly');
    const store = tx.objectStore(STORE_META);
    const req = store.get(key);
    req.onsuccess = () => {
      const res = req.result as { key: string; value: T } | undefined;
      resolve(res ? res.value : null);
    };
    req.onerror = () => reject(req.error);
  });
}

async function setMeta<T>(db: IDBDatabase, key: string, value: T): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readwrite');
    const store = tx.objectStore(STORE_META);
    store.put({ key, value });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function sanitizeDirectory(raw: unknown): FacultyDirectoryState {
  const initial = createInitialDirectoryState();
  if (!raw || typeof raw !== 'object') return initial;
  const obj = raw as Record<string, unknown>;
  const faculties =
    Array.isArray(obj.faculties) && obj.faculties.length > 0
      ? obj.faculties
      : initial.faculties;

  const rawRosters = (obj.savedRosters || {}) as Record<string, unknown>;
  const cleanRosters: Record<string, JerseyPlayer[]> = {};

  for (const [k, list] of Object.entries(rawRosters)) {
    if (!Array.isArray(list)) continue;
    const seen = new Set<number>();
    cleanRosters[k] = [];
    for (let i = 0; i < list.length; i++) {
      const p = list[i] as Record<string, unknown>;
      const num = Number(p?.number);
      if (!Number.isInteger(num) || num < 1 || num > 99 || seen.has(num)) continue;
      seen.add(num);
      cleanRosters[k].push({
        id: typeof p.id === 'string' && p.id ? p.id : `saved_${i}_${num}`,
        number: num,
        isCaptain: Boolean(p.isCaptain),
        isLibero: Boolean(p.isLibero),
      });
    }
  }

  return {
    faculties,
    savedRosters: cleanRosters,
  };
}

export async function loadAllPersistedData(): Promise<{
  directory: FacultyDirectoryState;
  settings: AppSettings;
  matches: MatchRecord[];
  activeMatchId: string | null;
}> {
  try {
    const db = await openDb();

    let directory = await getMeta<FacultyDirectoryState>(db, META_KEY_DIRECTORY);
    let settings = await getMeta<AppSettings>(db, META_KEY_SETTINGS);
    let activeMatchId = await getMeta<string>(db, META_KEY_ACTIVE_MATCH_ID);

    const matchesRaw = await new Promise<unknown[]>((resolve, reject) => {
      const tx = db.transaction(STORE_MATCHES, 'readonly');
      const store = tx.objectStore(STORE_MATCHES);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });

    const matches: MatchRecord[] = matchesRaw
      .map((m) => sanitizeMatchRecord(m))
      .filter((m): m is MatchRecord => m !== null)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    // Migrate legacy localStorage data if IndexedDB is empty
    if (!directory) {
      try {
        const legacyDir = window.localStorage.getItem(LEGACY_DIRECTORY_STORAGE_KEY);
        directory = legacyDir ? sanitizeDirectory(JSON.parse(legacyDir)) : createInitialDirectoryState();
      } catch {
        directory = createInitialDirectoryState();
      }
      await setMeta(db, META_KEY_DIRECTORY, directory);
    } else {
      directory = sanitizeDirectory(directory);
    }

    if (!settings) {
      settings = createDefaultAppSettings();
      await setMeta(db, META_KEY_SETTINGS, settings);
    }

    if (matches.length === 0) {
      try {
        const legacyMatchRaw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
        if (legacyMatchRaw) {
          const parsed = sanitizeMatchRecord(JSON.parse(legacyMatchRaw));
          if (parsed) {
            matches.push(parsed);
            await saveMatchToDb(parsed);
            activeMatchId = parsed.id;
            await setMeta(db, META_KEY_ACTIVE_MATCH_ID, activeMatchId);
          }
        }
      } catch {
        // ignore legacy parse error
      }
    }

    return {
      directory,
      settings,
      matches,
      activeMatchId,
    };
  } catch {
    return {
      directory: createInitialDirectoryState(),
      settings: createDefaultAppSettings(),
      matches: [],
      activeMatchId: null,
    };
  }
}

export async function saveMatchToDb(match: MatchRecord): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_MATCHES, 'readwrite');
      tx.objectStore(STORE_MATCHES).put(match);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage error gracefully
  }
}

export async function deleteMatchFromDb(matchId: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_MATCHES, 'readwrite');
      tx.objectStore(STORE_MATCHES).delete(matchId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore error
  }
}

export async function saveDirectoryToDb(directory: FacultyDirectoryState): Promise<void> {
  try {
    const db = await openDb();
    await setMeta(db, META_KEY_DIRECTORY, directory);
  } catch {
    // Ignore
  }
}

export async function saveSettingsToDb(settings: AppSettings): Promise<void> {
  try {
    const db = await openDb();
    await setMeta(db, META_KEY_SETTINGS, settings);
  } catch {
    // Ignore
  }
}

export async function saveActiveMatchIdToDb(matchId: string | null): Promise<void> {
  try {
    const db = await openDb();
    await setMeta(db, META_KEY_ACTIVE_MATCH_ID, matchId);
  } catch {
    // Ignore
  }
}

export async function replaceAllMatchesInDb(matches: MatchRecord[]): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_MATCHES, 'readwrite');
      const store = tx.objectStore(STORE_MATCHES);
      store.clear();
      for (const m of matches) {
        store.put(m);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export function buildBackupPayload(
  directory: FacultyDirectoryState,
  settings: AppSettings,
  matches: MatchRecord[]
): BackupPayload {
  return {
    app: 'ubu_volleyball_scoresheet',
    version: 1,
    exportedAt: new Date().toISOString(),
    directory,
    settings,
    matches,
  };
}

export function parseBackupPayload(jsonText: string): {
  valid: boolean;
  error?: string;
  data?: {
    directory: FacultyDirectoryState;
    settings: AppSettings;
    matches: MatchRecord[];
  };
} {
  try {
    const parsed = JSON.parse(jsonText) as Partial<BackupPayload>;
    if (!parsed || parsed.app !== 'ubu_volleyball_scoresheet') {
      return {
        valid: false,
        error: 'ไฟล์ JSON นี้ไม่ใช่ไฟล์สำรองข้อมูลของระบบสกอร์ชีทวอลเลย์บอล ม.อุบลฯ',
      };
    }

    const directory = sanitizeDirectory(parsed.directory);
    const defaultSet = createDefaultAppSettings();
    const settings: AppSettings = {
      defaultRules: {
        ...defaultSet.defaultRules,
        ...(parsed.settings?.defaultRules || {}),
      },
      lastBackupAt: parsed.settings?.lastBackupAt || null,
      matchesSinceBackup: 0,
    };

    const rawMatches = Array.isArray(parsed.matches) ? parsed.matches : [];
    const matches = rawMatches
      .map((m) => sanitizeMatchRecord(m))
      .filter((m): m is MatchRecord => m !== null)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    return {
      valid: true,
      data: {
        directory,
        settings,
        matches,
      },
    };
  } catch {
    return {
      valid: false,
      error: 'ไม่สามารถอ่านไฟล์ JSON ได้ กรุณาตรวจสอบว่าไฟล์ไม่เสียหาย',
    };
  }
}
