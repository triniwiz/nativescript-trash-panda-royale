import { useSyncExternalStore } from 'react';

/** A tiny observable state: the game sets it, React reads it with `use`. */
export function createStore<T extends object>(initial: T) {
  let state = initial;
  const listeners = new Set<() => void>();

  const store = {
    get: () => state,
    set(patch: Partial<T>) {
      let changed = false;
      for (const k in patch) {
        if (!Object.is(state[k], patch[k])) {
          changed = true;
          break;
        }
      }
      if (!changed) return;
      state = { ...state, ...patch };
      for (const l of listeners) l();
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    /** React: the state, or one part of it (re-renders only when that part changes). */
    use<R = T>(select: (s: T) => R = (s) => s as unknown as R): R {
      return useSyncExternalStore(store.subscribe, () => select(state));
    },
  };

  return store;
}
