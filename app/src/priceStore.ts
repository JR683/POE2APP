// The downloaded prices as ONE IndexedDB record (a save is all or nothing). Nothing runs at import; null when IndexedDB is unavailable.
export interface Snapshot { indexText: string; fetchedAt: string; savedAt?: string; files: Record<string, string> }
export interface PriceStore { load(): Promise<Snapshot | null>; save(snapshot: Snapshot): Promise<boolean>; clear(): Promise<boolean> }

const STORE = 'snapshots';
const KEY = 'current';
const wrap = <T>(req: IDBRequest<T>): Promise<T> => new Promise((resolve, reject) => {
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

async function run<T>(factory: IDBFactory, mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = factory.open('poe2app-prices', 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  try {
    const tx = db.transaction(STORE, mode);
    const finished = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
    finished.catch(() => undefined);
    const result = await wrap(work(tx.objectStore(STORE)));
    await finished;
    return result;
  } finally {
    db.close();
  }
}

export function openPriceStore(factory: IDBFactory | undefined = typeof indexedDB === 'undefined' ? undefined : indexedDB): PriceStore | null {
  if (!factory) return null;
  const attempt = (mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest): Promise<boolean> => run(factory, mode, work).then(() => true, () => false);
  return {
    load: () => run<unknown>(factory, 'readonly', (s) => s.get(KEY)).then((v) => ((v as Snapshot | undefined)?.indexText ? (v as Snapshot) : null), () => null),
    async save(snapshot) {
      const saved = await attempt('readwrite', (s) => s.put(snapshot, KEY));
      if (saved && typeof navigator !== 'undefined' && navigator.storage?.persist) void navigator.storage.persist().catch(() => undefined);
      return saved;
    },
    clear: () => attempt('readwrite', (s) => s.delete(KEY)),
  };
}
