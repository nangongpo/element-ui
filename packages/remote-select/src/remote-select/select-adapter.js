/* global Map */
import Select from 'element-ui/packages/select';
import { valueIndex } from '../cache/cache-utils';

// Keep display-only selections out of ElSelect's registered dropdown options.
export default {
  extends: Select,
  props: {
    displayOptions: Array,
    scopeKey: String,
    searched: Boolean
  },
  computed: {
    displayIndex() {
      const index = new Map();
      this.displayOptions.forEach(option => {
        index.set(valueIndex(option.value, this.valueKey), option);
      });
      return index;
    },
    emptyText() {
      if (this.remote && !this.searched && !this.loading && !this.options.length) return false;
      const text = Select.computed.emptyText.call(this);
      // ElSelect normally hides an empty remote menu until the user types.
      return text === false && this.searched ? this.noDataText : text;
    }
  },
  // The bundled debounce has no cancel method. Replace the two inherited
  // callbacks, keeping ElSelect's delay and a single timer per instance.
  created() {
    this.debouncedOnInputChange = () => this.scheduleInput(() => this.onInputChange());
    this.debouncedQueryChange = event => {
      const query = event.target.value;
      this.scheduleInput(() => this.handleQueryChange(query));
    };
  },
  beforeDestroy() {
    this.cancelInput();
  },
  watch: {
    scopeKey() {
      if (this.remote) this.resetSearchInput();
    },
    remote() {
      this.resetSearchInput();
      this.setSelected();
    },
    displayOptions() {
      if (this.remote) this.setSelected();
    }
  },
  methods: {
    cancelInput() {
      clearTimeout(this.inputTimer);
      this.inputTimer = null;
    },
    scheduleInput(callback) {
      this.cancelInput();
      this.inputTimer = setTimeout(callback, this.debounce);
    },
    resetSearchInput() {
      this.cancelInput();
      this.hoverIndex = -1;
      this.previousQuery = this.visible ? '' : null;
      if (this.visible && this.filterable) {
        this.query = '';
        if (!this.multiple) this.selectedLabel = '';
      }
    },
    getValueKey(item) {
      return valueIndex(item.value, this.valueKey);
    },
    getOption(value) {
      if (!this.remote) return Select.methods.getOption.call(this, value);
      const option = this.displayIndex.get(valueIndex(value, this.valueKey));
      const fallback = value == null || typeof value === 'object' ? '' : String(value);
      return { value, currentLabel: option ? option.label : fallback, hitState: false };
    },
    setSelected() {
      if (this.remote && this.visible && this.filterable && !this.multiple) {
        // The input holds the search text until the dropdown closes.
        this.selected = this.getOption(this.value);
        this.currentPlaceholder = this.selected.currentLabel || this.cachedPlaceHolder;
        return;
      }
      Select.methods.setSelected.call(this);
    }
  }
};
