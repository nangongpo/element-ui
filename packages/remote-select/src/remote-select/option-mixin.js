/* global Map, Set */
import { valueIndex } from '../cache/cache-utils';

function indexOptions(options, valueKey) {
  const index = new Map();
  options.forEach(option => {
    const key = valueIndex(option.value, valueKey);
    if (key !== undefined && !index.has(key)) index.set(key, option);
  });
  return index;
}

export default {
  computed: {
    // Vue tracks the shallow fields read during normalization and the valueKey
    // path. Nested slot data stays reactive without traversing its whole tree.
    localOptionState() {
      try {
        const options = this.normalizeOptions(this.options, 'options');
        return { options, byKey: indexOptions(options, this.valueKey), valueKey: this.valueKey };
      } catch (error) {
        return { options: [], byKey: new Map(), error };
      }
    },
    remoteOptionIndex() {
      return indexOptions(this.remoteOptions, this.valueKey);
    },
    selectedValues() {
      const values = this.multiple
        ? (Array.isArray(this.value) ? this.value : [])
        : [this.value];
      return values.filter(item => {
        return item !== undefined && item !== null && item !== '';
      });
    },
    renderedOptions() {
      if (this.remote) return this.remoteOptions;
      const options = this.optionsNormalized;
      if (!this.selectedOptions.length) return options;
      const present = this.localOptionState.byKey;
      return options.concat(this.selectedOptions.filter(option =>
        !present.has(valueIndex(option.value, this.valueKey))
      ));
    }
  },
  methods: {
    /** Keep one display option per selected value, preserving the binding order. */
    collectSelectedOptions(resolved = []) {
      const selected = [];
      const missing = [];
      const seen = new Set();
      if (this.selectedValues.length) {
        const local = this.localOptionState.byKey;
        const remote = this.remoteOptionIndex;
        let updates;
        if (resolved === this.optionsNormalized) updates = local;
        else if (resolved === this.remoteOptions) updates = remote;
        else updates = indexOptions(resolved, this.valueKey);
        const retained = indexOptions(this.selectedOptions, this.valueKey);
        this.selectedValues.forEach(value => {
          const key = valueIndex(value, this.valueKey);
          if (key === undefined || seen.has(key)) return;
          seen.add(key);
          const option = updates.get(key) || retained.get(key) ||
            local.get(key) || remote.get(key) || this.getCachedOption(value);
          if (option) selected.push(option);
          else missing.push(value);
        });
      }
      if (selected.length !== this.selectedOptions.length ||
          selected.some((option, i) => option !== this.selectedOptions[i])) {
        this.selectedOptions = selected;
      }
      if (this.failedResolveKeys.length) {
        const absent = new Set(missing.map(value => valueIndex(value, this.valueKey)));
        this.failedResolveKeys = this.failedResolveKeys.filter(key => absent.has(key));
      }
      return missing;
    },

    /** Normalize options synchronously and throw for invalid entries. */
    normalizeOptions(options, source) {
      if (!Array.isArray(options)) throw new Error(`${source} must return an option array`);
      return options.map((option, index) => {
        if (
          !option ||
          typeof option !== 'object' ||
          option.value === undefined ||
          option.value === null
        ) {
          throw new Error(`${source} returned an invalid option at index ${index}`);
        }
        return { ...option, label: String(option.label) };
      });
    },

    /** Build a stable Vue key for an option row. */
    optionKey(option, index) {
      return `${this.cacheKey}-${index}-${valueIndex(option.value, this.valueKey)}`;
    }
  }
};
