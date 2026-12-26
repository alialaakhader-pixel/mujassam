// Characters the user saves live in the browser: IndexedDB holds the GLB bytes
// and a JPEG thumbnail, so the gallery survives reloads without a server.

export type SavedMeta = {
  id: string;
  name: string;
  createdAt: number;
  thumb: string;
};

export type SavedCharacter = SavedMeta & { glb: ArrayBuffer };

const DB_NAME = "mujassam-studio";
const STORE = "characters";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const store = db.transaction(STORE, mode).objectStore(STORE);
    const request = run(store);
    request.onsuccess = () => resolve(request.result as T);
    request.onerror = () => reject(request.error);
  });
}

export async function saveCharacter(item: SavedCharacter) {
  await tx("readwrite", (store) => store.put(item) as IDBRequest<IDBValidKey>);
}

export async function listCharacters(): Promise<SavedMeta[]> {
  const all = await tx<SavedCharacter[]>("readonly", (store) => store.getAll() as IDBRequest<SavedCharacter[]>);
  return all
    .map(({ id, name, createdAt, thumb }) => ({ id, name, createdAt, thumb }))
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function getCharacter(id: string): Promise<SavedCharacter | undefined> {
  return tx<SavedCharacter | undefined>("readonly", (store) => store.get(id) as IDBRequest<SavedCharacter | undefined>);
}

export async function deleteCharacter(id: string) {
  await tx("readwrite", (store) => store.delete(id) as IDBRequest<undefined>);
}
