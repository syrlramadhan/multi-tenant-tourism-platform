type DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const DRAFT_MAX_AGE = 24 * 60 * 60 * 1000;

export function createDraftStore<T>(key: string, initial: T, storage: () => DraftStorage | undefined, enabled = true) {
  let value = initial;
  let lastRaw: string | null = null;
  let cleared = false;
  const listeners = new Set<() => void>();
  const getSnapshot = () => {
    if (!enabled || cleared) return value;
    try {
      const raw = storage()?.getItem(key) ?? null;
      if (raw && raw !== lastRaw) {
        lastRaw = raw;
        const draft = JSON.parse(raw);
        if (draft.version === 1 && typeof draft.savedAt === "number" && Date.now() - draft.savedAt < DRAFT_MAX_AGE && draft.value != null) {
          value = draft.value;
        }
      }
    } catch {
      return value;
    }
    return value;
  };
  return {
    getSnapshot,
    getServerSnapshot: () => initial,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    setValue(next: T | ((previous: T) => T)) {
      value = typeof next === "function" ? (next as (previous: T) => T)(getSnapshot()) : next;
      if (enabled && !cleared) {
        try {
          lastRaw = JSON.stringify({ version: 1, savedAt: Date.now(), value });
          storage()?.setItem(key, lastRaw);
        } catch {
          lastRaw = null;
        }
      }
      listeners.forEach((listener) => listener());
    },
    clear() {
      cleared = true;
      try {
        storage()?.removeItem(key);
      } catch {
        return;
      }
    },
  };
}