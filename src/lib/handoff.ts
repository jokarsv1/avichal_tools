/**
 * Hand a file from the home page's "drop any file" sheet to the tool the visitor picks.
 * The file is kept in this browser's IndexedDB for a moment (never uploaded), the tool page opens
 * with ?drop=1 and takes it back out. Files can be large, so sessionStorage won't do.
 */
const DB = 'saralkit', STORE = 'handoff', KEY = 'file';

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then((db) => new Promise<T>((res, rej) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => { res(req.result); db.close(); };
    t.onerror = () => { rej(t.error); db.close(); };
  }));
}

export async function giveFile(file: File): Promise<void> {
  await tx('readwrite', (s) => s.put({ file, at: Date.now() }, KEY));
}

/** The handed-over file, if this page was opened with ?drop=1 in the last 10 minutes. Removed after reading. */
export async function takeFile(): Promise<File | null> {
  if (!new URLSearchParams(location.search).has('drop') || !('indexedDB' in window)) return null;
  try {
    const v = await tx<{ file: File; at: number } | undefined>('readonly', (s) => s.get(KEY));
    await tx('readwrite', (s) => s.delete(KEY));
    return v && Date.now() - v.at < 10 * 60 * 1000 ? v.file : null;
  } catch { return null; }
}
