/* global Set */
import cache from '../cache/index';
import { capacity, valueIndex } from '../cache/cache-utils';

function sameOption(a, b) {
  if (!a || !b) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(key => a[key] === b[key]);
}

export default {
  computed: {
    // Vue batches changes to these inputs into one watcher run per render.
    selectionState() {
      return {
        scope: this.cacheKey,
        cache: this.cache,
        valueKey: this.valueKey,
        keys: this.selectedValues.map(value => valueIndex(value, this.valueKey)),
        local: this.localOptionState
      };
    }
  },
  watch: {
    selectionState: 'syncSelection',
    cacheSize() {
      this.resizeCache();
    },
    cacheOptionSize() {
      this.resizeCache();
    },
    remote(enabled) {
      if (enabled) this.assertRemoteMethod();
      this.resetSearch();
    }
  },
  methods: {
    syncSelection(state, previous) {
      const scopeChanged = previous && state.scope !== previous.scope;
      const indexChanged = previous && state.valueKey !== previous.valueKey;
      const cacheChanged = !previous || scopeChanged || state.cache !== previous.cache;
      const valuesChanged = !previous || state.keys.length !== previous.keys.length ||
        state.keys.some((key, index) => key !== previous.keys[index]);

      if (state.cache) this.assertCacheKey();
      if (scopeChanged) this.resetSearch();
      if (valuesChanged || scopeChanged || indexChanged) this.cancelResolveRequest();
      if (scopeChanged || indexChanged) {
        this.failedResolveKeys = [];
        this.selectedOptions = [];
      } else if (previous && valuesChanged && this.selectedOptions.length) {
        // resolveValue may have returned the bound object itself. An in-place
        // id change must not carry its old label to the new id.
        const oldKeys = new Set(previous.keys);
        this.selectedOptions = this.selectedOptions.filter(option =>
          oldKeys.has(valueIndex(option.value, this.valueKey))
        );
      }
      if (cacheChanged) {
        this.invalidatePendingWrites({});
        this.unsubscribeCache();
        if (state.cache) {
          this.subscribeCache();
          this.resizeCache();
        }
      }
      if (state.cache && indexChanged) this.writeCache('reindex', state.valueKey);

      const localChanged = !previous || state.local !== previous.local;
      if (localChanged || cacheChanged) {
        this.syncLocalOptions(state.local, cacheChanged || indexChanged ? null : previous.local);
      }
      this.restoreSelectedOptions(localChanged ? state.local.options : undefined);
    },
    syncLocalOptions(state, previous) {
      this.optionsNormalized = state.options;
      if (state.error) {
        this.error = true;
        this.$emit('error', state.error, 'options');
        return;
      }
      if (previous && previous.error) this.error = false;
      if (!this.cache) return;
      const changed = [];
      state.byKey.forEach((option, key) => {
        if (!previous || !sameOption(option, previous.byKey.get(key))) changed.push(option);
      });
      if (changed.length) this.writeCache('updateOptions', changed, this.valueKey);
    },
    // Writers already apply their own results. Only other instances need to
    // look up the changed keys during synchronous cache notifications.
    writeCache(method, ...args) {
      const previous = this.writingCache;
      this.writingCache = true;
      try {
        cache[method](this.cacheKey, ...args);
      } finally {
        this.writingCache = previous;
      }
    },
    getCachedOption(value) {
      return this.cache && cache.getOption(this.cacheKey, value, this.valueKey);
    },
    /** Throw when caching is enabled without a stable namespace. */
    assertCacheKey() {
      if (this.cache && (!this.cacheKey || !this.cacheKey.trim())) {
        throw new Error('[ElRemoteSelect] cacheKey is required when cache is true');
      }
    },
    // Invalidation affects only writes from requests that already exist.
    // A later request gets its own controller and can populate the cache again.
    invalidatePendingWrites({ query, option }) {
      if (query !== undefined) {
        if (this.requestController && this.lastQuery === query) this.requestController.skipCache = true;
        return;
      }
      [this.requestController, this.resolveRequest].forEach(request => {
        if (!request) return;
        if (option === undefined) {
          request.skipCache = true;
        } else {
          if (!request.invalidOptions) request.invalidOptions = new Set();
          request.invalidOptions.add(option);
        }
      });
    },
    /** Subscribe to the current cache namespace. */
    subscribeCache() {
      if (!this.cache) return;
      this.unsubscribeCache();
      this.unsubscribeCacheChange = cache.subscribe(this.cacheKey, (change, affected) => {
        this.$emit('cache-change', change);
        if (this.writingCache) return;
        if (change.type === 'reindex') {
          this.restoreSelectedOptions();
          return;
        }
        if (!affected || !affected.size) return;
        const updates = [];
        this.selectedValues.forEach(value => {
          if (!affected.has(valueIndex(value, this.valueKey))) return;
          const option = this.getCachedOption(value);
          if (option) updates.push(option);
        });
        if (updates.length && !this.collectSelectedOptions(updates).length) {
          this.cancelResolveRequest();
        }
      }, this.invalidatePendingWrites);
    },
    /** Unsubscribe from the current cache namespace. */
    unsubscribeCache() {
      if (!this.unsubscribeCacheChange) return;
      this.unsubscribeCacheChange();
      this.unsubscribeCacheChange = null;
    },
    /** Enforce current independent query and option capacities. */
    resizeCache() {
      if (!this.cache) return;
      this.assertCacheKey();
      cache.enforce(
        this.cacheKey,
        this.getCacheSize(),
        this.getCacheOptionSize()
      );
    },

    /** Clear all cached data for this component namespace. */
    clearCache() {
      if (this.cache) cache.clear(this.cacheKey);
    },

    /** Invalidate one query cache entry. */
    invalidateCache(query) {
      return this.cache ? cache.invalidate(this.cacheKey, query) : false;
    },

    /** Invalidate one resolved option. */
    invalidateOption(value) {
      return this.cache
        ? cache.invalidateOption(this.cacheKey, value, this.valueKey)
        : false;
    },

    /** Return cache statistics without changing query LRU order. */
    getCacheStats() {
      return this.cache
        ? cache.stats(this.cacheKey, this.getCacheTtl())
        : { size: 0, querySize: 0, resolvedSize: 0 };
    },

    /** List cached queries without changing query LRU order. */
    getCacheList() {
      return this.cache ? cache.list(this.cacheKey, this.getCacheTtl()) : [];
    },

    /** Return normalized query-cache TTL. */
    getCacheTtl() {
      return isFinite(this.cacheTtl) && this.cacheTtl >= 0
        ? this.cacheTtl
        : 5 * 60 * 1000;
    },

    /** Return normalized query-cache capacity. */
    getCacheSize() {
      return capacity(this.cacheSize, 20);
    },

    /** Return normalized independent option-cache capacity. */
    getCacheOptionSize() {
      return capacity(this.cacheOptionSize, 20);
    }
  }
};
