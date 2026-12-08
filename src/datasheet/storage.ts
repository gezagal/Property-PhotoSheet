const DB = 'property-datasheet';
const STORE = 'sheets';
const CURRENT_KEY = 'current';
const APPRAISER_KEY = 'property-datasheet.appraiser';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('A helyi adatbázis nem nyitható meg.'));
  });
}

export async function saveCurrent(value: unknown): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE, 'readwrite');
      transaction.objectStore(STORE).put(value, CURRENT_KEY);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error('A helyi mentés nem sikerült.'));
    });
  } finally {
    db.close();
  }
}

export async function loadCurrent(): Promise<unknown | null> {
  const db = await openDb();
  try {
    return await new Promise<unknown>((resolve, reject) => {
      const request = db.transaction(STORE).objectStore(STORE).get(CURRENT_KEY);
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => reject(request.error ?? new Error('A helyi mentés nem olvasható.'));
    });
  } finally {
    db.close();
  }
}

// Az értékelő adatai munkák között is megmaradnak, hogy ne kelljen minden új munkánál újra megadni.
export function loadAppraiserDefaults(): Record<string, string> | null {
  try {
    const raw = localStorage.getItem(APPRAISER_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? parsed as Record<string, string> : null;
  } catch {
    return null;
  }
}

export function saveAppraiserDefaults(value: Record<string, string>): void {
  localStorage.setItem(APPRAISER_KEY, JSON.stringify(value));
}
