/**
 * Answers live in memory only. Reloading the page brings an iPhone's microphone back (WebKit bug 321436), so the guest's
 * answers and photos are parked in this browser for that one reload, then deleted. Nothing is sent anywhere.
 */
const DB = "ugc-reload";
const STORE = "once";
const MAX_AGE_MS = 2 * 60 * 1000;

function flagKey(campaignId: string) {
  return `ugc-reload:${campaignId}`;
}

function withStore<T>(run: (store: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const open = window.indexedDB.open(DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction(STORE, "readwrite");
      const request = run(transaction.objectStore(STORE));
      transaction.oncomplete = () => {
        db.close();
        resolve(request.result);
      };
      transaction.onabort = () => {
        db.close();
        reject(transaction.error);
      };
    };
  });
}

/** Rejects when the browser cannot keep the answers. The caller must not reload then. */
export async function keepForReload(campaignId: string, value: unknown) {
  await withStore((store) => store.put({ savedAt: Date.now(), value }, campaignId));
  window.sessionStorage.setItem(flagKey(campaignId), "1");
}

export function hasKeptAnswers(campaignId: string) {
  try {
    return window.sessionStorage.getItem(flagKey(campaignId)) === "1";
  } catch {
    return false;
  }
}

/** Returns what was kept, once. It is deleted before it is used. */
export async function takeKeptAnswers<T>(campaignId: string): Promise<T | null> {
  window.sessionStorage.removeItem(flagKey(campaignId));
  const kept = await withStore<{ savedAt: number; value: T } | undefined>((store) => store.get(campaignId));
  await withStore((store) => store.delete(campaignId));
  return kept && Date.now() - kept.savedAt < MAX_AGE_MS ? kept.value : null;
}
