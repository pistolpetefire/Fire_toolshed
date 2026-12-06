// Browser storage for the sorter (IndexedDB). Its own database name, so it never mixes with any other tool's saved work.
const DB_NAME = 'sdsSorter.v1';
let opening;
const database = () => opening ??= new Promise((resolve, reject) => {
  const req = indexedDB.open(DB_NAME, 1);
  req.onupgradeneeded = () => { for (const s of ['state', 'pdfs', 'pages']) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s); };
  req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
});
const get = async (store, key) => { const db = await database(); return new Promise((res, rej) => { const r = db.transaction(store).objectStore(store).get(key); r.onsuccess = () => res(r.result ?? null); r.onerror = () => rej(r.error); }); };
const put = async (store, key, value) => { const db = await database(); return new Promise((res, rej) => { const tx = db.transaction(store, 'readwrite'); tx.objectStore(store).put(value, key); tx.oncomplete = res; tx.onerror = tx.onabort = () => rej(tx.error || Error('Could not save to this browser.')); }); };
export const loadWorkspace = () => get('state', 'workspace');
export const persistWorkspace = w => put('state', 'workspace', w);
export const storePdf = (sha, blob) => put('pdfs', sha, blob);
export const storePages = (sha, pages) => put('pages', sha, pages);
export const loadPages = async sha => (await get('pages', sha)) || [];
export async function clearAll() {
  const db = await database();
  await new Promise((res, rej) => { const tx = db.transaction(['state', 'pdfs', 'pages'], 'readwrite'); for (const n of ['state', 'pdfs', 'pages']) tx.objectStore(n).clear(); tx.oncomplete = res; tx.onerror = tx.onabort = () => rej(tx.error); });
}
