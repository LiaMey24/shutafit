import type { StateStorage } from 'zustand/middleware';

let ok = true;

/** Whether the latest write reached the browser storage. */
export const lastWriteOk = () => ok;

/**
 * localStorage that does not throw when it is full. The other users' profiles (with their photos)
 * are the largest part and are reloaded from the database anyway, so they are dropped first.
 */
export function safeStorage(storage: Storage): StateStorage {
  return {
    getItem: (name) => storage.getItem(name),
    removeItem: (name) => storage.removeItem(name),
    setItem: (name, value) => {
      ok = true;
      try {
        storage.setItem(name, value);
        return;
      } catch {
        // Full: retry below with less data.
      }
      try {
        const saved = JSON.parse(value);
        storage.setItem(name, JSON.stringify({ ...saved, state: { ...saved.state, others: [] } }));
      } catch (e) {
        ok = false;
        console.warn('[storage] write failed', e instanceof Error ? e.name : '');
      }
    },
  };
}
