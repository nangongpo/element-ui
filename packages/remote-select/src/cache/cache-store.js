/* global Map, Set */

import { clone, queryEntry, optionEntry } from './cache-entry';
import { valueIndex, normalizeQuery, expired, capacity } from './cache-utils';
import { notify, subscribe, invalidateWrites } from './cache-notifier';

function release(store, entry, query) {
  (entry.optionKeys || []).forEach(index => {
    const option = store.options.get(index);
    if (!option) return;
    option.queryKeys.delete(query);
    if (!option.standalone && option.queryKeys.size === 0) store.options.delete(index);
  });
}

function enforceQueries(store, limit) {
  let changed = false;
  const maxSize = capacity(limit, 20);
  while (store.queries.size > maxSize) {
    const oldest = store.queries.entries().next().value;
    if (!oldest) break;
    store.queries.delete(oldest[0]);
    release(store, oldest[1], oldest[0]);
    changed = true;
  }
  return changed;
}

function enforceOptions(store, limit) {
  let count = 0;
  const candidates = [];
  store.options.forEach((entry, key) => {
    if (!entry.standalone) return;
    count++;
    if (!entry.queryKeys.size) candidates.push([key, entry.standaloneUsedAt]);
  });
  if (count <= limit || !candidates.length) return false;
  candidates.sort((a, b) => a[1] - b[1]);
  candidates.slice(0, count - limit).forEach(([key]) => store.options.delete(key));
  return true;
}

export class CacheStore {
  constructor() {
    this.store = { queries: new Map(), options: new Map(), listeners: new Map() };
    this.sequence = 0;
    this.optionLimit = 20;
  }

  get(query, ttl, touch) {
    const key = normalizeQuery(query);
    const entry = this.store.queries.get(key);
    if (!entry) return undefined;
    if (expired(entry, ttl)) {
      this.store.queries.delete(key);
      release(this.store, entry, key);
      enforceOptions(this.store, this.optionLimit);
      notify(this.store, { type: 'expire', query: key });
      return undefined;
    }
    if (touch) {
      this.store.queries.delete(key);
      this.store.queries.set(key, entry);
    }
    return (entry.value || []).map(clone);
  }

  indexQuery(key, entry, valueKey) {
    entry.optionKeys = [];
    entry.value.forEach(option => {
      const index = valueIndex(option.value, valueKey);
      if (index === undefined) return;
      // The query already owns a private clone. Index updates replace this reference.
      const record = this.store.options.get(index) || optionEntry(option);
      record.option = option;
      record.queryKeys.add(key);
      this.store.options.set(index, record);
      entry.optionKeys.push(index);
    });
  }

  // Update each related query once, preserving its order, duplicates, TTL and LRU.
  syncQueries(keys, valueKey, sourceQuery) {
    const affected = new Set();
    const updates = new Map();
    keys.forEach(key => {
      const record = this.store.options.get(key);
      if (!record) return;
      record.queryKeys.forEach(query => {
        if (query !== sourceQuery) affected.add(query);
      });
      updates.set(key, record.option);
    });
    affected.forEach(query => {
      const entry = this.store.queries.get(query);
      entry.value = entry.value.map(option => {
        const update = updates.get(valueIndex(option.value, valueKey));
        if (!update) return option;
        // Query-specific fields may differ even for duplicate values.
        const updated = { ...option, label: update.label };
        if (update.disabled !== undefined) updated.disabled = update.disabled;
        return updated;
      });
    });
  }

  setQuery(query, options, maxSize, valueKey) {
    const key = normalizeQuery(query);
    const old = this.store.queries.get(key);
    if (old) {
      this.store.queries.delete(key);
      release(this.store, old, key);
    }
    const entry = queryEntry(options);
    this.store.queries.set(key, entry);
    this.indexQuery(key, entry, valueKey);
    const evicted = enforceQueries(this.store, maxSize);
    if (old || evicted) enforceOptions(this.store, this.optionLimit);
    this.syncQueries(entry.optionKeys, valueKey, key);
    notify(this.store, { type: 'set', query: key }, entry.optionKeys);
  }

  setOptions(options, valueKey, maxSize) {
    const keys = [];
    options.forEach(option => {
      const index = valueIndex(option.value, valueKey);
      if (index === undefined) return;
      const record = this.store.options.get(index) || optionEntry(option);
      record.option = clone(option);
      record.standalone = true;
      record.standaloneUsedAt = ++this.sequence;
      this.store.options.set(index, record);
      keys.push(index);
    });
    if (!keys.length) return;
    this.syncQueries(keys, valueKey);
    this.optionLimit = capacity(maxSize, 20);
    enforceOptions(this.store, this.optionLimit);
    notify(this.store, keys.length === 1
      ? { type: 'option-set', value: keys[0] }
      : { type: 'option-set', values: keys }, keys);
  }

  option(value, valueKey) {
    const record = this.store.options.get(valueIndex(value, valueKey));
    if (record && record.standalone) record.standaloneUsedAt = ++this.sequence;
    return record && clone(record.option);
  }

  updateOptions(options, valueKey) {
    const keys = [];
    options.forEach(option => {
      const key = valueIndex(option.value, valueKey);
      const record = this.store.options.get(key);
      if (!record) return;
      record.option = clone(option);
      keys.push(key);
    });
    if (!keys.length) return;
    this.syncQueries(keys, valueKey);
    notify(this.store, { type: 'options-update' }, keys);
  }

  reindex(valueKey) {
    const standalone = Array.from(this.store.options.values()).filter(record => record.standalone);
    this.store.options.clear();
    // A previous index may have collapsed distinct values into a single record.
    this.store.queries.forEach((entry, key) => this.indexQuery(key, entry, valueKey));
    standalone.forEach(record => {
      const index = valueIndex(record.option.value, valueKey);
      if (index === undefined) return;
      const previous = this.store.options.get(index);
      if (previous && previous.standaloneUsedAt > record.standaloneUsedAt) return;
      record.queryKeys = previous ? previous.queryKeys : new Set();
      this.store.options.set(index, record);
    });
    enforceOptions(this.store, this.optionLimit);
    notify(this.store, { type: 'reindex' });
  }

  subscribe(listener, onInvalidate) {
    return subscribe(this.store, listener, onInvalidate);
  }

  resize(querySize, optionSize) {
    const queryChanged = enforceQueries(this.store, querySize);
    this.optionLimit = capacity(optionSize, 20);
    const optionChanged = enforceOptions(this.store, this.optionLimit);
    if (queryChanged || optionChanged) {
      notify(this.store, { type: 'resize' });
    }
  }

  clear() {
    invalidateWrites(this.store, {});
    this.store.queries.clear();
    this.store.options.clear();
    notify(this.store, { type: 'clear' });
  }

  invalidate(query) {
    const key = normalizeQuery(query);
    invalidateWrites(this.store, { query: key });
    const entry = this.store.queries.get(key);
    if (!entry) return false;
    this.store.queries.delete(key);
    release(this.store, entry, key);
    enforceOptions(this.store, this.optionLimit);
    notify(this.store, { type: 'invalidate', query: key });
    return true;
  }

  invalidateOption(value, valueKey) {
    const index = valueIndex(value, valueKey);
    if (index === undefined) return false;
    invalidateWrites(this.store, { option: index });
    if (!this.store.options.has(index)) return false;
    this.store.options.delete(index);
    this.store.queries.forEach(entry => {
      entry.optionKeys = (entry.optionKeys || []).filter(item => item !== index);
    });
    notify(this.store, { type: 'option-invalidate', value: index });
    return true;
  }
}
