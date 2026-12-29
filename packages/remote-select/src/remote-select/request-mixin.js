/* global Set */
import cache from '../cache/index';
import { valueIndex } from '../cache/cache-utils';
import { createRequestController, isCanceled } from '../request';

export default {
  methods: {
    /** Throw when remote mode is enabled without a remote method. */
    assertRemoteMethod() {
      if (this.remote && typeof this.remoteMethod !== 'function') {
        throw new Error(
          '[ElRemoteSelect] remoteMethod is required when remote is true'
        );
      }
    },
    /** Restore selected values from local options, cache, or resolveValue. */
    restoreSelectedOptions(resolved) {
      const missing = this.collectSelectedOptions(resolved);
      if (!missing.length) {
        this.cancelResolveRequest();
        return;
      }
      if (!this.resolveValue || this.resolveRequest) return;
      // An unrelated search or options change must not retry a failed id.
      const failed = new Set(this.failedResolveKeys);
      const pending = missing.filter(value => !failed.has(valueIndex(value, this.valueKey)));
      if (pending.length) return this.resolveDefaultOptions(pending);
    },
    reportResolveFailure(error, missing) {
      const keys = missing.map(value => valueIndex(value, this.valueKey));
      this.failedResolveKeys = this.failedResolveKeys.concat(keys);
      this.$emit('resolve-error', error, missing);
    },
    /** Resolve only values absent from the current selection and cache. */
    resolveDefaultOptions(values) {
      const request = createRequestController();
      request.skipCache = !this.cache;
      this.resolveRequest = request;
      const requested = new Set(values.map(value => valueIndex(value, this.valueKey)));
      const stillMissing = missing => missing.filter(value => requested.has(valueIndex(value, this.valueKey)));
      const context = this.requestContext(request);
      return this.invokeMethod(
        this.resolveValue,
        [values, context],
        result => {
          if (this.resolveRequest !== request) return;
          const options = this.normalizeOptions(result, 'resolveValue');
          const missing = this.collectSelectedOptions(options);
          if (this.cache && !request.skipCache && options.length) {
            const valid = request.invalidOptions
              ? options.filter(option => !request.invalidOptions.has(valueIndex(option.value, this.valueKey)))
              : options;
            if (valid.length) this.writeCache('setOptions', valid, this.valueKey, this.getCacheOptionSize());
          }
          if (this.resolveRequest !== request) return;
          const unresolved = stillMissing(missing);
          if (unresolved.length) {
            const error = new Error('[ElRemoteSelect] resolveValue did not return all requested values');
            error.code = 'INCOMPLETE_RESOLUTION';
            this.reportResolveFailure(error, unresolved);
          } else {
            this.$emit('resolve-success', values, options);
          }
        },
        error => {
          if (this.resolveRequest !== request || this.isCanceled(error)) return;
          const missing = this.collectSelectedOptions();
          const unresolved = stillMissing(missing);
          if (unresolved.length) this.reportResolveFailure(error, unresolved);
        },
        () => {
          if (this.resolveRequest === request) this.resolveRequest = null;
        }
      );
    },
    resetSearch() {
      this.abortRequest();
      this.lastQuery = '';
      this.searched = false;
      this.remoteOptions = [];
      this.error = false;
    },
    /** Cancel the active keyword request. */
    abortRequest() {
      if (this.requestController) {
        this.requestController.cancel('remote-select request cancelled');
      }
      this.requestController = null;
    },
    /** Cancel the active resolveValue request. */
    cancelResolveRequest() {
      if (!this.resolveRequest) return;
      this.resolveRequest.cancel('remote-select resolve cancelled');
      this.resolveRequest = null;
    },
    /** Public resolve cancellation alias. */
    cancelResolve() { this.cancelResolveRequest(); },
    /** Return whether an error is an expected cancellation. */
    isCanceled(error) { return isCanceled(error); },
    requestContext(request) {
      return {
        cacheKey: this.cacheKey,
        valueKey: this.valueKey,
        signal: request.signal,
        cancelToken: request.cancelToken
      };
    },
    /** Invoke a sync or Promise-returning method with uniform completion. */
    invokeMethod(method, args, onSuccess, onError, onComplete) {
      let result;
      try {
        result = method(...args);
      } catch (error) {
        onError(error);
        onComplete();
        return;
      }
      if (result && typeof result.then === 'function') {
        return result
          .then(value => {
            try {
              onSuccess(value);
            } catch (error) {
              onError(error);
            }
          }, onError)
          .then(onComplete, onComplete);
      }
      try {
        onSuccess(result);
      } catch (error) {
        onError(error);
      }
      onComplete();
    },
    /** Receive the debounced query from el-select. */
    handleRemoteMethod(query) {
      return this.search(query);
    },
    /** Search remotely or from query cache. */
    search(query) {
      if (this._isBeingDestroyed || this._isDestroyed) return;
      this.assertRemoteMethod();
      query = query == null ? '' : String(query);
      this.lastQuery = query;
      const canCacheQuery = this.cache && (query !== '' || this.cacheEmptyQuery);
      this.abortRequest();
      this.error = false;
      this.remoteOptions = [];
      this.searched = query.length >= this.minQueryLength;
      if (!this.searched) return;
      const cached = canCacheQuery
        ? cache.get(this.cacheKey, query, this.getCacheTtl())
        : undefined;
      if (cached) {
        this.remoteOptions = cached;
        this.restoreSelectedOptions(cached);
        this.$emit('cache-hit', query, cached);
        return;
      }
      const request = createRequestController();
      this.requestController = request;
      const context = this.requestContext(request);
      return this.invokeMethod(this.remoteMethod, [query, context], result => {
        if (this.requestController !== request) return;
        const options = this.normalizeOptions(result, 'remoteMethod');
        this.remoteOptions = options;
        // Never cache a partial query after an individual option was invalidated.
        const invalid = request.invalidOptions &&
          options.some(option => request.invalidOptions.has(valueIndex(option.value, this.valueKey)));
        if (canCacheQuery && this.cache && !request.skipCache && !invalid) {
          this.writeCache(
            'set',
            query,
            options,
            this.getCacheSize(),
            this.valueKey
          );
        }
        this.restoreSelectedOptions(options);
        this.$emit('success', query, options);
      }, requestError => {
        if (this.requestController !== request || this.isCanceled(requestError)) return;
        this.remoteOptions = [];
        this.restoreSelectedOptions();
        this.error = true;
        this.$emit('remote-error', requestError, query);
        this.$emit('error', requestError, query);
      }, () => {
        if (this.requestController === request) {
          this.requestController = null;
        }
      });
    },
    /** Retry the last keyword query. */
    retry() {
      const promise = this.search(this.lastQuery);
      this.$emit('retry', this.lastQuery);
      return promise;
    },
    /** Retry the last failed resolveValue call. */
    retryResolve() {
      if (this.resolveRequest) return;
      this.failedResolveKeys = [];
      return this.restoreSelectedOptions();
    }
  }
};
