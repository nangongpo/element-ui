/* global Set */

export function notify(store, change, keys) {
  // Build the lookup once per write, without changing the public event payload.
  const affected = keys && store.listeners.size ? new Set(keys) : null;
  Array.from(store.listeners.keys()).forEach(listener => {
    try {
      listener(change, affected);
    } catch (e) {
      // A listener must not interrupt cache operations or other listeners.
    }
  });
}

// Even an uncached key can have a pending write. Keep this internal signal
// separate from cache-change, which only reports actual changes.
export function invalidateWrites(store, target) {
  store.listeners.forEach(onInvalidate => {
    if (onInvalidate) onInvalidate(target);
  });
}

export function subscribe(store, listener, onInvalidate) {
  store.listeners.set(listener, onInvalidate);
  return () => store.listeners.delete(listener);
}
