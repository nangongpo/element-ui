/* global Map */

import { CacheStore } from './cache-store';
import { expired } from './cache-utils';

export class RemoteSelectCache {
  constructor() {
    this.stores = new Map();
  }

  namespaceKey(namespace) {
    return String(namespace);
  }

  /** Get or create a cache namespace synchronously. */
  store(namespace) {
    const key = this.namespaceKey(namespace);
    if (!this.stores.has(key)) this.stores.set(key, new CacheStore());
    return this.stores.get(key);
  }

  /** Release a namespace if expiry or invalidation removed its last entry. */
  withStore(namespace, operation) {
    const store = this.store(namespace);
    const result = operation(store);
    this.releaseEmpty(namespace);
    return result;
  }

  releaseEmpty(namespace) {
    const key = this.namespaceKey(namespace);
    const current = this.stores.get(key);
    if (!current) return;
    const { listeners, queries, options } = current.store;
    if (!listeners.size && !queries.size && !options.size) this.stores.delete(key);
  }

  /** Read a query without touching LRU. */
  peek(namespace, query, ttl) {
    return this.withStore(namespace, store => store.get(query, ttl, false));
  }

  /** Read a query and touch its LRU position. */
  get(namespace, query, ttl) {
    return this.withStore(namespace, store => store.get(query, ttl, true));
  }

  /** Store a successful query result synchronously. */
  set(namespace, query, options, size, valueKey) {
    this.store(namespace).setQuery(query, options, size, valueKey);
  }

  /** Store a resolved option synchronously. */
  setOption(namespace, option, valueKey, size) {
    this.setOptions(namespace, [option], valueKey, size);
  }

  setOptions(namespace, options, valueKey, size) {
    this.withStore(namespace, store => store.setOptions(options, valueKey, size));
  }

  /** Read a resolved option synchronously. */
  getOption(namespace, value, valueKey) {
    const store = this.stores.get(this.namespaceKey(namespace));
    return store && store.option(value, valueKey);
  }

  /** Update already indexed local options synchronously. */
  updateOptions(namespace, options, valueKey) {
    this.withStore(namespace, store => store.updateOptions(options, valueKey));
  }

  /** Rebuild indexes synchronously after valueKey changes. */
  reindex(namespace, valueKey) {
    this.withStore(namespace, store => store.reindex(valueKey));
  }

  /** Subscribe to isolated cache changes. */
  subscribe(namespace, listener, onInvalidate) {
    const key = this.namespaceKey(namespace);
    const cacheStore = this.store(key);
    const unsubscribe = cacheStore.subscribe(listener, onInvalidate);
    return () => {
      unsubscribe();
      this.releaseEmpty(key);
    };
  }

  /** Enforce both independent cache capacities synchronously. */
  enforce(namespace, size, optionSize) {
    this.withStore(namespace, store => store.resize(size, optionSize));
  }

  /** Clear one namespace, or all namespaces when omitted. */
  clear(namespace) {
    if (namespace === undefined) {
      this.stores.forEach((cacheStore, key) => {
        cacheStore.clear();
        this.releaseEmpty(key);
      });
      return;
    }

    const key = this.namespaceKey(namespace);
    const cacheStore = this.stores.get(key);
    if (!cacheStore) return;
    cacheStore.clear();
    this.releaseEmpty(key);
  }

  /** Invalidate one query entry synchronously. */
  invalidate(namespace, query) {
    return this.withStore(namespace, store => store.invalidate(query));
  }

  /** Invalidate one resolved option synchronously. */
  invalidateOption(namespace, value, valueKey) {
    return this.withStore(namespace, store => store.invalidateOption(value, valueKey));
  }

  /** Return cache statistics after removing expired queries. */
  stats(namespace, ttl) {
    const cacheStore = this.cleanup(namespace, ttl);
    let resolvedSize = 0;
    cacheStore.store.options.forEach(entry => {
      if (entry.standalone) resolvedSize++;
    });
    return {
      size: cacheStore.store.queries.size,
      querySize: cacheStore.store.queries.size,
      resolvedSize
    };
  }

  /** List cached queries without touching their LRU order. */
  list(namespace, ttl) {
    const cacheStore = this.cleanup(namespace, ttl);
    return Array.from(cacheStore.store.queries.keys()).map(query => ({
      query,
      options: cacheStore.get(query, ttl, false) || []
    }));
  }

  cleanup(namespace, ttl) {
    const cacheStore = this.store(namespace);
    Array.from(cacheStore.store.queries.entries()).forEach(([query, entry]) => {
      if (expired(entry, ttl)) cacheStore.invalidate(query);
    });
    this.releaseEmpty(namespace);
    return cacheStore;
  }
}

export default new RemoteSelectCache();
