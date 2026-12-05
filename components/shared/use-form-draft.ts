"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { createDraftStore } from "@/lib/form-draft";
import { useDraftUserId } from "./session-guard";

export function useFormDraft<T>(key: string, initial: () => T, enabled = true) {
  const userId = useDraftUserId();
  const [initialValue] = useState(initial);
  const storageKey = `tourism-draft:${userId}:${key}`;
  const store = useMemo(
    () => createDraftStore(storageKey, initialValue, () => window.sessionStorage, enabled && !!userId),
    [storageKey, initialValue, enabled, userId]
  );
  const value = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  return [value, store.setValue, store.clear] as const;
}